// La basse acid, à la façon d'une TB-303 (Roland, 1981) : un seul oscillateur (scie ou carré), un filtre
// passe-bas résonant, une enveloppe de filtre courte et réglable (DECAY), et un séquenceur de 16 pas avec
// accents et liaisons. Motif original de 16 pas (en do), tourné en boucle pendant qu'on joue des potards.
// - Accent : la note est plus forte et plus brillante (Roland : volume et coupure montent).
// - Liaison (slide) : la note glisse vers la suivante sans nouvelle attaque.
// - Saturation : l'entrée du filtre poussée, comme une pédale de distorsion après la machine.
// Coupure, résonance, enveloppe, chute, onde et options agissent en direct, à chaque pas.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';
import { liveSet, midiHz, StepPlayer, type Step } from './stepper';

export interface AcidSettings {
  wave: 'saw' | 'square';
  /** Potards de 0 à 1. */
  cutoff: number;
  resonance: number;
  envMod: number;
  decay: number;
  accent: boolean;
  slide: boolean;
  drive: boolean;
}

/** Motif : note MIDI (ou null = silence), accent, liaison vers la note suivante. */
const PATTERN: [number | null, boolean, boolean][] = [
  [36, true, false],
  [36, false, false],
  [48, false, true],
  [36, false, false],
  [null, false, false],
  [39, true, false],
  [36, false, false],
  [46, false, true],
  [48, true, false],
  [36, false, false],
  [36, false, false],
  [43, false, true],
  [41, true, false],
  [null, false, false],
  [39, false, true],
  [36, false, false],
];

export const ACID_STEPS = PATTERN.length;
/** Une double croche à 125 à la noire. */
export const ACID_STEP = 0.12;
/** Durée d'une liaison (glide), en secondes. */
const SLIDE_TIME = 0.06;

export interface AcidCell {
  midi: number | null;
  accent: boolean;
  slide: boolean;
}

/** Le motif tel que la carte le joue (accents et liaisons retirés si l'option est coupée). */
export function acidPattern(settings: Pick<AcidSettings, 'accent' | 'slide'>): AcidCell[] {
  return PATTERN.map(([midi, accent, slide]) => ({ midi, accent: settings.accent && accent, slide: settings.slide && slide }));
}

/** Coupure en hertz pour la position du potard. */
export function acidCutoff(position: number): number {
  return 90 * Math.pow(2, 5.2 * position);
}

function base(settings: AcidSettings) {
  return {
    wave1: settings.wave === 'saw' ? ('saw' as const) : ('pulse' as const),
    width: 0.5,
    osc1: 1,
    osc2: 0,
    cutoff: acidCutoff(settings.cutoff),
    resonance: 0.92 * settings.resonance,
    keyTrack: 0.3,
    drive: settings.drive ? 5 : 1,
    amp: [0.002, 0.6, 0.55, 0.02] as [number, number, number, number],
  };
}

/** Réglages de la voix pour un pas (accent ou non). */
function forStep(settings: AcidSettings, accent: boolean, slidIn: boolean) {
  const decay = 0.08 + 1.4 * settings.decay * settings.decay;
  return {
    envAmount: 4.5 * settings.envMod + (accent ? 1.6 : 0),
    filter: [0.002, accent ? Math.min(decay, 0.25) : decay, 0, 0.05] as [number, number, number, number],
    level: accent ? 0.46 : 0.3,
    glide: slidIn ? SLIDE_TIME : 0,
  };
}

/** Le motif en boucle ; `set` agit au pas suivant. */
export class Acid {
  private readonly va: VaNode;
  private readonly ctx: AudioContext;
  private readonly player: StepPlayer;
  private settings: AcidSettings;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: AcidSettings, loop: boolean, count = ACID_STEPS) {
    this.ctx = ctx;
    this.settings = settings;
    this.va = new VaNode(ctx, { ...base(settings), ...forStep(settings, false, false) }, roomOutput(ctx));
    const steps: Step[] = acidPattern(settings)
      .slice(0, count)
      .map((cell) => ({ freq: cell.midi === null ? null : midiHz(cell.midi), accent: cell.accent, slide: cell.slide }));
    this.player = new StepPlayer(ctx, this.va, steps, {
      step: () => ACID_STEP,
      gate: () => 0.55,
      loop,
      onStep: (step, index, at, slidIn) => {
        // Accents et liaisons suivent l'option en direct, sans refaire le motif.
        const cell = PATTERN[index];
        step.accent = this.settings.accent && cell[1];
        step.slide = this.settings.slide && cell[2];
        const accent = Boolean(step.accent);
        // Le pas est programmé un peu en avance : on règle la voix au moment où il sonne.
        window.setTimeout(() => liveSet(this.va, this.ctx, { ...base(this.settings), ...forStep(this.settings, accent, slidIn) }), Math.max(0, (at - ctx.currentTime) * 1000));
      },
    });
    this.player.onEnd = () => this.onEnd?.();
  }

  /** Pas qui sonne maintenant, ou -1. */
  get step(): number {
    return this.player.playing;
  }

  set(settings: AcidSettings): void {
    this.settings = settings;
    liveSet(this.va, this.ctx, base(settings));
  }

  stop(): void {
    this.player.stop();
  }
}

/** Le motif en boucle, pour la carte. */
export function playAcid(settings: AcidSettings): Acid | null {
  const ctx = audioContext();
  return ctx ? new Acid(ctx, settings, true) : null;
}

/** Test d'oreille : le motif une fois avec chaque réglage, l'un après l'autre. */
export function playAcids(list: AcidSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Acid | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Acid(ctx, settings, false);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
