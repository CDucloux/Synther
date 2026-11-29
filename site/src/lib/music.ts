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

/** Pas d'une ligne de basse : « E3 » = corde Mi, case 3 ; « - » = silence ; « E3. » = note étouffée. */
export interface TabStep {
  string: BassString | null;
  fret: number | null;
  ghost: boolean;
}

/** Lit une ligne de tablature écrite « E0 E0 A2 - D2. G4 » (un pas par mot). */
export function parseTab(source: string): TabStep[] {
  return source
    .trim()
    .split(/\s+/)
    .map((word) => {
      const match = /^([EADG])(\d{1,2})(\.)?$/.exec(word);
      if (!match) return { string: null, fret: null, ghost: false };
      return { string: match[1] as BassString, fret: Number(match[2]), ghost: Boolean(match[3]) };
    });
}
