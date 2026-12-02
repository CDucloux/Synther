// Synthèse additive (Synth Secrets n° 14) : une note faite de sinus aux harmoniques 1 à 6, chacun avec
// son propre contour de volume, plus un souffle (bruit filtré) qui suit la note : le modèle
// « sinus plus bruit ». Contours d'après Reid : orgue (figé), corde pincée (l'harmonique n s'éteint en
// T / n), harmoniques qui enflent (1 et 2 s'éteignent, 3 et plus montent puis tombent à la fin).
// Les volumes sont recalculés en continu : changer la durée ou le souffle agit sur la note en cours.

import { audioContext } from './audio';
import { roomOutput } from './room';

export type Contour = 'organ' | 'pluck' | 'swell';

export const HARMONICS = 6;

export interface AdditiveSettings {
  contour: Contour;
  /** Durée T de la note, en secondes. */
  length: number;
  /** Souffle, de 0 à 1. */
  noise: number;
}

/** Tirettes de l'orgue : niveaux fixes des harmoniques 1 à 6. */
const ORGAN = [1, 0.6, 0.7, 0.3, 0.25, 0.4];

/** Niveau (0 à 1) de l'harmonique `n` (1 à 6) à l'instant `t`, note de durée `length`. */
export function partialLevel(contour: Contour, n: number, t: number, length: number): number {
  if (t < 0 || t > length) return 0;
  const attack = Math.min(1, t / 0.008);
  if (contour === 'organ') {
    const release = Math.min(1, (length - t) / 0.05);
    return ORGAN[n - 1] * attack * release;
  }
  if (contour === 'pluck' || n <= 2) {
    // L'harmonique n part à 1/n et s'éteint en T / n : le son s'assombrit en mourant.
    const span = length / n;
    const left = Math.max(0, 1 - t / span);
    return (attack * left * left) / n;
  }
  // Harmoniques 3 et plus : partent faibles, enflent jusqu'aux trois quarts de la note, puis tombent.
  const peak = 0.75 * length;
  const rise = t < peak ? 0.08 + 0.92 * (t / peak) : Math.max(0, 1 - (t - peak) / (length - peak));
  return (attack * rise * 0.9) / Math.sqrt(n);
}

/** Volume global (pour le souffle) : l'enveloppe du fondamental, ou la note tenue pour l'orgue. */
function bodyLevel(contour: Contour, t: number, length: number): number {
  return contour === 'organ' ? partialLevel('organ', 1, t, length) : partialLevel('pluck', 1, t, length);
}

const LEVEL = 0.07;
/** Pas du recalcul des volumes, en millisecondes. */
const TICK = 15;

/** Une note additive : six sinus et un souffle, volumes recalculés tous les 15 ms. */
export class AdditiveNote {
  private readonly ctx: AudioContext;
  private readonly gains: GainNode[] = [];
  private readonly oscillators: OscillatorNode[] = [];
  private readonly noiseGain: GainNode;
  private readonly noise: AudioBufferSourceNode;
  private readonly out: GainNode;
  private readonly start: number;
  private settings: AdditiveSettings;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: AdditiveSettings, freq: number) {
    this.ctx = ctx;
    this.settings = settings;
    this.start = ctx.currentTime + 0.03;
    this.out = ctx.createGain();
    this.out.gain.value = LEVEL;
    this.out.connect(roomOutput(ctx));
    for (let n = 1; n <= HARMONICS; n += 1) {
      const oscillator = ctx.createOscillator();
      oscillator.frequency.value = freq * n;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      oscillator.connect(gain).connect(this.out);
      oscillator.start(this.start);
      this.oscillators.push(oscillator);
      this.gains.push(gain);
    }
    // Souffle : bruit blanc passé dans un passe-bande large, autour de l'aigu de la note.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buffer;
    this.noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.min(6000, freq * 12);
    band.Q.value = 0.8;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    this.noise.connect(band).connect(this.noiseGain).connect(this.out);
    this.noise.start(this.start);
    this.update();
    this.timer = window.setInterval(() => this.update(), TICK);
  }

  /** Secondes depuis le début de la note. */
  elapsed(): number {
    return this.ctx.currentTime - this.start;
  }

  set(settings: AdditiveSettings): void {
    this.settings = settings;
  }

  private update(): void {
    const { contour, length, noise } = this.settings;
    const ahead = this.elapsed() + TICK / 1000;
    const now = this.ctx.currentTime;
    this.gains.forEach((gain, index) => gain.gain.setTargetAtTime(partialLevel(contour, index + 1, ahead, length), now, 0.008));
    this.noiseGain.gain.setTargetAtTime(noise * 0.9 * bodyLevel(contour, ahead, length), now, 0.008);
    if (ahead > length + 0.1) this.stop();
  }

  stop(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    const now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, now, 0.02);
    for (const oscillator of this.oscillators) oscillator.stop(now + 0.2);
    this.noise.stop(now + 0.2);
    window.setTimeout(() => this.out.disconnect(), 300);
    this.onEnd?.();
  }
}

/** Joue une note additive, ou null sans audio. */
export function playAdditive(settings: AdditiveSettings, freq = 196): AdditiveNote | null {
  const ctx = audioContext();
  return ctx ? new AdditiveNote(ctx, settings, freq) : null;
}
