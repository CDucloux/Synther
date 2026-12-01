// Copie les fiches PDF du dépôt dans le site (`sheets/<nom publié>`) pour la visionneuse ;
// en développement, les sert directement depuis le dépôt.
import { copyFile, mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSheets } from './sheets-list.mjs';

export default function sheets() {
  let base = '/';
  return {
    name: 'synther-sheets',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((request, response, next) => {
          const path = decodeURIComponent((request.url ?? '').split('?')[0]);
          if (!path.startsWith(`${base}sheets/`)) return next();
          const sheet = listSheets().find((item) => path.endsWith(`/${item.published}`));
          if (!sheet) return next();
          response.setHeader('Content-Type', 'application/pdf');
          createReadStream(sheet.source).pipe(response);
        });
      },
      'astro:build:done': async ({ dir }) => {
        const target = join(fileURLToPath(dir), 'sheets');
        await mkdir(target, { recursive: true });
        const list = listSheets();
        await Promise.all(list.map((sheet) => copyFile(sheet.source, join(target, sheet.published))));
        console.log(`[sheets] ${list.length} fiches PDF publiées`);
      },
    },
  };
}
