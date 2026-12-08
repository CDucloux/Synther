// Balayages de filtre : une scie grave (La1, 55 Hz) dans un passe-bas 4 pôles résonant. La coupure bouge
// de trois façons :
// - à la main : le potard CUTOFF, rien d'autre (on tourne pendant que la note tient) ;
// - au LFO : un sinus lent ou rapide, qui ignore les notes ;
// - à l'enveloppe : la note est rejouée toutes les 1,5 s, et chaque attaque redonne la même courbe.
//   Quantité négative : l'enveloppe ferme le filtre au lieu de l'ouvrir (il faut alors un cutoff haut).
// La résonance fait sortir les harmoniques une à une quand la coupure passe dessus.
// `sweepCutoffAt` calcule la coupure dans le temps : le tracé et le son lisent les mêmes formules.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';
import { liveSet, StepPlayer } from './stepper';

export type SweepSource = 'hand' | 'lfo' | 'envelope';

export interface SweepSettings {
  source: SweepSource;
  /** Potards de 0 à 1. */
  cutoff: number;
  resonance: number;
  /** Quantité de modulation, de -1 à 1. */
  amount: number;
  /** Vitesse du LFO ou de l'enveloppe, 0 à 1. */
  speed: number;
}

export const SWEEP_SOURCES: SweepSource[] = ['hand', 'lfo', 'envelope'];
/** La note tenue (La1) et ses harmoniques. */
export const SWEEP_NOTE = 55;
/** Période des notes rejouées en mode enveloppe, et part tenue. */
export const SWEEP_PERIOD = 1.5;
const GATE = 0.7;
/** Une quantité de 1 vaut ces octaves. */
const OCTAVES = 5;

/** Coupure en hertz pour la position du potard (60 Hz à 7,7 kHz). */
export function sweepCutoff(position: number): number {
  return 60 * Math.pow(2, 7 * position);
}

/** Vitesse du LFO, en hertz (0,05 à 8 Hz). */
export function sweepRate(speed: number): number {
  return 0.05 * Math.pow(2, 7.3 * speed);
}

/** Decay de l'enveloppe de filtre, en secondes (2 s à 50 ms). */
export function sweepDecay(speed: number): number {
  return 2 * Math.pow(2, -5.3 * speed);
}

/** Coupure (Hz) au temps `time` (s) depuis le départ. */
export function sweepCutoffAt(settings: SweepSettings, time: number): number {
  const base = sweepCutoff(settings.cutoff);
  if (settings.source === 'hand') return base;
  if (settings.source === 'lfo') return base * Math.pow(2, OCTAVES * settings.amount * Math.sin(2 * Math.PI * sweepRate(settings.speed) * time));
  const phase = time % SWEEP_PERIOD;
  const attack = Math.min(1, phase / 0.005);
  const level = phase < 0.005 ? attack : Math.exp((-4 * (phase - 0.005)) / sweepDecay(settings.speed));
  return base * Math.pow(2, OCTAVES * settings.amount * level);
}

function patch(settings: SweepSettings) {
  const envelope = settings.source === 'envelope';
  return {
    wave1: 'saw' as const,
    osc1: 1,
    osc2: 0,
    cutoff: sweepCutoff(settings.cutoff),
    resonance: 0.97 * settings.resonance,
    keyTrack: 0,
    envAmount: envelope ? OCTAVES * settings.amount : 0,
    filter: [0.005, sweepDecay(settings.speed), 0, 0.2] as [number, number, number, number],
    lfoRate: settings.source === 'lfo' ? sweepRate(settings.speed) : 0,
    lfoCutoff: settings.source === 'lfo' ? OCTAVES * settings.amount : 0,
    amp: [0.005, 0.1, 1, 0.25] as [number, number, number, number],
    level: 0.3,
  };
}

/** La note grave, tenue (main, LFO) ou rejouée (enveloppe), en boucle ou pendant `seconds`. */
export class FilterSweep {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly player: StepPlayer;
  private readonly start: number;
  private settings: SweepSettings;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: SweepSettings, seconds = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.start = ctx.currentTime + 0.05;
    this.va = new VaNode(ctx, patch(settings), roomOutput(ctx));
    const count = seconds > 0 ? Math.max(1, Math.round(seconds / SWEEP_PERIOD)) : 1;
    const line = Array.from({ length: count }, () => ({ freq: SWEEP_NOTE, slide: settings.source !== 'envelope' }));
    this.player = new StepPlayer(ctx, this.va, line, {
      step: () => SWEEP_PERIOD,
      gate: () => GATE,
      loop: seconds === 0,
      onStep: (step, index) => {
        // Tenue sans nouvelle attaque (main, LFO) ou rejouée (enveloppe) ; la dernière note se ferme.
        step.slide = this.settings.source !== 'envelope' && (seconds === 0 || index < count - 1);
      },
    });
    this.player.onEnd = () => this.onEnd?.();
  }

  /** Secondes écoulées depuis le départ de la note. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  set(settings: SweepSettings): void {
    this.settings = settings;
    liveSet(this.va, this.ctx, patch(settings));
  }

  stop(): void {
    this.player.stop();
  }
}

export function playFilterSweep(settings: SweepSettings): FilterSweep | null {
  const ctx = audioContext();
  return ctx ? new FilterSweep(ctx, settings) : null;
}

/** Test d'oreille : chaque réglage pendant `seconds`, l'un après l'autre. */
export function playFilterSweeps(list: SweepSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: FilterSweep | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new FilterSweep(ctx, settings, seconds - 0.3);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
