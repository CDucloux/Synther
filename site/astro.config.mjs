// Configuration du site Synther (Astro, sortie statique pour GitHub Pages).
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://cducloux.github.io',
  base: '/Synther',
  trailingSlash: 'always',
  integrations: [svelte(), mdx()],
});
