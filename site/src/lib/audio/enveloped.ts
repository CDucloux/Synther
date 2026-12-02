// Notes de synthé façonnées par une enveloppe ADSR (volume ou coupure) et trémolo.

import { type Adsr } from '../envelope';
import { roomOutput } from '../room';
import { VaNode, type VaSettings } from '../va';
import { audioContext, type Playing } from './context';

/** Ce que pilote l'enveloppe : le volume (amplificateur) ou la coupure du filtre. */
export type EnvelopeTarget = 'amp' | 'cutoff';

/** Coupure au repos et étendue (en octaves) parcourue par l'enveloppe de filtre. */
const CUTOFF_BASE = 150;

const CUTOFF_OCTAVES = 6;

/**
 * Note tenue façonnée par une enveloppe ADSR : elle démarre à la création (appui) et
 * `release()` lance le relâchement (touche lâchée). Attaque en ligne droite, déclin et relâchement en
 * courbe : les mêmes calculs que le dessin (envelope.ts). Dent de scie du moteur analogique virtuel.
 */
export class EnvelopedNote {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly start: number;
  private released = false;

  constructor(
    ctx: AudioContext,
    private readonly env: Adsr,
    target: EnvelopeTarget,
    freq: number,
    level = 0.12,
  ) {
    this.ctx = ctx;
    const shape: [number, number, number, number] = [Math.max(env.attack, 0.002), Math.max(env.decay, 0.001), env.sustain, Math.max(env.release, 0.002)];
    const settings: Partial<VaSettings> =
      target === 'amp'
        ? { wave1: 'saw', cutoff: 4000, poles: 2, amp: shape, level, linearAttack: true }
        : { wave1: 'saw', cutoff: CUTOFF_BASE, envAmount: CUTOFF_OCTAVES, poles: 2, filter: shape, amp: [0.005, 0.1, 1, shape[3]], level, linearAttack: true };
    this.va = new VaNode(ctx, settings, roomOutput(ctx));
    this.start = ctx.currentTime + 0.01;
    this.va.note(freq, this.start);
  }

  /** Secondes écoulées depuis l'appui. */
  elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  /** Touche lâchée : relâchement depuis le niveau atteint. Renvoie la durée tenue. */
  release(): number {
    const held = this.elapsed();
    if (this.released) return held;
    this.released = true;
    this.va.end(Math.max(this.env.release, 0.002) * 2 + 0.2);
    return held;
  }
}

/** Note de dent de scie au volume balancé par un LFO sinusoïdal (trémolo) pendant `seconds`. */
export function playTremolo(freq: number, rate: number, seconds: number, level = 0.14): Playing | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const voice = new VaNode(
    ctx,
    { wave1: 'saw', cutoff: 2400, poles: 2, lfoRate: rate, lfoAmp: 1, amp: [0.01, 0.1, 1, 0.05], level, linearAttack: true },
    roomOutput(ctx),
  );
  voice.note(freq, ctx.currentTime + 0.01, seconds - 0.05);
  voice.release(seconds + 0.4);
  return {
    stop(): void {
      voice.end(0.4);
    },
  };
}

/** Démarre une note à enveloppe, ou null sans audio. */
export function startEnvelopedNote(env: Adsr, target: EnvelopeTarget, freq: number): EnvelopedNote | null {
  const ctx = audioContext();
  return ctx ? new EnvelopedNote(ctx, env, target, freq) : null;
}
