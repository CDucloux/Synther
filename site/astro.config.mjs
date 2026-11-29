// Configuration du site Synther (Astro, sortie statique pour GitHub Pages).
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import offline from './integrations/offline.mjs';

export default defineConfig({
  site: 'https://cducloux.github.io',
  // Chemin = nom du dépôt GitHub (Pages le reprend tel quel, majuscules comprises) ; en local : /synther.
  base: `/${process.env.SITE_REPO ?? 'synther'}`,
  trailingSlash: 'always',
  // Pages chargées d'avance dès que leur lien est visible : navigation sans attente.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  integrations: [svelte(), mdx(), offline()],
});
