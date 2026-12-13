// Cuivres de synthé : des accords de scies désaccordées dont le filtre s'ouvre à l'attaque puis retombe.
// Trois façons de les jouer (Magnus, SOS 1994 ; Reid, SOS 2001) :
// - « stab » : accords brefs et rythmés, enveloppes rapides (le cuivre des années 80, façon OB-Xa) ;
// - « swell » : attaque lente du filtre et du volume, l'accord gonfle ;
// - « cor » : attaque et decay bien plus lents, moins d'enveloppe, sustain du filtre plus haut.
// Le cutoff règle le timbre final : plus il est bas, plus l'ouverture à l'attaque se remarque. Désaccord
// (±cents) et octave du second oscillateur (effet de section) agissent en direct ; le reste, à l'accord suivant.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export type BrassStyle = 'stab' | 'swell' | 'horn';
export const BRASS_STYLES: BrassStyle[] = ['stab', 'swell', 'horn'];

export interface SynthBrassSettings {
  style: BrassStyle;
  /** Potards de 0 à 1. */
  cutoff: number;
  amount: number;
  detune: number;
  /** Second oscillateur une octave au-dessus (section). */
  octave: boolean;
  /** Vélocité vers la quantité d'enveloppe : premier temps appuyé, contretemps plus doux. */
  velocity: boolean;
}

type Adsr = [number, number, number, number];
/** Enveloppes de l'amplificateur et du filtre (A, D en s ; S de 0 à 1 ; R en s), et part d'enveloppe gardée. */
const SHAPES: Record<BrassStyle, { amp: Adsr; filter: Adsr; scale: number }> = {
  stab: { amp: [0.004, 0.5, 0.75, 0.12], filter: [0.012, 0.32, 0.2, 0.12], scale: 1 },
  swell: { amp: [0.2, 0.6, 0.85, 0.3], filter: [0.24, 0.6, 0.5, 0.3], scale: 1 },
  horn: { amp: [0.12, 0.9, 0.9, 0.45], filter: [0.3, 1.1, 0.65, 0.45], scale: 0.6 },
};

export const TEMPO = 120;
const BEAT = 60 / TEMPO;
/** Accords (MIDI) : do majeur, puis si bémol majeur, en position serrée. */
const CHORDS = [
  [48, 55, 60, 64],
  [46, 53, 58, 62],
];
/** Rythme d'une mesure : départ et durée tenue (en temps), et appui (vélocité). */
const STAB_HITS = [
  { beat: 0, hold: 0.4, accent: 1 },
  { beat: 1.5, hold: 0.4, accent: 0.55 },
  { beat: 2.5, hold: 0.4, accent: 0.55 },
  { beat: 3, hold: 0.9, accent: 0.8 },
];
const LONG_HITS = [{ beat: 0, hold: 3.4, accent: 1 }];
export const BAR = 4 * BEAT;

export const brassCutoff = (position: number): number => 180 * Math.pow(2, 3.5 * position);
/** Quantité d'enveloppe de filtre, en octaves. */
export const brassAmount = (settings: Pick<SynthBrassSettings, 'style' | 'amount'>): number => 4.5 * settings.amount * SHAPES[settings.style].scale;
/** Désaccord du second oscillateur, en cents (Magnus : ±6 cents). */
export const brassDetune = (position: number): number => 14 * position;

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
export const brassHits = (style: BrassStyle) => (style === 'stab' ? STAB_HITS : LONG_HITS);

/** Contour approché de l'enveloppe de filtre (0 à 1), touche tenue `hold` s, au temps `time`. */
export function brassContour(style: BrassStyle, time: number, hold: number): number {
  const [attack, decay, sustain, release] = SHAPES[style].filter;
  const held = (moment: number): number =>
    moment < attack ? moment / attack : sustain + (1 - sustain) * Math.exp((-4 * (moment - attack)) / decay);
  if (time < 0) return 0;
  if (time < hold) return held(time);
  return held(hold) * Math.exp((-4 * (time - hold)) / release);
}

/** Cutoff (Hz) au temps `time` depuis le début de la mesure. */
export function brassCutoffAt(settings: SynthBrassSettings, time: number): number {
  let level = 0;
  for (const hit of brassHits(settings.style)) {
    const from = hit.beat * BEAT;
    if (time < from) break;
    const accent = settings.velocity ? hit.accent : 1;
    level = accent * brassContour(settings.style, time - from, hit.hold * BEAT);
  }
  return brassCutoff(settings.cutoff) * Math.pow(2, brassAmount(settings) * level);
}

/** Deux mesures en boucle (carte) ou `bars` mesures (test). */
export class SynthBrass {
  private readonly ctx: AudioContext;
  private readonly start: number;
  private readonly bars: number;
  private readonly voices: VaNode[] = [];
  private settings: SynthBrassSettings;
  private bar = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: SynthBrassSettings, bars = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.bars = bars;
    this.start = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  /** Secondes écoulées depuis le départ. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  private interval(settings: SynthBrassSettings): number {
    return (settings.octave ? 12 : 0) + brassDetune(settings.detune) / 100;
  }

  private schedule(): void {
    while (!this.done && this.start + this.bar * BAR < this.ctx.currentTime + 0.4) {
      if (this.bars && this.bar >= this.bars) {
        window.clearInterval(this.timer);
        window.setTimeout(() => this.finish(), (this.start + this.bar * BAR - this.ctx.currentTime + 0.6) * 1000);
        return;
      }
      const chord = CHORDS[this.bar % CHORDS.length];
      for (const hit of brassHits(this.settings.style)) this.play(chord, this.start + this.bar * BAR + hit.beat * BEAT, hit.hold * BEAT, hit.accent);
      this.bar += 1;
    }
  }

  private play(chord: number[], at: number, hold: number, accent: number): void {
    const settings = this.settings;
    const shape = SHAPES[settings.style];
    const amount = brassAmount(settings) * (settings.velocity ? accent : 1);
    const length = hold + 1.5 * shape.amp[3] + 0.1;
    for (const midi of chord) {
      // Magnus : un oscillateur à -6 cents, l'autre à +6 ; ici le second monte de tout l'écart.
      const voice = new VaNode(
        this.ctx,
        {
          wave1: 'saw',
          wave2: 'saw',
          osc1: 1,
          osc2: 0.8,
          interval: this.interval(settings),
          cutoff: brassCutoff(settings.cutoff),
          resonance: 0.15,
          poles: 4,
          keyTrack: 0.5,
          envAmount: amount,
          filter: shape.filter,
          amp: shape.amp,
          level: 0.06 * (settings.velocity ? 0.75 + 0.25 * accent : 1),
        },
        roomOutput(this.ctx),
      );
      voice.note(hz(midi), at, hold);
      voice.release(at - this.ctx.currentTime + length);
      this.voices.push(voice);
      window.setTimeout(
        () => {
          const index = this.voices.indexOf(voice);
          if (index >= 0) this.voices.splice(index, 1);
        },
        (at - this.ctx.currentTime + length) * 1000,
      );
    }
  }

  set(settings: SynthBrassSettings): void {
    this.settings = settings;
    const now = this.ctx.currentTime;
    for (const voice of this.voices) voice.param('interval', (param) => param.setTargetAtTime(this.interval(settings), now, 0.03));
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const voice of this.voices) voice.end(0.15);
    this.onEnd = null;
    this.finish();
  }
}

export function playSynthBrass(settings: SynthBrassSettings): SynthBrass | null {
  const ctx = audioContext();
  return ctx ? new SynthBrass(ctx, settings) : null;
}

/** Test d'oreille : deux mesures avec chaque réglage, l'un après l'autre. */
export function playSynthBrasses(list: SynthBrassSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: SynthBrass | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new SynthBrass(ctx, settings, 2);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
