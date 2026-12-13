---
name: site-lab
description: Créer ou modifier un labo interactif du site Synther (site/) : îlot Svelte qui joue du son avec le moteur audio maison (oscillateur, filtre, enveloppe) et montre ce qu'on entend (oscilloscope, spectre, courbe). Utiliser pour « fais le labo filtre », « ajoute une écoute de l'enveloppe à la leçon », « le curseur du labo ne marche pas ».
---

# Créer un labo interactif

Lire d'abord `site/CLAUDE.md` et `site/docs/design.md`. Modèles à suivre : `site/src/islands/FilterLab.svelte` (labo complet) et `ListenCard.svelte` (écoute insérée dans une leçon).


**Architecture imposée** : `site/tools/check-architecture.mjs` fait échouer la compilation si une couche importe ce qu'elle ne doit pas (îlots : le son par `lib/audio.ts` et le plan par `lib/course.ts`, jamais par `lib/audio/`, `lib/course/` ni `lib/va/`), si un fichier dépasse 500 lignes, ou si un îlot recopie une brique commune (`lib/plot.ts`, classes de `global.css`). Règles : `site/CLAUDE.md`, section « Architecture ». Corriger le code, jamais le contrôle.
## 1. Ce que le labo doit montrer

- **Une notion**, celle de la leçon qu'il accompagne. Deux à quatre réglages au plus (contrôle segmenté, curseur).
- Chaque réglage change **à la fois** ce qu'on entend et ce qu'on voit (tracé, spectre, courbe d'enveloppe, réponse du filtre) : l'oreille et l'œil apprennent ensemble.
- Une carte d'explication (`.hint`) dont le texte change avec le réglage : pourquoi ça sonne ainsi, en une ou deux phrases.
- Valeurs physiques justes, d'après les sources N1/N2 de `site/docs/cadrage.md` (formules de filtre, pentes en dB par octave, etc.), jamais approximées de mémoire.

## 2. Le son : toujours par le moteur

- Réglages : `site/src/components/Slider.svelte` (curseur, `bind:value`, `marks` facultatifs) ou, pour une carte qui imite une façade de synthé, une rangée `.knobs` de `Knob.svelte` (`label`, `text` = valeur affichée) ; jamais d'`<input type="range">` à nu (refusé à la compilation).
- Briques communes, à réutiliser plutôt que recopier : `site/src/lib/plot.ts` (axes logarithmique et en décibels, tracé SVG, format des décibels) et les classes `.plot`, `.plot__label`, `.control`, `.control__value`, `.row-controls`, `.toggle-pill` de `global.css` (bloc « Cartes interactives »).
- `site/src/lib/audio.ts` (point d'entrée ; code dans `site/src/lib/audio/`, un fichier par instrument ou rôle) : `startVoice({ wave, freq, cutoff, level, pulse, detuneHz })` renvoie une `Voice` (`setWave`, `setPulse`, `setFreq`, `setDetune`, `setCutoff`, `stop`) ; `pulse` = impulsion de rapport cyclique donné, `detuneHz` = second oscillateur désaccordé ; `playNote(options, durée, fin)` pour un son court. Rampes anti-clic déjà gérées.
- Besoin d'un nouveau module (enveloppe, LFO…) : l'ajouter dans `site/src/lib/audio/` (méthode de `Voice` dans `voice.ts`, ou nouveau fichier par rôle) et le réexporter par `audio.ts` ; jamais de `AudioContext` créé dans un îlot.
- Le son ne démarre qu'après un geste de l'utilisateur (bouton). Arrêter la voix dans `onDestroy`.
- Volume de sortie modeste (`level` ≈ 0,1) : l'utilisateur écoute souvent au casque.
- Garder la phrase `t(lang, 'soundNote')` (mode silencieux de l'iPhone) sous le bouton d'écoute.

## 3. L'affichage

- Tracés et spectres en `var(--signal)`, ligne zéro en `var(--border)` ; contrôles en `var(--accent)`. Aucune couleur en dur.
- Calculs partagés (forme d'onde, harmoniques, réponse d'un filtre, courbe d'enveloppe) dans `site/src/lib/` (par exemple `waves.ts`, ou un nouveau `filter.ts`), pas dans l'îlot.
- Classes existantes : `.card`, `.card__label`, `.seg seg--large`, `.hint`, `.cta cta--accent push-bottom`, `.mono` pour les mesures (« 1 200 Hz », « La1 · 110 Hz »).
- Îlot inséré dans une leçon : carte `.data-card` avec en-tête `.data-card__head` (pastille `.chip-icon` + titre `.data-card__title` + bouton `.play play--small`), note `.data-card__note` qui change avec le réglage. Modèles : `PulseWidth.svelte`, `DetuneCard.svelte`, `Spectrum.svelte`.
- Mouvement (`site/docs/design.md`, section Mouvement) : tout élément touchable reçoit le ripple, une onde visible et pas d'effet de pression (classe existante ou `data-ripple`) ; contrôle segmenté avec sa pastille `<span class="seg__thumb">` et `--seg-count` / `--seg-index` sur le `.seg`, changements d'état animés avec les jetons `--dur-*` / `--ease-*`, apparitions avec `in:fly={rise()}` de `src/lib/motion.ts`. Pas de durée en dur.
- Mesures affichées avec leur unité, en mono. Noms de notes par `noteName(freq, lang)`.
- Cibles tactiles ≥ 44 px ; `aria-pressed` sur les segments, `<label for>` sur les curseurs, `aria-live="polite"` sur la mesure qui change.
- Textes de l'îlot en FR et EN dans l'îlot (objet `{ fr, en }`), interface commune dans `src/lib/i18n.ts`.

## 4. La page

- Pas de page de labo autonome (choix de l'utilisateur) : un îlot interactif vit **dans une leçon**.
- Labo d'une leçon : renseigner `lab: '<nom>'` sur la leçon dans `site/src/lib/course/<module>.ts`.
- Un seul son à la fois : `const solo = exclusive(() => { /* arrêter le son et remettre l'affichage */ })` (de `lib/audio`) et `solo.claim()` juste avant de jouer, dans la même fonction (obligatoire : `tools/check-solo.mjs` fait échouer la compilation sinon).
- **Réglage en direct** (règle de l'utilisateur, bug déjà rencontré deux fois) : pendant la lecture, tout réglage changé s'entend, tout de suite ou à la note suivante ; jamais un réglage qui ne fait rien, ni un réglage qui coupe le son. Dans l'îlot, lire les réglages d'abord : `$effect(() => { const next = settings; voice?.set(next); })`. Écrire `voice?.set(settings)` directement ne marche pas : tant que rien ne joue, `settings` n'est pas lu, l'effet ne s'abonne à rien et ne repart jamais (`tools/check-effects.mjs` fait échouer la compilation). Côté moteur, `VaNode.set()` applique tout ce qu'on lui passe, coupure, résonance et intervalle compris. Un réglage qui ne peut pas changer en cours de son (reverb montée au départ, geste qui programme ses courbes d'avance, son joué une fois) relance la lecture avec le nouveau réglage (`untrack(restart)`), il ne l'arrête pas. Élément qui ne règle pas le son (ouvrir un volet) : `data-live="off"` avec un commentaire.
- Écoute dans une leçon : îlot léger inséré dans le MDX avec `client:visible={{ rootMargin: '600px' }}` (prêt avant d'arriver à l'écran).

## 5. Vérifier et mettre en ligne

```bash
cd site && npm run build
npx astro preview --port 4321 &
google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=390,844 --virtual-time-budget=4000 \
  --screenshot=/tmp/lab.png "http://localhost:4321/synther/fr/lesson/<slug>/"
LC_ALL=C.UTF-8 grep -rnP "\x{2014}|\x{2013}" src || echo ok
```

Puis, preview lancé, `node tools/check-live.cjs <slug>` : chaque réglage de la carte est changé pendant la lecture et doit agir (ordres nouveaux au moteur, ou spectre qui change) ; corriger tout « NON » avant de pousser.

Regarder la capture (tout tient, rien de coupé à 390 px de large). Dire à l'utilisateur ce qui n'a pas pu être testé ici (le son lui-même, le comportement au doigt), pour qu'il l'essaie sur son téléphone. Puis commit sur `main`, push, `gh run list --workflow site.yml --limit 1` jusqu'à `success`, et mettre à jour « À faire » dans `site/CLAUDE.md`.
