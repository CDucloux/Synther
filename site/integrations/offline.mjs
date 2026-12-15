// Site utilisable hors ligne (demande de l'utilisateur) : après la compilation, écrit `sw.js`, un
// service worker en deux caches (audit de lenteur du 2026-12-01 : l'ancien retéléchargeait les 17 Mo
// du site à chaque mise en ligne, en tâche de fond, pendant qu'on naviguait).
// - Socle (pages, scripts, styles, polices, icônes ; environ 5 Mo, 1 Mo compressé) : mis en cache à
//   l'installation. Chaque fichier porte une empreinte de son contenu : à une mise en ligne, un fichier
//   inchangé est recopié de l'ancien cache, seuls les fichiers modifiés sont téléchargés.
// - Sons (piano, basse ; 12 Mo) : gardés au premier usage dans un cache qui survit aux mises en ligne.
// Recherche exacte dans le cache (plus rapide que la recherche qui ignore la partie « ?… » de l'adresse).
// Seuls les lecteurs Spotify restent en ligne (service externe).
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Sous-ensembles de polices jamais affichés par le site (alphabets non latins). */
const SKIP = /(cyrillic|greek|vietnamese)/;
/**
 * Fichiers lourds gardés au premier usage, hors du socle : sons, fiches PDF (nom avec empreinte du
 * contenu) et PDF.js (la visionneuse, chargée seulement quand on ouvre une fiche).
 */
const LAZY = /^(audio\/|images\/|sheets\/|_astro\/pdf\.)/;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])),
  );
  return files.flat();
}

/** Code du service worker. `SHELL` : [adresse, empreinte] de chaque fichier du socle. */
function worker(base, version, shell) {
  return `// Généré par integrations/offline.mjs : ne pas modifier.
const BASE = ${JSON.stringify(base)};
const SHELL_CACHE = 'synther-shell-${version}';
const AUDIO_CACHE = 'synther-audio';
const SHELL = ${JSON.stringify(shell)};
const LAZY = ${LAZY.toString()};
const REV = 'x-synther-rev';

/** Copie d'un fichier avec son empreinte (pour le reconnaître à la prochaine mise en ligne). */
async function stamped(response, rev) {
  const headers = new Headers(response.headers);
  headers.set(REV, rev);
  return new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers });
}

/** Socle : fichier inchangé recopié d'un ancien cache, sinon téléchargé. Quelques requêtes à la fois. */
async function fillShell() {
  const cache = await caches.open(SHELL_CACHE);
  const old = await Promise.all(
    (await caches.keys()).filter((key) => key.startsWith('synther-') && key !== SHELL_CACHE && key !== AUDIO_CACHE).map((key) => caches.open(key)),
  );
  const queue = [...SHELL];
  async function next() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [url, rev] = item;
      if ((await cache.match(url))?.headers.get(REV) === rev) continue;
      let response = null;
      for (const previous of old) {
        const hit = await previous.match(url);
        if (hit && hit.headers.get(REV) === rev) { response = hit; break; }
      }
      if (!response) {
        const fresh = await fetch(url, { cache: 'no-cache' });
        if (!fresh.ok) throw new Error(url + ' : ' + fresh.status);
        response = await stamped(fresh, rev);
      }
      await cache.put(url, response);
    }
  }
  await Promise.all(Array.from({ length: 6 }, next));
}

/** Sons d'une ancienne version (ancien cache unique) : repris dans le cache des sons, sans téléchargement. */
async function keepOldAudio() {
  const audio = await caches.open(AUDIO_CACHE);
  for (const key of await caches.keys()) {
    if (!key.startsWith('synther-') || key.startsWith('synther-shell-') || key === AUDIO_CACHE) continue;
    const old = await caches.open(key);
    for (const request of await old.keys()) {
      if (!LAZY.test(new URL(request.url).pathname.slice(BASE.length))) continue;
      if (!(await audio.match(request))) await audio.put(request, await old.match(request));
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([fillShell(), keepOldAudio()]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('synther-') && key !== SHELL_CACHE && key !== AUDIO_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

/** Son, fiche PDF ou visionneuse : cache d'abord, sinon réseau (et on le garde). */
async function audioFile(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

/** Socle : recherche exacte ; adresse avec « ?… » : même fichier sans cette partie. */
async function shellFile(request, url) {
  const cache = await caches.open(SHELL_CACHE);
  // Sans tenir compte de « Vary » : une police demandée par la page (en-tête Origin) doit retrouver
  // celle mise en cache à l'installation (sans cet en-tête).
  const hit = (await cache.match(request, { ignoreVary: true })) || (url.search ? await cache.match(url.origin + url.pathname, { ignoreVary: true }) : undefined);
  if (hit) return hit;
  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode !== 'navigate') throw error;
    const lang = url.pathname.slice(BASE.length).startsWith('en') ? 'en' : 'fr';
    return (await cache.match(BASE + lang + '/')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  event.respondWith(LAZY.test(url.pathname.slice(BASE.length)) ? audioFile(request) : shellFile(request, url));
});
`;
}

export default function offline() {
  let base = '/';
  return {
    name: 'synther-offline',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:build:done': async ({ dir }) => {
        const root = fileURLToPath(dir);
        const files = (await walk(root)).filter((file) => !file.endsWith('sw.js') && !SKIP.test(file)).sort();
        const whole = createHash('sha256');
        const shell = [];
        let shellSize = 0;
        let audioSize = 0;
        for (const file of files) {
          const path = relative(root, file).split(sep).join('/');
          const data = await readFile(file);
          if (LAZY.test(path)) {
            audioSize += data.length;
            continue;
          }
          const rev = createHash('sha256').update(data).digest('hex').slice(0, 10);
          whole.update(path).update(rev);
          shell.push([base + path.replace(/(^|\/)index\.html$/, '$1'), rev]);
          shellSize += data.length;
        }
        const version = whole.digest('hex').slice(0, 12);
        await writeFile(join(root, 'sw.js'), worker(base, version, shell));
        console.log(
          `[offline] sw.js : socle ${shell.length} fichiers (${(shellSize / 1e6).toFixed(1)} Mo), version ${version} ; sons, fiches et visionneuse (${(audioSize / 1e6).toFixed(1)} Mo) gardés au premier usage`,
        );
      },
    },
  };
}
