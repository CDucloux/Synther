// Phase et filtres (Synth Secrets 4) : un signal mélangé à sa propre copie retardée.
// - `MixVoice` : un oscillateur (sinus ou dent de scie) plus sa copie retardée d'une fraction de période
//   (déphasage en degrés), ou du bruit plus sa copie retardée (filtre en peigne). La copie se coupe.
// - Gain de la somme x(t) + x(t − τ) à la fréquence f : 2 |cos(π f τ)| (J. O. Smith, Introduction to
//   Digital Filters, « Phase Response ») ; trous à f = (2k + 1) / (2τ), sommets à f = k / τ.
// - `rcPhase` : déphasage d'un passe-bas RC du premier ordre, H(s) = 1 / (RCs + 1) : −arctan(f / fc).

import { audioContext, type Playing } from './audio';
import { roomOutput } from './room';

export type MixSource = 'sine' | 'sawtooth' | 'noise';

/** Gain (0 à 1) de la somme d'un signal et de sa copie retardée de `delay` secondes, divisée par deux. */
export function combGain(freq: number, delay: number): number {
  return Math.abs(Math.cos(Math.PI * freq * delay));
}

/** Déphasage (degrés, négatif) d'un passe-bas RC de coupure `cutoff` à la fréquence `freq`. */
export function rcPhase(freq: number, cutoff: number): number {
  return (-Math.atan(freq / cutoff) * 180) / Math.PI;
}

/** Gain d'un passe-bas RC de coupure `cutoff` à la fréquence `freq`. */
export function rcGain(freq: number, cutoff: number): number {
  return 1 / Math.sqrt(1 + (freq / cutoff) ** 2);
}

let noiseBuffer: AudioBuffer | null = null;

function whiteNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

export interface MixSettings {
  source: MixSource;
  /** Fréquence de l'oscillateur (ignorée pour le bruit). */
  freq: number;
  /** Retard de la copie, en secondes. */
  delay: number;
  /** Copie audible ou coupée. */
  copy: boolean;
}

export class MixVoice implements Playing {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private readonly source: AudioScheduledSourceNode;
  private readonly delayNode: DelayNode;
  private readonly copyGain: GainNode;
  private stopped = false;

  constructor(ctx: AudioContext, settings: MixSettings, seconds?: number) {
    this.ctx = ctx;
    const now = ctx.currentTime + 0.01;
    const level = settings.source === 'noise' ? 0.22 : settings.source === 'sine' ? 0.2 : 0.14;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, now);
    this.out.gain.linearRampToValueAtTime(level, now + 0.02);
    const sum = ctx.createGain();
    sum.gain.value = 0.5;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = settings.source === 'noise' ? 9000 : 6000;
    sum.connect(tone).connect(this.out).connect(roomOutput(ctx));
    if (settings.source === 'noise') {
      const noise = ctx.createBufferSource();
      noise.buffer = whiteNoise(ctx);
      noise.loop = true;
      this.source = noise;
    } else {
      const osc = ctx.createOscillator();
      osc.type = settings.source;
      osc.frequency.value = settings.freq;
      this.source = osc;
    }
    this.delayNode = ctx.createDelay(0.1);
    this.delayNode.delayTime.value = settings.delay;
    this.copyGain = ctx.createGain();
    this.copyGain.gain.value = settings.copy ? 1 : 0;
    const direct = ctx.createGain();
    direct.gain.value = 1;
    this.source.connect(direct).connect(sum);
    this.source.connect(this.delayNode).connect(this.copyGain).connect(sum);
    this.source.start(now);
    if (seconds !== undefined) {
      const end = now + seconds;
      this.out.gain.setValueAtTime(level, end - 0.05);
      this.out.gain.linearRampToValueAtTime(0, end);
      this.source.stop(end + 0.05);
      this.stopped = true;
    }
    this.source.onended = () => this.out.disconnect();
  }

  /** Nouveau retard (s), en glissant pour éviter les clics. */
  setDelay(delay: number): void {
    this.delayNode.delayTime.setTargetAtTime(delay, this.ctx.currentTime, 0.03);
  }

  setCopy(copy: boolean): void {
    this.copyGain.gain.setTargetAtTime(copy ? 1 : 0, this.ctx.currentTime, 0.02);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const at = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(at);
    this.out.gain.setTargetAtTime(0, at, 0.015);
    this.source.stop(at + 0.1);
  }
}

export function startMix(settings: MixSettings, seconds?: number): MixVoice | null {
  const ctx = audioContext();
  return ctx ? new MixVoice(ctx, settings, seconds) : null;
}

/**
 * Pendant `seconds` : le signal seul pendant la première moitié, puis avec sa copie retardée.
 * Sert aux tests d'oreille (« avant / après »).
 */
export function playBeforeAfter(settings: Omit<MixSettings, 'copy'>, seconds: number): Playing | null {
  const voice = startMix({ ...settings, copy: false }, seconds);
  if (!voice) return null;
  const timer = window.setTimeout(() => voice.setCopy(true), (seconds / 2) * 1000);
  return {
    stop(): void {
      window.clearTimeout(timer);
      voice.stop();
    },
  };
}

/**
 * Une onde carrée filtrée par un passe-bas RC, rendue en PeriodicWave : `withPhase` garde le
 * déphasage de chaque harmonique (le vrai filtre), sinon seulement l'atténuation (Synth Secrets 4,
 * figures 9 et 10).
 */
export function filteredSquareCoefficients(
  cutoffRatio: number,
  withPhase: boolean,
  count = 120,
): { real: Float32Array; imag: Float32Array } {
  const real = new Float32Array(count + 1);
  const imag = new Float32Array(count + 1);
  for (let rank = 1; rank <= count; rank += 2) {
    const amplitude = (4 / (Math.PI * rank)) * rcGain(rank, cutoffRatio);
    const shift = withPhase ? (rcPhase(rank, cutoffRatio) * Math.PI) / 180 : 0;
    // sin(ωt + φ) = sin ωt cos φ + cos ωt sin φ
    imag[rank] = amplitude * Math.cos(shift);
    real[rank] = amplitude * Math.sin(shift);
  }
  return { real, imag };
}

/** Échantillons (une période, `points` valeurs) de l'onde définie par ses coefficients. */
export function periodSamples(coefficients: { real: Float32Array; imag: Float32Array }, points = 200): number[] {
  const values: number[] = [];
  for (let index = 0; index < points; index++) {
    const phase = (index / points) * 2 * Math.PI;
    let value = 0;
    for (let rank = 1; rank < coefficients.imag.length; rank++) {
      value += coefficients.imag[rank] * Math.sin(rank * phase) + coefficients.real[rank] * Math.cos(rank * phase);
    }
    values.push(value);
  }
  return values;
}
