// Une voix complète du moteur : oscillateurs, mélangeur, filtre, amplificateur, enveloppes, LFO, dérive.

import { Oscillator, type OscWave } from './oscillator';
import { Ladder, type FilterMode, type Poles } from './ladder';
import { Envelope, StageEnvelope, type Stages } from './envelope';

/** Dérive lente de la hauteur (en cents) : une cible au hasard toutes les secondes environ, rejointe en douceur. */
export class Drift {
  private value = (Math.random() * 2 - 1) * 1.5;
  private target = 0;
  private count = 0;
  private readonly rate: number;

  constructor(rate: number) {
    this.rate = rate;
  }

  next(): number {
    if (this.count <= 0) {
      this.target = (Math.random() * 2 - 1) * 3;
      this.count = Math.floor(this.rate * (0.6 + Math.random()));
    }
    this.count -= 1;
    this.value += (this.target - this.value) * (2 / this.rate);
    return this.value;
  }
}

/** Réglages d'une voix (ce que l'on tourne sur la façade). */
export interface VaSettings {
  wave1: OscWave;
  wave2: OscWave;
  /** Niveaux du mélangeur, 0 à 1. */
  osc1: number;
  osc2: number;
  noise: number;
  /** Sous-oscillateur une octave sous l'oscillateur 1 (niveau 0 à 1) et sa forme. */
  sub: number;
  subWave: OscWave;
  /** Enveloppe de filtre vers la hauteur, en demi-tons : des deux oscillateurs, du second seul. */
  envPitch: number;
  envPitch2: number;
  /** Modulation de fréquence de l'oscillateur 2 par l'oscillateur 1 (écart relatif, 0 = aucune). */
  fm: number;
  /** Écart du second oscillateur, en demi-tons (décimales = désaccord fin), plus `detuneHz` hertz. */
  interval: number;
  detuneHz: number;
  /** Second oscillateur synchronisé sur le premier (synchronisation dure). */
  sync: boolean;
  width: number;
  /** Rapport cyclique propre au second oscillateur (null = le même que `width`). */
  width2: number | null;
  /** Enveloppe de filtre vers le rapport cyclique du second oscillateur (écart à pleine enveloppe). */
  envWidth2: number;
  /** Coupure ; à 20 kHz ou plus sans résonance, le filtre est retiré du circuit (son pur). */
  cutoff: number;
  resonance: number;
  poles: Poles;
  /** Écart entre les coupures des étages (0 = étages identiques). */
  spread: number;
  /** Passe-bas (pente `poles`), passe-haut 2 pôles ou passe-bande 4 pôles. */
  mode: FilterMode;
  /** Profondeur de l'enveloppe de filtre, en octaves. */
  envAmount: number;
  /** Suivi du clavier par la coupure, 0 à 1. */
  keyTrack: number;
  /** Niveau d'entrée dans le filtre (saturation). */
  drive: number;
  /** Glissé entre deux notes, en secondes. */
  glide: number;
  level: number;
  amp: [number, number, number, number];
  filter: [number, number, number, number];
  /** Attaques en ligne droite (enveloppes dessinées dans les leçons). */
  linearAttack: boolean;
  /** Un redéclenchement remet les enveloppes à zéro avant l'attaque (au lieu de repartir du niveau atteint). */
  resetOnTrigger: boolean;
  /** Enveloppe à cinq étapes (`StageEnvelope`) pour le volume et le filtre, à la place des ADSR `amp` et `filter`. */
  stages: Stages | null;
  /** LFO sinusoïdal : vitesse (Hz) et profondeurs vers le volume (0 à 1), la coupure (octaves), la hauteur (demi-tons). */
  lfoRate: number;
  lfoAmp: number;
  lfoCutoff: number;
  lfoPitch: number;
}

export const DEFAULTS: VaSettings = {
  wave1: 'saw',
  wave2: 'saw',
  osc1: 1,
  osc2: 0,
  noise: 0,
  sub: 0,
  subWave: 'pulse',
  envPitch: 0,
  envPitch2: 0,
  fm: 0,
  interval: 0,
  detuneHz: 0,
  sync: false,
  width: 0.5,
  width2: null,
  envWidth2: 0,
  cutoff: 2000,
  resonance: 0,
  poles: 4,
  spread: 0,
  mode: 'lowpass',
  envAmount: 0,
  keyTrack: 0,
  drive: 1,
  glide: 0,
  level: 0.5,
  amp: [0.003, 0.2, 1, 0.08],
  filter: [0.003, 0.3, 0, 0.1],
  linearAttack: false,
  resetOnTrigger: false,
  stages: null,
  lfoRate: 0,
  lfoAmp: 0,
  lfoCutoff: 0,
  lfoPitch: 0,
};

/** Pas du calcul lent (dérive, écart des oscillateurs), en échantillons. */
const CONTROL = 32;

/** Coupure au-delà de laquelle (sans résonance) le filtre est retiré du circuit. */
export const OPEN = 20000;

/** Une voix complète : deux oscillateurs et du bruit, mélangeur, filtre en échelle, amplificateur, LFO. */
export class VaVoice {
  settings: VaSettings = { ...DEFAULTS, amp: [...DEFAULTS.amp], filter: [...DEFAULTS.filter] };
  /** Fréquence visée (la note jouée) et fréquence actuelle (qui glisse vers elle). */
  target = 110;
  private freq = 110;
  private readonly rate: number;
  private readonly one = new Oscillator();
  private readonly two = new Oscillator();
  private readonly three = new Oscillator();
  private readonly ladder: Ladder;
  readonly ampEnv: Envelope;
  private readonly filterEnv: Envelope;
  private readonly ampStages: StageEnvelope;
  private readonly filterStages: StageEnvelope;
  private readonly drift1: Drift;
  private readonly drift2: Drift;
  private lfoPhase = 0;
  /** Rapport de hauteur du vibrato, recalculé tous les `CONTROL` échantillons. */
  private vibrato = 1;
  /** Dérive et écart du second oscillateur, recalculés tous les `CONTROL` échantillons (ils bougent lentement). */
  private controlCount = 0;
  private ratio1 = 1;
  private ratio2 = 1;
  private interval2 = 1;
  private gated = false;
  private started = false;

  constructor(rate: number) {
    this.rate = rate;
    this.ladder = new Ladder(rate);
    this.ampEnv = new Envelope(rate);
    this.filterEnv = new Envelope(rate);
    this.ampStages = new StageEnvelope(rate);
    this.filterStages = new StageEnvelope(rate);
    this.drift1 = new Drift(rate / CONTROL);
    this.drift2 = new Drift(rate / CONTROL);
  }

  /** Forme sur mesure (une période, TABLE_SIZE points) pour les deux oscillateurs ; ils partent de la phase 0. */
  setTable(table: Float32Array): void {
    if (!this.one.table) {
      this.one.phase = 0;
      this.two.phase = 0;
    }
    this.one.table = table;
    this.two.table = table;
  }

  /** Porte (touche enfoncée ou non) ; une nouvelle note repart du niveau atteint, comme en analogique. */
  gate(on: boolean): void {
    if (on === this.gated) return;
    this.gated = on;
    if (on && !this.started) {
      this.freq = this.target;
      this.started = true;
    }
    for (const envelope of [this.ampEnv, this.filterEnv, this.ampStages, this.filterStages]) envelope.gate(on);
  }

  /**
   * Déclenchement (trigger) sans que la porte se ferme : les enveloppes repartent en attaque, du niveau
   * atteint ou de zéro (`resetOnTrigger`). Porte fermée : sans effet (l'ouverture déclenche déjà).
   */
  retrigger(): void {
    if (!this.gated) return;
    for (const envelope of [this.ampEnv, this.filterEnv, this.ampStages, this.filterStages]) {
      if (this.settings.resetOnTrigger) envelope.level = 0;
      envelope.gate(true);
    }
  }

  /** Volume retombé à zéro (seule compte l'enveloppe en service : ADSR ou cinq étapes). */
  get silent(): boolean {
    return (this.settings.stages ? this.ampStages : this.ampEnv).stage === 'idle';
  }

  next(): number {
    const set = this.settings;
    const glide = set.glide > 0 ? 1 - Math.exp(-4 / (set.glide * this.rate)) : 1;
    this.freq += (this.target - this.freq) * glide;
    let lfo = 0;
    if (set.lfoRate > 0) {
      this.lfoPhase = (this.lfoPhase + set.lfoRate / this.rate) % 1;
      lfo = Math.sin(2 * Math.PI * this.lfoPhase);
    }
    const [fa, fd, fs, fr] = set.filter;
    const sweep = set.stages ? this.filterStages.next(set.stages) : this.filterEnv.next(fa, fd, fs, fr);
    if (this.controlCount <= 0) {
      this.controlCount = CONTROL;
      // Vibrato au pas de contrôle (moins de 1 ms) : inaudible, et une puissance de moins par échantillon.
      this.vibrato = set.lfoPitch ? Math.pow(2, (set.lfoPitch * lfo) / 12) : 1;
      this.ratio1 = Math.pow(2, this.drift1.next() / 1200);
      this.ratio2 = Math.pow(2, this.drift2.next() / 1200);
      this.interval2 = Math.pow(2, set.interval / 12);
    }
    this.controlCount -= 1;
    const bend = set.envPitch * sweep;
    const base = (bend ? this.freq * Math.pow(2, bend / 12) : this.freq) * this.vibrato;
    const interval2 = set.envPitch2 ? Math.pow(2, (set.interval + set.envPitch2 * sweep) / 12) : this.interval2;
    const pitch1 = base * this.ratio1;
    let pitch2 = (base * interval2 + set.detuneHz) * this.ratio2;
    this.one.wave = set.wave1;
    this.two.wave = set.wave2;
    this.one.width = set.width;
    const width2 = (set.width2 ?? set.width) + set.envWidth2 * sweep;
    this.two.width = Math.min(0.98, Math.max(0.02, width2));
    const first = this.one.tick(pitch1 / this.rate);
    if (set.fm) pitch2 = Math.max(0, pitch2 * (1 + set.fm * first));
    const second = set.osc2 > 0 || set.sync ? this.two.tick(pitch2 / this.rate, set.sync ? this.one.wrapped : -1) : 0;
    let mix = set.osc1 * first + set.osc2 * second;
    if (set.sub > 0) {
      this.three.wave = set.subWave;
      this.three.width = 0.5;
      mix += set.sub * this.three.tick(pitch1 / 2 / this.rate);
    }
    if (set.noise > 0) mix += set.noise * (Math.random() * 2 - 1);
    this.ampEnv.linear = set.linearAttack;
    this.filterEnv.linear = set.linearAttack;
    let out = mix;
    if (set.cutoff < OPEN || set.resonance > 0 || set.envAmount !== 0 || set.mode !== 'lowpass') {
      const track = set.keyTrack * Math.log2(this.freq / 261.63);
      const octaves = set.envAmount * sweep + track + set.lfoCutoff * lfo;
      const cutoff = Math.min(0.45 * this.rate, Math.max(20, set.cutoff * Math.pow(2, octaves)));
      // Un souffle infime (−130 dB) : sans entrée, le filtre poussé au bout peut quand même partir seul.
      const input = mix * 0.5 * set.drive + (Math.random() - 0.5) * 6e-7;
      out = this.ladder.process(input, cutoff, set.resonance, set.poles, set.spread, set.mode) / Math.max(0.25, 0.5 * set.drive);
    }
    const [aa, ad, as, ar] = set.amp;
    let gain = (set.stages ? this.ampStages.next(set.stages) : this.ampEnv.next(aa, ad, as, ar)) * set.level;
    if (set.lfoAmp) gain *= 1 - set.lfoAmp * (0.5 - 0.5 * lfo);
    return out * gain;
  }
}
