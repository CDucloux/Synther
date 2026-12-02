// Briques des graphiques des cartes interactives (SVG) : axes, tracés, nombres affichés.
// Styles associés dans global.css, bloc « Cartes interactives » (.plot, .plot__label, .control…).
import type { Lang } from './i18n';

/** Axe des fréquences en échelle logarithmique : `low` à `high` hertz sur `width` unités. */
export function logAxis(low: number, high: number, width: number): (freq: number) => number {
  const span = Math.log10(high / low);
  return (freq) => (Math.log10(freq / low) / span) * width;
}

/** Axe des niveaux en décibels, de `top` (en haut) à `bottom` (en bas) sur `height` unités, valeurs bornées. */
export function dbAxis(top: number, bottom: number, height: number): (db: number) => number {
  return (db) => ((top - Math.max(bottom, Math.min(top, db))) / (top - bottom)) * height;
}

/** Tracé SVG (`d`) qui relie les points `[x, y]` dans l'ordre. */
export function linePath(points: [number, number][]): string {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}

/** Décibels arrondis au dixième, virgule en français, vrai signe moins (−). */
export function formatDb(db: number, lang: Lang): string {
  const rounded = Math.round(db * 10) / 10;
  return rounded.toString().replace('.', lang === 'fr' ? ',' : '.').replace('-', '−');
}
