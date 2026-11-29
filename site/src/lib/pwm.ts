// Modulation de largeur d'impulsion (PWM), de deux façons :
// - `pulse` : une vraie impulsion, faite d'une dent de scie moins la même retardée (Puckette, ch. 10).
//   Le retard vaut largeur / fréquence ; un LFO triangle le fait bouger, donc la largeur bouge.
// - `pair` : l'astuce de Gordon Reid (Synth Secrets 47) pour un synthé sans PWM : deux dents de scie,
//   la seconde modulée en hauteur par un LFO carré. Écart de hauteur = 4 × profondeur × vitesse (Hz),
//   le même que celui du front descendant d'une impulsion modulée par un triangle.

import { audioContext, type Playing } from './audio';
import { roomOutput } from './room';

export type PwmMode = 'pulse' | 'pair';

export interface PwmSettings {
  mode: PwmMode;
  freq: number;
  /** Vitesse du LFO, en hertz. */
  rate: number;
  /** Profondeur : la largeur va de 50 % − depth à 50 % + depth (0 à 0,45). */
  depth: number;
}

/** Écart de hauteur (Hz) du front descendant : la largeur varie de 4 × depth par période du LFO. */
export function edgeDeviation(rate: number, depth: number): number {
  return 4 * depth * rate;
}

/** Largeur (0 à 1) à l'instant `time` (s), LFO triangle qui part du milieu en montant. */
export function widthAt(time: number, rate: number, depth: number): number {
  const phase = (time * rate + 0.25) % 1;
  const triangle = 1 - 4 * Math.abs(phase - 0.5);
  return 0.5 + depth * triangle;
}

export class PwmVoice implements Playing {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly lfo: OscillatorNode;
  private readonly depthGain: GainNode;
  private readonly settings: PwmSettings;
  private stopped = false;

  constructor(ctx: AudioContext, settings: PwmSettings, seconds?: number, level = 0.14) {
    this.ctx = ctx;
    this.settings = { ...settings };
    const now = ctx.currentTime + 0.01;
    const blocker = ctx.createBiquadFilter();
    blocker.type = 'highpass';
    blocker.frequency.value = 25;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 5000;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, now);
    this.out.gain.linearRampToValueAtTime(level, now + 0.02);
    const sum = ctx.createGain();
    sum.gain.value = 0.5;
    sum.connect(blocker).connect(tone).connect(this.out).connect(roomOutput(ctx));

    const first = ctx.createOscillator();
    first.type = 'sawtooth';
    first.frequency.value = settings.freq;
    first.connect(sum);
    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = settings.rate;
    this.depthGain = ctx.createGain();

    if (settings.mode === 'pulse') {
      // Impulsion = scie − scie retardée de largeur × période.
      this.lfo.type = 'triangle';
      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = 0.5 / settings.freq;
      const invert = ctx.createGain();
      invert.gain.value = -1;
      first.connect(delay).connect(invert).connect(sum);
      this.lfo.connect(this.depthGain).connect(delay.delayTime);
      this.sources.push(first, this.lfo);
    } else {
      // Deux scies, la seconde modulée en hauteur par un carré.
      this.lfo.type = 'square';
      const second = ctx.createOscillator();
      second.type = 'sawtooth';
      second.frequency.value = settings.freq;
      second.connect(sum);
      this.lfo.connect(this.depthGain).connect(second.frequency);
      this.sources.push(first, second, this.lfo);
    }
    this.applyDepth();
    for (const source of this.sources) source.start(now);
    if (seconds !== undefined) {
      const end = now + seconds;
      this.out.gain.setValueAtTime(level, end - 0.05);
      this.out.gain.linearRampToValueAtTime(0, end);
      for (const source of this.sources) source.stop(end + 0.05);
      this.stopped = true;
    }
    this.sources[0].onended = () => this.out.disconnect();
  }

  private applyDepth(): void {
    const { mode, freq, rate, depth } = this.settings;
    const value = mode === 'pulse' ? depth / freq : edgeDeviation(rate, depth);
    this.depthGain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02);
  }

  /** Change la vitesse et la profondeur du LFO. */
  set(rate: number, depth: number): void {
    this.settings.rate = rate;
    this.settings.depth = depth;
    this.lfo.frequency.setTargetAtTime(rate, this.ctx.currentTime, 0.02);
    this.applyDepth();
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const at = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(at);
    this.out.gain.setTargetAtTime(0, at, 0.015);
    for (const source of this.sources) source.stop(at + 0.1);
  }
}

/** Démarre une voix PWM (sans fin si `seconds` est omis), ou null sans audio. */
export function startPwm(settings: PwmSettings, seconds?: number): PwmVoice | null {
  const ctx = audioContext();
  return ctx ? new PwmVoice(ctx, settings, seconds) : null;
}
