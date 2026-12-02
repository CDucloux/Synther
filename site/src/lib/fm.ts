// Modulation de fréquence (Synth Secrets n° 12 et 13, Puckette 5.4) : une modulante sinusoïdale fait
// varier la fréquence d'une porteuse sinusoïdale à fréquence audio. Bandes latérales à C ± n·M ;
// l'indice β (excursion de la porteuse / fréquence de la modulante) fixe leur force par les fonctions
// de Bessel Jn(β). Une bande « négative » se replie sur la fréquence positive, en phase inversée.
// Le son est fait de nœuds du navigateur : la modulante, multipliée par β·M, s'ajoute à la fréquence.

import { audioContext, type Playing } from './audio';
import { roomOutput } from './room';

export interface FmSettings {
  /** Fréquence de la porteuse, en hertz. */
  carrier: number;
  /** Rapport modulante / porteuse (M dans C:M, C = 1). */
  ratio: number;
  /** Indice de modulation β. */
  index: number;
}

/** Fonction de Bessel de première espèce Jn(x), par sa série (assez précise jusqu'à x = 12). */
export function bessel(order: number, x: number): number {
  const n = Math.abs(order);
  let sum = 0;
  let term = Math.pow(x / 2, n);
  for (let k = 1; k <= n; k += 1) term /= k;
  for (let k = 0; k < 60; k += 1) {
    sum += term;
    term *= -((x / 2) * (x / 2)) / ((k + 1) * (k + 1 + n));
    if (Math.abs(term) < 1e-14 && k > x) break;
  }
  // J−n(x) = (−1)^n Jn(x).
  return order < 0 && n % 2 ? -sum : sum;
}

export interface FmPartial {
  /** Fréquence en hertz (0 = décalage continu). */
  freq: number;
  /** Amplitude signée, porteuse seule = 1. */
  amp: number;
  /** Rang n de la bande (0 = porteuse). */
  order: number;
}

/**
 * Spectre de sin(2π C t + β sin(2π M t)) : Σ Jn(β) sin(2π (C + nM) t). Les bandes de même fréquence
 * (après repli des fréquences négatives, en phase inversée) s'additionnent. Bandes négligeables omises.
 */
export function fmPartials(settings: FmSettings, orders = 16): FmPartial[] {
  const { carrier, ratio, index } = settings;
  const modulator = carrier * ratio;
  const byFreq = new Map<number, FmPartial>();
  for (let order = -orders; order <= orders; order += 1) {
    const raw = carrier + order * modulator;
    const amp = bessel(order, index) * (raw < 0 ? -1 : 1);
    const freq = Math.abs(raw);
    const key = Math.round(freq * 100);
    const found = byFreq.get(key);
    if (found) found.amp += amp;
    else byFreq.set(key, { freq, amp, order });
  }
  return [...byFreq.values()].filter((partial) => Math.abs(partial.amp) > 0.01).sort((a, b) => a.freq - b.freq);
}

/** Largeur de bande utile (règle de Carson, citée par Reid) : 2 M (1 + β). */
export function bandwidth(settings: FmSettings): number {
  return 2 * settings.carrier * settings.ratio * (1 + settings.index);
}

const LEVEL = 0.12;

/** Porteuse et modulante sinus ; `set` change rapport, indice et note en direct. */
export class FmVoice {
  private readonly ctx: AudioContext;
  private readonly carrier: OscillatorNode;
  private readonly modulator: OscillatorNode;
  private readonly deviation: GainNode;
  private readonly out: GainNode;
  private stopped = false;

  constructor(ctx: AudioContext, settings: FmSettings, at = ctx.currentTime) {
    this.ctx = ctx;
    this.carrier = ctx.createOscillator();
    this.modulator = ctx.createOscillator();
    this.deviation = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, at);
    this.out.gain.linearRampToValueAtTime(LEVEL, at + 0.02);
    // Fréquence de la porteuse = C + excursion × modulante, excursion = β × M (en hertz).
    this.modulator.connect(this.deviation).connect(this.carrier.frequency);
    this.carrier.connect(this.out).connect(roomOutput(ctx));
    this.apply(settings, at, true);
    this.carrier.start(at);
    this.modulator.start(at);
  }

  private apply(settings: FmSettings, at: number, now: boolean): void {
    const modulator = settings.carrier * settings.ratio;
    const pairs: [AudioParam, number][] = [
      [this.carrier.frequency, settings.carrier],
      [this.modulator.frequency, modulator],
      [this.deviation.gain, settings.index * modulator],
    ];
    for (const [param, value] of pairs) {
      if (now) param.setValueAtTime(value, at);
      else param.setTargetAtTime(value, at, 0.015);
    }
  }

  set(settings: FmSettings): void {
    this.apply(settings, this.ctx.currentTime, false);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(0, now, 0.02);
    this.carrier.stop(now + 0.2);
    this.modulator.stop(now + 0.2);
  }
}

/** Démarre une porteuse modulée en fréquence, ou null sans audio. */
export function startFm(settings: FmSettings): FmVoice | null {
  const ctx = audioContext();
  return ctx ? new FmVoice(ctx, settings) : null;
}

/** Note FM de `seconds` secondes, pour les tests d'oreille. */
export function playFm(settings: FmSettings, seconds: number): Playing | null {
  const voice = startFm(settings);
  if (!voice) return null;
  const timer = window.setTimeout(() => voice.stop(), seconds * 1000);
  return {
    stop: () => {
      window.clearTimeout(timer);
      voice.stop();
    },
  };
}
