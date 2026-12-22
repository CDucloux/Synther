// Leçon « Filtres d'effet » : wah (pédale) et filtre d'enveloppe (auto-wah).
// Wah : une seule résonance du second ordre balayée par le pied, d'après le modèle de la Cry Baby de
// J. O. Smith (CCRMA, Faust) : fr = 450 · 2^(2,3 p) Hz, Q = 2^(2(1 − p) + 1), p de 0 (talon) à 1 (pointe).
// Filtre d'enveloppe (type Mu-Tron III) : un suiveur d'enveloppe (redresseur + passe-bas) déplace le cutoff
// d'un passe-bas résonant ; Gain = sensibilité, Peak = résonance, Up / Down = sens. Plages choisies par nous.
import { audioContext } from './audio';
import { fadeAndRelease, pedalOutput, playPedals, startPedal, type PedalRack, type PedalSource } from './pedal';

export type FilterFxMode = 'wah' | 'envelope';
export const FILTER_FX_MODES: FilterFxMode[] = ['wah', 'envelope'];

export interface WahSettings {
  source: PedalSource;
  mode: FilterFxMode;
  /** Position de la pédale, de 0 (talon) à 1 (pointe). */
  pedal: number;
  /** Le pied balance la pédale tout seul (une montée et une descente toutes les deux noires). */
  rock: boolean;
  /** Sensibilité du filtre d'enveloppe, de 0 à 1. */
  sensitivity: number;
  /** Résonance du filtre d'enveloppe, de 0 à 1. */
  peak: number;
  up: boolean;
}

export const wahFrequency = (pedal: number): number => 450 * Math.pow(2, 2.3 * pedal);
export const wahQ = (pedal: number): number => Math.pow(2, 2 * (1 - pedal) + 1);
export const envelopeQ = (peak: number): number => 0.8 + peak * 14;
/** Coupure au repos et course du filtre d'enveloppe (Hz). */
export const ENVELOPE_BASE = { up: 220, down: 4000 };
export const ENVELOPE_RANGE = 9000;

/** Un balancement toutes les deux noires du riff (112 BPM). */
const ROCK_HZ = 112 / 60 / 2;

export function buildWah(ctx: AudioContext, settings: WahSettings): PedalRack<WahSettings> {
  const input = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const output = ctx.createGain();
  input.connect(filter).connect(output).connect(pedalOutput(ctx));
  // Suiveur d'enveloppe : valeur absolue, lissée, mise à l'échelle, ajoutée au cutoff.
  const rectifier = ctx.createWaveShaper();
  rectifier.curve = Float32Array.from<number>({ length: 257 }, (_, index) => Math.abs(index / 128 - 1));
  const smooth = ctx.createBiquadFilter();
  smooth.type = 'lowpass';
  smooth.frequency.value = 12;
  const depth = ctx.createGain();
  input.connect(rectifier).connect(smooth).connect(depth).connect(filter.frequency);
  let current = settings;
  let phase = 0;
  const place = (pedal: number, glide: number): void => {
    const now = ctx.currentTime;
    filter.frequency.setTargetAtTime(wahFrequency(pedal), now, glide);
    filter.Q.setTargetAtTime(wahQ(pedal), now, glide);
  };
  const set = (changed: WahSettings): void => {
    current = changed;
    const now = ctx.currentTime;
    if (changed.mode === 'wah') {
      filter.type = 'bandpass';
      depth.gain.setTargetAtTime(0, now, 0.02);
      output.gain.setTargetAtTime(2.2, now, 0.03);
      if (!changed.rock) place(changed.pedal, 0.03);
    } else {
      filter.type = 'lowpass';
      filter.frequency.setTargetAtTime(changed.up ? ENVELOPE_BASE.up : ENVELOPE_BASE.down, now, 0.03);
      filter.Q.setTargetAtTime(envelopeQ(changed.peak), now, 0.03);
      const sign = changed.up ? 1 : -0.45;
      depth.gain.setTargetAtTime(sign * ENVELOPE_RANGE * changed.sensitivity * changed.sensitivity, now, 0.03);
      output.gain.setTargetAtTime(0.9 / Math.sqrt(envelopeQ(changed.peak)), now, 0.03);
    }
  };
  set(settings);
  const timer = setInterval(() => {
    if (current.mode !== 'wah' || !current.rock) return;
    phase += 0.03 * ROCK_HZ;
    place(0.5 - 0.5 * Math.cos(2 * Math.PI * phase), 0.02);
  }, 30);
  return {
    input,
    set,
    stop: () => {
      clearInterval(timer);
      fadeAndRelease(ctx, output, [input, filter, output, rectifier, smooth, depth]);
    },
  };
}

export function startWah(settings: WahSettings): ReturnType<typeof startPedal<WahSettings>> | null {
  const ctx = audioContext();
  return ctx ? startPedal(ctx, buildWah, settings) : null;
}

export function playWahs(list: WahSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  return ctx ? playPedals(ctx, buildWah, list, each) : null;
}
