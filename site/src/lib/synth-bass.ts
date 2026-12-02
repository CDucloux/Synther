// Basses de synthé : trois familles sur une même ligne en croches (ligne originale, en la).
// - Ronde : scie, volume tenu (maintien plein, petit relâchement), le filtre s'ouvre un peu à chaque note.
// - Pincée : le volume et le filtre retombent sans maintien, comme une corde pincée.
// - Sub : triangle presque nu, sans enveloppe de filtre : une fondation, pas un timbre.
// Options : un second oscillateur une octave sous la note (« sub », en carré), et de la résonance, qui
// sur une échelle de Moog classique creuse le grave (le Messenger, lui, le préserve : manuel p. 17).
// Coupure et quantité d'enveloppe agissent en direct.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';
import { liveSet, midiHz, StepPlayer, type Step } from './stepper';

export type BassKind = 'round' | 'plucked' | 'sub';

export interface SynthBassSettings {
  kind: BassKind;
  /** Coupure, 0 à 1 (de 80 Hz à 2,5 kHz environ). */
  cutoff: number;
  /** Quantité d'enveloppe de filtre, 0 à 1. */
  envelope: number;
  /** Second oscillateur une octave plus bas. */
  sub: boolean;
  /** Forte résonance (le grave se creuse). */
  resonance: boolean;
}

/** La ligne : deux mesures de croches (MIDI), la1 et ses octaves, puis fa et sol. */
const LINE = [33, 45, 33, 45, 33, 45, 43, 45, 29, 41, 29, 41, 31, 43, 31, 43];
export const BASS_LINE: Step[] = LINE.map((midi) => ({ freq: midiHz(midi) }));
/** Une croche à 120 à la noire. */
export const BASS_STEP = 0.25;

/** Coupure en hertz. */
export function bassCutoff(position: number): number {
  return 80 * Math.pow(2, 5 * position);
}

/** Enveloppes de chaque famille : volume et filtre (attaque, chute, maintien, relâchement). */
export const BASS_SHAPES: Record<BassKind, { amp: [number, number, number, number]; filter: [number, number, number, number]; gate: number }> = {
  round: { amp: [0.004, 0.3, 1, 0.1], filter: [0.003, 0.3, 0, 0.1], gate: 0.8 },
  plucked: { amp: [0.002, 0.32, 0, 0.08], filter: [0.001, 0.14, 0, 0.08], gate: 0.8 },
  sub: { amp: [0.012, 0.3, 1, 0.08], filter: [0.003, 0.3, 0, 0.1], gate: 0.8 },
};

function patch(settings: SynthBassSettings) {
  const shape = BASS_SHAPES[settings.kind];
  const sub = settings.kind === 'sub';
  return {
    wave1: sub ? ('triangle' as const) : ('saw' as const),
    wave2: 'pulse' as const,
    width: 0.5,
    osc1: 1,
    osc2: settings.sub ? 0.7 : 0,
    interval: -12,
    cutoff: sub ? 900 : bassCutoff(settings.cutoff),
    resonance: settings.resonance ? 0.85 : 0,
    keyTrack: 0.5,
    envAmount: sub ? 0 : 4 * settings.envelope,
    amp: shape.amp,
    filter: shape.filter,
    level: sub ? 0.42 : 0.3,
  };
}

/** La ligne de basse, en boucle (carte) ou `count` notes (test). */
export class SynthBass {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly player: StepPlayer;
  private settings: SynthBassSettings;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: SynthBassSettings, loop: boolean, count = BASS_LINE.length) {
    this.ctx = ctx;
    this.settings = settings;
    this.va = new VaNode(ctx, patch(settings), roomOutput(ctx));
    this.player = new StepPlayer(ctx, this.va, BASS_LINE.slice(0, count), {
      step: () => BASS_STEP,
      gate: () => BASS_SHAPES[this.settings.kind].gate,
      loop,
    });
    this.player.onEnd = () => this.onEnd?.();
  }

  get step(): number {
    return this.player.playing;
  }

  set(settings: SynthBassSettings): void {
    this.settings = settings;
    liveSet(this.va, this.ctx, patch(settings));
  }

  stop(): void {
    this.player.stop();
  }
}

/** La ligne en boucle, pour la carte. */
export function playSynthBass(settings: SynthBassSettings): SynthBass | null {
  const ctx = audioContext();
  return ctx ? new SynthBass(ctx, settings, true) : null;
}

/** Test d'oreille : huit notes avec chaque réglage, l'un après l'autre. */
export function playSynthBasses(list: SynthBassSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: SynthBass | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new SynthBass(ctx, settings, false, 8);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
