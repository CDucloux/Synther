// Leads qui chantent : une mélodie originale à grands sauts, jouée par une voix mono (deux scies, la
// seconde une octave au-dessus). Ce qui la fait chanter :
// - Liaison : en jeu lié, les enveloppes ne repartent pas (déclenchement unique) et la hauteur glisse
//   (glide) ; en jeu détaché, chaque note est réattaquée et saute d'un coup.
// - Glide : durée du glissé, active seulement en jeu lié (comme le réglage « legato » du Messenger).
// - Molette : vibrato (LFO vers la hauteur, environ 5,5 Hz).
// - Saturation : l'entrée du filtre poussée, le son se tasse et grogne.
// Tout agit en direct.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';
import { liveSet, midiHz, StepPlayer, type Step } from './stepper';

export interface LeadSettings {
  legato: boolean;
  /** 0 à 1 (jusqu'à 0,25 s). */
  glide: number;
  /** Molette de modulation, 0 à 1. */
  wheel: number;
  /** 0 à 1. */
  drive: number;
}

/** Mélodie originale : [note MIDI, durée en croches]. */
const MELODY: [number, number][] = [
  [69, 2],
  [76, 1],
  [74, 1],
  [76, 2],
  [81, 2],
  [79, 1],
  [76, 1],
  [74, 1],
  [72, 1],
  [74, 4],
  [64, 1],
  [67, 1],
  [69, 6],
];

export const LEAD_EIGHTH = 0.22;
export const LEAD_NOTES = MELODY.map(([midi]) => midi);
export const LEAD_LENGTHS = MELODY.map(([, length]) => length);

export function leadGlide(position: number): number {
  return 0.25 * position;
}

function patch(settings: LeadSettings) {
  return {
    wave1: 'saw' as const,
    wave2: 'saw' as const,
    osc1: 1,
    osc2: 0.4,
    interval: 12,
    detuneHz: 0.6,
    cutoff: 900,
    resonance: 0.25,
    keyTrack: 1,
    envAmount: 2,
    filter: [0.04, 0.5, 0.35, 0.2] as [number, number, number, number],
    amp: [0.01, 0.2, 0.85, 0.18] as [number, number, number, number],
    drive: 1 + 7 * settings.drive,
    glide: settings.legato ? leadGlide(settings.glide) : 0,
    lfoRate: 5.5,
    lfoPitch: 0.6 * settings.wheel,
    level: 0.3,
  };
}

function steps(legato: boolean, count: number): Step[] {
  return MELODY.slice(0, count).map(([midi, length], index) => ({
    freq: midiHz(midi),
    length,
    slide: legato && index < count - 1,
  }));
}

/** La mélodie, en boucle (carte) ou `count` notes (test). */
export class Lead {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly player: StepPlayer;
  private settings: LeadSettings;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: LeadSettings, loop: boolean, count = MELODY.length) {
    this.ctx = ctx;
    this.settings = settings;
    this.va = new VaNode(ctx, patch(settings), roomOutput(ctx));
    const line = steps(settings.legato, count);
    this.player = new StepPlayer(ctx, this.va, line, {
      step: () => LEAD_EIGHTH,
      gate: () => 0.82,
      loop,
      onStep: (step, index) => {
        // Lié ou détaché suit l'option en direct ; la dernière note se détache (la boucle repart).
        step.slide = this.settings.legato && index < line.length - 1;
      },
    });
    this.player.onEnd = () => this.onEnd?.();
  }

  get step(): number {
    return this.player.playing;
  }

  set(settings: LeadSettings): void {
    this.settings = settings;
    liveSet(this.va, this.ctx, patch(settings));
  }

  stop(): void {
    this.player.stop();
  }
}

export function playLead(settings: LeadSettings): Lead | null {
  const ctx = audioContext();
  return ctx ? new Lead(ctx, settings, true) : null;
}

/** Test d'oreille : les six premières notes avec chaque réglage. */
export function playLeads(list: LeadSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Lead | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Lead(ctx, settings, false, 6);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
