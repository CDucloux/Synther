// Ensembles de cordes (Synth Secrets n° 46 et 47) : la construction pas à pas de Reid sur un Jupiter 6,
// puis la PWM imitée sans PWM. Un accord tenu, une `VaNode` par note (deux oscillateurs chacune) :
// - une scie : un bourdonnement ;
// - deux scies un peu désaccordées : battements, son plus épais ;
// - vibrato sur un seul oscillateur (triangle) : l'écart entre les deux varie, plus riche mais régulier ;
// - hasard (échantillonneur-bloqueur sur du bruit) au lieu du triangle : plus de périodicité audible ;
// - PWM sur deux impulsions désaccordées : chaque impulsion modulée porte deux hauteurs, donc quatre ;
// - deux scies dont l'une est modulée en hauteur par un carré lent : presque le son de la PWM.
// Le volume suit un trapèze (montée douce, maintien, longue queue), filtre à mi-course sans enveloppe,
// pas de vélocité. Le second oscillateur (et la largeur d'impulsion) sont recalculés tous les 15 ms :
// mode, désaccord et profondeur agissent en direct.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export type EnsembleMode = 'one' | 'two' | 'vibrato' | 'random' | 'pwm' | 'saws';

export interface EnsembleSettings {
  mode: EnsembleMode;
  /** Désaccord du second oscillateur, en cents. */
  detune: number;
  /** Profondeur de la modulation, 0 à 1. */
  depth: number;
}

/** Accord de la carte : Do3, Mi3, Sol3, Do4 (notation française). */
export const ENSEMBLE_CHORD = [130.81, 164.81, 196, 261.63];
/** Vitesses de modulation (Hz) et profondeurs maximales (cents) de chaque mode. */
export const MOTION = {
  vibrato: { rate: 4.3, cents: 14 },
  random: { rate: 7, cents: 10 },
  pwm: { rate: 0.9 },
  saws: { rate: 0.9, cents: 9 },
};

/** Valeur de la modulation (−1 à 1) à l'instant `t` : triangle, carré, ou paliers au hasard. */
export function motion(mode: EnsembleMode, t: number, seed = 0): number {
  if (mode === 'vibrato' || mode === 'pwm') {
    const rate = mode === 'pwm' ? MOTION.pwm.rate : MOTION.vibrato.rate;
    const phase = (t * rate + seed * 0.37) % 1;
    return phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
  }
  if (mode === 'saws') return (t * MOTION.saws.rate + seed * 0.37) % 1 < 0.5 ? 1 : -1;
  if (mode === 'random') {
    const step = Math.floor(t * MOTION.random.rate) + seed * 101;
    const value = Math.sin(step * 12.9898) * 43758.5453;
    return 2 * (value - Math.floor(value)) - 1;
  }
  return 0;
}

/** Écart (cents) du second oscillateur par rapport au premier, à l'instant `t`. */
export function secondOffset(settings: EnsembleSettings, t: number, seed = 0): number {
  const { mode, detune, depth } = settings;
  if (mode === 'one') return 0;
  if (mode === 'vibrato') return detune + MOTION.vibrato.cents * depth * motion(mode, t, seed);
  if (mode === 'random') return detune + MOTION.random.cents * depth * motion(mode, t, seed);
  if (mode === 'saws') return detune + MOTION.saws.cents * depth * motion(mode, t, seed);
  return detune;
}

/** Largeur d'impulsion en mode PWM : de 50 % vers 5 % au rythme du triangle. */
export function pulseWidth(settings: EnsembleSettings, t: number, seed = 0): number {
  return 0.5 - 0.45 * settings.depth * (0.5 + 0.5 * motion('pwm', t, seed));
}

function engine(settings: EnsembleSettings) {
  const pwm = settings.mode === 'pwm';
  return {
    wave1: pwm ? ('pulse' as const) : ('saw' as const),
    wave2: pwm ? ('pulse' as const) : ('saw' as const),
    osc1: settings.mode === 'one' ? 0.9 : 0.6,
    osc2: settings.mode === 'one' ? 0 : 0.6,
  };
}

const TICK = 15;
const HOLD = 7;
const LEVEL = 0.09;

/** Un accord tenu en ensemble de cordes ; `set` agit en direct. */
export class EnsembleVoice {
  private readonly ctx: AudioContext;
  private readonly nodes: VaNode[];
  private readonly start: number;
  private settings: EnsembleSettings;
  private timer = 0;
  private stopper = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: EnsembleSettings, chord: number[], hold: number) {
    this.ctx = ctx;
    this.settings = settings;
    this.start = ctx.currentTime + 0.04;
    this.nodes = chord.map((freq) => {
      const va = new VaNode(
        ctx,
        // Trapèze au volume, filtre à mi-course qui suit un peu le clavier, sans enveloppe.
        { ...engine(settings), width: 0.5, cutoff: 1800, keyTrack: 0.4, poles: 4, envAmount: 0, amp: [0.45, 0.1, 1, 1.2], level: LEVEL },
        roomOutput(ctx),
      );
      va.note(freq, this.start, hold);
      va.release(hold + 1.6);
      return va;
    });
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK);
    this.stopper = window.setTimeout(() => this.finish(), (hold + 1.3) * 1000);
  }

  /** Secondes depuis le début de l'accord. */
  elapsed(): number {
    return this.ctx.currentTime - this.start;
  }

  set(settings: EnsembleSettings): void {
    this.settings = settings;
    for (const va of this.nodes) va.set(engine(settings));
    this.tick();
  }

  private tick(): void {
    const t = Math.max(0, this.elapsed());
    this.nodes.forEach((va, index) => {
      // Chaque note a son propre départ de modulation : les voix ne bougent pas toutes ensemble.
      const cents = secondOffset(this.settings, t, index);
      va.param('interval', (param) => param.setTargetAtTime(cents / 100, this.ctx.currentTime, 0.01));
      if (this.settings.mode === 'pwm') va.set({ width: pulseWidth(this.settings, t, index) });
    });
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    window.clearTimeout(this.stopper);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const va of this.nodes) va.end(0.4);
    this.finish();
  }
}

/** L'accord de la carte, tenu `HOLD` secondes. */
export function playEnsemble(settings: EnsembleSettings): EnsembleVoice | null {
  const ctx = audioContext();
  return ctx ? new EnsembleVoice(ctx, settings, ENSEMBLE_CHORD, HOLD) : null;
}

/** Test d'oreille : chaque réglage tient l'accord `seconds` secondes, l'un après l'autre. */
export function playEnsembles(list: EnsembleSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: EnsembleVoice | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new EnsembleVoice(ctx, settings, ENSEMBLE_CHORD, seconds - 0.4);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
