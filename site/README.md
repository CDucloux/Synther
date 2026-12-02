# Site Synther

Site d'apprentissage de la synthèse, de la basse et de la théorie musicale, pensé pour le téléphone.
En ligne : https://cducloux.github.io/Synther/

## Principes

- **Style Console nuit** : les valeurs viennent du design system, recopiées dans `src/styles/tokens.css`. Violet = ce que l'on touche, vert vif = ce que l'on entend.
- **Bilingue** : chaque page existe sous `/fr/` et `/en/`. Notes en convention française (La3 = 440 Hz) et anglaise (A4 = 440 Hz).
- **Sources de qualité** : chaque leçon liste ses sources dans son en-tête ; textes rédigés avec nos mots, jamais recopiés.
- **Progression** enregistrée dans le navigateur (pas de compte). Site installable et utilisable hors ligne.

## Organisation

```
src/lib/course.ts          plan du parcours : assemble les modules, navigation (prérequis, leçons rédigées)
src/lib/course/            types.ts (questions, leçons, modules), helpers.ts, un fichier de données par module (theory, synth, bass)
src/content/lessons/       texte des leçons, un fichier MDX par langue (fr/, en/)
src/lib/audio.ts           point d'entrée du moteur audio (ré-exporte audio/)
src/lib/plot.ts            briques des graphiques des cartes (axes, tracés, décibels)
src/lib/audio/             context (contexte partagé, un seul son à la fois), voice (synthé), enveloped, piano, string (corde calculée), bass (échantillons), sequence (notes et suites)
src/lib/waves.ts           formes d'onde, harmoniques, noms de notes
src/lib/progress.ts        progression enregistrée dans le navigateur
src/lib/i18n.ts            textes de l'interface FR/EN
src/components/lesson/      composants du texte des leçons (définition, tableau, encadrés, Sur ton synthé…)
src/islands/               parties interactives (Svelte) : labo, écoutes, spectre, impulsion, désaccord, question éclair, test, carte du parcours
src/pages/                 pages (Astro)
public/                    icônes, manifeste, service worker (hors ligne)
```

## Ajouter une leçon

1. Passer la leçon à `available: true` dans `src/lib/course/<module>.ts` (titre, durée, questions du test).
2. Écrire `src/content/lessons/fr/<slug>.mdx` et `src/content/lessons/en/<slug>.mdx` (sources obligatoires).

## Commandes

```bash
npm install
npm run dev       # serveur local, http://localhost:4321/Synther/
npm run build     # vérification des types puis compilation dans dist/
```

La mise en ligne est automatique à chaque push sur `main` qui touche `site/` (workflow `.github/workflows/site.yml`).
