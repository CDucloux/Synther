// Collection des leçons : un fichier MDX par leçon et par langue (src/content/lessons/<lang>/<slug>.mdx).
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    /** Slug de la leçon dans le plan du parcours (src/lib/course.ts). */
    lesson: z.string(),
    lang: z.enum(['fr', 'en']),
    description: z.string(),
    /** Icône de chaque section `##`, dans l'ordre (noms de Icon.svelte). */
    sections: z.array(z.string()).default([]),
    /** Sources : titre, auteur, revue ou éditeur, type (icône), ce qu'on y a pris, lien. */
    sources: z
      .array(
        z.object({
          title: z.string(),
          author: z.string().optional(),
          venue: z.string().optional(),
          kind: z.enum(['article', 'paper', 'book', 'manual', 'score', 'web']),
          note: z.string().optional(),
          url: z.string().url().optional(),
        }),
      )
      .min(1),
  }),
});

/**
 * Fiches son du dépôt (`sounds/<machine>/<id>.yaml`, validées par scripts/build.py) : la carte
 * `SheetSound` des leçons les joue avec le moteur du site. Identifiant = « messenger/i-feel-love-bass ».
 */
const sounds = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: '../sounds' }),
  schema: z.object({ synth: z.enum(['messenger', 'minilogue-xd']), title: z.string(), confidence: z.number() }).passthrough(),
});

/** Schémas des machines (`template/schema/<machine>.yaml`) : valeurs neutres et options des sélecteurs. */
const machines = defineCollection({
  loader: glob({ pattern: '*.yaml', base: '../template/schema' }),
  schema: z.object({ name: z.string() }).passthrough(),
});

export const collections = { lessons, sounds, machines };
