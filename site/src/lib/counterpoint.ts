// Deux voix superposées : intervalles nommés (diatoniques, d'après le nom des notes), mouvement
// entre deux accords de deux notes, classe de consonance, découpage en tranches (rythmes des
// espèces) et nature d'une dissonance (passage, broderie, retard).
// Classes d'après Open Music Theory (intervals, motionTypes) : consonances parfaites = unisson,
// quinte, octave (et leurs redoublements) ; imparfaites = tierces et sixtes ; tout le reste, quarte
// comprise, est dissonant quand les deux notes sonnent ensemble.
import type { Lang } from './i18n';
import { BASS_STRINGS, type BassString } from './music';

const LETTERS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/** Une note écrite : hauteur MIDI et rang diatonique (lettre et octave), pour nommer l'intervalle. */
export interface Pitch {
  midi: number;
  step: number;
}

/** Lit « C4 », « F#3 », « Bb4 » (La3 = A4 = 440 Hz, notation anglaise). */
export function parsePitch(name: string): Pitch {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`Note illisible : ${name}`);
  const letter = LETTERS.indexOf(match[1]);
  const octave = Number(match[3]);
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return { midi: (octave + 1) * 12 + NATURAL[letter] + accidental, step: octave * 7 + letter };
}

/** Intervalle entre deux notes : numéro (1 = unisson, 3 = tierce, 10 = dixième) et demi-tons. */
export function intervalOf(low: Pitch, high: Pitch): { number: number; semitones: number } {
  return { number: Math.abs(high.step - low.step) + 1, semitones: Math.abs(high.midi - low.midi) };
}

const NUMBER_NAMES: Record<Lang, string[]> = {
  fr: ['unisson', 'seconde', 'tierce', 'quarte', 'quinte', 'sixte', 'septième', 'octave', 'neuvième', 'dixième', 'onzième', 'douzième', 'treizième', 'quatorzième', 'double octave'],
  en: ['unison', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'octave', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'double octave'],
};

/** Nom de l'intervalle (« quinte », « dixième »), précisé « diminuée » ou « augmentée » pour le triton. */
export function intervalName(low: Pitch, high: Pitch, lang: Lang): string {
  const { number, semitones } = intervalOf(low, high);
  const base = NUMBER_NAMES[lang][Math.min(number, 15) - 1];
  const simple = ((number - 1) % 7) + 1;
  if (semitones % 12 === 6) {
    if (simple === 5) return lang === 'fr' ? `${base} diminuée` : `diminished ${base}`;
    if (simple === 4) return lang === 'fr' ? `${base} augmentée` : `augmented ${base}`;
  }
  return base;
}

export type Consonance = 'perfect' | 'imperfect' | 'dissonant';

/** Classe de l'intervalle quand les deux notes sonnent ensemble. */
export function consonance(low: Pitch, high: Pitch): Consonance {
  const { number, semitones } = intervalOf(low, high);
  const simple = ((number - 1) % 7) + 1;
  const pc = semitones % 12;
  if ((simple === 1 && pc === 0) || (simple === 5 && pc === 7)) return 'perfect';
  if ((simple === 3 && (pc === 3 || pc === 4)) || (simple === 6 && (pc === 8 || pc === 9))) return 'imperfect';
  return 'dissonant';
}

export const CONSONANCE_NAMES: Record<Consonance, Record<Lang, string>> = {
  perfect: { fr: 'consonance parfaite', en: 'perfect consonance' },
  imperfect: { fr: 'consonance imparfaite', en: 'imperfect consonance' },
  dissonant: { fr: 'dissonance', en: 'dissonance' },
};

export type Motion = 'parallel' | 'similar' | 'contrary' | 'oblique' | 'static';

/** Mouvement des deux voix d'un accord au suivant (Open Music Theory, motionTypes). */
export function motion(from: [Pitch, Pitch], to: [Pitch, Pitch]): Motion {
  const lowMove = Math.sign(to[0].midi - from[0].midi);
  const highMove = Math.sign(to[1].midi - from[1].midi);
  if (lowMove === 0 && highMove === 0) return 'static';
  if (lowMove === 0 || highMove === 0) return 'oblique';
  if (lowMove !== highMove) return 'contrary';
  return intervalOf(...from).number === intervalOf(...to).number ? 'parallel' : 'similar';
}

export const MOTION_NAMES: Record<Motion, Record<Lang, string>> = {
  parallel: { fr: 'parallèle', en: 'parallel' },
  similar: { fr: 'semblable', en: 'similar' },
  contrary: { fr: 'contraire', en: 'contrary' },
  oblique: { fr: 'oblique', en: 'oblique' },
  static: { fr: 'immobile', en: 'static' },
};

/** Case sur la basse, deux octaves sous la note écrite (comme les autres cartes de théorie). */
export function bassSpot(midi: number): { string: BassString; fret: number } {
  const target = midi - 24;
  const fitting = BASS_STRINGS.filter((item) => target - item.midi >= 0 && target - item.midi <= 12);
  const chosen = fitting.length ? fitting[fitting.length - 1] : BASS_STRINGS[0];
  return { string: chosen.id, fret: Math.max(0, target - chosen.midi) };
}

/** Une note (ou un silence, `pitch` nul) d'une voix : début et durée en noires. */
export interface VoiceEvent {
  pitch: Pitch | null;
  start: number;
  length: number;
}

/** Lit une voix écrite en jetons « C5 », « C5:2 », « r:2 » (durée en noires, ronde par défaut). */
export function voiceEvents(tokens: string[]): VoiceEvent[] {
  let start = 0;
  return tokens.map((token) => {
    const [name, length = '4'] = token.split(':');
    const event = { pitch: name === 'r' ? null : parsePitch(name), start, length: Number(length) };
    start += event.length;
    return event;
  });
}

/** Moment où rien ne change dans aucune voix : notes qui sonnent, et lesquelles viennent d'être attaquées. */
export interface Slice {
  start: number;
  length: number;
  /** Mesure : une ronde du cantus. */
  bar: number;
  upper: Pitch | null;
  lower: Pitch | null;
  upperAttack: boolean;
  lowerAttack: boolean;
  /** Indice de la note de la voix du haut qui sonne. */
  upperEvent: number;
}

function eventAt(events: VoiceEvent[], time: number): number {
  return events.findIndex((event) => time >= event.start && time < event.start + event.length);
}

/** Découpe deux voix (ou une seule) en tranches, à chaque attaque de l'une ou de l'autre. */
export function slicesOf(upper: VoiceEvent[], lower: VoiceEvent[] | null): Slice[] {
  const times = new Set<number>();
  for (const event of [...upper, ...(lower ?? [])]) times.add(event.start);
  const end = Math.max(...[...upper, ...(lower ?? [])].map((event) => event.start + event.length));
  const starts = [...times].sort((a, b) => a - b);
  return starts.map((start, index) => {
    const top = eventAt(upper, start);
    const bottom = lower ? eventAt(lower, start) : -1;
    return {
      start,
      length: (starts[index + 1] ?? end) - start,
      bar: Math.floor(start / 4),
      upper: upper[top]?.pitch ?? null,
      lower: lower?.[bottom]?.pitch ?? null,
      upperAttack: upper[top]?.start === start,
      lowerAttack: lower?.[bottom]?.start === start,
      upperEvent: top,
    };
  });
}

export type DissonanceKind = 'passing' | 'neighbor' | 'suspension' | 'other';

/** Nature d'une dissonance de la voix du haut : note de passage, broderie, retard (note tenue qui descend). */
export function dissonanceKind(upper: VoiceEvent[], slice: Slice): DissonanceKind {
  const current = upper[slice.upperEvent]?.pitch;
  const before = upper[slice.upperEvent - 1]?.pitch;
  const after = upper[slice.upperEvent + 1]?.pitch;
  if (!current || !after) return 'other';
  const out = after.step - current.step;
  if (!slice.upperAttack) return out === -1 ? 'suspension' : 'other';
  if (!before) return 'other';
  const into = current.step - before.step;
  if (Math.abs(into) !== 1 || Math.abs(out) !== 1) return 'other';
  return into === out ? 'passing' : 'neighbor';
}

export const DISSONANCE_NAMES: Record<DissonanceKind, Record<Lang, string>> = {
  passing: { fr: 'note de passage', en: 'passing tone' },
  neighbor: { fr: 'broderie', en: 'neighbor tone' },
  suspension: { fr: 'retard', en: 'suspension' },
  other: { fr: 'dissonance non préparée', en: 'unprepared dissonance' },
};
