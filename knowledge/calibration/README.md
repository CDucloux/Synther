# Calibration : position de bouton → valeur réelle

But : passer de « cutoff assez fermé » à « CUTOFF ≈ 10:00 » avec des chiffres mesurés sur **ces** machines.
Statut (2026-12-11) : **aucune mesure faite sur les machines**. Le protocole ci-dessous attend des enregistrements du Messenger et du minilogue XD.

Ce qui existe en attendant, et ce que ça vaut :
- **Outils prêts** : `scripts/analyze.py` (notes, enveloppe, filtre, désaccord, glide, stéréo d'un extrait) et `scripts/fit.py` (calage des potards d'une fiche sur un extrait). Ils mesurent un enregistrement et règlent le **moteur du site**, pas la machine réelle (`analyse-audio.md`). La calibration devra se faire avec les mêmes outils.
- **Conversions du moteur du site** (`site/src/lib/sheet-sound.ts`) : hypothèses, **non mesurées** sur les machines. CUTOFF : 20 × 1000^x Hz (x = course du potard de 0 à 1) ; temps d'enveloppe : 0,001 + 10·x³ s (sur le XD, 470 ≈ 1 s) ; LFO : 0,05 × 240^x Hz (Messenger), 0,05 × 560^x Hz (XD). Une durée ou une fréquence citée d'après elles se dit « sur le moteur du site ».
- **Repères tirés des essais de l'utilisateur** (à l'oreille, pas des mesures) : corps d'une basse ronde du Messenger en 4P LOW PASS vers CUTOFF 1:00-2:00 ; basse pincée CUTOFF 11:30-12:30 avec EG AMOUNT +50 à +80 % ; nappe du XD, attaque *AMP EG* ≈ 470 (`retours.md`, `machines/messenger.md`).

## Ce que Moog documente (et ce qui manque)

Vérifié le 2026-10-29 dans le manuel du Messenger (texte intégral, CONFIG, MIDI, SPECIFICATIONS), le test de Sound On Sound (septembre 2025) et les fiches produit des revendeurs.

| Paramètre | Documenté | Source |
|---|---|---|
| LFO 1 et LFO 2 RATE | ≈ 0,05 Hz à ≈ 12 Hz ; CONFIG 1.4 : PGM 2 = 0,5-120 Hz, PGM 3 = 5 Hz-1,2 kHz (LFO 1) | manuel p. 7 (LFO 2), 21 (LFO 1), 30 (CONFIG 1.4) |
| Pitch bend | ±7 demi-tons par défaut, jusqu'à ±24 (CONFIG 1.1 et 1.2) | manuel p. 7, 30 |
| Hauteur de référence | OSC en 8', KB OCTAVE neutre : le Do le plus grave = C4 (≈ 261,63 Hz) ; séquence transposée par rapport au C5 | manuel p. 6, 22 |
| Glide | modes legato / gated, courbes exponentielle, linéaire vitesse constante, linéaire temps constant ; **pas de durée** | manuel p. 30 |
| Tempo | 30 à 300 BPM | manuel (MIDI) |
| Filtre | pentes : LP 24 et 12 dB/oct, BP, HP ; auto-oscillation vers 2:00 de RESONANCE (selon SOS) ; **pas de plage de CUTOFF en Hz** | manuel p. 18 ; SOS |
| Enveloppes A / D / S / R | **aucune durée publiée** | - |
| EG AMOUNT, KB TRACKING | bipolaire ; suivi 1 V/oct (0, 2/3, 1:1 en MIDI) ; **pas d'ampleur en Hz** | manuel p. 17-18 ; MIDI |
| MIDI | toutes les commandes en 14 bits (0-16383), sans unité physique | manuel (MIDI) |

Conclusion : la correspondance position → Hz du CUTOFF et position → ms des enveloppes **n'existe nulle part chez Moog** ; même publiée, elle ne donnerait pas la courbe du potard ni l'écart d'un exemplaire à l'autre (analogique). D'où la mesure ci-dessous.

## Calibration pilotée par MIDI (Messenger, 2026-12-11)

Carte « Calibrer ton Messenger » de l'onglet Fiches du site (`site/src/islands/MidiCalibration.svelte`, plan dans `site/src/lib/calibration.ts`) : le site envoie un patch complet avant chaque mesure (CC du manuel p. 35-37, potards en 14 bits, position exacte), joue la note de test par USB MIDI, et l'utilisateur enregistre AUDIO OUT d'une traite avec sa carte son (l'USB-C du Messenger ne transporte que le MIDI). Durée : 8 min 21 s.
- **Repère** : trois bips Do6 de 0,1 s, toutes les 0,5 s ; le temps 0 = attaque du premier bip.
- **Découpage** : `messenger-plan-1.json` et `messenger-plan-2.json` (version du plan, passe, chaque mesure : réglage, position, note, début, relâchement, fin, en secondes depuis le premier bip). À régénérer si `calibration.ts` change (`PLAN_VERSION`).
- **Deux passes** (plan v4, 2026-12-13) : passe 1, Messenger seul (oscillateurs, mixer, filtre sur la scie, enveloppe d'ampli, LFO, molette, glide, pieds, FM, SYNC, formes et boucle, coupure sur le filtre qui siffle seul, saturation et réinjection ; 14 min) ; passe 2, filtre seul nourri par un bruit blanc joué par Audacity dans EXT IN (FB/EXT IN à 11:00, oscillateurs coupés : coupure des quatre modes, résonance, RES BASS, KB TRACKING, EG AMOUNT, enveloppe de filtre complète, OSC 2 → CUTOFF, LFO 1 vers la coupure, FB/EXT IN ; 8 min 18 ; temps d'enveloppe et glide sur 13 positions resserrées en début de course). Passe 0 : contrôle à la main angle → valeur MIDI par la page « Brancher le Messenger ».
- **Protocole imprimable** : `Protocole de calibration du Messenger.pdf` (source `protocole-messenger.typ`, tableaux lus dans les plans JSON ; `typst compile --root . --font-path fonts`).
- **Patch de base** : OSC 1 seul en scie (WAVE 12), 8', filtre LP4 ouvert, RESONANCE 7, EG AMOUNT midi, KB TRACKING OFF, ampli en orgue (A 7, D 12, S 17, R 7), MULTI TRIG ON, rien ne module.
- **Mesures** : CUTOFF (Do2 = 65 Hz, 9 positions) · RESONANCE (CUTOFF 12, avec et sans oscillateur : seuil d'auto-oscillation) · WAVESHAPE 1 · OSC 2 FREQ (13 positions, serrées autour de midi) · ATTACK, DECAY (SUSTAIN 7), RELEASE de l'ampli · LFO 1 RATE (vers OSC 2 FREQ, OSC 2 seul) · LFO 2 RATE (vers la hauteur, molette 50 %) · GLIDE (Do3 puis Do4 lié).
- **Hypothèse à vérifier** : valeur CC proportionnelle à l'angle du potard ; contrôler deux ou trois points réglés à la main (CUTOFF midi et 14:00).

## Protocole (Messenger)

1. Laisser chauffer 15 min. Patch init (PANEL 1 s), note **C3 tenue** (KB OCTAVE 0, OCTAVE 8'), enregistrement WAV direct, sans effet.
2. Ne faire varier **qu'un seul paramètre**, aux positions 7, 8.5, 10, 11, 12, 13, 14, 15.5, 17.
3. Nommer les fichiers `messenger_<param>_<position>.wav` (ex. `messenger_cutoff_10.5.wav`).

| Paramètre | Ce qu'on mesure | Réglage du reste |
|---|---|---|
| CUTOFF | fréquence de coupure (Hz) | scie, résonance 0, EG AMOUNT midi, KB TRACK off |
| RESONANCE | hauteur du pic, seuil d'auto-oscillation | cutoff 12 |
| LFO 1 / LFO 2 RATE | Hz | LFO → pitch, depth fort |
| A / D / R (ampli) | secondes | sustain 0 pour D, note courte pour R |
| GLIDE | secondes pour une octave | deux notes à l'octave en legato |
| OSC 2 FREQ près de midi | cents / battements | 2 scies, mixer égal |
| WAVESHAPE | forme réelle (où est le carré exact ?) | balayage lent |

## Format des résultats

Un CSV par machine et paramètre : `messenger_cutoff.csv` → `position,valeur,unite,note`.
Une fois rempli, les fiches peuvent citer les valeurs réelles (et la confiance des réglages monte).
