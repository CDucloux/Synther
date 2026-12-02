// Plan du parcours : modules, leçons, test d'oreille de chaque leçon.
// Une leçon `available` a son texte dans src/content/lessons/<lang>/<slug>.mdx.

import type { Hit, Mode } from './percussion';
import { t, type Lang, type Localized } from './i18n';
import type { WaveType } from './waves';
import type { PhraseOptions } from './trigger';

export interface EarQuestion {
  /** Onde jouée ; sans `options`, c'est aussi la bonne réponse (choix parmi les quatre ondes). */
  wave: WaveType;
  /** Fréquence jouée, en hertz. */
  freq: number;
  /** Impulsion de ce rapport cyclique (0,01 à 0,5) au lieu de `wave`. */
  pulse?: number;
  /** Second oscillateur à `freq + detuneHz` hertz. */
  detuneHz?: number;
  /** Notes jouées l'une après l'autre (fréquences en hertz), au lieu de `freq` seule. */
  sequence?: number[];
  /** Part de chaque note de `sequence` tenue (0,9 = lié, 0,3 = piqué). */
  gate?: number;
  /** Clics de métronome répartis sur l'extrait (un par temps). */
  beats?: number;
  /** Coupure du filtre passe-bas, en hertz. */
  cutoff?: number;
  /** Résonance du filtre, de 0 à 1. */
  resonance?: number;
  /** Pente du filtre (nombre de pôles, 6 dB/octave chacun) ; 4 par défaut quand `cutoff` est donné. */
  poles?: 1 | 2 | 3 | 4;
  /** Type de filtre (passe-bas par défaut). */
  mode?: 'lowpass' | 'highpass' | 'bandpass';
  /** Coupure balayée par un LFO : vitesse (Hz) et profondeur (octaves de part et d'autre). */
  sweep?: { rate: number; octaves: number };
  /**
   * Avant / après : la même note deux fois de suite, filtrée par `[premier, second]` nombre de pôles
   * (0 = sans filtre), à la coupure `cutoff`.
   */
  slopes?: [0 | 1 | 2 | 3 | 4, 0 | 1 | 2 | 3 | 4];
  /** Note façonnée par cette enveloppe ADSR, touche lâchée aux deux tiers de l'extrait. */
  envelope?: { attack: number; decay: number; sustain: number; release: number; target: 'amp' | 'cutoff' };
  /** Phrase rapide au clavier mono (`trigger.ts`) : contour, déclenchement simple ou multiple, jeu lié ou non. */
  phrase?: PhraseOptions;
  /** Volume balancé par un LFO à cette vitesse (Hz) : un trémolo. */
  tremolo?: number;
  /** Impulsion dont un LFO triangle module la largeur (PWM, `pwm.ts`) : vitesse (Hz), profondeur (0 à 0,45). */
  pwm?: { rate: number; depth: number };
  /** Le signal seul pendant la première moitié, puis mêlé à sa copie retardée de `delayMs` (`phase.ts`). */
  mix?: { source: 'sine' | 'sawtooth' | 'noise'; delayMs: number };
  /** Coup de percussion (modes et bruit filtré, `percussion.ts`) au lieu d'une note. */
  hit?: Hit;
  /** Durée de l'extrait, en secondes (1,5 par défaut). */
  seconds?: number;
  /** Question posée ; par défaut « Quelle onde entends-tu ? ». */
  prompt?: Localized;
  /** Réponses proposées ; par défaut les quatre ondes. */
  options?: Localized[];
  /** Index de la bonne réponse dans `options`. */
  answer?: number;
  /** Explication montrée après la réponse. */
  explain: Localized;
}

export interface Lesson {
  slug: string;
  title: Localized;
  subtitle?: Localized;
  minutes?: number;
  available: boolean;
  /** Leçon d'extension facultative (jazz), signalée sur la carte du parcours. */
  extension?: boolean;
  /** Cette leçon ouvre une partie du module : titre affiché sur la carte du parcours. */
  part?: Localized;
  /**
   * Prérequis conseillés (slugs, tous modules). Par défaut : la leçon précédente de la même partie.
   * Indicatifs seulement : toute leçon rédigée s'ouvre à tout moment.
   */
  requires?: string[];
  test?: EarQuestion[];
}

export interface CourseModule {
  id: 'synth' | 'theory' | 'bass';
  title: Localized;
  short: Localized;
  icon: 'wave' | 'note' | 'bass';
  lessons: Lesson[];
}

/** Leçon à venir : titre, et au besoin extension, début de partie, prérequis. */
/** Modes de la peau frappée à mi-chemin du bord (rapports de Russell, durées indicatives). */
const SKIN: Mode[] = [
  { ratio: 1, level: 0.5, decay: 0.07 },
  { ratio: 1.593, level: 0.9, decay: 0.55 },
  { ratio: 2.135, level: 0.7, decay: 0.6 },
  { ratio: 2.295, level: 0.25, decay: 0.12 },
  { ratio: 2.917, level: 0.35, decay: 0.4 },
  { ratio: 3.598, level: 0.12, decay: 0.08 },
];
/** Corde frappée : harmoniques 1 à 6, en 1/n, les aiguës s'éteignent plus vite. */
const STRING: Mode[] = [1, 2, 3, 4, 5, 6].map((rank) => ({ ratio: rank, level: 1 / rank, decay: 0.9 / Math.sqrt(rank) }));

const soon = (
  slug: string,
  fr: string,
  en: string,
  options: { extension?: boolean; part?: Localized; requires?: string[] } = {},
): Lesson => ({ slug, title: { fr, en }, available: false, ...options });

/** Titre d'une partie de module. */
const part = (fr: string, en: string): Localized => ({ fr, en });

/** Fréquence d'une note MIDI (pour les tests d'oreille). */
const hz = (midi: number): number => Math.round(440 * Math.pow(2, (midi - 69) / 12) * 100) / 100;

export const course: CourseModule[] = [
  {
    id: 'theory',
    title: { fr: 'Théorie musicale', en: 'Music theory' },
    short: { fr: 'Théorie', en: 'Theory' },
    icon: 'note',
    lessons: [
      {
        slug: 'notes',
        part: part('Les bases', 'The basics'),
        title: { fr: 'Notes et octaves', en: 'Notes and octaves' },
        subtitle: { fr: 'Douze notes, demi-tons, noms', en: 'Twelve notes, half steps, names' },
        minutes: 8,
        available: true,
        test: [
          {
            wave: 'triangle',
            freq: hz(57),
            sequence: [hz(57), hz(69)],
            seconds: 2,
            prompt: { fr: 'Quel écart entre ces deux notes ?', en: 'What is the gap between these two notes?' },
            options: [
              { fr: 'Une octave', en: 'An octave' },
              { fr: 'Un demi-ton', en: 'A half step' },
              { fr: 'Un ton', en: 'A whole step' },
            ],
            answer: 0,
            explain: {
              fr: '220 puis 440 Hz : la fréquence double, c’est une octave. Les deux notes s’appellent La.',
              en: '220 then 440 Hz: the frequency doubles, that is an octave. Both notes are called A.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(69),
            sequence: [hz(69), hz(70)],
            seconds: 2,
            prompt: { fr: 'Quel écart entre ces deux notes ?', en: 'What is the gap between these two notes?' },
            options: [
              { fr: 'Une octave', en: 'An octave' },
              { fr: 'Un demi-ton', en: 'A half step' },
              { fr: 'Un ton', en: 'A whole step' },
            ],
            answer: 1,
            explain: {
              fr: 'La puis La♯ : deux notes voisines, le plus petit écart du clavier.',
              en: 'A then A♯: two neighbouring notes, the smallest gap on the keyboard.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(62)],
            seconds: 2,
            prompt: { fr: 'Quel écart entre ces deux notes ?', en: 'What is the gap between these two notes?' },
            options: [
              { fr: 'Une octave', en: 'An octave' },
              { fr: 'Un demi-ton', en: 'A half step' },
              { fr: 'Un ton', en: 'A whole step' },
            ],
            answer: 2,
            explain: {
              fr: 'Do puis Ré : deux demi-tons (une touche noire entre les deux), soit un ton.',
              en: 'C then D: two half steps (a black key in between), so a whole step.',
            },
          },
        ],
      },
      {
        slug: 'intervals',
        title: { fr: 'Intervalles', en: 'Intervals' },
        subtitle: { fr: 'Nommer, entendre, placer', en: 'Name, hear, place' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(67)],
            seconds: 2,
            prompt: { fr: 'Quel intervalle ?', en: 'Which interval?' },
            options: [
              { fr: 'Tierce majeure', en: 'Major third' },
              { fr: 'Quarte juste', en: 'Perfect fourth' },
              { fr: 'Quinte juste', en: 'Perfect fifth' },
            ],
            answer: 2,
            explain: {
              fr: 'Do puis Sol : sept demi-tons, une quinte juste. Le son le plus « ouvert » après l’octave.',
              en: 'C then G: seven half steps, a perfect fifth. The most “open” sound after the octave.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(64)],
            seconds: 2,
            prompt: { fr: 'Quel intervalle ?', en: 'Which interval?' },
            options: [
              { fr: 'Tierce majeure', en: 'Major third' },
              { fr: 'Quarte juste', en: 'Perfect fourth' },
              { fr: 'Quinte juste', en: 'Perfect fifth' },
            ],
            answer: 0,
            explain: {
              fr: 'Do puis Mi : quatre demi-tons, une tierce majeure. Elle colore l’accord majeur.',
              en: 'C then E: four half steps, a major third. It colours the major chord.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(65)],
            seconds: 2,
            prompt: { fr: 'Quel intervalle ?', en: 'Which interval?' },
            options: [
              { fr: 'Tierce majeure', en: 'Major third' },
              { fr: 'Quarte juste', en: 'Perfect fourth' },
              { fr: 'Quinte juste', en: 'Perfect fifth' },
            ],
            answer: 1,
            explain: {
              fr: 'Do puis Fa : cinq demi-tons, une quarte juste. Sur la basse : même case, corde suivante.',
              en: 'C then F: five half steps, a perfect fourth. On the bass: same fret, next string.',
            },
          },
        ],
      },
      {
        slug: 'scales',
        title: { fr: 'Gammes', en: 'Scales' },
        subtitle: { fr: 'Majeure, mineure, pentatonique', en: 'Major, minor, pentatonic' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(62), hz(64), hz(65), hz(67), hz(69), hz(71), hz(72)],
            seconds: 3.2,
            prompt: { fr: 'Quelle gamme ?', en: 'Which scale?' },
            options: [
              { fr: 'Majeure', en: 'Major' },
              { fr: 'Mineure naturelle', en: 'Natural minor' },
              { fr: 'Pentatonique mineure', en: 'Minor pentatonic' },
            ],
            answer: 0,
            explain: {
              fr: 'Sept notes, et la dernière monte d’un demi-ton vers la tonique : la sensible de la gamme majeure.',
              en: 'Seven notes, and the last one rises a half step to the tonic: the leading tone of the major scale.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(62), hz(63), hz(65), hz(67), hz(68), hz(70), hz(72)],
            seconds: 3.2,
            prompt: { fr: 'Quelle gamme ?', en: 'Which scale?' },
            options: [
              { fr: 'Majeure', en: 'Major' },
              { fr: 'Mineure naturelle', en: 'Natural minor' },
              { fr: 'Pentatonique mineure', en: 'Minor pentatonic' },
            ],
            answer: 1,
            explain: {
              fr: 'Sept notes, tierce mineure (Mi♭) et un ton entier pour finir : la sous-tonique de la mineure naturelle.',
              en: 'Seven notes, minor third (E♭) and a whole step at the end: the subtonic of natural minor.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(60),
            sequence: [hz(60), hz(63), hz(65), hz(67), hz(70), hz(72)],
            seconds: 2.6,
            prompt: { fr: 'Quelle gamme ?', en: 'Which scale?' },
            options: [
              { fr: 'Majeure', en: 'Major' },
              { fr: 'Mineure naturelle', en: 'Natural minor' },
              { fr: 'Pentatonique mineure', en: 'Minor pentatonic' },
            ],
            answer: 2,
            explain: {
              fr: 'Cinq notes seulement, avec des sauts d’un ton et demi : la pentatonique mineure.',
              en: 'Only five notes, with leaps of a step and a half: the minor pentatonic.',
            },
          },
        ],
      },
      {
        slug: 'chords',
        title: { fr: 'Accords', en: 'Chords' },
        subtitle: { fr: 'Accords de la gamme, chiffres romains', en: 'Diatonic chords, Roman numerals' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'triangle',
            freq: hz(50),
            sequence: [hz(50), hz(53), hz(57)],
            seconds: 2.4,
            prompt: { fr: 'Cet accord est…', en: 'This chord is…' },
            options: [
              { fr: 'Majeur', en: 'Major' },
              { fr: 'Mineur', en: 'Minor' },
              { fr: 'Diminué', en: 'Diminished' },
            ],
            answer: 1,
            explain: {
              fr: 'Ré, Fa, La : tierce mineure en bas, quinte juste. C’est ii en Do majeur.',
              en: 'D, F, A: minor third at the bottom, perfect fifth. It is ii in C major.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(48),
            sequence: [hz(48), hz(52), hz(55), hz(55), hz(59), hz(62)],
            seconds: 2.8,
            prompt: { fr: 'Do majeur, puis… ?', en: 'C major, then…?' },
            options: [
              { fr: 'IV', en: 'IV' },
              { fr: 'V', en: 'V' },
              { fr: '♭VII', en: '♭VII' },
            ],
            answer: 1,
            explain: {
              fr: 'Sol, Si, Ré : l’accord bâti sur le 5e degré, V.',
              en: 'G, B, D: the chord built on the 5th degree, V.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(48),
            sequence: [hz(48), hz(52), hz(55), hz(46), hz(50), hz(53)],
            seconds: 2.8,
            prompt: { fr: 'Do majeur, puis… ?', en: 'C major, then…?' },
            options: [
              { fr: 'IV', en: 'IV' },
              { fr: 'V', en: 'V' },
              { fr: '♭VII', en: '♭VII' },
            ],
            answer: 2,
            explain: {
              fr: 'Si♭, Ré, Fa : un ton sous la tonique, hors de la gamme. C’est ♭VII, l’accord emprunté du rock.',
              en: 'B♭, D, F: a whole step below the tonic, outside the scale. It is ♭VII, rock’s borrowed chord.',
            },
          },
        ],
      },
      {
        slug: 'keys',
        title: { fr: 'Tonalité et degrés', en: 'Keys and scale degrees' },
        subtitle: { fr: 'Armures, fonctions, relative', en: 'Signatures, functions, relative' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'triangle',
            freq: hz(48),
            sequence: [hz(48), hz(52), hz(55), hz(53), hz(57), hz(60), hz(55), hz(59), hz(62), hz(48), hz(52), hz(55)],
            seconds: 4.8,
            prompt: { fr: 'La grille finit sur…', en: 'The progression ends on…' },
            options: [
              { fr: 'Le repos (I)', en: 'Rest (I)' },
              { fr: 'La tension (V)', en: 'Tension (V)' },
            ],
            answer: 0,
            explain: {
              fr: 'Do, Fa, Sol, puis Do : la dominante se résout sur la tonique, on est au repos.',
              en: 'C, F, G, then C: the dominant resolves to the tonic, we are at rest.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(48),
            sequence: [hz(48), hz(52), hz(55), hz(53), hz(57), hz(60), hz(55), hz(59), hz(62)],
            seconds: 3.6,
            prompt: { fr: 'La grille finit sur…', en: 'The progression ends on…' },
            options: [
              { fr: 'Le repos (I)', en: 'Rest (I)' },
              { fr: 'La tension (V)', en: 'Tension (V)' },
            ],
            answer: 1,
            explain: {
              fr: 'Do, Fa, puis Sol : on s’arrête sur la dominante, qui appelle le retour à Do.',
              en: 'C, F, then G: it stops on the dominant, which calls for a return to C.',
            },
          },
          {
            wave: 'triangle',
            freq: hz(48),
            sequence: [hz(48), hz(52), hz(55), hz(53), hz(57), hz(60), hz(48), hz(52), hz(55)],
            seconds: 3.6,
            prompt: { fr: 'L’accord du milieu est…', en: 'The middle chord is…' },
            options: [
              { fr: 'IV', en: 'IV' },
              { fr: 'V', en: 'V' },
              { fr: 'vi', en: 'vi' },
            ],
            answer: 0,
            explain: {
              fr: 'Fa, La, Do : le 4e degré, IV, puis retour direct à I, comme souvent dans le rock.',
              en: 'F, A, C: the 4th degree, IV, then straight back to I, as often in rock.',
            },
          },
        ],
      },
      soon('rock-modes', 'Modes dans le rock', 'Modes in rock', { requires: ['scales'] }),
      soon('rhythm', 'Rythme et mesure', 'Rhythm and meter'),
      soon('syncopation', 'Syncope et groove', 'Syncopation and groove', { requires: ['rhythm'] }),
      soon('two-voices', 'Deux voix, quatre mouvements', 'Two voices, four motions', {
        part: part('Ligne et contrepoint', 'Line and counterpoint'),
        requires: ['intervals'],
      }),
      soon('consonance', 'Consonance et dissonance', 'Consonance and dissonance', { requires: ['two-voices', 'sound'] }),
      soon('cantus-firmus', 'Écrire une ligne', 'Writing a line', { requires: ['two-voices'] }),
      soon('first-species', 'Note contre note', 'Note against note', { requires: ['cantus-firmus', 'consonance'] }),
      soon('second-species', 'Deux contre une', 'Two against one', { requires: ['first-species'] }),
      soon('third-species', 'Quatre contre une', 'Four against one', { requires: ['second-species'] }),
      soon('fourth-species', 'Retards et syncopes', 'Suspensions and syncopes', { requires: ['third-species'] }),
      soon('florid-counterpoint', 'Contrepoint fleuri et notes étrangères', 'Florid counterpoint and non-chord tones', {
        requires: ['fourth-species'],
      }),
      soon('figured-bass', 'La basse chiffrée et les renversements', 'Figured bass and inversions', {
        part: part('Harmonie et basse', 'Harmony and the bass'),
        requires: ['chords', 'first-species'],
      }),
      soon('functions', 'Fonctions et syntaxe de la phrase', 'Functions and phrase syntax', { requires: ['keys'] }),
      soon('cadences', 'Les cadences', 'Cadences', { requires: ['functions'] }),
      soon('sevenths', 'Septièmes et notes à tendance', 'Sevenths and tendency tones', { requires: ['functions'] }),
      soon('secondary-dominants', 'Dominantes secondaires', 'Secondary dominants', { requires: ['sevenths'] }),
      soon('modal-mixture', 'Le mélange modal', 'Modal mixture', { requires: ['functions', 'rock-modes'] }),
      soon('modulating', 'Moduler', 'Modulating', { requires: ['secondary-dominants'] }),
      soon('bass-lines', 'Lignes de basse remarquables', 'Notable bass lines', { requires: ['figured-bass'] }),
      soon('progressions', 'Les progressions types', 'Stock progressions', {
        part: part('Harmonie rock et pop', 'Rock and pop harmony'),
        requires: ['functions'],
      }),
      soon('blues', 'Le blues', 'The blues', { requires: ['progressions'] }),
      soon('rock-tonal-systems', 'Les systèmes tonaux du rock', 'Rock’s tonal systems', { requires: ['rock-modes', 'modal-mixture'] }),
      soon('motif-phrase', 'Motif et phrase', 'Motif and phrase', { part: part('Phrase et forme', 'Phrase and form'), requires: ['cadences'] }),
      soon('period', 'Période et phrase-phrase', 'Period and sentence', { requires: ['motif-phrase'] }),
      soon('form', 'La forme couplet-refrain', 'Verse-chorus form', { requires: ['period'] }),
      soon('bass-counterpoint', 'Une basse en contrepoint de la mélodie', 'A bass line in counterpoint with the melody', {
        part: part('Appliquer', 'Putting it to work'),
        requires: ['florid-counterpoint', 'bass-lines'],
      }),
      soon('synth-voicings', 'Accords et enchaînements au synthé', 'Voicings and voice leading on synth', { requires: ['sevenths'] }),
      soon('lead-lines', 'Lignes de lead, d’arpège et de séquence', 'Lead, arpeggio and sequence lines', { requires: ['cantus-firmus'] }),
      soon('textures', 'Textures d’accompagnement', 'Accompaniment textures', { requires: ['synth-voicings'] }),
      soon('ii-v-i', 'Le II-V-I', 'The II-V-I', { extension: true, requires: ['sevenths'] }),
      soon('jazz-blues', 'Le blues jazz', 'The jazz blues', { extension: true, requires: ['blues', 'ii-v-i'] }),
    ],
  },
  {
    id: 'synth',
    title: { fr: 'Synthèse sonore', en: 'Sound synthesis' },
    short: { fr: 'Synthèse', en: 'Synthesis' },
    icon: 'wave',
    lessons: [
      {
        slug: 'sound',
        title: { fr: 'Le son', en: 'Sound' },
        part: part('Le son', 'Sound'),
        subtitle: { fr: 'Corde vibrante, harmoniques, Fourier', en: 'Vibrating string, harmonics, Fourier' },
        minutes: 15,
        available: true,
        test: [
          {
            wave: 'sawtooth',
            freq: 110,
            cutoff: 450,
            prompt: { fr: 'Cette dent de scie a-t-elle toutes ses harmoniques ?', en: 'Does this sawtooth have all its harmonics?' },
            options: [
              { fr: 'Oui, toutes', en: 'Yes, all of them' },
              { fr: 'Non, les aiguës ont été retirées', en: 'No, the high ones were removed' },
            ],
            answer: 1,
            explain: {
              fr: 'Un filtre a retiré les harmoniques aiguës : le son est sourd, arrondi. C’est la synthèse soustractive.',
              en: 'A filter removed the high harmonics: the sound is dull and rounded. That is subtractive synthesis.',
            },
          },
          {
            wave: 'sine',
            freq: 220,
            explain: {
              fr: 'C’était un sinus : une seule composante, la fondamentale. C’est le son le plus doux possible.',
              en: 'It was a sine: a single component, the fundamental. It is the softest possible sound.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 110,
            explain: {
              fr: 'C’était une dent de scie : toutes les harmoniques sont là, d’où ce son riche et brillant.',
              en: 'It was a sawtooth: every harmonic is there, hence the rich, bright sound.',
            },
          },
        ],
      },
      {
        slug: 'modes-noise',
        title: { fr: 'Sons sans hauteur : modes et bruit', en: 'Unpitched sounds: modes and noise' },
        subtitle: { fr: 'Peau de tambour, bruit filtré, métal', en: 'Drum skin, filtered noise, metal' },
        minutes: 12,
        available: true,
        requires: ['sound'],
        test: [
          {
            wave: 'sine',
            freq: 110,
            hit: { freq: 110, modes: SKIN, level: 0.6 },
            seconds: 1.5,
            prompt: { fr: 'Ce coup vient-il d’une corde ou d’une peau ?', en: 'Does this hit come from a string or a skin?' },
            options: [
              { fr: 'Une corde (harmoniques)', en: 'A string (harmonics)' },
              { fr: 'Une peau (modes non harmoniques)', en: 'A skin (non-harmonic modes)' },
            ],
            answer: 1,
            explain: {
              fr: 'Modes à 1 ; 1,593 ; 2,135… : pas des multiples entiers, d’où ce son de tambour sans note bien nette.',
              en: 'Modes at 1, 1.593, 2.135…: not whole multiples, hence this drum sound with no clear note.',
            },
          },
          {
            wave: 'sine',
            freq: 110,
            hit: { freq: 110, modes: STRING, level: 0.6 },
            seconds: 1.8,
            prompt: { fr: 'Et celui-ci ?', en: 'And this one?' },
            options: [
              { fr: 'Une corde (harmoniques)', en: 'A string (harmonics)' },
              { fr: 'Une peau (modes non harmoniques)', en: 'A skin (non-harmonic modes)' },
            ],
            answer: 0,
            explain: {
              fr: 'Harmoniques à 1, 2, 3… fois la fondamentale : l’oreille entend une note nette.',
              en: 'Harmonics at 1, 2, 3… times the fundamental: the ear hears a clear note.',
            },
          },
          {
            wave: 'sine',
            freq: 110,
            hit: { noise: { filter: 'highpass', cutoff: 7000, level: 1, decay: 0.05 }, level: 0.3 },
            seconds: 1,
            prompt: { fr: 'Ce bruit a été filtré : que reste-t-il ?', en: 'This noise was filtered: what is left?' },
            options: [
              { fr: 'Le grave', en: 'The low end' },
              { fr: 'L’aigu', en: 'The top' },
            ],
            answer: 1,
            explain: {
              fr: 'Passe-haut à 7 kHz et coup très bref : un chuintement de cymbale fermée, le grave a disparu.',
              en: 'High-pass at 7 kHz and a very short hit: a closed-cymbal sizzle, the low end is gone.',
            },
          },
        ],
      },
      {
        slug: 'sources-modifiers',
        title: { fr: 'Sources, modificateurs, contrôleurs', en: 'Sources, modifiers, controllers' },
        subtitle: { fr: 'Tension de commande, enveloppe, LFO', en: 'Control voltage, envelope, LFO' },
        minutes: 12,
        available: true,
        requires: ['sound'],
        test: [
          {
            wave: 'sawtooth',
            freq: 110,
            envelope: { attack: 0.09, decay: 0.3, sustain: 0.6, release: 0.15, target: 'amp' },
            seconds: 1.8,
            prompt: { fr: 'Quel contour de volume ?', en: 'Which loudness contour?' },
            options: [
              { fr: 'Orgue : rectangle', en: 'Organ: a rectangle' },
              { fr: 'Trombone : pic puis palier', en: 'Trombone: peak then plateau' },
              { fr: 'Tonnerre : lente montée, longue extinction', en: 'Thunder: slow rise, long fade' },
            ],
            answer: 1,
            explain: {
              fr: 'Le son culmine après une courte montée, redescend à un niveau tenu, puis s’éteint vite : le contour du trombone.',
              en: 'The sound peaks after a short rise, drops back to a held level, then fades fast: the trombone contour.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 110,
            envelope: { attack: 0.005, decay: 0.05, sustain: 1, release: 0.03, target: 'amp' },
            seconds: 1.5,
            prompt: { fr: 'Et celui-ci ?', en: 'And this one?' },
            options: [
              { fr: 'Orgue : rectangle', en: 'Organ: a rectangle' },
              { fr: 'Trombone : pic puis palier', en: 'Trombone: peak then plateau' },
              { fr: 'Tonnerre : lente montée, longue extinction', en: 'Thunder: slow rise, long fade' },
            ],
            answer: 0,
            explain: {
              fr: 'Plein volume d’un coup, tenu, puis coupé net : l’enveloppe d’orgue.',
              en: 'Full level at once, held, then cut cleanly: the organ envelope.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 110,
            tremolo: 5,
            seconds: 2,
            prompt: { fr: 'Quel contrôleur agit sur le volume ?', en: 'Which controller acts on the volume?' },
            options: [
              { fr: 'Aucun : son statique', en: 'None: a static sound' },
              { fr: 'Un LFO : trémolo', en: 'An LFO: tremolo' },
              { fr: 'Une enveloppe', en: 'An envelope' },
            ],
            answer: 1,
            explain: {
              fr: 'Le volume bat régulièrement, cinq fois par seconde : un LFO branché sur le VCA.',
              en: 'The volume pulses steadily, five times a second: an LFO patched to the VCA.',
            },
          },
        ],
      },
      {
        slug: 'oscillator',
        part: part('Les modules', 'The modules'),
        title: { fr: 'L’oscillateur', en: 'The oscillator' },
        subtitle: { fr: 'Hauteur, impulsion, PWM, battements', en: 'Pitch, pulse, PWM, beats' },
        minutes: 13,
        available: true,
        test: [
          {
            wave: 'square',
            freq: 110,
            pulse: 0.1,
            seconds: 2,
            prompt: { fr: 'Quelle onde entends-tu ?', en: 'Which wave do you hear?' },
            options: [
              { fr: 'Carré (50 %)', en: 'Square (50%)' },
              { fr: 'Impulsion étroite (10 %)', en: 'Narrow pulse (10%)' },
              { fr: 'Triangle', en: 'Triangle' },
            ],
            answer: 1,
            explain: {
              fr: 'C’était une impulsion à 10 % : ses harmoniques aiguës restent fortes, d’où ce son fin et nasillard.',
              en: 'It was a 10% pulse: its high harmonics stay strong, hence the thin, nasal sound.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 220,
            detuneHz: 1,
            seconds: 3,
            prompt: { fr: 'Que fait le volume ?', en: 'What does the volume do?' },
            options: [
              { fr: 'Il ondule lentement, environ une fois par seconde', en: 'It swells slowly, about once per second' },
              { fr: 'Il ondule vite, environ huit fois par seconde', en: 'It swells fast, about eight times per second' },
              { fr: 'Il reste stable', en: 'It stays steady' },
            ],
            answer: 0,
            explain: {
              fr: 'Deux oscillateurs à 220 et 221 Hz : 1 Hz d’écart, donc un battement par seconde.',
              en: 'Two oscillators at 220 and 221 Hz: a 1 Hz gap, so one beat per second.',
            },
          },
          {
            wave: 'square',
            freq: 110,
            pwm: { rate: 0.8, depth: 0.4 },
            seconds: 3,
            prompt: { fr: 'Cette impulsion est…', en: 'This pulse is…' },
            options: [
              { fr: 'Fixe : largeur constante', en: 'Fixed: constant width' },
              { fr: 'Modulée : sa largeur bouge (PWM)', en: 'Modulated: its width moves (PWM)' },
            ],
            answer: 1,
            explain: {
              fr: 'Un LFO fait aller la largeur de 10 à 90 % : le timbre bouge et le son s’épaissit, comme deux oscillateurs.',
              en: 'An LFO sweeps the width from 10 to 90%: the tone moves and the sound thickens, like two oscillators.',
            },
          },
        ],
      },
      {
        slug: 'phase',
        title: { fr: 'Phase et filtres', en: 'Phase and filters' },
        subtitle: { fr: 'Déphasage, filtre en peigne, filtre RC', en: 'Phase shift, comb filter, RC filter' },
        minutes: 13,
        available: true,
        requires: ['oscillator'],
        test: [
          {
            wave: 'sine',
            freq: 220,
            mix: { source: 'sine', delayMs: 1000 / 440 },
            seconds: 3,
            prompt: { fr: 'À mi-parcours, une copie décalée d’une demi-période s’ajoute. La fin sonne…', en: 'Halfway, a copy offset by half a period is added. The end sounds…' },
            options: [
              { fr: 'Deux fois plus fort', en: 'Twice as loud' },
              { fr: 'Silencieuse', en: 'Silent' },
              { fr: 'Une octave plus haut', en: 'An octave higher' },
            ],
            answer: 1,
            explain: {
              fr: 'Deux sinus à 180° l’un de l’autre : chaque bosse tombe sur un creux, ils s’annulent.',
              en: 'Two sines 180° apart: every peak meets a trough, they cancel out.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 110,
            mix: { source: 'sawtooth', delayMs: 1000 / 220 },
            seconds: 3,
            prompt: { fr: 'Même chose avec une dent de scie. La fin sonne…', en: 'Same thing with a sawtooth. The end sounds…' },
            options: [
              { fr: 'Deux fois plus fort', en: 'Twice as loud' },
              { fr: 'Silencieuse', en: 'Silent' },
              { fr: 'Une octave plus haut', en: 'An octave higher' },
            ],
            answer: 2,
            explain: {
              fr: 'Les harmoniques impaires s’annulent, les paires s’ajoutent : il reste une dent de scie à 220 Hz.',
              en: 'The odd harmonics cancel, the even ones add up: a sawtooth at 220 Hz is left.',
            },
          },
          {
            wave: 'sine',
            freq: 110,
            mix: { source: 'noise', delayMs: 1 },
            seconds: 3,
            prompt: { fr: 'Du bruit, puis le même bruit mêlé à sa copie retardée de 1 ms. Que fait la copie ?', en: 'Noise, then the same noise mixed with a copy delayed by 1 ms. What does the copy do?' },
            options: [
              { fr: 'Rien, le bruit est le même', en: 'Nothing, the noise is the same' },
              { fr: 'Elle creuse le timbre : un filtre en peigne', en: 'It hollows the tone: a comb filter' },
              { fr: 'Elle coupe le son', en: 'It cuts the sound' },
            ],
            answer: 1,
            explain: {
              fr: 'Avec 1 ms de retard, des trous apparaissent à 500 Hz, 1 500 Hz, 2 500 Hz… : le bruit prend une couleur creuse.',
              en: 'With a 1 ms delay, notches appear at 500 Hz, 1,500 Hz, 2,500 Hz…: the noise takes on a hollow color.',
            },
          },
        ],
      },
      {
        slug: 'slopes',
        title: { fr: 'Pentes et pôles', en: 'Slopes and poles' },
        subtitle: { fr: '−3 dB, 6 dB par octave, filtres actifs', en: '−3 dB, 6 dB per octave, active filters' },
        minutes: 9,
        available: true,
        requires: ['phase'],
        test: [
          {
            wave: 'sawtooth',
            freq: 100,
            cutoff: 500,
            slopes: [1, 4],
            seconds: 3,
            prompt: { fr: 'Même coupure, deux pentes. La seconde est…', en: 'Same cutoff, two slopes. The second is…' },
            options: [
              { fr: 'Plus douce', en: 'Gentler' },
              { fr: 'Plus raide', en: 'Steeper' },
            ],
            answer: 1,
            explain: {
              fr: '1 pôle puis 4 pôles : au-delà de 500 Hz, les harmoniques tombent quatre fois plus vite, le son devient sourd.',
              en: '1 pole then 4 poles: above 500 Hz the harmonics fall four times faster, the sound turns dull.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 100,
            cutoff: 500,
            slopes: [4, 2],
            seconds: 3,
            prompt: { fr: 'Le second son a…', en: 'The second sound has…' },
            options: [
              { fr: 'Plus de pôles', en: 'More poles' },
              { fr: 'Moins de pôles', en: 'Fewer poles' },
            ],
            answer: 1,
            explain: {
              fr: '4 pôles puis 2 : 12 dB par octave au lieu de 24, plus d’harmoniques aiguës passent, c’est plus brillant.',
              en: '4 poles then 2: 12 dB per octave instead of 24, more high harmonics get through, it is brighter.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 100,
            cutoff: 3000,
            slopes: [0, 1],
            seconds: 3,
            prompt: { fr: 'Sans filtre, puis un pôle coupé à 3 kHz. Le second son…', en: 'No filter, then one pole cut at 3 kHz. The second sound…' },
            options: [
              { fr: 'Change complètement de timbre', en: 'Changes timbre completely' },
              { fr: 'Est juste un peu plus sourd', en: 'Is just a little duller' },
            ],
            answer: 1,
            explain: {
              fr: 'Les 30 premières harmoniques passent presque intactes : un seul pôle ne fait qu’enlever un peu d’aigu, comme un réglage de tonalité.',
              en: 'The first 30 harmonics get through almost untouched: a single pole just takes off a little treble, like a tone control.',
            },
          },
        ],
      },
      {
        slug: 'filter',
        title: { fr: 'Coupure et résonance', en: 'Cutoff and resonance' },
        subtitle: { fr: 'Types de filtre, résonance, auto-oscillation', en: 'Filter types, resonance, self-oscillation' },
        minutes: 10,
        available: true,
        requires: ['slopes'],
        test: [
          {
            wave: 'sawtooth',
            freq: 110,
            cutoff: 900,
            resonance: 0.9,
            seconds: 2,
            prompt: { fr: 'Et la résonance ?', en: 'And the resonance?' },
            options: [
              { fr: 'Sans résonance', en: 'No resonance' },
              { fr: 'Résonance forte', en: 'Strong resonance' },
            ],
            answer: 1,
            explain: {
              fr: 'Un pic à 900 Hz renforce l’harmonique 8 : on entend une note aiguë qui chante dans le son.',
              en: 'A peak at 900 Hz boosts harmonic 8: you hear a high pitch singing inside the sound.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 110,
            cutoff: 1500,
            mode: 'highpass',
            seconds: 2,
            prompt: { fr: 'Quel filtre ?', en: 'Which filter?' },
            options: [
              { fr: 'Passe-bas', en: 'Low-pass' },
              { fr: 'Passe-haut', en: 'High-pass' },
            ],
            answer: 1,
            explain: {
              fr: 'Le grave a disparu et il ne reste que l’aigu, fin et nasillard : un passe-haut à 1,5 kHz.',
              en: 'The bass is gone and only thin, nasal treble remains: a high-pass at 1.5 kHz.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 110,
            cutoff: 700,
            resonance: 0.8,
            sweep: { rate: 0.6, octaves: 1.5 },
            seconds: 3,
            prompt: { fr: 'La coupure…', en: 'The cutoff…' },
            options: [
              { fr: 'Reste fixe', en: 'Stays put' },
              { fr: 'Est balayée', en: 'Is swept' },
            ],
            answer: 1,
            explain: {
              fr: 'Un LFO déplace la coupure : le pic de résonance passe d’une harmonique à l’autre, le son « miaule ».',
              en: 'An LFO moves the cutoff: the resonant peak travels from harmonic to harmonic, the sound “meows”.',
            },
          },
        ],
      },
      {
        slug: 'envelope',
        title: { fr: 'Enveloppes, gates et triggers', en: 'Envelopes, gates and triggers' },
        subtitle: { fr: 'AD, trapèze, ADSR, déclenchement simple ou multiple', en: 'AD, trapezoid, ADSR, single or multiple triggering' },
        minutes: 10,
        available: true,
        requires: ['filter'],
        test: [
          {
            wave: 'sawtooth',
            freq: 220,
            phrase: { contour: 'adsr', multi: true, legato: true },
            seconds: 2.5,
            prompt: { fr: 'Phrase jouée liée. Le clavier est en…', en: 'Phrase played legato. The keyboard uses…' },
            options: [
              { fr: 'Déclenchement simple (Minimoog)', en: 'Single triggering (Minimoog)' },
              { fr: 'Déclenchement multiple (Odyssey)', en: 'Multiple triggering (Odyssey)' },
            ],
            answer: 1,
            explain: {
              fr: 'Chaque note a son attaque alors que les touches se chevauchent : chaque appui relance l’enveloppe.',
              en: 'Every note has its attack although the keys overlap: each press restarts the envelope.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 220,
            phrase: { contour: 'ad', multi: false, legato: true },
            seconds: 2.5,
            prompt: { fr: 'Enveloppe AD, déclenchement simple, jeu lié. La phrase…', en: 'AD envelope, single triggering, legato. The phrase…' },
            options: [
              { fr: 'S’éteint après la première note', en: 'Dies after the first note' },
              { fr: 'Garde une attaque sur chaque note', en: 'Keeps an attack on every note' },
            ],
            answer: 0,
            explain: {
              fr: 'L’AD retombe à zéro touche tenue, et rien ne la relance tant que la gate reste ouverte.',
              en: 'The AD falls to zero with the key held, and nothing restarts it while the gate stays open.',
            },
          },
          {
            wave: 'sawtooth',
            freq: 220,
            phrase: { contour: 'adsr', multi: false, legato: true },
            seconds: 2.5,
            prompt: { fr: 'Phrase jouée liée. Le clavier est en…', en: 'Phrase played legato. The keyboard uses…' },
            options: [
              { fr: 'Déclenchement simple (Minimoog)', en: 'Single triggering (Minimoog)' },
              { fr: 'Déclenchement multiple (Odyssey)', en: 'Multiple triggering (Odyssey)' },
            ],
            answer: 0,
            explain: {
              fr: 'Seule la première note a son attaque ; les suivantes restent au niveau de maintien, la phrase est plus lisse.',
              en: 'Only the first note has its attack; the next ones stay at the sustain level, the phrase is smoother.',
            },
          },
        ],
      },
      soon('beyond-adsr', 'Au-delà de l’ADSR', 'Beyond the ADSR', { requires: ['envelope'] }),
      soon('vca', 'Le VCA', 'The VCA', { requires: ['envelope'] }),
      soon('modulation', 'Le LFO et la modulation', 'The LFO and modulation', { requires: ['vca'] }),
      soon('am-ring', 'AM et modulateur en anneau', 'AM and ring modulation', {
        part: part('Au-delà du soustractif', 'Beyond subtractive'),
        requires: ['modulation'],
      }),
      soon('fm', 'La FM', 'FM synthesis', { requires: ['am-ring'] }),
      soon('additive', 'La synthèse additive', 'Additive synthesis', { requires: ['sound'] }),
      soon('formants', 'Formants et voix', 'Formants and the voice', { requires: ['additive', 'filter'] }),
      soon('vocoder', 'Le vocodeur', 'The vocoder', { requires: ['formants'] }),
      soon('sample-hold', 'Sample and hold et séquenceurs', 'Sample and hold and sequencers', {
        part: part('Jouer et contrôler', 'Playing and control'),
        requires: ['modulation'],
      }),
      soon('mono-keyboards', 'Clavier mono : priorités et glide', 'Mono keyboards: priority and glide', { requires: ['envelope'] }),
      soon('polyphony', 'Duophonie et polyphonie', 'Duophony and polyphony', { requires: ['mono-keyboards'] }),
      soon('effects', 'Délais, chorus et réverbération', 'Delay, chorus and reverb', { requires: ['modulation'] }),
      soon('brass', 'Cuivres', 'Brass', { part: part('Imiter des instruments', 'Imitating instruments'), requires: ['vca', 'filter'] }),
      soon('guitar', 'Cordes pincées et guitare', 'Plucked strings and guitar', { requires: ['brass'] }),
      soon('drums', 'Timbales, grosse caisse, caisse claire', 'Timpani, kick and snare', { requires: ['modes-noise'] }),
      soon('metals', 'Cymbales, cloches, cowbell', 'Cymbals, bells, cowbell', { requires: ['drums', 'am-ring'] }),
      soon('piano', 'Le piano', 'The piano', { requires: ['brass'] }),
      soon('string-ensembles', 'Ensembles de cordes et PWM', 'String ensembles and PWM', { requires: ['polyphony', 'effects'] }),
      soon('bowed-strings', 'Cordes frottées et articulation', 'Bowed strings and articulation', { requires: ['string-ensembles'] }),
      soon('flutes', 'Flûtes', 'Flutes', { requires: ['brass'] }),
      soon('hammond', 'Orgue Hammond et Leslie', 'Hammond organ and Leslie', { requires: ['additive', 'effects'] }),
      soon('patch', 'Penser un patch', 'Thinking a patch', { part: part('Conclure', 'Wrapping up'), requires: ['sources-modifiers'] }),
    ],
  },
  {
    id: 'bass',
    title: { fr: 'Basse électrique', en: 'Electric bass' },
    short: { fr: 'Basse', en: 'Bass' },
    icon: 'bass',
    lessons: [
      {
        slug: 'fretboard',
        part: { fr: 'Les bases', en: 'Foundations' },
        title: { fr: 'Le manche, carte en main', en: 'The neck, mapped' },
        subtitle: { fr: 'Accordage, cases, octaves', en: 'Tuning, frets, octaves' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'sawtooth',
            freq: hz(28),
            sequence: [hz(28), hz(40)],
            seconds: 2.4,
            prompt: { fr: 'Corde de Mi à vide, puis… ?', en: 'Open E string, then…?' },
            options: [
              { fr: 'Case 12 : l’octave', en: '12th fret: the octave' },
              { fr: 'Case 1 : un demi-ton', en: '1st fret: a half step' },
              { fr: 'La même note', en: 'The same note' },
            ],
            answer: 0,
            explain: {
              fr: 'La 12e case double la fréquence (41,2 puis 82,4 Hz) : c’est l’octave.',
              en: 'The 12th fret doubles the frequency (41.2 then 82.4 Hz): that is the octave.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(33),
            sequence: [hz(33), hz(33)],
            seconds: 2.4,
            prompt: { fr: 'Case 5 de la corde de Mi, puis La à vide : …', en: '5th fret on the E string, then open A: …' },
            options: [
              { fr: 'Unisson : la basse est juste', en: 'Unison: the bass is in tune' },
              { fr: 'Un demi-ton d’écart', en: 'A half step apart' },
              { fr: 'Une octave d’écart', en: 'An octave apart' },
            ],
            answer: 0,
            explain: {
              fr: 'Deux fois 55 Hz : même note, sans battement. C’est le principe de l’accordage à la case 5.',
              en: 'Twice 55 Hz: same note, no beating. That is how tuning at the 5th fret works.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(33),
            sequence: [hz(33), hz(34)],
            seconds: 2.4,
            prompt: { fr: 'La à vide, puis… ?', en: 'Open A, then…?' },
            options: [
              { fr: 'La même note', en: 'The same note' },
              { fr: 'Une case plus haut', en: 'One fret higher' },
              { fr: 'L’octave', en: 'The octave' },
            ],
            answer: 1,
            explain: {
              fr: 'Une case = un demi-ton : La puis La♯ (Si♭).',
              en: 'One fret = one half step: A then A♯ (B♭).',
            },
          },
        ],
      },
      {
        slug: 'timing',
        title: { fr: 'Placement rythmique', en: 'Rhythmic placement' },
        subtitle: { fr: 'Subdivisions, durées, notes étouffées', en: 'Subdivisions, lengths, muted notes' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'sawtooth',
            freq: hz(40),
            sequence: Array.from({ length: 8 }, () => hz(40)),
            beats: 4,
            seconds: 2.4,
            prompt: { fr: 'Combien de notes par temps ?', en: 'How many notes per beat?' },
            options: [
              { fr: 'Une (noires)', en: 'One (quarters)' },
              { fr: 'Deux (croches)', en: 'Two (eighths)' },
              { fr: 'Quatre (doubles)', en: 'Four (sixteenths)' },
            ],
            answer: 1,
            explain: {
              fr: 'Huit notes sur quatre clics : deux par temps, ce sont des croches.',
              en: 'Eight notes over four clicks: two per beat, these are eighth notes.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(40),
            sequence: Array.from({ length: 12 }, () => hz(40)),
            beats: 4,
            seconds: 2.4,
            prompt: { fr: 'Combien de notes par temps ?', en: 'How many notes per beat?' },
            options: [
              { fr: 'Deux (croches)', en: 'Two (eighths)' },
              { fr: 'Trois (triolets)', en: 'Three (triplets)' },
              { fr: 'Quatre (doubles)', en: 'Four (sixteenths)' },
            ],
            answer: 1,
            explain: {
              fr: 'Douze notes sur quatre clics : trois par temps, des triolets. Le temps est coupé en trois.',
              en: 'Twelve notes over four clicks: three per beat, triplets. The beat is split in three.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(40),
            sequence: Array.from({ length: 8 }, () => hz(40)),
            gate: 0.25,
            beats: 4,
            seconds: 2.4,
            prompt: { fr: 'Ces croches sont…', en: 'These eighth notes are…' },
            options: [
              { fr: 'Tenues (liées)', en: 'Held (legato)' },
              { fr: 'Courtes (piquées)', en: 'Short (staccato)' },
            ],
            answer: 1,
            explain: {
              fr: 'Chaque note s’arrête bien avant la suivante : un silence entre les notes, le groove respire.',
              en: 'Each note stops well before the next: a gap between notes, the groove breathes.',
            },
          },
        ],
      },
      {
        slug: 'arpeggios',
        title: { fr: 'Arpèges et notes de l’accord', en: 'Arpeggios and chord tones' },
        subtitle: { fr: 'Fondamentale, tierce, quinte', en: 'Root, third, fifth' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'sawtooth',
            freq: hz(36),
            sequence: [hz(36), hz(40), hz(43), hz(48)],
            seconds: 2.4,
            prompt: { fr: 'Cet arpège est…', en: 'This arpeggio is…' },
            options: [
              { fr: 'Majeur', en: 'Major' },
              { fr: 'Mineur', en: 'Minor' },
              { fr: 'Diminué', en: 'Diminished' },
            ],
            answer: 0,
            explain: {
              fr: 'Do, Mi, Sol, Do : tierce majeure (4 demi-tons) puis tierce mineure, un accord majeur.',
              en: 'C, E, G, C: major third (4 half steps) then minor third, a major chord.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(33),
            sequence: [hz(33), hz(36), hz(40), hz(45)],
            seconds: 2.4,
            prompt: { fr: 'Cet arpège est…', en: 'This arpeggio is…' },
            options: [
              { fr: 'Majeur', en: 'Major' },
              { fr: 'Mineur', en: 'Minor' },
              { fr: 'Diminué', en: 'Diminished' },
            ],
            answer: 1,
            explain: {
              fr: 'La, Do, Mi, La : tierce mineure (3 demi-tons) en bas, un accord mineur.',
              en: 'A, C, E, A: minor third (3 half steps) at the bottom, a minor chord.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(35),
            sequence: [hz(35), hz(38), hz(41)],
            seconds: 2.0,
            prompt: { fr: 'Cet arpège est…', en: 'This arpeggio is…' },
            options: [
              { fr: 'Majeur', en: 'Major' },
              { fr: 'Mineur', en: 'Minor' },
              { fr: 'Diminué', en: 'Diminished' },
            ],
            answer: 2,
            explain: {
              fr: 'Si, Ré, Fa : deux tierces mineures, la quinte est diminuée (6 demi-tons). Un son instable.',
              en: 'B, D, F: two minor thirds, the fifth is diminished (6 half steps). An unstable sound.',
            },
          },
        ],
      },
      {
        slug: 'approach-notes',
        title: { fr: 'Notes de passage et approches', en: 'Passing and approach notes' },
        subtitle: { fr: 'Passage, broderie, demi-ton', en: 'Passing, neighbor, half step' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'sawtooth',
            freq: hz(36),
            sequence: [hz(36), hz(38), hz(40)],
            seconds: 2.4,
            prompt: { fr: 'La note du milieu est…', en: 'The middle note is…' },
            options: [
              { fr: 'Note de passage', en: 'Passing tone' },
              { fr: 'Broderie', en: 'Neighbor tone' },
              { fr: 'Approche chromatique', en: 'Chromatic approach' },
            ],
            answer: 0,
            explain: {
              fr: 'Do, Ré, Mi : on continue dans le même sens, de la fondamentale à la tierce.',
              en: 'C, D, E: it keeps going the same way, from root to third.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(36),
            sequence: [hz(36), hz(38), hz(36)],
            seconds: 2.4,
            prompt: { fr: 'La note du milieu est…', en: 'The middle note is…' },
            options: [
              { fr: 'Note de passage', en: 'Passing tone' },
              { fr: 'Broderie', en: 'Neighbor tone' },
              { fr: 'Approche chromatique', en: 'Chromatic approach' },
            ],
            answer: 1,
            explain: {
              fr: 'Do, Ré, Do : on quitte la note et on y revient.',
              en: 'C, D, C: it leaves the note and comes back.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(36),
            sequence: [hz(36), hz(36), hz(44), hz(45)],
            seconds: 2.4,
            prompt: { fr: 'L’avant-dernière note est…', en: 'The second-to-last note is…' },
            options: [
              { fr: 'Note de passage', en: 'Passing tone' },
              { fr: 'Broderie', en: 'Neighbor tone' },
              { fr: 'Approche chromatique', en: 'Chromatic approach' },
            ],
            answer: 2,
            explain: {
              fr: 'Sol♯ puis La : un demi-ton sous la fondamentale suivante, hors de la gamme de Do.',
              en: 'G♯ then A: a half step below the next root, outside the C scale.',
            },
          },
        ],
      },
      {
        slug: 'rock-motown',
        title: { fr: 'Grooves rock et Motown', en: 'Rock and Motown grooves' },
        subtitle: { fr: 'Syncope, boogie, Jamerson', en: 'Syncopation, boogie, Jamerson' },
        minutes: 10,
        available: true,
        test: [
          {
            wave: 'sawtooth',
            freq: hz(33),
            sequence: [hz(33), hz(37), hz(40), hz(42), hz(43), hz(42), hz(40), hz(37)],
            seconds: 3.2,
            prompt: { fr: 'Cette ligne sur La est…', en: 'This line on A is…' },
            options: [
              { fr: 'En majeur (Do♯)', en: 'In major (C♯)' },
              { fr: 'En mineur (Do)', en: 'In minor (C)' },
            ],
            answer: 0,
            explain: {
              fr: 'La, Do♯, Mi, Fa♯, Sol : tierce majeure, le boogie du blues-rock.',
              en: 'A, C♯, E, F♯, G: major third, the blues-rock boogie.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(29),
            sequence: [hz(29), hz(36), hz(41)],
            seconds: 2.4,
            prompt: { fr: 'Ces trois notes sont…', en: 'These three notes are…' },
            options: [
              { fr: 'Fondamentale, quinte, octave', en: 'Root, fifth, octave' },
              { fr: 'Fondamentale, tierce, quinte', en: 'Root, third, fifth' },
              { fr: 'Fondamentale, quarte, octave', en: 'Root, fourth, octave' },
            ],
            answer: 0,
            explain: {
              fr: 'Fa, Do, Fa : 7 puis 12 demi-tons, la base décrite par Chuck Rainey.',
              en: 'F, C, F: 7 then 12 half steps, the base Chuck Rainey describes.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(29),
            sequence: [hz(29), hz(29), hz(33), hz(34)],
            seconds: 2.6,
            prompt: { fr: 'La note juste avant la dernière…', en: 'The note just before the last one…' },
            options: [
              { fr: 'Est un demi-ton dessous', en: 'Is a half step below' },
              { fr: 'Est un ton dessous', en: 'Is a whole step below' },
              { fr: 'Est la même note', en: 'Is the same note' },
            ],
            answer: 0,
            explain: {
              fr: 'La puis Si♭ : une approche chromatique par en dessous, ici la corde de La à vide.',
              en: 'A then B♭: a chromatic approach from below, here the open A string.',
            },
          },
        ],
      },
      {
        slug: 'fretting-hand',
        part: part('Technique', 'Technique'),
        title: { fr: 'Main gauche : doigtés et déplacements', en: 'Fretting hand: fingering and shifts' },
        subtitle: { fr: 'Position, un doigt par case, déplacements', en: 'Position, one finger per fret, shifts' },
        minutes: 10,
        available: true,
        requires: ['fretboard'],
        test: [
          {
            wave: 'sawtooth',
            freq: hz(40),
            sequence: [hz(40), hz(44)],
            seconds: 2,
            prompt: { fr: 'Même corde : de combien de cases la main a-t-elle monté ?', en: 'Same string: how many frets did the hand move up?' },
            options: [
              { fr: '2 cases (un ton)', en: '2 frets (a whole step)' },
              { fr: '4 cases (une tierce majeure)', en: '4 frets (a major third)' },
            ],
            answer: 1,
            explain: {
              fr: 'Mi puis Sol♯ : 4 demi-tons, donc 4 cases. Un doigt par case couvre tout juste cet écart sans déplacer la main.',
              en: 'E then G♯: 4 half steps, so 4 frets. One finger per fret just covers that span without moving the hand.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(45),
            sequence: [hz(45), hz(47)],
            seconds: 2,
            prompt: { fr: 'Et là ?', en: 'And here?' },
            options: [
              { fr: '2 cases (un ton)', en: '2 frets (a whole step)' },
              { fr: '4 cases (une tierce majeure)', en: '4 frets (a major third)' },
            ],
            answer: 0,
            explain: {
              fr: 'La puis Si : 2 demi-tons, l’index puis l’annulaire en un doigt par case.',
              en: 'A then B: 2 half steps, index then ring finger with one finger per fret.',
            },
          },
          {
            wave: 'sawtooth',
            freq: hz(40),
            sequence: [hz(40), hz(47)],
            seconds: 2,
            prompt: {
              fr: 'Début du couplet de « Ramble On » : case 7 de La, puis case 9 de Ré. Quel intervalle ?',
              en: 'Start of the “Ramble On” verse: fret 7 on A, then fret 9 on D. Which interval?',
            },
            options: [
              { fr: 'Une quarte (5 demi-tons)', en: 'A fourth (5 half steps)' },
              { fr: 'Une quinte (7 demi-tons)', en: 'A fifth (7 half steps)' },
              { fr: 'Une octave (12 demi-tons)', en: 'An octave (12 half steps)' },
            ],
            answer: 1,
            explain: {
              fr: 'Mi puis Si : une quinte. Corde suivante, deux cases plus haut : la forme de quinte vue dans « Intervalles ».',
              en: 'E then B: a fifth. Next string, two frets up: the fifth shape seen in “Intervals”.',
            },
          },
        ],
      },
      soon('plucking-hand', 'Main droite : doigts et médiator', 'Plucking hand: fingers and pick', { requires: ['fretboard'] }),
      soon('muting', 'Étouffer les cordes', 'Muting the strings', { requires: ['plucking-hand'] }),
      soon('legato', 'Liés, glissés, vibrato', 'Hammer-ons, slides, vibrato', { requires: ['fretting-hand'] }),
      soon('harmonics', 'Les harmoniques', 'Harmonics', { requires: ['fretboard', 'sound'] }),
      soon('double-stops', 'Double cordes, accords et grattage', 'Double stops, chords and strumming', { requires: ['intervals'] }),
      soon('upper-register', 'Jouer mélodique dans l’aigu', 'Melodic playing up high', { requires: ['fretting-hand', 'scales'] }),
      soon('tapping', 'Le tapping', 'Tapping', { requires: ['legato'] }),
      soon('pickups', 'Les micros', 'Pickups', { part: part('L’instrument et l’ampli', 'The instrument and the amp'), requires: ['sound'] }),
      soon('plucking-position', 'Où et comment attaquer', 'Where and how to pluck', { requires: ['pickups', 'plucking-hand'] }),
      soon('strings-setup', 'Cordes et réglages', 'Strings and setup'),
      soon('amp', 'L’ampli', 'The amp', { requires: ['pickups'] }),
      soon('eq', 'Égaliser la basse', 'EQ for bass', { requires: ['amp', 'filter'] }),
      soon('studio-stage', 'En studio et sur scène', 'In the studio and on stage', { requires: ['amp'] }),
      soon('pedals', 'Comment marche une pédale', 'How a pedal works', { part: part('Les effets', 'Effects'), requires: ['amp'] }),
      soon('compression', 'Compression et dynamique', 'Compression and dynamics', { requires: ['pedals', 'envelope'] }),
      soon('drive', 'Saturation, distorsion, fuzz', 'Overdrive, distortion, fuzz', { requires: ['pedals'] }),
      soon('filter-effects', 'Filtre d’enveloppe, wah, synthé basse', 'Envelope filter, wah, bass synth', {
        requires: ['pedals', 'filter', 'envelope'],
      }),
      soon('octaver', 'Octaver et effets de hauteur', 'Octaver and pitch effects', { requires: ['pedals'] }),
      soon('modulation-effects', 'Chorus, flanger, phaser, trémolo', 'Chorus, flanger, phaser, tremolo', {
        requires: ['pedals', 'modulation'],
      }),
      soon('delay-reverb', 'Délai, réverbération et looper', 'Delay, reverb and looper', { requires: ['pedals'] }),
      soon('signal-chain', 'Chaîne et boucle d’effets', 'Signal chain and effects loop'),
      soon('funk', 'Funk et doubles croches', 'Funk and sixteenth notes', {
        part: part('Styles et grooves', 'Styles and grooves'),
        requires: ['timing'],
      }),
      soon('disco', 'Disco et octaves', 'Disco and octaves', { requires: ['funk'] }),
      soon('slap', 'Funk rock et slap', 'Funk rock and slap', { requires: ['funk'] }),
      soon('fusion', 'Rap metal et fusion', 'Rap metal and fusion', { requires: ['funk', 'drive'] }),
      soon('hip-hop', 'Hip-hop et jazz rap', 'Hip-hop and jazz rap', { requires: ['funk'] }),
      soon('hard-rock', 'Hard rock, blues rock et shuffle', 'Hard rock, blues rock and shuffle', { requires: ['rock-motown', 'rhythm'] }),
      soon('post-punk', 'Post-punk et new wave', 'Post-punk and new wave', { requires: ['plucking-hand', 'modulation-effects'] }),
      soon('indie', 'Indie et post-punk revival', 'Indie and post-punk revival', { requires: ['post-punk'] }),
      soon('grunge', 'Grunge et rock alternatif', 'Grunge and alternative rock', { requires: ['rock-motown', 'drive'] }),
      soon('stoner', 'Stoner et fuzz', 'Stoner and fuzz', { requires: ['drive', 'octaver'] }),
      soon('prog', 'Prog et mesures impaires', 'Prog and odd meters', { requires: ['rhythm'] }),
      soon('psych', 'Rock psyché et électro', 'Psych and electronic rock', { requires: ['filter-effects'] }),
      soon('country-rock', 'Country rock et soft rock', 'Country rock and soft rock', { requires: ['arpeggios'] }),
      soon('reggae', 'Reggae et dub', 'Reggae and dub', { requires: ['timing'] }),
      soon('latin', 'Grooves latins', 'Latin grooves', { requires: ['timing'] }),
      soon('ballads', 'Ballades et espace', 'Ballads and space', { requires: ['arpeggios'] }),
      soon('chord-charts', 'Lire une grille', 'Reading a chord chart', {
        part: part('Construire et improviser', 'Building and improvising'),
        requires: ['keys'],
      }),
      soon('writing-lines', 'Écrire une ligne sur une grille', 'Writing a line over changes', { requires: ['chord-charts', 'approach-notes'] }),
      soon('pedal-points', 'Pédale, renversements et basses slash', 'Pedal points, inversions and slash chords', { requires: ['writing-lines'] }),
      soon('fills', 'Fills et transitions', 'Fills and transitions', { requires: ['writing-lines'] }),
      soon('arrangement', 'La basse dans l’arrangement', 'Bass in the arrangement', { requires: ['writing-lines', 'eq'] }),
      soon('bass-modes', 'Les modes à la basse', 'Modes on bass', { requires: ['rock-modes'] }),
      soon('transcribing', 'Relever une ligne à l’oreille', 'Transcribing a line by ear', { requires: ['intervals'] }),
      soon('solo', 'Le solo de basse', 'The bass solo', { requires: ['bass-modes', 'upper-register'] }),
      soon('walking', 'La walking bass', 'Walking bass', { extension: true, requires: ['sevenths', 'approach-notes'] }),
      soon('drummer', 'Jouer avec le batteur', 'Locking with the drummer', { part: part('Pratique', 'Practice'), requires: ['timing'] }),
      soon('practicing-time', 'Travailler son temps', 'Practicing time', { requires: ['timing'] }),
      soon('posture', 'Posture et santé', 'Posture and health', { requires: [] }),
    ],
  },
];

/** Leçon `slug` et son module, ou undefined. */
export function findLesson(slug: string): { module: CourseModule; lesson: Lesson; index: number } | undefined {
  for (const module of course) {
    const index = module.lessons.findIndex((lesson) => lesson.slug === slug);
    if (index >= 0) return { module, lesson: module.lessons[index], index };
  }
  return undefined;
}

/** Prérequis conseillés de `slug` : `requires`, sinon la leçon précédente de la même partie. */
export function prerequisites(slug: string): Lesson[] {
  const found = findLesson(slug);
  if (!found) return [];
  const { module, lesson, index } = found;
  if (lesson.requires) {
    return lesson.requires.map((required) => {
      const target = findLesson(required);
      if (!target) throw new Error(`Prérequis inconnu dans ${slug} : ${required}`);
      return target.lesson;
    });
  }
  return index === 0 || lesson.part ? [] : [module.lessons[index - 1]];
}

/** « Prérequis : A, B » ou « Aucun prérequis ». */
export function prerequisiteLabel(slug: string, lang: Lang): string {
  const list = prerequisites(slug);
  if (!list.length) return t(lang, 'noPrereq');
  return `${t(lang, list.length > 1 ? 'prereqs' : 'prereq')} : ${list.map((lesson) => lesson.title[lang]).join(', ')}`;
}

/** Toutes les leçons rédigées, pour générer leurs pages. */
export function availableLessons(): Lesson[] {
  return course.flatMap((module) => module.lessons.filter((lesson) => lesson.available));
}

/** Texte `value` dans `lang`. */
export function pick(value: Localized, lang: Lang): string {
  return value[lang];
}
