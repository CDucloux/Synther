// Site utilisable hors ligne (demande de l'utilisateur) : après la compilation, écrit `sw.js`, un
// service worker qui met en cache **tout le site** (pages, scripts, styles, polices, échantillons de
// piano) dès la première visite. Version du cache = empreinte du contenu : chaque mise en ligne
// remplace l'ancien cache. Seuls les lecteurs Spotify restent en ligne (service externe).
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Sous-ensembles de polices jamais affichés par le site (alphabets non latins). */
const SKIP = /(cyrillic|greek|vietnamese)/;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])),
  );
  return files.flat();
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
        const hash = createHash('sha256');
        const urls = [];
        for (const file of files) {
          const path = relative(root, file).split(sep).join('/');
          hash.update(path);
          hash.update(await readFile(file));
          // Pages : on met en cache l'adresse du dossier (« /fr/lesson/sound/ »), celle des liens.
          urls.push(base + path.replace(/(^|\/)index\.html$/, '$1'));
        }
        const version = hash.digest('hex').slice(0, 12);
        const source = `// Généré par integrations/offline.mjs : ne pas modifier.
const CACHE = 'synther-${version}';
const BASE = ${JSON.stringify(base)};
const URLS = ${JSON.stringify(urls)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(URLS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('synther-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Cache d'abord (tout le site y est), réseau sinon ; page inconnue hors ligne : accueil dans la langue demandée.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  event.respondWith(
    caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(
      (cached) =>
        cached ||
        fetch(request).catch(() => {
          if (request.mode !== 'navigate') return Response.error();
          const lang = url.pathname.slice(BASE.length).startsWith('en') ? 'en' : 'fr';
          return caches.match(BASE + lang + '/').then((page) => page || Response.error());
        }),
    ),
  );
});
`;
        await writeFile(join(root, 'sw.js'), source);
        const size = (await Promise.all(files.map((file) => readFile(file)))).reduce((sum, data) => sum + data.length, 0);
        console.log(`[offline] sw.js : ${urls.length} fichiers en cache (${(size / 1e6).toFixed(1)} Mo), version ${version}`);
      },
    },
  };
}
