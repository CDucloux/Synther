// Leçon « Effets de hauteur » : trois façons de changer la hauteur.
// Analogique (diviseur, type OC-2) : processeur `octave-processor.ts`, une note à la fois.
// Octave au-dessus : redressement double alternance (valeur absolue), le pont de diodes de Phil Walsh (1985).
// Pitch shift : deux lignes à retard dont le retard glisse en dent de scie, en fondu croisé (Dattorro, AES
// 1997, « pitch change ») ; marche aussi sur un accord. Le POG d'Electro-Harmonix est polyphonique, mais
// son algorithme n'est pas publié : ce n'est pas le sien. Fenêtre de 8 Hz choisie par nous.
import dividerUrl from './octave-processor.ts?worker&url';
import { audioContext } from './audio';
import { fadeAndRelease, pedalOutput, playPedals, startPedal, type PedalRack, type PedalSource } from './pedal';

export type OctaveMode = 'analog' | 'up' | 'shift';
export const OCTAVE_MODES: OctaveMode[] = ['analog', 'up', 'shift'];

export interface OctaveSettings {
  source: PedalSource;
  mode: OctaveMode;
  /** Niveau du son direct, de 0 à 1. */
  dry: number;
  /** Niveau de l'effet, de 0 à 1 (une octave sous la note en analogique). */
  wet: number;
  /** Analogique : niveau de la deuxième octave sous la note, de 0 à 1. */
  down2: number;
  /** Pitch shift : intervalle en demi-tons (-12 à 12). */
  interval: number;
}

const loading = new WeakMap<BaseAudioContext, Promise<void>>();
function loadDivider(ctx: AudioContext): Promise<void> {
  let promise = loading.get(ctx);
  if (!promise) {
    promise = ctx.audioWorklet.addModule(dividerUrl);
    loading.set(ctx, promise);
  }
  return promise;
}

const WINDOW_HZ = 8;
/** Retard au repos et pente du retard pour un rapport de hauteur : la hauteur change de 1 − pente. */
export function shiftDelay(interval: number): { base: number; swing: number } {
  const ratio = Math.pow(2, interval / 12);
  const swing = (1 - ratio) / (2 * WINDOW_HZ);
  return { base: Math.abs(swing) + 0.004, swing };
}

/** Dent de scie (ou cosinus) décalée d'une demi-période si `shifted`. */
function wave(ctx: AudioContext, kind: 'saw' | 'cos', shifted: boolean): PeriodicWave {
  const size = kind === 'saw' ? 64 : 2;
  const real = new Float32Array(size);
  const imag = new Float32Array(size);
  for (let n = 1; n < size; n++) {
    const sign = shifted && n % 2 ? -1 : 1;
    if (kind === 'saw') imag[n] = (sign * 2 * (n % 2 ? 1 : -1)) / (n * Math.PI);
    else real[n] = sign;
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
}

export function buildOctaver(ctx: AudioContext, settings: OctaveSettings): PedalRack<OctaveSettings> {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  output.connect(pedalOutput(ctx));
  input.connect(dry).connect(output);
  wet.connect(output);
  const nodes: AudioNode[] = [input, output, dry, wet];
  const sources: OscillatorNode[] = [];
  let stopped = false;

  // Analogique : créneaux du diviseur, arrondis par un passe-bas (Walsh), mêlés.
  const analog = ctx.createGain();
  const down1 = ctx.createGain();
  const down2 = ctx.createGain();
  const round = ctx.createBiquadFilter();
  round.type = 'lowpass';
  round.frequency.value = 900;
  down1.connect(round);
  down2.connect(round);
  round.connect(analog).connect(wet);
  nodes.push(analog, down1, down2, round);
  let divider: AudioWorkletNode | null = null;
  void loadDivider(ctx).then(() => {
    if (stopped) return;
    divider = new AudioWorkletNode(ctx, 'octave-divider', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    const split = ctx.createChannelSplitter(2);
    input.connect(divider).connect(split);
    split.connect(down1, 0);
    split.connect(down2, 1);
    nodes.push(divider, split);
  });

  // Octave au-dessus : valeur absolue, sans la composante continue.
  const up = ctx.createGain();
  const rectifier = ctx.createWaveShaper();
  rectifier.curve = Float32Array.from<number>({ length: 1025 }, (_, index) => Math.abs(index / 512 - 1));
  const block = ctx.createBiquadFilter();
  block.type = 'highpass';
  block.frequency.value = 40;
  input.connect(rectifier).connect(block).connect(up).connect(wet);
  nodes.push(up, rectifier, block);

  // Pitch shift : deux lignes, retards en dent de scie décalés d'une demi-période, fenêtres en cosinus.
  const shift = ctx.createGain();
  shift.connect(wet);
  const swings: GainNode[] = [];
  const delays: DelayNode[] = [];
  const start = ctx.currentTime + 0.02;
  for (const shifted of [false, true]) {
    const delay = ctx.createDelay(0.2);
    const ramp = ctx.createOscillator();
    ramp.setPeriodicWave(wave(ctx, 'saw', shifted));
    ramp.frequency.value = WINDOW_HZ;
    const swing = ctx.createGain();
    ramp.connect(swing).connect(delay.delayTime);
    const fade = ctx.createGain();
    fade.gain.value = 0.5;
    const shape = ctx.createOscillator();
    shape.setPeriodicWave(wave(ctx, 'cos', shifted));
    shape.frequency.value = WINDOW_HZ;
    const half = ctx.createGain();
    half.gain.value = 0.5;
    shape.connect(half).connect(fade.gain);
    input.connect(delay).connect(fade).connect(shift);
    ramp.start(start);
    shape.start(start);
    sources.push(ramp, shape);
    swings.push(swing);
    delays.push(delay);
    nodes.push(delay, swing, fade, half);
  }

  const set = (changed: OctaveSettings): void => {
    const now = ctx.currentTime;
    const glide = (param: AudioParam, value: number): void => {
      param.setTargetAtTime(value, now, 0.03);
    };
    glide(dry.gain, changed.dry);
    glide(wet.gain, changed.wet);
    glide(analog.gain, changed.mode === 'analog' ? 1.1 : 0);
    glide(down1.gain, 1);
    glide(down2.gain, changed.down2);
    glide(up.gain, changed.mode === 'up' ? 1.6 : 0);
    glide(shift.gain, changed.mode === 'shift' ? 1 : 0);
    const { base, swing } = shiftDelay(changed.interval);
    delays.forEach((delay) => glide(delay.delayTime, base));
    swings.forEach((gain) => glide(gain.gain, swing));
  };
  set(settings);
  return {
    input,
    set,
    stop: () => {
      stopped = true;
      fadeAndRelease(ctx, output, nodes, sources);
    },
  };
}

export function startOctaver(settings: OctaveSettings): ReturnType<typeof startPedal<OctaveSettings>> | null {
  const ctx = audioContext();
  return ctx ? startPedal(ctx, buildOctaver, settings) : null;
}

export function playOctavers(list: OctaveSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  return ctx ? playPedals(ctx, buildOctaver, list, each) : null;
}
