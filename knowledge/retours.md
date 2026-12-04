# Journal des retours d'essai

Chaque fois que l'utilisateur essaie une fiche et fait un retour, on note ici ce qui a été corrigé et **la leçon générale** :
c'est la mémoire d'apprentissage du projet. Relire ce fichier avant de créer une nouvelle fiche.

Format :

```
## AAAA-MM-JJ : <fiche>
- Retour : « … » (mots de l'utilisateur)
- Correction : PARAM ancien → nouveau
- Leçon : règle générale à réutiliser (ou « spécifique à ce son »)
```

---

## 2026-10-15 : Cerrone, Supernature (Séquence)
- Retour : « on dirait celle de la basse ; regarde la rhythm guitar sur Songsterr, c'est elle qui fait la séquence »
- Correction : séquence Si bémol, Si, Do (relevée sur des tablatures basse) → 16 doubles croches sur Do5, transposées Do / Si bémol / Do d'après la piste « Rhythm Guitar » (Songsterr 3566610, mesures 6 à 10)
- Leçon : pour relever une séquence de synthé, ne pas partir de la tablature basse : chercher la piste qui joue réellement la partie (sur Songsterr, souvent une piste guitare ou clavier qui transcrit le synthé) et vérifier qu'elle diffère de la basse.

## 2026-10-15 : Donna Summer, I Feel Love (Bass)
- Retour : l'utilisateur montre les mesures 41 à 44 de la tablature : « le vrai enchaînement c'est ça » (Do, Mi bémol, Fa, Sol, une mesure chacun)
- Correction : séquence de 16 pas + liste de transpositions calquée sur l'intro (Do 24 mesures, Mi bémol 4, Fa 4, Sol 3) → séquence de 64 pas qui contient la boucle de 4 mesures, écho compris
- Leçon : retenir la boucle caractéristique du morceau, pas le découpage de l'intro. Quand la boucle tient dans les 64 pas du Messenger, l'écrire en entier plutôt que de la faire transposer à la main.

## 2026-10-16 : College & Electric Youth, A Real Hero (Bass) ; Nine Inch Nails, Into the Void (Bass)
- Retour : « les basses sonnent un peu dull, sans profondeur ; le cutoff retire vite beaucoup de caractère sur le Messenger »
- Correction : A Real Hero CUTOFF 9:00 → 10:00, RES BASS OFF → ON ; Into the Void CUTOFF 10:00 → 11:00, RES BASS OFF → ON
- Leçon : sur le Messenger, le ladder 4 pôles éteint vite le son quand le CUTOFF est bas, et la RESONANCE creuse le grave si RES BASS est OFF (manuel p. 17 et tutoriel p. 10-12). Méthode CUTOFF (corps) + EG AMOUNT (attaque, en %) et critère RES BASS (basse + RESONANCE ≥ 9:30 + passe-bas ; jamais pour acid, lead, arpège) : `knowledge/machines/messenger.md`.

## 2026-10-17 : basses Messenger repassées avec la méthode CUTOFF + EG AMOUNT
- Retour : « repasse les 9 fiches avec la méthode » (suite au retour sur A Real Hero et Into the Void)
- Correction : CUTOFF remonté (Thriller 9:00 → 10:30 et EG +40 → +30 %, Veridis Quo basse 9:00 → 10:30, Little Dark Age 8:30 → 10:00, Smalltown Boy 9:30 → 10:30, Stylo 9:30 → 10:30) ; RES BASS ON selon le critère (Veridis Quo basse, Smalltown Boy, I Feel Love, Supernature séquence, Enjoy the Silence, Perfect Kiss 2) ; CUTOFF bas gardé pour I Feel Love et Supernature (le « marteau » et le « dut » sont voulus)
- Leçon : appliquée d'office aux nouvelles fiches via `knowledge/machines/messenger.md` ; ces réglages restent à valider à l'essai.

## 2026-10-17 : toutes les fiches Messenger, calibration du CUTOFF
- Retour : « franchement le cutoff est vraiment en général trop bas pour le 4P LOW PASS, ou alors il faut compenser par l'EG très haut » ; le corps sonne juste vers 1:00-2:00
- Correction : sur les 20 fiches Messenger, CUTOFF +3 h (plafonné à MAX) et EG AMOUNT −1 h 30 (au moins +10 %) pour garder à peu près le même pic ; textes recalés
- Leçon : premier point de calibration réel du Messenger. Le corps d'une basse en 4P LOW PASS se règle vers 1:00-2:00, pas 9:00-11:00 ; l'EG AMOUNT reste modéré (+10 à +30 %). Mis à jour dans `machines/messenger.md`, `archetypes.md` et la skill sound-sheet.

## 2026-11-21 : College & Electric Youth, A Real Hero (Bass), première fiche corrigée par mesure
- Retour : l'utilisateur fournit le morceau complet (MP3 320 kbit/s) pour l'analyse audio
- Correction : boucle relevée sur la basse isolée (Do 8, Fa 6, Ré 7, Do 3, Si bémol 6, Do 2 croches) au lieu des tablatures IA ; gate 70 → 90 % ; EG AMOUNT 12:45 → 1:15 ; DECAY filtre 10:30 → 10:00 ; SUSTAIN ampli 10:30 → 12:00 ; confiance 1 → 2
- Leçon : la mesure confirme le retour « dull » d'octobre (repos du filtre bien plus ouvert que les 170 Hz de Reverb Machine) ; les tablatures IA donnent les bonnes notes mais pas toujours les bons changements. Les cordes (partie polyphonique) ne se relèvent pas avec le suivi de hauteur monophonique.

## 2026-12-02 : a-ha, Take On Me ; Depeche Mode, Enjoy the Silence ; College & Electric Youth, A Real Hero ; Nine Inch Nails, Into the Void (Bass)
- Retour : écoutées sur le site, les basses de Take On Me, A Real Hero et Enjoy the Silence « ne sonnent absolument pas comme elles devraient » et « les notes ne sont pas bonnes »
- Correction : octave (les grilles sont écrites deux octaves au-dessus du son, mais les fiches réglaient 16', qui ne descend que d'une octave : OCTAVE 1 et 2 sur 32', aussi pour Into the Void) ; Take On Me : grille relue dans le projet Ableton d'Imaginando (Si1, Mi2, La1, Ré2, Do dièse 2 ; un Mi en trop retiré) ; Enjoy the Silence : grille reprise de la tablature ilovetabs (Do2/Do3, Mi bémol 2/3, 112 BPM), l'ancienne avait un autre rythme et sonnait trois octaves trop haut
- Leçon : vérifier l'octave réelle d'une basse avec le manuel (en 8', le premier Do du clavier sonne Do4, 261 Hz ; 16' = une octave plus bas, 32' = deux). Songsterr refuse désormais les outils automatiques : ne plus s'en servir, chercher un projet DAW publié (Imaginando), une tablature lisible ou un extrait audio de l'utilisateur.

## 2026-12-03 : Donna Summer, I Feel Love ; a-ha, Take On Me (Bass)
- Retour : I Feel Love une octave trop haut, et « ce n'est pas 4 notes mais 2 puis 1 : c'est le délai en stéréo à droite qui fait le taff » ; Take On Me : la ligne légendaire est l'intro en octaves (tablature fournie), et le son manque de « fake bass synth slap »
- Correction : I Feel Love : grille réduite aux croches jouées (Do, Do, Sol, Si bémol), nouvel attribut `sequence.echo` (écho externe d'une double croche, direct à gauche, écho à droite, joué par le site), une octave plus bas (Do3 doublé en Do2). Take On Me : grille = intro (Si1 et Si2 en octaves, mesures 9 à 12), deux scies au lieu de deux triangles, CUTOFF à midi, EG AMOUNT +60 %, DECAY filtre 9:30
- Leçon : un écho fait partie de la ligne entendue mais pas de la grille ; mesurer le timbre sur le moteur (énergie au-dessus de la 6e harmonique : 0 % avec deux triangles, même filtre ouvert ; 12 % à l'attaque avec deux scies, nulle après 60 ms). Règles ajoutées à la skill sound-sheet (séquence, octave réelle, timbre qui claque).


## 2026-12-03 : Donna Summer, I Feel Love (Bass), second retour
- Retour : « beaucoup mieux », mais il faut un petit peu d'attaque sur l'enveloppe de volume, et pas assez de dynamique sur l'EG AMOUNT ; le son manque de « dynamique »
- Correction : ATTACK de l'ampli 7:00 → 8:00 (quelques ms), EG AMOUNT 1:00 → 2:00 (+20 → +40 %)
- Leçon : sur le moteur du site, l'attaque passe de 18 % d'énergie au-dessus de la 6e harmonique à 0 % en 80 ms : un EG AMOUNT de +20 % était trop timide pour un « marteau ».
- Suite : avec l'EG AMOUNT plus fort, le corps devenait trop clair : CUTOFF 12:30 → midi (sur le moteur : 19 % d'aigus à l'attaque, 1 % dès 60 ms au lieu de 5 %). Monter l'EG AMOUNT d'une basse appelle souvent à baisser le CUTOFF d'autant.

## 2026-12-03 : a-ha, Take On Me (Bass), timbre FM
- Retour : le son doit être plus « FM » : basse FM du DX7, percussive, sèche et claquante, régulière, légèrement métallique sans agressivité, compacte (peu de place dans le grave)
- Correction : FM « à la DX7 » : OSC 1 triangle en 32' comme modulateur muet (MIXER OSC 1 à 0), OSC 2 scie en 16' comme porteuse, MOD AMOUNT 1:30 → 3:00, SUB OSC retiré ; CUTOFF 1:30, EG AMOUNT +40 % ; ampli plus sec (DECAY 10:30, SUSTAIN 9:00)
- Leçon : sur le moteur, une FM 1:1 entre triangles reste presque sinusoïdale (index de 2 au plus) ; une porteuse une octave au-dessus du modulateur groupe le spectre autour de la 2e harmonique : fondamental à 8-35 % de l'énergie au lieu de 70 % (basse compacte), aigus à 30 % à l'attaque. Pour une basse FM sur le Messenger : modulateur muet, porteuse une octave plus haut.

## 2026-12-03 : College & Electric Youth, A Real Hero (Bass)
- Retour : « la basse commence au Fa et pas à Do » ; les notes ont un decay beaucoup plus rapide
- Correction : boucle décalée pour partir de Fa (Fa 6, Ré 7, Do 3, Si bémol 6, Do 10 croches), confirmée par la grille d'accords de guitartabs.cc (Fa | Ré m, Do | Si bémol | Do) ; DECAY filtre 10:00 → 9:00, ampli DECAY 11:00 → 10:00, SUSTAIN 12:00 → 0, RELEASE 11:00 → 9:30 ; sources Songsterr retirées
- Leçon : une boucle mesurée sur l'audio a les bonnes notes mais pas forcément le bon départ : le caler sur la grille d'accords publiée (premier accord). Le « volume à 75 % en milieu de note » mesuré sur la basse isolée par Demucs ne correspondait pas à l'écoute : méfiance sur l'enveloppe d'ampli mesurée après séparation.
- Suite : « de la reverb sur ce son », « plus de notes de Fa au début, pas assez de low end, pas assez de dynamique ». Correction : les fiches jouent désormais à sec sur le site (la petite réverbération commune du site s'ajoutait à tout) ; Fa sur toute la première mesure (8 croches au lieu de 6) ; SUB OSC 1:00 ; EG AMOUNT +25 → +40 % et CUTOFF 1:00 → 12:30.
- Suite : « c'était bien 6 Fa » (retour à Fa 6, Ré 7), encore plus de grave (SUB OSC 1:00 → 3:00), et un Si de passage entre Si bémol et Do (une croche avant le Do), que la mesure Demucs n'avait pas vu.
- Suite : « clairement pas assez de dynamique avec l'enveloppe de filtre et l'EG AMOUNT, comme souvent (tu fais cette erreur) ». Correction : CUTOFF 12:30 → 11:30, EG AMOUNT +40 → +80 %, DECAY filtre 9:00 → 9:30 (moteur du site : brillance vers 900 Hz pendant 30 ms puis vers 200 Hz, au lieu de 250 Hz presque partout). Cause : la règle « EG AMOUNT +10 à +30 % » de `machines/messenger.md`, de `08-basses.md` et de la skill sound-sheet ; corrigée partout (basse pincée : +50 à +80 %, CUTOFF plus bas).

## 2026-12-03 : Liquido, Narcotic (Lead)
- Retour : mauvaise tablature (rythme faux) ; son trop fermé, « clairement deux sawtooth en oscillateurs ». Tablature des mesures 13 à 16 fournie par l'utilisateur.
- Correction : grille refaite en 64 doubles croches (notes piquées séparées par des silences, chaque mesure attaquée une double croche avant le temps et tenue, vibrato sur les tenues) ; Clock Div remis à 1/16 ; deux scies (WAVESHAPE 1 et 2 à midi), OSC 2 à 4:00, CUTOFF 1:00 → 2:30, EG AMOUNT +50 → +30 %, SUSTAIN ampli à midi.
- Leçon : les tablatures Ultimate Guitar de 2001 avaient les bonnes notes mais lissaient le rythme en croches régulières. Une tablature qui ne note ni silences ni anticipations est suspecte pour un riff de synthé : le dire et demander la tablature de l'utilisateur plutôt que d'en déduire le rythme. Un lead « numérique » des années 90 n'est pas forcément sombre : partir de deux scies ouvertes, pas d'un carré filtré.
- Suite : « le 2P LOW PASS serait mieux », release et decay à allonger. Correction : 2P LOW PASS ; ampli DECAY 11:00 → 12:30, RELEASE 9:30 → 11:30 ; filtre DECAY 10:00 → 11:00, RELEASE 9:00 → 11:00 (sinon le filtre se ferme pendant la release). Leçon : un riff piqué au séquenceur garde une release longue (le gate coupe, la note résonne dans le silence) ; pour un lead numérique brillant, le 2 pôles plutôt que le 4.
- Suite : « le dernier Fa de la mesure est trop tôt, ça casse le rythme », release légèrement trop longue ; extrait AAC du morceau fourni. Mesure des attaques (onset + CQT, mix complet) : mesures 2 et 3 conformes à la tablature à 0,1 double croche près ; mesure 4 : Sol bémol sur la 12e double croche, dernier Fa sur la 15e (tablature : 11e et 13e). Correction de la grille ; RELEASE ampli 11:30 → 10:30, filtre 11:00 → 10:30. Leçon : avec un extrait, caler la grille sur les attaques mesurées (pas = 60 / tempo / 4, origine prise sur une note tenue connue) : précis à quelques ms sur un riff exposé, même dans le mix.
- Suite : « en terme de son c'est pas encore tout à fait la même chose, analyse pourquoi ». Spectre mesuré sur l'extrait (mix) : fondamentale 5 à 20 dB sous les harmoniques 2 à 8 (bosse vers 2 kHz, chute au-delà de 3 kHz), harmoniques paires plus fortes que les impaires, spectre identique à l'attaque et pendant la note, stéréo (corrélation 0,84), silences remplis (ambiance), vibrato d'environ 10 cents. Une scie dans un passe-bas ne peut pas donner une fondamentale plus faible que l'harmonique 2 : la fiche était fausse dans son principe. Correction, choisie en comparant les spectres rendus par le moteur du site (écart moyen 17 dB → 5 dB) : OSC 2 en 4' (paires renforcées), BAND PASS à 1:15, RESONANCE 9:00, EG AMOUNT à 0, KB TRACKING OFF, désaccord réduit. Leçon : avec un extrait, comparer le profil d'harmoniques (h1 à h14, en dB sous h1) de l'original et du rendu avant de choisir le mode de filtre ; paires > impaires = oscillateur à l'octave ; fondamentale faible = passe-bande ou passe-haut.
- Suite (écoute de l'essai chorus + reverb) : plus de vibrato sur les notes tenues, moins de reverb, plus de chorus, octave du haut moins forte. Correction : MIXER OSC 2 4:00 → 2:00 ; vibrato LFO 2 vers PITCH, RATE 3:30 (environ 5,5 Hz), molette 25 % sur les tenues ; effets externes conseillés : chorus mix 40 %, reverb 1 s à 10-15 %. Leçon : la mesure de largeur sur le mix (corrélation 0,83) sous-estimait le chorus à l'oreille ; le vibrato mesuré (10 cents) aussi : l'oreille de l'utilisateur prime.
- Suite : un peu moins de chorus, un peu moins de vibrato, et un son stéréo : « le lead devrait être joué sur le minilogue XD ». Correction : fiche minilogue XD refaite (deux scies 8' et 4', VCO 2 à 650, CUTOFF 900, RESONANCE 600, sans EG ni KEYTRACK, LFO sur PITCH INT 19, CHORUS Stereo 30 %, REVERB Room 12 %), grille de 64 pas jouée au clavier (`hand: true`, nouveau dans le schéma du XD : le séquenceur n'a que 16 pas) ; la carte de la leçon passe sur le XD. Fiche Messenger gardée (molette 15 %, chorus externe 30 %). Sur le site, le chorus des fiches XD sortait en mono (deux lignes au centre) : lignes à gauche et à droite, réverbération répartie. Leçon : son qui dépend d'un chorus stéréo = minilogue XD d'emblée (règle « Choisir la machine »), même pour un lead mono ; le filtre 2 pôles du XD ne fait pas de passe-bande : creux de la fondamentale non reproduit (écart moyen de spectre 12 dB contre 5 dB sur le Messenger).
- Suite : « le riff ne commence pas à Fa, mais à Mi » (bémol), un peu moins de chorus, et « ça devrait plus sonner comme un orgue ». Correction : grille qui part de deux silences puis Mi bémol (le Fa tenu en tête venait de la fin de la mesure 4 en boucle : les attaques mesurées plaçaient déjà le premier Mi bémol sur la 3e double croche) ; CHORUS 30 → 20 % (chorus externe 20 % pour le Messenger) ; enveloppe d'orgue : SUSTAIN à fond, RELEASE court (XD 250, Messenger 9:30), plus de DECAY, le piqué vient de la gate. Leçon : une boucle relevée au milieu du morceau ne commence pas forcément sur sa première note tenue ; vérifier la première attaque de l'intro. Deux ondes à l'octave, timbre fixe et volume plein = famille orgue (tirettes) : enveloppe d'ampli en porte, pas en decay.
- Suite : « un petit moins de vibrato, une reverb stéréo clean, et ce sera top ». Correction : LFO INT 19 → 13 (environ 10 cents, la valeur mesurée sur l'extrait), molette du Messenger 15 → 10 % ; REVERB Room → Smooth (le manuel du XD : « une reverb claire, aux aigus qui tiennent »), TIME 350, DEPTH 12 %. Sur le site, la réverbération des fiches XD était trois échos réinjectés (dont un au centre) : métallique et peu stéréo ; remplacée par une reverb de Schroeder par côté (quatre peignes amortis aux retards différents, deux passe-tout, entrée sans grave), queue décorrélée (corrélation 0,29). Leçon : « clean » pour une reverb = type clair (Smooth, Hall) plutôt que Room ou Plate (« chaude » d'après le manuel), aigus préservés, grave coupé à l'envoi.
- Suite : « la reverb monte de plus en plus et finit en bruit très aigu ». Mesuré sur le site : vers 5,6 kHz, +1,7 dB par seconde dès 4 s. Cause : le passe-bas du navigateur (BiquadFilter) placé dans les boucles des peignes a une petite bosse avant sa coupure, la boucle rendait plus qu'elle ne recevait. Correction : amortissement à un pôle (IIRFilter, gain jamais au-dessus de 1), réinjection plafonnée à 0,9 ; stable sur 40 s. Leçon : dans une boucle de réinjection, jamais de filtre résonant ; tester une reverb sur une lecture longue (30 s et plus), pas sur 5 s.
- Suite : « un peu plus brillant, plus de highs », et le son « reste trop au milieu ». Mesuré sur le moteur : ouvrir le CUTOFF (900 → 1023) assombrit le son, car la bosse de RESONANCE (vers 9 kHz) disparaît ; c'est la RESONANCE qui fait la brillance : 600 → 800 (part au-dessus de 6 kHz doublée, centroïde 1 470 → 1 960 Hz, original 2 090). Largeur : chorus gardé à 20 % (validé), DELAY Doubling ajouté (manuel : « un delay court qui double le son »), TIME 300, DEPTH 40 % ; le site le joue en deux copies courtes sans réinjection, une tout à gauche, une tout à droite. Côté/milieu -16,9 → -10,2 dB, corrélation 0,83 : comme l'original. Leçon : pour élargir sans onduler, un doubling plutôt que plus de chorus ; mesurer la largeur (énergie côté/milieu) et la brillance (centroïde) sur l'original et sur la carte, et viser les mêmes valeurs.

## 2026-12-04 : Depeche Mode, Enjoy the Silence (Bass)
- Tablature de l'intro fournie par l'utilisateur (mesures 1 à 5, noire = 114) : vraies notes et vrai tempo. Relevé : boucle de 4 mesures en doubles croches, Do grave et aigu, puis Mi bémol grave et aigu, deux fois (mesure 5 = mesure 1), une note par double croche, silences d'une double croche. Corrigé : 112 → 114 BPM ; mesure 1, pas 4 et 12 à l'octave du dessus ; mesure 2, pas 11 à l'octave ; mesure 3, pas 2 en silence et pas 3, 4, 12 à l'octave ; mesure 4, pas 1 et 12 corrigés. Octave gardée de la transcription précédente (Do2/Do3), la tablature ne la tranche pas à coup sûr. Leçon : une transcription de contributeur peut avoir les bonnes notes et un rythme approximatif ; la tablature de l'utilisateur prime, la citer comme source.
