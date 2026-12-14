// Notes, octaves et manche de basse : calculs partagés par le clavier, le manche et la tablature.
// Tempérament égal : 12 demi-tons égaux par octave, rapport 2^(1/12) par demi-ton ; La = 440 Hz
// (note MIDI 69). Noms : La3 en français, A4 en anglais (voir waves.ts, noteName).
import type { Lang } from './i18n';

/** Fréquence de la note MIDI `midi` (69 = La3 / A4 = 440 Hz). */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const pitchNames = {
  fr: ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
  en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
};
const flatNames = {
  fr: ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
  en: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'],
};

/** Classe de hauteur (0 = Do / C … 11 = Si / B) de la note MIDI `midi`. */
export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

/** Vrai pour les touches noires du clavier (notes altérées). */
export function isBlack(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(pitchClass(midi));
}

/** Nom de la note sans octave ; `flats` : bémols plutôt que dièses pour les touches noires. */
export function pitchName(midi: number, lang: Lang, flats = false): string {
  return (flats ? flatNames : pitchNames)[lang][pitchClass(midi)];
}

/** Numéro d'octave : convention française (Do3 = do central, MIDI 60) ou anglaise (C4). */
export function octaveNumber(midi: number, lang: Lang): number {
  return Math.floor(midi / 12) - (lang === 'fr' ? 2 : 1);
}

/** Nom complet : « La3 » en français, « A4 » en anglais. */
export function fullName(midi: number, lang: Lang, flats = false): string {
  return `${pitchName(midi, lang, flats)}${octaveNumber(midi, lang)}`;
}

/** Cordes d'une basse 4 cordes en accordage standard, de la plus grave à la plus aiguë. */
export const BASS_STRINGS = [
  { id: 'E', midi: 28 },
  { id: 'A', midi: 33 },
  { id: 'D', midi: 38 },
  { id: 'G', midi: 43 },
] as const;

export type BassString = (typeof BASS_STRINGS)[number]['id'];

/** Note MIDI jouée sur la corde `string` à la case `fret` (0 = corde à vide). */
export function bassNote(string: BassString, fret: number): number {
  const found = BASS_STRINGS.find((item) => item.id === string);
  return (found?.midi ?? 28) + fret;
}

/** Nom d'une corde : Mi La Ré Sol en français, E A D G en anglais. */
export function stringName(string: BassString, lang: Lang): string {
  return pitchName(bassNote(string, 0), lang);
}

/** Position d'une case sur un manche de longueur 1 (sillet 0, chevalet 1) : 1 − 2^(−case/12). */
export function fretPosition(fret: number): number {
  return 1 - Math.pow(2, -fret / 12);
}

/**
 * Pas d'une ligne de basse : « E3 » = corde Mi, case 3 ; « - » = silence ; « E3. » = note étouffée ;
 * « ~ » = la note précédente continue (liaison, pour une syncope).
 */
export interface TabStep {
  string: BassString | null;
  fret: number | null;
  ghost: boolean;
  tie: boolean;
  /** Petite note d'ornement juste avant, liée par un hammer-on (`h`), un pull-off (`p`) ou un glissé (`/`). */
  grace?: { fret: number; kind: 'hammer' | 'pull' | 'slide' };
  /** Note liée à la précédente au lieu d'être pincée : hammer-on, pull-off, glissé ou tapping (`t`). */
  link?: 'hammer' | 'pull' | 'slide' | 'tap';
  /** Glissé vers le grave à la fin de la note (`\\`). */
  slideOut?: boolean;
  /** Harmonique naturelle (`G<12>`) : la corde effleurée au-dessus de la frette. */
  harmonic?: boolean;
  /** Notes jouées en même temps sur d'autres cordes (double corde `A5+D7`). */
  also?: { string: BassString; fret: number; harmonic?: boolean }[];
}

/**
 * Lit une ligne de tablature écrite « E0 E0 A2 - D2. G4 » (un pas par mot) : « - » silence,
 * « ~ » note tenue, « . » note étouffée.
 * Liaisons avec la note précédente (préfixe) : « hA7 » hammer-on, « pA5 » pull-off, « /A9 » glissé.
 * Ornement (petite note juste avant) : « G9h11 » hammer-on de 9 vers 11, « G11p9 » pull-off,
 * « G12/13 » glissé. Suffixe « \\ » : glissé vers le grave en relâchant.
 */
export function parseTab(source: string): TabStep[] {
  return source
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (word === '~') return { string: null, fret: null, ghost: false, tie: true };
      const [head, ...rest] = word.split('+');
      const match = /^([hpt/])?([EADG])(?:(\d{1,2})([hp/]))?(\d{1,2}|<\d{1,2}>)(\.|\\)?$/.exec(head);
      if (!match) return { string: null, fret: null, ghost: false, tie: false };
      const kind = (mark: string) => (mark === 'h' ? 'hammer' : mark === 'p' ? 'pull' : 'slide') as 'hammer' | 'pull' | 'slide';
      const harmonic = match[5].startsWith('<');
      const step: TabStep = { string: match[2] as BassString, fret: Number(match[5].replace(/[<>]/g, '')), ghost: match[6] === '.', tie: false };
      if (match[1]) step.link = match[1] === 't' ? 'tap' : kind(match[1]);
      if (match[3]) step.grace = { fret: Number(match[3]), kind: kind(match[4]) };
      if (match[6] === '\\') step.slideOut = true;
      if (harmonic) step.harmonic = true;
      const also = rest
        .map((part) => /^([EADG])(\d{1,2}|<\d{1,2}>)$/.exec(part))
        .filter((found) => found !== null)
        .map((found) => ({ string: found[1] as BassString, fret: Number(found[2].replace(/[<>]/g, '')), harmonic: found[2].startsWith('<') }));
      if (also.length) step.also = also;
      return step;
    });
}

/** Rang de l'harmonique naturelle obtenue en effleurant la corde au-dessus de chaque frette (nœud à 1/n de la corde). */
const HARMONIC_AT: Record<number, number> = { 12: 2, 7: 3, 19: 3, 5: 4, 24: 4, 4: 5, 9: 5, 16: 5 };

/** Fréquence d'un pas de tablature : note appuyée, ou harmonique = corde à vide multipliée par son rang. */
export function tabFreq(string: BassString, fret: number, harmonic = false): number {
  if (!harmonic) return midiToFreq(bassNote(string, fret));
  return midiToFreq(bassNote(string, 0)) * (HARMONIC_AT[fret] ?? 2);
}

/** Toutes les notes d'une tablature (doubles cordes comprises), pour les préparer avant la lecture. */
export function tabNotes(steps: TabStep[]): { freq: number; fret: number; ghost: boolean }[] {
  return steps.flatMap((item) =>
    item.string === null || item.fret === null
      ? []
      : [
          { freq: tabFreq(item.string, item.fret, item.harmonic), fret: item.fret, ghost: item.ghost },
          ...(item.also ?? []).map((note) => ({ freq: tabFreq(note.string, note.fret, note.harmonic), fret: note.fret, ghost: false })),
        ],
  );
}

/** Les intervalles de 0 à 12 demi-tons (Hutchinson, section 5.2) : nom court et nom complet. */
export const INTERVALS: { semitones: number; short: Record<Lang, string>; name: Record<Lang, string> }[] = [
  { semitones: 0, short: { fr: 'Uni', en: 'P1' }, name: { fr: 'Unisson', en: 'Unison' } },
  { semitones: 1, short: { fr: '2m', en: 'm2' }, name: { fr: 'Seconde mineure', en: 'Minor second' } },
  { semitones: 2, short: { fr: '2M', en: 'M2' }, name: { fr: 'Seconde majeure', en: 'Major second' } },
  { semitones: 3, short: { fr: '3m', en: 'm3' }, name: { fr: 'Tierce mineure', en: 'Minor third' } },
  { semitones: 4, short: { fr: '3M', en: 'M3' }, name: { fr: 'Tierce majeure', en: 'Major third' } },
  { semitones: 5, short: { fr: '4J', en: 'P4' }, name: { fr: 'Quarte juste', en: 'Perfect fourth' } },
  { semitones: 6, short: { fr: 'Tri', en: 'TT' }, name: { fr: 'Triton', en: 'Tritone' } },
  { semitones: 7, short: { fr: '5J', en: 'P5' }, name: { fr: 'Quinte juste', en: 'Perfect fifth' } },
  { semitones: 8, short: { fr: '6m', en: 'm6' }, name: { fr: 'Sixte mineure', en: 'Minor sixth' } },
  { semitones: 9, short: { fr: '6M', en: 'M6' }, name: { fr: 'Sixte majeure', en: 'Major sixth' } },
  { semitones: 10, short: { fr: '7m', en: 'm7' }, name: { fr: 'Septième mineure', en: 'Minor seventh' } },
  { semitones: 11, short: { fr: '7M', en: 'M7' }, name: { fr: 'Septième majeure', en: 'Major seventh' } },
  { semitones: 12, short: { fr: '8ve', en: 'P8' }, name: { fr: 'Octave', en: 'Octave' } },
];

/**
 * Position de la note à `semitones` demi-tons au-dessus de (corde, case) sur une basse en quartes :
 * même corde jusqu'à 2 demi-tons, corde suivante jusqu'à 9, deux cordes plus haut au-delà.
 */
export function intervalShape(string: BassString, fret: number, semitones: number): { string: BassString; fret: number } {
  const order: BassString[] = ['E', 'A', 'D', 'G'];
  const index = order.indexOf(string);
  const jump = semitones <= 2 ? 0 : semitones <= 9 ? 1 : 2;
  const target = Math.min(index + jump, order.length - 1);
  const moved = target - index;
  return { string: order[target], fret: fret + semitones - moved * 5 };
}

/** Un ensemble de notes (gamme ou arpège) : demi-tons depuis la tonique, degrés affichés. */
export interface NoteSet {
  id: string;
  name: Record<Lang, string>;
  semitones: number[];
  /** Mode : demi-tons de la note caractéristique, celle qui le distingue du majeur ou du mineur. */
  color?: number;
}

/** Gammes (Hutchinson 2.2 et 3.1 ; pentatonique mineure : Everett, Music Theory Online 10(4), 2004). */
export const SCALES: NoteSet[] = [
  { id: 'major', name: { fr: 'Majeure', en: 'Major' }, semitones: [0, 2, 4, 5, 7, 9, 11, 12] },
  { id: 'minor', name: { fr: 'Mineure', en: 'Minor' }, semitones: [0, 2, 3, 5, 7, 8, 10, 12] },
  { id: 'penta', name: { fr: 'Penta mineure', en: 'Minor penta' }, semitones: [0, 3, 5, 7, 10, 12] },
];

/** Modes depuis la même tonique, du plus clair au plus sombre (Hutchinson, Everett 2004). */
export const MODES: NoteSet[] = [
  { id: 'lydian', name: { fr: 'Lydien', en: 'Lydian' }, semitones: [0, 2, 4, 6, 7, 9, 11, 12], color: 6 },
  { id: 'ionian', name: { fr: 'Ionien', en: 'Ionian' }, semitones: [0, 2, 4, 5, 7, 9, 11, 12] },
  { id: 'mixolydian', name: { fr: 'Mixolydien', en: 'Mixolydian' }, semitones: [0, 2, 4, 5, 7, 9, 10, 12], color: 10 },
  { id: 'dorian', name: { fr: 'Dorien', en: 'Dorian' }, semitones: [0, 2, 3, 5, 7, 9, 10, 12], color: 9 },
  { id: 'aeolian', name: { fr: 'Éolien', en: 'Aeolian' }, semitones: [0, 2, 3, 5, 7, 8, 10, 12] },
  { id: 'phrygian', name: { fr: 'Phrygien', en: 'Phrygian' }, semitones: [0, 1, 3, 5, 7, 8, 10, 12], color: 1 },
];

/** Arpèges des triades (Hutchinson 6.1) : fondamentale, tierce, quinte, octave. */
export const TRIADS: NoteSet[] = [
  { id: 'major', name: { fr: 'Majeur', en: 'Major' }, semitones: [0, 4, 7, 12] },
  { id: 'minor', name: { fr: 'Mineur', en: 'Minor' }, semitones: [0, 3, 7, 12] },
  { id: 'dim', name: { fr: 'Diminué', en: 'Diminished' }, semitones: [0, 3, 6] },
];

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];

/** Degré d'une note à `semitones` de la tonique, comparé à la gamme majeure : « 3 », « ♭3 », « 8 ». */
export function degreeLabel(semitones: number, index?: number): string {
  if (semitones === 12) return '8';
  if (index !== undefined && index < 7) {
    const shift = semitones - MAJOR_STEPS[index];
    return `${shift < 0 ? '♭' : shift > 0 ? '♯' : ''}${index + 1}`;
  }
  const exact = MAJOR_STEPS.indexOf(semitones);
  if (exact >= 0) return String(exact + 1);
  return `♭${MAJOR_STEPS.indexOf(semitones + 1) + 1}`;
}

/** Écart entre deux notes voisines d'une gamme : ton « T » (EN « W »), demi-ton « ½ » (« H »), « 1½ ». */
export function stepLabel(semitones: number, lang: Lang): string {
  if (semitones === 1) return lang === 'fr' ? '½' : 'H';
  if (semitones === 2) return lang === 'fr' ? 'T' : 'W';
  return '1½';
}

/**
 * Une position de main sur la basse : la note à `semitones` de la fondamentale (corde, case), sur
 * la corde la plus grave qui la place à deux cases au plus de la fondamentale.
 */
export function handPosition(string: BassString, fret: number, semitones: number): { string: BassString; fret: number } {
  const order: BassString[] = ['E', 'A', 'D', 'G'];
  const first = order.indexOf(string);
  for (let index = first; index < order.length; index += 1) {
    const target = fret + semitones - (index - first) * 5;
    if (target >= Math.max(0, fret - 2) && target <= fret + 2) return { string: order[index], fret: target };
  }
  return { string: 'G', fret: fret + semitones - (order.length - 1 - first) * 5 };
}

/** Fondamentale jouable (corde Mi ou La, case 1 à 7) pour la classe de hauteur `pc` (0 = Do). */
export function bassRoot(pc: number): { string: BassString; fret: number } {
  const onE = (pc - 4 + 12) % 12;
  if (onE >= 1 && onE <= 7) return { string: 'E', fret: onE };
  return { string: 'A', fret: (pc - 9 + 12) % 12 || 12 };
}

/** Accords d'une tonalité majeure (Hutchinson 7.2 : M m m M M m °), plus ♭VII, courant dans le rock (9.6). */
export const DIATONIC = [
  { roman: 'I', degree: 0, quality: 'major' },
  { roman: 'ii', degree: 2, quality: 'minor' },
  { roman: 'iii', degree: 4, quality: 'minor' },
  { roman: 'IV', degree: 5, quality: 'major' },
  { roman: 'V', degree: 7, quality: 'major' },
  { roman: 'vi', degree: 9, quality: 'minor' },
  { roman: 'vii°', degree: 11, quality: 'dim' },
  { roman: '♭VII', degree: 10, quality: 'major' },
] as const;

/** Demi-tons de la fondamentale à la tierce et à la quinte. */
export const QUALITY_STEPS = { major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6] } as const;

/** Nom d'accord : « Do », « Rém », « Si° » en français ; « C », « Dm », « B° » en anglais. */
export function chordName(pc: number, quality: keyof typeof QUALITY_STEPS, lang: Lang, flats = true): string {
  const root = pitchName(pc, lang, flats);
  return root + (quality === 'minor' ? 'm' : quality === 'dim' ? '°' : '');
}
