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
  /** Début, en temps du contexte audio (secondes) ; par défaut tout de suite. */
  at?: number;
  /** Durée : la voix s'arrête seule à `at + length` secondes. */
  length?: number;
  /** Extinction naturelle (corde pincée) : le volume décroît en `decay` secondes. */
  decay?: number;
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
    const start = Math.max(ctx.currentTime, options.at ?? ctx.currentTime);
    this.amp.gain.setValueAtTime(0, start);
    this.amp.gain.linearRampToValueAtTime(this.level, start + ATTACK);
    if (options.decay) {
      this.amp.gain.setTargetAtTime(0, start + ATTACK, options.decay / 4);
    }
    for (const osc of this.oscillators) osc.start(start);
    if (options.length !== undefined) {
      const end = start + Math.max(ATTACK, options.length);
      this.amp.gain.setValueAtTime(0, end + RELEASE);
      if (!options.decay) {
        this.amp.gain.setValueAtTime(this.level, end);
        this.amp.gain.linearRampToValueAtTime(0, end + RELEASE);
      }
      for (const osc of this.oscillators) osc.stop(end + RELEASE + 0.02);
      this.stopped = true;
      this.oscillators[0].onended = () => this.disconnect();
    }
  }

  private disconnect(): void {
    for (const osc of this.oscillators) osc.disconnect();
    this.mix.disconnect();
    this.filter.disconnect();
    this.amp.disconnect();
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
    this.oscillators[0].onended = () => this.disconnect();
  }
}

/** Démarre une voix, ou renvoie null si le navigateur n'a pas d'audio. */
export function startVoice(options: VoiceOptions): Voice | null {
  const ctx = audioContext();
  return ctx ? new Voice(ctx, options) : null;
}

/** Clic de métronome : bref, aigu ; plus aigu sur le premier temps. */
export const CLICK = { wave: 'sine', decay: 0.06, level: 0.1 } as const;
export const CLICK_HZ = { beat: 1500, bar: 2200 } as const;

/** Son de basse pincée : dent de scie filtrée qui s'éteint seule. */
export const BASS_PLUCK = { wave: 'sawtooth', cutoff: 900, decay: 1.6, level: 0.16 } as const;

/** Une note d'une suite : fréquence, et réglages propres (note étouffée plus courte et plus douce). */
export interface SequenceNote {
  freq: number;
  /** Part du pas jouée (0 à 1) ; 0,92 par défaut. */
  gate?: number;
  level?: number;
}

/**
 * Joue une suite de notes (`null` = silence), une par pas de `step` secondes, calée sur l'horloge
 * audio (pas de décalage même si la page est chargée). `onStep(index)` à chaque pas.
 * Renvoie une fonction qui arrête la suite.
 */
export function playSequence(
  notes: (SequenceNote | null)[],
  step: number,
  sound: Omit<VoiceOptions, 'freq'>,
  onStep?: (index: number) => void,
  onEnd?: () => void,
): (() => void) | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const lead = 0.05;
  const start = ctx.currentTime + lead;
  const voices: Voice[] = [];
  const timers: number[] = [];
  notes.forEach((note, index) => {
    if (note) {
      voices.push(
        new Voice(ctx, {
          ...sound,
          freq: note.freq,
          level: note.level ?? sound.level,
          at: start + index * step,
          length: step * (note.gate ?? 0.92),
        }),
      );
    }
    timers.push(window.setTimeout(() => onStep?.(index), (lead + index * step) * 1000));
  });
  timers.push(window.setTimeout(() => onEnd?.(), (lead + notes.length * step) * 1000));
  return () => {
    for (const timer of timers) window.clearTimeout(timer);
    for (const voice of voices) voice.stop();
  };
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
