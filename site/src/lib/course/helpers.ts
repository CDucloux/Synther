// Raccourcis pour écrire le plan : leçon à venir, titre de partie, fréquence d'une note.

import type { Localized } from '../i18n';
import type { Lesson } from './types';

/** Leçon à venir : titre, et au besoin extension, début de partie, prérequis. */
export const soon = (
  slug: string,
  fr: string,
  en: string,
  options: { extension?: boolean; part?: Localized; requires?: string[] } = {},
): Lesson => ({ slug, title: { fr, en }, available: false, ...options });


/** Titre d'une partie de module. */
export const part = (fr: string, en: string): Localized => ({ fr, en });

/** Fréquence d'une note MIDI (pour les tests d'oreille). */
export const hz = (midi: number): number => Math.round(440 * Math.pow(2, (midi - 69) / 12) * 100) / 100;
