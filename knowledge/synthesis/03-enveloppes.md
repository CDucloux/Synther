# Enveloppes : l'articulation dans le temps

Réécrit le 2026-12-11 d'après le texte intégral des articles Synth Secrets [1-7] et les manuels [8][9]. Marques : **(déduit)** = notre traduction, non publiée ; **(non sourcé)** = usage courant, à vérifier. Temps des potards en millisecondes : non mesurés sur les machines (`knowledge/calibration/README.md`) ; les valeurs de travail sont dans les blueprints 08-12.

## 1. Les quatre étapes (manuels [8][9])

- **Attack** : temps de montée jusqu'au maximum, à partir de la valeur courante (zéro au repos) [8].
- **Decay** : temps de chute du maximum vers le sustain, touche tenue.
- **Sustain** : un **niveau**, pas un temps : celui où l'enveloppe se stabilise touche tenue.
- **Release** : temps de retour à zéro après le relâchement.
- minilogue XD : *AMP EG* est un ADSR ; l'*EG* de modulation n'a que **Attack et Decay**, avec *EG INT* bipolaire (−100 à +100 %) et trois cibles : *PITCH*, *PITCH 2*, *CUTOFF* [9].

## 2. Contours de référence [1]

| Contour | Forme |
|---|---|
| Orgue | rectangle : son plein dès l'appui, coupé au relâchement |
| Trombone | attaque modérée, pic, sustain un peu plus bas, release rapide |
| Coup de tonnerre | montée lente, pas de decay ni de sustain, très longue extinction |

- La commande réelle d'un paramètre est la **somme** de plusieurs sources (enveloppe, LFO, valeur de base…) [2].
- **Volume et brillance n'évoluent presque jamais ensemble** : les régler séparément (enveloppe d'ampli et enveloppe de filtre). Pour un cuivre, le filtre s'ouvre plus lentement que l'ampli [6] (`07-imitation-instruments.md`).
- **Les premières millisecondes identifient un instrument** : avec la bonne attaque (le « chiff » d'une flûte, par exemple), la suite compte beaucoup moins [2].

## 3. Les limites de l'ADSR [3]

- Il part de zéro, son pic est forcément la fin de l'attaque et le sustain commence au niveau atteint à la fin du decay : un cuivre « spit » (« psst » d'attaque puis gonflement) est **impossible** en ADSR.
- Certains des meilleurs cuivres de synthé viennent pourtant de machines à ADSR, comme l'Oberheim OB-X [5] : un ADSR bien réglé suffit pour la plupart des fiches.
- Autres enveloppes citées par Reid : MS-20 (DAR et ADSHR), Minimoog (deux ADS, le switch DECAY réutilise le decay comme release, sinon release instantané), Odyssey (ADSR + AR), Alpha Juno (cinq étapes, sait faire le spit brass) [3].
- Messenger et minilogue XD : ADSR classiques ; le spit se simule à la main (molette, aftertouch) ou on s'en passe (déduit).

## 4. Déclenchement : gate, trigger et legato

- **Multi-trigger** (ARP Odyssey) : chaque note relance les enveloppes, même liée ; les solos rapides de Reid y sont plus percutants [2].
- **Single trigger** (Minimoog) : en jeu lié, pas de nouvelle attaque ; on réarticule en relâchant [2][4].
- Un flûtiste ne « chiffe » pas chaque note : pour une flûte, le multi-trigger est un défaut [2].
- Reset à zéro à chaque note : son haché, peu naturel [2].
- **Messenger** : par défaut comme le Minimoog (pas de redéclenchement en legato) ; *MULTI-TRIG* relance les deux enveloppes à chaque note [8].
- Priorités de note et cas de chaque monosynthé : `04-modulation.md`, § 5.

## 5. Destinations et astuces

- **Hauteur** : beaucoup d'instruments sont un peu trop hauts au début de la note, d'où une petite enveloppe AD sur la hauteur [2]. minilogue XD : *EG* vers *PITCH* [9].
- **Vitesse et profondeur du LFO** sous enveloppe (Yamaha GX1, CS80) : vibrato qui évolue [2].
- Contours plus rapides dans l'aigu (comme un piano ou une guitare) : on peut commander leurs durées par une tension [2]. Messenger : routing KEYBOARD vers les decays via [KB ASSIGN] [8] (déduit).
- **Vélocité** : Messenger *F ENV VEL* et *A ENV VEL* (enveloppe plus ample quand on frappe fort) [8]. Pour un cuivre ou un vent : jouer fort = plus brillant [5].
- **Enveloppe en boucle** : Messenger *F ENV LOOP* et *A ENV LOOP*, l'attaque repart à la fin du release, comme un LFO [8].

## 6. VCA et fin de note

- **Gain initial > 0** (ARP Odyssey, 2600) : le VCA laisse passer sans enveloppe, le son ne s'arrête plus [4][7].
- Un VCA écrête au-delà de sa plage (±10 V dans l'exemple de Reid) [4].
- **Release à zéro** sur un synthé rapide (SH-101) : la note se coupe net avec un clic ; un release à peine au-dessus du minimum donne une fin propre [7].

## 7. Profils de départ (non sourcé, voir les blueprints)

Les profils par famille (basse pincée, acid, lead, cuivre, nappe, pluck) sont dans les blueprints sourcés et calés sur les essais : `08-basses.md` à `12-nappes-cordes-cuivres.md`. Règle courante non sourcée : pour un son percussif (sustain 0), release ≈ decay, sinon la note se coupe au relâchement.

## Sources

1. Gordon Reid, « Modifiers & Controllers », Synth Secrets 3, Sound On Sound, juillet 1999, https://www.soundonsound.com/techniques/modifiers-controllers
2. Gordon Reid, « Envelopes, Gates & Triggers », Synth Secrets 7, Sound On Sound, novembre 1999, https://www.soundonsound.com/techniques/envelopes-gates-triggers
3. Gordon Reid, « More About Envelopes », Synth Secrets 8, Sound On Sound, décembre 1999, https://www.soundonsound.com/techniques/more-about-envelopes
4. Gordon Reid, « An Introduction To VCAs », Synth Secrets 9, Sound On Sound, janvier 2000, https://www.soundonsound.com/techniques/introduction-vcas
5. Gordon Reid, « Synthesizing Brass Instruments », Synth Secrets 25, Sound On Sound, mai 2001, https://www.soundonsound.com/techniques/synthesizing-brass-instruments
6. Gordon Reid, « Brass Synthesis On A Minimoog », Synth Secrets 26, Sound On Sound, juin 2001, https://www.soundonsound.com/techniques/brass-synthesis-minimoog
7. Gordon Reid, « Roland SH101 & ARP Axxe Brass Synthesis », Synth Secrets 27, Sound On Sound, juillet 2001, https://www.soundonsound.com/techniques/roland-sh101-arp-axxe-brass-synthesis
8. Moog Music, *Messenger User Manual*, `manuals/` (p. 18-20 enveloppes)
9. Korg, *minilogue xd Owner's Manual*, `manuals/` (p. 22 AMP EG et EG)
