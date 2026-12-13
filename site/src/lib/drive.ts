// Saturation : un gain d'entrée (le drive) pousse le signal dans une courbe de transfert.
// Courbes d'après J. O. Smith (PASP, « Soft Clipping », « Enhancing Even Harmonics ») : cubique douce
// x - x³/3 (impaire : harmoniques impaires seulement), écrêtage dur, cubique décalée (asymétrique :
// harmoniques paires en plus), et repli (wavefolder, comme le WAVESHAPE du Messenger sous le triangle).
// Le lecteur joue une phrase ou un accord en boucle ; drive et courbe changent tout de suite.
import { audioContext } from './audio';
import { roomOutput } from './room';

export const DRIVE_SHAPES = ['soft', 'hard', 'asym', 'fold'] as const;
export type DriveShape = (typeof DRIVE_SHAPES)[number];
export const DRIVE_SOURCES = ['sine', 'saw', 'chord'] as const;
export type DriveSource = (typeof DRIVE_SOURCES)[number];

export interface DriveSettings {
  shape: DriveShape;
  /** 0 à 1 : gain d'entrée de 0,3 (propre) à 4 (très saturé). */
  drive: number;
  source: DriveSource;
}

/** Étendue de la courbe : entrée de -RANGE à +RANGE. */
const RANGE = 4;
const POINTS = 2049;

function cubic(x: number): number {
  if (x <= -1) return -2 / 3;
  if (x >= 1) return 2 / 3;
  return x - (x * x * x) / 3;
}

export function driveTransfer(shape: DriveShape, x: number): number {
  switch (shape) {
    case 'soft':
      return cubic(x) * 1.5;
    case 'hard':
      return Math.max(-0.8, Math.min(0.8, x)) / 0.8;
    case 'asym':
      // Décalage de l'entrée, puis on retire le décalage de sortie (sinon une tension continue).
      return (cubic(x + 0.35) - cubic(0.35)) * 1.5;
    case 'fold':
      // Repli : au-delà de ±1, l'onde se replie sur elle-même au lieu de plafonner.
      return (2 / Math.PI) * Math.asin(Math.sin((Math.PI / 2) * x));
  }
}

/** Courbe de la saturation, échantillonnée de -RANGE à +RANGE (aussi utilisée pour la dessiner). */
export function driveCurve(shape: DriveShape, points = POINTS): Float32Array<ArrayBuffer> {
  return Float32Array.from<number>({ length: points }, (_, index) => driveTransfer(shape, ((index / (points - 1)) * 2 - 1) * RANGE));
}

/** Gain d'entrée réel pour un réglage de 0 à 1. */
export function driveGain(drive: number): number {
  return 0.3 * 13 ** drive;
}

const PHRASE = [45, 45, 57, 45, 55, 45, 52, 50];
const CHORD = [57, 61, 64];
const STEP = 0.25;

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export class DrivePlayer {
  onEnd: (() => void) | null = null;
  private settings: DriveSettings;
  private readonly input: GainNode;
  private readonly output: GainNode;
  private shaper: WaveShaperNode;
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;

  constructor(
    private readonly ctx: AudioContext,
    settings: DriveSettings,
    private readonly steps = Infinity,
  ) {
    this.settings = settings;
    this.input = ctx.createGain();
    this.input.gain.setValueAtTime(driveGain(settings.drive) / RANGE, ctx.currentTime);
    this.output = ctx.createGain();
    this.output.gain.value = 0.22;
    this.output.connect(roomOutput(ctx));
    this.shaper = this.makeShaper(settings.shape);
    this.next = ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  private makeShaper(shape: DriveShape): WaveShaperNode {
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = driveCurve(shape);
    // Suréchantillonnage : la saturation crée des harmoniques au-delà de Nyquist, qui se replieraient.
    shaper.oversample = '4x';
    this.input.connect(shaper).connect(this.output);
    return shaper;
  }

  set(settings: DriveSettings): void {
    this.input.gain.setTargetAtTime(driveGain(settings.drive) / RANGE, this.ctx.currentTime, 0.01);
    if (settings.shape !== this.settings.shape) {
      const old = this.shaper;
      this.shaper = this.makeShaper(settings.shape);
      this.input.disconnect(old);
      old.disconnect();
    }
    this.settings = settings;
  }

  private schedule(): void {
    while (!this.done && this.next < this.ctx.currentTime + 0.12) {
      if (this.index >= this.steps) {
        window.clearInterval(this.timer);
        this.done = true;
        window.setTimeout(() => this.onEnd?.(), 600);
        return;
      }
      const chord = this.settings.source === 'chord';
      const length = chord ? STEP * 8 : STEP;
      const notes = chord ? CHORD : [PHRASE[this.index % PHRASE.length]];
      for (const midi of notes) this.note(midi, this.next, length - 0.03, chord);
      this.next += length;
      this.index += chord ? 8 : 1;
    }
  }

  private note(midi: number, at: number, length: number, chord: boolean): void {
    const osc = this.ctx.createOscillator();
    osc.type = this.settings.source === 'sine' ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(hz(midi) * (chord ? 1 : 2), at);
    const env = this.ctx.createGain();
    const level = chord ? 0.4 : 1;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.005);
    env.gain.setValueAtTime(level, at + length - 0.02);
    env.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(env).connect(this.input);
    osc.start(at);
    osc.stop(at + length + 0.01);
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.done = true;
    this.onEnd = null;
    this.output.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    window.setTimeout(() => this.output.disconnect(), 300);
  }
}

export function playDrive(settings: DriveSettings): DrivePlayer | null {
  const ctx = audioContext();
  return ctx ? new DrivePlayer(ctx, settings) : null;
}

/** Test d'oreille : la phrase (ou l'accord) avec chaque réglage, l'un après l'autre. */
export function playDrives(list: DriveSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: DrivePlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new DrivePlayer(ctx, settings, 8);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
