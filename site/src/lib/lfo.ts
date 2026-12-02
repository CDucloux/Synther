// Le LFO et la modulation (Synth Secrets n° 10) : un oscillateur lent, dosé par un VCA (molette),
// envoyé vers la hauteur (vibrato), le volume (trémolo) ou la coupure du filtre (balayage, wah-wah,
// grognement selon la vitesse). LFO sinusoïdal du moteur (`lib/va`), réglable pendant que la note joue.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export type LfoTarget = 'pitch' | 'amp' | 'cutoff';

export interface LfoSettings {
  target: LfoTarget;
  /** Vitesse du LFO, en hertz. */
  rate: number;
  /** Profondeur, de 0 à 1 (la molette de modulation). */
  depth: number;
}

/** Ce que vaut une profondeur de 1 pour chaque destination. */
export const FULL_DEPTH = {
  /** Demi-tons de part et d'autre de la note. */
  pitch: 1,
  /** Le volume descend jusqu'à zéro au creux du LFO. */
  amp: 1,
  /** Octaves de part et d'autre de la coupure au repos. */
  cutoff: 2,
} as const;

/** Coupure au repos : ouverte pour le vibrato et le trémolo, mi-close et résonante pour le filtre. */
export const CUTOFF = { open: 3000, filter: 700 } as const;

const RESONANCE = 0.35;

/** Effet entendu sur le filtre selon la vitesse, d'après les repères de Reid (0,1 Hz, 1 à 2 Hz, 10 à 20 Hz). */
export function filterEffect(rate: number): 'sweep' | 'wah' | 'growl' {
  if (rate < 0.4) return 'sweep';
  return rate < 6 ? 'wah' : 'growl';
}

function engine(settings: LfoSettings): { lfoRate: number; lfoPitch: number; lfoAmp: number; lfoCutoff: number; resonance: number } {
  const { target, rate, depth } = settings;
  return {
    lfoRate: rate,
    lfoPitch: target === 'pitch' ? depth * FULL_DEPTH.pitch : 0,
    lfoAmp: target === 'amp' ? depth * FULL_DEPTH.amp : 0,
    lfoCutoff: target === 'cutoff' ? depth * FULL_DEPTH.cutoff : 0,
    resonance: target === 'cutoff' ? RESONANCE : 0,
  };
}

/** Une scie tenue, modulée par le LFO ; `set` change destination, vitesse et profondeur en direct. */
export class LfoVoice {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private target: LfoTarget;
  private stopped = false;

  constructor(ctx: AudioContext, settings: LfoSettings, freq = 220, length?: number) {
    this.ctx = ctx;
    this.target = settings.target;
    const cutoff = settings.target === 'cutoff' ? CUTOFF.filter : CUTOFF.open;
    this.va = new VaNode(ctx, { wave1: 'saw', cutoff, poles: 4, amp: [0.01, 0.1, 1, 0.08], level: 0.16, linearAttack: true, ...engine(settings) }, roomOutput(ctx));
    this.va.note(freq, ctx.currentTime + 0.02, length);
    if (length !== undefined) this.va.release(length + 0.5);
  }

  set(settings: LfoSettings): void {
    const next = engine(settings);
    this.va.set({ lfoRate: next.lfoRate, lfoPitch: next.lfoPitch, lfoAmp: next.lfoAmp, lfoCutoff: next.lfoCutoff });
    this.va.param('resonance', (param) => param.setTargetAtTime(next.resonance, this.ctx.currentTime, 0.02));
    if (settings.target !== this.target) {
      this.target = settings.target;
      const cutoff = settings.target === 'cutoff' ? CUTOFF.filter : CUTOFF.open;
      this.va.param('cutoff', (param) => param.setTargetAtTime(cutoff, this.ctx.currentTime, 0.03));
    }
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.va.end(0.4);
  }
}

/** Démarre une scie modulée (tenue, ou `length` secondes), ou null sans audio. */
export function startLfo(settings: LfoSettings, freq = 220, length?: number): LfoVoice | null {
  const ctx = audioContext();
  return ctx ? new LfoVoice(ctx, settings, freq, length) : null;
}
