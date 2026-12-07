// Formules des leçons écrites en Typst (choix de l'utilisateur, 2026-12-07 : même moteur que les fiches PDF),
// compilées en SVG pendant la compilation du site : rien à calculer ni à charger dans le
// navigateur, donc rien qui casse hors ligne. Utilisé seulement côté serveur (composant `Formula`).
// Couleurs : le texte prend `currentColor` (donc `--ink` de la carte) et `hl(…)` prend `--accent`, par deux
// couleurs repères remplacées dans le SVG ; aucune valeur de couleur du site n'est recopiée ici.
import { NodeCompiler } from '@myriaddreamin/typst-ts-node-compiler';

const INK = '#010203';
const ACCENT = '#fe01fd';

/**
 * Hauteur des lignes prise sur les glyphes eux-mêmes (`bounds`) : par défaut Typst s'arrête au haut des
 * capitales et à la ligne de base, et rognait indices et dénominateurs. Petite marge en plus, par sécurité.
 */
const PREAMBLE = `#set page(width: auto, height: auto, margin: (x: 2pt, y: 3pt), fill: none)
#set text(font: "New Computer Modern", size: 15pt, fill: rgb("${INK}"), top-edge: "bounds", bottom-edge: "bounds")
#set par(spacing: 0.6em)
#let hl(body) = text(fill: rgb("${ACCENT}"), body)
`;

let compiler: NodeCompiler | undefined;

/** Empreinte courte et stable d'un texte (FNV-1a sur 32 bits, en base 36). */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return (value >>> 0).toString(36);
}

/**
 * SVG d'une formule Typst en mode mathématique (affichage centré ; `\\` passe à la ligne).
 *   source : contenu entre les `$` ; `hl(…)` met une partie en avant (violet du site).
 * Une erreur de syntaxe fait échouer la compilation du site, avec la formule en cause.
 */
export function typstMath(source: string): string {
  compiler ??= NodeCompiler.create();
  let svg: string;
  try {
    svg = compiler.plainSvg({ mainFileContent: `${PREAMBLE}$ ${source} $\n` });
  } catch (error) {
    throw new Error(`Formule Typst invalide : ${source}\n${String(error)}`);
  }
  // Identifiants des glyphes propres à chaque formule (plusieurs formules dans une page) et stables.
  const prefix = `m${hash(source)}`;
  return svg
    .replace(/<\?xml[^>]*>\s*/, '')
    .replace(/(id="|href="#)/g, `$1${prefix}`)
    .replace(new RegExp(`(fill|stroke)="${INK}"`, 'gi'), '$1="currentColor"')
    .replace(new RegExp(`(fill|stroke)="${ACCENT}"`, 'gi'), 'style="$1: var(--accent)"');
}
