// Configuration du site Synther (Astro, sortie statique pour GitHub Pages).
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://cducloux.github.io',
  base: '/Synther',
  trailingSlash: 'always',
  // Pages chargées d'avance dès que leur lien est visible : navigation sans attente.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  integrations: [svelte(), mdx()],
});
