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
  test?: EarQuestion[];
}

export interface CourseModule {
  id: 'synth' | 'theory' | 'bass';
  title: Localized;
  short: Localized;
  icon: 'wave' | 'note' | 'bass';
  lessons: Lesson[];
}

const soon = (slug: string, fr: string, en: string): Lesson => ({
  slug,
  title: { fr, en },
  available: false,
});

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
      soon('notes', 'Notes et octaves', 'Notes and octaves'),
      soon('intervalles', 'Intervalles', 'Intervals'),
      soon('gammes', 'Gammes', 'Scales'),
      soon('accords', 'Accords', 'Chords'),
      soon('tonalite', 'Tonalité et degrés', 'Keys and scale degrees'),
      soon('modes', 'Modes dans le rock', 'Modes in rock'),
      soon('rythme', 'Rythme et mesure', 'Rhythm and meter'),
      soon('forme', 'Forme', 'Form'),
    ],
  },
  {
    id: 'bass',
    title: { fr: 'Basse électrique', en: 'Electric bass' },
    short: { fr: 'Basse', en: 'Bass' },
    icon: 'bass',
    lessons: [],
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
