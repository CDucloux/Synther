// Oscillateur à table d'onde, d'après Puckette (The Theory and Technique of Electronic Music, ch. 2) :
// une période d'onde est rangée dans une table de N points, calculée par série de Fourier (2.1) ;
// une phase qui tourne lit la table à la vitesse voulue, sans interpolation (point le plus proche
// en dessous) ou en ligne droite entre deux points (2.5). Plusieurs tables à la suite, fondu enchaîné
// entre deux voisines (y + x (z - y), 2.1) : c'est le « morphing » d'un synthé wavetable.
// Chaque note est calculée en entier dans un tampon : les réglages changent à la note suivante.
import { audioContext } from './audio';
import { roomOutput } from './room';

export const WAVE_POINTS = [8, 16, 64, 2048] as const;
export type WavePoints = (typeof WAVE_POINTS)[number];
export const WAVE_READS = ['none', 'linear'] as const;
export type WaveRead = (typeof WAVE_READS)[number];
/** Les tables, dans l'ordre de la position : sinus, triangle, scie, carré. */
export const WAVE_TABLES = ['sine', 'triangle', 'saw', 'square'] as const;

export interface WavetableSettings {
  /** 0 à 3 : position dans la suite de tables, fondu entre deux voisines. */
  position: number;
  points: WavePoints;
  read: WaveRead;
}

/** Au plus 40 harmoniques : la scie la plus aiguë de la phrase reste sous Nyquist (pas de repliement ici). */
const MAX_HARMONIC = 40;

/** Amplitude de l'harmonique n (sinus en phase, comme le veut Puckette pour un fondu sans annulation). */
function partial(table: number, n: number): number {
  switch (WAVE_TABLES[table]) {
    case 'sine':
      return n === 1 ? 1 : 0;
    case 'triangle':
      return n % 2 ? ((n - 1) / 2) % 2 ? -1 / (n * n) : 1 / (n * n) : 0;
    case 'saw':
      return 1 / n;
    default:
      return n % 2 ? 1 / n : 0;
  }
}

/** Une table de N points : somme des harmoniques que la table peut tenir (moins de N / 2). */
export function buildTable(table: number, points: number): Float32Array {
  const data = new Float32Array(points);
  const top = Math.min(MAX_HARMONIC, Math.ceil(points / 2) - 1);
  for (let n = 1; n <= top; n++) {
    const amp = partial(table, n);
    if (!amp) continue;
    for (let index = 0; index < points; index++) data[index] += amp * Math.sin((2 * Math.PI * n * index) / points);
  }
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  for (let index = 0; index < points; index++) data[index] /= peak || 1;
  return data;
}

/** La table vue à une position : fondu entre les deux tables voisines. */
export function morphTable(position: number, points: number): Float32Array {
  const low = Math.min(WAVE_TABLES.length - 2, Math.floor(position));
  const mix = position - low;
  const first = buildTable(low, points);
  const second = buildTable(low + 1, points);
  return first.map((value, index) => value + mix * (second[index] - value));
}

/** Lecture de la table à un index réel (0 à N), sans interpolation ou en ligne droite, avec bouclage. */
export function readTable(table: Float32Array, index: number, read: WaveRead): number {
  const size = table.length;
  const left = Math.floor(index) % size;
  if (read === 'none') return table[left];
  const right = (left + 1) % size;
  return table[left] + (table[right] - table[left]) * (index - Math.floor(index));
}

const PHRASE = [57, 60, 64, 69, 64, 60, 64, 52];
const STEP = 0.3;

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export class WavetablePlayer {
  onEnd: (() => void) | null = null;
  private settings: WavetableSettings;
  private readonly output: GainNode;
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;

  constructor(
    private readonly ctx: AudioContext,
    settings: WavetableSettings,
    private readonly steps = Infinity,
  ) {
    this.settings = settings;
    this.output = ctx.createGain();
    this.output.gain.value = 0.2;
    this.output.connect(roomOutput(ctx));
    this.next = ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  set(settings: WavetableSettings): void {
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
      this.note(hz(PHRASE[this.index % PHRASE.length]), this.next, STEP - 0.02);
      this.next += STEP;
      this.index += 1;
    }
  }

  /** Une note calculée échantillon par échantillon : phase, lecture de la table, petite enveloppe. */
  private note(freq: number, at: number, length: number): void {
    const { position, points, read } = this.settings;
    const table = morphTable(position, points);
    const rate = this.ctx.sampleRate;
    const total = Math.round(length * rate);
    const buffer = this.ctx.createBuffer(1, total, rate);
    const data = buffer.getChannelData(0);
    const increment = (freq * points) / rate;
    const attack = 0.005 * rate;
    const release = 0.03 * rate;
    let phase = 0;
    for (let sample = 0; sample < total; sample++) {
      const env = Math.min(1, sample / attack, (total - sample) / release);
      data[sample] = readTable(table, phase, read) * env;
      phase += increment;
      if (phase >= points) phase -= points;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.output);
    source.start(at);
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.done = true;
    this.onEnd = null;
    this.output.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    window.setTimeout(() => this.output.disconnect(), 300);
  }
}

export function playWavetable(settings: WavetableSettings): WavetablePlayer | null {
  const ctx = audioContext();
  return ctx ? new WavetablePlayer(ctx, settings) : null;
}

/** Test d'oreille : la phrase avec chaque réglage, l'un après l'autre. */
export function playWavetables(list: WavetableSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: WavetablePlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new WavetablePlayer(ctx, settings, 8);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
