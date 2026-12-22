// Leçon « La chaîne de signal et la pédale » : le micro passif et le câble forment un passe-bas résonant.
// Micro = bobine (inductance L) ; câble = condensateur (environ 100 pF par mètre, Paul White, SOS 2009).
// f = 1 / (2π √(L C)). L et la capacité propre du micro sont choisies par nous (ordre de grandeur courant).
// Un buffer (impédance de sortie très basse) isole le micro du câble qui suit : seul le câble avant lui compte.
// Une sortie de synthé (basse impédance) ne forme pas ce filtre : le câble ne change rien d'audible.
import { audioContext } from './audio';
import { fadeAndRelease, pedalOutput, playPedals, startPedal, type PedalRack, type PedalSource } from './pedal';

export interface CableSettings {
  source: PedalSource;
  /** Longueur totale de câble, en mètres. */
  length: number;
  /** Buffer placé à 3 m du micro (première pédale bufferisée). */
  buffer: boolean;
}

export const PICKUP_HENRY = 2.5;
const PICKUP_FARAD = 150e-12;
export const CABLE_FARAD_PER_METRE = 100e-12;
export const BUFFER_AT = 3;
/** Surtension de la résonance : une bosse de 2 dB environ, plus faible que celle d'une wah. */
export const CABLE_Q = 1.1;

/** Fréquence de résonance micro + câble, ou null si la source ne passe pas par un micro passif. */
export function cableResonance(settings: CableSettings): number | null {
  if (settings.source !== 'bass') return null;
  const metres = settings.buffer ? Math.min(settings.length, BUFFER_AT) : settings.length;
  const farad = PICKUP_FARAD + metres * CABLE_FARAD_PER_METRE;
  return 1 / (2 * Math.PI * Math.sqrt(PICKUP_HENRY * farad));
}

/** Gain (dB) du passe-bas résonant du second ordre à la fréquence `freq`. */
export function cableResponse(resonance: number | null, freq: number): number {
  if (resonance === null) return 0;
  const ratio = freq / resonance;
  const magnitude = 1 / Math.sqrt((1 - ratio * ratio) ** 2 + (ratio / CABLE_Q) ** 2);
  return 20 * Math.log10(magnitude);
}

export function buildCable(ctx: AudioContext, settings: CableSettings): PedalRack<CableSettings> {
  const input = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  const output = ctx.createGain();
  output.gain.value = 1.1;
  input.connect(filter).connect(output).connect(pedalOutput(ctx));
  const set = (changed: CableSettings): void => {
    const resonance = cableResonance(changed);
    const now = ctx.currentTime;
    filter.frequency.setTargetAtTime(resonance ?? 20000, now, 0.03);
    filter.Q.setTargetAtTime(resonance === null ? 0.5 : CABLE_Q, now, 0.03);
  };
  set(settings);
  filter.frequency.value = cableResonance(settings) ?? 20000;
  return { input, set, stop: () => fadeAndRelease(ctx, output, [input, filter, output]) };
}

export function startCable(settings: CableSettings): ReturnType<typeof startPedal<CableSettings>> | null {
  const ctx = audioContext();
  return ctx ? startPedal(ctx, buildCable, settings) : null;
}

export function playCables(list: CableSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  return ctx ? playPedals(ctx, buildCable, list, each) : null;
}
