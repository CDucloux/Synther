// Cuivres (Synth Secrets n° 24 à 27) : le patch de cuivre de Reid sur un synthé à une scie.
// Une scie, un volume qui monte vite (sans être instantané) et retombe tout de suite, un filtre presque
// fermé qu'une enveloppe ouvre plus lentement (les aigus « parlent » après le grave), suivi du clavier,
// un peu de résonance. Au début de chaque note, un triangle vers 80 Hz secoue le filtre (le growl, qui
// imite l'instabilité du début de note) ; une fois la note posée, un vibrato léger vers 5 Hz.
// Un seul LFO dans le moteur : il fait le growl pendant l'attaque, puis passe au vibrato.
// Trois réglages « qui cassent le cuivre » d'après Reid : autre onde, attaque instantanée, forte résonance.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export type BrassRegister = 'trumpet' | 'trombone' | 'tuba';
export type BrassFault = 'none' | 'square' | 'instant' | 'resonance';

export interface BrassSettings {
  register: BrassRegister;
  /** Force du souffle, 0 à 1 : plus fort = attaque plus rapide, filtre plus ouvert, plus de résonance. */
  breath: number;
  growl: boolean;
  vibrato: boolean;
  fault: BrassFault;
}

/** Note de base de la phrase pour chaque registre (si bémol, une octave d'écart entre chaque). */
export const ROOT: Record<BrassRegister, number> = { trumpet: 233.08, trombone: 116.54, tuba: 58.27 };

/** Phrase de la carte : demi-tons au-dessus de la base, départ et durée de chaque note (secondes). */
export const PHRASE = [
  { step: 0, at: 0, length: 0.3 },
  { step: 5, at: 0.4, length: 0.3 },
  { step: 9, at: 0.8, length: 0.3 },
  { step: 12, at: 1.2, length: 1.7 },
];
export const PHRASE_SECONDS = 3.2;

/** Repères du patch, d'après le Minimoog de Reid (n° 26) et ses ordres de grandeur (n° 25). */
export const GROWL = { rate: 80, /** durée du growl après le début de la note */ length: 0.25 };
export const VIBRATO = { rate: 5, /** début, puis montée */ delay: 0.35, rise: 0.5, /** demi-ton */ depth: 0.12 };
const RESONANCE = { normal: 0.2, fault: 0.9 };

export interface Contour {
  attack: number;
  /** Enveloppe de filtre : attaque, chute, maintien, relâchement. */
  filter: [number, number, number, number];
  /** Profondeur de l'enveloppe de filtre, en octaves. */
  amount: number;
  resonance: number;
}

/** Enveloppes et filtre que donnent ces réglages. */
export function contour(settings: BrassSettings): Contour {
  const { breath, fault } = settings;
  const instant = fault === 'instant';
  return {
    // Reid : 100 ms au volume ; souffler plus fort raccourcit l'attaque.
    attack: instant ? 0.002 : 0.13 - 0.07 * breath,
    // Reid : filtre en 600 ms, chute en 800 ms vers la moitié.
    filter: instant ? [0.002, 0.8, 0.5, 0.05] : [0.6 - 0.25 * breath, 0.8, 0.5, 0.05],
    amount: 3.2 + 2.6 * breath,
    resonance: fault === 'resonance' ? RESONANCE.fault : RESONANCE.normal + 0.15 * breath,
  };
}

/** Profondeurs du LFO `t` secondes après le début de la note. */
export function modulationAt(settings: BrassSettings, t: number): { rate: number; cutoff: number; pitch: number } {
  if (settings.growl && t < GROWL.length) {
    const fade = 1 - t / GROWL.length;
    return { rate: GROWL.rate, cutoff: (0.35 + 0.5 * settings.breath) * fade * fade, pitch: 0 };
  }
  if (settings.vibrato && t > VIBRATO.delay) {
    const rise = Math.min(1, (t - VIBRATO.delay) / VIBRATO.rise);
    return { rate: VIBRATO.rate, cutoff: 0, pitch: VIBRATO.depth * rise };
  }
  return { rate: VIBRATO.rate, cutoff: 0, pitch: 0 };
}

function engine(settings: BrassSettings) {
  const shape = contour(settings);
  return {
    wave1: settings.fault === 'square' ? ('pulse' as const) : ('saw' as const),
    width: 0.5,
    amp: [shape.attack, 0.1, 1, 0.04] as [number, number, number, number],
    filter: shape.filter,
    envAmount: shape.amount,
    resonance: shape.resonance,
  };
}

const TICK = 15;
const LEVEL = 0.2;
/** Coupure au repos pour la note de référence (Do3, 261 Hz) : filtre presque fermé, qui suit le clavier. */
const CLOSED = 150;

/** Une voix de cuivre qui joue des notes détachées ; `set` agit en direct. */
export class BrassVoice {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly starts: number[];
  private settings: BrassSettings;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: BrassSettings, notes: { freq: number; at: number; length: number }[]) {
    this.ctx = ctx;
    this.settings = settings;
    const now = ctx.currentTime + 0.04;
    const shape = engine(settings);
    this.va = new VaNode(ctx, { ...shape, cutoff: CLOSED, keyTrack: 0.9, poles: 4, level: LEVEL, lfoRate: VIBRATO.rate }, roomOutput(ctx));
    this.va.param('resonance', (param) => (param.value = shape.resonance));
    for (const note of notes) this.va.note(note.freq, now + note.at, note.length);
    this.starts = notes.map((note) => now + note.at);
    const end = Math.max(...notes.map((note) => note.at + note.length));
    this.va.release(end + 0.5);
    this.timer = window.setInterval(() => this.tick(), TICK);
    window.setTimeout(() => this.finish(), (end + 0.15) * 1000);
  }

  /** Secondes depuis le début de la note en cours (négatif avant la première). */
  sinceNote(): number {
    const now = this.ctx.currentTime;
    const started = this.starts.filter((start) => start <= now);
    return started.length ? now - started[started.length - 1] : -1;
  }

  set(settings: BrassSettings): void {
    this.settings = settings;
    const shape = engine(settings);
    this.va.set({ wave1: shape.wave1, amp: shape.amp, filter: shape.filter, envAmount: shape.envAmount });
    this.va.param('resonance', (param) => param.setTargetAtTime(shape.resonance, this.ctx.currentTime, 0.03));
  }

  private tick(): void {
    const t = this.sinceNote();
    if (t < 0) return;
    const { rate, cutoff, pitch } = modulationAt(this.settings, t + TICK / 1000);
    this.va.set({ lfoRate: rate, lfoCutoff: cutoff, lfoPitch: pitch });
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    this.va.end(0.2);
    this.finish();
  }
}

/** La phrase de la carte dans le registre choisi. */
export function phraseNotes(register: BrassRegister): { freq: number; at: number; length: number }[] {
  return PHRASE.map(({ step, at, length }) => ({ freq: ROOT[register] * Math.pow(2, step / 12), at, length }));
}

/** Joue des notes de cuivre (par défaut la phrase de la carte), ou null sans audio. */
export function playBrass(settings: BrassSettings, notes = phraseNotes(settings.register)): BrassVoice | null {
  const ctx = audioContext();
  return ctx ? new BrassVoice(ctx, settings, notes) : null;
}
