// Piano échantillonné pour la théorie : Salamander Grand Piano (Yamaha C5) d'Alexander Holm,
// licence CC BY 3.0, un échantillon toutes les tierces mineures (La0 à Do8), copie de Tone.js.
// Chaque note joue l'échantillon le plus proche, transposé d'au plus un demi-ton et demi.
import { asset } from './paths';
import { roomOutput } from './room';

/** Son de piano (module théorie). */
export interface PianoSound {
  piano: true;
  level?: number;
  at?: number;
  length?: number;
  /** Entrée où brancher la note (une suite de notes a la sienne) ; la sortie commune par défaut. */
  output?: AudioNode;
}

export const PIANO: PianoSound = { piano: true, level: 0.75 };

const NAMES = ['A', 'C', 'Ds', 'Fs'];
/** Midi des échantillons : La0 (21) à Do8 (108), toutes les 3 notes. */
const FIRST = 21;
const LAST = 108;
const buffers = new Map<number, AudioBuffer>();
const loading = new Map<number, Promise<AudioBuffer | null>>();

function sampleFor(midi: number): number {
  const index = Math.round((midi - FIRST) / 3);
  return Math.min(LAST, Math.max(FIRST, FIRST + index * 3));
}

function fileName(sample: number): string {
  const step = (sample - FIRST) / 3;
  const octave = Math.floor((sample - 12) / 12);
  return `${NAMES[step % 4]}${octave}.mp3`;
}

function load(ctx: AudioContext, sample: number): Promise<AudioBuffer | null> {
  const known = loading.get(sample);
  if (known) return known;
  const promise = fetch(asset(`audio/piano/${fileName(sample)}`))
    .then((response) => response.arrayBuffer())
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      buffers.set(sample, buffer);
      return buffer;
    })
    .catch(() => {
      loading.delete(sample);
      return null;
    });
  loading.set(sample, promise);
  return promise;
}

/**
 * Précharge les échantillons de ces notes avant de rendre une carte jouable (clavier) ; `progress`
 * reçoit le nombre d'échantillons prêts sur le total. Résolu quand tous sont prêts ou en échec.
 */
export function preloadPianoSamples(ctx: AudioContext, midis: number[], progress: (done: number, total: number) => void): Promise<void> {
  const wanted = [...new Set(midis.map(sampleFor))];
  let done = 0;
  progress(0, wanted.length);
  return Promise.all(
    wanted.map((sample) =>
      load(ctx, sample).then(() => {
        done += 1;
        progress(done, wanted.length);
      }),
    ),
  ).then(() => undefined);
}

/** Précharge les échantillons des notes `midis` (par défaut Do2 à Do6). */
export function loadPiano(ctx: AudioContext, midis?: number[]): void {
  const wanted = new Set((midis ?? Array.from({ length: 49 }, (_, index) => 36 + index)).map(sampleFor));
  for (const sample of wanted) void load(ctx, sample);
}

/** Une note de piano : attaque de l'échantillon, puis les étouffoirs à la fin de `length`. */
export class PianoNote {
  private source: AudioBufferSourceNode | null = null;
  private readonly gain: GainNode;
  private stopped = false;

  constructor(
    private readonly ctx: AudioContext,
    freq: number,
    sound: PianoSound,
  ) {
    const midi = 69 + 12 * Math.log2(freq / 440);
    const sample = sampleFor(Math.round(midi));
    this.gain = ctx.createGain();
    this.gain.gain.value = sound.level ?? 0.75;
    this.gain.connect(sound.output ?? roomOutput(ctx));
    const play = (buffer: AudioBuffer): void => {
      if (this.stopped) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = Math.pow(2, (midi - sample) / 12);
      source.connect(this.gain);
      const start = Math.max(ctx.currentTime, sound.at ?? ctx.currentTime);
      source.start(start);
      this.source = source;
      if (sound.length !== undefined) this.damp(start + sound.length);
      source.onended = () => {
        source.disconnect();
        this.gain.disconnect();
      };
    };
    const ready = buffers.get(sample);
    if (ready) play(ready);
    else void load(ctx, sample).then((buffer) => buffer && play(buffer));
  }

  /** Étouffoirs : le son s'éteint en un quart de seconde environ. */
  private damp(time: number): void {
    this.gain.gain.setValueAtTime(this.gain.gain.value, time);
    this.gain.gain.setTargetAtTime(0, time, 0.07);
    this.source?.stop(time + 0.6);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    if (!this.source) return;
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.damp(now);
  }
}
