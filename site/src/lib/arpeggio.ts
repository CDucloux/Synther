// Séquences et arpèges : un accord de la mineur tenu, que l'arpégiateur égrène en doubles croches.
// - Mode : montant, descendant, montant puis descendant (sans répéter les extrêmes : do mi sol mi, comme
//   l'explique Sound On Sound en 1996), ou au hasard (une note de l'accord tirée à chaque pas).
// - Étendue : l'accord sur une, deux ou trois octaves.
// - Gate : part du pas où la note tient (piqué ou lié).
// - Accents : le premier pas de chaque temps plus fort et plus brillant, quel que soit le dessin des notes
//   (les huit niveaux d'accent de Chris Franke).
// - Mouvement : le cutoff monte et redescend sur deux mesures, le conseil de Franke contre le « disque rayé ».
// Le cycle de notes et le compteur de temps sont indépendants : trois notes contre quatre doubles croches
// par temps, les accents tombent chaque fois sur une autre note. Tout agit en direct, au pas suivant.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';
import { liveSet, midiHz, StepPlayer, type Step } from './stepper';

export type ArpMode = 'up' | 'down' | 'updown' | 'random';

export interface ArpSettings {
  mode: ArpMode;
  /** Étendue, en octaves (1 à 3). */
  octaves: number;
  /** Part du pas où la note tient, 0,1 à 1. */
  gate: number;
  /** Force des accents, 0 à 1. */
  accent: number;
  /** Mouvement du cutoff, 0 à 1. */
  motion: number;
}

export const ARP_MODES: ArpMode[] = ['up', 'down', 'updown', 'random'];
/** Accord de la mineur (la, do, mi), notes MIDI. */
const CHORD = [57, 60, 64];
/** Une double croche à 120 à la noire. */
export const ARP_STEP = 0.125;
/** Pas par temps (accents) et par cycle du mouvement (deux mesures). */
export const ARP_BEAT = 4;
export const ARP_MOTION_STEPS = 32;
/** Pas dans un cycle au hasard. */
const RANDOM_LENGTH = 8;
const BASE_CUTOFF = 650;

/** Valeur au hasard de 0 à 1, toujours la même pour un même rang. */
function random(index: number): number {
  let value = Math.imul(index ^ 0x5bd1e995, 0x85ebca6b);
  value ^= value >>> 13;
  value = Math.imul(value, 0xc2b2ae35);
  value ^= value >>> 16;
  return (value >>> 0) / 0xffffffff;
}

/** Les notes d'un cycle (MIDI) ; `round` change le tirage du mode au hasard. */
export function arpNotes(settings: Pick<ArpSettings, 'mode' | 'octaves'>, round = 0): number[] {
  const pool: number[] = [];
  for (let octave = 0; octave < settings.octaves; octave += 1) for (const midi of CHORD) pool.push(midi + 12 * octave);
  switch (settings.mode) {
    case 'up':
      return pool;
    case 'down':
      return [...pool].reverse();
    case 'updown':
      return [...pool, ...pool.slice(1, -1).reverse()];
    case 'random':
      return Array.from({ length: RANDOM_LENGTH }, (_, index) => pool[Math.floor(random(round * 97 + index) * pool.length) % pool.length]);
  }
}

/** Cutoff (Hz) au pas `count` du compteur. */
export function arpCutoff(motion: number, count: number): number {
  const phase = (count % ARP_MOTION_STEPS) / ARP_MOTION_STEPS;
  const triangle = 1 - Math.abs(2 * phase - 1);
  return BASE_CUTOFF * Math.pow(2, 2.6 * motion * triangle);
}

/** Le pas `count` est-il accentué ? */
export function arpAccented(count: number): boolean {
  return count % ARP_BEAT === 0;
}

function patch() {
  return {
    wave1: 'saw' as const,
    wave2: 'saw' as const,
    osc1: 1,
    osc2: 0.5,
    interval: 12,
    detuneHz: 0.5,
    resonance: 0.35,
    keyTrack: 0.5,
    filter: [0.002, 0.16, 0, 0.08] as [number, number, number, number],
    amp: [0.002, 0.25, 0.65, 0.08] as [number, number, number, number],
    glide: 0,
  };
}

function forStep(settings: ArpSettings, accented: boolean) {
  const accent = accented ? settings.accent : 0;
  return { envAmount: 2.2 + 1.6 * accent, level: 0.26 * (1 + 0.7 * accent) };
}

/** L'accord arpégé en boucle (carte) ou `count` pas (test). */
export class Arpeggio {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly player: StepPlayer;
  private readonly line: Step[];
  private settings: ArpSettings;
  private round = 0;
  /** Pas joués depuis le départ (accents, mouvement). */
  private counter = 0;
  private sounding = 0;
  /** Notes du cycle en cours. */
  notes: number[];
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: ArpSettings, loop: boolean, count = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.notes = arpNotes(settings);
    this.va = new VaNode(ctx, { ...patch(), cutoff: arpCutoff(settings.motion, 0), ...forStep(settings, true) }, roomOutput(ctx));
    // Sans boucle (test) : `count` pas, le cycle répété autant qu'il faut.
    this.line = loop ? this.notes.map((midi) => ({ freq: midiHz(midi) })) : Array.from({ length: count }, (_, index) => ({ freq: midiHz(this.notes[index % this.notes.length]) }));
    this.player = new StepPlayer(ctx, this.va, this.line, {
      step: () => ARP_STEP,
      gate: () => this.settings.gate,
      loop,
      onStep: (step, index, at) => {
        if (loop && index === 0) this.refresh();
        if (loop) step.freq = midiHz(this.notes[index % this.notes.length]);
        const counter = this.counter;
        this.counter += 1;
        const accented = arpAccented(counter);
        const cutoff = arpCutoff(this.settings.motion, counter);
        this.va.param('cutoff', (param) => param.setTargetAtTime(cutoff, at, 0.01));
        window.setTimeout(
          () => {
            this.sounding = counter;
            liveSet(this.va, this.ctx, forStep(this.settings, accented));
          },
          Math.max(0, (at - ctx.currentTime) * 1000),
        );
      },
    });
    this.player.onEnd = () => this.onEnd?.();
  }

  /** Au début de chaque cycle : les notes suivent le mode et l'étendue choisis (tirage neuf au hasard). */
  private refresh(): void {
    this.round += 1;
    this.notes = arpNotes(this.settings, this.round);
    // Le lecteur relit la longueur du cycle à chaque pas : on change le contenu sur place.
    this.line.splice(0, this.line.length, ...this.notes.map((midi) => ({ freq: midiHz(midi) })));
  }

  /** Index de la note qui sonne dans le cycle, ou -1. */
  get step(): number {
    return this.player.playing;
  }

  /** Pas du compteur qui sonne (accents, mouvement). */
  get count(): number {
    return this.sounding;
  }

  set(settings: ArpSettings): void {
    this.settings = settings;
  }

  stop(): void {
    this.player.stop();
  }
}

export function playArpeggio(settings: ArpSettings): Arpeggio | null {
  const ctx = audioContext();
  return ctx ? new Arpeggio(ctx, settings, true) : null;
}

/** Test d'oreille : chaque réglage pendant `seconds`, l'un après l'autre. */
export function playArpeggios(list: ArpSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Arpeggio | null = null;
  const count = Math.max(1, Math.floor((seconds - 0.4) / ARP_STEP));
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Arpeggio(ctx, settings, false, count);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
