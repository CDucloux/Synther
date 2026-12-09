// Chœurs de synthé (Synth Secrets n° 23 et 15). Une voix = une source riche (impulsion arrondie, la forme
// la plus proche des cordes vocales selon Reid) passée par trois filtres passe-bande fixes : les formants.
// Les filtres ne suivent pas la note (un seul banc pour tout l'accord, comme chez Reid et dans le
// Human Voice du Roland VP330) : la voyelle reste la même quand l'accord change.
// - Voyelles : les trois premiers formants d'une voix d'homme (Reid, d'après les mesures de Peterson et
//   Barney, 1952). Gains de « i » d'après Reid (0, −15 et −9 dB) ; ceux des autres voyelles et la largeur
//   des bandes (une centaine de hertz, un peu plus dans l'aigu) sont reconstitués.
// - Chœur : deux oscillateurs un peu désaccordés par note, vibratos décalés, puis l'ensemble à trois lignes
//   (`effects.ts`). Sans lui, une voix par note, au vibrato régulier.
// Voyelle, formants et chœur agissent en direct (la voyelle glisse d'une position à l'autre).

import { audioContext, VaNode } from './audio';
import { buildEffect, type EffectRack, type EffectSettings } from './effects';
import { roomOutput } from './room';

export type Vowel = 'i' | 'u' | 'e' | 'a';

export interface ChoirSettings {
  vowel: Vowel;
  /** Banc de formants (sinon : la source seule). */
  formants: boolean;
  /** Plusieurs voix par note et ensemble (sinon : une voix par note). */
  choir: boolean;
}

/** Trois premiers formants (Hz), voix d'homme, et mot anglais où on les mesure. */
/** `trim` égalise le volume des voyelles (mesuré : un F1 bas tombe sur les fondamentales de l'accord). */
export const VOWELS: Record<Vowel, { formants: [number, number, number]; gains: [number, number, number]; word: string; trim: number }> = {
  i: { formants: [270, 2300, 3000], gains: [0, -15, -9], word: 'leap', trim: 0.6 },
  u: { formants: [300, 870, 2250], gains: [0, -6, -18], word: 'loop', trim: 0.65 },
  e: { formants: [530, 1850, 2500], gains: [0, -6, -12], word: 'let', trim: 1 },
  a: { formants: [660, 1700, 2400], gains: [0, -4, -10], word: 'lap', trim: 1 },
};
export const VOWEL_ORDER: Vowel[] = ['u', 'a', 'e', 'i'];

/** Largeur d'un formant (Hz) : une centaine de hertz, un peu plus dans l'aigu. */
export function formantWidth(freq: number): number {
  return 80 + 0.04 * freq;
}

/** Accords tenus (notes MIDI) : la mineur, fa, do, sol, en voix d'hommes et d'alti. */
export const CHOIR_CHORDS = [
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [48, 55, 60, 64],
  [43, 55, 59, 62],
];
export const CHOIR_CHORD = 2.6;
const HOLD = 2.3;
const ATTACK = 0.28;
const RELEASE = 0.7;
/** Vibrato (Hz, demi-tons) ; en chœur, chaque voix a sa vitesse. */
const VIBRATO = { rate: 5.4, depth: 0.12 };
const DETUNE = 0.09;
/** Compense le niveau perdu dans les bandes étroites. */
const MAKEUP = 3.2;
const LEVEL = 0.045;
/** Une voix par note : remonte le niveau pour que seul le nombre de voix change à l'oreille. */
const SOLO_BOOST = 1.5;
const ENSEMBLE: EffectSettings = { kind: 'ensemble', source: 'pad', time: 0.007, feedback: 0, depth: 0.7, rate: 0.7 };

export const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Réponse du banc (gain linéaire, 0 à 1) à `freq` : somme des trois passe-bandes. */
export function formantResponse(vowel: Vowel, freq: number): number {
  const { formants, gains } = VOWELS[vowel];
  return formants.reduce((sum, centre, index) => {
    const q = centre / formantWidth(centre);
    const ratio = freq / centre - centre / freq;
    return sum + Math.pow(10, gains[index] / 20) / Math.sqrt(1 + q * q * ratio * ratio);
  }, 0);
}

/** Le banc de formants : trois passe-bandes en parallèle, chacun son gain. */
class FormantBank {
  readonly input: GainNode;
  readonly output: GainNode;
  private readonly bands: { filter: BiquadFilterNode; gain: GainNode }[];
  private readonly ctx: AudioContext;

  constructor(ctx: AudioContext, vowel: Vowel) {
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.output.gain.value = MAKEUP;
    this.bands = [0, 1, 2].map(() => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const gain = ctx.createGain();
      this.input.connect(filter).connect(gain).connect(this.output);
      return { filter, gain };
    });
    this.set(vowel, 0);
  }

  /** Voyelle `vowel`, atteinte en `glide` secondes environ. */
  set(vowel: Vowel, glide = 0.08): void {
    const { formants, gains, trim } = VOWELS[vowel];
    const now = this.ctx.currentTime;
    this.bands.forEach(({ filter, gain }, index) => {
      const centre = formants[index];
      const level = trim * Math.pow(10, gains[index] / 20);
      if (glide === 0) {
        filter.frequency.value = centre;
        filter.Q.value = centre / formantWidth(centre);
        gain.gain.value = level;
        return;
      }
      filter.frequency.setTargetAtTime(centre, now, glide);
      filter.Q.setTargetAtTime(centre / formantWidth(centre), now, glide);
      gain.gain.setTargetAtTime(level, now, glide);
    });
  }
}

/** La suite d'accords chantée, en boucle (carte) ou `count` accords (test). */
export class Choir {
  private readonly ctx: AudioContext;
  private readonly source: GainNode;
  private readonly bank: FormantBank;
  private readonly direct: GainNode;
  private readonly sum: GainNode;
  private readonly wet: GainNode;
  private readonly rack: EffectRack;
  private readonly voices: VaNode[] = [];
  private readonly start: number;
  private readonly count: number;
  private settings: ChoirSettings;
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: ChoirSettings, count = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.count = count;
    this.source = ctx.createGain();
    this.bank = new FormantBank(ctx, settings.vowel);
    this.direct = ctx.createGain();
    this.sum = ctx.createGain();
    this.wet = ctx.createGain();
    this.rack = buildEffect(ctx, ENSEMBLE);
    this.source.connect(this.bank.input);
    this.source.connect(this.direct);
    this.bank.output.connect(this.sum);
    this.direct.connect(this.sum);
    this.sum.connect(roomOutput(ctx));
    this.sum.connect(this.wet).connect(this.rack.input);
    this.route(settings, true);
    this.start = ctx.currentTime + 0.05;
    this.next = this.start;
    this.timer = window.setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  /** Formants ou source seule, ensemble ou non. */
  private route(settings: ChoirSettings, now = false): void {
    const at = this.ctx.currentTime;
    const apply = (param: AudioParam, value: number): void => {
      if (now) param.value = value;
      else param.setTargetAtTime(value, at, 0.05);
    };
    apply(this.bank.output.gain, settings.formants ? MAKEUP : 0);
    apply(this.direct.gain, settings.formants ? 0 : 1);
    apply(this.wet.gain, settings.choir ? 1 : 0);
  }

  private schedule(): void {
    while (!this.done && this.next < this.ctx.currentTime + 0.4) {
      if (this.count && this.index >= this.count) {
        window.clearInterval(this.timer);
        window.setTimeout(() => this.finish(), (this.next - this.ctx.currentTime + RELEASE) * 1000);
        return;
      }
      this.sing(CHOIR_CHORDS[this.index % CHOIR_CHORDS.length], this.next);
      this.index += 1;
      this.next += CHOIR_CHORD;
    }
  }

  private sing(chord: number[], at: number): void {
    const { choir } = this.settings;
    const length = HOLD + 2 * RELEASE;
    chord.forEach((midi, place) => {
      const voice = new VaNode(
        this.ctx,
        {
          wave1: 'pulse',
          wave2: 'pulse',
          width: 0.22,
          osc1: 1,
          osc2: choir ? 0.9 : 0,
          interval: choir ? DETUNE * (place % 2 ? 1 : -1) : 0,
          cutoff: 3600,
          poles: 2,
          keyTrack: 0,
          amp: [ATTACK, 0.3, 1, RELEASE],
          lfoRate: choir ? VIBRATO.rate * (0.86 + 0.09 * place) : VIBRATO.rate,
          lfoPitch: VIBRATO.depth,
          level: choir ? LEVEL : LEVEL * SOLO_BOOST,
        },
        this.source,
      );
      voice.note(hz(midi), at, HOLD);
      voice.release(at - this.ctx.currentTime + length);
      this.voices.push(voice);
      window.setTimeout(
        () => {
          const position = this.voices.indexOf(voice);
          if (position >= 0) this.voices.splice(position, 1);
        },
        (at - this.ctx.currentTime + length) * 1000,
      );
    });
  }

  /** Index de l'accord en cours (pour le tracé). */
  get chord(): number {
    return Math.max(0, Math.floor((this.ctx.currentTime - this.start) / CHOIR_CHORD)) % CHOIR_CHORDS.length;
  }

  set(settings: ChoirSettings): void {
    if (settings.vowel !== this.settings.vowel) this.bank.set(settings.vowel);
    this.settings = settings;
    this.route(settings);
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    this.rack.stop();
    window.setTimeout(() => {
      this.source.disconnect();
      this.sum.disconnect();
      this.wet.disconnect();
    }, 500);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const voice of this.voices) voice.end(0.4);
    this.finish();
  }
}

export function playChoir(settings: ChoirSettings): Choir | null {
  const ctx = audioContext();
  return ctx ? new Choir(ctx, settings) : null;
}

/** Test d'oreille : un accord avec chaque réglage, l'un après l'autre. */
export function playChoirs(list: ChoirSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Choir | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Choir(ctx, settings, 1);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
