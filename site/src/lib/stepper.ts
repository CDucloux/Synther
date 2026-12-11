// Lecteur de pas commun aux cartes « grands sons du synthé » (basses, acid, leads, synchro) : une voix
// `VaNode`, une suite de pas programmés un peu en avance sur l'horloge audio (lecture en boucle possible).
// Un pas « lié » (`slide`) garde la porte ouverte jusqu'au pas suivant : pas de nouveau déclenchement des
// enveloppes, seule la hauteur change (et glisse si la voix a du glide), comme une liaison au clavier mono.
// `onStep` reçoit chaque pas au moment où il est programmé (un peu avant de sonner) pour régler la voix.

import type { VaNode, VaSettings } from './va';

export interface Step {
  /** Hauteur en hertz, ou `null` pour un silence. */
  freq: number | null;
  /** Durée en pas (1 par défaut). */
  length?: number;
  /** Lié au pas suivant : la porte reste ouverte, pas de nouvelle attaque. */
  slide?: boolean;
  /** Accent (acid) : plus fort, plus brillant. */
  accent?: boolean;
}

export interface StepOptions {
  /** Durée d'un pas, en secondes (lue à chaque pas : un tempo qui change agit en direct). */
  step: () => number;
  /** Part du pas où la porte reste ouverte (0 à 1). */
  gate: () => number;
  /** Avance de programmation, en secondes (0,06 par défaut : un réglage agit presque tout de suite).
   *  Plus long pour une lecture sans réglage en direct : une page occupée ne retarde plus les notes. */
  ahead?: number;
  /** Départ du premier pas sur l'horloge audio (par défaut : dans 50 ms). Plusieurs lecteurs qui
   *  jouent ensemble partagent ce départ : créer leurs voix prend du temps, ils restent alignés. */
  start?: number;
  loop: boolean;
  /** Appelé quand un pas est programmé : `at` = son départ sur l'horloge audio. */
  onStep?: (step: Step, index: number, at: number, slidIn: boolean) => void;
}

const AHEAD = 0.06;
const TICK = 15;

/** Joue `steps` sur la voix `va`. */
export class StepPlayer {
  private readonly ctx: BaseAudioContext;
  private readonly va: VaNode;
  private readonly steps: Step[];
  private readonly options: StepOptions;
  private index = 0;
  private next: number;
  private timer = 0;
  private done = false;
  private slidIn = false;
  /** Fin prévue du dernier pas (lecture sans boucle). */
  private last = 0;
  onEnd: (() => void) | null = null;

  constructor(ctx: BaseAudioContext, va: VaNode, steps: Step[], options: StepOptions) {
    this.ctx = ctx;
    this.va = va;
    this.steps = steps;
    this.options = options;
    this.next = options.start ?? ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.tick(), TICK);
    this.tick();
  }

  /** Index du pas qui sonne maintenant (pour l'affichage), ou -1. */
  get playing(): number {
    return this.current;
  }
  private current = -1;
  private marks: { at: number; index: number }[] = [];

  private tick(): void {
    if (this.done) return;
    const now = this.ctx.currentTime;
    while (this.marks.length > 1 && this.marks[1].at <= now) this.marks.shift();
    if (this.marks.length && this.marks[0].at <= now) this.current = this.marks[0].index;
    if (!this.options.loop && this.index >= this.steps.length) {
      if (now > this.last) this.finish();
      return;
    }
    while (this.next < now + (this.options.ahead ?? AHEAD)) {
      if (this.index >= this.steps.length) {
        if (!this.options.loop) break;
        this.index = 0;
      }
      this.schedule(this.steps[this.index], this.index, this.next);
      this.index += 1;
    }
  }

  private schedule(step: Step, index: number, at: number): void {
    const span = this.options.step() * (step.length ?? 1);
    this.marks.push({ at, index });
    this.options.onStep?.(step, index, at, this.slidIn);
    if (step.freq !== null) {
      const freq = step.freq;
      this.va.param('frequency', (param) => param.setValueAtTime(freq, at));
      if (!this.slidIn) this.va.param('gate', (param) => param.setValueAtTime(1, at));
      if (!step.slide) {
        // Porte refermée au moins 6 ms avant le pas suivant (plus de deux blocs du processeur) : même à
        // gate 100 %, une nouvelle note redéclenche les enveloppes ; seule une liaison (`slide`) les tient.
        const close = Math.min(at + span * this.options.gate(), at + span - 0.006);
        this.va.param('gate', (param) => param.setValueAtTime(0, close));
      }
      this.slidIn = Boolean(step.slide);
    } else {
      if (this.slidIn) this.va.param('gate', (param) => param.setValueAtTime(0, at));
      this.slidIn = false;
    }
    this.next = at + span;
    this.last = this.next + 0.4;
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.current = -1;
    window.clearInterval(this.timer);
    this.va.release(0.6);
    this.onEnd?.();
  }

  /** Arrête tout de suite (porte fermée, voix libérée). */
  stop(): void {
    if (this.done) return;
    this.done = true;
    this.current = -1;
    window.clearInterval(this.timer);
    this.va.end(0.4);
    this.onEnd?.();
  }
}

/** Fréquence d'une note MIDI. */
export function midiHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Règle la voix en direct. Coupure et résonance sont des paramètres audio du processeur (un simple
 * `set` ne les change pas après la création) : on les fait glisser en 10 ms vers la nouvelle valeur.
 */
export function liveSet(va: VaNode, ctx: BaseAudioContext, settings: Partial<VaSettings>): void {
  va.set(settings);
  const { cutoff, resonance, interval } = settings;
  if (cutoff !== undefined) va.param('cutoff', (param) => param.setTargetAtTime(cutoff, ctx.currentTime, 0.01));
  if (resonance !== undefined) va.param('resonance', (param) => param.setTargetAtTime(resonance, ctx.currentTime, 0.01));
  if (interval !== undefined) va.param('interval', (param) => param.setTargetAtTime(interval, ctx.currentTime, 0.01));
}
