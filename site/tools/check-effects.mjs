// Contrôle « réglage en direct » (règle de l'utilisateur, imposée) : pendant la lecture, tout réglage changé
// doit s'entendre. Le piège déjà rencontré deux fois : dans un îlot Svelte,
//   $effect(() => { voice?.set(settings); });
// ne s'abonne à rien. Au premier passage `voice` est vide, `settings` n'est donc jamais lu, et l'effet
// ne repart plus jamais : on clique sur lecture, on tourne un potard, le son ne change pas.
// Règle : dans un `$effect`, les arguments d'un appel optionnel (`x?.f(…)`, `x?.(…)`) ne lisent que des
// noms déclarés plus haut dans le même effet (`const next = settings; voice?.set(next);`).
// Lancé avant chaque compilation (`npm run build`) : une infraction fait échouer la compilation.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const FOLDERS = ['src/islands', 'src/components'];
const RESERVED = new Set(['true', 'false', 'null', 'undefined', 'this', 'new', 'typeof', 'void', 'await', 'Math', 'Number', 'String', 'Array', 'Object', 'JSON']);

function files(folder) {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return files(path);
    return name.endsWith('.svelte') ? [path] : [];
  });
}

/** Texte entre la parenthèse ouvrante `open` et sa fermante. */
function balanced(source, open, left = '(', right = ')') {
  let depth = 0;
  for (let index = open; index < source.length; index++) {
    if (source[index] === left) depth++;
    else if (source[index] === right && --depth === 0) return source.slice(open + 1, index);
  }
  return source.slice(open + 1);
}

/** Noms lus par une expression (racines seulement : `next.body` donne `next`). */
function roots(expression) {
  const cleaned = expression.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '');
  const names = [];
  for (const match of cleaned.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)/g)) {
    const after = cleaned.slice(match.index + match[0].length).trimStart();
    if (after.startsWith(':') && !after.startsWith('::')) continue; // clé d'un objet littéral
    if (after.startsWith('=>')) continue; // paramètre d'une fonction fléchée
    if (!RESERVED.has(match[1])) names.push(match[1]);
  }
  return names;
}

/** Noms déclarés dans `text` (const, let, destructuration comprise). */
function declared(text) {
  const names = new Set();
  for (const match of text.matchAll(/\b(?:const|let)\s+(\{[^}]*\}|\[[^\]]*\]|[A-Za-z_$][\w$]*)/g)) {
    for (const name of match[1].match(/[A-Za-z_$][\w$]*/g) ?? []) names.add(name);
  }
  return names;
}

const problems = [];
for (const folder of FOLDERS) {
  for (const path of files(join(ROOT, folder))) {
    const source = readFileSync(path, 'utf8');
    for (const effect of source.matchAll(/\$effect(?:\.pre)?\(\s*\(\)\s*=>\s*\{/g)) {
      const start = effect.index + effect[0].length - 1;
      const body = balanced(source, start, '{', '}');
      for (const call of body.matchAll(/([A-Za-z_$][\w$]*)\?\.(?:[A-Za-z_$][\w$]*\s*)?\(/g)) {
        const args = balanced(body, call.index + call[0].length - 1);
        const known = declared(body.slice(0, call.index));
        const unread = roots(args).filter((name) => !known.has(name));
        if (unread.length) {
          const line = source.slice(0, start + call.index).split('\n').length;
          problems.push(`${relative(ROOT, path)}:${line} : « ${call[0]}${args}) » lit ${unread.join(', ')} seulement si ${call[1]} existe. Lire d'abord dans l'effet (const next = ${unread[0]};), puis ${call[1]}?.…(next).`);
        }
      }
    }
  }
}

if (problems.length) {
  console.error('Réglage en direct : un effet ne suivra pas les réglages pendant la lecture.');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log('check-effects : chaque réglage suit la lecture.');
