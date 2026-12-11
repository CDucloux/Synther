# Orgues à roues phoniques (Hammond) : principes et blueprints

Écrit le 2026-12-11 d'après le texte intégral de Synth Secrets n°55 à 59 [1-5] et des manuels [6][7]. Ce qui vient de Reid est sourcé ; la traduction sur nos deux machines est marquée **(déduit)** ; **(non sourcé)** = à vérifier à l'essai.

**Ce qu'il faut savoir d'abord** : le générateur à roues phoniques est la partie facile ; ce qui fait un Hammond, ce sont la percussion, le vibrato-chorus à scanner, la saturation, la réverbération et surtout la **cabine Leslie** [3][4]. Aucune émulation analogique de Leslie n'a jamais convaincu [4]. Nos deux machines donnent le générateur ; le reste demande un effet externe ou reste approché. Leçon d'essai déjà acquise (Narcotic, `knowledge/retours.md`) : deux ondes à l'octave, timbre fixe et volume plein = famille orgue, enveloppe d'ampli **en porte**, pas en decay.

## 1. Ce que fait l'instrument réel

**Tirettes** [1] : chaque tirette dose une roue phonique presque sinusoïdale, de 0 à 8.

| Tirette | Couleur | Harmonique (16' = 1) |
|---|---|---|
| 16' | marron | 1 |
| 5 1/3' | marron | 3 |
| 8' | blanche | 2 |
| 4' | blanche | 4 |
| 2 2/3' | noire | 6 |
| 2' | blanche | 8 |
| 1 3/5' | noire | 10 |
| 1 1/3' | noire | 12 |
| 1' | blanche | 16 |

- Notation d'un registre : `xx xxxx xxx` dans l'ordre du tableau (387 420 489 combinaisons) [1].
- Registres repères [1] : **88 8000 000** = le son percutant de Jimmy Smith, d'Emerson, du rock ; **88 8888 888** = plein et brillant ; **83 4211 100** ≈ une scie ; **00 8030 200** ≈ un carré.
- En additif, il faut 9 sinus (l'algorithme 32 des DX5 et DX1) [1].

**Percussion** [3] : la 2e ou la 3e harmonique du 8' (donc le 4' ou le 2 2/3') avec une enveloppe AD d'accent ; elle baisse le volume du son tenu ; **déclenchement unique** (pas de percussion si une note est déjà tenue). Commutateurs Normal/Soft et Fast/Slow.

**Vibrato-chorus à scanner** (1945) [3] : une ligne à retard faite de filtres passe-bas, lue par un scanner. V-1/2/3 = modulation de hauteur seule ; C-1/2/3 = mélangé au son direct (C-3 le plus prisé). Le chorus d'un Juno est beaucoup trop luxuriant pour ça.

**Fuite** : un soupçon de bruit aide sur un filtre non résonant (Prophet), pas sur le Juno [3].

**Saturation** : Hammond n'en voulait pas, les musiciens si ; elle comprime aussi les accords [3].

**Réverbération** : un ressort après la saturation sur l'orgue ; l'A100 a un ampli et un haut-parleur de reverb séparés, donc un canal sec et un canal reverb [3].

**Leslie** [4][5] :
- pavillon d'aigus au-dessus de 800 Hz, rotor de graves en dessous, chacun avec une vitesse lente (chorale) et rapide (tremolo), des vitesses et des temps d'accélération différents ;
- l'effet Doppler donne une modulation de hauteur sinusoïdale d'environ ±1 % (≈ ±17 cents) ; rotor sous 1 Hz en vitesse lente [5] ;
- la modulation d'amplitude est décalée de 90° par rapport au vibrato ; la brillance suit le volume [4] ;
- les réflexions de la pièce ajoutent des copies déphasées et plus sourdes (filtre en peigne) et font la stéréo [4].
- Boîtiers analogiques corrects : Dynacord CLS222, Korg BX3 ; le préféré de Reid : pédale Korg ToneWorks G4 (saturation + rotatif) après un Juno 60 ou un K3 [5].

## 2. Les patchs de Reid

**Juno 6, registre 88 8000 000 (SS55)** [1] :

| Bloc | Réglage | Rôle |
|---|---|---|
| Sous-oscillateur | carré, à fond | 16' |
| Oscillateur | impulsion à exactement 33,33 % (la 3e harmonique disparaît ; réglé à l'oreille), scie et bruit coupés | 8' (sans sa 3e harmonique, qui ferait le 2 2/3') |
| Filtre | suivi de clavier parfait, *cutoff* exactement 19 demi-tons au-dessus du sous-oscillateur, résonance à fond : le filtre auto-oscillant **est** le sinus du 5 1/3' | 5 1/3' + coupe le reste |
| Enveloppe de filtre | ADSR à transitoire presque instantané, positif | clic de touche ; le sustain dose le clic (bas = plus de clic) ; Reid trouve le mieux : *Freq* 0 et accord par la quantité d'enveloppe |
| VCA | sur la porte (contour rectangulaire) | |
| Effets | ni LFO ni chorus | |

- Résultat : un orgue Hammond à transistors des années 1970, pas un B3 (il manque les effets) [1]. En réalité plus proche de 67 8000 000, voire 67 8321 000 : la résonance réduit le grave [3].
- **Limites** [1][2] : ne marche que pour 88 8000 000 (plus haut, les 5e et 7e harmoniques passent, le suivi devient instable) et seulement sur un filtre type Juno. Sur la plupart des synthés (Prophet, OB…), baisser la résonance sous l'auto-oscillation, sinon le grave disparaît, ça sature et l'accord dérive.

**Tony Banks, tournée Abacab (1981-82)** [2] : un Prophet 10 remplaçait son Hammond T. Couche « Juno » : osc B carré au plus grave, osc A impulsion 33 % une octave au-dessus, filtre auto-oscillant calé sur le 5 1/3' avec suivi de clavier, ADSR de filtre à 0 et quantité d'enveloppe pour le clic, ampli A 0, S max, R 0. Les filtres mal accordés et les commandes quantifiées du Prophet gâchent le résultat.

**Prophet 10 en mode double** [2] : quatre oscillateurs = quatre tirettes (osc B triangle 16', osc A impulsion 8', couche haute 5 1/3' et 4'), pas de résonance, cutoff bas, enveloppe d'orgue. Moins bien que le Juno : un Hammond exige que toutes les notes se ressemblent.

**Kawai K3 (le meilleur des trois)** [2] : onde additive (32 partiels sur 128 harmoniques) avec les harmoniques 1, 2, 3 à 31 ; 16' ; cutoff 65, résonance 0, enveloppe 31 avec ADSR de filtre 0/0/0/0 (le clic) ; ampli 0/0/31/0 ; vélocité et pression à 0 ; suivi de filtre 9 (≈ 100 %) ; chorus coupé. Reste « un générateur de roues phoniques nu ».

**Effets sur le Juno (SS57)** [3] :
- Percussion : VCA de la porte vers l'enveloppe avec un peu de decay ; donne un « blip » loin du vrai et transforme le clic du filtre en « squelch » mou : débrancher alors l'enveloppe du filtre et réaccorder. Le Prophet 10 s'en sort mieux : couche basse 16' + 2 2/3' avec un éclair de filtre.
- Vibrato : LFO à « six et un peu », identique sur DCO et VCF ; sonne cheap, Reid l'abandonne.
- Saturation : niveau du VCA vers +5, qui comprime aussi les accords comme un Hammond. La plupart des synthés empêchent l'écrêtage.
- Bilan des effets : « pas terrible » ; la Leslie est l'effet le plus important.

## 3. Traduction minilogue XD (déduit)

Le XD a trois sources accordables : VCO 1, VCO 2 (*PITCH* ±1200 cents [6] p. 16) et MULTI ENGINE (*Multi Octave* 16' à 2' [6] p. 35 ; VPM Sin1 = sinus porteur et modulateur, *SHAPE* = indice de modulation, à 0 pour un sinus pur [6] p. 19-20). Il peut donc faire la méthode Prophet « une source = une tirette », sans dépendre de l'auto-oscillation du filtre, dont le manuel ne parle pas [6] p. 21.

| Blueprint | Sources (mixer = tirettes) | Filtre | EG | AMP EG | Effets |
|---|---|---|---|---|---|
| **O1 Rock 88 8000 000** | VCO 1 TRI 16' ; MULTI VPM Sin1 *Multi Octave* 8', *SHAPE* 0 ; VCO 2 TRI 8' *PITCH* +700 cents (= 5 1/3') ; trois niveaux égaux | *CUTOFF* assez haut pour laisser la 3e harmonique, *RESONANCE* 0, *KEY TRACK* 100 % | *TARGET* CUTOFF, A 0, D très court, *EG INT* positif faible : le clic | A 0, S 1023, R très court (porte) | *DRIVE* 50 % pour la saturation [6] p. 21 ; MOD FX CHORUS Vibrato ou Light pour le scanner (non sourcé) ; REVERB courte en appoint |
| **O2 Percussion 2 2/3'** | comme O1 mais VCO 2 en 4' *PITCH* +700 (= 2 2/3') et plus fort | comme O1 | *EG INT* plus fort, decay court : l'éclair de filtre façon Prophet [3] | comme O1 | comme O1 ; pas de déclenchement unique (limite) |
| **O3 Brillant, raccourci par les ondes** | une scie ≈ registre 83 4211 100, un carré ≈ 00 8030 200 [1] : VCO 1 SAW 16' (ou SQR 8'), VCO 2 et MULTI coupés ou en appoint | *CUTOFF* haut, *KEY TRACK* 100 % | clic | comme O1 | comme O1 |

- Pas de vélocité : *Amp Velocity* et *EG Velocity* à 0 [2][6] p. 35. *VOICE MODE* POLY.
- Vibrato par LFO : *TARGET* PITCH avec *LFO Target OSC* All [6] p. 23, 34. Reid juge un vibrato de LFO cheap [3] ; pour une Leslie lente, essayer TRI sous 1 Hz et une profondeur faible (≈ ±17 cents) [5] (non sourcé sur le XD).
- Pas d'effet rotatif dans la liste des MOD FX [6] p. 54 : pédale ou plugin Leslie externe pour approcher le vrai son [4][5].

## 4. Traduction Messenger (déduit)

Messenger monophonique : orgue pour une ligne (riff, lead d'orgue), pas pour des accords. Deux voies :

**M1 Méthode Juno** [1] (registre 88 8000 000) :
- *SUB OSC* carré (*SUB WAVE* vers 11 h [7] p. 14) = 16' sous OSC 1 ; OSC 1 en 8', *WAVESHAPE* sur une impulsion (au-delà du carré de 1 h, vers le 2 % du MAX [7] p. 15) réglée à l'oreille jusqu'à ce que la 3e harmonique disparaisse (≈ 33 %) ; OSC 2 et bruit à 0.
- *KB TRACKING* ON (1 V/oct [7] p. 18), *RESONANCE* jusqu'à l'auto-oscillation (sinus [7] p. 17), *CUTOFF* accordé à l'oreille une quinte au-dessus de l'OSC 1 (19 demi-tons au-dessus du sub).
- Risque signalé par Reid hors Juno : perte de grave, saturation, accord qui dérive [1]. Si c'est le cas, passer à M2. RES BASS compenserait la perte de grave, mais préférence de l'utilisateur : pas de RES BASS sur les sons 70s et 80s ; trancher à l'oreille.

**M2 Une source = une tirette** (méthode Prophet en mode double [2], plus sûre) :
- *SUB OSC* triangle (*SUB WAVE* MIN [7] p. 14) = 16' ; OSC 1 triangle (*WAVESHAPE* 11 h [7] p. 15) en 8' ; OSC 2 triangle en 8' avec *OSC 2 FREQ* MAX = +7 demi-tons [7] p. 15, soit le 5 1/3'. Niveaux égaux au mixer = 88 8000 000.
- Filtre : *RESONANCE* 0, *CUTOFF* bas mais ouvert sur les trois sources, *KB TRACKING* ON.

Commun : enveloppe de filtre A 0, decay très court, sustain bas, quantité positive faible = le clic [1] ; ampli A 0, S MAX, R court (porte) ; vélocités *F ENV VEL* et *A ENV VEL* coupées [7] p. 19-20 ; *MULTI-TRIG* coupé pour approcher le déclenchement unique de la percussion [7] p. 19 (déduit). Pas d'effets intégrés, mixer sans saturation [7] p. 16 : saturation, vibrato-chorus et Leslie en externe.

## 5. Diagnostic

| Symptôme | Geste |
|---|---|
| son de synthé qui « respire » | ampli en porte : A 0, S max, R court ; pas de decay [1] (et `retours.md`, Narcotic) |
| pas d'attaque d'orgue | clic : enveloppe de filtre très courte, sustain bas [1] |
| clic devenu « squelch » mou | moins de decay sur l'enveloppe de filtre, la débrancher si une percussion d'ampli est en place [3] |
| grave qui disparaît, accord qui dérive (méthode Juno) | résonance sous l'auto-oscillation, ou méthode « une source = une tirette » [1][2] |
| registre trop brillant ou criard | 5e et 7e harmoniques qui passent : *CUTOFF* plus bas [2] |
| vibrato cheap | moins de profondeur, ou effet externe ; un LFO ne remplace pas le scanner [3] |
| orgue plat et immobile | c'est la Leslie qui manque : effet rotatif externe [3][4][5] |

## Sources

1. Gordon Reid, « Synthesizing Tonewheel Organs: Part 1 », Synth Secrets 55, Sound On Sound, novembre 2003, https://www.soundonsound.com/techniques/synthesizing-tonewheel-organs-part-1
2. Gordon Reid, « Synthesizing Tonewheel Organs: Part 2 », Synth Secrets 56, Sound On Sound, décembre 2003, https://www.soundonsound.com/techniques/synthesizing-tonewheel-organs-part-2
3. Gordon Reid, « Synthesizing Hammond Organ Effects », Synth Secrets 57, Sound On Sound, janvier 2004, https://www.soundonsound.com/techniques/synthesizing-hammond-organ-effects
4. Gordon Reid, « Synthesizing The Rest Of The Hammond Organ: Part 1 », Synth Secrets 58, Sound On Sound, février 2004, https://www.soundonsound.com/techniques/synthesizing-rest-hammond-organ-part-1
5. Gordon Reid, « Synthesizing The Rest Of The Hammond Organ: Part 2 », Synth Secrets 59, Sound On Sound, mars 2004, https://www.soundonsound.com/techniques/synthesizing-rest-hammond-organ-part-2
6. Korg, *minilogue xd Owner's Manual*, `manuals/` (p. 16, 19-21, 23, 34-35, 54)
7. Moog Music, *Messenger User Manual*, `manuals/` (p. 14-19)
