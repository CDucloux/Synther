// Risers, chutes et transitions : un son qui monte (ou tombe) pendant toute une montée de morceau.
// Quatre gestes, joués une fois sur une durée réglable :
// - « bruit » : bruit blanc dans un passe-bas résonant dont la coupure monte (souffle qui s'éclaircit) ;
// - « hauteur » : deux scies à la quinte dont la hauteur monte de deux octaves (enveloppe à attaque longue) ;
// - « wind-up » : bruit filtré balayé par un LFO qui accélère, et la coupure qui monte en même temps ;
// - « chute » : l'inverse, après le sommet : hauteur et coupure qui tombent.
// La forme de la montée va de la ligne droite (curve 0) à une courbe qui traîne puis s'emballe (curve 1).
// `riserAt` donne la coupure, la hauteur et la vitesse du LFO à chaque instant : le tracé et le son lisent
// les mêmes formules.

import { audioContext, VaNode } from './audio';
import { buildEffect, type EffectRack, type EffectSettings } from './effects';
import { roomOutput } from './room';

export type RiserKind = 'noise' | 'pitch' | 'windup' | 'down';
export const RISER_KINDS: RiserKind[] = ['noise', 'pitch', 'windup', 'down'];

export interface RiserSettings {
  kind: RiserKind;
  /** Durée de la montée, en secondes. */
  length: number;
  /** Résonance, 0 à 1. */
  resonance: number;
  /** Forme : 0 = ligne droite, 1 = lent au début, emballé à la fin. */
  curve: number;
  /** Longue réverbération : la fin ne tombe plus net (Thornton, SOS 2014). */
  reverb: boolean;
}

/** Note de départ des scies (La2) : la hauteur monte de deux octaves au-dessus, ou en tombe. */
const BASE = 110;
const RISE = 24;
/** Coupure : de 120 Hz à 12 kHz. */
const LOW_CUT = 120;
const HIGH_CUT = 12000;
/** Vitesse du LFO du wind-up : de 1 à 16 Hz. */
const SLOW = 1;
const FAST = 16;
/** Silence après la fin, le temps que le relâchement (ou la réverbération) s'éteigne. */
export const riserTail = (settings: RiserSettings): number => (settings.reverb ? 3.5 : 1.2);
const REVERB: EffectSettings = { kind: 'reverb', source: 'pad', time: 0.09, feedback: 0.82, depth: 0, rate: 0.5 };

/** Avancée de la montée (0 à 1) selon la forme choisie. */
export function riserProgress(settings: RiserSettings, time: number): number {
  const linear = Math.min(1, Math.max(0, time / settings.length));
  return Math.pow(linear, 1 + 3 * settings.curve);
}

export interface RiserState {
  /** Coupure, en hertz. */
  cutoff: number;
  /** Écart de hauteur, en demi-tons (0 pour les gestes de bruit). */
  pitch: number;
  /** Vitesse du LFO vers la coupure (0 = pas de LFO). */
  lfo: number;
}

/** État du son au temps `time` (s) depuis le départ. */
export function riserAt(settings: RiserSettings, time: number): RiserState {
  const progress = riserProgress(settings, time);
  const sweep = (from: number, to: number) => from * Math.pow(to / from, progress);
  switch (settings.kind) {
    case 'noise':
      return { cutoff: sweep(LOW_CUT, HIGH_CUT), pitch: 0, lfo: 0 };
    case 'pitch':
      return { cutoff: sweep(1500, HIGH_CUT), pitch: RISE * progress, lfo: 0 };
    case 'windup':
      return { cutoff: sweep(300, 6000), pitch: 0, lfo: sweep(SLOW, FAST) };
    case 'down':
      return { cutoff: sweep(HIGH_CUT, LOW_CUT * 2), pitch: -RISE * progress, lfo: 0 };
  }
}

/** Coupure entendue, LFO compris (le wind-up la fait onduler de plus en plus vite). */
export function riserCutoff(settings: RiserSettings, time: number): number {
  const state = riserAt(settings, time);
  if (!state.lfo) return state.cutoff;
  // Phase du LFO = intégrale de sa vitesse depuis le départ.
  const steps = 200;
  let phase = 0;
  for (let index = 0; index < steps; index += 1) phase += riserAt(settings, ((index + 0.5) / steps) * time).lfo * (time / steps);
  return state.cutoff * Math.pow(2, WOBBLE * Math.sin(2 * Math.PI * phase));
}

const WOBBLE = 1.6;

function patch(settings: RiserSettings) {
  const noisy = settings.kind === 'noise' || settings.kind === 'windup';
  const start = riserAt(settings, 0);
  return {
    wave1: 'saw' as const,
    wave2: 'saw' as const,
    osc1: noisy ? 0 : 0.8,
    osc2: noisy ? 0 : 0.6,
    interval: 7,
    detuneHz: 0.6,
    noise: noisy ? 1 : settings.kind === 'down' ? 0.25 : 0,
    cutoff: start.cutoff,
    resonance: 0.95 * settings.resonance,
    keyTrack: 0,
    lfoRate: start.lfo,
    lfoCutoff: settings.kind === 'windup' ? WOBBLE : 0,
    amp: [0.4, 0.1, 1, 0.6] as [number, number, number, number],
    level: noisy ? 0.32 : 0.22,
  };
}

/** Un riser joué une fois : la note tient toute la montée, puis se relâche. */
export class Riser {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly start: number;
  private readonly timers: number[] = [];
  private readonly rack: EffectRack | null;
  private stopped = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: RiserSettings) {
    this.ctx = ctx;
    this.start = ctx.currentTime + 0.05;
    this.rack = settings.reverb ? buildEffect(ctx, REVERB) : null;
    this.va = new VaNode(ctx, patch(settings), this.rack ? this.rack.input : roomOutput(ctx));
    this.va.note(BASE, this.start, settings.length);
    // Coupure et hauteur suivent la courbe, point par point, sur l'horloge audio.
    const points = 120;
    const cutoffs = new Float32Array(points);
    const freqs = new Float32Array(points);
    for (let index = 0; index < points; index += 1) {
      const state = riserAt(settings, (index / (points - 1)) * settings.length);
      cutoffs[index] = state.cutoff;
      freqs[index] = BASE * Math.pow(2, state.pitch / 12);
    }
    this.va.param('cutoff', (param) => param.setValueCurveAtTime(cutoffs, this.start, settings.length));
    this.va.param('frequency', (param) => param.setValueCurveAtTime(freqs, this.start + 0.001, settings.length));
    // Le LFO du wind-up accélère : sa vitesse est un réglage, mise à jour tous les 50 ms.
    if (settings.kind === 'windup') {
      const tick = window.setInterval(() => this.va.set({ lfoRate: riserAt(settings, this.elapsed).lfo }), 50);
      this.timers.push(tick);
    }
    const tail = riserTail(settings);
    this.va.release(settings.length + tail + 0.05);
    this.timers.push(window.setTimeout(() => this.finish(), (settings.length + tail) * 1000));
  }

  /** Secondes écoulées depuis le départ. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  private finish(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const timer of this.timers) {
      window.clearInterval(timer);
      window.clearTimeout(timer);
    }
    this.rack?.stop();
    this.onEnd?.();
  }

  stop(): void {
    if (this.stopped) return;
    this.va.end(0.05);
    this.onEnd = null;
    this.finish();
  }
}

export function playRiser(settings: RiserSettings): Riser | null {
  const ctx = audioContext();
  return ctx ? new Riser(ctx, settings) : null;
}

/** Test d'oreille : chaque réglage l'un après l'autre, `seconds` chacun. */
export function playRisers(list: RiserSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Riser | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Riser(ctx, { ...settings, length: Math.min(settings.length, seconds - riserTail(settings)) });
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
