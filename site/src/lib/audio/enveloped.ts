// Notes de synthé façonnées par une enveloppe ADSR (volume ou coupure) et trémolo.

import { type Adsr } from '../envelope';
import { roomOutput } from '../room';
import { VaNode, type VaSettings } from '../va';
import { audioContext, type Playing } from './context';

/** Ce que pilote l'enveloppe : le volume (amplificateur) ou la coupure du filtre. */
export type EnvelopeTarget = 'amp' | 'cutoff';

/** Coupure au repos et étendue (en octaves) parcourue par l'enveloppe de filtre. */
const CUTOFF_BASE = 150;

const CUTOFF_OCTAVES = 6;

/**
 * Note tenue façonnée par une enveloppe ADSR : elle démarre à la création (appui) et
 * `release()` lance le relâchement (touche lâchée). Attaque en ligne droite, déclin et relâchement en
 * courbe : les mêmes calculs que le dessin (envelope.ts). Dent de scie du moteur analogique virtuel.
 */
export class EnvelopedNote {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly start: number;
  private released = false;

  constructor(
    ctx: AudioContext,
    private env: Adsr,
    target: EnvelopeTarget,
    freq: number,
    private readonly level = 0.12,
  ) {
    this.ctx = ctx;
    const settings = this.settings(env, target);
    this.va = new VaNode(ctx, settings, roomOutput(ctx));
    this.start = ctx.currentTime + 0.01;
    this.va.note(freq, this.start);
  }

  /** Réglages du moteur pour cette enveloppe et cette cible. */
  private settings(env: Adsr, target: EnvelopeTarget): Partial<VaSettings> {
    const shape: [number, number, number, number] = [Math.max(env.attack, 0.002), Math.max(env.decay, 0.001), env.sustain, Math.max(env.release, 0.002)];
    return target === 'amp'
      ? { wave1: 'saw', cutoff: 4000, envAmount: 0, poles: 2, amp: shape, level: this.level, linearAttack: true }
      : { wave1: 'saw', cutoff: CUTOFF_BASE, envAmount: CUTOFF_OCTAVES, poles: 2, filter: shape, amp: [0.005, 0.1, 1, shape[3]], level: this.level, linearAttack: true };
  }

  /**
   * Nouvelle enveloppe ou nouvelle cible pendant que la note sonne : le moteur relit l'enveloppe à
   * chaque échantillon, la note en cours suit donc le réglage depuis l'étape où elle en est.
   */
  update(env: Adsr, target: EnvelopeTarget): void {
    this.env = env;
    const settings = this.settings(env, target);
    this.va.set(settings);
    this.va.param('cutoff', (param) => param.setTargetAtTime(settings.cutoff ?? CUTOFF_BASE, this.ctx.currentTime, 0.01));
  }

/** Secondes écoulées depuis l'appui. */
  elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  /** Touche lâchée : relâchement depuis le niveau atteint. Renvoie la durée tenue. */
  release(): number {
    const held = this.elapsed();
    if (this.released) return held;
    this.released = true;
    this.va.end(Math.max(this.env.release, 0.002) * 2 + 0.2);
    return held;
  }
}

/** Note de dent de scie au volume balancé par un LFO sinusoïdal (trémolo) pendant `seconds`. */
export function playTremolo(freq: number, rate: number, seconds: number, level = 0.14): Playing | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const voice = new VaNode(
    ctx,
    { wave1: 'saw', cutoff: 2400, poles: 2, lfoRate: rate, lfoAmp: 1, amp: [0.01, 0.1, 1, 0.05], level, linearAttack: true },
    roomOutput(ctx),
  );
  voice.note(freq, ctx.currentTime + 0.01, seconds - 0.05);
  voice.release(seconds + 0.4);
  return {
    stop(): void {
      voice.end(0.4);
    },
  };
}

/** Démarre une note à enveloppe, ou null sans audio. */
export function startEnvelopedNote(env: Adsr, target: EnvelopeTarget, freq: number): EnvelopedNote | null {
  const ctx = audioContext();
  return ctx ? new EnvelopedNote(ctx, env, target, freq) : null;
}
