# Modulation : le mouvement

Réécrit le 2026-12-11 d'après le texte intégral des articles Synth Secrets [1-9] et les manuels [10][11]. Marques : **(déduit)** = notre traduction, non publiée ; **(non sourcé)** = usage courant, à vérifier.

## 1. LFO : ce qu'il module [1]

- **Vibrato** = hauteur modulée par un LFO, à travers un VCA dont la molette dose la profondeur. **Trémolo** = volume modulé.
- **LFO sur le cutoff**, l'effet dépend de la vitesse :

| Vitesse | Effet |
|---|---|
| ≈ 0,1 Hz | balayage lent |
| 1 à 2 Hz | wah-wah |
| 10 à 20 Hz | grognement (growl), bon pour les cuivres |

- **PWM** par LFO : chorus « à la source » (`01-oscillateurs.md`, § 2).
- Plages de nos machines : Messenger *LFO 1* et *LFO 2* ≈ 0,05 à 12 Hz, *LFO 1* étendu par CONFIG 1.4 à 0,5-120 Hz ou 5 Hz-1,2 kHz [10] ; minilogue XD 0,05 à 28 Hz (modes *1-SHOT* et *NORMAL*), ou calé sur le tempo (*BPM*) [11].
- Formes : Messenger *LFO 1* triangle, dent de scie, rampe, carré ; *LFO 2* triangle seulement, sous la molette [10]. minilogue XD carré, triangle, scie ; *1-SHOT* s'arrête après un demi-cycle [11].

## 2. Vibrato réaliste

| Instrument | Vibrato publié |
|---|---|
| Cuivres | retardé (absent pendant l'attaque, il arrive une fois la note établie), dosé par une rampe sur la profondeur [3] ; à la main sur le Minimoog, molette de pitch [4] |
| Violon | 5 à 8 Hz, jusqu'à environ un quart de ton, introduit après le début du coup d'archet [8] |
| Flûte | pas de vibrato de hauteur mais une modulation de brillance (pression du souffle) d'environ ±10 % à 5-6 Hz [9] |

- Sur l'ARP Axxe (LFO plafonné à 20 Hz), Reid renonce au growl et met un vibrato d'environ 5 Hz [5].
- Retard de vibrato sur nos machines : Messenger *LFO 1 FADE* (SETTINGS 10, montée jusqu'à 10 s) [10] ; minilogue XD : pas de fondu de LFO, vibrato au joystick (déduit, `machines/minilogue-xd.md`).
- Un vibrato fixe trop profond ou trop régulier sonne « électronique » (non sourcé en tant que règle ; Reid le dit pour les ensembles de cordes trop réguliers [7]).

## 3. Growl des cuivres [3][4]

- Un cuivre met une douzaine de cycles (≈ 50 ms au Do médian) à se stabiliser [3].
- Reid ne module pas la hauteur : il module le **filtre** vers 80 Hz, et seulement pendant l'attaque, par un VCA commandé par une enveloppe AD [3]. Il juge un LFO plafonné à 25 Hz insuffisant pour cela [3].
- Sur le Minimoog, OSC 3 en triangle (32', fine −1, sans suivi de clavier) vers le filtre, dosé à la molette au début de chaque note [4].
- Messenger : *LFO 1* en CONFIG 1.4 = 0,5-120 Hz, destination *CUTOFF* (déduit, [10]). minilogue XD : 28 Hz au plus, pas de growl à 80 Hz (déduit, [11]).

## 4. Aléatoire, séquences, lissage [6]

- **Sample and hold** sur du bruit : fortement atténué vers la hauteur, il ajoute de petites fluctuations qui humanisent ; vers le cutoff, un timbre qui change à chaque pas.
- Quantifier la sortie dans une gamme donne un arpégiateur au hasard.
- Le **séquenceur** analogique : le motif d'« I Feel Love » (Donna Summer) est l'exemple de Reid.
- **Slew** (lissage) dans le chemin de la tension de clavier = **portamento**. Le slew est décrit en détail dans [2].

## 5. Clavier mono : priorités et déclenchement [12]

- Priorité **grave** : Minimoog, Prodigy, ARP (Axxe, Odyssey) ; **aiguë** et déclenchement simple : Roland SH-09, Korg 700S, MS-20, Yamaha CS-20 ; **dernière note** : Crumar Spirit [12].
- Minimoog = priorité grave + **déclenchement simple** : toutes les notes jouent, mais sans réarticulation en legato [12].
- Avec une priorité grave, une note grave encore tenue retarde la suivante : jouer plus détaché [12].
- **Truc des solistes des années 70** : synthé multi-trigger à priorité aiguë, tenir une note grave et jouer au-dessus ; dès qu'on lâche, le son retombe sur la note grave [12].
- Messenger : *Note Priority* = SETTINGS 2.1, réglage global : dernière, grave ou aiguë [10]. minilogue XD : polyphonique ; en mono, voir `machines/minilogue-xd.md`.

## 6. Glide

- Messenger : *GLIDE* (temps), SETTINGS 1.3 : glide legato (seulement si les notes se chevauchent) ou glide « gated », courbe exponentielle, linéaire à vitesse constante ou linéaire à temps constant [10]. Le manuel ne donne pas de durées.
- minilogue XD : *PORTAMENTO* 0-127, mode et calage sur le tempo dans PROGRAM EDIT [11].
- Caractère de chaque courbe (non sourcé) : l'exponentielle va vite au départ puis ralentit (glide « Moog ») ; temps constant = même durée quel que soit l'intervalle ; vitesse constante = grands intervalles plus longs.

## 7. Sources expressives (manuels)

- Messenger : molette = profondeur de *LFO 2* ; aftertouch et vélocité choisis comme sources de modulation (p. 12, SETTINGS 13 p. 29) ; vélocité vers les enveloppes (*F ENV VEL*, *A ENV VEL*) [10].
- minilogue XD : joystick X (bend) et Y (assignable), *EG Velocity* et *Amp Velocity* dans PROGRAM EDIT [11].

## Sources

1. Gordon Reid, « Modulation », Synth Secrets 10, Sound On Sound, février 2000, https://www.soundonsound.com/techniques/modulation
2. Gordon Reid, « An Introduction To ESPs & Vocoders », Synth Secrets 15, Sound On Sound, juillet 2000, https://www.soundonsound.com/techniques/introduction-esps-vocoders
3. Gordon Reid, « Synthesizing Brass Instruments », Synth Secrets 25, Sound On Sound, mai 2001, https://www.soundonsound.com/techniques/synthesizing-brass-instruments
4. Gordon Reid, « Brass Synthesis On A Minimoog », Synth Secrets 26, Sound On Sound, juin 2001, https://www.soundonsound.com/techniques/brass-synthesis-minimoog
5. Gordon Reid, « Roland SH101 & ARP Axxe Brass Synthesis », Synth Secrets 27, Sound On Sound, juillet 2001, https://www.soundonsound.com/techniques/roland-sh101-arp-axxe-brass-synthesis
6. Gordon Reid, « From Sample & Hold To Sample-rate Converters (1) », Synth Secrets 16, Sound On Sound, août 2000, https://www.soundonsound.com/techniques/sample-hold-sample-rate-converters-1
7. Gordon Reid, « Synthesizing Strings: String Machines », Synth Secrets 46, Sound On Sound, février 2003, https://www.soundonsound.com/techniques/synthesizing-strings-string-machines
8. Gordon Reid, « Practical Bowed-string Synthesis », Synth Secrets 49, Sound On Sound, mai 2003, https://www.soundonsound.com/techniques/practical-bowed-string-synthesis
9. Gordon Reid, « Practical Flute Synthesis », Synth Secrets 54, Sound On Sound, octobre 2003, https://www.soundonsound.com/techniques/practical-flute-synthesis
10. Moog Music, *Messenger User Manual*, `manuals/` (p. 7 molette, LFO 2 et GLIDE ; p. 21 LFO 1 ; p. 28 SETTINGS 10 LFO 1 FADE ; p. 12 et 29 aftertouch ; p. 30 SETTINGS 1.3 glide, 1.4 LFO Range, 2.1 Note Priority)
11. Korg, *minilogue xd Owner's Manual*, `manuals/` (p. 15 PORTAMENTO ; p. 23 LFO ; p. 31-37 PROGRAM EDIT)
12. Gordon Reid, « Priorities & Triggers », Synth Secrets 18, Sound On Sound, octobre 2000, https://www.soundonsound.com/techniques/priorities-triggers
