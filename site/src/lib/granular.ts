// Synthèse granulaire, d'après Puckette (The Theory and Technique of Electronic Music, 2.4 à 2.6) et Truax
// (pages Granular Synthesis, SFU) : de petits morceaux (grains) d'un enregistrement, lus l'un après l'autre
// ou superposés, chacun adouci par une enveloppe en cosinus surélevé pour éviter les clics. Taille, densité
// (grains par seconde), position dans l'enregistrement, dispersion au hasard (asynchrone) et transposition
// (vitesse de lecture du grain). Les réglages sont relus à chaque grain : on les entend tout de suite.
import { audioContext } from './audio';
import { roomOutput } from './room';

export const GRAIN_MODES = ['source', 'frozen', 'scan'] as const;
export type GrainMode = (typeof GRAIN_MODES)[number];

export interface GranularSettings {
  /** source : l'enregistrement tel quel ; frozen : grains pris sur place ; scan : la lecture avance. */
  mode: GrainMode;
  /** Durée d'un grain, en millisecondes. */
  size: number;
  /** Grains par seconde. */
  density: number;
  /** 0 à 1 : où l'on prend les grains dans l'enregistrement. */
  position: number;
  /** 0 à 1 : dispersion au hasard de la position et des départs (0 = régulier, synchrone). */
  spray: number;
  /** Transposition des grains, en demi-tons. */
  pitch: number;
  /** En mode scan : vitesse d'avance dans l'enregistrement (1 = vitesse d'origine). */
  speed: number;
}

/** L'enregistrement source : quatre notes (La3, Do4, Mi4, La4), une demi-seconde chacune. */
const SOURCE_NOTES = [57, 60, 64, 69];
const NOTE_SECONDS = 0.5;
export const SOURCE_SECONDS = SOURCE_NOTES.length * NOTE_SECONDS;

/** Enveloppe d'un grain : cosinus surélevé (fenêtre de Hann), comme dans les exemples de Puckette. */
const WINDOW = Float32Array.from({ length: 64 }, (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / 63));

/** Une scie adoucie (passe-bas à un pôle) avec un léger vibrato et une attaque par note. */
export function sourceSamples(rate: number): Float32Array {
  const total = Math.round(SOURCE_SECONDS * rate);
  const data = new Float32Array(total);
  const perNote = Math.round(NOTE_SECONDS * rate);
  const smooth = Math.exp((-2 * Math.PI * 1800) / rate);
  let phase = 0;
  let low = 0;
  for (let sample = 0; sample < total; sample++) {
    const note = Math.min(SOURCE_NOTES.length - 1, Math.floor(sample / perNote));
    const inNote = (sample - note * perNote) / rate;
    const freq = 440 * 2 ** ((SOURCE_NOTES[note] - 69) / 12) * (1 + 0.004 * Math.sin(2 * Math.PI * 5 * inNote));
    phase = (phase + freq / rate) % 1;
    low = (1 - smooth) * (2 * phase - 1) + smooth * low;
    const env = Math.min(1, inNote / 0.01) * (0.55 + 0.45 * Math.exp(-inNote * 6));
    data[sample] = low * env;
  }
  return data;
}

/** Contour de l'enregistrement pour le dessin : la crête de chaque tranche. */
export function sourcePeaks(bins: number): number[] {
  const data = sourceSamples(8000);
  const step = data.length / bins;
  return Array.from({ length: bins }, (_, bin) => {
    let peak = 0;
    for (let index = Math.floor(bin * step); index < Math.floor((bin + 1) * step); index++) peak = Math.max(peak, Math.abs(data[index]));
    return peak;
  });
}

const buffers = new WeakMap<AudioContext, AudioBuffer>();

function sourceBuffer(ctx: AudioContext): AudioBuffer {
  let buffer = buffers.get(ctx);
  if (!buffer) {
    const data = sourceSamples(ctx.sampleRate);
    buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.getChannelData(0).set(data);
    buffers.set(ctx, buffer);
  }
  return buffer;
}

export class GranularPlayer {
  onEnd: (() => void) | null = null;
  /** Point de lecture courant, de 0 à 1 (pour le dessin). */
  readPoint = 0;
  private settings: GranularSettings;
  private readonly output: GainNode;
  private readonly buffer: AudioBuffer;
  private loop: AudioBufferSourceNode | null = null;
  private next: number;
  private last: number;
  private timer = 0;

  constructor(
    private readonly ctx: AudioContext,
    settings: GranularSettings,
  ) {
    this.settings = settings;
    this.buffer = sourceBuffer(ctx);
    this.output = ctx.createGain();
    this.output.gain.value = 0.35;
    this.output.connect(roomOutput(ctx));
    this.next = ctx.currentTime + 0.05;
    this.last = this.next;
    this.readPoint = settings.position;
    this.apply();
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  set(settings: GranularSettings): void {
    const modeChanged = settings.mode !== this.settings.mode;
    if (settings.position !== this.settings.position) this.readPoint = settings.position;
    this.settings = settings;
    if (modeChanged) this.apply();
  }

  /** Le mode source joue l'enregistrement en boucle ; les autres modes passent par les grains. */
  private apply(): void {
    this.loop?.stop();
    this.loop = null;
    if (this.settings.mode !== 'source') {
      this.next = Math.max(this.next, this.ctx.currentTime + 0.02);
      return;
    }
    const loop = this.ctx.createBufferSource();
    loop.buffer = this.buffer;
    loop.loop = true;
    loop.connect(this.output);
    loop.start(this.ctx.currentTime + 0.02);
    this.loop = loop;
  }

  private schedule(): void {
    const now = this.ctx.currentTime;
    const { mode, speed } = this.settings;
    if (mode === 'scan') this.readPoint = (this.readPoint + ((now - this.last) * speed) / SOURCE_SECONDS) % 1;
    if (mode === 'source') this.readPoint = (this.readPoint + (now - this.last) / SOURCE_SECONDS) % 1;
    this.last = now;
    if (mode === 'source') return;
    while (this.next < now + 0.1) {
      this.grain(this.next);
      const { density, spray } = this.settings;
      const gap = 1 / density;
      this.next += gap * (1 + spray * (Math.random() - 0.5) * 1.6);
    }
  }

  /** Un grain : un morceau de l'enregistrement, transposé, sous une fenêtre de Hann. */
  private grain(at: number): void {
    const { size, density, spray, pitch } = this.settings;
    const seconds = size / 1000;
    const rate = 2 ** (pitch / 12);
    const span = seconds * rate;
    const center = this.readPoint * SOURCE_SECONDS + spray * (Math.random() - 0.5) * SOURCE_SECONDS * 0.5;
    const offset = Math.min(Math.max(0, center), SOURCE_SECONDS - span - 0.001);
    const overlap = Math.max(1, density * seconds);
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.playbackRate.value = rate;
    const envelope = this.ctx.createGain();
    envelope.gain.value = 0;
    envelope.gain.setValueCurveAtTime(WINDOW.map((value) => value / Math.sqrt(overlap)), at, seconds);
    source.connect(envelope).connect(this.output);
    source.start(at, Math.max(0, offset));
    source.stop(at + seconds + 0.01);
    source.onended = () => envelope.disconnect();
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.onEnd = null;
    this.output.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    this.loop?.stop(this.ctx.currentTime + 0.2);
    window.setTimeout(() => this.output.disconnect(), 300);
  }
}

export function playGranular(settings: GranularSettings): GranularPlayer | null {
  const ctx = audioContext();
  return ctx ? new GranularPlayer(ctx, settings) : null;
}

/** Test d'oreille : chaque réglage pendant sa part du temps, l'un après l'autre. */
export function playGranulars(list: GranularSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: GranularPlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new GranularPlayer(ctx, settings);
    }, index * seconds * 1000),
  );
  const end = window.setTimeout(() => current?.stop(), list.length * seconds * 1000);
  return {
    stop: () => {
      for (const timer of [...timers, end]) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
