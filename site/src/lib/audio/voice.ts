// Voix de synthé : un ou deux oscillateurs, filtre en échelle, amplificateur, calculés par le moteur `../va/`.
// Les montées et descentes de volume sont courtes mais jamais instantanées, pour éviter les clics.

import { type WaveType } from '../waves';
import { roomOutput } from '../room';
import { type FilterMode } from '../va/dsp';
import { OPEN, VaNode, waveTable, type OscWave } from '../va';
import { audioContext } from './context';

export interface VoiceOptions {
  wave: WaveType;
  freq: number;
  /** Entrée où brancher la voix (une suite de notes a la sienne) ; la sortie commune par défaut. */
  output?: AudioNode;
  /** Fréquence de coupure du filtre passe-bas, en hertz. */
  cutoff?: number;
  /** Résonance du filtre en échelle, de 0 à 1 (1 : le filtre se met à siffler seul). */
  resonance?: number;
  /** Pente du filtre : 1 à 4 pôles, 6 dB/octave chacun (2 pôles = 12 dB/octave, 4 pôles = 24). */
  poles?: 1 | 2 | 3 | 4;
  /** Écart entre les coupures des quatre étages du filtre (0 = étages identiques). */
  spread?: number;
  /** Type de filtre : passe-bas (par défaut, pente `poles`), passe-haut 2 pôles, passe-bande 4 pôles. */
  mode?: FilterMode;
  /** Coupure balancée par un LFO sinusoïdal : vitesse (Hz) et profondeur (octaves de part et d'autre). */
  sweep?: { rate: number; octaves: number };
  /** Volume de sortie, de 0 à 1. */
  level?: number;
  /** Impulsion de ce rapport cyclique (0,01 à 0,5) au lieu de `wave`. */
  pulse?: number;
  /** Onde faite sur mesure : amplitude de chaque harmonique (index 0 = fondamentale), au lieu de `wave`. */
  harmonics?: number[];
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

/** Ondes du site → formes du moteur analogique virtuel. */
const VA_WAVES: Record<WaveType, OscWave> = { sine: 'sine', triangle: 'triangle', square: 'pulse', sawtooth: 'saw' };

/**
 * Une voix de synthé qui joue tant qu'on ne l'arrête pas : un ou deux oscillateurs mélangés, filtre en
 * échelle, amplificateur. Calcul dans le moteur analogique virtuel (`lib/va` : oscillateurs à bande
 * limitée qui dérivent lentement, filtre de Moog saturé, enveloppes analogiques), sortie commune avec un
 * peu de pièce (`room.ts`). Filtre grand ouvert (sans résonance) : retiré du circuit, la sinusoïde reste pure.
 */
export class Voice {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private freq: number;
  private stopped = false;
  /** Forme sur mesure en cours (harmoniques), recalculée si la note change de registre. */
  private custom: { real: ArrayLike<number>; imag: ArrayLike<number>; normalize: boolean; top: number } | null = null;

  constructor(ctx: AudioContext, options: VoiceOptions) {
    this.ctx = ctx;
    this.freq = options.freq;
    const two = options.detuneHz !== undefined;
    this.va = new VaNode(
      ctx,
      {
        osc1: two ? 0.5 : 1,
        osc2: two ? 0.5 : 0,
        detuneHz: options.detuneHz ?? 0,
        cutoff: options.cutoff ?? OPEN,
        resonance: options.resonance ?? 0,
        poles: options.poles ?? 2,
        spread: options.spread ?? 0,
        mode: options.mode ?? 'lowpass',
        lfoRate: options.sweep?.rate ?? 0,
        lfoCutoff: options.sweep?.octaves ?? 0,
        level: options.level ?? 0.12,
        amp: [ATTACK, options.decay ?? 0.2, options.decay ? 0 : 1, RELEASE],
        linearAttack: true,
      },
      options.output ?? roomOutput(ctx),
    );
    if (options.harmonics) this.setHarmonics(options.harmonics);
    else if (options.pulse !== undefined) this.setPulse(options.pulse);
    else this.setWave(options.wave);
    const start = Math.max(ctx.currentTime, options.at ?? ctx.currentTime);
    const length = options.length === undefined ? undefined : Math.max(ATTACK, options.length);
    this.va.note(this.freq, start, length);
    if (length !== undefined) {
      this.stopped = true;
      this.va.release(start - ctx.currentTime + length + RELEASE * 4 + 0.1);
    }
  }

  setWave(wave: WaveType): void {
    this.custom = null;
    this.va.set({ wave1: VA_WAVES[wave], wave2: VA_WAVES[wave], width: 0.5 });
  }

  /** Passe en impulsion de rapport cyclique `duty` (0,01 à 0,5). */
  setPulse(duty: number): void {
    this.custom = null;
    const width = Math.min(0.5, Math.max(0.01, duty));
    this.va.set({ wave1: 'pulse', wave2: 'pulse', width });
  }

  /** Onde sur mesure : `amplitudes[k]` = amplitude de l'harmonique k + 1 (synthèse additive), crête à 1. */
  setHarmonics(amplitudes: number[]): void {
    this.setCustom(new Float32Array(amplitudes.length + 1), new Float32Array([0, ...amplitudes]), true);
  }

  /** Onde donnée par ses coefficients de Fourier (cosinus `real`, sinus `imag`), phases comprises. */
  setCoefficients(real: Float32Array, imag: Float32Array): void {
    // Sans normalisation : deux ondes de même spectre gardent le même volume.
    this.setCustom(real, imag, false);
  }

  private setCustom(real: ArrayLike<number>, imag: ArrayLike<number>, normalize: boolean): void {
    this.custom = { real, imag, normalize, top: this.top() };
    this.va.table(waveTable(real, imag, this.freq, this.ctx.sampleRate, normalize));
    this.va.set({ wave1: 'table', wave2: 'table' });
  }

  /** Rang de la plus haute harmonique gardée à la note jouée (au-delà, elle se replierait). */
  private top(): number {
    return Math.floor((0.45 * this.ctx.sampleRate) / Math.max(this.freq, 1));
  }

  setFreq(freq: number): void {
    this.freq = freq;
    this.va.param('frequency', (param) => param.setTargetAtTime(freq, this.ctx.currentTime, 0.01));
    const custom = this.custom;
    if (custom && custom.top !== this.top()) this.setCustom(custom.real, custom.imag, custom.normalize);
  }

  /** Écart du second oscillateur, en hertz (voix créée avec `detuneHz`). */
  setDetune(detuneHz: number): void {
    this.va.set({ detuneHz });
  }

  setCutoff(cutoff: number): void {
    this.va.param('cutoff', (param) => param.setTargetAtTime(cutoff, this.ctx.currentTime, 0.01));
  }

  /** Résonance de 0 à 1 (1 : le filtre se met à siffler seul). */
  setResonance(resonance: number): void {
    this.va.param('resonance', (param) => param.setTargetAtTime(resonance, this.ctx.currentTime, 0.01));
  }

  /** 1 à 4 pôles : 6 dB/octave chacun. */
  setPoles(poles: 1 | 2 | 3 | 4): void {
    this.va.set({ poles });
  }

  /** Écart entre les coupures des étages du filtre (0 = étages identiques). */
  setSpread(spread: number): void {
    this.va.set({ spread });
  }

  /** Passe-bas, passe-haut ou passe-bande. */
  setMode(mode: FilterMode): void {
    this.va.set({ mode });
  }

  /** Niveau de l'oscillateur à l'entrée du filtre (0 = filtre seul, qui ne sonne que s'il oscille). */
  setInput(level: number): void {
    this.va.set({ osc1: level });
  }

  /** Arrête la voix avec une courte descente de volume (y compris une voix programmée plus tard). */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.va.end(RELEASE * 4 + 0.1);
  }
}

/** Démarre une voix, ou renvoie null si le navigateur n'a pas d'audio. */
export function startVoice(options: VoiceOptions): Voice | null {
  const ctx = audioContext();
  return ctx ? new Voice(ctx, options) : null;
}
