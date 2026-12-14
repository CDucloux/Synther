// Exemples joués par la carte « deux voix » (leçons de contrepoint). Notes en notation anglaise
// (C4 = Do3 = 261,6 Hz) ; « C5:2 » = durée en noires (ronde = 4, par défaut), « r:2 » = silence.
// Les exemples des espèces ont été vérifiés par programme contre les règles communes d'Open Music
// Theory et de Hutchinson (voir les leçons) ; le cantus est le même partout.
import type { Lang } from './i18n';

/** Exemple : une ou deux voix et ce qu'il montre. */
export interface VoiceExample {
  id: string;
  label: Record<Lang, string>;
  upper: string[];
  lower?: string[];
  note: Record<Lang, string>;
}

const line = (text: string): string[] => text.split(' ');

/** Cantus des leçons sur les espèces (neuf rondes, règles d'Open Music Theory). */
const CANTUS = line('C4 D4 F4 E4 G4 F4 E4 D4 C4');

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
  {
    id: 'first-species',
    label: { fr: 'Note contre note', en: 'Note against note' },
    upper: line('C5 B4 A4 C5 B4 D5 C5 B4 C5'),
    lower: CANTUS,
    note: {
      fr: 'Octave au début et à la fin, tierces et sixtes au milieu, presque tout en mouvement contraire, fin Si-Do contre Ré-Do.',
      en: 'Octave at both ends, thirds and sixths in between, mostly contrary motion, ending B-C against D-C.',
    },
  },
  {
    id: 'second-species',
    label: { fr: 'Deux contre une', en: 'Two against one' },
    upper: line('r:2 C5:2 F4:2 G4:2 A4:2 B4:2 C5:2 D5:2 E5:2 D5:2 A4:2 B4:2 C5:2 G4:2 A4:2 B4:2 C5'),
    lower: CANTUS,
    note: {
      fr: 'Premier temps toujours consonant ; au troisième, une consonance ou une note de passage qui relie deux notes à une tierce l’une de l’autre.',
      en: 'The downbeat is always consonant; on beat three, a consonance or a passing tone linking two notes a third apart.',
    },
  },
  {
    id: 'third-species',
    label: { fr: 'Quatre contre une', en: 'Four against one' },
    upper: line(
      'C5:1 B4:1 A4:1 G4:1 F4:1 G4:1 A4:1 B4:1 A4:1 B4:1 C5:1 D5:1 C5:1 B4:1 C5:1 D5:1 E5:1 D5:1 C5:1 B4:1 C5:1 B4:1 A4:1 B4:1 C5:1 B4:1 A4:1 G4:1 F4:1 G4:1 A4:1 B4:1 C5',
    ),
    lower: CANTUS,
    note: {
      fr: 'Chaque premier temps est consonant ; les dissonances sont des notes de passage, prises et quittées par degré dans le même sens. Avant-dernière mesure Fa Sol La Si, comme chez Hutchinson.',
      en: 'Every downbeat is consonant; the dissonances are passing tones, entered and left by step in the same direction. Second-to-last bar F G A B, as in Hutchinson.',
    },
  },
  {
    id: 'fourth-species',
    label: { fr: 'Retards', en: 'Suspensions' },
    upper: line('r:2 C5:4 B4:2 A4:2 A5:4 G5:4 E5:4 D5:4 C5:4 B4:2 C5'),
    lower: CANTUS,
    note: {
      fr: 'La note du troisième temps est liée au premier temps suivant. Dissonante, elle descend d’un degré (7-6, 4-3) ; consonante, elle repart librement. Mesure 3 : l’espèce est rompue une fois, faute de liaison possible.',
      en: 'The beat-three note is tied over the next downbeat. If dissonant, it falls a step (7-6, 4-3); if consonant, it moves on freely. Bar 3: the species is broken once, since no tie works there.',
    },
  },
  {
    id: 'florid',
    label: { fr: 'Fleuri', en: 'Florid' },
    upper: line('r:2 C5:4 B4:2 A4:2 D5:2 C5:1 B4:1 A4:1 G4:1 B4:1 C5:1 D5:1 E5:1 D5:2 C5:3 D5:1 C5:4 B4:2 C5'),
    lower: CANTUS,
    note: {
      fr: 'Les quatre espèces mêlées : retard au début et à la cadence, blanches, noires avec notes de passage, une broderie, une liaison consonante.',
      en: 'All four species mixed: suspensions at the start and at the cadence, half notes, quarters with passing tones, a neighbor tone, a consonant tie.',
    },
  },
];
