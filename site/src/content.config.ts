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

export const collections = { lessons };
