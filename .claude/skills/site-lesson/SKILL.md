---
name: site-lesson
description: Écrire ou réécrire une leçon du site d'apprentissage Synther (site/), en FR et EN, avec sources de haute qualité, cartes d'écoute, carte À retenir et test d'oreille, puis vérifier et mettre en ligne. Utiliser dès que l'utilisateur demande « fais la leçon 2 », « écris la leçon sur le filtre », « corrige la leçon… » ou parle du contenu pédagogique du site.
---

# Écrire une leçon du site

Lire d'abord `site/CLAUDE.md` (choix de l'utilisateur, grille des sources, design) et `site/docs/cadrage.md` (sources retenues par module).


**Architecture imposée** : `site/tools/check-architecture.mjs` fait échouer la compilation si une couche importe ce qu'elle ne doit pas (îlots : `lib/audio.ts` et `lib/course.ts` seulement, jamais `lib/audio/`, `lib/course/` ni `lib/va/`), si un fichier dépasse 500 lignes, ou si un îlot recopie une brique commune (`lib/plot.ts`, classes de `global.css`). Règles : `site/CLAUDE.md`, section « Architecture ». Corriger le code, jamais le contrôle.
## 1. Situer la leçon

- Trouver la leçon dans `site/src/lib/course/<module>.ts` (`theory.ts`, `synth.ts`, `bass.ts`) (module, rang, slug, prérequis = leçon précédente).
- Relire la leçon précédente (`site/src/content/lessons/fr/<slug>.mdx`) pour la continuité : ne pas réexpliquer ce qui est acquis, s'appuyer dessus.
- Fixer **une seule idée centrale** et 3 à 5 notions au plus. Ce qui dépasse va dans une leçon suivante.

## 2. Sources (avant d'écrire une ligne)

- Partir des sources N1 et N2 de `site/docs/cadrage.md` pour le sujet ; les notes `knowledge/sources/` (Synth Secrets) et `knowledge/synthesis/` du dépôt sont une matière première à recouper.
- **Lire réellement** les passages utilisés (web, PDF de l'utilisateur dans `original-sources/`, manuels de `manuals/`). Jamais de mémoire pour un chiffre, une date, une formule.
- Toute affirmation chiffrée : au moins une source N1 à N3. Blogs, forums, vidéos : exclus. Wikipédia : point d'entrée seulement.
- Deux sources qui divergent : le dire dans le texte.
- Faits propres au Moog Messenger ou au Korg minilogue XD : manuels de `manuals/` et `knowledge/machines/`, notation du `CLAUDE.md` racine (heures d'horloge pour le Messenger, valeurs écran pour le minilogue XD).
- Dire à l'utilisateur ce que les sources ont donné, et ce qui manque.

## 3. Écrire le texte (FR puis EN)

Fichiers `site/src/content/lessons/fr/<slug>.mdx` et `site/src/content/lessons/en/<slug>.mdx`, même structure. Front matter :

```yaml
lesson: <slug>            # identique à course.ts
lang: fr                  # ou en
sections: [wave, octave]  # une icône (noms de Icon.svelte) par section « ## », dans l'ordre
description: "Une phrase : ce que la leçon apprend."
sources:                  # une entrée par source, affichée en ligne (titre, auteur · revue, note)
  - title: "Titre de l'article ou de l'ouvrage"
    author: "Auteur"      # optionnel (constructeur pour un manuel : Moog, Korg)
    venue: "Revue ou éditeur, date, partie"   # optionnel
    kind: article         # article | paper (évalué par des pairs) | book | manual | score (transcription) | web
    note: "Ce qu'on y a pris, en une ou deux lignes."   # optionnel
    url: "https://..."    # optionnel
```

Corps :
- Paragraphe d'ouverture : la notion en deux ou trois phrases, sans préambule.
- Sections `##` courtes (titres concrets, pas « Introduction »). Paragraphes de 3 phrases au plus, phrases de moins de 25 mots, tutoiement.
- Après chaque notion qui s'entend : une carte d'écoute
  `<ListenCard client:visible={{ rootMargin: '600px' }} lang="fr" label="Écoute un La3" />` (toujours avec ce `rootMargin` : l'îlot est prêt avant d'arriver à l'écran)
  (props : `wave` = `sine` | `triangle` | `square` | `sawtooth`, `freqs={[110, 220, 440]}` pour comparer). Besoin d'un autre type d'écoute (filtre, enveloppe) : créer ou étendre un îlot avec le skill **site-lab**.
- **Pas de texte plat** : chaque section a au moins un composant (liste et usage dans `site/docs/design.md`, « Composants du texte des leçons ») : `Term` (définition), `Table` + `Wave` (tableau), `Stats` (chiffres clés), `Formula`, `Callout` (astuce, piège), `QuickCheck` (question éclair), `OctaveLadder`, `Spectrum`, ou un îlot propre à la leçon. Pas deux composants identiques à la suite ; un paragraphe de texte entre deux.
- Quand c'est pertinent, une section « Sur ton synthé » avec `<OnYourSynth lang="fr" title="…">` : `<div slot="messenger">` et `<div slot="xd">` contenant chacun une liste numérotée Markdown (lignes vides autour), contrôles en `code` (positions réelles, notation du dépôt).
- Fin : `<Takeaway lang="fr">` contenant une liste Markdown de trois idées au plus (`- …`, lignes vides autour), un mot clé en gras par idée.
- Sigles définis à leur première apparition, jargon vulgarisé. Termes techniques anglais usuels jamais traduits (decay, sustain, release, gate, trigger, LFO, hard sync, ring mod, cutoff, keytrack, drive : liste dans `site/CLAUDE.md`). Aucun emoji. **Aucun tiret quadratin ni demi-cadratin.**
- Notes : La3 = 440 Hz en FR, A4 = 440 Hz en EN. Dans un tableau qui donne les deux, la colonne de l'autre langue suit (`fullName` de `src/lib/music.ts` calcule les noms).
- **Théorie** : chaque notion se voit sur clavier (`Keyboard`) **et** sur manche de basse (`Fretboard`), jamais de portée (choix de l'utilisateur). **Basse** : niveau intermédiaire, lignes en tablature (`BassTab`), exercices pratiques (`Exercise`), rappel du casque pour le grave.
- **Vraies lignes d'abord** (demande de l'utilisateur, règle complète dans `site/CLAUDE.md`) : pour chaque `BassTab`, chercher d'abord une transcription publiée d'un morceau des artistes de l'utilisateur (liste dans `site/CLAUDE.md`, répartition dans `site/docs/cadrage.md`). Piste principale : bonedo.de (« Das Bassriff der Woche », « Play-Alike » : PDF notes + TAB à télécharger, rendre en PNG avec `pdftoppm` et lire en image ; corde déduite de la hauteur sur la portée). Extrait court (1 à 4 mesures), titre court « Artiste, « Morceau » » (rien de plus), `locked`, source dans le front matter, tempo de la transcription s'il est donné. Accès refusé : ne pas contourner, chercher ailleurs. Rien trouvé : exercice original, titre court qui dit ce qu'on travaille (sans « (exercice original) »). Ajouter aussi un `SongRef` (morceau où l'entendre ; carte sobre : une phrase courte, ni titre « À écouter » ni YouTube) dès qu'un son ou un jeu s'illustre, avec `spotify="<id>"` : identifiant trouvé par recherche web (`open.spotify.com/track/...`, version album d'origine), vérifié par `curl -s "https://open.spotify.com/oembed?url=https://open.spotify.com/track/<id>"` (titre) et la page `open.spotify.com/embed/track/<id>` (artiste).
- Sources lues réellement : quand un site refuse la lecture automatique (403), chercher une autre source N1-N3, ne pas contourner le refus. Sources déjà validées par module : `site/docs/cadrage.md`.
- Imports en tête du MDX :
  ```
  import ListenCard from '../../../islands/ListenCard.svelte';
  import Takeaway from '../../../components/Takeaway.astro';
  import Term from '../../../components/lesson/Term.astro';   // etc. : seulement ceux utilisés
  ```
- Les chiffres d'un composant (Stats, Formula, Table) obéissent aux mêmes règles de sources que le texte.
- Texte **rédigé avec nos mots** : jamais de phrase recopiée d'une source (au plus une très courte citation, entre guillemets, sourcée).

## 4. Brancher la leçon dans le plan

Dans `site/src/lib/course/<module>.ts`, pour la leçon : `available: true`, `subtitle`, `minutes` (lecture + écoutes, souvent 5 à 10), `lab` si un labo existe, et `test` : **3 questions d'oreille**, explication d'une phrase qui dit pourquoi ça sonne ainsi.
- Reconnaître une onde : `{ wave, freq, explain }` (réponses = les quatre ondes).
- Autre question : `{ wave, freq, pulse?, detuneHz?, sequence?, seconds?, prompt, options: [{ fr, en }…], answer, explain }` (impulsion, désaccord, notes jouées l'une après l'autre avec `sequence` pour un intervalle ; `hz(midi)` dans `course.ts` donne la fréquence). Besoin d'un autre son (coupure de filtre, attaque d'enveloppe) : étendre le moteur et `EarQuestion` (skill **site-lab**).

## 5. Vérifier

```bash
cd site && npm run build
npx astro preview --port 4321 &
for p in fr/lesson/<slug>/ en/lesson/<slug>/ fr/test/<slug>/ fr/course/; do
  google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=390,844 --virtual-time-budget=4000 \
    --screenshot=/tmp/$(echo $p | tr / _).png "http://localhost:4321/synther/$p"
done
LC_ALL=C.UTF-8 grep -rnP "\x{2014}|\x{2013}" src || echo ok
```

Regarder les captures (lisibilité, rien de coupé, cartes d'écoute présentes). Relire les deux langues côte à côte : même contenu, même ordre.

## 6. Mettre en ligne

`git pull origin main`, commit (message en français, sans tiret long), `git push origin main`, puis `gh run list --workflow site.yml --limit 1` jusqu'à `success`. Mettre à jour la liste « À faire » de `site/CLAUDE.md`. Donner à l'utilisateur le lien de la leçon : `https://cducloux.github.io/Synther/fr/lesson/<slug>/`.
