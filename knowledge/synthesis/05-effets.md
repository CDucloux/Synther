# Effets : et comment s'en passer

Réécrit le 2026-12-11 d'après le texte intégral des articles Synth Secrets [1-4] et les manuels [5][6]. Marques : **(déduit)** = notre traduction, non publiée ; **(non sourcé)** = usage courant, à vérifier.

Le **Messenger n'a aucun effet intégré** (il a une entrée *EXT IN* et une réinjection *FB/EXT IN* avant le filtre [5]). Le **minilogue XD** a un effet de modulation, un delay et une reverb, numériques, en fin de chaîne [6]. Quand un son dépend d'un effet absent, la fiche le dit et propose une approximation, jamais présentée comme équivalente.

## 1. Ce que font les effets à retard

### Chorus et ensemble [4]

- Chorus simple : signal direct + copie retardée de **10 à 50 ms** dont le retard est modulé, mélangés à parts égales. LFO à une fraction de Hz = chorus doux ; **5 à 7 Hz** = ensemble « synthé ».
- Deux voies seulement ne trompent pas l'oreille : chorus peu profond. Plusieurs lignes et plusieurs LFO = ensemble riche.
- Solina (1974) : trois retards modulés par deux LFO (≈ 1 Hz et ≈ 6 Hz) déphasés de 0, 120 et 240°. Roland VP330 : deux lignes, plus fin. Korg Polysix : trois retards, LFO indépendants. Roland CE-1 : chorus stéréo.
- Avant le chorus « moderne » (1975), on épaississait en mettant plusieurs oscillateurs par note ; les ensembles du Prophet-5, de l'OB-X et surtout du Jupiter-8 en sont l'exemple.
- Un chorus bien conçu rend « lush » un synthé à DCO ou un numérique un peu stérile (Yamaha a remis un chorus sur la série DX).

### Delay [3][4]

- Retards en série et réinjection : écho, répétitions de plus en plus denses. Les premiers synthés à chorus et flanger intégrés : ARP Quadra, Korg Trident, Roland Jupiter-4 [3].
- minilogue XD : *DELAY* Stereo, Mono, Ping Pong, Hipass, Tape, One Tap, Doubling, et versions calées sur le tempo (*BPM*) [6].

### Reverb [1][3]

- Trois zones : le son direct, les **premières réflexions** distinctes, puis une **queue** dense ; l'oreille ne sépare plus des échos à moins d'environ 30 ms [1].
- **Ressort** : l'impulsion fait l'aller-retour en 25 ms ; une sinusoïde de 40 Hz (période 25 ms) est renforcée, d'où des échos à 25, 75, 125 ms et le « boing » métallique [1]. Les ARP 2600 et EMS VCS3 avaient un ressort intégré [3].
- Avec des retards assez courts pour des premières réflexions crédibles, la queue reste celle d'une « salle de bains » [3].
- minilogue XD : *REVERB* Hall, Smooth, Arena, Plate… (liste complète p. 53) [6].

### Le corps d'un instrument [1]

Une caisse de résonance agit comme une reverb **très courte** (retards de 1 à 4 ms environ) qui colore le son selon la note. Les effets du minilogue XD, en fin de chaîne, placent un son dans une salle mais ne remplacent pas une caisse (déduit).

## 2. Entrée externe et vocodeur [2]

- Couper les oscillateurs d'un synthé et lui envoyer un son extérieur : il filtre et enveloppe ce son. Messenger : *EXT IN* (déduit, [5]).
- Modules associés : suiveur d'enveloppe, convertisseur hauteur → tension (facile à tromper par le bruit), slew.
- **Vocodeur** : banc de filtres passe-bande sur la voix (modulateur), suiveurs d'enveloppe qui pilotent des VCA sur les mêmes bandes d'une porteuse ; le bruit est important pour articuler sibilantes et consonnes. Aucune des deux machines n'en a : le dire dans la fiche.

## 3. Table de remplacement (déduit, à valider à l'essai)

| Effet entendu | Sur minilogue XD [6] | Sur Messenger (sans effet) |
|---|---|---|
| Chorus, ensemble | *MOD FX* CHORUS, ENSEMBLE | deux oscillateurs à peine désaccordés, léger LFO sur *OSC 2 FREQ* ; sinon chorus externe |
| Phaser, flanger | *MOD FX* PHASER, FLANGER | LFO lent sur le cutoff (approximation lointaine) ; externe |
| Delay | *DELAY* | notes répétées plus douces dans la séquence (`sequence.echo`) ; externe |
| Reverb | *REVERB* | release plus long (approximation) ; externe |
| Saturation | *DRIVE* du filtre | *FB/EXT IN* |
| Unisson, supersaw | VOICE MODE UNISON | deux scies désaccordées (mono, plus étroit) |

Règle de rédaction : « approximation sans effet, ajouter un chorus externe pour l'original », jamais « remplace ».

## Sources

1. Gordon Reid, « From Springs, Plates & Buckets To Physical Modelling », Synth Secrets 22, Sound On Sound, février 2001, https://www.soundonsound.com/techniques/springs-plates-buckets-physical-modelling
2. Gordon Reid, « An Introduction To ESPs & Vocoders », Synth Secrets 15, Sound On Sound, juillet 2000, https://www.soundonsound.com/techniques/introduction-esps-vocoders
3. Gordon Reid, « Creative Synthesis With Delays », Synth Secrets 61, Sound On Sound, mai 2004, https://www.soundonsound.com/techniques/creative-synthesis-delays
4. Gordon Reid, « More Creative Synthesis With Delays », Synth Secrets 62, Sound On Sound, juin 2004, https://www.soundonsound.com/techniques/more-creative-synthesis-delays
5. Moog Music, *Messenger User Manual*, `manuals/` (p. 13 entrée EXT IN ; p. 17 FB/EXT IN)
6. Korg, *minilogue xd Owner's Manual*, `manuals/` (p. 24 section EFFECTS ; p. 53-54 liste des effets)
