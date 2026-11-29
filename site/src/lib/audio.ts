// Moteur audio du site, sur l'interface audio intégrée au navigateur (Web Audio API).
// Une voix = oscillateur, puis filtre passe-bas, puis amplificateur.
// Les montées et descentes de volume sont courtes mais jamais instantanées, pour éviter les clics.

import type { WaveType } from './waves';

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
}

const ATTACK = 0.01;
const RELEASE = 0.06;

/** Une voix de synthé qui joue tant qu'on ne l'arrête pas. */
export class Voice {
  private readonly ctx: AudioContext;
  private readonly osc: OscillatorNode;
  private readonly filter: BiquadFilterNode;
  private readonly amp: GainNode;
  private readonly level: number;
  private stopped = false;

  constructor(ctx: AudioContext, options: VoiceOptions) {
    this.ctx = ctx;
    this.level = options.level ?? 0.12;
    this.osc = ctx.createOscillator();
    this.osc.type = options.wave;
    this.osc.frequency.value = options.freq;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = options.cutoff ?? 20000;
    this.amp = ctx.createGain();
    this.amp.gain.value = 0;
    this.osc.connect(this.filter).connect(this.amp).connect(ctx.destination);
    const now = ctx.currentTime;
    this.amp.gain.setValueAtTime(0, now);
    this.amp.gain.linearRampToValueAtTime(this.level, now + ATTACK);
    this.osc.start(now);
  }

  setWave(wave: WaveType): void {
    this.osc.type = wave;
  }

  setFreq(freq: number): void {
    this.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.01);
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
    this.osc.stop(now + RELEASE + 0.02);
    this.osc.onended = () => {
      this.osc.disconnect();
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
