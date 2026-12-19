// Plan du parcours : modules, leçons, test d'oreille de chaque leçon.
// Une leçon `available` a son texte dans src/content/lessons/<lang>/<slug>.mdx.
// Les données de chaque module sont dans course/<module>.ts (synthèse : synth.ts puis synth-beyond.ts),
// les types dans course/types.ts.

import { t, type Lang, type Localized } from './i18n';
import type { CourseModule, Lesson } from './course/types';
import { theory, theoryHarmony } from './course/theory';
import { theoryLine } from './course/theory-line';
import { synth } from './course/synth';
import { synthBeyond } from './course/synth-beyond';
import { synthPads, synthSounds } from './course/synth-sounds';
import { synthMoves } from './course/synth-moves';
import { synthFinale } from './course/synth-finale';
import { synthInstruments } from './course/synth-instruments';
import { bass } from './course/bass';
import { bassGear } from './course/bass-gear';
import { effects } from './course/effects';

export type { CourseModule, EarQuestion, Lesson } from './course/types';

/** Ordre des modules = ordre du parcours (accueil, carte, numéros). */
export const course: CourseModule[] = [
  { ...theory, lessons: [...theory.lessons, ...theoryLine, ...theoryHarmony] },
  { ...synth, lessons: [...synth.lessons, ...synthBeyond, ...synthInstruments, ...synthSounds, ...synthMoves, ...synthPads, ...synthFinale] },
  { ...bass, lessons: [...bass.lessons, ...bassGear] },
  effects,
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
