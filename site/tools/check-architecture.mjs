// Architecture du site (demande de l'utilisateur : la séparation des couches doit rester respectée).
// Lancé avant chaque compilation (`npm run build`, donc en CI avant toute mise en ligne) : la moindre
// infraction fait échouer la compilation. Règles et raisons : site/CLAUDE.md, section « Architecture ».
//
// 1. Couches : chaque dossier de src/ n'importe que les couches permises (LAYERS).
// 2. Points d'entrée : hors de lib/, on passe par lib/audio.ts et lib/course.ts, jamais par leurs
//    dossiers internes (lib/audio/, lib/course/) ni par le moteur lib/va/.
// 3. Modules internes : lib/audio/* n'importe pas son point d'entrée ; seuls course.ts et les
//    fichiers de lib/course/ importent les données des modules ; le calcul de lib/va/ reste pur
//    (il n'importe que ses voisins purs, jamais index.ts ni processor.ts).
// 4. Pas d'import circulaire dans lib/ (imports de valeurs).
// 5. Taille : 500 lignes au plus par fichier de code, 800 pour les données d'un module du parcours.
// 6. Briques communes : graphiques par lib/plot.ts, styles communs dans global.css (pas de copie),
//    curseurs par components/Slider.svelte ou Knob.svelte (jamais un <input type="range"> à nu dans un îlot).
// Les exceptions (LEGACY) sont figées : la liste ne peut que raccourcir.
import { readFile, readdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SRC = join(ROOT, 'src');

/** Couche d'un fichier de src/ (premier dossier ; lib/audio, lib/course et lib/va à part). */
function layerOf(file) {
  const parts = relative(SRC, file).split(sep);
  if (parts[0] === 'lib' && ['audio', 'course', 'va'].includes(parts[1]) && parts.length > 2) return `lib/${parts[1]}/`;
  return parts.length > 1 ? parts[0] : 'root';
}

/** Couches que chaque couche peut importer. */
const LAYERS = {
  content: ['components', 'islands'],
  pages: ['layouts', 'components', 'islands', 'lib', 'styles'],
  layouts: ['components', 'lib', 'styles'],
  islands: ['components', 'islands', 'lib'],
  components: ['components', 'lib'],
  lib: ['lib', 'lib/audio/', 'lib/course/', 'lib/va/'],
  'lib/audio/': ['lib', 'lib/audio/', 'lib/va/'],
  'lib/course/': ['lib', 'lib/course/'],
  'lib/va/': ['lib/va/'],
  styles: ['styles'],
  root: ['lib', 'root'],
};

/** Îlots réutilisés par d'autres îlots (vues clavier et manche) : les seuls qu'un îlot peut importer. */
const SHARED_ISLANDS = ['Keyboard.svelte', 'Fretboard.svelte'];

/** Fichiers de lib/va/ qui touchent au navigateur ; tous les autres sont du calcul pur (testable sous Node). */
const BROWSER_VA = ['lib/va/index.ts', 'lib/va/processor.ts'];

/** Fichiers hors de src/ qu'une page peut lire (liste des fiches PDF). */
const OUTSIDE = ['integrations/sheets-list.mjs'];

const MAX_LINES = 500;
const MAX_COURSE_LINES = 800;

/**
 * Exceptions figées (code écrit avant la règle). Ne jamais en ajouter : découper ou réutiliser.
 * Quand un fichier est remis en règle, le retirer d'ici (le contrôle le signale).
 */
const LEGACY = {
  /** Taille maximale tolérée, en lignes. */
  lines: {
    'islands/BassTab.svelte': 620,
  },
  /** Tracés SVG encore construits à la main au lieu de `linePath` (lib/plot.ts). */
  paths: [
    'components/HomeArt.svelte',
    'islands/CombLab.svelte',
    'islands/FilterPhase.svelte',
    'islands/PhaseMix.svelte',
    'islands/PulseWidth.svelte',
    'islands/PwmLab.svelte',
  ],
};

/** Classes définies dans global.css (bloc « Cartes interactives ») qu'aucun îlot ne doit redéfinir. */
const SHARED_CLASSES = ['.plot', '.plot__label', '.control', '.control__value', '.row-controls', '.toggle-pill', '.presets', '.preset-chip', '.slider', '.knobs', '.knob'];

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const found = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)])),
  );
  return found.flat();
}

/** Fichier visé par un import relatif (extensions et index essayés comme le fait Vite). */
function target(from, spec) {
  const base = resolve(dirname(from), spec.replace(/\?.*$/, ''));
  for (const candidate of [base, `${base}.ts`, `${base}.mjs`, join(base, 'index.ts')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return base;
}

/** Imports d'un fichier : { spec, file, typeOnly }. */
function imports(path, text) {
  const found = [];
  const pattern = /(?:^|[\s;])(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of text.matchAll(pattern)) {
    const spec = match[2] ?? match[3];
    if (!spec.startsWith('.')) continue;
    found.push({ spec, file: target(path, spec), typeOnly: Boolean(match[1]) });
  }
  return found;
}

const problems = [];
const short = (file) => relative(SRC, file).split(sep).join('/');
const all = (await files(SRC)).filter((file) => /\.(ts|mjs|svelte|astro|mdx|css)$/.test(file));
const graph = new Map();

for (const file of all) {
  const text = await readFile(file, 'utf8');
  const name = short(file);
  const layer = layerOf(file);

  // 1 à 3 : imports.
  if (!file.endsWith('.css')) {
    const list = imports(file, text);
    graph.set(file, list.filter((item) => !item.typeOnly).map((item) => item.file));
    for (const item of list) {
      const outside = relative(ROOT, item.file).split(sep).join('/');
      if (!item.file.startsWith(SRC + sep)) {
        if (!(layer === 'pages' && OUTSIDE.includes(outside))) problems.push(`${name} : importe ${outside}, hors de src/ (non autorisé).`);
        continue;
      }
      const to = layerOf(item.file);
      const toName = short(item.file);
      if (!(LAYERS[layer] ?? []).includes(to)) {
        problems.push(`${name} : la couche « ${layer} » ne doit pas importer « ${to} » (${toName}).`);
        continue;
      }
      if (layer === 'islands' && to === 'islands' && !SHARED_ISLANDS.some((island) => toName.endsWith(island))) {
        problems.push(`${name} : un îlot n'importe que les vues partagées (${SHARED_ISLANDS.join(', ')}), pas ${toName}. Mettre le code commun dans lib/ ou components/.`);
      }
      if (to === 'lib/va/' && !layer.startsWith('lib')) {
        problems.push(`${name} : le moteur lib/va/ ne s'importe que dans lib/ ; passer par lib/audio.ts.`);
      }
      if (layer === 'lib/audio/' && toName === 'lib/audio.ts') {
        problems.push(`${name} : un module de lib/audio/ n'importe pas le point d'entrée lib/audio.ts (import circulaire) ; importer le fichier voisin.`);
      }
      if (to === 'lib/course/' && /^lib\/course\/(?!types|helpers)/.test(toName) && name !== 'lib/course.ts') {
        problems.push(`${name} : les données des modules (${toName}) ne s'importent que dans lib/course.ts ; importer lib/course.ts.`);
      }
      if (layer === 'lib/va/' && !BROWSER_VA.includes(name) && (to !== 'lib/va/' || BROWSER_VA.includes(toName))) {
        problems.push(`${name} : le calcul du son (lib/va/ hors index.ts et processor.ts) reste pur ; il n'importe que ses voisins purs (${toName}).`);
      }
      if (name === 'lib/course/types.ts' && !item.typeOnly) problems.push(`${name} : n'importe que des types (\`import type\`).`);
    }
  }

  // 5 : taille.
  if (/\.(ts|mjs|svelte|astro)$/.test(file)) {
    const lines = text.split('\n').length;
    const limit = LEGACY.lines[name] ?? (layer === 'lib/course/' ? MAX_COURSE_LINES : MAX_LINES);
    if (lines > limit) problems.push(`${name} : ${lines} lignes, plus que ${limit}. Découper en modules (un rôle par fichier).`);
    if (LEGACY.lines[name] && lines <= MAX_LINES) problems.push(`${name} : revenu sous ${MAX_LINES} lignes, le retirer de LEGACY.lines.`);
  }

  // 6 : briques communes.
  if (file.endsWith('.svelte')) {
    const handPath = /\?\s*'L'\s*:\s*'M'/.test(text);
    if (handPath && !LEGACY.paths.includes(name)) problems.push(`${name} : tracé SVG construit à la main ; utiliser linePath de lib/plot.ts.`);
    if (!handPath && LEGACY.paths.includes(name)) problems.push(`${name} : n'a plus de tracé à la main, le retirer de LEGACY.paths.`);
    if (layer === 'islands' && /type=["']range["']/.test(text)) problems.push(`${name} : curseur du navigateur à nu ; utiliser components/Slider.svelte (ou Knob.svelte pour une façade de synthé).`);
    if (/Math\.log10\([^)]*\)\s*\/\s*Math\.log10\(/.test(text)) problems.push(`${name} : axe logarithmique recopié ; utiliser logAxis de lib/plot.ts.`);
    const style = text.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '';
    for (const shared of SHARED_CLASSES) {
      const rule = new RegExp(`(^|[\\s,}])${shared.replace(/\./g, '\\.')}\\s*[{,]`, 'm');
      if (rule.test(style)) problems.push(`${name} : redéfinit ${shared}, déjà dans global.css (bloc « Cartes interactives »).`);
    }
  }
}

// 4 : imports circulaires dans lib/.
const libFiles = [...graph.keys()].filter((file) => layerOf(file).startsWith('lib'));
const state = new Map();
const cycles = new Set();
function visit(file, trail) {
  state.set(file, 'open');
  for (const next of graph.get(file) ?? []) {
    if (!layerOf(next).startsWith('lib')) continue;
    if (state.get(next) === 'open') cycles.add([...trail.slice(trail.indexOf(next)), next].map(short).join(' → '));
    else if (!state.has(next)) visit(next, [...trail, next]);
  }
  state.set(file, 'done');
}
for (const file of libFiles) if (!state.has(file)) visit(file, [file]);
for (const cycle of cycles) problems.push(`Import circulaire : ${cycle}.`);

if (problems.length) {
  console.error(`[architecture] ${problems.length} infraction(s) aux règles du site (site/CLAUDE.md, « Architecture ») :`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`[architecture] couches, points d'entrée, tailles et briques communes respectés (${all.length} fichiers)`);
