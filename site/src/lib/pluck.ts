// Plucks et stabs : des sons courts, sans sustain, plus brillants au début qu'à la fin (Reid, Synth
// Secrets 19 : un son percussif est le plus fort et le plus brillant à son départ, puis s'éteint).
// - « pluck » : une phrase de notes seules ; enveloppes de filtre et de volume en attaque et decay ;
// - « stab » : une seule touche joue tout un accord (mémoire d'accord : Chord Hold du Polysix, mode CHORD
//   du minilogue xd) ; d'après Truss (MusicRadar 2023) : accord mineur de septième, second oscillateur une
//   octave au-dessus et désaccordé, passe-bas 12 dB fermé, enveloppe de filtre brève et forte.
// Decay, enveloppe et cutoff valent à la note suivante ; le sustain, mis à fond, montre ce qui casse le pluck.

import { audioContext, VaNode } from './audio';
import { buildEffect, type EffectRack, type EffectSettings } from './effects';
import { roomOutput } from './room';

export type PluckKind = 'pluck' | 'stab';
export const PLUCK_KINDS: PluckKind[] = ['pluck', 'stab'];

export interface PluckStabSettings {
  kind: PluckKind;
  /** Potards de 0 à 1. */
  decay: number;
  amount: number;
  cutoff: number;
  /** Sustain au maximum (le contre-exemple). */
  sustain: boolean;
  reverb: boolean;
}

export const TEMPO = 124;
const BEAT = 60 / TEMPO;
export const BAR = 4 * BEAT;
/** Phrase de pluck (une mesure, en croches) : arpège de la mineur, puis de fa. */
const PLUCK_LINE = [57, 64, 69, 72, 53, 60, 65, 69];
/** Stabs : fondamentale et temps (en temps) ; l'accord mineur de septième suit chaque touche. */
const STAB_HITS = [
  { root: 57, beat: 0 },
  { root: 57, beat: 1.5 },
  { root: 55, beat: 2.5 },
  { root: 53, beat: 3.5 },
];
export const MINOR_SEVENTH = [0, 3, 7, 10];
const HOLD = 0.16;

/** Decay du filtre et du volume, de 60 ms à 1,2 s. */
export const pluckDecay = (position: number): number => 0.06 * Math.pow(20, position);
/** Cutoff de base : de 120 Hz à 2 kHz. */
export const pluckCutoff = (position: number): number => 120 * Math.pow(2, 4 * position);
/** Quantité d'enveloppe de filtre, en octaves. */
export const pluckAmount = (position: number): number => 6 * position;

const REVERB: EffectSettings = { kind: 'reverb', source: 'pad', time: 0.09, feedback: 0.8, depth: 0, rate: 0.5 };
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Contour (0 à 1) de l'enveloppe d'une note tenue `HOLD` s : attaque nulle, decay, sustain 0 ou 1. */
export function pluckContour(settings: PluckStabSettings, time: number): number {
  if (time < 0) return 0;
  if (settings.sustain) return time < HOLD ? 1 : Math.exp((-4 * (time - HOLD)) / 0.15);
  return Math.exp((-4 * time) / pluckDecay(settings.decay));
}

/** Départs des notes d'une mesure, en secondes. */
export const pluckStarts = (kind: PluckKind): number[] => (kind === 'pluck' ? PLUCK_LINE.map((_, index) => index * BEAT * 0.5) : STAB_HITS.map((hit) => hit.beat * BEAT));

/** Cutoff (Hz) au temps `time` depuis le début de la mesure (la dernière note partie). */
export function pluckCutoffAt(settings: PluckStabSettings, time: number): number {
  let from = 0;
  for (const start of pluckStarts(settings.kind)) if (time >= start) from = start;
  return pluckCutoff(settings.cutoff) * Math.pow(2, pluckAmount(settings.amount) * pluckContour(settings, time - from));
}

/** La phrase en boucle (carte) ou `bars` mesures (test). */
export class Pluck {
  private readonly ctx: AudioContext;
  private readonly start: number;
  private readonly bars: number;
  private readonly rack: EffectRack | null;
  private readonly voices: VaNode[] = [];
  private settings: PluckStabSettings;
  private bar = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: PluckStabSettings, bars = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.bars = bars;
    this.rack = settings.reverb ? buildEffect(ctx, REVERB) : null;
    this.start = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  /** Secondes écoulées depuis le départ. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  private schedule(): void {
    while (!this.done && this.start + this.bar * BAR < this.ctx.currentTime + 0.4) {
      if (this.bars && this.bar >= this.bars) {
        window.clearInterval(this.timer);
        window.setTimeout(() => this.finish(), (this.start + this.bar * BAR - this.ctx.currentTime + 1.2) * 1000);
        return;
      }
      const from = this.start + this.bar * BAR;
      if (this.settings.kind === 'pluck') {
        PLUCK_LINE.forEach((midi, index) => this.play([midi], from + index * BEAT * 0.5));
      } else {
        for (const hit of STAB_HITS) this.play(MINOR_SEVENTH.map((step) => hit.root + step), from + hit.beat * BEAT);
      }
      this.bar += 1;
    }
  }

  private play(notes: number[], at: number): void {
    const settings = this.settings;
    const decay = settings.sustain ? 0.3 : pluckDecay(settings.decay);
    const sustain = settings.sustain ? 1 : 0;
    const stab = settings.kind === 'stab';
    const length = HOLD + (settings.sustain ? 0.3 : decay) + 0.15;
    for (const midi of notes) {
      const voice = new VaNode(
        this.ctx,
        {
          wave1: 'saw',
          wave2: stab ? 'pulse' : 'saw',
          width: 0.5,
          osc1: 1,
          osc2: stab ? 0.6 : 0.5,
          // Stab : second oscillateur une octave au-dessus, désaccordé de 10 cents (Truss).
          interval: stab ? 12.1 : 0.07,
          cutoff: pluckCutoff(settings.cutoff),
          resonance: stab ? 0.2 : 0.35,
          poles: stab ? 2 : 4,
          keyTrack: 0.5,
          envAmount: pluckAmount(settings.amount),
          filter: [0.001, decay, sustain, 0.15],
          amp: [0.002, settings.sustain ? 0.3 : decay * 1.3, sustain, 0.12],
          level: stab ? 0.05 : 0.11,
        },
        this.rack ? this.rack.input : roomOutput(this.ctx),
      );
      voice.note(hz(midi), at, HOLD);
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

  set(settings: PluckStabSettings): void {
    this.settings = settings;
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    window.setTimeout(() => this.rack?.stop(), 3000);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const voice of this.voices) voice.end(0.05);
    this.onEnd = null;
    this.finish();
  }
}

export function playPluckStab(settings: PluckStabSettings): Pluck | null {
  const ctx = audioContext();
  return ctx ? new Pluck(ctx, settings) : null;
}

/** Test d'oreille : deux mesures avec chaque réglage, l'un après l'autre. */
export function playPluckStabs(list: PluckStabSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Pluck | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Pluck(ctx, settings, 2);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
