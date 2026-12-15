// Thérémine (Physics Today, 2025 ; manuel Moog Etherwave) : deux antennes, aucune touche.
// - Le vrai : la main droite règle la hauteur sans paliers (antenne droite), la main gauche le volume
//   (boucle) ; le son est presque un sinus, que le joueur fait vibrer à la main.
// - L'imitation au clavier : une onde presque pure, un glide pour relier les notes, un vibrato.
// - À la main : le pavé reprend les deux antennes (gauche à droite = hauteur, bas en haut = volume).
// Glide et vibrato agissent en direct.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export interface ThereminSettings {
  /** Glissé d'une note à l'autre (sinon : la hauteur saute, comme un clavier). */
  glide: boolean;
  /** Vibrato de la main, vers 6 Hz. */
  vibrato: boolean;
}

/** Vibrato : vitesse (Hz), profondeur (demi-ton). Glide (s). */
export const THEREMIN_VIBRATO = { rate: 6, depth: 0.35 };
export const THEREMIN_GLIDE = 0.16;
/** Phrase de la carte (Sol3, Do4, Si3, La3, Sol3, Mi4, Ré4, en notation française), une note toutes les 0,6 s. */
export const THEREMIN_PHRASE = [392, 523.25, 493.88, 440, 392, 659.25, 587.33];
export const THEREMIN_STEP = 0.6;
/** Étendue du pavé : du Do2 au Do5 (notation française), trois octaves. */
export const THEREMIN_RANGE = { low: 130.81, octaves: 3 };

const LEVEL = 0.2;

/** Une onde presque pure : sinus, un peu de triangle, pas de filtre. */
function patch(settings: ThereminSettings) {
  return {
    wave1: 'sine' as const,
    wave2: 'triangle' as const,
    osc1: 1,
    osc2: 0.25,
    cutoff: 20000,
    resonance: 0,
    glide: settings.glide ? THEREMIN_GLIDE : 0,
    lfoRate: THEREMIN_VIBRATO.rate,
    lfoPitch: settings.vibrato ? THEREMIN_VIBRATO.depth : 0,
  };
}

/** La phrase au clavier ; `set` agit en direct. */
export class ThereminPhrase {
  private readonly va: VaNode;
  private stopper = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: ThereminSettings, notes: number[], step: number) {
    this.va = new VaNode(ctx, { ...patch(settings), amp: [0.08, 0.1, 1, 0.25], level: LEVEL }, roomOutput(ctx));
    const now = ctx.currentTime + 0.05;
    // Notes liées (legato) : la suivante part avant la fin de la précédente, le glide les relie.
    notes.forEach((freq, index) => this.va.note(freq, now + index * step, index === notes.length - 1 ? step * 1.8 : step * 1.02));
    const end = notes.length * step + step;
    this.va.release(end + 0.5);
    this.stopper = window.setTimeout(() => this.finish(), (end + 0.2) * 1000);
  }

  set(settings: ThereminSettings): void {
    this.va.set(patch(settings));
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearTimeout(this.stopper);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    this.va.end(0.3);
    this.finish();
  }
}

/** Hauteur (Hz) pour une position horizontale de 0 à 1 sur le pavé, sans paliers. */
export function thereminPitch(x: number): number {
  return THEREMIN_RANGE.low * Math.pow(2, THEREMIN_RANGE.octaves * Math.max(0, Math.min(1, x)));
}

/** Le thérémine joué à la main : pas d'enveloppe, les deux « antennes » font tout. */
export class HandTheremin {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly gain: GainNode;
  private ended = false;

  constructor(ctx: AudioContext, vibrato: boolean) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(roomOutput(ctx));
    this.va = new VaNode(ctx, { ...patch({ glide: false, vibrato }), amp: [0.003, 0.1, 1, 0.05], level: LEVEL }, this.gain);
    this.va.note(THEREMIN_RANGE.low, ctx.currentTime + 0.02);
  }

  /** Position de la main : `x` (0 à 1) = hauteur, `y` (0 à 1, 1 en haut) = volume. */
  play(x: number, y: number): void {
    if (this.ended) return;
    const now = this.ctx.currentTime;
    this.va.param('frequency', (param) => param.setTargetAtTime(thereminPitch(x), now, 0.015));
    this.gain.gain.setTargetAtTime(Math.pow(Math.max(0, Math.min(1, y)), 1.5), now, 0.03);
  }

  /** Main retirée : silence. */
  lift(): void {
    this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  setVibrato(on: boolean): void {
    this.va.set({ lfoPitch: on ? THEREMIN_VIBRATO.depth : 0 });
  }

  stop(): void {
    if (this.ended) return;
    this.ended = true;
    this.lift();
    this.va.end(0.3);
  }
}

/** La phrase de la carte au clavier. */
export function playTheremin(settings: ThereminSettings): ThereminPhrase | null {
  const ctx = audioContext();
  return ctx ? new ThereminPhrase(ctx, settings, THEREMIN_PHRASE, THEREMIN_STEP) : null;
}

/** Le pavé « à la main ». */
export function startHandTheremin(vibrato: boolean): HandTheremin | null {
  const ctx = audioContext();
  return ctx ? new HandTheremin(ctx, vibrato) : null;
}

/** Test d'oreille : la phrase (raccourcie à `count` notes) avec chaque réglage, l'un après l'autre. */
export function playTheremins(list: ThereminSettings[], seconds: number, count = 4): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: ThereminPhrase | null = null;
  const step = Math.min(THEREMIN_STEP * 1.3, (seconds - 0.5) / (count + 1));
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new ThereminPhrase(ctx, settings, THEREMIN_PHRASE.slice(0, count), step);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
