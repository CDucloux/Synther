# Cadrage et sources du site

Repris du doc de cadrage validé avec l'utilisateur le 2026-11-29. Niveaux : voir la grille dans `site/CLAUDE.md`.

## Synthèse soustractive (module 2 du site)

### Refonte sur Synth Secrets (proposition du 2026-11-29, à valider par l'utilisateur)
Demande de l'utilisateur : fonder la synthèse sur les articles de Sound On Sound, **Synth Secrets** de Gordon Reid (63 parties, mai 1999 à juillet 2004), et aller en profondeur ; réordonner si utile. Les 63 articles ont été téléchargés et lus en texte intégral le 2026-11-29 (`original-sources/sos/`, exclu de git : texte protégé, à reformuler avec nos mots). Numéros entre parenthèses = parties de la série (SS).

- **Partie 1, Le son** : 1 Ondes et harmoniques (SS1) · 2 Sons sans hauteur : modes et bruit (SS2) · 3 Sources, modificateurs, contrôleurs : la carte d'un synthé (SS3, SS63).
- **Partie 2, Les modules** : 4 L'oscillateur (SS1, manuels) · 5 Phase et filtres (SS4) · 6 Pentes et pôles (SS5) · 7 Coupure, résonance, auto-oscillation (SS6) · 8 Enveloppes, gates et triggers (SS7) · 9 Au-delà de l'ADSR (SS8) · 10 Le VCA (SS9) · 11 Le LFO et la modulation (SS10).
- **Partie 3, Au-delà du soustractif** : 12 AM et modulateur en anneau (SS11) · 13 La FM (SS12, SS13) · 14 L'additive (SS14) · 15 Formants et voix (SS23) · 16 Vocodeur et sons extérieurs (SS15). Réalisé le 2026-12-09 en une leçon « Chœurs et voix » (slug `choirs`), placée dans la partie 5 « Imiter des instruments », après les cordes frottées.
- **Partie 4, Jouer et contrôler** : 17 Sample and hold, horloges, séquenceurs (SS16, SS17) · 18 Clavier mono : priorités, déclenchements, glide (SS18) · 19 Duophonie et polyphonie (SS19 à SS21) · 20 Effets : delay, chorus, reverb (SS22, SS60 à SS62).
- **Partie 5, Imiter des instruments** (chaque recette refaite sur le Messenger et le minilogue XD ; Reid utilise Minimoog, SH101, Axxe, MS20, JX10) : 21 Cuivres (SS24 à SS27) · 22 Cordes pincées et guitare (SS28 à SS30) · 23 Timbales, grosse caisse, caisse claire (SS31 à SS36) · 24 Cymbales, cloches, cowbell, claves (SS37 à SS41) · 25 Piano (SS42 à SS45) · 26 Ensembles de cordes et PWM (SS46, SS47) · 27 Cordes frottées et articulation (SS48 à SS51) · 28 Flûtes (SS52 à SS54) · 29 Orgue Hammond et Leslie (SS55 à SS59) · Imiter le thérémine (demande de l'utilisateur, 2026-12-15 : Physics Today 2025, Guitar World 2014, SS51, manuels).
- **Partie 6, Les grands sons du synthé** (demande de l'utilisateur du 2026-12-02 : des sons propres au synthé, qui n'imitent rien ; matière déjà sourcée dans `knowledge/synthesis/08` à `12`, sources à relire pour le site) : 30 Basses : ronde, pincée, sub (08) · 31 La basse acid (08, B5) · 32 Leads qui chantent : glide, vibrato, saturation (09) · 33 Synchro d'oscillateurs et lead sync (09, L5) · 34 Séquences et arpèges (10) · 35 Balayages de filtre (11, W1, W2, W9) · 36 Risers, chutes et transitions (11, W3 à W6) · 37 Wobble, sirènes et lasers (11, W7, W8, W10) · 38 Nappes (12, SS20) · 39 Cuivres de synthé (12, après la leçon 21) · 40 Plucks et stabs (12) · 41 Supersaw et unisson (sources à trouver).
- **Partie 7, Conclure** : 42 Le gros bouton rouge : penser un patch, puis assemblage sur les deux synthés (SS63) · Synthés légendaires (demande de l'utilisateur, 2026-12-15 : Moog 1964, The Henry Ford, SOS Clewes 1995, Mix 2011, Wiffen 2022, Reid 1998 et 2001, Roland, E&MM 1982 ; photos Wikimedia Commons sous licence libre, crédits sur chaque carte).

Écarts avec l'ordre de la série : le sample and hold rejoint le jeu et les séquenceurs, les effets (SS22, SS60 à SS62) sont réunis, les formants viennent avec l'additive, les leçons en ligne (Le son, L'oscillateur, Le filtre, Amplificateur et enveloppe) sont réécrites plus en profondeur et découpées (filtre en 3, enveloppe et VCA en 3). Chiffres techniques recoupés en N1 à N3 comme le veut la grille.


### Acoustique et perception
- **Rossing, Moore & Wheeler, *The Science of Sound*, 3e éd., Pearson / Addison Wesley, 2002.** N2. Audition, hauteur, timbre, gammes, musique électronique. Payant.
- **Sethares, *Tuning, Timbre, Spectrum, Scale*, 2e éd., Springer, 2005.** N2. Chapitre 3 lu (battements = écart des fréquences, rugosité vers 20 à 30 battements/s). Consonance et dissonance dépendent du timbre : pont entre synthèse et théorie. Brouillon 2004 sur le site de l'auteur : https://sethares.engr.wisc.edu/ttss.html

### Synthèse soustractive : théorie et pédagogie
- **Gordon Reid, *Synth Secrets*, Sound On Sound, 63 parties (1999 à 2004).** N4, colonne vertébrale pédagogique. https://www.soundonsound.com/series/synth-secrets-sound-sound . Parties clés : 1 (ondes, harmoniques), 3 (modificateurs, contrôleurs), 4 à 6 (filtres, résonance), 7 (enveloppes). Notes d'étude du dépôt : `knowledge/sources/`.
- **Jim Michmerhuizen, manuel de l'ARP 2600 (1971).** N3/N4, longtemps manuel d'enseignement. Original chez Korg ; chapitre d'initiation de l'auteur dans le manuel gratuit du TimewARP 2600.
- **Curtis Roads, *The Computer Music Tutorial*, 2e éd., MIT Press, 2023.** N2, encyclopédie, chapitre virtual analog. Payant.
- **Miller Puckette, *The Theory and Technique of Electronic Music*, World Scientific, 2007.** N2, gratuit : https://msp.ucsd.edu/techniques.htm (en https, le certificat est refusé ici : lire en http). Chapitre 10 lu (ondes classiques, impulsion = deux dents de scie décalées).

### Sources lues pour la leçon 1 « Le son » (réécrite le 2026-11-29)
- **Synth Secrets n° 1** (« What's In A Sound? », mai 1999), texte intégral : fil de la leçon (Pythagore et les rapports 1:2 et 2:3, attribution en partie légendaire ; corde fixée, ondes stationnaires, modes entiers ; série harmonique f à 8f ; résonances d'une pièce et tuyaux d'orgue ; Fourier ; scie à 1/n réduite à cinq harmoniques).
- **Joe Wolfe (UNSW)**, « Strings, standing waves and harmonics » : série f, 2f, 3f ; seules les octaves sont justes, 7e et 11e harmoniques entre deux notes tempérées. « Hearing curves » : oreille la plus sensible vers 1 à 4 kHz, les enfants entendent encore 16 kHz, l'aigu baisse avec l'âge. Les « 20 Hz à 20 kHz » de l'ancienne version ne sont pas repris (non confirmés par une source lue).
- **Puckette**, section 10.4 (équations lues en image) : scie = somme de sin(nωt)/n ; carré = impaires en 1/n ; triangle = impaires en 1/n².
- Écarts en cents de la série harmonique calculés (1200 × log₂) : 3e et 6e +2, 5e −14, 7e −31.
- Pas de morceau de référence (`SongRef`) dans cette leçon : aucune source lue ne relie un titre des artistes de l'utilisateur à ces notions.

### Sources lues pour la leçon 3 « Le filtre »
- **Synth Secrets n° 5 et 6** lus le 2026-11-29 (soundonsound.com accessible) : coupure à −3 dB, 6 dB/octave par étage, 4 pôles avec zones à 6, 12, 18 dB, chaque filtre sonne différemment ; passe-haut, passe-bande, résonance et Q, léger creux du grave, auto-oscillation.
- **Julius O. Smith, *Introduction to Digital Filters*** (CCRMA) : Butterworth d'ordre N, |H|² = 1/(1 + ω^2N), coupure = −3 dB.
- **Huovilainen, DAFx 2004** (lu le 2026-12-01) : échelle de Moog, quatre étages à −3 dB chacun à la coupure (−12 dB en tout), résonance par retour inversé, tanh à chaque étage. Modèle du filtre du moteur (`src/lib/va/dsp.ts`), courbe du labo calculée par la formule du circuit linéaire (`src/lib/filter.ts`) ; le labo s'auto-oscille.
- **Manuels** : Messenger p. 11-12 et 16-17, minilogue XD p. 20-21 (le XD n'a qu'un passe-bas, pente non précisée).

### Sources lues pour la leçon 6 « Pentes et pôles » (2026-12-01)
- **Synth Secrets n° 5** (« Further With Filters », septembre 1999), texte intégral : coupure à −3 dB, 6 dB par octave (exemple à 1 kHz), scie à 100 Hz filtrée à 3 kHz (30 harmoniques intactes, juste plus sourd), échelles logarithmiques, pôles (image du piquet de tente, transformée de Laplace), étages passifs qui interagissent (quatre coudes), filtres actifs (amplificateurs entre étages), tolérances des composants, zones à 6, 12, 18 dB, Minimoog et ARP, MS20 et SEM, Fénix à 5 pôles, ARP 4075. Le « 12 kHz » de l'ARP 4075 n'est pas repris (chiffre non recoupé).
- **J. O. Smith** (filtre RC, Butterworth) et **Huovilainen** (−12 dB à la coupure de l'échelle à 4 étages) : divergence sur la définition de la coupure, dite dans la leçon.
- **Manuels** : Messenger p. 16-17 (modes par mélange des sorties des pôles, 4P 24 dB, 2P 12 dB « un peu plus brillant ») ; minilogue XD p. 21 (pente non précisée, pas de choix).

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

## Théorie musicale (module 1 du site)

Décidé avec l'utilisateur le 2026-11-29 : extension jazz facultative (oui), lecture de portée (non).

### Approfondissement (proposition du 2026-11-29, à valider par l'utilisateur)
Demande de l'utilisateur : approfondir la théorie, contrepoint compris, sur des sources reconnues, et pouvoir s'en servir **à la basse et au synthé**. Toujours sans portée : chaque exemple se voit sur clavier, manche et une vue « deux voix » (nouvel îlot à créer : deux lignes superposées, intervalles et mouvements nommés), et s'entend au piano et à la basse.

Sources lisibles ici (vérifié le 2026-11-29) : **Open Music Theory v1** (Shaffer, Hughes, Moseley, Hybrid Pedagogy, 2014, CC BY-SA 4.0, https://openmusictheory.github.io/ : contrepoint par espèces 1 à 4, basse chiffrée et basse continue, notes étrangères, fonctions, syntaxe de la phrase, cadences, accords appliqués, mélange modal, modulation, progressions et forme pop/rock, syncope) ; **Hutchinson** (déjà utilisé : ch. 10 notes étrangères, 11 analyse mélodique, 12 forme pop, 13 phrases, 14 textures et lignes de basse, 16 basse chiffrée, 17-21 chromatisme) ; **Fux, *Gradus ad Parnassum*, 1725** (source primaire, latin, domaine public, IMSLP) ; **Everett 2004** et **de Clercq et Temperley 2011** (déjà lus). La v2 d'Open Music Theory (pressbooks) refuse toujours la lecture automatique (403).

- **Partie 1, Les bases** : notes et octaves · intervalles · gammes · accords · tonalité et degrés (en ligne) · modes dans le rock · rythme et mesure · syncope et groove (OMT, « Syncopation in pop/rock music »).
- **Partie 2, Ligne et contrepoint** : deux voix, quatre mouvements (OMT « Types of motion ») · consonance et dissonance (pont avec les harmoniques du module synthèse) · écrire une ligne : le cantus firmus · note contre note (1re espèce) · deux contre une : notes de passage (2e) · quatre contre une : broderies (3e) · retards et syncopes (4e) · contrepoint fleuri et notes étrangères (5e espèce d'après Fux ; Hutchinson 10).
- **Partie 3, Harmonie et basse** : la basse comme fondation : basse chiffrée et renversements (OMT, Hutchinson 16) · fonctions et syntaxe de la phrase · cadences · accords de septième et notes à tendance (sorti de l'extension jazz) · dominantes secondaires · mélange modal · moduler · lignes de basse remarquables : pédales, descentes chromatiques, lamento (Hutchinson 14.7 et 21.7, OMT).
- **Partie 4, Harmonie rock et pop** : progressions types (doo-wop, singer-songwriter, « puff », plagales : OMT, de Clercq et Temperley) · le blues · les systèmes tonaux du rock (Everett 2004).
- **Partie 5, Phrase et forme** : motif et phrase (Hutchinson 11) · phrase, période, phrase-phrase (« sentence ») (Hutchinson 13, OMT) · forme couplet-refrain (Hutchinson 12, OMT).
- **Partie 6, Appliquer** : une basse en contrepoint de la mélodie · voicings et conduite des voix au synthé (nappes, 4 voix du minilogue XD) · lignes de lead, d'arpège et de séquence · textures d'accompagnement (Hutchinson 14).
- **Extension jazz** (inchangée, facultative) : le II-V-I · le blues jazz.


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

Angle : partir du rock et de la musique populaire, remonter aux règles classiques quand elles éclairent. Double vue clavier et manche de basse ; pont avec la synthèse (harmoniques, intervalles, consonance) et avec la future basse.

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

## Basse électrique (module 3 du site)

Cadré avec l'utilisateur le 2026-11-29 : niveau intermédiaire, basse 4 cordes Mi La Ré Sol, tablature.

### Sources lues pour la leçon 1
- **Fender, *Owner's Manual for Fender Bass Guitars*.** N3. Accordage 4 cordes E A D G, harmonique de 12e case au milieu exact de la corde, réglage de l'intonation (harmonique contre note frettée). La page de support Fender renvoie 404 ; copie lue sur archive.org (lien dans la leçon).
- **Joe Wolfe, UNSW** (voir théorie musicale).

- **Senn, Kilchenmann, von Georgi & Bullerjahn, *Frontiers in Psychology* 7:1487, 2016** et **Kilchenmann & Senn, *Frontiers in Psychology* 6:1232, 2015.** N1, libre accès (PMC). Microtiming en funk et swing : version recalée et version jouée jugées aussi groovy, écarts exagérés pénalisés ; basse pas systématiquement en avance ou en retard (médianes −10 ms basse, −8 ms batterie).
- **Bass Musician Magazine** (Kevin Guin, 2020) et **No Treble** (Marek Bero, 2026). N4 : notes étouffées (technique, rôle rythmique), sans chiffres. Pas de source N1-N3 trouvée sur cette technique ; blogs de cours exclus.

### Sources lues pour la leçon 5 « Grooves rock et Motown »
- **Académie française, 9e éd., « syncope »** (définition musicale).
- **Everett, MTO 2004, § 16** : boogie de la basse et du piano en majeur dans le blues-rock ; septième mineure d'ornement sur I et IV.
- **Chris Jisi, Guitar World 2024**, reprise du dossier *Bass Player* de février 2007 (Rainey, Chen, Armstrong, Babbitt, Jamerson Jr.). N4 : fondamentale-quinte-octave, demi-tons chromatiques sur temps faible, cordes à vide en tonalité à bémols, dialogue avec la grosse caisse. Aucune source N1-N3 trouvée sur le style de Jamerson : l'article du *Journal of the Society for American Music* (2019) traite de qui a joué quoi, pas du style ; le mémoire de Texas State n'était pas accessible (erreur de certificat) et reste un travail d'étudiant ; *Standing in the Shadows of Motown* (Slutsky) n'est pas en ligne.
- Lignes de la leçon : exercices originaux. La tablature accepte maintenant `~` (liaison) pour écrire une syncope.

### Morceaux ajoutés aux leçons 1 à 5 (sources lues, presse spécialisée N4 : explications, aucun chiffre)
- **Manche** : Aerosmith « Sweet Emotion » (Tom Hamilton : La de la case 12 sur la corde de La, corde à vide, case 7 de la corde de Ré ; Nick Wells, Guitar World, 19/12/2023) ; Joy Division « Love Will Tear Us Apart » (Peter Hook joue haut car les graves étaient inaudibles sur son ampli, cordes de Ré et de Sol, Ian Curtis l'encourage ; Premier Guitar, Adam Perlmutter, 2/8/2017, et Guitar World, Nick Wells, 9/8/2025).
- **Placement** : Chic « Everybody Dance » (thème de 4 mesures en doubles croches, pouce et index serrés ; Bill Leigh, Guitar World, 5/7/2025).
- **Arpèges** : Muse « New Born » (arpèges dans l'intro, accord Si7/Ré♯ ; Nick Wells, Guitar World, 21/12/2022) ; citations de Tom Hamilton (Bass Player, mars 1995, repris par Guitar World 9/6/2023) et de Chris Wolstenholme sur le refus de la fondamentale seule.
- **Approches** : Muse « Hysteria » (doubles croches, approches chromatiques ; Guitar World 2022). Année 2003 donnée par l'article.
- **Grooves rock et Motown** : Chic « Good Times » (fondamentales, syncope, cordes de Mi et de La dans les cinq premières cases ; Guitar World 2025) ; Led Zeppelin « Ramble On » et John Paul Jones (influences Duck Dunn, Motown, Jamerson ; notes et rythmes qui complètent la batterie, Bass Player 2013 ; Nick Wells, Guitar World, 9/3/2025).
- **Main gauche** : Häger-Ross et Schieber, *Journal of Neuroscience* 20(22), 2000 (N1, indépendance des doigts : majeur et annulaire les moins libres) ; Varieschi et Gower, arXiv:0906.0127, 2009 (place des frettes, 2^(−n/12)) ; fiche Fender Player Precision Bass (diapason 864 mm) ; Led Zeppelin « Ramble On », transcription d'Oliver Poschmann, bonedo, 26/11/2026 (97 BPM, couplet cases 7 à 13). Aucune source N1-N3 trouvée sur les systèmes de doigté à la basse (un doigt par case, 1-2-4) : présentés comme des options, justifiées par la largeur des cases et l'anatomie.
- **Main droite** : Carral, ASA, communication 4pMUa5 (version grand public, médiator contre doigt, largeur du doigt, point d'attaque) ; base IDMT-SMT-Bass (Abeßer, Lukashevich, Schuller, Fraunhofer IDMT : cinq attaques) ; Häger-Ross et Schieber 2000 ; The Killers « Mr. Brightside », transcription de Thomas Meinlschmidt, bonedo, 11/06/2026 (148 BPM, médiator, coups vers le bas). Article ICASSP 2010 d'Abeßer non lu (dépôt Fraunhofer refusé). Aucune source N1-N3 sur alternance et ratissage : présentés comme des usages.
- **Étouffer, liés, harmoniques, double cordes, aigu, tapping** : IDMT-SMT-Bass (types d'attaque, notes mortes) ; Varieschi (harmoniques, nœuds) ; Hutchinson 5.2 (intervalles) ; bonedo : Play-Alike Flea (« Give It Away »), Royal Blood, 8 Tipps Flageoletts (Meinlschmidt, 2024), basslines des années 80 (« Love Will Tear Us Apart »), Tapping Teil 1 (Meinlschmidt, 2022) ; Premier Guitar 2017 (Peter Hook). PDF « Panic Station » refusé (non contourné). Aucune source N1-N3 sur l'étouffement et le tapping.
- **L'instrument et l'ampli** : Mohamad, Dixon et Harte (DAFx 2017, peigne du micro et de l'attaque) ; Tillman (till.com, Jazz Bass : micros à 152 et 57 mm du chevalet, N4) ; Carral (ASA) ; Varieschi et Gower (Mersenne, compensation) ; manuel Fender des basses (courbure 0,012 à 0,014 po en case 7, 6/64 po en case 17, hauteur des micros) ; Yamaha Hub (ordre des réglages) ; manuel Ampeg SVT-7PRO (pad, gain, compresseur 10:1, bandes et plages de l'égaliseur, 600 W sous 8 Ω, 1 000 W sous 4 Ω, sortie directe) ; Radial JDI (fiche) ; Paul White, SOS 1999 (DI, micro, phase, N4) ; Joy Division « Love Will Tear Us Apart » (Premier Guitar 2017). Refusés ou introuvables : pages d'assistance Fender (403/404, manuel PDF lu à la place), tensions D'Addario, Suzuki et Takeshima (JASA 2004).
- Pas trouvé ou pas retenu : rien de sourcé sur les notes étouffées d'un bassiste de la liste ; durées de notes chez Edwards (citation de Jerry Barnes vue seulement dans un résumé de recherche, pas lue) ; aucune source sur Fraiture (Strokes) pour les croches. Années omises quand l'article lu ne les donne pas.

### Tablatures tirées de vrais morceaux (transcriptions bonedo lues en PDF)
- **Sweet Emotion** (Aerosmith), Thomas Meinlschmidt, bonedo, 6/3/2023, PDF « Sweet_Emotion_Bassline » : couplet (La case 5 corde de Mi, octave case 7 corde de Ré, Sol case 3 lié) dans « Le manche » ; intro (autour de La7) dans « Arpèges ». GW écrit le couplet case 12 et corde à vide : mêmes notes, autre doigté, dit dans la leçon.
- **Good Times** (Chic), Thomas Meinlschmidt, « Play-Alike Bernard Edwards », bonedo, 6/2/2025, PDF du couplet : mesures 1-2 (Mim7, Mi7sus4), noires piquées, dans « Placement » (version piquée transcrite, puis la même tenue). Tempo du site (100) choisi pour l'exercice, pas celui du disque.
- **Hysteria** (Muse), Oliver Poschmann, bonedo, 2/7/2019, PDF du couplet (93 BPM, accords Lam Mim Rém Lam) : mesures 3-4 (descente chromatique Do Si Si♭ vers La) dans « Approches ».
- **Tempos figés** (tablatures de transcription, `locked`) : Hysteria 93 (bonedo) ; Sweet Emotion 96 à la noire (Jaime Vazquez, Bass Musician Magazine, septembre 2014) ; Good Times 116 (partition officielle Warner Chappell, fiche Musicnotes MN0095939 ; d'autres éditions donnent 110 à 112).
- PDF refusés (accès refusé par le stockage, non contournés) : « Ramble On » (Led Zeppelin), autres exemples Edwards (« We Are Family »…). Restent des exercices originaux : notes étouffées, syncope, boogie, ligne Motown, formes d'arpèges.

### Plan du module (mis à jour le 2026-11-29)
Demandes de l'utilisateur : être **exhaustif**, son de la basse compris ; plusieurs leçons d'effets (rock, post-punk, indie en utilisent beaucoup) ; accès libre à toutes les leçons ; illustrer chaque son par de vrais morceaux. 55 leçons en sept parties (titres, ordre et prérequis dans `course.ts`) :

- **Les bases** (en ligne) : manche, placement, arpèges, approches, grooves rock et Motown.
- **Technique** : main gauche · main droite (doigts, ratissage, médiator, pouce) · étouffer les cordes (bruits parasites, à distinguer des notes étouffées rythmiques de « Placement ») · liés, glissés, vibrato (glissés : piste « Give It Away » des Red Hot Chili Peppers, demande de l'utilisateur, à sourcer) · harmoniques (pont avec « Le son ») · double cordes, accords et grattage (accords ou cordes grattés au médiator ou aux doigts, saturés : piste « Sabotage » des Beastie Boys, demande de l'utilisateur, à sourcer) · jouer mélodique dans l'aigu · tapping.
- **L'instrument et l'ampli** : micros (filtre en peigne, labo envisagé) · où et comment attaquer (le timbre ; le geste est dans « Main droite ») · cordes et réglages · ampli · égaliser la basse · en studio et sur scène.
- **Les effets** : comment marche une pédale (bypass, buffer, alimentation, mélange clair et traité pour garder le grave) · compression et dynamique (compresseur, limiteur, noise gate) · saturation, distorsion, fuzz (et mélange en parallèle) · filtre d'enveloppe, wah, synthé basse (pont avec le filtre et l'enveloppe) · octaver et hauteur · chorus, flanger, phaser, trémolo (pont avec le LFO) · délai, réverbération et looper · chaîne et boucle d'effets.
- **Styles et grooves** (chaque leçon a un encadré « le son du style » : micro, attaque, ampli, effets, sourcé) : funk · disco · funk rock et slap · rap metal et fusion · hip-hop et jazz rap · hard rock, blues rock et shuffle · post-punk et new wave · indie et post-punk revival · grunge et rock alternatif · stoner et fuzz · prog et mesures impaires · rock psyché et électro · country rock et soft rock · reggae et dub · grooves latins · ballades.
- **Construire et improviser** : lire une grille · écrire une ligne · pédale, renversements, basses slash · fills · la basse dans l'arrangement · modes à la basse · relever à l'oreille · solo · walking bass (extension jazz).
- **Pratique** : jouer avec le batteur · travailler son temps · posture et santé (études médicales N1 à chercher).

### Morceaux de référence (artistes de l'utilisateur, répartition provisoire)
À confirmer leçon par leçon avec une source (interview, transcription, manuel) avant d'écrire quoi que ce soit sur le jeu ou le matériel ; le morceau précis se choisit à ce moment-là.
- Disco : Chic (Bernard Edwards), Sister Sledge.
- Funk rock et slap : Red Hot Chili Peppers (Flea).
- Liés, glissés : Red Hot Chili Peppers (« Give It Away », Flea). Double cordes, accords et grattage : Beastie Boys (« Sabotage »).
- Rap metal et fusion : Rage Against the Machine (Tim Commerford).
- Hip-hop et jazz rap : Digable Planets.
- Hard rock, blues rock, shuffle : Led Zeppelin (John Paul Jones), Aerosmith (Tom Hamilton).
- Post-punk et new wave : Joy Division (Peter Hook), David Bowie.
- Indie et post-punk revival : The Strokes (Nikolai Fraiture), Franz Ferdinand, The Killers, Blur (Alex James), Kasabian.
- Grunge et rock alternatif : Nirvana (Krist Novoselic), Pixies (Kim Deal), Alice in Chains, Radiohead (Colin Greenwood).
- Stoner et fuzz : Queens of the Stone Age, Royal Blood (Mike Kerr), Muse (Chris Wolstenholme).
- Prog et mesures impaires : Tool (Justin Chancellor), King Crimson (Tony Levin).
- Rock psyché et électro : MGMT, Kasabian.
- Country rock et soft rock : Eagles.
- Leçons d'effets et de son : les mêmes artistes, selon ce que les sources documentent (fuzz, octaver, chorus, médiator…).
- Leçons déjà en ligne (bases, et aussi synthèse et théorie) : morceaux à ajouter après coup, même règle de sources.

Sources à chercher (pistes, non lues) : Fletcher et Rossing, *The Physics of Musical Instruments* (N2, corde pincée, point d'attaque) ; articles de l'*American Journal of Physics* et du *JASA* sur le micro magnétique (N1) ; Zölzer, *DAFX: Digital Audio Effects* (N2, compression, distorsion, filtres) ; manuels d'amplis et de pédales de basse (N3).

### Pistes (non lues à ce jour)
À cadrer. Pistes notées au départ (à vérifier) : méthodes de Carol Kaye et de Chuck Rainey, *Standing in the Shadows of Motown* (Allan Slutsky, sur James Jamerson), *Music Theory for the Bass Player* (Ariane Cap), *The Foundations of Rock* (Everett).
