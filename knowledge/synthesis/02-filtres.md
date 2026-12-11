# Filtres : sculpter le timbre

Réécrit le 2026-12-11 d'après le texte intégral des articles Synth Secrets [1-6] et les manuels [7][8]. Marques : **(déduit)** = notre traduction, non publiée ; **(non sourcé)** = usage courant, à vérifier. Positions de potard en Hz : aucune mesure sur les machines (`knowledge/calibration/README.md`).

## 1. Ce que fait un filtre

- **Le cutoff n'est pas le point où le filtre « commence »** : le signal y est déjà à −3 dB, ce qui s'entend [2].
- **6 dB/oct** (un pôle) : un simple correcteur de tonalité, plus terne mais de timbre inchangé ; insuffisant pour la synthèse [2].
- Mettre des étages RC en cascade ne suffit pas à faire un bon filtre : le coude reste arrondi [2]. « Pôle » vient de la transformée de Laplace [2].
- Un **4 pôles** tend vers 24 dB/oct mais passe par des zones à 6, 12 et 18 dB/oct. Deux « 24 dB » (Minimoog, ARP tardifs) ne sonnent pas pareil, deux « 12 dB » (MS-20, Oberheim SEM) non plus [2].
- Un filtre **déphase** les harmoniques : la forme d'onde change en plus d'être atténuée [1].
- Passe-bande = passe-bas et passe-haut **en série** ; réjecteur (notch) = les deux **en parallèle** [3].
- **Le filtre fait le caractère du synthé** : un oscillateur Moog dans un filtre Korg sonne Korg [3].

## 2. Les filtres de nos deux machines

| | Moog Messenger [7] | Korg minilogue XD [8] |
|---|---|---|
| Structure | échelle à transistors Moog revisitée ; passe-haut et passe-bande obtenus en mêlant les sorties des pôles | passe-bas analogique, un seul mode ; pente non donnée par le manuel |
| Modes | 4P LP 24 dB/oct (réponse Moog classique), 2P LP 12 dB/oct (un peu plus brillant), BP 4 pôles (la résonance resserre la bande), HP 2 pôles | passe-bas seulement |
| Résonance | auto-oscille au maximum et donne un sinus | accentue les harmoniques au cutoff ; peut saturer selon le cutoff et l'entrée ; auto-oscillation non mentionnée |
| Grave et résonance | échelle classique : le grave baisse quand la résonance monte ; *RES BASS* le préserve | |
| Suivi de clavier | *KB TRACKING* = 1 V/oct ; autres taux par [KB ASSIGN] | *KEYTRACK* 0, 50, 100 % (100 % = une octave de cutoff par octave, centré sur C4) |
| Modulation audio | *OSC 2 → CUTOFF* (« filter FM » accordée) | |
| Saturation | *FB/EXT IN* réinjecte le mixer (le mixer lui-même ne sature pas, gain unitaire) | *DRIVE* 0, 50, 100 % |

Pages des manuels : Messenger p. 16 (mixer), 17-18 (filtre) ; minilogue XD p. 21. Règle de choix du *RES BASS* pour les basses : `machines/messenger.md` (critère issu des essais).

## 3. Usages de la résonance [3]

| Réglage | Usage |
|---|---|
| filtre **statique**, résonance moyenne | faire ressortir une zone, faire passer un son dans un mix chargé |
| deux filtres statiques ou plus | formants : voix, caisses d'instruments (§ 5) |
| résonance moyenne + **suivi de clavier** | même qualité accentuée sur tout le clavier |
| au bord de l'auto-oscillation | le filtre sonne avec certains harmoniques : sons « non naturels » propres au synthé |
| maximum + suivi de clavier | sinus jouable comme un oscillateur ; vibrato en modulant le cutoff |

Acid, wah, balayages : voir les blueprints `08-basses.md`, `11-sweeps-mouvement.md` (sources propres).

## 4. Suivi de clavier

- Un son acoustique aigu a moins d'harmoniques qu'un grave : le cutoff doit monter **moins vite** que la note, suivi un peu inférieur à 100 % [4].
- Pour son cuivre, Reid vise environ 95 % (un cutoff qui s'ouvre d'un facteur un peu inférieur à 2 par octave) ; le Minimoog n'offrant que 0, 33, 67 ou 100 %, il prend 100 % : la bosse de résonance reste à la même place par rapport à la note [5].
- Messenger : *KB TRACKING* ON = 100 % ; un taux plus faible demande [KB ASSIGN] [7]. Suivi OFF : les notes aiguës deviennent plus sombres (non sourcé, conséquence directe).

## 5. Formants [6]

- Un formant est un **pic fixe** du spectre : il ne suit pas la note. Une octave plus haut, ce ne sont plus les mêmes harmoniques qui sont accentués, d'où le changement de caractère selon le registre.
- Un égaliseur graphique ne convient pas : ses bandes sont trop larges et régulières, alors que les formants sont répartis sans ordre.
- Trois formants suffisent à imiter une voyelle ; dans la parole, c'est souvent le **deuxième** qui bouge le plus.

| Voyelle (anglais, voix d'homme) | F1 | F2 | F3 |
|---|---|---|---|
| « ee » (*leap*) | 270 | 2300 | 3000 |
| « oo » (*loop*) | 300 | 870 | 2250 |
| « i » (*lip*) | 400 | 2000 | 2550 |
| « e » (*let*) | 530 | 1850 | 2500 |
| « u » (*lug*) | 640 | 1200 | 2400 |
| « a » (*lap*) | 660 | 1700 | 2400 |

Nos machines n'ont qu'un filtre, donc **un** formant au mieux (déduit) : Messenger en *BAND PASS* résonant placé vers F1 ou F2 donne une couleur de voyelle ; balayer le cutoff entre deux valeurs = « wah » parlant. Le reste demande un égaliseur externe.

## 6. Ordres de grandeur (non sourcé)

Faute de calibration, aucune table « position → Hz » ni « ressenti → Hz » n'est fiable ici. Pour placer un filtre, se fier aux réglages des blueprints 08-12 (calés à l'oreille sur les machines) et aux mesures de `scripts/analyze.py` sur un extrait.

## Sources

1. Gordon Reid, « Of Filters & Phase Relationships », Synth Secrets 4, Sound On Sound, août 1999, https://www.soundonsound.com/techniques/filters-phase-relationships
2. Gordon Reid, « Further With Filters », Synth Secrets 5, Sound On Sound, septembre 1999, https://www.soundonsound.com/techniques/further-filters
3. Gordon Reid, « Of Responses & Resonance », Synth Secrets 6, Sound On Sound, octobre 1999, https://www.soundonsound.com/techniques/responses-resonance
4. Gordon Reid, « Synthesizing Wind Instruments », Synth Secrets 24, Sound On Sound, avril 2001, https://www.soundonsound.com/techniques/synthesizing-wind-instruments
5. Gordon Reid, « Brass Synthesis On A Minimoog », Synth Secrets 26, Sound On Sound, juin 2001, https://www.soundonsound.com/techniques/brass-synthesis-minimoog
6. Gordon Reid, « Formant Synthesis », Synth Secrets 23, Sound On Sound, mars 2001, https://www.soundonsound.com/techniques/formant-synthesis
7. Moog Music, *Messenger User Manual*, `manuals/` (p. 16 mixer, p. 17-18 filtre)
8. Korg, *minilogue xd Owner's Manual*, `manuals/` (p. 21 section FILTER)
