# Console nuit : charte du site

Repris du design system « Console nuit » (claude.ai, 2026-11-29). Les valeurs vivent dans `src/styles/tokens.css` ; ce fichier dit comment les utiliser.

## Contenu et ton

- **Clair, concis, pédagogue.** Une idée par écran. Pas de paragraphe de remplissage. Phrases de moins de 25 mots.
- **Tutoiement**, ton direct : « Change d'onde : écoute, et regarde ses harmoniques. »
- **Chaque sigle est défini** à sa première apparition, le jargon expliqué en mots simples.
- **Bilingue FR / EN.** Notes en noms latins en français (Do, Ré, La3 = 440 Hz), en lettres en anglais (A4 = 440 Hz).
- **Chaque notion s'entend** : un bouton d'écoute ou un labo par leçon.
- **Sources visibles** en bas de leçon, repliées par défaut.
- Pas d'emoji, pas de points d'exclamation à la chaîne.

## Couleurs : deux rôles à ne pas mélanger

| Variable | Valeur | Usage |
|---|---|---|
| `--bg-0` | #0E0F12 | fond de page (thème sombre unique) |
| `--surface-1` | #17191E | cartes, boutons d'icône |
| `--surface-2` | #23262D | pistes des contrôles segmentés, badges de mesure |
| `--border` | #262A31 | filets, pistes de progression, harmoniques éteintes |
| `--ink` | #F2F3F5 | titres ; fond des surfaces inversées |
| `--ink-2` | #DCDFE4 | texte courant des leçons |
| `--muted` | #9097A3 | texte secondaire (6:1 sur le fond) |
| `--ink-inverse` | #17191E | texte sur surface inversée |
| `--ink-inverse-2` | #2A2E36 | texte courant sur surface inversée (définitions) |
| `--muted-inverse` | #4A4F59 | texte secondaire sur surface inversée |
| `--accent` | #8B7CFF | **ce que l'on touche** : boutons, progression, curseur, état choisi |
| `--accent-ink` | #0E0F12 | texte sur `--accent` |
| `--accent-deep` | #5B4BD6 | accent sur surface inversée (libellé « À RETENIR ») |
| `--signal` | #C6F432 | **ce que l'on entend** : tracés, harmoniques allumées ; jamais texte ni bouton |
| `--hint-bg` / `--hint-ink` | #1E1B33 / #D9D4FF | cartes d'explication |

Surface inversée (fond `--ink`) réservée à deux usages : le bouton « Continuer » et la carte « À retenir ».

## Typographie

- **Manrope** : `display` 44/44 700 (titre de leçon), `title` 28/32 700, `headline` 17/24 600, `body` 16/25, `body-s` 14/20, `caption` 13/18 600.
- **IBM Plex Mono** : mesures seulement, `readout` 12/16 (« La1 · 110 Hz »), `micro` 10/12 (numéros d'harmoniques).

## Mise en page

- Écran mobile, contenu limité à 560 px de large, marges 20 px, écart vertical 12 px entre blocs.
- Cartes `--surface-1`, coins 14 px, marge intérieure 16 px. Pas d'ombre, pas de dégradé.
- Une action principale par écran, en bas, pleine largeur, 56 px de haut, coins 16 px.
- Arrondis : 9 px (segment choisi), 12 px (boutons d'icône, pistes), 14 px (cartes), 16 px (gros bouton), 999 px (bouton d'écoute rond).

## Composants (classes de `global.css`, îlots Svelte)

- **Barre du haut** (`.topbar`) : bouton d'icône 44 × 44 à gauche (carte du parcours, retour ou fermer), titre ou position « 1 / 6 » au centre, choix de la langue à droite (`LangSwitch.astro` : liste déroulante, drapeaux SVG de `Flag.astro`, jamais d'emoji ; se ferme au clic dehors et à Échap).
- **Barre de navigation du bas** (`TabBar.astro`) : Accueil, Parcours ; sur les écrans principaux seulement, pas dans une leçon ou un test (plus d'onglet Labos, supprimé à la demande de l'utilisateur).
- **Progression** (`.progress`) : piste 4 px, remplissage `--accent`.
- **Contrôle segmenté** (`.seg`, `.seg--large`) : segments de 44 px, choisi en `--surface-1`.
- **Bouton d'écoute** (`.play`) : disque `--accent` de 52 px (64 px dans un test).
- **Carte d'écoute** (`ListenCard.svelte`), **oscilloscope** et **spectre** (`OscLab.svelte`), **carte d'explication** (`.hint`), **sources repliables** (`.sources`, icône livre), **lignes de liste** (`.row`, `.row--soon` en pointillés pour « À venir »).

### Page de leçon (maquettes validées par l'utilisateur le 2026-11-29 : https://claude.ai/artifact/JDgCHgQWstCsLpKDMqjr9v)

- **En-tête collant** (`.lesson-bar`, script `src/lib/lesson-nav.ts`) : en haut de page, module et « Leçon 2 / 6 » ; une fois le titre passé, fond vitré, titre de la leçon et **section en cours** (icône, nom, « 2 / 5 »), barre de **progression de lecture** (3 px, `--accent`), bouton **sommaire** qui ouvre un volet glissant du bas (`<dialog class="sheet">`).
- **Héros** : pastille d'icône du module, titre, sous-titre, **pastilles** (`.pill` : durée, nombre d'écoutes, prérequis), carte **« Dans cette leçon »** (`.toc`, une ligne par section avec son icône).
- **Titres de section** (`.section-title`) : pastille d'icône (`.chip-icon`, violet sur `--hint-bg`) devant chaque `##`. Icônes dans le front matter `sections` du MDX, une par `##`, dans l'ordre (la compilation échoue sinon).
- **Fin de leçon** : « À retenir », sources, « Et maintenant » (leçon suivante), puis le bouton « Faire le test d'oreille » (surface inversée, icône casque, nombre de questions).
- **Plus d'icônes partout** (choix de l'utilisateur) : chaque encadré, chaque carte, chaque ligne a sa pastille d'icône au trait (`Icon.svelte`).

### Composants du texte des leçons (MDX)

| Composant | Rôle | Usage |
|---|---|---|
| `Takeaway.astro` | **À retenir, piste A** : carte sombre, bandeau violet (icône marque-page), idées en liste cochée, « 3 idées » | liste Markdown `- idée` à l'intérieur, trois idées au plus |
| `lesson/Term.astro` | Définition, carte claire (choisie le 2026-12-06) : étiquette, terme en grand, précision entre parenthèses du terme affichée à côté en petit, unité, une ou deux phrases | `<Term lang term unit>` |
| `lesson/Table.astro` + `lesson/Wave.astro` | Tableau titré (tableau Markdown dedans) ; petit tracé d'onde vert dans une cellule | `<Table title icon>` ligne vide, tableau, ligne vide |
| `lesson/Stats.astro` | Chiffres clés (2 ou 3) | `items={[{ value, label }]}` |
| `lesson/SongRef.astro` | Morceau de référence, carte sobre : ligne musicien · moment, une seule phrase sourcée (slot), puis lecteur Spotify intégré si `spotify` (identifiant vérifié par oEmbed ; chargé tout seul quand la carte approche de l'écran, sans bouton, demande de l'utilisateur du 2026-12-06), sinon lien de recherche Spotify ; ni titre « À écouter », ni lien YouTube (choix de l'utilisateur) | `artist`, `title`, `year`, `player`, `at`, `spotify` |
| `lesson/Callout.astro` | Astuce (violet, ampoule) ou Piège courant (neutre, filet, triangle) | `kind="tip" \| "warning"` |
| `lesson/Formula.astro` | Formule écrite en **Typst** (prop `math`, mode mathématique, `hl(…)` = partie en violet ; demande de l'utilisateur, 2026-12-07), compilée en SVG à la compilation (`lib/typst-math.ts`), police mathématique New Computer Modern ; le contenu entre les balises = version texte lue par les lecteurs d'écran ; légende | `\\` pour passer à la ligne : une ligne tient en 318 px (carte à 390 px de large), sinon la formule rétrécit ; vérifier le rendu à 390 px (rien de rogné en haut, en bas ni sur les côtés) |
| `lesson/OnYourSynth.astro` | Sur ton synthé : onglets Messenger / minilogue XD (pastille qui glisse, sans JS), étapes numérotées, contrôles en `code` | `<div slot="messenger">` et `<div slot="xd">` |
| `OctaveLadder.svelte` | Échelle d'octaves à écouter | `client:visible`, `freqs`, `badge` |
| `Spectrum.svelte` | Harmoniques de 2 à 4 ondes, bascule, écoute | `waves={[…]}` |
| `PulseWidth.svelte` | Largeur d'impulsion : curseur, tracé, harmoniques qui s'éteignent | leçon 2 |
| `DetuneCard.svelte` | Deux oscillateurs désaccordés : écart, cents, battements/s, courbe de volume | leçon 2 |
| `QuickCheck.svelte` | Question éclair dans le texte, explication après le choix | `question options answer explain mono` |
| `Keyboard.svelte` | Clavier jouable (une octave ou plus), notes repérées en violet, nom et fréquence de la note jouée | `from` (MIDI, 60 = Do3 / C4), `span`, `marks`, `labels`, `flats` |
| `Fretboard.svelte` | Manche de basse 4 cordes **vertical** (tient sur un téléphone), cases aux proportions réelles, repères violets, cases jouables | `marks={[{ string, fret, label? }]}`, `pitchClasses`, `names`, `frets` |
| `BassTab.svelte` | Ligne de basse en tablature, jouable : chiffrage, barres de mesure, rythme sous la tablature (`lib/rhythm.ts`), tempo en pastille « − BPM + » (figé si `locked`), bascules boucle et métronome, curseur de lecture | `tab="E3 D5 - A3."` (corde + case, `-` silence, `.` note étouffée, affichée « x »), `bpm` (multiple de 5), `perBeat`, `gate` (0,9 lié, 0,35 piqué), `click`, `locked`, `meter` (`[4, 4]` par défaut) |
| `IntervalView.svelte` | Explorateur d'intervalles : 13 pastilles (Uni à 8ve), écoute l'une après l'autre ou ensemble, double vue clavier + forme sur le manche | `choices`, `start` (demi-tons) |
| `Subdivision.svelte` | Labo de subdivision : 4 temps en noires, croches, doubles ou triolets, métronome, grille qui s'allume, tempo | `divisions`, `bpm` |
| `ScaleView.svelte` | Explorateur de gammes (majeure, mineure naturelle, pentatonique mineure) ou d'arpèges (majeur, mineur, diminué) depuis Do : degrés qui s'allument à l'écoute, écarts T / ½, clavier + une position de main sur le manche | `kind` (`scales` ou `triads`), `start`, `bass` (son de basse) |
| `FilterLab.svelte` | Carte filtre de la leçon : dent de scie à 110 Hz dans un passe-bas 2 ou 4 pôles, coupure et résonance ; réponse calculée par le navigateur (`src/lib/filter.ts`), harmoniques atténuées, son en direct | `cutoff`, `resonance` (0 à 1), `poles` |
| `ChordView.svelte` | Accords de Do majeur : un bouton par degré (I à vii°, ♭VII en option), accord plaqué puis arpégé, clavier + forme sur le manche | `rock` (ajoute ♭VII), `tonics` (tonalités proposées, classes de hauteur) |
| `EnvLab.svelte` | Carte enveloppe de la leçon : ADSR réglable vers le volume ou le filtre, préréglages, bouton à maintenir (gate), courbe jouée et point qui la suit (`src/lib/envelope.ts`, `EnvelopedNote` dans `audio.ts`) | `target` (`amp` ou `cutoff`), `preset` |
| `lesson/Exercise.astro` | Exercice pratique (à la basse, au clavier) : icône, titre, étapes numérotées | liste numérotée Markdown dedans |

Dans le texte : listes numérotées = étapes (cercles violets), `code` = nom de contrôle d'un synthé (pastille à chasse fixe).

## Mouvement (choix de l'utilisateur)

Toute interaction répond au doigt, et tout changement d'état est animé avec fluidité. Jetons dans `tokens.css` (`--ease-*`, `--dur-*`, `--ripple-*`), code dans `src/lib/motion.ts` et la section « Mouvement » de `global.css`.

- **Ripple sur mobile, une vraie onde** (toucher et stylet, pas la souris) : un disque part du point touché et s'étend progressivement sur tout l'élément (`--dur-ripple`, courbe décélérée `--ease-ripple`) ; on doit voir son bord avancer. Il s'efface au lever du doigt, jamais avant la moitié de l'expansion (un toucher bref reste visible), en `--dur-ripple-fade`. Clair (`--ripple-light`) sur surface sombre, sombre (`--ripple-dark`) sur surface claire ou violette. Branché par délégation dans `Base.astro` : marche aussi sur les îlots, sans code dans chaque composant.
- **Pas d'effet « pressable »** (refusé par l'utilisateur) : l'élément ne se resserre pas, ne grossit pas au toucher. Seule l'onde répond au doigt.
- Reçoivent le ripple : `.cta`, `.play`, `a.row`, `.seg__item`, `.icon-btn`, `.resume`, `.choice`, liens de la barre du bas, `.sources summary`. **Tout nouvel élément touchable** utilise l'une de ces classes ou porte l'attribut `data-ripple` (et se voit ajouté à la liste de `global.css` s'il a besoin d'une couleur de ripple sombre).
- **Contrôles segmentés qui glissent** : le fond du segment choisi est une pastille (`<span class="seg__thumb">`, premier enfant du `.seg`) qui glisse d'une valeur à l'autre (`--dur-slide`). Le `.seg` porte `--seg-count` (nombre de segments) et `--seg-index` (segment choisi). Tout nouveau contrôle segmenté suit ce modèle.
- **Transitions** : jamais de changement d'état sec. Couleurs et bordures en `--dur-base` `--ease-out` ; progressions et barres d'harmoniques en `--dur-slow` ; ce qui apparaît (explication, résultat) monte de 8 px en fondu (`rise()` de `motion.ts` avec `in:fly`).
- **Pages** : changement de page **quasi instantané** (retour de l'utilisateur : le fondu enchaîné de 300 ms donnait du lag) : transition de vue entre documents, sans routeur JS, l'ancienne page disparaît aussitôt et la nouvelle apparaît en 100 ms (`--dur-instant`), barre du bas fixe. Page suivante **préparée d'avance** (règles de spéculation `prerender` et `prefetch`, `moderate`, dans `Base.astro` : au survol ou au toucher d'un lien) ; **pas de préchargement Astro** (il téléchargeait chaque lien visible, en double). Pas de fondu d'apparition sur l'accueil. La règle `@view-transition` est **en ligne dans le `<head>` de `Base.astro`** : placée dans `global.css`, elle arrive trop tard et le navigateur saute souvent la transition.
- **Navigation rapide** : pages préchargées dès que leur lien est visible (`prefetch` dans `astro.config.mjs`), polices servies par le site (`@fontsource`, pas de Google Fonts), service worker avec préchargement des navigations et fichiers `/_astro/` servis depuis sa copie.
- Durées en JS : toujours `duration()` de `motion.ts`, qui gère `ms` et `s` (la minification réécrit `600ms` en `.6s` ; un `parseFloat` seul donnait 0,6 ms et annulait toutes les animations JS).
- N'animer que `transform`, `opacity` et les couleurs (fluide à 60 im/s) ; jamais `top`, `left`, `margin`. Hauteur seulement pour les barres et le dépliage des sources.
- Durées en jetons seulement, jamais en dur. `prefers-reduced-motion` : durées à 0, pas de ripple ni de fondu de page (déjà géré par les jetons).

## Accessibilité

- Cibles tactiles ≥ 44 px ; texte ≥ 4,5:1.
- `--signal` ne porte jamais seul une information : un tracé a toujours son libellé et sa mesure en texte.
- Boutons d'icône avec `aria-label` ; segments avec `aria-pressed` ; page courante de la navigation avec `aria-current`.
- Pas de son sur iPhone en mode silencieux : le rappeler près des cartes interactives (`soundNote`).
