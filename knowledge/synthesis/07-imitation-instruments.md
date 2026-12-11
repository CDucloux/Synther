# Imiter un instrument acoustique

À lire quand la fiche vise un son « réaliste » (cuivre, vent, corde pincée, guitare) ou un preset des années 70-80 qui imite un instrument. Pour les cordes, nappes et cuivres de synthé, partir de `12-nappes-cordes-cuivres.md` (blueprints calés sur les essais).
Réécrit le 2026-12-11 d'après le texte intégral des articles Synth Secrets cités [n]. Marques : **(déduit)** = notre traduction sur nos machines, non publiée, positions non calibrées ; **(non sourcé)** = à vérifier.

## 1. Méthode générale

1. **Volume et brillance s'analysent séparément** : ils n'évoluent presque jamais ensemble ; pour un cuivre le filtre s'ouvre plus lentement que l'ampli [4][5].
2. **Les premières millisecondes identifient l'instrument** : le soin va d'abord à l'attaque [1].
3. **Un timbre qui ne bouge pas sonne « orgue »**, quelle que soit la richesse de l'onde [2] : il faut que quelque chose bouge (filtre, vibrato, growl).
4. **Un vrai instrument contient un peu de bruit** (résidu une fois les harmoniques retirés ; turbulence dans un cuivre) [2][4]. Mais un bruit blanc ajouté tel quel au mixer sonne faux : Reid l'omet sur le Minimoog [5].
5. **Choisir l'onde selon la physique** [3][7][8] :

| Instrument | Pourquoi | Onde de départ |
|---|---|---|
| Cuivres | perce en grande partie conique : tous les harmoniques | **scie** [3][5] |
| Cordes frottées | la force de l'archet sur le chevalet est en dent de scie | **scie** (la caisse fait le reste) [7] |
| Clarinette | tube cylindrique fermé par l'anche : harmoniques impairs, une octave plus grave qu'un tube ouvert | **carré** [3] |
| Flûte à bec | tube ouvert : tous les harmoniques | scie ou triangle [3] |
| Flûte | tube ouvert, souffle | scie filtrée + un peu de bruit [1] |
| Hautbois, basson | son d'anche, plus fin | **impulsion étroite** (5-10 %) [7][8] |
| Peaux (tambours) | modes nombreux et serrés, non harmoniques | bruit filtré [7] |
| Cloches, gongs | autre physique : le bruit ne marche pas | FM à rapport non entier, ring mod [7][9] |

6. **Règles physiques réutilisables** :
   - jouer **plus fort** = plus d'harmoniques, son plus brillant : vélocité vers l'enveloppe de filtre [3][4] ;
   - une note **plus aiguë** a moins d'harmoniques : suivi de clavier un peu inférieur à 100 % [3] ;
   - de petites fluctuations aléatoires de hauteur humanisent (sample and hold très atténué) [10] ;
   - le **jeu** compte autant que le patch : notes liées ou détachées, vibrato à la main [5].

## 2. Cuivres (le cas le mieux documenté)

### Ce que fait un vrai cuivre [3][4]

- **Volume** : attaque courte mais pas instantanée, sustain, fin très rapide quand le souffle s'arrête [5].
- **Brillance** : les harmoniques aigus « parlent » plus tard que les graves ; le coup de langue donne un « parp » (bouffée initiale trop soufflée) que Reid fait avec un ADSR et la vélocité [4].
- **Instabilité** : une douzaine de cycles (≈ 50 ms au Do médian) avant que la note se stabilise. Reid module le **filtre** (pas la hauteur) par un triangle vers 80 Hz, seulement pendant l'attaque : le **growl** [4].
- **Vibrato** : retardé, introduit par le musicien une fois la note établie [4].
- **Spit brass** (« psst » puis gonflement) : impossible en ADSR [11]. Certains des meilleurs cuivres de synthé viennent pourtant de machines à ADSR (Oberheim OB-X) [4].

### Le patch Minimoog de Reid [5]

| Section | Réglage |
|---|---|
| Oscillateur | **une seule scie**, 4' pour trompette, cornet ou saxophones alto et soprano (plusieurs oscillateurs qui dérivent ne ressemblent pas à l'instrument ; OSC 3 est gardé pour la modulation) |
| Mixer | OSC 1 seul à 5/10 (plus haut, il sature l'entrée du filtre) |
| Ampli | attaque 100 ms, sustain 10/10, release instantané (switch DECAY off) |
| Filtre | cutoff au minimum (−5), contour 6,5/10, attaque 600 ms, decay 800 ms, sustain 5/10, release instantané, résonance 2/10, **suivi de clavier 100 %** |
| Growl | OSC 3 triangle, 32', fine −1, sans suivi de clavier, vers le filtre ; dosé à la molette au début de chaque note |
| Vibrato | à la main, molette de pitch (pas de LFO libre) |

- Plus convaincant dans le grave (trombone, tuba) : l'oreille y est moins sensible aux nuances [5].
- Patchs de Tom Rhea (*Minimoog Sound Charts*, 1977), analysés par Reid [5] : *Trumpet* jugé terne et sans mouvement (filtre plus ouvert, moins de contour) ; *Tuba* plus proche de la théorie, filtre modulé par le bruit pour la rugosité, « extrêmement efficace » ; *Jazz Trombone* : une scie, enveloppes proches, OSC 3 en vrai LFO sur le filtre.
- SH-101 [6] : le *Tuba* d'usine mélange scie (60 %) et sub, et sonne mieux que la trompette d'usine (contour trop faible, cutoff trop ouvert, aucune modulation). Pour le growl, Reid dose le fader *Mod* du VCF à la main : environ 60 % au départ, 0 quand le filtre atteint le sustain.
- ARP Axxe [6] : LFO limité à 20 Hz, donc vibrato d'environ 5 Hz à la place du growl.

### Traduction Messenger (déduit, positions non calibrées)

| Contrôle | Réglage | Origine |
|---|---|---|
| *WAVESHAPE 1* | scie ; *OCTAVE 1* 4' (trompette), 8' ou 16' (trombone, tuba) | [5] |
| *MIXER* | OSC 1 seul ; tuba : ajouter *SUB OSC* | [5][6] |
| *CUTOFF* | presque fermé ; *KB TRACKING* ON | [5] |
| *EG AMOUNT* | positif franc (6,5/10 de course sur le Minimoog) | [5] |
| *RESONANCE* | faible | [5] |
| F ENV | attaque nettement plus lente que l'ampli, decay moyen, sustain à mi-course, release court | [5] |
| A ENV | attaque courte non nulle, sustain max, release très court | [5] |
| *MULTI-TRIG* | OFF pour des notes liées ; détacher pour réattaquer | [1] |
| Growl | *LFO 1* triangle, SETTINGS 1.4 = 0,5-120 Hz, vers 80 Hz, destination *CUTOFF*, profondeur à l'aftertouch (menu de modulation) | adaptation de [4][5] |
| Vibrato | *LFO 2* à la molette, ≈ 5 Hz, peu | [4][6] |
| *F ENV VEL* | ON : jouer fort = plus brillant | [3][4] |

### Traduction minilogue XD (déduit)

- VCO 1 scie ; VCO 2 coupé (soliste) ou très légèrement désaccordé (section).
- *CUTOFF* bas, *KEYTRACK* 100 %, *RESONANCE* faible.
- L'*EG* est un AD (pas de sustain) : il fait le « parp » d'attaque, le *CUTOFF* fixe la brillance tenue ; *EG Velocity* pour la dynamique.
- *AMP EG* : attaque courte non nulle, sustain max, release court.
- LFO plafonné à 28 Hz : pas de growl à 80 Hz (comme l'Axxe [6]) ; vibrato au joystick Y.
- *REVERB* Hall pour placer l'instrument dans une salle (`05-effets.md`).

## 3. Bois (premières règles ; SS52-54 à exploiter pour aller plus loin)

- **Clarinette** : carré (impairs), passe-bas modéré [3].
- **Hautbois** : impulsion étroite (5-10 %) [8].
- **Flûte** : scie filtrée plus un peu de bruit [1] ; pas de vibrato de hauteur mais une modulation de brillance d'environ ±10 % à 5-6 Hz [12] ; jeu lié sans redéclenchement (un flûtiste ne « chiffe » pas chaque note) [1].

## 4. Cordes pincées et guitares [13][14][15]

Verdict de Reid : une guitare réaliste est **hors de portée** de la synthèse soustractive analogique. Les fiches visent le caractère et le disent (confiance 1 ou 2).

- Le **point pincé** retire des harmoniques : pincée au milieu, la corde forme un triangle (impairs seulement) [13].
- La caisse ajoute des résonances serrées qu'aucun filtre simple ne reproduit ; corde et table sont couplées [13].
- Sur une électrique, le **micro est un filtre en peigne** dont l'espacement dépend de la note jouée [15].
- Patch générique : un contour AD inconditionnel commun à la brillance et au volume, cutoff qui suit la hauteur [14].
- Une nouvelle note sur la même corde coupe la précédente, un arpège laisse sonner : sur un synthé polyphonique c'est au jeu de le faire (déduit de [14]).

Patchs « guitare » historiques analysés par Reid [15] :
- ARP Axxe *Jazz Guitar* : **impulsion à 25 %** (il manque chaque quatrième harmonique), des trous qui évoquent grossièrement les résonances ; mais un sustain à 4 qui fait tenir la note indéfiniment.
- SH-101 *Fuzz Guitar* : impulsion de départ à 80 % dont la largeur **suit l'enveloppe**, plus un peu de scie : du mouvement, mais pas une guitare.
- Minimoog *Electric Guitar* (Tom Rhea) : impulsion (OSC 2, 70 %) + rampe (OSC 1, 50 %), **sustain 0** sur les deux contours, decay du filtre plus rapide que celui de l'ampli : les aigus s'éteignent avant les graves.
- Seule une **forte distorsion** rend crédible un patch « guitare », parce qu'on entend alors surtout la distorsion.

## 5. Paraphonie et machines à cordes [16]

- **Paraphonie** (Roland RS-505, qui a donné le nom en 1979, RS-202, Korg Polyphonic Ensembles, ARP Omni, Solina) : les oscillateurs jouent toutes les notes, mais filtre et ampli sont partagés. L'articulation de chaque note n'est donc pas indépendante.
- Pour imiter fidèlement un string ensemble, ce comportement fait partie du son ; le minilogue XD est **vraiment polyphonique** (filtre et enveloppes par voix) et ne le reproduit pas (déduit).
- Ensembles de cordes, PWM, désaccord : `01-oscillateurs.md` et `12-nappes-cordes-cuivres.md`.
- Pianos et pianos électriques : `13-pianos.md` ; orgue Hammond : `14-orgues.md`.

## Sources

1. Gordon Reid, « Envelopes, Gates & Triggers », Synth Secrets 7, Sound On Sound, novembre 1999, https://www.soundonsound.com/techniques/envelopes-gates-triggers
2. Gordon Reid, « An Introduction To Additive Synthesis », Synth Secrets 14, Sound On Sound, juin 2000, https://www.soundonsound.com/techniques/introduction-additive-synthesis
3. Gordon Reid, « Synthesizing Wind Instruments », Synth Secrets 24, Sound On Sound, avril 2001, https://www.soundonsound.com/techniques/synthesizing-wind-instruments
4. Gordon Reid, « Synthesizing Brass Instruments », Synth Secrets 25, Sound On Sound, mai 2001, https://www.soundonsound.com/techniques/synthesizing-brass-instruments
5. Gordon Reid, « Brass Synthesis On A Minimoog », Synth Secrets 26, Sound On Sound, juin 2001, https://www.soundonsound.com/techniques/brass-synthesis-minimoog
6. Gordon Reid, « Roland SH101 & ARP Axxe Brass Synthesis », Synth Secrets 27, Sound On Sound, juillet 2001, https://www.soundonsound.com/techniques/roland-sh101-arp-axxe-brass-synthesis
7. Gordon Reid, « The Physics Of Percussion », Synth Secrets 2, Sound On Sound, juin 1999, https://www.soundonsound.com/techniques/physics-percussion
8. Gordon Reid, « Modulation », Synth Secrets 10, Sound On Sound, février 2000, https://www.soundonsound.com/techniques/modulation
9. Gordon Reid, « More On Frequency Modulation », Synth Secrets 13, Sound On Sound, mai 2000, https://www.soundonsound.com/techniques/more-frequency-modulation
10. Gordon Reid, « From Sample & Hold To Sample-rate Converters (1) », Synth Secrets 16, Sound On Sound, août 2000, https://www.soundonsound.com/techniques/sample-hold-sample-rate-converters-1
11. Gordon Reid, « More About Envelopes », Synth Secrets 8, Sound On Sound, décembre 1999, https://www.soundonsound.com/techniques/more-about-envelopes
12. Gordon Reid, « Practical Flute Synthesis », Synth Secrets 54, Sound On Sound, octobre 2003, https://www.soundonsound.com/techniques/practical-flute-synthesis
13. Gordon Reid, « Synthesizing Plucked Strings », Synth Secrets 28, Sound On Sound, août 2001, https://www.soundonsound.com/techniques/synthesizing-plucked-strings
14. Gordon Reid, « The Theoretical Acoustic Guitar Patch », Synth Secrets 29, Sound On Sound, septembre 2001, https://www.soundonsound.com/techniques/theoretical-acoustic-guitar-patch
15. Gordon Reid, « A Final Attempt To Synthesize Guitars », Synth Secrets 30, Sound On Sound, octobre 2001, https://www.soundonsound.com/techniques/final-attempt-synthesize-guitars
16. Gordon Reid, « Introducing Polyphony », Synth Secrets 20, Sound On Sound, décembre 2000, https://www.soundonsound.com/techniques/introducing-polyphony
