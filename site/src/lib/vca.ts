// Le VCA (Synth Secrets n° 9) : un amplificateur dont le gain suit une tension de commande.
// Modèle de Reid : une scie de ±2 V entre dans le VCA ; le gain vaut la tension de commande
// (1 par volt : 5 V donnent un gain de 5, donc ±10 V en sortie) ; au-delà de ±10 V la sortie
// est écrêtée. Commande = gain initial (décalage fixe) + quantité × enveloppe ADSR de 0 à 5 V.
// Le son reprend exactement ce calcul : nœuds de gain du navigateur, écrêteur, scie du moteur.

import { audioContext, VaNode } from './audio';
import { CURVE, heldLevel, levelAt, type Adsr } from './envelope';
import { roomOutput } from './room';

/** Amplitude de la scie à l'entrée, en volts (crête). */
export const INPUT_VOLTS = 2;
/** Sortie maximale du VCA, en volts (crête) : au-delà, écrêtage. */
export const OUTPUT_LIMIT = 10;
/** Sommet de l'enveloppe, en volts. */
export const ENVELOPE_VOLTS = 5;
/** Tension de commande à partir de laquelle la sortie sature (gain 5 × 2 V = 10 V). */
export const CONTROL_LIMIT = OUTPUT_LIMIT / INPUT_VOLTS;

/** Contour de la carte : attaque franche, déclin vers un maintien moyen. */
export const VCA_ENVELOPE: Adsr = { attack: 0.06, decay: 0.45, sustain: 0.45, release: 0.45 };

export interface VcaSettings {
  /** Gain initial : tension ajoutée en permanence à la commande, en volts. */
  initial: number;
  /** Quantité d'enveloppe : 1 = enveloppe telle quelle (0 à 5 V), 2 = doublée (0 à 10 V). */
  amount: number;
}

/** Tension de commande (V) pour un niveau d'enveloppe de 0 à 1. */
export function controlVolts(settings: VcaSettings, envelope: number): number {
  return settings.initial + settings.amount * ENVELOPE_VOLTS * envelope;
}

/** Crête demandée en sortie (V) pour une commande donnée : gain = commande, entrée ±2 V. */
export function demandedVolts(control: number): number {
  return control * INPUT_VOLTS;
}

/** Commande (V) `time` secondes après l'appui, touche tenue `held` secondes. */
export function controlAt(settings: VcaSettings, held: number, time: number): number {
  return controlVolts(settings, levelAt(VCA_ENVELOPE, held, time));
}

/** Scie de la carte, d'amplitude 1 = ±2 V (un peu de marge pour le dépassement de la scie à bande limitée). */
const SAW_LEVEL = 0.9;
/** Volume d'écoute : 1 en sortie du VCA = ±10 V. */
const LISTEN = 0.22;
/** Échelle des nœuds de gain : sortie normalisée à ±10 V, gain du VCA = commande. */
const SCALE = INPUT_VOLTS / OUTPUT_LIMIT;

/** Une voix qui passe dans le VCA : on règle gain initial et quantité en direct, on appuie, on relâche. */
export class VcaVoice {
  private readonly ctx: AudioContext;
  private readonly saw: VaNode;
  private readonly initial: ConstantSourceNode;
  private readonly envelope: ConstantSourceNode;
  private readonly amount: GainNode;
  private readonly out: GainNode;
  private pressedAt = 0;
  private held = false;
  private stopped = false;

  constructor(ctx: AudioContext, settings: VcaSettings, freq = 110) {
    this.ctx = ctx;
    const now = ctx.currentTime;
    const vca = ctx.createGain();
    vca.gain.value = 0;
    // Écrêteur : la sortie suit l'entrée jusqu'à ±1 (±10 V), puis reste collée à la limite.
    const clip = ctx.createWaveShaper();
    clip.curve = new Float32Array([-1, 1]);
    clip.oversample = '4x';
    this.out = ctx.createGain();
    this.out.gain.value = LISTEN;
    vca.connect(clip).connect(this.out).connect(roomOutput(ctx));
    const head = ctx.createGain();
    head.connect(vca);
    this.saw = new VaNode(ctx, { wave1: 'saw', cutoff: 3000, poles: 2, amp: [0.002, 0.1, 1, 0.01], level: SAW_LEVEL }, head);
    this.saw.note(freq, now);
    // Commande du VCA = gain initial + quantité × enveloppe, additionnées sur le paramètre de gain.
    this.initial = ctx.createConstantSource();
    this.envelope = ctx.createConstantSource();
    this.envelope.offset.value = 0;
    this.amount = ctx.createGain();
    this.initial.connect(vca.gain);
    this.envelope.connect(this.amount).connect(vca.gain);
    this.initial.start(now);
    this.envelope.start(now);
    this.initial.offset.value = settings.initial * SCALE;
    this.amount.gain.value = settings.amount * ENVELOPE_VOLTS * SCALE;
  }

  /** Nouveaux réglages, appliqués pendant que la note sonne. */
  set(settings: VcaSettings): void {
    const now = this.ctx.currentTime;
    this.initial.offset.setTargetAtTime(settings.initial * SCALE, now, 0.015);
    this.amount.gain.setTargetAtTime(settings.amount * ENVELOPE_VOLTS * SCALE, now, 0.015);
  }

  /** Appui : l'enveloppe monte (attaque droite), puis descend vers le maintien. */
  press(): void {
    const { attack, decay, sustain } = VCA_ENVELOPE;
    const now = this.ctx.currentTime;
    const param = this.envelope.offset;
    this.pressedAt = now;
    this.held = true;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(1, now + attack);
    param.setTargetAtTime(sustain, now + attack, decay / CURVE);
  }

  /** Relâchement : l'enveloppe retombe à zéro ; le gain initial, lui, reste. */
  release(): void {
    if (!this.held) return;
    this.held = false;
    const now = this.ctx.currentTime;
    const param = this.envelope.offset;
    param.cancelScheduledValues(now);
    param.setValueAtTime(heldLevel(VCA_ENVELOPE, now - this.pressedAt), now);
    param.setTargetAtTime(0, now, VCA_ENVELOPE.release / CURVE);
  }

  /** Secondes depuis le dernier appui. */
  elapsed(): number {
    return this.ctx.currentTime - this.pressedAt;
  }

  /** Arrêt avec une courte descente de volume. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, now, 0.02);
    this.saw.release(0.2);
    this.initial.stop(now + 0.2);
    this.envelope.stop(now + 0.2);
    window.setTimeout(() => this.out.disconnect(), 300);
  }
}

/** Démarre une voix passée dans le VCA, ou null sans audio. */
export function startVca(settings: VcaSettings, freq = 110): VcaVoice | null {
  const ctx = audioContext();
  return ctx ? new VcaVoice(ctx, settings, freq) : null;
}
