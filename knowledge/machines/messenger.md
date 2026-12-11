# Moog Messenger : référence pour les fiches

Source : `manuals/moog-messenger-user-manual.pdf` (pages entre parenthèses = numéros imprimés du manuel, identiques aux pages du PDF ; sommaire p. 4). Monophonique, analogique, **aucun effet**, 32 touches (vélocité + aftertouch).
Le schéma de la fiche (`template/messenger.typ`) reprend cette liste ; les **clés YAML** sont entre parenthèses.

## Notation des boutons

Heures d'horloge : **7 = MIN** (butée gauche), **12 = midi**, **17 = MAX** (butée droite). Décimales : 10.5 = 10:30.
Bipolaires (0 à midi) : TUNE, OSC 2 FREQ, MOD AMOUNT, EG AMOUNT, LFO 1 DEPTH.

## Section par section

### LFO 1 (`lfo1`) (manuel p. 21-22)
- RATE (`rate`) : 0,05-12 Hz (CONFIG 1.4 : jusqu'à 120 Hz ou 1,2 kHz). Avec SYNC : divisions d'horloge.
- DEPTH (`depth`) : bipolaire.
- WAVESHAPE (`wave`) : `tri` · `saw` · `ramp` · `sqr`.
- DESTINATION (`dest`) : `cutoff` · `osc2_freq` · `osc1_wave` · `sub_wave`.
- SYNC (`sync`), KB RESET (`kb_reset`) : booléens. KB RESET maintenu = [LFO 1 ASSIGN] (p. 22).

### Oscillators (`osc`) (manuel p. 14-15)
- OCTAVE 1 / 2 (`oct1`, `oct2`) : `4` · `8` · `16` · `32` (pieds).
- TUNE (`tune`) : ±7 demi-tons, global (p. 14).
- WAVESHAPE 1 / 2 (`wave1`, `wave2`) : < 11 = wavefold (plus on tourne à gauche, plus ça plie) · **11 = triangle** · **12 = scie** · **≈ 13-13.5 = carré** (le manuel dit 1:00 p.15 et 1:30 p.10 : à calibrer) · → 17 = pulse jusqu'à ~2 %.
- SUB WAVE (`sub_wave`) : 7 = triangle → ≈ 10.5-11 = carré → 17 = pulse ~2 %.
- OSC 2 FREQ (`osc2_freq`) : ±7 demi-tons autour de l'OSC 1 (p. 15).
- MOD AMOUNT (`mod_amount`) : bipolaire, agit selon MOD DESTINATION.
- MOD DESTINATION (`mod_dest`) (p. 15) : `fm` (1→2 FM) · `fenv_osc2_freq` · `fenv_osc2_wave` · `fenv_sub_wave`.
  Basse FM (type DX7, retour du 2026-12-03 sur Take On Me) : OSC 1 triangle en modulateur muet (MIXER OSC 1 à 0), OSC 2 scie une octave plus haut en porteuse, MOD AMOUNT ≈ 3:00 ; le filtre fait retomber l'éclat (la FM reste fixe).
- SYNC 1→2 (`sync`).

### Mixer (`mixer`) (manuel p. 16)
`osc1`, `osc2`, `sub`, `noise`, gain unitaire propre à fond (ce mixer **ne sature pas**, contrairement au Minimoog).

### Filter (`filter`) (manuel p. 17-18)
- FB / EXT IN (`fb_ext`) : sans câble, réinjecte la sortie du mixer → saturation / grain (p. 17 ; prise EXT IN p. 13).
- CUTOFF (`cutoff`), EG AMOUNT (`eg_amount`, bipolaire), OSC 2 → CUTOFF (`osc2_cutoff`, FM de filtre), RESONANCE (`resonance`, auto-oscillation au max).
- RES BASS (`res_bass`) : garde le grave quand la résonance monte. OFF = ladder classique (le grave se creuse à mesure que la RESONANCE monte, manuel p. 18 ; tutoriel p. 12). Critère ci-dessous.
- EG AMOUNT en % : la fiche affiche sous la position un pourcentage de course bipolaire (midi = 0 %, MAX = +100 %, MIN = −100 % ; 1 h = 20 %). Ex. 2:30 = +50 %.
- KB TRACKING (`kb_tracking`) : suivi 1 V/oct (ON/OFF ; autres valeurs via [KB ASSIGN]) (p. 18).
- MODE (`mode`) : `lp4` (24 dB) · `lp2` (12 dB, « un peu plus brillant ») · `bp` (4 pôles) · `hp` (2 pôles) (p. 18).

### Régler le filtre d'une basse : CUTOFF + EG AMOUNT

Retour d'essai du 2026-10-16 (A Real Hero, Into the Void : « dull, sans profondeur »). Le tutoriel du manuel (p. 10-12) part d'un CUTOFF à 9:00, « si bas qu'on n'entend presque plus rien », et fait tout avec l'EG AMOUNT : bon pour un « plop » ou de l'acid, mais le corps de la note reste vide.

Le modèle à garder en tête :
- **CUTOFF = la position de repos** du filtre. Avec un SUSTAIN de filtre à MIN, c'est ce qu'on entend pendant presque toute la note : il fait le **corps**.
- **EG AMOUNT = de combien l'enveloppe pousse le filtre au-dessus du repos** au début de la note : il fait l'**attaque** (le « clac »). Pic ≈ CUTOFF + EG % × 10 h (hypothèse : à +100 %, l'enveloppe parcourt toute la course du CUTOFF ; à vérifier à la calibration).
- **4P = 24 dB/oct** : une octave au-dessus de la coupure, un harmonique est réduit d'environ 16 fois en amplitude. **2P = 12 dB/oct**, « un peu plus brillant » (manuel) : plus de corps à réglage égal.

Méthode (départs, à ajuster à l'oreille) :
1. Choisir d'abord le **caractère** : basse ronde et tenue, ou basse **pincée, séquencée, qui claque** (le cas le plus fréquent dans les fiches).
2. Basse ronde : CUTOFF pour le **corps** ≈ 1:00 à 2:00 (essai du 2026-10-17 : 9:00-11:00 sonnaient éteintes), EG AMOUNT +10 à +30 %.
3. **Basse pincée ou qui claque : EG AMOUNT +50 à +80 %** (2:30 à 4:00) **et CUTOFF baissé d'autant** (11:30 à 12:30). Retours répétés de l'utilisateur le 2026-12-03 (I Feel Love, A Real Hero, Take On Me) : « pas assez de dynamique avec l'enveloppe de filtre et l'EG AMOUNT, comme souvent ». L'ancienne règle (+10 à +30 % partout) donnait des basses plates : c'était une erreur systématique. Le mouvement du filtre est le son ; mesurer sur le moteur du site que la brillance monte nettement à l'attaque (vers 1 kHz) et retombe (vers 200 Hz) en 30 à 60 ms.
4. DECAY du filtre : 9:30-10:30 pour pincé, 11:00-12:00 pour une note qui « parle ».
5. SUSTAIN du filtre 7:00-9:00 : un peu d'ouverture tenue si le corps manque encore.
6. RES BASS selon le critère ci-dessous.
6. **KB TRACKING ON** par défaut dès que la ligne couvre plus d'une octave (recherche du 2026-10-18, `synthesis/08-basses.md`).
7. **Ampli** : basse ronde = SUSTAIN MAX + petite RELEASE (≈ 9:30-10:30) ; basse pincée = DECAY 12:00-1:00, SUSTAIN MIN. Pas d'ampli à SUSTAIN MIN par réflexe.
8. **FB / EXT IN ≈ 9:30-11:00** pour le gras (équivalent de l'entrée externe réinjectée du Model D) ; MIN pour une basse propre.
Blueprints complets (B1 à B7) et diagnostic : `synthesis/08-basses.md`.
Exception : basse « plop » ou acid voulue (303, Moog funk très pincé) : CUTOFF vers midi et EG +40 à +80 %. Le tutoriel du manuel (CUTOFF 9:00, EG 3:00) est un réglage de démonstration, trop fermé pour une basse de morceau.

### Critère RES BASS

**OFF par définition pour un son d'époque** (disque des années 70 et 80) : RES BASS est une compensation moderne propre au Messenger, que n'avaient pas les synthés de ces disques ; la mettre trahit le son d'origine (règle de l'utilisateur, 2026-12-09). Années 90 et après : RES BASS possible, selon les conditions ci-dessous.

**ON** si les trois conditions sont réunies :
1. la partie porte le grave du morceau (basse, sub, séquence grave) ;
2. RESONANCE ≥ 9:30 (en dessous, la perte de grave est négligeable : laisser OFF) ;
3. MODE en 4P ou 2P LOW PASS (en BP et HP, le grave est déjà coupé : sans objet).

**OFF** :
- acid / 303, « squelch » : la maigreur fait partie du caractère ;
- lead, arpège, séquence aiguë, nappe : perdre du grave dégage la place de la basse dans le mix ;
- reproduction d'un son de ladder classique dont la maigreur est entendue sur le disque.

Test à l'oreille en cas de doute (années 90 et après) : jouer la note la plus grave de la partie avec RES BASS OFF puis ON. Si elle paraît plus faible que les autres ou disparaît sous le kick : ON.

### Envelopes (`fenv`, `aenv`, `env`) (manuel p. 18-20)
- `fenv` / `aenv` : `a`, `d`, `s`, `r`.
- `env` : `multi_trig`, `f_vel`, `f_loop`, `a_vel`, `a_loop`.
- Par défaut : pas de redéclenchement en legato (comportement Minimoog) ; *MULTI-TRIG* relance les deux enveloppes (p. 19). *F ENV VEL* p. 19 ; *F ENV LOOP*, *A ENV VEL*, *A ENV LOOP* p. 20.

### Left-Hand Controller (`perf`) (manuel p. 6-7)
- GLIDE (`glide`) (p. 7) ; type de glide dans CONFIG 1.3 (p. 30).
- LFO 2 RATE (`lfo2_rate`) : triangle, 0,05-12 Hz, profondeur = molette (p. 7).
- LFO 2 DESTINATION (`lfo2_dest`) : liste parmi `pitch`, `cutoff`, `amp`.
- Molette (`mod_wheel`, en %), KB OCTAVE (`kb_octave`, −2 à +2), PITCH bend ±7 par défaut (p. 7 ; plage réglable CONFIG 1.1 et 1.2, p. 30).

## Séquenceur (YAML `sequence`)

Manuel p. 22-24 : une séquence de **64 pas** max par patch. *DIRECTION* sur SEQ, *RECORD*, jouer les notes (*HOLD* = liaison, *ADV* = silence), *RECORD* pour valider (la longueur = nombre de pas saisis), *PLAY*.
**Octave réelle** (manuel p. 6) : en 8', le premier Do du clavier (le C4 de la grille) sonne Do4, 261,63 Hz ; 16' le descend d'une octave, 32' de deux. Une basse grave saisie deux octaves au-dessus de sa hauteur réelle (Do2 saisi C4) demande donc **32'**, pas 16' (erreur corrigée le 2026-12-02 sur quatre fiches).

Une touche tenue pendant la lecture **transpose** la séquence par rapport au **C5** (p. 22) (2e Do du clavier, sans KB OCTAVE) : saisir le motif autour du C5.
SETTINGS : 3 *GATE LENGTH* (PGM 1 = 6,25 % … 8 = 50 % … 16 = 100 %), 7 *LENGTH* (p. 27), 8 *SWING*, 9 *CLOCK DIV* (p. 28) ; *NOTE PROB* / *GATE PROB* (4, 6, p. 27) pour l'aléatoire ; *PARAM RECORD* (SEQ clignotant, p. 24) mémorise un réglage de potard par pas.
Utiliser `sequence` dès qu'un son est une séquence ou un ostinato relevé (tablature, partition) : la grille remplace l'encadré « Jeu » en page 1. YAML en notation anglaise (Bb4), affichage en solfège (Si♭4), octaves numérotées comme dans le manuel (C5 = Do5 = 2e Do du clavier).

## Modulations assignables (YAML `modulations`) (manuel p. 12, puis SETTINGS 11-14 p. 29)

Une routing par source et par patch, vers n'importe quel contrôle :
LFO 1 (maintenir KB RESET), KEYBOARD (maintenir KB TRACKING), FILTER ENV (maintenir F ENV LOOP), AMP ENV (maintenir A ENV LOOP),
et via SETTINGS : KB S+H (PGM 11), VELOCITY (12), AFTERTOUCH (13), EXPRESSION (14).
Profondeur affichée sur PGM 1-16 (bipolaire : 8-9 = 0 %).

```yaml
modulations:
  - {source: aftertouch, dest: cutoff, depth: "+40 %"}
```

## Réglages SETTINGS / CONFIG utiles au son (YAML `settings`)

| Réglage | Accès | Options |
|---|---|---|
| LFO 1 FADE (p. 28) | SETTINGS → PGM 10 | < midi : fade-in jusqu'à 10 s ; > midi : fade-out |
| Pitch bend (p. 30) | CONFIG 1.1 / 1.2 | ±1 à 24 demi-tons |
| Glide Config (p. 30) | CONFIG 1.3 | PGM 1 legato glide, PGM 2 gated glide ; PGM 14 expo · 15 lin. vitesse const. · 16 lin. temps const. |
| LFO Range (p. 30) | CONFIG 1.4 | 0,05-12 Hz · 0,5-120 Hz · 5 Hz-1,2 kHz |
| Envelope Modes (p. 30) | CONFIG 1.5 | reset F ENV / A ENV, ampli cumulative |
| Note Priority (p. 30) | CONFIG 2.1 (global) | dernière · grave · aiguë |
| ARP PATTERN / OCTAVE / GATE / SWING / CLOCK DIV | SETTINGS 1, 2, 3, 8, 9 | manuel p. 25-28 |

```yaml
settings:
  - {name: "LFO 1 Fade (SETTINGS 10)", value: "fade-in ≈ 1 s (TEMPO ≈ 11:00)"}
```

## Patch init

Maintenir **PANEL** → patch initialisé (manuel p. 20 ; tutoriel « Getting started » p. 9). Les valeurs exactes de l'init usine ne sont pas toutes documentées :
la fiche affiche **tous** les contrôles (gris = valeur neutre Synther, définie dans `template/messenger.typ`).

## Inconnues à calibrer

Positions → Hz (CUTOFF, LFO RATE), → secondes (A/D/R), → cents (OSC 2 FREQ près de midi), → temps de glide. Voir `knowledge/calibration/`. Moog ne publie ni les Hz du CUTOFF ni les durées des enveloppes et du glide (vérifié le 2026-10-29) ; seuls les LFO (0,05-12 Hz) sont chiffrés : détail dans `knowledge/calibration/README.md`.
