// Leçon « Saturation, distorsion, fuzz » : trois montages simplifiés d'après Yeh, Abel et Smith (DAFx 2007).
// Overdrive (type Tube Screamer) : seul le signal passé par un passe-haut est écrêté en douceur, puis ajouté au
// signal propre ; le grave reste net. Distortion (type DS-1) : gain puis écrêtage dur, puis tonalité qui
// mélange un passe-bas à 320 Hz et un passe-haut à 1,16 kHz (creux au milieu, en V). Fuzz : gain énorme et
// écrêtage asymétrique (harmoniques paires). Le passe-haut de l'overdrive (720 Hz), les gains et les plages
// de tonalité sont choisis par nous.
import { audioContext } from './audio';
import { fadeAndRelease, pedalOutput, playPedals, startPedal, type PedalRack, type PedalSource } from './pedal';

export type DistortionKind = 'overdrive' | 'distortion' | 'fuzz';
export const DISTORTION_KINDS: DistortionKind[] = ['overdrive', 'distortion', 'fuzz'];

export interface DistortionSettings {
  source: PedalSource;
  kind: DistortionKind;
  /** Gain de 0 à 1. */
  gain: number;
  /** Tonalité de 0 (sombre) à 1 (claire). */
  tone: number;
  /** Blend : part du son propre, pleine bande, remêlée après la pédale (0 à 1 ; 0 par défaut). */
  blend?: number;
}

/** Facteur d'amplification avant l'écrêtage. */
export function distortionDrive(kind: DistortionKind, gain: number): number {
  const top = kind === 'overdrive' ? 40 : kind === 'distortion' ? 150 : 400;
  return 1 + top * gain * gain;
}

/** Courbe d'écrêtage, pour une entrée déjà amplifiée. */
export function clipCurve(kind: DistortionKind, x: number): number {
  if (kind === 'overdrive') return Math.tanh(x);
  if (kind === 'distortion') return Math.max(-1, Math.min(1, x));
  // Fuzz : le haut s'arrondit, le bas plafonne beaucoup plus tôt (transistor décalé).
  return x > 0 ? Math.tanh(x) : Math.max(-0.45, Math.tanh(x * 1.6) * 0.45);
}

/** Ce que devient un signal `x` (de -1 à 1) en sortie de l'écrêtage, chemin propre de l'overdrive compris. */
export function distortionTransfer(settings: { kind: DistortionKind; gain: number }, x: number): number {
  const clipped = clipCurve(settings.kind, x * distortionDrive(settings.kind, settings.gain));
  return settings.kind === 'overdrive' ? (clipped + x * 0.5) / 1.5 : clipped;
}

const POINTS = 2048;
/** L'entrée du WaveShaper est bornée à ±1 : le gain est donc mis dans la courbe. */
const SPAN = 1.5;

function curveFor(settings: DistortionSettings): Float32Array<ArrayBuffer> {
  const drive = distortionDrive(settings.kind, settings.gain);
  return Float32Array.from<number>({ length: POINTS }, (_, index) => clipCurve(settings.kind, ((index / (POINTS - 1)) * 2 - 1) * SPAN * drive));
}

export function buildDistortion(ctx: AudioContext, settings: DistortionSettings): PedalRack<DistortionSettings> {
  const input = ctx.createGain();
  input.gain.value = 1 / SPAN;
  const clean = ctx.createGain();
  const split = ctx.createBiquadFilter();
  split.type = 'highpass';
  const shaper = ctx.createWaveShaper();
  shaper.oversample = '4x';
  const dc = ctx.createBiquadFilter();
  dc.type = 'highpass';
  dc.frequency.value = 25;
  const sum = ctx.createGain();
  // Tonalité : passe-bas (overdrive, fuzz) ou mélange passe-bas 320 Hz et passe-haut 1,16 kHz (DS-1).
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 1160;
  const lowLevel = ctx.createGain();
  const highLevel = ctx.createGain();
  const output = ctx.createGain();
  const wet = ctx.createGain();
  const dry = ctx.createGain();
  const mix = ctx.createGain();
  input.connect(split).connect(shaper).connect(dc).connect(sum);
  input.connect(clean).connect(sum);
  sum.connect(low).connect(lowLevel).connect(output);
  sum.connect(high).connect(highLevel).connect(output);
  output.connect(wet).connect(mix);
  input.connect(dry).connect(mix);
  mix.connect(pedalOutput(ctx));
  const set = (changed: DistortionSettings): void => {
    const now = ctx.currentTime;
    shaper.curve = curveFor(changed);
    const drive = changed.kind === 'overdrive';
    split.frequency.setValueAtTime(drive ? 720 : 10, now);
    clean.gain.setValueAtTime(drive ? 0.5 * SPAN : 0, now);
    const blend = changed.kind === 'distortion';
    low.frequency.setTargetAtTime(blend ? 320 : 700 * Math.pow(9, changed.tone), now, 0.02);
    lowLevel.gain.setTargetAtTime(blend ? 1 - changed.tone : 1, now, 0.02);
    highLevel.gain.setTargetAtTime(blend ? changed.tone : 0, now, 0.02);
    // Niveaux de sortie à peu près égalisés à l'oreille entre les trois montages.
    output.gain.setTargetAtTime(changed.kind === 'overdrive' ? 0.42 : changed.kind === 'distortion' ? 0.3 : 0.32, now, 0.02);
    // Blend : le son propre ne passe ni par l'écrêtage ni par la tonalité (niveau ramené à celui de l'overdrive).
    const part = changed.blend ?? 0;
    wet.gain.setTargetAtTime(1 - part, now, 0.02);
    dry.gain.setTargetAtTime(part * SPAN * 0.42, now, 0.02);
  };
  set(settings);
  return { input, set, stop: () => fadeAndRelease(ctx, mix, [input, clean, split, shaper, dc, sum, low, high, lowLevel, highLevel, output, wet, dry, mix]) };
}

export function startDistortion(settings: DistortionSettings): ReturnType<typeof startPedal<DistortionSettings>> | null {
  const ctx = audioContext();
  return ctx ? startPedal(ctx, buildDistortion, settings) : null;
}

export function playDistortions(list: DistortionSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  return ctx ? playPedals(ctx, buildDistortion, list, each) : null;
}
