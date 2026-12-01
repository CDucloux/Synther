// Configuration du site Synther (Astro, sortie statique pour GitHub Pages).
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import offline from './integrations/offline.mjs';
import sheets from './integrations/sheets.mjs';

export default defineConfig({
  site: 'https://cducloux.github.io',
  // Chemin = nom du dépôt GitHub (Pages le reprend tel quel, majuscules comprises) ; en local : /synther.
  base: `/${process.env.SITE_REPO ?? 'synther'}`,
  trailingSlash: 'always',
  // Pas de préchargement Astro (audit du 2026-12-01 : il téléchargeait chaque lien visible, en double
  // avec la préparation au toucher de Chrome, règles de spéculation dans Base.astro).
  // Les fiches sont copiées avant que le service worker fasse la liste des fichiers du site.
  integrations: [svelte(), mdx(), sheets(), offline()],
});
