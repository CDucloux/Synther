# Synth Secrets (Gordon Reid, Sound On Sound, 1999-2004)

Série de 63 articles mensuels sur la synthèse soustractive : d'abord la théorie (n°1-23), puis l'imitation d'instruments réels sur des synthés analogiques (n°24-59), enfin les effets (n°60-63).
L'auteur raisonne toujours de la même façon : la physique de l'instrument, puis le patch idéal sur un modulaire, puis la version possible sur un vrai synthé (Minimoog, SH-101, ARP Axxe…).
C'est donc une source idéale pour traduire un patch vers le Messenger (architecture proche du Minimoog) ou le minilogue XD.

- Index officiel : soundonsound.com/series/synth-secrets-sound-sound
- Article n : `https://www.soundonsound.com` + chemin de la table.
- Les synthèses de ce dépôt sont **rédigées avec nos mots**, sans recopier les articles (textes protégés). Les renvois prennent la forme **[SS25]** = n°25.

## Citer dans une fiche

Dans `sources` (page 2) : `Gordon Reid, « Synth Secrets n°26 : Brass Synthesis On A Minimoog », Sound On Sound, juin 2001 (soundonsound.com/techniques/brass-synthesis-minimoog)`.
Synth Secrets documente des **principes et des patchs d'imitation**, presque jamais le réglage d'un morceau précis : dans la `tracabilite`, écrire « Principe documenté [n] » ou « Patch de référence [n], adapté au Messenger », pas « réglage d'origine ».

## État de lecture

- **Texte intégral des 63 articles** disponible depuis le 2026-11-29 (`original-sources/sos/`, hors git).
- **Fichiers `synthesis/01` à `07` réécrits le 2026-12-11** d'après le texte intégral (chaque affirmation relue, citations numérotées et section Sources) ; les n°31 à 63 y sont cités quand ils servent (timbales, pianos JX10, cordes, flûte, delays).
- **Blueprints `synthesis/13-pianos.md` (n°42 à 45) et `14-orgues.md` (n°55 à 59) écrits le 2026-12-11** d'après le texte intégral.
- Les notes d'étude détaillées (`synth-secrets-01.md`…) restent limitées aux n°1 à 3 (périmètre fixé par l'utilisateur).

## Index

| n° | Date | Titre | Chemin | Intégré dans |
|---|---|---|---|---|
| 1 | mai 1999 | What's In A Sound? | `/techniques/whats-sound` | 01-oscillateurs |
| 2 | juin 1999 | The Physics Of Percussion | `/techniques/physics-percussion` | 01-oscillateurs, 07-imitation |
| 3 | juil. 1999 | Modifiers & Controllers | `/techniques/modifiers-controllers` | 03-enveloppes |
| 4 | août 1999 | Of Filters & Phase Relationships | `/techniques/filters-phase-relationships` | 02-filtres |
| 5 | sept. 1999 | Further With Filters | `/techniques/further-filters` | 02-filtres |
| 6 | oct. 1999 | Of Responses & Resonance | `/techniques/responses-resonance` | 02-filtres |
| 7 | nov. 1999 | Envelopes, Gates & Triggers | `/techniques/envelopes-gates-triggers` | 03-enveloppes |
| 8 | déc. 1999 | More About Envelopes | `/techniques/more-about-envelopes` | 03-enveloppes |
| 9 | janv. 2000 | An Introduction To VCAs | `/techniques/introduction-vcas` | 03-enveloppes |
| 10 | févr. 2000 | Modulation | `/techniques/modulation` | 01-oscillateurs, 04-modulation |
| 11 | mars 2000 | Amplitude Modulation | `/techniques/amplitude-modulation` | 01-oscillateurs |
| 12 | avr. 2000 | An Introduction To Frequency Modulation | `/techniques/introduction-frequency-modulation` | 01-oscillateurs |
| 13 | mai 2000 | More On Frequency Modulation | `/techniques/more-frequency-modulation` | 01-oscillateurs |
| 14 | juin 2000 | An Introduction To Additive Synthesis | `/techniques/introduction-additive-synthesis` | 07-imitation |
| 15 | juil. 2000 | An Introduction To ESPs & Vocoders | `/techniques/introduction-esps-vocoders` | 05-effets |
| 16 | août 2000 | From Sample & Hold To Sample-rate Converters (1) | `/techniques/sample-hold-sample-rate-converters-1` | 04-modulation |
| 17 | sept. 2000 | From Sample & Hold To Sample-rate Converters (2) | `/techniques/sample-hold-sample-rate-converters-2` | (théorie numérique, rien d'utile aux fiches) |
| 18 | oct. 2000 | Priorities & Triggers | `/techniques/priorities-triggers` | 04-modulation (jeu mono) |
| 19 | nov. 2000 | Duophony | `/techniques/duophony` | (survolé) |
| 20 | déc. 2000 | Introducing Polyphony | `/techniques/introducing-polyphony` | 07-imitation |
| 21 | janv. 2001 | From Polyphony To Digital Synths | `/techniques/polyphony-digital-synths` | (survolé) |
| 22 | févr. 2001 | From Springs, Plates & Buckets To Physical Modelling | `/techniques/springs-plates-buckets-physical-modelling` | 05-effets, 07-imitation |
| 23 | mars 2001 | Formant Synthesis | `/techniques/formant-synthesis` | 02-filtres |
| 24 | avr. 2001 | Synthesizing Wind Instruments | `/techniques/synthesizing-wind-instruments` | 07-imitation |
| 25 | mai 2001 | Synthesizing Brass Instruments | `/techniques/synthesizing-brass-instruments` | 07-imitation |
| 26 | juin 2001 | Brass Synthesis On A Minimoog | `/techniques/brass-synthesis-minimoog` | 07-imitation, archetypes |
| 27 | juil. 2001 | Roland SH101 & ARP Axxe Brass Synthesis | `/techniques/roland-sh101-arp-axxe-brass-synthesis` | 07-imitation |
| 28 | août 2001 | Synthesizing Plucked Strings | `/techniques/synthesizing-plucked-strings` | 07-imitation |
| 29 | sept. 2001 | The Theoretical Acoustic Guitar Patch | `/techniques/theoretical-acoustic-guitar-patch` | 07-imitation |
| 30 | oct. 2001 | A Final Attempt To Synthesize Guitars | `/techniques/final-attempt-synthesize-guitars` | 07-imitation |
| 31 | nov. 2001 | Synthesizing Percussion | `/techniques/synthesizing-percussion` | pas encore intégré |
| 32 | déc. 2001 | Practical Percussion Synthesis: Timpani | `/techniques/practical-percussion-synthesis-timpani` | 01-oscillateurs, 06 |
| 33 | janv. 2002 | Synthesizing Drums: The Bass Drum | `/techniques/synthesizing-drums-bass-drum` | pas encore intégré |
| 34 | févr. 2002 | Practical Bass Drum Synthesis | `/techniques/practical-bass-drum-synthesis` | pas encore intégré |
| 35 | mars 2002 | Synthesizing Drums: The Snare Drum | `/techniques/synthesizing-drums-snare-drum` | pas encore intégré |
| 36 | avr. 2002 | Practical Snare Drum Synthesis | `/techniques/practical-snare-drum-synthesis` | pas encore intégré |
| 37 | mai 2002 | Analysing Metallic Percussion | `/techniques/analysing-metallic-percussion` | pas encore intégré |
| 38 | juin 2002 | Synthesizing Realistic Cymbals | `/techniques/synthesizing-realistic-cymbals` | pas encore intégré |
| 39 | juil. 2002 | Practical Cymbal Synthesis | `/techniques/practical-cymbal-synthesis` | pas encore intégré |
| 40 | août 2002 | Synthesizing Bells | `/techniques/synthesizing-bells` | pas encore intégré |
| 41 | sept. 2002 | Synthesizing Cowbells & Claves | `/techniques/synthesizing-cowbells-claves` | pas encore intégré |
| 42 | oct. 2002 | Synthesizing Pianos | `/techniques/synthesizing-pianos` | 13-pianos |
| 43 | nov. 2002 | Synthesizing Acoustic Pianos On The Roland JX10 [Part 1] | `/techniques/synthesizing-acoustic-pianos-roland-jx10-1102` | 01-oscillateurs, 13-pianos |
| 44 | déc. 2002 | Synthesizing Acoustic Pianos On The Roland JX10 [Part 2] | `/techniques/synthesizing-acoustic-piano-roland-jx10` | 13-pianos |
| 45 | janv. 2003 | Synthesizing Acoustic Pianos On The Roland JX10 [Part 3] | `/techniques/synthesizing-acoustic-pianos-roland-jx10-part-3` | 13-pianos |
| 46 | févr. 2003 | Synthesizing Strings: String Machines | `/techniques/synthesizing-strings-string-machines` | 01-oscillateurs, 04-modulation, 06 |
| 47 | mars 2003 | Synthesizing Strings: PWM & String Sounds | `/techniques/synthesizing-strings-pwm-string-sounds` | 01-oscillateurs |
| 48 | avr. 2003 | Synthesizing Bowed Strings: The Violin Family | `/techniques/synthesizing-bowed-strings-violin-family` | pas encore intégré |
| 49 | mai 2003 | Practical Bowed-string Synthesis | `/techniques/practical-bowed-string-synthesis` | 04-modulation, 06 |
| 50 | juin 2003 | Practical Bowed-string Synthesis (continued) | `/techniques/practical-bowed-string-synthesis-continued` | pas encore intégré |
| 51 | juil. 2003 | Articulation & Bowed-string Synthesis | `/techniques/articulation-bowed-string-synthesis` | pas encore intégré |
| 52 | août 2003 | Synthesizing Pan Pipes | `/techniques/synthesizing-pan-pipes` | pas encore intégré |
| 53 | sept. 2003 | Synthesizing Simple Flutes | `/techniques/synthesizing-simple-flutes` | pas encore intégré |
| 54 | oct. 2003 | Practical Flute Synthesis | `/techniques/practical-flute-synthesis` | 04-modulation, 07-imitation |
| 55 | nov. 2003 | Synthesizing Tonewheel Organs: Part 1 | `/techniques/synthesizing-tonewheel-organs-part-1` | 14-orgues |
| 56 | déc. 2003 | Synthesizing Tonewheel Organs: Part 2 | `/techniques/synthesizing-tonewheel-organs-part-2` | 14-orgues |
| 57 | janv. 2004 | Synthesizing Hammond Organ Effects | `/techniques/synthesizing-hammond-organ-effects` | 14-orgues |
| 58 | févr. 2004 | Synthesizing The Rest Of The Hammond Organ: Part 1 | `/techniques/synthesizing-rest-hammond-organ-part-1` | 14-orgues |
| 59 | mars 2004 | Synthesizing The Rest Of The Hammond Organ: Part 2 | `/techniques/synthesizing-rest-hammond-organ-part-2` | 14-orgues |
| 60 | avr. 2004 | From Analogue To Digital Effects | `/techniques/analogue-digital-effects` | pas encore intégré |
| 61 | mai 2004 | Creative Synthesis With Delays | `/techniques/creative-synthesis-delays` | 05-effets |
| 62 | juin 2004 | More Creative Synthesis With Delays | `/techniques/more-creative-synthesis-delays` | 05-effets, 06 |
| 63 | juil. 2004 | The Secret Of The Big Red Button | `/techniques/secret-big-red-button` | pas encore intégré |

## L'essentiel des n°1-30, en une ligne chacun

1. Une forme d'onde et son spectre sont la même information ; la scie contient tous les harmoniques en 1/n.
2. Une membrane (tambour) a des modes non harmoniques : bruit filtré pour les peaux, ring mod pour le métal.
3. Signal, modificateur, contrôleur : c'est la destination qui fait d'une source un son ou une modulation.
4. Un filtre déphase les harmoniques ; deux copies décalées d'un même signal forment un filtre en peigne.
5. Le cutoff est déjà à -3 dB ; un 4 pôles a des zones à 6, 12 et 18 dB/oct ; chaque filtre sonne différemment.
6. Usages de la résonance, du filtre statique au filtre en auto-oscillation joué comme un oscillateur.
7. L'enveloppe réelle est une somme ; trigger vs gate ; Odyssey (redéclenche) vs Minimoog (legato).
8. L'ADSR ne sait pas faire un cuivre « spit » (pic, creux, puis gonflement) ; il faut plus d'étapes.
9. Les gains en série se multiplient ; un gain initial > 0 donne un son qui ne s'arrête jamais.
10. Vibrato, trémolo, LFO sur filtre (balayage, wah, growl) ; pulse et PWM.
11. AM audio : porteuse + somme + différence ; le ring mod supprime la porteuse.
12. FM : bandes latérales à fc ± n·fm, l'indice de modulation fixe la brillance.
13. Rapports C:M : 1:1 ≈ scie filtrée, 1:2 ≈ carré filtré, non entier = métallique.
14. Additif : un timbre qui ne bouge pas dans le temps sonne « orgue ».
15. Entrée externe, suiveur d'enveloppe, convertisseur hauteur/CV, vocodeur.
16. Sample & hold : aléatoire sur la hauteur pour humaniser, sur le filtre pour les bloops ; séquenceurs.
17. Échantillonnage, Nyquist, repliement (théorie numérique).
18. Priorité de note (grave, aiguë, dernière) et simple/multi déclenchement : ça change le jeu.
19. Duophonie (Odyssey).
20. Paraphonie : une seule enveloppe pour toutes les notes (Solina, Polymoog) ≠ vraie polyphonie.
21. Architectures polyphoniques à assignation de voix.
22. Réverbération ; le corps d'un instrument agit comme une réverbération très courte.
23. Formants : pics fixes indépendants de la note ; tableau des voyelles.
24. Tuyaux ouverts / fermés / coniques : quelle forme d'onde pour quel vent.
25. Le cuivre idéal : contours, growl initial, vibrato retardé, bruit.
26. Le cuivre sur Minimoog (patch complet, et ceux du livre de Tom Rhea).
27. Le même cuivre sur SH-101 et ARP Axxe : un patch compris se transpose sur tout soustractif.
28. Corde pincée : le point d'attaque retire des harmoniques ; la guitare est hors de portée de l'analogique.
29. Le patch théorique de guitare acoustique (plus de 100 modules).
30. Guitare électrique : le micro est un filtre en peigne dépendant de la note ; patchs « guitare » des années 70.
