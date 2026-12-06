# Retrouver un patch d'après un enregistrement : méthodes scientifiques et écart avec Synther

Rédigé le 6 décembre 2026, à la demande de l'utilisateur : quelles techniques
**sourcées** permettent de se rapprocher au mieux d'un son enregistré (basse
d'« A Real Hero », nappes de « Thriller », lead de « Supernature ») sur un
synthé analogique, et en quoi diffèrent-elles de la méthode du dépôt ?

Chaque affirmation renvoie à une source numérotée (liste en fin de fichier).
Le niveau de lecture est indiqué : **lu** (texte intégral consulté),
**résumé** (seulement le résumé ou la notice de l'éditeur). Les passages
signalés « proposition » sont des déductions, pas des résultats publiés.

## 1. Le problème, tel que la recherche le pose

La littérature l'appelle *sound matching* (appariement sonore) ou
*automatic synthesizer programming* : trouver les réglages θ d'un synthé tels
que le son produit, synth(θ), soit le plus proche possible d'un son cible.
C'est un **problème inverse**, résolu avec quatre briques :

1. **isoler et décrire la cible** (séparer la partie du mix, relever notes et
   tempo) ;
2. **une distance** entre deux sons, qui dit « plus proche » ou « plus loin » ;
3. **une méthode de recherche** qui fait varier θ pour réduire cette distance ;
4. **un modèle de la machine** : la machine elle-même, une copie logicielle
   fidèle, ou une copie dérivable.

Cette formulation remonte au moins à Horner, Beauchamp et Haken (1993), qui
cherchaient les réglages d'un synthé FM par algorithme génétique après une
analyse spectrale à court terme du son cible [1] (résumé). Les travaux
suivants changent les briques 2 à 4, jamais le principe.

## 2. Brique 1 : isoler et décrire la cible

| Tâche | Méthode publiée | Ce qu'elle apporte | Limite |
|---|---|---|---|
| Séparer la partie du mix | Hybrid Transformer Demucs [2] (résumé) | piste basse, voix, batterie, « autre » ; 9,2 dB de SDR sur MUSDB dans la meilleure configuration | « autre » mélange tous les synthés ; le timbre est abîmé (voir plus bas) |
| Notes d'une ligne mono | pYIN [3] (résumé) : plusieurs candidats de hauteur par trame, lissés par un modèle de Markov caché | hauteur et rythme d'une basse ou d'un lead | une seule voix |
| Notes d'une partie polyphonique | Basic Pitch [4] (résumé) : attaques, hauteurs multiples et notes prédites ensemble, sans réentraîner selon l'instrument | accords d'une nappe | moins juste qu'un modèle spécialisé, de l'aveu des auteurs |
| Retrouver le mixage | Barchiesi et Reiss [5] (résumé) : moindres carrés sur gains, retards, panoramiques, filtres et compresseurs | défait le mixage | exige les pistes séparées **et** le mix : inapplicable à un disque seul |

Ce que le dépôt a déjà mesuré sur ses propres tests (`analyse-audio.md`) :
après séparation Demucs, **les notes restent justes mais le timbre se
dégrade** (decay 86 ms au lieu d'environ 180, pente de filtre 12 dB/oct au
lieu de 18). C'est la limite pratique de la brique 1 : la séparation suffit
pour la transcription, elle fausse le timbre.

## 3. Brique 2 : la distance, le point le plus délicat

### Ce que l'oreille compare

Les études d'espaces de timbre ont fait noter par des auditeurs la
dissemblance entre paires de sons, puis en ont tiré des dimensions
perceptives. Grey (1977) en trouvait trois, d'après les synthèses de
McAdams [6]. McAdams et al. (1995) ont repris la méthode sur des **sons de
synthèse**, avec des musiciens professionnels, des amateurs et des
non-musiciens, en ajoutant des poids propres à chaque groupe d'auditeurs [6]
(lu en partie). Pour passer de ces dimensions à des mesures calculables, la
Timbre Toolbox [7] (résumé) calcule des descripteurs spectraux, temporels et
spectro-temporels. Son analyse de redondance les regroupe en **dix classes
relativement indépendantes** : un petit nombre de mesures suffit, à condition
de les choisir dans des classes différentes.

### Les distances utilisées en sound matching

| Distance | Où | Remarque |
|---|---|---|
| Distance euclidienne entre MFCC | Roth et Yee-King [8] (résumé) | classique et peu coûteuse |
| Trois objectifs séparés : enveloppe temporelle, spectre FFT, spectrogramme STFT | PresetGen [9] (résumé) | une recherche multi-objectif rend plusieurs patchs, un par compromis |
| Spectrogramme multi-échelle (plusieurs tailles de fenêtre) | DDSP [10], Masuda et Saito [11] (lu) | la norme actuelle pour les synthés dérivables |
| Distorsion log-spectrale (LSD) | Masuda et Saito [11] (lu) | mesure d'évaluation |
| Diffusion temps-fréquence conjointe (JTFS) | Han, Lostanlen et Lagrange [12] (résumé) | conçue pour suivre la perception, lente ; leur perte « PNP » en est une approximation rapide |
| Déformation temporelle dynamique (DTW) des enveloppes | Salimi et al. [13] (résumé) | meilleure que les distances spectrales pour certains synthés |

Trois résultats à retenir :

- **Les distances spectrales voient mal la hauteur.** Turian et Henry [14]
  (lu) comparent les distances courantes sur deux sinusoïdes stables :
  beaucoup ne savent pas dans quel sens corriger la hauteur, et leur paysage
  est plein de minima locaux, fins ou larges. **Conséquence pratique** :
  fixer d'abord notes et octave par transcription, puis ne chercher que le
  timbre.
- **Pas de distance universelle.** Salimi, Hindle et Zaïane [13] (résumé)
  testent 16 couples synthé et distance, 300 essais chacun : la meilleure
  distance **dépend du synthé**.
- **Être proche des réglages ne garantit pas d'être proche du son.** Chez
  Masuda et Saito [11] (lu), le modèle entraîné à retrouver les réglages
  (« perte sur les paramètres ») a la meilleure erreur sur les réglages,
  mais la moins bonne sur le spectre. Les auteurs en concluent que l'erreur
  sur les paramètres est un mauvais critère de ressemblance.

## 4. Brique 3 : la recherche

| Famille | Travaux | Résultat publié |
|---|---|---|
| Algorithme génétique | Horner et al. 1993 [1] (résumé) | premiers appariements FM automatiques |
| Grimpeur, génétique, réseau, base de données | Roth et Yee-King 2011 [8] (résumé) | le génétique donne les meilleurs résultats sur les synthés FM et soustractif de test ; le grimpeur et la base de données suivent de près |
| Génétique multi-objectif (NSGA-II) | PresetGen [9] (résumé), sur l'OP-1 | espace d'environ 10^76 réglages ; jugé « compétitif face à l'humain » contre trois sound designers |
| Grimpeur, génétique, trois réseaux profonds | Yee-King, Fedden et d'Inverno 2018 [15] (résumé) | sur Dexed (émulation du DX7) ; une fois entraînés, les réseaux répondent en quelques millisecondes |
| Réseau qui lit le spectrogramme | InverSynth [16] (résumé) | réseaux convolutifs, chaque réglage découpé en 16 crans ; la profondeur du réseau compte |
| Espace latent inversible | FlowSynth [17] (résumé) | autoencodeur variationnel et flots normalisants ; donne aussi des macro-réglages |
| Synthé dérivable (descente de gradient) | DDSP [10], Masuda et Saito [11] (lu), revue de Hayes et al. [18] (résumé) | voir ci-dessous |
| Stratégie d'évolution CMA-ES | Hansen [19] (résumé) | optimiseur de référence pour des réglages continus sans gradient (**proposition** : adapté à un synthé réel, non testé dans les travaux ci-dessus) |

Le cas Masuda et Saito [11] (lu) est le plus parlant pour le dépôt :

- leur synthé est un soustractif simple : deux oscillateurs, filtre passe-bas
  résonant, enveloppes ADSR ;
- un réseau entraîné **seulement sur des sons du synthé** se trompe sur des
  sons réels (base NSynth) ;
- leur méthode : pré-entraîner sur les réglages, puis affiner avec la
  distance spectrale sur des sons réels. Sur les sons réels, l'erreur
  multi-échelle passe de **8,84 à 3,90**, et le résultat est confirmé par
  une écoute comparative par paires.

La revue de Hayes et al. [18] (résumé) range ces approches et cite parmi les
défis encore ouverts les pathologies d'optimisation et la robustesse aux
conditions réelles.

## 5. Ce qui manque dans la littérature : le synthé analogique réel

Les travaux ci-dessus visent des synthés **logiciels** : Dexed, synthés
écrits pour l'expérience, synthés dérivables. PresetGen vise l'OP-1, mais je
n'ai lu que le résumé et ne peux pas dire si les essais passaient par
l'instrument lui-même. **Je n'ai trouvé aucun article** qui retrouve des
réglages sur un analogique matériel en le pilotant pendant la recherche. Sur
un Messenger ou un minilogue XD, trois obstacles se cumulent :

1. **Pas de modèle exact.** Un synthé dérivable n'est qu'une approximation,
   alors que les méthodes de gradient [10][11] supposent un modèle
   calculable.
2. **Pas de valeur physique publiée.** Le dépôt l'a vérifié pour le
   Messenger (`calibration/README.md`) : aucune durée d'enveloppe ni
   fréquence de coupure n'est publiée par Moog, et un exemplaire analogique
   dérive.
3. **Le coût de chaque essai.** Une évaluation sur la vraie machine dure
   autant que la note jouée, quelques secondes. Un algorithme génétique à
   plusieurs milliers d'évaluations prend donc des heures.

Ce qui rend la boucle sur la machine possible malgré tout, d'après les
manuels du dépôt :

- **Messenger** : toutes les commandes répondent en MIDI CC sur 14 bits
  (0 à 16383) ;
- **minilogue XD** : il reçoit les CC quand le réglage global « MIDI Rx CC »
  est actif.

Un programme peut donc envoyer des réglages, enregistrer la sortie, mesurer
la distance et recommencer.

## 6. Par type de son (les exemples demandés)

**Basse mono exposée (« A Real Hero »)** : c'est le cas le plus favorable.
- Demucs isole la basse, pYIN donne notes et rythme.
- Le timbre se mesure sur l'intro, là où la basse est la plus exposée, mais
  ses mesures restent faussées par la séparation (section 2).
- Les réglages à chercher sont peu nombreux : CUTOFF, EG AMOUNT, DECAY du
  filtre et de l'ampli, RESONANCE.
- **Proposition** : c'est le meilleur candidat pour une boucle sur la
  machine.

**Nappe ou cordes polyphoniques avec effets (« Thriller »)** : c'est le cas
le plus défavorable.
- Basic Pitch [4] relève les accords.
- En revanche, les notes superposées mêlent leurs spectres, et chorus,
  reverb et compression faussent attaque, decay et largeur. Le
  désembrouillage de Barchiesi et Reiss [5] exige les pistes séparées.
- Les descripteurs « lents » de la Timbre Toolbox [7] restent utilisables
  sur un accord tenu : brillance (centroïde), évolution du spectre, largeur.
  L'enveloppe d'attaque, elle, n'est pas fiable.
- Les sources documentaires restent la base.

**Lead mono (« Supernature »)** : cas intermédiaire.
- Hauteur, vibrato et glide se mesurent bien (pYIN [3]).
- Le timbre se compare au mieux sur une note tenue et exposée, par profil
  d'harmoniques et centroïde.
- Les effets du disque sont à séparer du patch, comme pour Narcotic.

## 7. Écart avec la méthode actuelle du dépôt

| Brique | Recherche publiée | Synther aujourd'hui | Écart |
|---|---|---|---|
| Point de départ | aléatoire ou réseau entraîné | **sources documentaires** (interviews, Marinelli, Synth Secrets), blueprints par famille | une force propre au dépôt : la littérature n'utilise jamais ces sources, qui réduisent l'espace de recherche à quelques réglages |
| Isoler la cible | Demucs, pYIN, Basic Pitch | Demucs et pYIN (`scripts/analyze.py`), précision vérifiée sur sons de test ; tablatures de l'utilisateur | pas de transcription polyphonique |
| Distance | MFCC, spectre multi-échelle, enveloppe, JTFS, souvent plusieurs objectifs | mesures séparées (pente, ADSR, désaccord, stéréo), puis profil d'harmoniques h1 à h14, centroïde et rapport côté/milieu (fiche Narcotic) | pas de distance unique et reproductible ; mais nos mesures sont lisibles en réglages, ce qu'une distance globale n'est pas |
| Recherche | génétique, CMA-ES, réseaux : des centaines à des milliers d'essais | à la main : quelques combinaisons (12 pour Narcotic), puis retours d'écoute de l'utilisateur | pas de recherche automatique |
| Modèle de la machine | le synthé lui-même ou une copie fidèle | **le moteur du site, non calibré** | **le plus gros écart** : on optimise sur une copie dont on ne sait pas si elle ressemble au Messenger ou au XD réel |
| Juge final | écoute par paires (Masuda et Saito), comparaison avec des sound designers (PresetGen) | l'oreille de l'utilisateur sur la vraie machine | équivalent, et même plus direct |

En résumé : **le dépôt fait bien les briques 1 et 2 sur des cas simples,
fait la brique 3 à la main, et n'a pas la brique 4** (modèle de la machine).
Les réglages trouvés sur le moteur du site ne se transposent sur les vraies
machines que de façon approximative, ce que les fiches disent déjà
(« positions converties sans calibration »).

## 8. Ce qu'on pourrait faire, par ordre de rendement

1. **Calibrer** (protocole déjà écrit dans `calibration/README.md`). C'est
   le préalable à tout le reste : il fait du moteur du site une copie
   mesurée de chaque machine, potard par potard.
2. **Fixer d'abord ce qui est sûr**, puis chercher le reste : notes, octave,
   tempo (transcription), forme d'onde et mode de filtre (sources et mesure).
   La recherche ne porte alors que sur 4 à 8 réglages continus. C'est la
   leçon de Turian et Henry [14] : ne jamais laisser une distance spectrale
   chercher la hauteur.
3. **Une distance multi-objectif, toujours la même** (proposition, d'après
   [7][9][10]) :
   - enveloppe RMS (avec DTW [13] si le rythme flotte) ;
   - spectrogramme log-mel multi-échelle ;
   - profil d'harmoniques et centroïde sur une note tenue.

   Garder les trois scores séparés, à la manière de PresetGen [9], plutôt
   qu'un total qui masquerait les compromis.
4. **Recherche automatique sur le moteur calibré** (CMA-ES [19] ou
   génétique [1][8]), en partant des réglages de la fiche. Elle propose
   deux ou trois candidats, que l'utilisateur départage à l'oreille.
5. **Boucle sur la vraie machine** (envoi des CC, enregistrement, mesure),
   pour affiner la basse ou le lead d'une fiche. Il faut l'ordinateur de
   l'utilisateur, une carte son et un câble MIDI ; avec une recherche
   resserrée sur 4 à 8 réglages et une note courte, compter quelques
   dizaines de minutes (proposition, ordre de grandeur non mesuré).
6. **Transcription polyphonique** (Basic Pitch [4]) pour les nappes du
   minilogue XD.

Règle inchangée : un réglage trouvé par mesure ou par recherche reste
« reconstitué ». La confiance de la fiche reste à 2, et `traceability` dit
d'où vient le réglage.

## Sources

1. Horner, Beauchamp, Haken, « Machine Tongues XVI: Genetic Algorithms and Their Application to FM Matching Synthesis », *Computer Music Journal* 17(4), 1993, DOI 10.2307/3680541. Résumé : https://www.ideals.illinois.edu/items/72254
2. Rouard, Massa, Défossez, « Hybrid Transformers for Music Source Separation », ICASSP 2023. https://arxiv.org/abs/2211.08553
3. Mauch, Dixon, « pYIN: A Fundamental Frequency Estimator Using Probabilistic Threshold Distributions », ICASSP 2014. https://qmro.qmul.ac.uk/xmlui/handle/123456789/6040
4. Bittner et al., « A Lightweight Instrument-Agnostic Model for Polyphonic Note Transcription and Multipitch Estimation », ICASSP 2022. https://arxiv.org/abs/2203.09893
5. Barchiesi, Reiss, « Reverse Engineering of a Mix », *JAES* 58(7/8), 2010. https://joshreiss.github.io/documents/2010/BarchiesiReiss-ReverseEngineeringofaMix.pdf
6. McAdams, Winsberg, Donnadieu, De Soete, Krimphoff, « Perceptual scaling of synthesized musical timbres: Common dimensions, specificities, and latent subject classes », *Psychological Research* 58, 1995, p. 177-192 (cite Grey 1977). https://three-mode.leidenuniv.nl/pdf/m/mcadams_etal1995pr.pdf
7. Peeters, Giordano, Susini, Misdariis, McAdams, « The Timbre Toolbox: Extracting audio descriptors from musical signals », *JASA* 130, 2011, p. 2902-2916. https://www.mcgill.ca/mpcl/files/mpcl/peeters_2011_jasa.pdf
8. Roth, Yee-King, « A Comparison of Parametric Optimisation Techniques for Musical Instrument Tone Matching », AES 130e Convention, 2011, papier 8418. https://www.aes.org/e-lib/browse.cfm?elib=15885
9. Tatar, Macret, Pasquier, « Automatic Synthesizer Preset Generation with PresetGen », *Journal of New Music Research* 45(2), 2016, DOI 10.1080/09298215.2016.1175481. https://research.chalmers.se/en/publication/540193
10. Engel, Hantrakul, Gu, Roberts, « DDSP: Differentiable Digital Signal Processing », ICLR 2020. https://arxiv.org/abs/2001.04643
11. Masuda, Saito, « Synthesizer Sound Matching with Differentiable DSP », ISMIR 2021, p. 428-434. https://archives.ismir.net/ismir2021/paper/000053.pdf
12. Han, Lostanlen, Lagrange, « Perceptual-Neural-Physical Sound Matching », ICASSP 2023. https://arxiv.org/abs/2301.02886
13. Salimi, Hindle, Zaïane, « Evaluating Sound Similarity Metrics for Differentiable, Iterative Sound-Matching », 2025. https://arxiv.org/abs/2506.22628
14. Turian, Henry, « I'm Sorry for Your Loss: Spectrally-Based Audio Distances Are Bad at Pitch », atelier ICBINB, NeurIPS 2020. https://arxiv.org/abs/2012.04572
15. Yee-King, Fedden, d'Inverno, « Automatic Programming of VST Sound Synthesizers using Deep Networks and Other Techniques », *IEEE TETCI* 2(2), 2018, p. 150-159. https://ieeexplore.ieee.org/abstract/document/8323327
16. Barkan, Tsiris, Katz, Koenigstein, « InverSynth: Deep Estimation of Synthesizer Parameter Configurations from Audio Signals », *IEEE/ACM TASLP* 27(12), 2019. https://arxiv.org/abs/1812.06349
17. Esling, Masuda, Bardet, Despres, Chemla-Romeu-Santos, « Universal Audio Synthesizer Control with Normalizing Flows », DAFx 2019. https://arxiv.org/abs/1907.00971
18. Hayes, Shier, Fazekas, McPherson, Saitis, « A review of differentiable digital signal processing for music and speech synthesis », *Frontiers in Signal Processing*, 2024, DOI 10.3389/frsip.2023.1284100. https://arxiv.org/abs/2308.15422
19. Hansen, « The CMA Evolution Strategy: A Tutorial », 2016 (révisé 2023). https://arxiv.org/abs/1604.00772
