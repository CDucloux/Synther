# Oscillateurs : la matière première

Réécrit le 2026-12-11 d'après le texte intégral des articles Synth Secrets cités [n] (relus pour chaque affirmation). Marques : **(déduit)** = notre traduction sur le Messenger ou le minilogue XD, non publiée ; **(non sourcé)** = usage courant gardé faute de mieux, à vérifier avant de le présenter comme un fait. Faits machine : `knowledge/machines/`.

## 1. Forme d'onde = recette d'harmoniques

- Une corde ne vibre qu'à certaines fréquences, multiples entiers de la plus basse : ce sont les harmoniques. Toute forme d'onde périodique se décrit aussi bien par sa forme que par la liste de ses harmoniques (Fourier) : c'est la même information [1].
- La synthèse soustractive part d'une onde riche et retire des harmoniques par filtrage [1].

| Onde | Harmoniques | Amplitudes | Source |
|---|---|---|---|
| Scie | tous | 1/n | [1] |
| Carré (50 %) | impairs seulement | 1/n | [2][3] |
| Triangle | impairs seulement | 1/n² (s'éteignent vite : son doux) | [4] |
| Impulsion 1:n | ceux de la scie, sauf chaque n-ième | voir § 2 | [2] |
| Sinus | fondamentale seule | | [1] |

**Onde de départ selon l'instrument** [5] : scie pour la plupart des cuivres et des cordes, carré pour les sons boisés (clarinette), impulsions étroites pour les anches (hautbois, basson). Détails et pourquoi : `07-imitation-instruments.md`.

## 2. Impulsion et PWM [2]

- Une impulsion de rapport **1:n** a le spectre d'une scie **privée de chaque n-ième harmonique** : 50 % = carré (pas de pairs) ; 33 % = sans 3, 6, 9… ; 25 % = sans 4, 8, 12…
- Entre deux rapports entiers (Reid prend 28,5 %), ces harmoniques sont atténués sans disparaître.
- 5 à 10 % : fin, nasal (hautbois). En allant vers 50 % le son s'épaissit ; 50 % exact : creux (clarinette).
- Une largeur de (50 + X) % sonne comme (50 − X) % : même spectre, phase inversée.
- **PWM** (largeur modulée par un LFO) : chorus riche, idéal pour ensembles de cordes et leads épais. Ce n'est pas un effet chorus : la modulation agit sur les harmoniques à la source.
- Pourquoi ça épaissit [6] : une PWM par triangle équivaut à deux composantes qui montent et descendent en hauteur ; deux oscillateurs en PWM désaccordés en donnent quatre.

## 3. Deux oscillateurs

- **Désaccord** [6] : deux ondes proches battent à la **différence** de leurs fréquences. Deux scies désaccordées épaississent ; trop de désaccord sonne faux. Mieux : désaccord minimal plus un léger vibrato triangle sur **un seul** oscillateur, à une vitesse différente du battement. Le résultat reste trop régulier pour un vrai ensemble.
- Ordres de grandeur publiés [7] : JX10, DCO2 désaccordé de 4 cents ; Korg T2, désaccord autour de 10 (unités de l'appareil).
- Battement à 440 Hz pour d cents : 440 × (2^(d/1200) − 1), soit environ 1,3 Hz pour 5 cents (calcul).
- **Intervalles** (non sourcé) : quinte ou octave entre les deux oscillateurs pour un son d'orgue ou de cuivre plus épais. Pour un cuivre réaliste Reid n'utilise au contraire **qu'un** oscillateur, parce que plusieurs oscillateurs qui dérivent ne ressemblent pas à l'instrument [8].
- **Sous-oscillateur** (déduit) : une octave sous l'oscillateur 1, du poids sans brillance en plus. Reid note que le *Tuba* d'usine du SH-101 gagne en corps grâce au mélange scie + sub [9].

## 4. Synchro dure [10]

- Règle 1 : la hauteur entendue est celle du **maître**.
- Règle 2 : si le maître est plus grave que l'esclave, changer la hauteur de l'esclave change le **timbre**, pas la note.
- Esclave à un multiple entier du maître : la sortie reste une rampe ; sinon, formes exotiques.
- Seul le maître suit le clavier : le timbre change selon la note jouée. Un contour qui balaie la hauteur de l'esclave donne les balayages spectaculaires de la synchro.
- Messenger : *SYNC* de l'OSC 2 ; minilogue XD : *SYNC* (`machines/`).

## 5. Modulations à fréquence audio

### AM et modulateur en anneau [11]

- AM : la sortie contient la porteuse, la **somme** et la **différence** des fréquences ; le modulateur lui-même disparaît. Bandes latérales à la moitié de l'amplitude du modulateur.
- Exemples de Reid : 100/100 Hz et 200/100 Hz musicaux, 371/100 Hz « clangorous » (inharmonique).
- Modulateur fixe : son agressif qui change d'une touche à l'autre. Modulateur qui suit le clavier : timbre constant. Le niveau du modulateur dose l'inharmonicité.
- Ondes complexes = beaucoup plus de bandes latérales.
- **Anneau** : les deux entrées en alternatif, la porteuse disparaît aussi (somme et différence seules). minilogue XD : *RING*.
- Un signal audio sur la **coupure du filtre** module en amplitude chaque harmonique : « growl » à fréquence audio. Messenger : OSC 2 vers *CUTOFF* (déduit).

### FM [12][13]

- Découverte par accident par Chowning à Stanford (vibrato poussé dans l'audio) [12].
- Bandes latérales à **C ± n·M** ; indice β = excursion / fréquence du modulateur. β faible (≤ 0,1) ≈ AM ; β ≈ 5 = spectre large. Largeur de bande ≈ 2·M·(1 + β) [12].
- En analogique, jouer plus haut divise β si l'amplitude du modulateur ne suit pas : le timbre change selon le registre, d'où l'intérêt du numérique [12]. Régler la FM pour le registre joué (déduit).
- Une enveloppe sur l'amplitude du modulateur fait varier la largeur de bande : pas besoin de filtre [12].
- **Rapports C:M** [13] : 1:1 = tous les harmoniques (≈ scie filtrée) ; 1:2 = impairs (≈ carré) ; 1:3 ≈ impulsion 33 % ; non entier = inharmonique, la porteuse n'est plus la composante la plus grave. Les bandes « négatives » se replient avec phase inversée.
- 1:1 avec une enveloppe d'orgue ≈ scie ; enveloppe sur le VCA du modulateur = changements de timbre « sci-fi » ; fréquences sans rapport + porteuse enveloppée = bonnes percussions [13].
- Opérateurs et algorithmes (DX7 : 32) ; la réinjection d'un opérateur sur lui-même transforme le sinus en scie [13].
- Messenger : *1→2 FM* ; minilogue XD : *CROSS MOD* (`machines/`).

## 6. Additif [14]

- Un orgue Hammond à tirettes est un synthé additif (91 roues phoniques, sorties presque sinusoïdales).
- Règle de Reid : quelle que soit la méthode et la richesse de l'onde, **un timbre qui ne change pas dans le temps sonne « orgue »**. Les effets (phaser, flanger, écho) n'y changent pas grand-chose.

## 7. Pièges (non sourcé, issus des essais : `retours.md`)

- Une basse « grosse » vient souvent du sub et du filtre, pas d'un oscillateur plus grave.
- Octaves : 32' = −2 oct, 16' = −1, 8' = référence, 4' = +1, 2' = +2. Calculer la hauteur réelle (Messenger 8' : Do le plus grave = Do4, `machines/messenger.md`).

## Sources

1. Gordon Reid, « What's In A Sound? », Synth Secrets 1, Sound On Sound, mai 1999, https://www.soundonsound.com/techniques/whats-sound
2. Gordon Reid, « Modulation », Synth Secrets 10, Sound On Sound, février 2000, https://www.soundonsound.com/techniques/modulation
3. Gordon Reid, « Synthesizing Wind Instruments », Synth Secrets 24, Sound On Sound, avril 2001, https://www.soundonsound.com/techniques/synthesizing-wind-instruments
4. Gordon Reid, « Practical Percussion Synthesis: Timpani », Synth Secrets 32, Sound On Sound, décembre 2001, https://www.soundonsound.com/techniques/practical-percussion-synthesis-timpani
5. Gordon Reid, « The Physics Of Percussion », Synth Secrets 2, Sound On Sound, juin 1999, https://www.soundonsound.com/techniques/physics-percussion
6. Gordon Reid, « Synthesizing Strings: String Machines », Synth Secrets 46, Sound On Sound, février 2003, https://www.soundonsound.com/techniques/synthesizing-strings-string-machines
7. Gordon Reid, « Synthesizing Strings: PWM & String Sounds », Synth Secrets 47, Sound On Sound, mars 2003, https://www.soundonsound.com/techniques/synthesizing-strings-pwm-string-sounds
8. Gordon Reid, « Brass Synthesis On A Minimoog », Synth Secrets 26, Sound On Sound, juin 2001, https://www.soundonsound.com/techniques/brass-synthesis-minimoog
9. Gordon Reid, « Roland SH101 & ARP Axxe Brass Synthesis », Synth Secrets 27, Sound On Sound, juillet 2001, https://www.soundonsound.com/techniques/roland-sh101-arp-axxe-brass-synthesis
10. Gordon Reid, « Synthesizing Acoustic Pianos On The Roland JX10 [Part 1] », Synth Secrets 43, Sound On Sound, novembre 2002, https://www.soundonsound.com/techniques/synthesizing-acoustic-pianos-roland-jx10-1102
11. Gordon Reid, « Amplitude Modulation », Synth Secrets 11, Sound On Sound, mars 2000, https://www.soundonsound.com/techniques/amplitude-modulation
12. Gordon Reid, « An Introduction To Frequency Modulation », Synth Secrets 12, Sound On Sound, avril 2000, https://www.soundonsound.com/techniques/introduction-frequency-modulation
13. Gordon Reid, « More On Frequency Modulation », Synth Secrets 13, Sound On Sound, mai 2000, https://www.soundonsound.com/techniques/more-frequency-modulation
14. Gordon Reid, « An Introduction To Additive Synthesis », Synth Secrets 14, Sound On Sound, juin 2000, https://www.soundonsound.com/techniques/introduction-additive-synthesis
