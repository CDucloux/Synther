# Cadrage et sources du site

Repris du doc de cadrage validé avec l'utilisateur le 2026-11-29. Niveaux : voir la grille dans `site/CLAUDE.md`.

## Module 1 : synthèse soustractive

### Acoustique et perception
- **Rossing, Moore & Wheeler, *The Science of Sound*, 3e éd., Pearson / Addison Wesley, 2002.** N2. Audition, hauteur, timbre, gammes, musique électronique. Payant.
- **Sethares, *Tuning, Timbre, Spectrum, Scale*, 2e éd., Springer, 2005.** N2. Chapitre 3 lu (battements = écart des fréquences, rugosité vers 20 à 30 battements/s). Consonance et dissonance dépendent du timbre : pont entre synthèse et théorie. Brouillon 2004 sur le site de l'auteur : https://sethares.engr.wisc.edu/ttss.html

### Synthèse soustractive : théorie et pédagogie
- **Gordon Reid, *Synth Secrets*, Sound On Sound, 63 parties (1999 à 2004).** N4, colonne vertébrale pédagogique. https://www.soundonsound.com/series/synth-secrets-sound-sound . Parties clés : 1 (ondes, harmoniques), 3 (modificateurs, contrôleurs), 4 à 6 (filtres, résonance), 7 (enveloppes). Notes d'étude du dépôt : `knowledge/sources/`.
- **Jim Michmerhuizen, manuel de l'ARP 2600 (1971).** N3/N4, longtemps manuel d'enseignement. Original chez Korg ; chapitre d'initiation de l'auteur dans le manuel gratuit du TimewARP 2600.
- **Curtis Roads, *The Computer Music Tutorial*, 2e éd., MIT Press, 2023.** N2, encyclopédie, chapitre virtual analog. Payant.
- **Miller Puckette, *The Theory and Technique of Electronic Music*, World Scientific, 2007.** N2, gratuit : https://msp.ucsd.edu/techniques.htm (en https, le certificat est refusé ici : lire en http). Chapitre 10 lu (ondes classiques, impulsion = deux dents de scie décalées).

### Sources lues pour la leçon 3 « Le filtre »
- **Synth Secrets n° 5 et 6** lus le 2026-11-29 (soundonsound.com accessible) : coupure à −3 dB, 6 dB/octave par étage, 4 pôles avec zones à 6, 12, 18 dB, chaque filtre sonne différemment ; passe-haut, passe-bande, résonance et Q, léger creux du grave, auto-oscillation.
- **Julius O. Smith, *Introduction to Digital Filters*** (CCRMA) : Butterworth d'ordre N, |H|² = 1/(1 + ω^2N), coupure = −3 dB.
- **W3C Web Audio API**, BiquadFilterNode : passe-bas résonant du second ordre, 12 dB/octave, Q en dB pour passe-bas et passe-haut ; `getFrequencyResponse` sert à tracer la courbe du labo. Pas d'auto-oscillation (limite dite dans la leçon).
- **Manuels** : Messenger p. 11-12 et 16-17, minilogue XD p. 20-21 (le XD n'a qu'un passe-bas, pente non précisée).

### Sources lues pour la leçon 4 « Amplificateur et enveloppe »
- **Puckette**, sections 1.5, 4.1 (ADSR : cinq paramètres, relâchement précoce, nouvel appui) et 4.2 (montée linéaire mal perçue, courbes), plus 1.3 (décibels).
- **Synth Secrets n° 7** : enveloppe = évolution d'un paramètre ; même courbe vers VCA ou VCF ; trigger et gate ; AD ; redéclenchement (Odyssey) contre jeu lié (Minimoog).
- **Manuels** : Messenger p. 11 (basse serrée : enveloppes, CUTOFF 9 h, EG AMOUNT 15 h) et p. 18-19 (MULTI-TRIG, legato comme le Model D) ; minilogue XD p. 22 (AMP EG ADSR, EG en AD vers PITCH ou CUTOFF).

### Histoire et source primaire
- **Robert Moog, « Voltage-Controlled Electronic Music Modules », *Journal of the AES* 13(3), juillet 1965, p. 200-206.** N1. Préprint 1964 gratuit (scan, à lire en images) : https://midi.org/wp-content/uploads/2022/12/AES-1964-No0320-Modules.pdf . Lu le 2026-11-29 : l'oscillateur y suit la tension de façon **linéaire** (pas de « 1 V/octave » dans ce texte) ; sorties dent de scie, triangle, impulsion ; PULSE WIDTH de 10 à 50 % (p. 4).
- **Pinch & Trocco, *Analog Days*, Harvard University Press, 2002.** N2, histoire du Moog, d'ARP, d'EMS.

### Code : recréer l'analogique dans le navigateur
- **W3C, *Web Audio API*, Recommandation du 17 juin 2021.** N1. https://www.w3.org/TR/webaudio/
- **Stilson & Smith, « Alias-Free Digital Synthesis of Classic Analog Waveforms », ICMC 1996.** N1 (repliement de spectre des ondes naïves).
- **Välimäki & Huovilainen, « Oscillator and Filter Algorithms for Virtual Analog Synthesis », *Computer Music Journal* 30(2), 2006, p. 19-31.** N1.
- **Stilson & Smith, « Analyzing the Moog VCF with Considerations for Digital Implementation », 1996.** N1 (filtre Moog linéaire).
- **Huovilainen, « Non-Linear Digital Implementation of the Moog Ladder Filter », DAFx 2004.** N1. https://dafx.de/paper-archive/2004/P_061.PDF
- **Vadim Zavalishin, *The Art of VA Filter Design*, rév. 2.1, Native Instruments.** N2, gratuit.
- **Julius O. Smith, livres en ligne du CCRMA (Stanford)** : *Introduction to Digital Filters*, *Physical Audio Signal Processing*, *Spectral Audio Signal Processing*. N2, gratuits : https://ccrma.stanford.edu/~jos/

### Matériel de l'utilisateur
- **Moog, *Messenger User's Manual*** (N3, `manuals/`) et le banc d'essai de Gordon Reid, Sound On Sound, septembre 2025 (N4).
- **Korg, *minilogue xd Owner's Manual*** (N3, `manuals/`, existe en français).

## Module 2 : théorie musicale

Décidé avec l'utilisateur le 2026-11-29 : extension jazz facultative (oui), lecture de portée (non).

### Sources lues (leçons 1 et 2)
- **Dictionnaire de l'Académie française, 9e éd.** (« quinte », « triton ») et **Larousse** (« tierce ») : noms français des intervalles.
- **Robert Hutchinson, *Music Theory for the 21st-Century Classroom*, University of Puget Sound.** N2, gratuit : https://musictheory.pugetsound.edu/mt21c/ . Sections 1.1, 1.3 (do central = C4, le numéro change après Si), 1.4, 1.5, 2.1 ; chapitre 4 (temps, tempo BPM, division en 2 ou 3) ; chapitre 5 (intervalles, table en demi-tons, triton). À privilégier : Open Music Theory (pressbooks) refuse la lecture automatique (403).
- **Joe Wolfe, Music Acoustics, University of New South Wales.** N2, gratuit : https://newt.phys.unsw.edu.au/jw/ (notes.html : tempérament égal, 2^(1/12) ; strings.html : 12e case et octave, frette un peu avant le milieu de la corde ; musFAQ.html et tartini-temperament.html : rapports 2:1, 3:2, 4:3, 5:4, quinte tempérée 1,498, tierce 1,260).
- **Larousse, *Dictionnaire de la musique*, article « diapason ».** N2 : le son de référence est le la3, 440 Hz (norme de 1953, à 20 °C) : fonde la convention française La3 = 440 Hz.

### Sources lues (leçon 3 « Gammes », et basse 3 « Arpèges »)
- **Hutchinson**, sections 2.2 (gamme majeure : deux tétracordes T T ½ reliés par un ton), 3.1 (mineures naturelle, harmonique, mélodique : légendes des figures), 3.3 (noms des degrés ; sensible à un demi-ton, sous-tonique à un ton), 6.1 (triade, quatre qualités, figure des tierces empilées), 6.3 (fondamentale et basse, renversements, accords slash).
- **Larousse, *Dictionnaire de la musique*** : « tonique », « médiante » (mi-chemin entre tonique et dominante), « sous-dominante », « sensible », « sous-tonique », « sus-dominante » (terme peu employé, écarté de la leçon).
- **Everett, *Music Theory Online* 10(4), 2004**, lu § 16-17, 19-24 : pentatonique mineure sans triton ni demi-ton, d'où sa facilité d'improvisation ; dans le blues-rock, mélodie pentatonique sur une basse et un piano en majeur (Chuck Berry, « School Days »).

### Sources lues (théorie 4 « Accords », basse 4 « Approches »)
- **Hutchinson** 7.1 (chiffres romains), 7.2 (motif M m m M M m °), 7.3, 9.6 (♭VII, omniprésent dans le rock, souvent ♭VII-IV-I), 10.1 (neuf notes étrangères classées par arrivée et départ ; accentuée, non accentuée, chromatique).
- **de Clercq & Temperley, *Popular Music* 30(1), 2011** (PDF lu) : 100 chansons ; I, puis IV, V, ♭VII, VI = 87 % ; IV le plus fréquent avant et après I.
- **Larousse** : « triade » (accord parfait = quinte juste), « broderie » (note réelle quittée et retrouvée par degré conjoint, diatonique ou chromatique).
- Approche chromatique à la basse : **aucune source N1-N3 spécifique trouvée** ; la leçon s'appuie sur la classification de Hutchinson et des exercices originaux.

### Sources lues (théorie 5 « Tonalité et degrés »)
- **Hutchinson** 2.3 (15 armures, ordre des dièses et des bémols, cycle des quintes), 3.2 (relative, homonyme), 9.4 (quatre fonctions : tonique, prolongation, préparation, dominante), 9.7-9.8 (I-V-vi-IV, i-VII-VI-VII).
- **de Clercq & Temperley 2011** : IV le plus fréquent avant et après I, puis V et ♭VII.

Angle : partir du rock et de la musique populaire, remonter aux règles classiques quand elles éclairent. Double vue clavier et manche de basse ; pont avec le module 1 (harmoniques, intervalles, consonance) et avec la future basse.

### Manuels
- **Open Music Theory, version 2 (Gotham, Gullings, Hamm, Hughes, Jarvis, Lavengood, Peterson).** N2, gratuit, licence CC BY-SA (tout passage adapté : citer et garder la licence). https://viva.pressbooks.pub/openmusictheory/
- **Abromont & de Montalembert, *Guide de la théorie de la musique*, Fayard / Henry Lemoine, 2001.** N2, référence française : fixe la terminologie FR.
- **Danhauser, *Théorie de la musique*, Lemoine, 1889.** N2 historique, domaine public (Wikisource) : vocabulaire seulement.
- **Aldwell, Schachter & Cadwallader, *Harmony and Voice Leading*, 5e éd., Cengage, 2019.** N2, harmonie classique, pour approfondir.

### Rock et musique populaire
- **Temperley, *The Musical Language of Rock*, Oxford University Press, 2018.** N2, approche par corpus.
- **de Clercq & Temperley, « A corpus analysis of rock harmony », *Popular Music* 30(1), 2011, p. 47-70.** N1. https://rockcorpus.midside.com/2011_paper/declercq_temperley_2011.pdf
- **Everett, « Making Sense of Rock's Tonal Systems », *Music Theory Online* 10(4), 2004.** N1, libre accès : six systèmes tonaux du rock. https://mtosmt.org/issues/mto.04.10.4/mto.04.10.4.w_everett.php
- **Biamonte, « Triadic Modal and Pentatonic Patterns in Rock Music », *Music Theory Spectrum*.** N1 (année à vérifier).
- **Everett, *The Foundations of Rock*, Oxford University Press, 2009.** N2, organisé par instrument, basse comprise.

### Jazz (extension éventuelle)
- **Levine, *The Jazz Theory Book*, Sher Music, 1995.** N4, existe en français.

### Rythme et perception
- **London, *Hearing in Time*, 2e éd., Oxford University Press, 2012.** N2.
- **Huron, *Sweet Anticipation*, MIT Press, 2006.** N2.

## Module 3 : basse électrique

Cadré avec l'utilisateur le 2026-11-29 : niveau intermédiaire, basse 4 cordes Mi La Ré Sol, tablature.

### Sources lues pour la leçon 1
- **Fender, *Owner's Manual for Fender Bass Guitars*.** N3. Accordage 4 cordes E A D G, harmonique de 12e case au milieu exact de la corde, réglage de l'intonation (harmonique contre note frettée). La page de support Fender renvoie 404 ; copie lue sur archive.org (lien dans la leçon).
- **Joe Wolfe, UNSW** (voir module 2).

- **Senn, Kilchenmann, von Georgi & Bullerjahn, *Frontiers in Psychology* 7:1487, 2016** et **Kilchenmann & Senn, *Frontiers in Psychology* 6:1232, 2015.** N1, libre accès (PMC). Microtiming en funk et swing : version recalée et version jouée jugées aussi groovy, écarts exagérés pénalisés ; basse pas systématiquement en avance ou en retard (médianes −10 ms basse, −8 ms batterie).
- **Bass Musician Magazine** (Kevin Guin, 2020) et **No Treble** (Marek Bero, 2026). N4 : notes étouffées (technique, rôle rythmique), sans chiffres. Pas de source N1-N3 trouvée sur cette technique ; blogs de cours exclus.

### Sources lues pour la leçon 5 « Grooves rock et Motown »
- **Académie française, 9e éd., « syncope »** (définition musicale).
- **Everett, MTO 2004, § 16** : boogie de la basse et du piano en majeur dans le blues-rock ; septième mineure d'ornement sur I et IV.
- **Chris Jisi, Guitar World 2024**, reprise du dossier *Bass Player* de février 2007 (Rainey, Chen, Armstrong, Babbitt, Jamerson Jr.). N4 : fondamentale-quinte-octave, demi-tons chromatiques sur temps faible, cordes à vide en tonalité à bémols, dialogue avec la grosse caisse. Aucune source N1-N3 trouvée sur le style de Jamerson : l'article du *Journal of the Society for American Music* (2019) traite de qui a joué quoi, pas du style ; le mémoire de Texas State n'était pas accessible (erreur de certificat) et reste un travail d'étudiant ; *Standing in the Shadows of Motown* (Slutsky) n'est pas en ligne.
- Lignes de la leçon : exercices originaux. La tablature accepte maintenant `~` (liaison) pour écrire une syncope.

### Plan du module (mis à jour le 2026-11-29)
Demande de l'utilisateur : être **exhaustif**, son de la basse compris (micros, position de la main, ampli, effets, boucle d'effets). 41 leçons en six parties (ordre et titres dans `course.ts`) :

- **Les bases** (en ligne) : manche, placement, arpèges, approches, grooves rock et Motown.
- **Technique** : main gauche (un doigt par case, démanchés, extensions) · main droite (doigts alternés, ratissage, médiator, pouce) · étouffer les cordes (deux mains) · liés, glissés, vibrato · harmoniques naturelles et artificielles (pont avec « Le son ») · double cordes et accords (dixièmes, quintes) · tapping.
- **Le son de la basse** : micros (simple et double bobinage, P et J, position : filtre en peigne, labo envisagé) · où et comment attaquer (chevalet ou manche, même physique) · cordes et réglages (filées rondes ou plates, tirant, action, courbure, intonation) · l'ampli (préampli, saturation, puissance, haut-parleurs, DI) · égaliser la basse (zones de fréquences, place dans le mix) · compression · effets (saturation, filtre d'enveloppe en pont avec la synthèse, octaver, chorus) · chaîne et boucle d'effets (ordre, send et return) · en studio et sur scène (DI, micro devant le baffle, retours).
- **Styles et grooves** : funk · shuffle, swing et blues 12 mesures · reggae et dub · disco et octaves · punk et metal au médiator · grooves latins · slap · mesures impaires · ballades et espace.
- **Construire et improviser** : lire une grille (accords, chiffrage en degrés) · écrire une ligne sur une grille · pédale, renversements et basses slash · fills et transitions · modes à la basse · relever une ligne à l'oreille · solo · walking bass (extension jazz).
- **Pratique** : jouer avec le batteur (grosse caisse) · travailler son temps · posture et santé (troubles musculo-squelettiques des musiciens : sources médicales N1 à chercher).

Sources à chercher (pistes, non lues) : Fletcher et Rossing, *The Physics of Musical Instruments* (N2, corde pincée, point d'attaque) ; articles de l'*American Journal of Physics* et du *JASA* sur le micro magnétique (N1) ; Zölzer, *DAFX: Digital Audio Effects* (N2, compression, distorsion, filtres) ; manuels d'amplis et de pédales de basse (N3).

### Pistes (non lues à ce jour)
À cadrer. Pistes notées au départ (à vérifier) : méthodes de Carol Kaye et de Chuck Rainey, *Standing in the Shadows of Motown* (Allan Slutsky, sur James Jamerson), *Music Theory for the Bass Player* (Ariane Cap), *The Foundations of Rock* (Everett).
