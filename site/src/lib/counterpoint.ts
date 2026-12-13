// Deux voix superposées : intervalles nommés (diatoniques, d'après le nom des notes), mouvement
// entre deux accords de deux notes, classe de consonance, et exemples des leçons de contrepoint.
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

/** Exemple joué par la carte : une ou deux voix, notes en notation anglaise, et ce qu'il montre. */
export interface VoiceExample {
  id: string;
  label: Record<Lang, string>;
  upper: string[];
  lower?: string[];
  note: Record<Lang, string>;
}

const line = (text: string): string[] => text.split(' ');

export const VOICE_EXAMPLES: VoiceExample[] = [
  {
    id: 'parallel',
    label: { fr: 'Parallèle', en: 'Parallel' },
    upper: line('E4 F4 G4'),
    lower: line('C4 D4 E4'),
    note: { fr: 'Même direction, même intervalle : trois tierces de suite.', en: 'Same direction, same interval: three thirds in a row.' },
  },
  {
    id: 'similar',
    label: { fr: 'Semblable', en: 'Similar' },
    upper: line('E4 A4 C5'),
    lower: line('C4 D4 E4'),
    note: { fr: 'Les deux voix montent, mais l’intervalle change : tierce, quinte, sixte.', en: 'Both voices rise, but the interval changes: third, fifth, sixth.' },
  },
  {
    id: 'contrary',
    label: { fr: 'Contraire', en: 'Contrary' },
    upper: line('A4 B4 C5 D5'),
    lower: line('C4 B3 A3 G3'),
    note: { fr: 'Une voix monte, l’autre descend : elles s’écartent.', en: 'One voice rises, the other falls: they spread apart.' },
  },
  {
    id: 'oblique',
    label: { fr: 'Oblique', en: 'Oblique' },
    upper: line('G4 A4 G4 E4'),
    lower: line('C4 C4 C4 C4'),
    note: { fr: 'La basse tient sa note, seule la voix du haut bouge.', en: 'The bass holds its note, only the top voice moves.' },
  },
  {
    id: 'mixed',
    label: { fr: 'Une phrase', en: 'A phrase' },
    upper: line('C5 A4 A4 C5 B4 C5'),
    lower: line('C4 D4 F4 E4 D4 C4'),
    note: {
      fr: 'Une petite phrase : mouvements contraire, oblique, parallèle, et l’octave finale atteinte par mouvement contraire.',
      en: 'A short phrase: contrary, oblique and parallel motion, and the final octave reached by contrary motion.',
    },
  },
  {
    id: 'perfect',
    label: { fr: 'Parfaites', en: 'Perfect' },
    upper: line('C4 G4 C5 G5'),
    lower: line('C4 C4 C4 C4'),
    note: { fr: 'Unisson, quinte, octave, douzième : les consonances parfaites.', en: 'Unison, fifth, octave, twelfth: the perfect consonances.' },
  },
  {
    id: 'imperfect',
    label: { fr: 'Imparfaites', en: 'Imperfect' },
    upper: line('Eb4 E4 Ab4 A4'),
    lower: line('C4 C4 C4 C4'),
    note: { fr: 'Tierces et sixtes, mineures puis majeures : les consonances imparfaites.', en: 'Thirds and sixths, minor then major: the imperfect consonances.' },
  },
  {
    id: 'dissonant',
    label: { fr: 'Dissonances', en: 'Dissonances' },
    upper: line('D4 F4 F#4 B4'),
    lower: line('C4 C4 C4 C4'),
    note: { fr: 'Seconde, quarte, triton, septième : elles demandent à bouger.', en: 'Second, fourth, tritone, seventh: they want to move.' },
  },
  {
    id: 'parallel-fifths',
    label: { fr: 'Quintes parallèles', en: 'Parallel fifths' },
    upper: line('G4 A4 B4 C5'),
    lower: line('C4 D4 E4 F4'),
    note: {
      fr: 'Quatre quintes justes de suite, en mouvement parallèle : ce que le contrepoint interdit.',
      en: 'Four perfect fifths in a row, in parallel motion: what counterpoint forbids.',
    },
  },
  {
    id: 'cantus',
    label: { fr: 'Bonne ligne', en: 'Good line' },
    upper: line('C4 D4 F4 E4 A4 G4 F4 E4 D4 C4'),
    note: {
      fr: 'Do au début et à la fin, presque tout par degrés, un saut de quarte rattrapé en sens inverse, un seul sommet (La).',
      en: 'C at both ends, almost all steps, one leap of a fourth recovered in the other direction, a single peak (A).',
    },
  },
  {
    id: 'broken',
    label: { fr: 'Ligne fautive', en: 'Faulty line' },
    upper: line('C4 E4 G4 C5 B4 C5 F4 B4 C5'),
    note: {
      fr: 'Trois sauts de suite vers le haut, le sommet Do touché deux fois, puis le triton Fa-Si : tout ce qu’on évite.',
      en: 'Three leaps in a row upward, the peak C reached twice, then the tritone F-B: everything to avoid.',
    },
  },
];
