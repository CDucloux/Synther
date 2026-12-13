// Fiches son du dépôt (PDF Typst de `sheets/<machine>/`), publiées dans le site pour la visionneuse.
// Une seule source pour la liste (pages) et la copie des fichiers (intégration `sheets.mjs`).
// Nom publié = identifiant lisible + empreinte du contenu : une fiche recompilée change d'adresse,
// donc jamais d'ancienne version gardée en cache sur le téléphone.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Dossier `sheets/` à la racine du dépôt (le site se compile depuis `site/`). */
export const SHEETS_DIR = join(process.cwd(), '..', 'sheets');

/** Documents du dépôt publiés dans la même visionneuse, hors des listes de fiches (`machine: 'document'`). */
const DOCUMENTS = [
  {
    slug: 'messenger-calibration-protocol',
    file: join(process.cwd(), '..', 'knowledge', 'calibration', 'Protocole de calibration du Messenger.pdf'),
    artist: 'Moog Messenger',
    song: 'Calibration complète',
    role: 'protocole',
  },
];

/** Synthés dont on publie les fiches, dans l'ordre d'affichage. */
export const MACHINES = [
  { id: 'messenger', name: 'Moog Messenger' },
  { id: 'minilogue-xd', name: 'Korg minilogue XD' },
];

const slugify = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Toutes les fiches, puis les documents : { slug, machine, machineName, artist, song, role, source, published }.
 * `source` = chemin du PDF dans le dépôt, `published` = nom du fichier dans `sheets/` du site.
 */
export function listSheets() {
  const sheets = [];
  for (const machine of MACHINES) {
    let files = [];
    try {
      files = readdirSync(join(SHEETS_DIR, machine.id)).filter((file) => file.endsWith('.pdf'));
    } catch {
      continue;
    }
    for (const file of files.sort((a, b) => a.localeCompare(b, 'fr'))) {
      // « [Artiste] Morceau (Rôle).pdf »
      const match = /^\[(.+?)\]\s*(.+?)\s*\((.+)\)\.pdf$/.exec(file);
      if (!match) continue;
      const [, artist, song, role] = match;
      const source = join(SHEETS_DIR, machine.id, file);
      const slug = slugify(`${artist}-${song}-${role}-${machine.id}`);
      const hash = createHash('sha256').update(readFileSync(source)).digest('hex').slice(0, 8);
      sheets.push({ slug, machine: machine.id, machineName: machine.name, artist, song, role, source, published: `${slug}.${hash}.pdf` });
    }
  }
  for (const document of DOCUMENTS) {
    let content;
    try {
      content = readFileSync(document.file);
    } catch {
      continue;
    }
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 8);
    const { slug, artist, song, role, file } = document;
    sheets.push({ slug, machine: 'document', machineName: 'PDF', artist, song, role, source: file, published: `${slug}.${hash}.pdf` });
  }
  return sheets;
}
