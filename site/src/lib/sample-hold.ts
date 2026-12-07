// Sample and hold (Synth Secrets n° 16) : une horloge ferme un interrupteur, un condensateur garde la tension
// lue à cet instant jusqu'au coup suivant. Entrée : bruit (valeurs au hasard) ou sinus lent ; sortie vers la
// hauteur d'une scie (notes au hasard, quantifiées ou non) ou vers le cutoff (le son type de Reid, « Karn Evil
// 9 ») ; lissage (slew) : chaque palier rejoint le suivant en glissant, la « dent de requin » de Reid.
// Tout est calculé d'après le temps : le tracé de la carte et le son lisent les mêmes valeurs.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export type HoldSource = 'noise' | 'sine';
export type HoldTarget = 'pitch' | 'cutoff';
export type HoldQuantize = 'off' | 'semitones' | 'arpeggio';

export interface SampleHoldSettings {
  source: HoldSource;
  target: HoldTarget;
  /** Quantificateur (hauteur seulement) : aucun, demi-tons, ou notes d'un accord majeur (arpège au hasard). */
  quantize: HoldQuantize;
  /** Horloge, en coups par seconde. */
  rate: number;
  /** Lissage : constante de temps de la glissade, en secondes (0 = paliers nets). */
  slew: number;
  /** Profondeur, de 0 à 1. */
  depth: number;
}

/** Ce que vaut une profondeur de 1. */
export const RANGE = {
  /** Demi-tons de part et d'autre de la note de base. */
  pitch: 12,
  /** Octaves de part et d'autre du cutoff de base. */
  cutoff: 2.5,
} as const;

const BASE_FREQ = 220;
const BASE_CUTOFF = 700;
const OPEN_CUTOFF = 2600;
const RESONANCE = { pitch: 0.1, cutoff: 0.55 } as const;
/** Bruit : une valeur au hasard tous les 1/30 s, reliées en ligne droite (assez vif pour tout tirer au hasard). */
export const NOISE_RATE = 30;
/** Sinus lent à l'entrée, en hertz. */
export const SINE_HZ = 0.4;
/** Accord majeur sur deux octaves, en demi-tons autour de la note de base. */
const CHORD = [-12, -8, -5, 0, 4, 7, 12];

/** Valeur au hasard, mais toujours la même pour un même rang (de -1 à 1). */
function random(index: number): number {
  let value = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b);
  value ^= value >>> 13;
  value = Math.imul(value, 0xc2b2ae35);
  value ^= value >>> 16;
  return ((value >>> 0) / 0xffffffff) * 2 - 1;
}

/** Tension à l'entrée au temps `time` (s), de -1 à 1. */
export function inputAt(source: HoldSource, time: number): number {
  if (source === 'sine') return Math.sin(2 * Math.PI * SINE_HZ * time);
  const position = time * NOISE_RATE;
  const index = Math.floor(position);
  const fraction = position - index;
  return random(index) * (1 - fraction) + random(index + 1) * fraction;
}

/**
 * Valeur tenue après le quantificateur, de -1 à 1 de la plage (hauteur : demi-tons / 12 à profondeur pleine).
 * Le quantificateur arrondit au demi-ton, ou à la note la plus proche de l'accord.
 */
export function heldValue(settings: SampleHoldSettings, input: number): number {
  const scaled = input * settings.depth;
  if (settings.target !== 'pitch' || settings.quantize === 'off') return scaled;
  const semitones = scaled * RANGE.pitch;
  if (settings.quantize === 'semitones') return Math.round(semitones) / RANGE.pitch;
  const nearest = CHORD.reduce((best, note) => (Math.abs(note - semitones) < Math.abs(best - semitones) ? note : best));
  return nearest / RANGE.pitch;
}

/** Fréquence (hauteur) ou cutoff (Hz) qui correspond à une valeur tenue. */
export function heldHz(target: HoldTarget, value: number): number {
  return target === 'pitch' ? BASE_FREQ * Math.pow(2, (value * RANGE.pitch) / 12) : BASE_CUTOFF * Math.pow(2, value * RANGE.cutoff);
}

/** Un coup d'horloge : instant (s, sur l'horloge de l'entrée) et valeur tenue jusqu'au suivant. */
export interface Tick {
  time: number;
  value: number;
}

/** Sortie au temps `time` : le dernier palier, rejoint en glissant si le lissage est réglé (null avant le premier coup). */
export function outputAt(ticks: Tick[], slew: number, time: number): number | null {
  let level: number | null = null;
  for (let index = 0; index < ticks.length && ticks[index].time <= time; index++) {
    const tick = ticks[index];
    const end = index + 1 < ticks.length && ticks[index + 1].time <= time ? ticks[index + 1].time : time;
    // Au coup, la sortie part de là où la glissade précédente était arrivée.
    const from: number = level ?? tick.value;
    level = slew > 0 ? tick.value + (from - tick.value) * Math.exp(-(end - tick.time) / slew) : tick.value;
  }
  return level;
}

/** Coups d'horloge réguliers de `from` à `to` (s), pour le tracé à l'arrêt. */
export function steadyTicks(settings: SampleHoldSettings, from: number, to: number): Tick[] {
  const ticks: Tick[] = [];
  for (let index = Math.ceil(from * settings.rate) - 1; index / settings.rate <= to; index++) {
    const time = index / settings.rate;
    ticks.push({ time, value: heldValue(settings, inputAt(settings.source, time)) });
  }
  return ticks;
}

/** Une scie tenue dont la hauteur ou le cutoff suit le sample and hold ; réglages changés en direct. */
export class SampleHoldVoice {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private settings: SampleHoldSettings;
  private readonly start: number;
  private next: number;
  private readonly length?: number;
  private timer = 0;
  private stopped = false;
  /** Coups déjà programmés (temps sur l'horloge de l'entrée), pour le tracé. */
  readonly ticks: Tick[] = [];

  constructor(ctx: AudioContext, settings: SampleHoldSettings, length?: number) {
    this.ctx = ctx;
    this.settings = settings;
    this.length = length;
    this.start = ctx.currentTime + 0.05;
    this.next = this.start;
    const cutoff = settings.target === 'pitch' ? OPEN_CUTOFF : BASE_CUTOFF;
    this.va = new VaNode(ctx, { wave1: 'saw', cutoff, resonance: RESONANCE[settings.target], poles: 4, amp: [0.01, 0.1, 1, 0.08], level: 0.15, linearAttack: true }, roomOutput(ctx));
    this.va.note(BASE_FREQ, this.start, length);
    if (length !== undefined) this.va.release(length + 0.3);
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  /** Temps écoulé sur l'horloge de l'entrée (s). */
  elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  set(settings: SampleHoldSettings): void {
    const previous = this.settings;
    this.settings = settings;
    if (settings.target !== previous.target) {
      const now = this.ctx.currentTime;
      // Ce qui ne reçoit plus le sample and hold revient à son réglage de repos.
      if (settings.target === 'pitch') this.va.param('cutoff', (param) => (param.cancelScheduledValues(now), param.setTargetAtTime(OPEN_CUTOFF, now, 0.03)));
      else this.va.param('frequency', (param) => (param.cancelScheduledValues(now), param.setTargetAtTime(BASE_FREQ, now, 0.03)));
      this.va.param('resonance', (param) => param.setTargetAtTime(RESONANCE[settings.target], now, 0.03));
    }
  }

  private schedule(): void {
    if (this.stopped) return;
    while (this.next < this.ctx.currentTime + 0.12) {
      // Note de durée fixée : plus rien à programmer après sa fin.
      if (this.length !== undefined && this.next - this.start > this.length) {
        window.clearInterval(this.timer);
        return;
      }
      const time = this.next - this.start;
      const { target, slew, rate, source } = this.settings;
      const value = heldValue(this.settings, inputAt(source, time));
      const hz = heldHz(target, value);
      const at = this.next;
      this.va.param(target === 'pitch' ? 'frequency' : 'cutoff', (param) => {
        if (slew > 0) param.setTargetAtTime(hz, at, slew);
        else param.setValueAtTime(hz, at);
      });
      this.ticks.push({ time, value });
      if (this.ticks.length > 400) this.ticks.splice(0, 200);
      this.next += 1 / rate;
    }
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    window.clearInterval(this.timer);
    this.va.end(0.3);
  }
}

/** Démarre le sample and hold (tenu, ou `length` secondes), ou null sans audio. */
export function startSampleHold(settings: SampleHoldSettings, length?: number): SampleHoldVoice | null {
  const ctx = audioContext();
  return ctx ? new SampleHoldVoice(ctx, settings, length) : null;
}

/** Joue chaque réglage pendant `each` secondes, l'un après l'autre (tests d'oreille). */
export function playSampleHolds(list: SampleHoldSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: SampleHoldVoice | null = new SampleHoldVoice(ctx, list[0], each - 0.25);
  let index = 0;
  const timer = window.setInterval(() => {
    index += 1;
    if (index >= list.length) {
      window.clearInterval(timer);
      return;
    }
    current = new SampleHoldVoice(ctx, list[index], each - 0.25);
  }, each * 1000);
  return {
    stop(): void {
      window.clearInterval(timer);
      current?.stop();
      current = null;
    },
  };
}
