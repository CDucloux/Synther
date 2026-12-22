// Leçon « Compression et dynamique » : le compresseur du navigateur (DynamicsCompressorNode, spécification
// W3C Web Audio) : threshold, ratio, knee, attack (temps pour baisser le gain de 10 dB), release (pour le
// remonter de 10 dB). Gain de compensation (makeup) calculé : la moitié de la réduction au niveau 0 dB.
import { audioContext } from './audio';
import { fadeAndRelease, pedalOutput, playPedals, startPedal, type PedalRack, type PedalSource } from './pedal';

export interface CompressorSettings {
  source: PedalSource;
  on: boolean;
  /** Seuil en dB (-60 à 0). */
  threshold: number;
  /** Rapport (1 à 20). */
  ratio: number;
  /** Attaque en millisecondes. */
  attack: number;
  /** Release en millisecondes. */
  release: number;
}

export const KNEE = 6;

/** Gain de compensation (dB) : la moitié de ce que le compresseur retire à 0 dB. */
export function makeupDb(settings: CompressorSettings): number {
  return settings.on ? (-settings.threshold * (1 - 1 / settings.ratio)) / 2 : 0;
}

/** Courbe statique : niveau de sortie (dB, avant compensation) pour un niveau d'entrée (dB). */
export function compressedDb(settings: CompressorSettings, level: number): number {
  if (!settings.on) return level;
  const { threshold, ratio } = settings;
  const over = level - threshold;
  if (over <= -KNEE / 2) return level;
  if (over >= KNEE / 2) return threshold + over / ratio;
  // Dans le genou, la pente passe doucement de 1 à 1 / ratio.
  return level + ((1 / ratio - 1) * (over + KNEE / 2) ** 2) / (2 * KNEE);
}

export interface CompressorRack extends PedalRack<CompressorSettings> {
  /** Réduction de gain en cours (dB, négative ou nulle). */
  reduction(): number;
}

export function buildCompressor(ctx: AudioContext, settings: CompressorSettings): CompressorRack {
  const input = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  compressor.knee.value = KNEE;
  const makeup = ctx.createGain();
  const output = ctx.createGain();
  output.gain.value = 1.2;
  input.connect(compressor).connect(makeup).connect(output).connect(pedalOutput(ctx));
  const set = (changed: CompressorSettings): void => {
    const now = ctx.currentTime;
    compressor.threshold.setValueAtTime(changed.on ? changed.threshold : 0, now);
    compressor.ratio.setValueAtTime(changed.on ? changed.ratio : 1, now);
    compressor.attack.setValueAtTime(changed.attack / 1000, now);
    compressor.release.setValueAtTime(changed.release / 1000, now);
    makeup.gain.setTargetAtTime(Math.pow(10, makeupDb(changed) / 20), now, 0.03);
  };
  set(settings);
  return {
    input,
    set,
    reduction: () => compressor.reduction,
    stop: () => fadeAndRelease(ctx, output, [input, compressor, makeup, output]),
  };
}

export interface CompressorPlayer {
  set(settings: CompressorSettings): void;
  reduction(): number;
  stop(): void;
}

export function startCompressor(settings: CompressorSettings): CompressorPlayer | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let rack: CompressorRack | null = null;
  const player = startPedal(
    ctx,
    (context, first) => {
      rack = buildCompressor(context, first);
      return rack;
    },
    settings,
  );
  return { set: player.set, stop: player.stop, reduction: () => (rack ? (rack as CompressorRack).reduction() : 0) };
}

export function playCompressors(list: CompressorSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  return ctx ? playPedals(ctx, buildCompressor, list, each) : null;
}
