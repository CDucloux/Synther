// Plan du parcours : modules, leçons, test d'oreille de chaque leçon.
// Une leçon `available` a son texte dans src/content/lessons/<lang>/<slug>.mdx.

import type { Lang, Localized } from './i18n';
import type { WaveType } from './waves';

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
  /** Labo associé (page /<lang>/labo/<lab>/). */
  lab?: string;
  /** Leçon d'extension facultative (jazz), signalée sur la carte du parcours. */
  extension?: boolean;
  test?: EarQuestion[];
}

export interface CourseModule {
  id: 'synth' | 'theory' | 'bass';
  title: Localized;
  short: Localized;
  icon: 'wave' | 'note' | 'bass';
  lessons: Lesson[];
}

const soon = (slug: string, fr: string, en: string, extension = false): Lesson => ({
  slug,
  title: { fr, en },
  available: false,
  ...(extension ? { extension } : {}),
});

/** Fréquence d'une note MIDI (pour les tests d'oreille). */
const hz = (midi: number): number => Math.round(440 * Math.pow(2, (midi - 69) / 12) * 100) / 100;

export const course: CourseModule[] = [
  {
    id: 'synth',
    title: { fr: 'Synthèse soustractive', en: 'Subtractive synthesis' },
    short: { fr: 'Synthèse', en: 'Synthesis' },
    icon: 'wave',
    lessons: [
      {
        slug: 'le-son',
        title: { fr: 'Le son', en: 'Sound' },
        subtitle: { fr: 'Onde, fréquence, harmoniques', en: 'Wave, frequency, harmonics' },
        minutes: 6,
        available: true,
        lab: 'oscillateur',
        test: [
          {
            wave: 'square',
            freq: 110,
            explain: {
              fr: 'C’était un carré. Il sonne creux, nasillard : il ne garde que les harmoniques impaires.',
              en: 'It was a square. It sounds hollow and nasal: it only keeps the odd harmonics.',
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
        slug: 'oscillateur',
        title: { fr: 'L’oscillateur', en: 'The oscillator' },
        subtitle: { fr: 'Hauteur, impulsion, battements', en: 'Pitch, pulse, beats' },
        minutes: 9,
        available: true,
        lab: 'oscillateur',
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
            wave: 'sawtooth',
            freq: 220,
            detuneHz: 7,
            seconds: 2.5,
            prompt: { fr: 'Les deux oscillateurs sont…', en: 'The two oscillators are…' },
            options: [
              { fr: 'Accordés à l’unisson', en: 'Tuned in unison' },
              { fr: 'Légèrement désaccordés', en: 'Slightly detuned' },
              { fr: 'À une octave d’écart', en: 'An octave apart' },
            ],
            answer: 1,
            explain: {
              fr: '220 et 227 Hz : 7 battements par seconde, le son tremble. À l’unisson, il serait stable.',
              en: '220 and 227 Hz: 7 beats per second, the sound trembles. In unison it would be steady.',
            },
          },
        ],
      },
      soon('filtre', 'Le filtre', 'The filter'),
      soon('enveloppe', 'Amplificateur et enveloppe', 'Amplifier and envelope'),
      soon('modulation', 'La modulation', 'Modulation'),
      soon('patch', 'Assemblage d’un patch', 'Building a patch'),
    ],
  },
  {
    id: 'theory',
    title: { fr: 'Théorie musicale', en: 'Music theory' },
    short: { fr: 'Théorie', en: 'Theory' },
    icon: 'note',
    lessons: [
      {
        slug: 'notes',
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
      soon('intervalles', 'Intervalles', 'Intervals'),
      soon('gammes', 'Gammes', 'Scales'),
      soon('accords', 'Accords', 'Chords'),
      soon('tonalite', 'Tonalité et degrés', 'Keys and scale degrees'),
      soon('modes', 'Modes dans le rock', 'Modes in rock'),
      soon('rythme', 'Rythme et mesure', 'Rhythm and meter'),
      soon('forme', 'Forme', 'Form'),
      soon('septiemes', 'Accords de septième', 'Seventh chords', true),
      soon('ii-v-i', 'Le II-V-I', 'The II-V-I', true),
      soon('blues-jazz', 'Le blues jazz', 'The jazz blues', true),
    ],
  },
  {
    id: 'bass',
    title: { fr: 'Basse électrique', en: 'Electric bass' },
    short: { fr: 'Basse', en: 'Bass' },
    icon: 'bass',
    lessons: [
      {
        slug: 'manche',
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
      soon('placement', 'Placement rythmique', 'Rhythmic placement'),
      soon('arpeges', 'Arpèges et notes de l’accord', 'Arpeggios and chord tones'),
      soon('approches', 'Notes de passage et approches', 'Passing and approach notes'),
      soon('rock-motown', 'Grooves rock et Motown', 'Rock and Motown grooves'),
      soon('funk', 'Funk et doubles croches', 'Funk and sixteenth notes'),
      soon('slap', 'Le slap', 'Slap'),
      soon('walking', 'La walking bass', 'Walking bass'),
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

/** Toutes les leçons rédigées, pour générer leurs pages. */
export function availableLessons(): Lesson[] {
  return course.flatMap((module) => module.lessons.filter((lesson) => lesson.available));
}

/** Texte `value` dans `lang`. */
export function pick(value: Localized, lang: Lang): string {
  return value[lang];
}
