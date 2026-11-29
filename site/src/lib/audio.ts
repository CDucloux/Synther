// Moteur audio du site, sur l'interface audio intégrée au navigateur (Web Audio API).
// Une voix = un ou deux oscillateurs (onde classique ou impulsion), puis filtre passe-bas, puis amplificateur.
// Les montées et descentes de volume sont courtes mais jamais instantanées, pour éviter les clics.

import { pulseCoefficients, type WaveType } from './waves';

let context: AudioContext | null = null;

/** Contexte audio partagé, créé au premier geste de l'utilisateur. */
export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === 'suspended') void context.resume();
  return context;
}

export interface VoiceOptions {
  wave: WaveType;
  freq: number;
  /** Fréquence de coupure du filtre passe-bas, en hertz. */
  cutoff?: number;
  /** Volume de sortie, de 0 à 1. */
  level?: number;
  /** Impulsion de ce rapport cyclique (0,01 à 0,5) au lieu de `wave`. */
  pulse?: number;
  /** Second oscillateur, même onde, à `freq + detuneHz` hertz (désaccord, battements). */
  detuneHz?: number;
}

const ATTACK = 0.01;
const RELEASE = 0.06;

/** Une voix de synthé qui joue tant qu'on ne l'arrête pas : un ou deux oscillateurs mélangés. */
export class Voice {
  private readonly ctx: AudioContext;
  private readonly oscillators: OscillatorNode[];
  private readonly mix: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly amp: GainNode;
  private readonly level: number;
  private freq: number;
  private detuneHz: number;
  private stopped = false;

  constructor(ctx: AudioContext, options: VoiceOptions) {
    this.ctx = ctx;
    this.level = options.level ?? 0.12;
    this.freq = options.freq;
    this.detuneHz = options.detuneHz ?? 0;
    const count = options.detuneHz === undefined ? 1 : 2;
    this.mix = ctx.createGain();
    this.mix.gain.value = 1 / count;
    this.oscillators = Array.from({ length: count }, (_, index) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = options.freq + (index === 1 ? this.detuneHz : 0);
      osc.connect(this.mix);
      return osc;
    });
    if (options.pulse !== undefined) this.setPulse(options.pulse);
    else this.setWave(options.wave);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = options.cutoff ?? 20000;
    this.amp = ctx.createGain();
    this.amp.gain.value = 0;
    this.mix.connect(this.filter).connect(this.amp).connect(ctx.destination);
    const now = ctx.currentTime;
    this.amp.gain.setValueAtTime(0, now);
    this.amp.gain.linearRampToValueAtTime(this.level, now + ATTACK);
    for (const osc of this.oscillators) osc.start(now);
  }

  setWave(wave: WaveType): void {
    for (const osc of this.oscillators) osc.type = wave;
  }

  /** Passe en impulsion de rapport cyclique `duty` (0,01 à 0,5). */
  setPulse(duty: number): void {
    const { real, imag } = pulseCoefficients(Math.min(0.5, Math.max(0.01, duty)));
    const shape = this.ctx.createPeriodicWave(real, imag);
    for (const osc of this.oscillators) osc.setPeriodicWave(shape);
  }

  setFreq(freq: number): void {
    this.freq = freq;
    this.retune();
  }

  /** Écart du second oscillateur, en hertz (voix créée avec `detuneHz`). */
  setDetune(detuneHz: number): void {
    this.detuneHz = detuneHz;
    this.retune();
  }

  private retune(): void {
    this.oscillators.forEach((osc, index) => {
      const target = this.freq + (index === 1 ? this.detuneHz : 0);
      osc.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.01);
    });
  }

  setCutoff(cutoff: number): void {
    this.filter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.01);
  }

  /** Arrête la voix avec une courte descente de volume. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.amp.gain.cancelScheduledValues(now);
    this.amp.gain.setValueAtTime(this.amp.gain.value, now);
    this.amp.gain.linearRampToValueAtTime(0, now + RELEASE);
    for (const osc of this.oscillators) osc.stop(now + RELEASE + 0.02);
    this.oscillators[0].onended = () => {
      for (const osc of this.oscillators) osc.disconnect();
      this.mix.disconnect();
      this.filter.disconnect();
      this.amp.disconnect();
    };
  }
}

/** Démarre une voix, ou renvoie null si le navigateur n'a pas d'audio. */
export function startVoice(options: VoiceOptions): Voice | null {
  const ctx = audioContext();
  return ctx ? new Voice(ctx, options) : null;
}

/** Joue une note de `duration` secondes ; appelle `onEnd` à la fin. */
export function playNote(options: VoiceOptions, duration: number, onEnd?: () => void): Voice | null {
  const voice = startVoice(options);
  if (!voice) return null;
  window.setTimeout(() => {
    voice.stop();
    onEnd?.();
  }, duration * 1000);
  return voice;
}
