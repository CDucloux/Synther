// Langues du site et textes de l'interface, en français et en anglais.

export const languages = ['fr', 'en'] as const;
export type Lang = (typeof languages)[number];

/** Texte disponible dans les deux langues. */
export type Localized = Record<Lang, string>;

/** Chaînes de l'interface, par clé. */
const strings = {
  homeTitle: { fr: 'Reprendre là où tu t’es arrêté', en: 'Pick up where you left off' },
  startTitle: { fr: 'Par où commencer', en: 'Where to start' },
  continue: { fr: 'Continuer', en: 'Continue' },
  start: { fr: 'Commencer', en: 'Start' },
  modules: { fr: 'Tes modules', en: 'Your modules' },
  soon: { fr: 'À venir', en: 'Coming soon' },
  lesson: { fr: 'Leçon', en: 'Lesson' },
  lessons: { fr: 'leçons', en: 'lessons' },
  minutes: { fr: 'min', en: 'min' },
  noPrereq: { fr: 'Aucun prérequis', en: 'No prerequisite' },
  prereq: { fr: 'Prérequis', en: 'Prerequisite' },
  prereqs: { fr: 'Prérequis', en: 'Prerequisites' },
  done: { fr: 'Terminée', en: 'Done' },
  doneSub: { fr: 'Terminée · test réussi', en: 'Done · test passed' },
  current: { fr: 'Prochaine leçon', en: 'Next lesson' },
  resume: { fr: 'Reprendre', en: 'Resume' },
  allDone: { fr: 'Tout est terminé pour l’instant', en: 'All caught up for now' },
  nextSoon: { fr: 'Prochaine leçon bientôt', en: 'Next lesson coming soon' },
  tabHome: { fr: 'Accueil', en: 'Home' },
  tabCourse: { fr: 'Parcours', en: 'Course' },
  tabLabs: { fr: 'Labos', en: 'Labs' },
  mainNav: { fr: 'Navigation principale', en: 'Main navigation' },
  courseMap: { fr: 'Carte du parcours', en: 'Course map' },
  back: { fr: 'Retour', en: 'Back' },
  close: { fr: 'Quitter', en: 'Leave' },
  language: { fr: 'Langue', en: 'Language' },
  takeaway: { fr: 'À retenir', en: 'Key ideas' },
  idea: { fr: 'idée', en: 'idea' },
  ideas: { fr: 'idées', en: 'ideas' },
  definition: { fr: 'DÉFINITION', en: 'DEFINITION' },
  tip: { fr: 'Astuce', en: 'Tip' },
  warning: { fr: 'Piège courant', en: 'Common trap' },
  onYourSynth: { fr: 'Sur ton synthé', en: 'On your synth' },
  synth: { fr: 'Synthé', en: 'Synth' },
  wave: { fr: 'Onde', en: 'Wave' },
  right: { fr: 'Oui.', en: 'Yes.' },
  notQuite: { fr: 'Pas tout à fait.', en: 'Not quite.' },
  inThisLesson: { fr: 'DANS CETTE LEÇON', en: 'IN THIS LESSON' },
  contents: { fr: 'Sommaire de la leçon', en: 'Lesson contents' },
  listenings: { fr: 'écoutes', en: 'listens' },
  listening: { fr: 'écoute', en: 'listen' },
  oneLab: { fr: '1 labo', en: '1 lab' },
  readDone: { fr: 'Lecture terminée', en: 'Finished reading' },
  andNow: { fr: 'ET MAINTENANT', en: 'WHAT’S NEXT' },
  questions: { fr: 'questions', en: 'questions' },
  extension: { fr: 'Extension jazz', en: 'Jazz extension' },
  sources: { fr: 'Sources de la leçon', en: 'Lesson sources' },
  openLab: { fr: 'Ouvrir le labo', en: 'Open the lab' },
  takeTest: { fr: 'Faire le test d’oreille', en: 'Take the ear test' },
  labsTitle: { fr: 'Labos', en: 'Labs' },
  labsIntro: {
    fr: 'Des instruments à manipuler librement, en dehors des leçons.',
    en: 'Instruments to play with freely, outside the lessons.',
  },
  listen: { fr: 'Écouter', en: 'Listen' },
  stop: { fr: 'Arrêter', en: 'Stop' },
  module: { fr: 'Module', en: 'Module' },
  soundNote: {
    fr: 'Pas de son ? Sur iPhone, vérifie que le mode silencieux est coupé.',
    en: 'No sound? On iPhone, make sure silent mode is off.',
  },
} satisfies Record<string, Localized>;

export type StringKey = keyof typeof strings;

/** Renvoie la chaîne `key` dans la langue `lang`. */
export function t(lang: Lang, key: StringKey): string {
  return strings[key][lang];
}

/** Vrai si `value` est une langue gérée par le site. */
export function isLang(value: string | undefined): value is Lang {
  return value === 'fr' || value === 'en';
}

/** L'autre langue que `lang` (pour la bascule FR/EN). */
export function otherLang(lang: Lang): Lang {
  return lang === 'fr' ? 'en' : 'fr';
}
