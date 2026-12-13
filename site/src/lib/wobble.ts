// Wobble, sirènes et lasers : un LFO (ou une enveloppe très rapide) qui fait bouger le son en rythme.
// - « wobble » : basse (scie + sub) dans un passe-bas 4 pôles ; un LFO calé sur le tempo ouvre et ferme le
//   cutoff (sinus) ; il repart de zéro à chaque note (retrigger) ou tourne librement ;
// - « sirène » : un oscillateur dont la hauteur suit le LFO (triangle = « woo-woo », dent descendante,
//   montante, carré = alarme à deux tons) ;
// - « laser » : le filtre qui siffle seul (résonance au bout, oscillateurs coupés), dont la coupure tombe
//   très vite à chaque tir.
// Le mouvement est calculé ici (`wobbleCutoff`, `sirenPitch`, `laserCutoff`) et programmé point par point sur
// l'horloge audio : le tracé et le son lisent les mêmes formules.

import { audioContext, VaNode } from './audio';
import type { VaSettings } from './va';
import { roomOutput } from './room';

export type WobbleKind = 'wobble' | 'siren' | 'laser';
export const WOBBLE_KINDS: WobbleKind[] = ['wobble', 'siren', 'laser'];
export type LfoShape = 'sine' | 'triangle' | 'down' | 'up' | 'square';
export const LFO_SHAPES: LfoShape[] = ['triangle', 'down', 'up', 'square'];

/** Divisions du LFO de la wobble, en fraction de ronde (1/8 de triolet compris). */
export const DIVISIONS = [
  { name: '1/2', beats: 2 },
  { name: '1/4', beats: 1 },
  { name: '1/8', beats: 0.5 },
  { name: '1/8T', beats: 1 / 3 },
  { name: '1/16', beats: 0.25 },
];

export interface WobbleSettings {
  kind: WobbleKind;
  /** Wobble : indice dans `DIVISIONS` ; sirène : vitesse 0 à 1 ; laser : cadence des tirs 0 à 1. */
  speed: number;
  /** Profondeur (wobble, sirène) ou longueur de la chute (laser), 0 à 1. */
  depth: number;
  /** Résonance, 0 à 1 (wobble). */
  resonance: number;
  /** Forme du LFO (sirène) ; la wobble prend un sinus (mouvement plus doux, Jenkins, SOS 2010). */
  shape: LfoShape;
  /** Wobble : le LFO repart de zéro à chaque note. */
  retrigger: boolean;
}

/** Tempo de la wobble (dubstep, 140 BPM). */
export const TEMPO = 140;
const BEAT = 60 / TEMPO;
/** Ligne de basse : deux mesures, quatre notes de longueurs inégales (en temps). */
const LINE = [
  { midi: 28, beats: 3 },
  { midi: 28, beats: 1 },
  { midi: 31, beats: 2.5 },
  { midi: 26, beats: 1.5 },
];
export const LINE_BEATS = LINE.reduce((sum, note) => sum + note.beats, 0);
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Valeur d'un LFO de forme `shape` à la phase `phase` (en tours), de 0 à 1. */
export function lfoValue(shape: LfoShape, phase: number): number {
  const turn = phase - Math.floor(phase);
  // Sinus et triangle partent du creux : filtre fermé, ou hauteur la plus basse.
  if (shape === 'sine') return 0.5 - 0.5 * Math.cos(2 * Math.PI * turn);
  if (shape === 'triangle') return turn < 0.5 ? 2 * turn : 2 - 2 * turn;
  if (shape === 'down') return 1 - turn;
  if (shape === 'up') return turn;
  return turn < 0.5 ? 1 : 0;
}

/** Wobble : coupure (Hz) au temps `time` (s) depuis le début de la ligne. */
export function wobbleCutoff(settings: WobbleSettings, time: number): number {
  const period = DIVISIONS[Math.round(settings.speed)].beats * BEAT;
  let start = 0;
  if (settings.retrigger) {
    // Début de la note en cours : le LFO repart de là (au creux du triangle, filtre fermé).
    const within = time % (LINE_BEATS * BEAT);
    let clock = 0;
    for (const note of LINE) {
      if (within < clock + note.beats * BEAT) break;
      clock += note.beats * BEAT;
    }
    start = time - (within - clock);
  }
  const value = lfoValue('sine', (time - start) / period);
  return 150 * Math.pow(2, 6 * settings.depth * value);
}

/** Sirène : vitesse du LFO, de 0,3 à 8 Hz. */
export const sirenRate = (speed: number): number => 0.3 * Math.pow(2, 4.75 * speed);
/** Sirène : écart de hauteur (demi-tons) au temps `time` ; profondeur 1 = une octave. */
export function sirenPitch(settings: WobbleSettings, time: number): number {
  return 12 * settings.depth * lfoValue(settings.shape, time * sirenRate(settings.speed));
}

/** Laser : cadence des tirs (s entre deux tirs, de 0,6 à 0,12 s). */
export const laserPeriod = (speed: number): number => 0.6 * Math.pow(0.2, speed);
/** Laser : durée de la chute, de 40 à 400 ms. */
export const laserDrop = (depth: number): number => 0.04 * Math.pow(10, depth);
/** Laser : coupure au temps `time` : de 6 kHz vers 150 Hz, en chute exponentielle à chaque tir. */
export function laserCutoff(settings: WobbleSettings, time: number): number {
  const within = time % laserPeriod(settings.speed);
  return 150 + 6000 * Math.exp((-4.6 * within) / laserDrop(settings.depth));
}

function patch(settings: WobbleSettings): Partial<VaSettings> {
  if (settings.kind === 'wobble') {
    return { wave1: 'saw' as const, osc1: 0.9, osc2: 0, sub: 0.6, subWave: 'sine' as const, cutoff: 150, resonance: 0.8 * settings.resonance, drive: 1.6, keyTrack: 0, amp: [0.005, 0.1, 1, 0.05] as [number, number, number, number], level: 0.32 };
  }
  if (settings.kind === 'siren') {
    return { wave1: 'pulse' as const, width: 0.5, osc1: 0.8, osc2: 0, sub: 0, cutoff: 4000, resonance: 0, keyTrack: 0, amp: [0.01, 0.1, 1, 0.1] as [number, number, number, number], level: 0.18 };
  }
  return { wave1: 'saw' as const, osc1: 0, osc2: 0, sub: 0, noise: 0.002, cutoff: 6000, resonance: 1.05, keyTrack: 0, amp: [0.002, 0.1, 1, 0.03] as [number, number, number, number], level: 0.3 };
}

/** Points d'une courbe `read` de `from` à `from + length` secondes. */
function curve(read: (time: number) => number, from: number, length: number): Float32Array {
  const points = Math.max(16, Math.ceil(length * 200));
  return Float32Array.from({ length: points }, (_, index) => read(from + (index / (points - 1)) * length));
}

/** Joue le geste en boucle ; un réglage changé vaut pour le morceau suivant (une note, un tir, un demi-tour). */
export class Wobble {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly start: number;
  private readonly timer: number;
  private settings: WobbleSettings;
  /** Prochain morceau à programmer (temps depuis le départ) et son indice. */
  private clock = 0;
  private index = 0;
  private readonly end: number;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: WobbleSettings, seconds = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.start = ctx.currentTime + 0.08;
    this.end = seconds;
    this.va = new VaNode(ctx, patch(settings), roomOutput(ctx));
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 100);
  }

  /** Secondes écoulées depuis le départ. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  set(settings: WobbleSettings): void {
    // Le geste ne change pas en cours de lecture (l'îlot relance) ; la résonance, si.
    if (settings.resonance !== this.settings.resonance) this.va.set({ resonance: patch(settings).resonance });
    this.settings = settings;
  }

  /**
   * Programme sur `name` la courbe `read` lue de `from` à `from + length`, jouée à partir de `at`. Si la voix
   * n'est prête qu'après `at` (processeur encore en chargement), le navigateur repousserait le départ et la
   * courbe déborderait sur la suivante : on saute la part déjà passée.
   */
  private curveOn(name: 'cutoff' | 'frequency', read: (time: number) => number, from: number, at: number, length: number): void {
    this.va.param(name, (param) => {
      const late = Math.max(0, this.ctx.currentTime + 0.01 - at);
      if (late >= length - 0.01) return;
      param.setValueCurveAtTime(curve(read, from + late, length - late), at + late, length - late);
    });
  }

  private schedule(): void {
    while (this.clock < this.elapsed + 0.4) {
      if (this.end > 0 && this.clock >= this.end) {
        this.finish();
        return;
      }
      const settings = this.settings;
      const at = this.start + this.clock;
      let length: number;
      if (settings.kind === 'wobble') {
        const note = LINE[this.index % LINE.length];
        length = note.beats * BEAT;
        this.va.note(hz(note.midi), at, length - 0.01);
        this.curveOn('cutoff', (time) => wobbleCutoff(settings, time), this.clock, at, length - 0.004);
      } else if (settings.kind === 'siren') {
        // Une seule note tenue ; la hauteur suit le LFO, programmée par tranches d'une demi-seconde.
        length = 0.5;
        if (this.index === 0) this.va.note(hz(72), at);
        this.curveOn('frequency', (time) => hz(72) * Math.pow(2, sirenPitch(settings, time) / 12), this.clock, at + 0.001, length - 0.004);
      } else {
        length = laserPeriod(settings.speed);
        this.va.note(hz(60), at, Math.min(length, laserDrop(settings.depth) * 1.5));
        this.curveOn('cutoff', (time) => laserCutoff(settings, time), 0, at, length - 0.004);
      }
      this.clock += length;
      this.index += 1;
    }
  }

  private finish(): void {
    window.clearInterval(this.timer);
    this.va.release(0.3);
    this.onEnd?.();
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.va.end(0.05);
    this.onEnd = null;
  }
}

export function playWobble(settings: WobbleSettings): Wobble | null {
  const ctx = audioContext();
  return ctx ? new Wobble(ctx, settings) : null;
}

/** Test d'oreille : chaque réglage pendant `seconds`, l'un après l'autre. */
export function playWobbles(list: WobbleSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Wobble | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Wobble(ctx, settings, seconds - 0.4);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
