// Construction des liens internes, en tenant compte du préfixe GitHub Pages.

import type { Lang } from './i18n';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Lien absolu vers `path` dans le site (ajoute le préfixe et le / final). */
export function href(path: string): string {
  const clean = path.replace(/^\/+/, '').replace(/\/+$/, '');
  return clean ? `${base}/${clean}/` : `${base}/`;
}

/** Lien vers une page `path` dans la langue `lang`. */
export function langHref(lang: Lang, path = ''): string {
  return href(`${lang}/${path}`);
}

/** Même page dans l'autre langue : remplace le segment de langue de `pathname`. */
export function switchLangHref(pathname: string, target: Lang): string {
  const prefix = `${base}/`;
  const rest = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname.replace(/^\//, '');
  const parts = rest.split('/');
  parts[0] = target;
  return `${prefix}${parts.join('/')}`;
}

/** Lien vers un fichier statique de `public/`. */
export function asset(path: string): string {
  return `${base}/${path.replace(/^\/+/, '')}`;
}
