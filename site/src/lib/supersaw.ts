// Supersaw et unisson : plusieurs scies désaccordées sur chaque note. Le Super Saw du JP-8000 de Roland
// (1997) en empile sept : une centrale, trois plus hautes, trois plus basses (Szabo, KTH 2010). Ses deux
// réglages, mesurés par Szabo :
// - DETUNE : écart des six scies latérales ; courbe non linéaire, très fine sur les deux premiers tiers de la
//   course, puis grand écart (au maximum, environ ±2 % , ±6 % et ±11 % de la fréquence) ;
// - MIX : la centrale baisse en ligne droite, les six autres montent en parabole.
// Ici : 1, 3, 5 ou 7 scies, deux scies par voix du moteur (une paire symétrique), la centrale seule.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export interface SupersawSettings {
  /** Nombre de scies par note : 1, 3, 5 ou 7. */
  saws: number;
  /** Potards de 0 à 1. */
  detune: number;
  mix: number;
}

export const SAW_COUNTS = [1, 3, 5, 7];
/** Écarts relatifs des paires au maximum du DETUNE (moyenne des deux côtés, tableau 1 de Szabo). */
const OFFSETS = [0.0197, 0.0625, 0.1087];
/** Courbe du DETUNE (tableau 2 de Szabo) : position du potard (MIDI / 127) → part de l'écart maximal. */
const CURVE: [number, number][] = [
  [0, 0],
  [7, 0.00967],
  [15, 0.022],
  [23, 0.034],
  [31, 0.0468],
  [39, 0.0591],
  [47, 0.0715],
  [55, 0.0839],
  [63, 0.0967],
  [71, 0.1215],
  [79, 0.1471],
  [87, 0.1935],
  [95, 0.2434],
  [103, 0.2934],
  [111, 0.3433],
  [119, 0.3928],
  [127, 1],
];

/** Part de l'écart maximal pour une position du DETUNE (0 à 1), interpolée dans les mesures de Szabo. */
export function detuneAmount(position: number): number {
  const midi = Math.min(127, Math.max(0, position * 127));
  for (let index = 1; index < CURVE.length; index += 1) {
    const [toX, toY] = CURVE[index];
    if (midi <= toX) {
      const [fromX, fromY] = CURVE[index - 1];
      return fromY + ((midi - fromX) / (toX - fromX)) * (toY - fromY);
    }
  }
  return 1;
}

/** Volumes de la scie centrale et des scies latérales selon le MIX (polynômes de Szabo). */
export function mixLevels(position: number): { center: number; side: number } {
  return { center: -0.55366 * position + 0.99785, side: -0.73764 * position * position + 1.2841 * position + 0.044372 };
}

/** Les scies d'une note : écart en cents par rapport à la note, et volume. */
export function sawLayout(settings: SupersawSettings): { cents: number; level: number }[] {
  const { center, side } = mixLevels(settings.mix);
  const amount = detuneAmount(settings.detune);
  const layout = [{ cents: 0, level: settings.saws === 1 ? 1 : center }];
  for (const offset of OFFSETS.slice(0, (settings.saws - 1) / 2)) {
    layout.push({ cents: 1200 * Math.log2(1 + offset * amount), level: side });
    layout.push({ cents: 1200 * Math.log2(1 - offset * amount), level: side });
  }
  return layout;
}

/** Accords (MIDI) : la mineur, fa, do, sol, en triades serrées. */
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [55, 60, 64],
  [55, 59, 62],
];
export const CHORD_LENGTH = 2.2;
const HOLD = 2;

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

interface Layer {
  voice: VaNode;
  /** 0 = scie centrale seule ; 1 à 3 = paire symétrique. */
  pair: number;
  midi: number;
}

/** Suite d'accords en boucle (carte) ou `count` accords (test). Désaccord et mix s'entendent en direct. */
export class Supersaw {
  private readonly ctx: AudioContext;
  private readonly start: number;
  private readonly count: number;
  private readonly layers: Layer[] = [];
  private settings: SupersawSettings;
  private index = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: SupersawSettings, count = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.count = count;
    this.start = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  /** Secondes écoulées depuis le départ. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  /** Fréquence de départ, écart de la seconde scie (demi-tons) et volume d'une couche. */
  private tune(pair: number, midi: number, settings: SupersawSettings): { freq: number; interval: number; level: number; osc2: number } {
    const { center, side } = mixLevels(settings.mix);
    // Volume réparti pour garder le même niveau quel que soit le nombre de scies.
    const total = (settings.saws === 1 ? 1 : center) + (settings.saws - 1) * side;
    const scale = 0.055 / Math.sqrt(total);
    if (pair === 0) return { freq: hz(midi), interval: 0, level: scale * (settings.saws === 1 ? 1 : center), osc2: 0 };
    const offset = OFFSETS[pair - 1] * detuneAmount(settings.detune);
    const low = 1 - offset;
    return { freq: hz(midi) * low, interval: 12 * Math.log2((1 + offset) / low), level: scale * side, osc2: 1 };
  }

  private schedule(): void {
    while (!this.done && this.start + this.index * CHORD_LENGTH < this.ctx.currentTime + 0.4) {
      if (this.count && this.index >= this.count) {
        window.clearInterval(this.timer);
        window.setTimeout(() => this.finish(), (this.start + this.index * CHORD_LENGTH - this.ctx.currentTime + 0.5) * 1000);
        return;
      }
      const at = this.start + this.index * CHORD_LENGTH;
      for (const midi of CHORDS[this.index % CHORDS.length]) {
        for (let pair = 0; pair <= (this.settings.saws - 1) / 2; pair += 1) this.play(pair, midi, at);
      }
      this.index += 1;
    }
  }

  private play(pair: number, midi: number, at: number): void {
    const tuning = this.tune(pair, midi, this.settings);
    const voice = new VaNode(
      this.ctx,
      { wave1: 'saw', wave2: 'saw', osc1: 1, osc2: tuning.osc2, interval: tuning.interval, cutoff: 5000, resonance: 0, keyTrack: 0, amp: [0.02, 0.3, 1, 0.25], level: tuning.level },
      roomOutput(this.ctx),
    );
    voice.note(tuning.freq, at, HOLD);
    const length = at - this.ctx.currentTime + HOLD + 0.5;
    voice.release(length);
    const layer = { voice, pair, midi };
    this.layers.push(layer);
    window.setTimeout(() => {
      const position = this.layers.indexOf(layer);
      if (position >= 0) this.layers.splice(position, 1);
    }, length * 1000);
  }

  set(settings: SupersawSettings): void {
    const now = this.ctx.currentTime;
    this.settings = settings;
    for (const layer of this.layers) {
      const tuning = this.tune(layer.pair, layer.midi, settings);
      layer.voice.param('frequency', (param) => param.setTargetAtTime(tuning.freq, now, 0.03));
      layer.voice.param('interval', (param) => param.setTargetAtTime(tuning.interval, now, 0.03));
      layer.voice.set({ level: tuning.level });
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const layer of this.layers) layer.voice.end(0.15);
    this.onEnd = null;
    this.finish();
  }
}

export function playSupersaw(settings: SupersawSettings): Supersaw | null {
  const ctx = audioContext();
  return ctx ? new Supersaw(ctx, settings) : null;
}

/** Test d'oreille : deux accords avec chaque réglage, l'un après l'autre. */
export function playSupersaws(list: SupersawSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Supersaw | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Supersaw(ctx, settings, 2);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
