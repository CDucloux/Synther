// Triggers et gates (Synth Secrets n° 7) : une phrase rapide jouée au clavier d'un synthé monophonique,
// liée (chaque touche enfoncée avant que la précédente soit lâchée) ou détachée. Déclenchement simple
// (comme le Minimoog : les enveloppes ne repartent que si toutes les touches ont été lâchées) ou multiple
// (comme l'ARP Odyssey : chaque appui relance les enveloppes). Le contour dessiné est calculé par la même
// enveloppe que le moteur (`va/dsp.ts`) : ce qu'on voit est ce qu'on entend.
import { Envelope } from './va/dsp';
import { VaNode } from './va';
import { roomOutput } from './room';

export type Contour = 'ad' | 'trapezoid' | 'adsr';

export interface PhraseOptions {
  contour: Contour;
  /** Déclenchement multiple (chaque appui relance les enveloppes). */
  multi: boolean;
  /** Jeu lié (touches qui se chevauchent) ou détaché. */
  legato: boolean;
  /** Un redéclenchement remet les enveloppes à zéro. */
  reset?: boolean;
}

/** Enveloppes [attaque, déclin, maintien, relâchement], temps en secondes. */
export const CONTOURS: Record<Contour, [number, number, number, number]> = {
  // AD : attaque puis déclin jusqu'à zéro, touche tenue ou non.
  ad: [0.02, 0.35, 0, 0.35],
  // Trapèze : attaque, sommet tenu tant que la touche est enfoncée, relâchement.
  trapezoid: [0.02, 0.01, 1, 0.15],
  adsr: [0.02, 0.25, 0.3, 0.15],
};

/** Phrase : La2 Do3 Ré3 Mi3 Sol3 Mi3 Ré3 Do3 (en MIDI), une note toutes les STEP secondes. */
const NOTES = [57, 60, 62, 64, 67, 64, 62, 60];
const STEP = 0.22;
/** Durée totale de la phrase, relâchement compris. */
export const PHRASE_SECONDS = NOTES.length * STEP + 0.7;

export interface KeyPress {
  midi: number;
  start: number;
  end: number;
}

/** Les touches de la phrase : en jeu lié, chaque touche est lâchée après l'appui suivant. */
export function phraseKeys(legato: boolean): KeyPress[] {
  return NOTES.map((midi, index) => {
    const start = index * STEP;
    const last = index === NOTES.length - 1;
    const end = start + (last ? 0.45 : legato ? STEP + 0.06 : STEP * 0.55);
    return { midi, start, end };
  });
}

export interface Timeline {
  keys: KeyPress[];
  /** Périodes où la porte est ouverte (au moins une touche enfoncée). */
  gates: [number, number][];
  /** Instants où les enveloppes sont déclenchées. */
  triggers: number[];
}

/** Porte et déclenchements produits par la phrase (clavier monophonique). */
export function timeline(options: PhraseOptions): Timeline {
  const keys = phraseKeys(options.legato);
  const gates: [number, number][] = [];
  const triggers: number[] = [];
  let open: [number, number] | null = null;
  for (const key of keys) {
    if (open && key.start <= open[1]) {
      // Porte déjà ouverte : seul le déclenchement multiple relance les enveloppes.
      open[1] = Math.max(open[1], key.end);
      if (options.multi) triggers.push(key.start);
    } else {
      open = [key.start, key.end];
      gates.push(open);
      triggers.push(key.start);
    }
  }
  return { keys, gates, triggers };
}

/** Niveau de l'enveloppe d'amplitude au fil de la phrase, `rate` points par seconde. */
export function contourCurve(options: PhraseOptions, rate = 500): number[] {
  const { gates, triggers } = timeline(options);
  const [attack, decay, sustain, release] = CONTOURS[options.contour];
  const envelope = new Envelope(rate);
  const levels: number[] = [];
  // Déclenchements porte déjà ouverte (les autres coïncident avec l'ouverture de la porte).
  const retriggers = triggers.filter((time) => !gates.some(([start]) => start === time));
  let gated = false;
  let next = 0;
  const total = Math.round(PHRASE_SECONDS * rate);
  for (let index = 0; index < total; index += 1) {
    const time = index / rate;
    const open = gates.some(([start, end]) => time >= start && time < end);
    if (open !== gated) {
      envelope.gate(open);
      gated = open;
    }
    while (next < retriggers.length && retriggers[next] <= time) {
      if (gated) {
        if (options.reset) envelope.level = 0;
        envelope.gate(true);
      }
      next += 1;
    }
    levels.push(envelope.next(attack, decay, sustain, release));
  }
  return levels;
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * Joue la phrase sur une voix du moteur (scie, passe-bas fermé ouvert par l'enveloppe, même contour
 * sur le filtre et le volume). Renvoie l'arrêt, ou null sans audio.
 */
export function playPhrase(ctx: AudioContext, options: PhraseOptions, at = ctx.currentTime + 0.05): { stop: () => void } {
  const contour = CONTOURS[options.contour];
  const va = new VaNode(
    ctx,
    {
      wave1: 'saw',
      osc1: 1,
      cutoff: 350,
      resonance: 0.25,
      poles: 4,
      envAmount: 3,
      amp: contour,
      filter: contour,
      resetOnTrigger: options.reset ?? false,
      level: 0.32,
    },
    roomOutput(ctx),
  );
  const { keys, gates, triggers } = timeline(options);
  // Hauteur : la dernière touche enfoncée joue (priorité à la dernière note).
  va.param('frequency', (param) => {
    param.setValueAtTime(hz(keys[0].midi), at);
    for (const key of keys) param.setValueAtTime(hz(key.midi), at + key.start);
  });
  // Porte : 0 fermée, 1 ou 0,9 ouverte ; passer de l'une à l'autre = déclenchement (`processor.ts`).
  va.param('gate', (param) => {
    param.setValueAtTime(0, at);
    let value = 1;
    for (const [start, end] of gates) {
      value = 1;
      param.setValueAtTime(value, at + start);
      for (const time of triggers) {
        if (time > start && time < end) {
          value = value === 1 ? 0.9 : 1;
          param.setValueAtTime(value, at + time);
        }
      }
      param.setValueAtTime(0, at + end);
    }
  });
  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    va.end(0.3);
  };
  const timer = typeof window === 'undefined' ? 0 : window.setTimeout(stop, (at - ctx.currentTime + PHRASE_SECONDS) * 1000);
  return {
    stop: () => {
      window.clearTimeout(timer);
      stop();
    },
  };
}
