# Korg minilogue XD : référence pour les fiches

Source : `manuals/minilogue-xd-user-manual.pdf` (pages entre parenthèses = numéros imprimés, identiques aux pages du PDF ; sommaire p. 2 ; p. 5 façade, p. 15-24 paramètres, p. 32-37 PROGRAM EDIT, p. 53-54 effets).
Polyphonique **4 voix**, 2 VCO analogiques + **MULTI ENGINE** numérique par voix, filtre passe-bas analogique, **effets** numériques (MOD, REVERB, DELAY).
Le schéma de la fiche (`template/minilogue-xd.typ`) reprend cette liste ; les **clés YAML** sont entre parenthèses.

## Notation

**Valeurs écran** du manuel (pas d'heures d'horloge) : la plupart des potards vont de **0 à 1023**.
Le dessin place l'index proportionnellement à la valeur.

## Master / Voice Mode (`voice`) (manuel p. 15-16)

- VOICE MODE TYPE (`mode`) : `poly` · `unison` · `chord` · `arp` (ARP/LATCH).
- VOICE MODE DEPTH (`depth`, 0-1023), effet selon le mode :
  - POLY : 0 = POLY, au-delà = DUO (2 voix empilées, plus de detune en tournant).
  - UNISON : detune 0 à 50 cents (la fiche calcule l'affichage : 1023 = 50 C).
  - CHORD : Mono, 5th, sus2, m, Maj, sus4, m7, 7, 7sus4, Maj7, aug, dim, m7♭5, mMaj7, Maj7♭5.
  - ARP : MANUAL 1-2, RISE 1-2, FALL 1-2, RISE FALL 1-2, POLY 1-2, RANDOM 1-3.
  - Pour CHORD et ARP, écrire l'affichage dans `depth_label` (ex. `depth_label: Maj7`).
- PORTAMENTO (`portamento`, 0-127, p. 15). Mode Auto/On dans PROGRAM EDIT bouton 9 (p. 35).
- OCTAVE clavier (`octave`, -2 à +2). TEMPO (`tempo`, 56-240 BPM, sert aussi à l'arpégiateur et au LFO en BPM).

## VCO 1 / VCO 2 (`vco1`, `vco2`) (manuel p. 16-17)

- WAVE (`wave`) : `sqr` · `tri` · `saw`.
- OCTAVE (`octave`) : `16` · `8` · `4` · `2`.
- PITCH (`pitch`) : -1200 à +1200 cents (pas d'1 cent).
- SHAPE (`shape`, 0-1023) : complexité de la forme, ou largeur d'impulsion pour le carré.
- VCO 2 seulement : SYNC (`sync`), RING (`ring`, ring mod par le VCO 1), CROSS MOD DEPTH (`cross_mod`, 0-1023, FM du VCO 1 vers la hauteur du VCO 2) (p. 17).

## Multi Engine (`multi`) (manuel p. 17-20 ; NOISE p. 18, VPM p. 19-20)

- NOISE / VPM / USR (`engine`) : `noise` · `vpm` · `usr`.
- TYPE (`type`, texte de l'écran) :
  - NOISE : High (passe-haut), Low (passe-bas), Peak (passe-bande), Decim (décimateur).
  - VPM : Sin1-4, Saw1-2, Squ1-2, Fat1-2, Air1-2, Decay1-2, Creep, Throat.
  - USR : oscillateurs utilisateur (logue SDK).
- SHAPE (`shape`, 0-1023) : NOISE = cutoff / bande / taux ; VPM = MOD DEPTH (SHIFT + SHAPE = RATIO OFFSET).
- Réglages VPM fins : PROGRAM EDIT bouton 10, p. 36 (Feedback, Noise Depth, Shape Mod Int, Mod Attack, Mod Decay, Mod Key Track).
- Octave et routage (Pre/Post VCF) du MULTI : PROGRAM EDIT bouton 9 (p. 35).

### FM sur le XD (demande de l'utilisateur, 2026-12-16)

Ce que le XD fait bien (points de départ, déduits du manuel et du principe de la FM, pas des préréglages publiés) :
- **Cloche, son métallique** : CROSS MOD DEPTH haut, VCO 2 seul au mixeur, PITCH du VCO 2 hors des intervalles simples (rapport non entier) ; ou VPM Creep / Throat. Le RATIO OFFSET du VPM ne propose que des rapports simples (1:4, 1:2, 1:1, 2:1… p. 20) : pas de rapport non entier par lui.
- **Frappe qui s'éteint** : VPM Decay1 / Decay2, Mod Decay court (PROGRAM EDIT bouton 10, p. 36).
- **Basse FM simple** : VPM Sin1 / Sin2, RATIO OFFSET 1:1 ou 2:1, SHAPE bas à moyen, VCO en renfort à l'octave.
- **Piano électrique approché** : VPM Decay1, 1:1, SHAPE moyen, AMP EG sans sustain.
Limite : une porteuse, une modulante, une enveloppe de modulation ; un préréglage de DX7 (6 opérateurs, 32 algorithmes) ne se recopie pas.

### USR : oscillateurs utilisateur (p. 20)

16 emplacements, chargés par le logiciel **minilogue xd Sound Librarian** ; écrits avec le **logue SDK** de Korg (page SDK du minilogue xd sur korg.com, code et outils sur GitHub : https://github.com/korginc/logue-sdk, dépôt trouvé par l'utilisateur le 2026-12-16). Korg laisse les développeurs les diffuser eux-mêmes (sites, forums, GitHub) et liste des oscillateurs tiers sur la page « Librarian & custom content » du minilogue xd. Index officiel des oscillateurs (branche gh-pages du dépôt, page https://korginc.github.io/logue-sdk/unit-index/osc/, mis à jour le 2025-02-27), oscillateurs FM compatibles XD (« xd ») d'après leurs descriptions, non essayés :
- **FMxx** (Oleg Burdaev, gratuit, github.com/dukesrg/logue-osc) : série FM 6 ou 4 opérateurs, lit jusqu'à 4 banques de sons Yamaha DX7 / DX21 / DX11. Le plus proche d'un DX7.
- **Node** (Sinevibes, payant) : moteur FM 4 opérateurs.
- **fnord** (damnatron, gratuit) : FM 3 opérateurs.
- **MO2 fm** (Peter Allwin, gratuit) : mode FM de Mutable Instruments Plaits.
- **FunFM** (Eugene Chernyh, gratuit) : 2 opérateurs anti-repliement, forme variable ; **FBFM** et **FRFM** (Roll-Log Sounds, don) : FM à réinjection, rapports fractionnaires ; **Fume** (Roll-Log, payant) : 2 opérateurs à wavetable ; **FMonsta** (Dirtbox Synth, payant) ; **Two** (Tim Shoebridge, payant) : modulation de phase.

## Mixer (`mixer`) (manuel p. 20)

`vco1`, `vco2`, `multi` : 0-1023.

## Filter (`filter`) (manuel p. 21)

- CUTOFF (`cutoff`), RESONANCE (`resonance`) : 0-1023. Le manuel ne précise pas la pente du passe-bas.
- DRIVE (`drive`) : `0` · `50` · `100` (%).
- KEYTRACK (`keytrack`) : `0` · `50` · `100` (%), centré sur C4.

## Amp EG (`amp_eg`) et EG (`eg`) (manuel p. 22)

- `amp_eg` : `a`, `d`, `s`, `r` (0-1023).
- `eg` : `a`, `d` (0-1023), EG INT (`int`, -100 à +100 %), TARGET (`target`) : `pitch` (VCO 1, 2 et MULTI) · `pitch2` (VCO 2 seul) · `cutoff`.
- L'EG n'a **pas de sustain ni de release** : c'est une enveloppe AD.
- Vélocité : PROGRAM EDIT bouton 8, p. 35 (EG Velocity sur l'EG INT de cutoff, Amp Velocity).

## LFO (`lfo`) (manuel p. 23)

- WAVE (`wave`) : `sqr` · `tri` · `saw`.
- MODE (`mode`) : `one_shot` (s'arrête après une demi-période) · `normal` (0,05-28 Hz) · `bpm` (synchro tempo).
- RATE (`rate`, 0-1023). En mode BPM l'écran affiche une division (4 … 1/64) : la mettre dans `rate_label`.
- INT (`int`, 0-511 ; SHIFT + INT inverse la forme : écrire une valeur négative).
- TARGET (`target`) : `cutoff` · `shape` · `pitch`. Pour SHAPE et PITCH, l'oscillateur visé se règle dans PROGRAM EDIT bouton 7, p. 34 (LFO Target OSC : All, VCO1+2, VCO2, Multi), avec LFO Key Sync et Voice Sync.

### Projets maison à faire (demande de l'utilisateur, 2026-12-16 : quand il aura le XD sous la main)

Lu dans le dépôt korginc/logue-sdk (`platform/minilogue-xd/`) :
- Gabarits : `dummy-osc` (oscillateur), `dummy-modfx`, `dummy-delfx`, `dummy-revfx` (effets), démo `waves` (wavetable qui se transforme, tables de l'API : banques A à F de 128 points).
- Mémoire : oscillateur 32 Ko (pas de vraie mémoire audio) ; effet MOD 128 Ko de SDRAM ; effet DELAY ou REVERB 2 432 Ko de SDRAM (`userdelfx.ld`, `userrevfx.ld`), soit environ 13 s en mono ou 6,5 s en stéréo (flottants, 48 kHz). 6 paramètres réglables. Firmware 2.00 ou plus.
- Compilation : chaîne GNU Arm (`tools/gcc`) ou image Docker (`docker/`), `make` puis `make install` → `.mnlgxdunit`, chargé par le Sound Librarian.
- Idées retenues : (1) **effet granulaire** en emplacement DELAY ou REVERB (enregistre le son du XD, qui n'a pas d'entrée audio, et rejoue des grains : taille, densité, position, dispersion, transposition, gel), leçon du site `granular` ; (2) **FM 2 ou 3 opérateurs** à rapport libre (cloches que le VPM ne fait pas) ; (3) supersaw réglable ; (4) modélisation physique (Karplus-Strong, résonateurs), ondes par fonctions façon Plaits.
- Chœurs (index officiel des oscillateurs, lu le 2026-12-17, pas essayés) : **Human** (Cain Synthesizers, oscillateur de voyelles, don), **Syng** (Roll-Log Sounds, formants vocaux, payant), **VoxHumana** (Greg Vuki, preset Vox Humana du Polymoog, gratuit, github.com/vuki/VoxHumana-Minilogue-xd), **VOSIM** (Tyrannosaurus, synthèse de voix de Werner Kaegi, don) ; Vocoder de boochow : NTS-1 mkII seulement. Projet maison possible : impulsion + trois passe-bandes de formants (le moteur `site/src/lib/choir.ts`), tient dans 32 Ko ; l'ensemble vient ensuite du chorus du XD et des 4 voix.
- Non testé : rien n'est compilé ni essayé sur la machine. Pas de simulateur web pour le XD (seulement NTS-1 mkII et NTS-3).

## Effects (`mod_fx`, `reverb`, `delay`) (manuel p. 24 ; liste des types p. 53-54)

Chaque effet a : `on`, `type` (texte), `time` (0-1023, unité selon l'effet), `depth` (0-100 %). `mod_fx` a en plus `subtype`.
Sur le panneau : sélecteur DEL/REV/MOD, puis OFF/ON/SELECT (SELECT fait défiler les types ; SHIFT + SELECT les sous-types), TIME, DEPTH.

| Effet | Types |
|---|---|
| MOD (`type` / `subtype`) | Chorus : Stereo, Light, Deep, Triphase, Harmonic, Mono, Feedback, Vibrato · Ensemble : Stereo, Light, Mono · Phaser : Stereo, Fast, Orange, Small, Small Reso, Black, Formant, Twinkle · Flanger : Stereo, Light, Mono, High Sweep, Mid Sweep, Pan Sweep, Mono Sweep, Triphase |
| REVERB (`type`) | Hall, Smooth, Arena, Plate, Room, Early Ref, Space, Riser, Submarine, Horror |
| DELAY (`type`) | Stereo, Mono, Ping Pong, Hipass, Tape, One Tap, Stereo BPM, Mono BPM, Ping BPM, Hipass BPM, Tape BPM, Doubling |

SHIFT + DEPTH (DEL et REV) : balance wet/dry.

## Séquenceur (YAML `sequence`)

Manuel p. 25-27 et SEQ EDIT p. 37 (BPM bouton 5, SEQ PARAMETER bouton 6) : **16 pas** (Step Length 1-16), **polyphonique** (4 voix, donc 4 notes au plus par pas), une séquence par programme.
Saisie pas à pas : *REC* à l'arrêt, une note (ou un accord) par pas, *REST* = silence, *REST* avec une touche tenue = liaison ; puis *PLAY*.
SEQ EDIT (bouton 6) : Step Resolution (1/16 à 1/1), Swing (-75 à +75 %), Default Gate Time (0-100 %) ; BPM au bouton 5 (10-300).
**Pas de transposition au clavier** pendant la lecture (contrairement au Messenger) : la grille porte une mesure type ; pour suivre une suite d'accords, mode ARP/LATCH (tenir l'accord) ou un programme par accord.
Motion sequence (4 pistes de potards enregistrées, p. 26-27 et 38) : pas encore dessinée sur la fiche.
YAML en notation anglaise, octaves en notation standard (C4 = Do central = MIDI 60), affichage en solfège.

## PROGRAM EDIT utiles au son (YAML `settings`) (manuel p. 30-37)

| Bouton | Réglages |
|---|---|
| 4 JOYSTICK (p. 32) | X+ / X- Bend Range (Off, 1-12 notes) ; Y+ / Y- Assign (CUTOFF, LFO INT…) et Range (-100 à +100 %) |
| 6 PITCH SETTINGS (p. 33-34) | Microtuning, Scale Key, Program Tuning, Transpose |
| 7 LFO (p. 34) | LFO Target OSC, LFO Key Sync, LFO Voice Sync |
| 8 MODULATION (p. 35) | EG Velocity (0-127), Amp Velocity (0-127) |
| 9 OTHER SETTINGS (p. 35) | Multi Octave, Multi Routing (Pre/Post VCF), EG Legato, Portamento Mode (Auto/On), Portamento BPM, Program Level |
| 10 MULTI ENGINE (p. 36) | 6 paramètres VPM |
| 13 INITIALIZE (p. 37) | initialiser le programme courant |

```yaml
settings:
  - {name: "LFO Key Sync (bouton 7)", value: "On"}
```

## Programme init

Programmes **201 à 500** = programmes initialisés (p. 9), ou PROGRAM EDIT bouton 13 (p. 37). Les valeurs exactes de l'init ne sont pas listées dans le manuel :
la fiche affiche **tous** les contrôles (gris = valeur neutre Synther, définie dans `template/minilogue-xd.typ`).

## Inconnues à calibrer

Valeur → Hz (CUTOFF, LFO RATE), → secondes (EG, AMP EG), unité de TIME selon l'effet. Voir `knowledge/calibration/`.
