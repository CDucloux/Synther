# Pianos et pianos électriques : principes et blueprints

Écrit le 2026-12-11 d'après le texte intégral de Synth Secrets n°42 à 45 [1-4] et des manuels [5][6]. Ce qui vient de Reid est sourcé ; la traduction sur nos deux machines est marquée **(déduit)** ; **(non sourcé)** = à vérifier à l'essai.

**Ce qu'il faut savoir d'abord** : aucune synthèse soustractive, additive ou FM n'a jamais donné un piano acoustique convaincant ; seuls les échantillons y arrivent [1]. Un bon patch analogique donne un **piano électromécanique** (Wurlitzer, Pianet, RMI Electrapiano, Rhodes 73) : Reid conclut ainsi ses trois articles sur le JX10 [1][3][4]. Viser ce territoire, et le dire dans la fiche (confiance du timbre « piano » à 2 au plus).

## 1. Ce que fait l'instrument réel [1]

- **Cordes** : 88 notes, environ 250 cordes (une corde filée au grave, puis deux, puis trois). Les trois cordes d'une note ne sont jamais accordées à l'identique : elles dérivent en phase et échangent de l'énergie, d'où une queue qui bouge.
- **Marteau** : il reste au contact de la corde assez longtemps pour imposer un nœud au point de frappe (au contraire d'une corde pincée), donc les harmoniques qui ont un nœud à cet endroit manquent. Le point de frappe varie de 1/7 à 1/15 de la corde ; le spectre change avec la force de frappe, et pas de la même façon sur tout le clavier.
- **Trois temps** : le coup de marteau (un « chink » métallique, éventuellement un « clunk » sourd), une transition impossible à synthétiser, puis une queue dominée par la fondamentale où les aigus meurent les premiers.
- **Amplitude** : choc puis décroissance lente qui ralentit (queue de plusieurs dizaines de secondes). Plus fort avec la vélocité ; les graves durent plus longtemps que les aigus ; le volume maximal baisse quand on monte. Donc vélocité et suivi de clavier agissent sur le **gain** et sur la **durée du decay**.
- **Brillance** : plus brillant quand on frappe fort, et dans l'aigu, mais les aigus s'éteignent plus vite. Le filtre suit le numéro de note, la vélocité, et un contour dont le decay suit lui aussi la note.
- **Accord étiré** : un piano accordé parfaitement juste sonne faux et terne ; suivre la hauteur un peu plus qu'à 1:1. Les rapports d'harmoniques que Reid donne en exemple (1:2:3:4,01…) sont inventés pour l'illustration, pas mesurés.
- **Ce qui manque toujours** à un patch : table d'harmonie, résonance du meuble, résonance sympathique des cordes quand la pédale est enfoncée. Les notes les plus graves ont une fondamentale faible (un passe-haut serait possible, Reid l'ignore).
- **Dynamique** : la magie du piano tient à sa plage dynamique ; un patch de piano **doit** répondre à la vélocité [3]. Prophet 5, OBX, Jupiter 8 et Memorymoog n'ont pas de vélocité, d'où leurs pianos ratés [1][3].

## 2. Les patchs de Reid

**Patch modulaire complet (SS42)** [1] : générateur d'impact (deux oscillateurs accordés au-dessus de la note, enveloppe AHD courte, pour le « chink » ; bruit accordé optionnel pour le « clunk ») + oscillateurs de la note ; filtre piloté par note, vélocité et contour ; VCA piloté par vélocité et suivi de clavier ; suivi de hauteur légèrement supérieur à 1:1. Résultat : Wurlitzer ou Pianet, pas un Bösendorfer.

**Roland JX10, Piano 1-B (SS43-44)** [2][3] : le patch qui fait le « thunk » de l'attaque.

| Bloc | Réglage | Rôle |
|---|---|---|
| DCO1 | carré 8', aucune modulation | maître de la synchro, fondamentale |
| DCO2 | scie 4' + 2 demi-tons + 10 cents (14 demi-tons et 10 cents au-dessus du DCO1), **synchronisé** sur le DCO1, profondeur d'enveloppe 99 depuis ENV1 | balayage de synchro = le coup de marteau |
| Mixer | DCO1 ≈ 25 % (audible aussi), DCO2 99 avec enveloppe ENV2 99, vélocité courbe 1 | |
| ENV1 (hauteur du DCO2) | A 00, D 01, S 06, R 35, suivi de clavier courbe 1 | éclair de synchro très rapide à l'attaque, timbre « filé » au sustain, second balayage plus doux au relâchement |
| ENV2 (filtre, VCA) | A 00, D 70, S 00, R 40, suivi de clavier courbe 2 | décroissance de piano |
| Filtre | passe-haut coupé ; passe-bas 53/99, résonance 2 (à peine), suivi de clavier ≈ 24 %, ENV2 ≈ 14 %, vélocité courbe 1 | |
| VCA | niveau ≈ 96, ENV2, vélocité courbe 2 (Reid préférerait la 3 pour les faibles vélocités) | |
| Effets | chorus **coupé** (déplacé sur un piano acoustique), aucun LFO | |

Le suivi de clavier des enveloppes du JX10 raccourcit les temps vers l'aigu : courbe 1 = deux fois plus court en haut qu'en bas, courbe 2 = quatre fois [2]. Résultat selon Reid : une superbe imitation électromécanique, proche de son RMI Electrapiano, du Rhodes 73 ou du Wurlitzer EP200 [3].

**Piano 1A et couche « H1: Acoustic Piano » (SS45)** [4] :
- Piano 1A : scie maître, impulsion esclave en synchro + FM (SNC2), écart juste sous 33 demi-tons, **sans** balayage de synchro (profondeur ENV1 à 0, donc pas de « clunk ») ; DCO1 plein, DCO2 44 % plus ENV1. Plus brillant, plus de corps dans le médium.
- Couche : mode Dual, balance 50/50, désaccord +13 (échelle Roland), les deux une octave plus bas ; aftertouch et LFO à zéro (rien ne doit changer une note de piano après la frappe) ; pas de portamento ; bend à 2 (Reid juge ce réglage faux).
- **Secret de la superposition** : deux sons assez proches pour fusionner, assez différents pour s'enrichir. 1B donne le thunk, 1A le corps ; les harmoniques synchronisées et désaccordées battent en phase et hors phase ; en fin de note 1B domine (decay et release plus longs) et le filtre se ferme.

**Stage piano** : Reid a joué sur scène un patch analogique 76 notes du JX10, « piano-like », utilisable pour du rock'n'roll [1].

## 3. Traduction minilogue XD (déduit)

Le XD est la machine du piano : polyphonie, vélocité (*Amp Velocity* et *EG Velocity*, PROGRAM EDIT [5] p. 35), synchro *SYNC* du VCO 2 sur le VCO 1 [5] p. 17, *EG* vers *PITCH 2* (hauteur du VCO 2 seule) [5] p. 22.

| Blueprint | Oscillateurs | Filtre | EG | AMP EG | Réglages cachés et effets |
|---|---|---|---|---|---|
| **P1 Piano électromécanique (d'après JX10 Piano 1-B)** | VCO 1 SQR 8' ; VCO 2 SAW 4' *PITCH* +200 cents (≈ +210 pour les 10 cents), *SYNC* ON ; MIXER VCO 1 ≈ 25 %, VCO 2 plein | *CUTOFF* à mi-course, *RESONANCE* ≈ 0, *KEY TRACK* 50 % (le plus proche des 24 % de Reid) | *TARGET* PITCH 2, A 0, D très court, *EG INT* positif fort : l'éclair de synchro | A 0, D long (≈ 1,5 s de piano), S 0, R moyen | *Amp Velocity* haut, *EG Velocity* moyen ; MOD FX **coupé** ; pas de LFO |
| **P2 Piano électrique plus rond (d'après Piano 1A)** | VCO 1 SAW 16' ; VCO 2 SQR 2' (*SHAPE* pour la largeur) en *SYNC*, *PITCH* un peu sous −300 cents (écart juste sous 33 demi-tons), sans enveloppe ; MIXER VCO 1 plein, VCO 2 ≈ 45 % | comme P1 | *EG INT* 0 sur la hauteur | comme P1 | comme P1 |
| **P3 Couche P1 + P2** | XD monotimbral : pas de couche Dual. Approcher en gardant P1 et en ajoutant le MULTI ENGINE (VPM, octave grave via *Multi Octave* [5] p. 35) pour le corps | | | | *VOICE MODE* POLY ; le désaccord des couches de Reid n'est pas reproductible tel quel |

- **Ce qui ne se traduit pas** : le XD n'a qu'une enveloppe de modulation (AD) ; elle sert la hauteur du VCO 2 (balayage) **ou** le filtre, pas les deux. Choix P1 : l'EG fait le balayage, la fermeture du filtre en fin de note vient de l'AMP EG seule (déduit). Pas de suivi de clavier des temps d'enveloppe : les aigus ne meurent pas plus vite.
- **Accord étiré** : pas de réglage de suivi > 1:1 sur le XD ; option : gamme utilisateur (*Microtuning*, PROGRAM EDIT) étirée (non sourcé, à tester).
- **Piano électrique FM** : le DX7 faisait des pianos électriques [1] ; sur le XD, MULTI ENGINE VPM (types Sin, *SHAPE* = indice de modulation [5] p. 20) avec decay long et sustain bas (non sourcé, voir `knowledge/archetypes.md`).

## 4. Traduction Messenger (déduit)

Messenger monophonique : un « piano » d'une note à la fois (ligne de basse au piano électrique, riff). Le dire dans la fiche.
- Synchro : *SYNC 1->2* [6] p. 15. Écart du JX10 (14 demi-tons) : OSC 2 en 4' et *OSC 2 FREQ* +2 demi-tons (la plage est de ±7 demi-tons [6] p. 15). Balayage : *MOD DESTINATION* F ENV->OSC 2 FREQ avec *MOD AMOUNT* positif [6] p. 15 ; l'enveloppe de filtre fait alors aussi le filtre (même compromis que le XD).
- OSC 1 carré (*WAVESHAPE* vers 1 h [6] p. 15), mixer OSC 1 bas et OSC 2 haut comme Reid.
- Enveloppes : A 0, decay long, sustain 0 ; *F ENV VEL* et *A ENV VEL* actifs [6] p. 19-20 (vélocité indispensable [3]). *KB TRACKING* pour la brillance qui suit la note [6] p. 18. Pas de RES BASS (préférence de l'utilisateur pour les sons 70s et 80s).
- Pas de chorus, pas de LFO [3][4].

## 5. Diagnostic

| Symptôme | Geste |
|---|---|
| pas de « thunk » à l'attaque | plus d'*EG INT* (ou *MOD AMOUNT*) vers la hauteur du VCO 2 synchronisé, decay de l'EG plus court [2] |
| timbre figé d'une nuance à l'autre | vélocité vers le volume et vers l'enveloppe de filtre [3] |
| trop « synthé », chorus d'ensemble | couper le chorus, couper le LFO [3][4] |
| queue trop brillante | le filtre doit se refermer en fin de note : decay du contour de filtre, *CUTOFF* plus bas [1][3] |
| son terne et « faux juste » | accord légèrement étiré (non sourcé sur nos machines) [1] |
| ressemble à un Wurlitzer, pas à un piano à queue | normal : limite de toute synthèse analogique [1] ; prendre un échantillon si le morceau l'exige |

## Sources

1. Gordon Reid, « Synthesizing Pianos », Synth Secrets 42, Sound On Sound, octobre 2002, https://www.soundonsound.com/techniques/synthesizing-pianos
2. Gordon Reid, « Synthesizing Acoustic Pianos On The Roland JX10 [Part 1] », Synth Secrets 43, Sound On Sound, novembre 2002, https://www.soundonsound.com/techniques/synthesizing-acoustic-pianos-roland-jx10-1102
3. Gordon Reid, « Synthesizing Acoustic Pianos On The Roland JX10 [Part 2] », Synth Secrets 44, Sound On Sound, décembre 2002, https://www.soundonsound.com/techniques/synthesizing-acoustic-piano-roland-jx10
4. Gordon Reid, « Synthesizing Acoustic Pianos On The Roland JX10 [Part 3] », Synth Secrets 45, Sound On Sound, janvier 2003, https://www.soundonsound.com/techniques/synthesizing-acoustic-pianos-roland-jx10-part-3
5. Korg, *minilogue xd Owner's Manual*, `manuals/` (p. 17, 20, 22, 35)
6. Moog Music, *Messenger User Manual*, `manuals/` (p. 15, 18, 19-20)
