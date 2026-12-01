# Site Synther (site/)

Site web d'apprentissage, **pour l'utilisateur seul** (pas de public), **dans cet ordre** (demande de l'utilisateur, 2026-12-01) : théorie musicale, puis synthèse sonore analogique, puis basse électrique. L'ordre des modules = l'ordre du tableau `course` de `course.ts` (accueil, carte du parcours, numéro de module en découlent).
En ligne : https://cducloux.github.io/Synther/ (GitHub Pages, mis à jour à chaque push sur `main` qui touche `site/`). **Adresses** (demande de l'utilisateur) : **tout en anglais** (`/fr/lesson/<slug>/`, `/fr/course/<module>/`, `/fr/test/<slug>/`, slugs anglais ; seul le code langue `fr`/`en` reste), et **`synther` en minuscules** : le chemin suit le nom du dépôt GitHub, il passera à `/synther/` quand le dépôt sera renommé `synther` (à faire par l'utilisateur dans les réglages GitHub). Anciennes leçons cochées sous un slug français : reprises automatiquement (`RENAMED` dans `src/lib/progress.ts`).
**Réponses à l'utilisateur (demande de l'utilisateur)** : terminer **chaque message** par le lien du site, https://cducloux.github.io/Synther/ (et, si une page précise vient de changer, son lien direct juste avant).
Les règles du `CLAUDE.md` racine s'appliquent aussi ici : **aucun tiret quadratin ni demi-cadratin** (code, textes, commits, réponses), travail **directement sur `main`**.

## Ce que veut l'utilisateur (choix validés, ne pas changer sans demander)

- **Mobile d'abord**, qualité soignée, **zéro remplissage** (« pas d'AI slop ») : clair, concis, pédagogue. Une idée par écran, phrases courtes, pas de paragraphe creux.
- **Très interactif** : chaque notion s'**entend** (bouton d'écoute, carte interactive dans la leçon). Les cartes jouent vraiment le son (Web Audio). Plus de page ni d'onglet « Labos » (supprimés à la demande de l'utilisateur le 2026-12-01 : peu utiles en l'état) : tout l'interactif vit dans les leçons.
- **UX : l'utilisateur ne doit jamais être perdu** : carte du parcours accessible partout, prérequis affichés en tête de leçon, progression visible, une seule action principale en bas d'écran.
- **Bilingue FR/EN** avec choix de la langue sur chaque page : **liste déroulante à drapeaux** (demande de l'utilisateur, `LangSwitch.astro`), drapeaux dessinés en SVG (`Flag.astro`), **jamais d'emoji drapeau** (Windows ne les affiche pas). Notes : convention française en FR (**La3 = 440 Hz**), anglaise en EN (**A4 = 440 Hz**). Jamais mélanger.
- **Sources de haute qualité uniquement** (grille ci-dessous). Textes **rédigés avec nos mots**, jamais recopiés.
- **Style « Console nuit »** (sombre, moderne). L'utilisateur a écarté les directions rétro années 80 et ne veut **pas** de touche rétro ajoutée, **sauf le titre « Synther »** (demande de l'utilisateur, 2026-12-01 : « une police stylée rétro qui claque ») : police **Faster One** (choisie par l'utilisateur parmi 16 polices rétro ; OFL, `@fontsource/faster-one`, servie par le site, jeton `--font-brand`) en dégradé violet avec léger halo, classe `.brand`.
- Vocabulaire : définir chaque sigle à sa première apparition dans une leçon et vulgariser le jargon.
- Nom du site : **Synther** (provisoire, changeable).

## Grille de qualité des sources

| Niveau | Type | Peut fonder |
|---|---|---|
| N1 | Sources primaires, articles évalués par des pairs (AES, DAFx, ICMC, Computer Music Journal, IEEE, Music Theory Online, Popular Music), spécifications (W3C) | une affirmation technique seule |
| N2 | Ouvrages universitaires de référence (MIT Press, Springer, Pearson, OUP, livres en ligne de chercheurs) | une affirmation technique seule |
| N3 | Documentation constructeur, manuels (dossier `manuals/` du dépôt) | un fait sur un instrument précis |
| N4 | Pédagogues reconnus, presse technique de référence (Synth Secrets de Gordon Reid, Sound On Sound) | une explication ; chiffres recoupés en N1 à N3 |
| Exclu | Blogs, forums, vidéos, contenu généré ; Wikipédia = point d'entrée, jamais cité | rien |

Règles : toute affirmation chiffrée renvoie à N1-N3 ; si deux sources divergent, la page le dit ; chaque leçon liste ses sources dans son front matter (`sources`). Liste complète des sources retenues : `site/docs/cadrage.md`. Les notes `knowledge/` du dépôt (Synth Secrets notamment) sont une matière première utilisable, à recouper.

## Plan du parcours

Défini dans `src/lib/course.ts` (seule source du plan). État au 2026-11-29 : synthèse leçons 1 à 4 (cartes interactives oscillateur, filtre, enveloppe dans les leçons), théorie leçons 1 à 5 (jusqu'à « Tonalité et degrés »), basse leçons 1 à 5 (jusqu'à « Grooves rock et Motown ») rédigées ; le reste marqué `available: false`.

- **Module 2, synthèse soustractive** (6 leçons) : 1 Le son · 2 L'oscillateur · 3 Le filtre · 4 Amplificateur et enveloppe · 5 La modulation · 6 Assemblage d'un patch (à refaire sur le Moog Messenger et le Korg minilogue XD de l'utilisateur). **Refonte en cours** (demande de l'utilisateur) : module fondé sur **Synth Secrets** de Sound On Sound (63 articles, texte intégral dans `original-sources/sos/`), **approfondi**, plan proposé en 30 leçons dans `docs/cadrage.md` (à valider avant de toucher `course.ts`).
- **Son de synthé « pas cheap »** (demande de l'utilisateur) : `Voice` et `EnvelopedNote` ont une dérive lente de hauteur (quelques cents), une saturation douce après le filtre (pas sur la sinusoïde, qui reste pure) et passent par une sortie commune (`src/lib/room.ts` : garde-fou contre la saturation seulement (**pas de compression continue** : elle faisait grésiller les accords, retour de l'utilisateur), petite réverbération stéréo **légère** à quatre lignes à retard, son direct dominant ; **pas de ConvolverNode** : la convolution tournait en continu et faisait grésiller le piano et le synthé, retour de l'utilisateur).
- **Théorie au piano** (demande de l'utilisateur) : clavier, intervalles, accords, gammes et tests du module théorie jouent un **vrai piano échantillonné** (`PIANO`, `src/lib/piano.ts` : Salamander Grand Piano d'Alexander Holm, CC BY 3.0, fichiers dans `public/audio/piano/`, crédit en bas de la carte du parcours). **Clavier polyphonique** (demande de l'utilisateur) : chaque doigt tient sa note (multi-touch), on plaque des accords, relâcher étouffe la note (`holdPiano`). Le manche (`Fretboard`) garde le son de basse.
- **Module 1, théorie musicale** (8 leçons, angle rock et musique populaire, **double vue clavier + manche de basse** : composants `Keyboard` et `Fretboard`) : Notes et octaves · Intervalles · Gammes · Accords · Tonalité et degrés · Modes dans le rock · Rythme et mesure · Forme. **Extension jazz facultative** (choix de l'utilisateur, `extension: true`) : Accords de septième · Le II-V-I · Le blues jazz. **Pas de lecture de portée** (choix de l'utilisateur) : tout se montre sur clavier et manche, avec les noms des notes.
- **Module 3, basse électrique** (cadré le 2026-11-29 avec l'utilisateur) : **niveau intermédiaire** (il joue déjà : ranger, structurer, progresser, pas de cours de débutant), **basse 4 cordes** accordée Mi La Ré Sol, lignes écrites en **tablature** (`BassTab`, jamais de portée). **Exhaustif** (demande de l'utilisateur, 2026-11-29) : 55 leçons en sept parties (Les bases · Technique · L'instrument et l'ampli · Les effets · Styles et grooves · Construire et improviser · Pratique), liste dans `course.ts` (champ `part` = début d'une partie) et contenu prévu dans `docs/cadrage.md`.
- **Son de basse : une vraie basse enregistrée, jouée aux doigts** (demande de l'utilisateur, « modélisation de haute qualité », puis « bruits de doigt, de slide, de dynamique, hammer-on et pull-off ») : `src/lib/bass-samples.ts`, banque **Black And Blue Basses** de Karoryfer Samples (basse « darkblack », Washburn AB-95 à caisse creuse, pincée aux doigts, micro manche, CC0, crédit en bas de la carte du parcours). Fichiers `public/audio/bass/<midi><couche><prise>.mp3` (MIDI 28 à 62, mono 80 kb/s, 11 Mo) produits par `tools/convert_bass.py` depuis l'archive v1.002 : **4 nuances** (a p, b mp, c mf, d f) et 2 prises alternées, notes étouffées enregistrées (y p, x f), **bruits de relâcher** enregistrés (r : la main étouffe la corde, joués quand un silence suit la note, 4 dB plus doux par seconde tenue), **20 ms de bruit du doigt qui se pose** gardés avant chaque attaque (la note part 20 ms plus tôt). La banque n'a ni hammer-on, ni pull-off, ni glissé : ils sont **construits** (note d'arrivée prise après son attaque, en fondu enchaîné ; hammer-on = saut de hauteur + petit choc du doigt sur la touche, pris dans une note étouffée douce ; pull-off = un peu d'attaque gardée ; glissé = **la même corde continue de vibrer** : on garde l'enregistrement de départ, la hauteur avance **par paliers d'une case** (les frettes découpent le glissé, chaque palier arrondi en 4 ms), légère perte de volume, frottement sourd et discret seulement au-delà de 2 cases ; retour de l'utilisateur : une rampe continue avec changement d'enregistrement et souffle haché sonnait faux). Tablature : `hA7` hammer-on, `pA5` pull-off, `/A9` glissé depuis la note précédente ; ornements `G9h11`, `G11p9`, `G12/13` ; `D11\` glissé vers le grave. Force d'attaque selon la place dans la mesure → nuance enregistrée, **jamais à pleine force par défaut** (retour de l'utilisateur : au doigt on joue rarement à 100 %) : jeu courant dans la couche b (mp), premier temps de mesure dans c (mf), couche d (f) réservée aux attaques franches (force 0,9 et plus), gain global relevé pour compenser. Lecture : on attend les échantillons au premier clic (au plus 2,5 s), sinon repli sur la corde calculée. Repli : tout son de basse passe par `BASS_PLUCK` (`StringNote` de `audio.ts` : modes de la corde, point d'attaque et place du micro qui suivent la case jouée, inharmonicité, deux plans de vibration (extinction en deux temps, battements lents), variations d'attaque, hauteur un peu haute à l'attaque, étouffement qui ferme les aigus d'abord, notes étouffées en coup sourd et grave (pas de souffle aigu : sonnait comme un charleston, retour de l'utilisateur), **vrai jeu aux doigts, pas au médiator** (retour de l'utilisateur : sonnait médiator) : pulpe large d'environ 2 cm qui adoucit les modes aigus (pente douce au-delà de 900 Hz), corde lâchée en 4 ms (pas de clic), frottement d'attaque grave et discret, tonalité sans bosse de présence (2,2 kHz, Q 0,7) ; **nuances** (retour de l'utilisateur : la ligne manquait de dynamique) : force d'attaque selon la place dans la mesure (premier temps appuyé, contretemps et doubles croches plus légers ; plus doux = moins fort et plus sombre), **ornements** écrits dans la tablature (`G9h11` hammer-on, `G12/13` glissé, `D11\` glissé vers le grave en relâchant), étage « ampli » commun (haut-parleur, compression légère) ; notes précalculées dès que la tablature est visible). Jamais un oscillateur pour une ligne de basse.
- **Illustrer par de vrais morceaux** (demande de l'utilisateur) : dès qu'un son ou un jeu s'illustre, ajouter un `SongRef` (morceau où l'entendre). Artistes de l'utilisateur, à privilégier : Led Zeppelin, Joy Division, Nirvana, Muse, Rage Against the Machine, Kasabian, Queens of the Stone Age, Sister Sledge, Chic, The Killers, Digable Planets, The Strokes, Tool, MGMT, Aerosmith, Radiohead, Red Hot Chili Peppers, David Bowie, King Crimson, Franz Ferdinand, Royal Blood, Eagles, Pixies, Blur, Alice in Chains, Beastie Boys (répartition par leçon : `docs/cadrage.md`). **Lecteur Spotify intégré** (demande de l'utilisateur) : prop `spotify` = identifiant du titre (version album d'origine de préférence), **vérifié** par l'oEmbed Spotify (`https://open.spotify.com/oembed?url=https://open.spotify.com/track/<id>` : titre) et la page d'intégration (artiste) ; jamais d'identifiant inventé. **Carte sobre** (demande de l'utilisateur) : pas de titre « À écouter », pas de lien YouTube, une seule phrase courte au-dessus du lecteur (musicien · moment en petit). Ce qu'on dit du jeu ou du matériel vient d'une source citée (interview, transcription, manuel) ; un moment précis (« 0:45 ») seulement s'il est vérifié, sinon « intro », « refrain ».
- **Accès libre** (demande de l'utilisateur) : toute leçon rédigée s'ouvre à tout moment depuis la carte ; les prérequis (`requires` dans `course.ts`, tous modules) sont indicatifs.
- **Tablatures = vraies lignes de morceaux d'abord** (demande de l'utilisateur) : chaque `BassTab` qui illustre une notion reprend, quand c'est possible, un court extrait (1 à 4 mesures) d'une ligne réelle, de préférence des artistes ci-dessus, **d'après une transcription publiée et citée** (bonedo.de « Das Bassriff der Woche » / « Play-Alike » : PDF en notes et TAB, à lire en image ; jamais de mémoire, jamais d'une source refusée). **Titre court** (demande de l'utilisateur : pas de remplissage) : « Artiste, « Morceau » » seulement, sans partie ni « transcription X » ni « comme le disque » (la source est dans le front matter, le cadenas dit que le tempo est celui du disque) ; prop `locked` et `bpm` = tempo d'origine sourcé (tempo non modifiable). À défaut, exercice original : titre court qui dit ce qu'on travaille, sans mention « (exercice original) », tempo réglable en direct.
- **Notation de `BassTab`** (demande de l'utilisateur) : chiffrage de la mesure (prop `meter`, 4/4 par défaut) en tête, barres de mesure, et **rythme sous la tablature** comme sur les tablatures imprimées (`src/lib/rhythm.ts` : hampes, ligatures par temps, points, crochets, silences ; note qui franchit un temps découpée en valeurs liées, case répétée entre parenthèses).
- **Contrôles de `BassTab`** (demande de l'utilisateur) : métronome **coupé au départ** ; tempo en pastille compacte « − 96 BPM + » (appui long pour défiler ; cadenas et tempo seul si `locked`) ; « En boucle » et « Métronome » en petites bascules discrètes, icône seule (libellé en infobulle et `aria-label`), sur la même ligne que le tempo ; boucle **sans aucun trou** (passage suivant programmé sur l'horloge audio avant la fin du précédent) ; un changement de tempo ou de métronome s'applique **tout de suite** pendant la lecture (reprise au pas suivant).
- Grave et haut-parleur de téléphone : le rappeler (casque) dans les leçons de basse.
- **Hors ligne** (demande de l'utilisateur) : tout le site marche sans réseau après une première visite. `integrations/offline.mjs` écrit `sw.js` à la compilation (cache de **tous** les fichiers de `dist/`, sauf polices non latines ; version = empreinte du contenu, l'ancien cache est effacé à chaque mise en ligne ; recherche en cache avec `ignoreSearch` et `ignoreVary`). Enregistré dans `Base.astro` en production seulement ; classe `offline` sur `<html>` hors ligne (les lecteurs Spotify sont alors masqués). Ne rien charger d'un autre domaine (polices, scripts, sons : tout dans le site), sinon ça casse hors ligne. Vérifier hors ligne avec Playwright (`context.setOffline(true)`) après tout ajout de ressource.

Chaque leçon : texte court, cartes d'écoute, carte « À retenir », sources repliables, **test d'oreille** (3 questions, leçon cochée à 2/3), encadré « Sur ton synthé » quand c'est pertinent.
**Pas de texte « plat »** (choix de l'utilisateur) : chaque section porte au moins un composant (définition, tableau, chiffres clés, écoute, question éclair, astuce, formule…), voir la liste dans `site/docs/design.md`.

- **Accueil** (maquette validée par l'utilisateur le 2026-12-01, `HomeProgress.svelte`) : carte de la prochaine leçon (petit dessin du module `HomeArt.svelte` : clavier, onde ou manche ; « Commencer par les bases » ou « Reprendre », durée, nombre d'écoutes, bouton blanc), « Ton parcours » (trois étapes reliées, anneau de progression autour du numéro, prochaine leçon), puis **échauffement d'oreille** (`HomeWarmup.svelte` : une question tirée des tests des leçons terminées, réponse sur place, « Une autre » ; lecture partagée avec le test dans `src/lib/ear.ts`). Pas de salutation, de série de jours ni de badge. Visiteur avec progression : l'accueil reste masqué le temps de la lire (classe `returning` posée avant le rendu), pour ne pas changer sous les yeux.
- **Pas de saut au chargement** (retour de l'utilisateur : la police changeait puis tout se recalait) : polices (jeu latin) déclarées dans `Base.astro`, **préchargées** et en `font-display: block`, pas d'import CSS Fontsource (qui met `swap`). Vérifier tout changement de l'accueil ou des polices en mesurant le décalage (`layout-shift`, Playwright) : il doit rester à 0.

## Design : Console nuit

Valeurs dans `src/styles/tokens.css` (copie du design system), règles complètes dans `site/docs/design.md`. L'essentiel :
- **Violet `--accent` = ce que l'on touche** (boutons, progression, curseurs, état choisi). **Vert `--signal` = ce que l'on entend** (tracés, spectres), jamais du texte ni un bouton.
- Fond `--bg-0`, cartes `--surface-1`, pistes `--surface-2`, filets `--border`. Surface inversée (fond `--ink`) réservée au bouton d'action principal.
- **Page de leçon (maquettes validées le 2026-11-29)** : en-tête collant (section en cours, progression de lecture, sommaire en volet), pastilles et « Dans cette leçon » en tête, **icône devant chaque titre de section**, **« À retenir » = piste A** (carte sombre, bandeau violet, idées cochées), composants MDX listés dans `site/docs/design.md`. **Beaucoup d'icônes** partout (choix de l'utilisateur).
- Manrope pour le texte, IBM Plex Mono pour les mesures seulement (« La1 · 110 Hz »).
- Cibles tactiles ≥ 44 px, contraste texte ≥ 4,5:1, icônes au trait (composant `Icon.svelte`), **jamais d'emoji**.
- **Mouvement (choix de l'utilisateur)** : **effet ripple** au toucher sur mobile sur tous les boutons et éléments touchables, une **vraie onde** qui part du doigt et s'étend (on voit son bord avancer), **jamais d'effet « pressable »** (rien ne se resserre). **Contrôles segmentés qui glissent** (pastille `.seg__thumb`). **Animations fluides** partout (couleurs, apparitions, changement de page). Tout nouvel élément touchable prend une classe existante (`.cta`, `.row`, `.seg__item`…) ou l'attribut `data-ripple` ; rien n'apparaît ni ne change d'état sans transition. Jetons `--ease-*` / `--dur-*`, code dans `src/lib/motion.ts` ; règles dans `site/docs/design.md`, section Mouvement. Vérifier une animation en la mesurant image par image (Playwright), pas sur une capture isolée.
- Aucune couleur, taille, arrondi ou durée en dur : toujours les variables CSS de `tokens.css`. Classes communes dans `src/styles/global.css` (`.card`, `.cta`, `.seg`, `.hint`, `.takeaway`, `.row`…).

## Code

Astro 5 (pages statiques) + Svelte 5 pour les îlots interactifs + MDX pour les leçons. Détails et arborescence : `site/README.md`.
- `src/lib/course.ts` : plan, leçons, questions des tests. `src/content/lessons/{fr,en}/<slug>.mdx` : textes.
- `src/lib/audio.ts` : moteur audio (voix = un ou deux oscillateurs, onde classique ou impulsion à rapport cyclique, filtre passe-bas, amplificateur, rampes anti-clic). Tout son passe par lui.
- `src/lib/waves.ts` : formes d'onde, harmoniques, noms de notes (FR/EN). `src/lib/progress.ts` : progression (localStorage). `src/lib/i18n.ts` : textes d'interface.
- `src/components/lesson/*.astro` : composants du texte des leçons (sans JS) ; `src/lib/lesson-nav.ts` : en-tête collant de la leçon.
- `src/islands/*.svelte` : parties interactives (runes Svelte 5 : `$state`, `$props`, `$derived`). Les textes propres à un îlot y sont définis en FR et EN.
- Liens internes toujours via `href()` / `langHref()` de `src/lib/paths.ts` (préfixe = nom du dépôt : `astro.config.mjs` lit `SITE_REPO`, fourni par `.github/workflows/site.yml` ; `/synther/` en local).

## Workflows → skills

- Écrire ou réécrire une leçon → skill **site-lesson**.
- Créer ou modifier un labo interactif → skill **site-lab**.

## Vérifier avant de pousser

```bash
cd site && npm ci && npm run build      # astro check (types) puis compilation
npx astro preview --port 4321 &          # http://localhost:4321/synther/
google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=390,844 --virtual-time-budget=4000 \
  --screenshot=/tmp/page.png "http://localhost:4321/synther/fr/<page>/"   # puis regarder le PNG
grep -rnP "\x{2014}|\x{2013}" src public README.md CLAUDE.md docs || echo ok   # tirets interdits
```
Après le push : `gh run list --workflow site.yml --limit 1` doit finir en `success`.

## Références (artefacts claude.ai de l'utilisateur, hors dépôt)

- Doc de cadrage et sources : https://claude.ai/artifact/4Ysp7dcLQx1z5cKjdLmNc9 (contenu repris dans `site/docs/cadrage.md`)
- Maquettes (pages Rétro, Modernes, « Console nuit : écrans ») : https://claude.ai/artifact/LTC43CRZVeaSw7iH2Phcxk
- Design system Console nuit : https://claude.ai/artifact/SJY7cBzLQRaGqG4yqJXutC (repris dans `site/docs/design.md` et `tokens.css`)
- Maquettes de la page de leçon (validées, piste A) : https://claude.ai/artifact/JDgCHgQWstCsLpKDMqjr9v

## À faire

- [x] Leçon 2 « L'oscillateur » (Moog 1964, Puckette, Sethares, manuels).
- [x] Composants de leçon (maquettes validées, piste A pour « À retenir »).
- [x] Labo filtre (coupure, résonance, 2 ou 4 pôles) et leçon 3 « Le filtre ».
- [x] Labo enveloppe et leçon 4 « Amplificateur et enveloppe ».
- [ ] Composants du design system codés avec aperçu (aujourd'hui décrits seulement).
- [x] Module 2 : jazz en extension, pas de portée ; leçon 1 « Notes et octaves ».
- [x] Module 3 basse : cadrage (intermédiaire, 4 cordes, tablature) ; leçon 1 « Le manche, carte en main ».
- [x] Théorie 2 « Intervalles », basse 2 « Placement rythmique ».
- [x] Théorie 3 « Gammes », basse 3 « Arpèges et notes de l'accord » (îlot `ScaleView`).
- [x] Théorie 4 « Accords » (îlot `ChordView`), basse 4 « Notes de passage et approches ».
- [x] Théorie 5 « Tonalité et degrés » (ChordView à tonalités), basse 5 « Grooves rock et Motown » (liaison `~` dans BassTab).
- [x] Plan basse exhaustif (55 leçons, 7 parties, prérequis par leçon, accès libre, composant `SongRef`) et son de corde pincée (`StringNote`) pour toute la basse, tests compris.
- [x] Plans validés le 2026-11-29 : synthèse en 30 leçons d'après Synth Secrets, théorie approfondie en 36 leçons (contrepoint, harmonie et basse, rock et pop, forme, application basse et synthé), adresses en anglais.
- [x] Synthèse 1 « Le son » réécrite d'après Synth Secrets 1 (îlots `RatioListen`, `StringModes`, `HarmonicBuilder`).
- [x] Site hors ligne (service worker).
- [x] Synthèse 2 « Sons sans hauteur : modes et bruit » d'après Synth Secrets 2 et Russell (Penn State) : îlots `DrumModes`, `NoiseHit`, moteur `src/lib/percussion.ts` (modes et bruit filtré, aussi dans les tests : champ `hit`).
- [x] Synthèse 3 « Sources, modificateurs, contrôleurs » d'après Synth Secrets 3 et 63 : îlot `ControlLab` (source, VCA, contrôleur au choix : main, enveloppe orgue/trombone/tonnerre, LFO jusqu'à l'audible), trémolo dans les tests (champ `tremolo`).
- [x] Synthèse 4 « L'oscillateur » réécrite d'après Synth Secrets 47 (nature de l'impulsion, PWM) : îlot `PulseWidth` (24 harmoniques, arche en sinc, « scie trouée » en escalier), îlot `PwmLab` et moteur `src/lib/pwm.ts` (vraie PWM = scie moins scie retardée, ou deux scies dont l'une modulée par un LFO carré), PWM dans les tests (champ `pwm`).
- [x] Synthèse 5 « Phase et filtres » d'après Synth Secrets 4 : îlots `PhaseMix` (onde + copie décalée, sinus ou scie), `CombLab` (filtre en peigne, bruit ou scie), `FilterPhase` (carré dans un filtre RC, avec ou sans déphasage), moteur `src/lib/phase.ts`, tests « avant / après » (champ `mix`).
- [ ] Synthèse : réécrire en profondeur Le filtre (à découper : phase, pentes, coupure et résonance), Amplificateur et enveloppe (à découper : enveloppes, au-delà de l'ADSR, VCA), puis la suite du plan.
- [ ] Théorie : îlot « deux voix » (deux lignes superposées, intervalles et mouvements nommés, piano et basse) pour la partie contrepoint.
- [ ] **Fiches son dans le site** (demande de l'utilisateur, à terme) : afficher les PDF de `sheets/` (fiches Messenger et minilogue XD du dépôt) dans une visionneuse intégrée, pour reproduire les patchs depuis le site (copie des PDF dans le site à la compilation, liste générée depuis les YAML de `sounds/`, liens depuis les leçons « Imiter des instruments » et « Penser un patch »).
- [x] Basse 6 « Main gauche : doigtés et déplacements » (position, un doigt par case, largeur des cases calculée pour 864 mm, indépendance des doigts d'après Häger-Ross et Schieber 2000, couplet de « Ramble On » d'après bonedo).
