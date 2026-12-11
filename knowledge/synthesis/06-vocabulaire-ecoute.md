# De l'adjectif au paramètre

Table de traduction pour (1) interpréter les descriptions de l'utilisateur et des sources, (2) rédiger l'encadré **« Ajuster à l'oreille »** des fiches.
Réécrit le 2026-12-11 : chaque ligne dit d'où elle vient. **[n]** = principe publié (Sources en bas) ; **essais** = leçon tirée des retours de l'utilisateur (`retours.md`) ; **(non sourcé)** = usage courant, à prendre comme une première hypothèse à vérifier à l'oreille.

## Timbre

| On entend / on dit… | Paramètres probables | Origine |
|---|---|---|
| brillant, tranchant | cutoff plus haut, onde riche (scie, impulsion) | onde riche : [1] ; reste non sourcé |
| sombre, étouffé | cutoff plus bas, triangle ou sinus | triangle en 1/n² : [2] ; reste non sourcé |
| creux, boisé, clarinette | carré (impairs seuls) | [3][4] |
| nasal, hautbois | impulsion étroite (5-10 %) | [3] |
| fin, maigre | un seul oscillateur, passe-haut, grave réduit | non sourcé |
| gras, épais | deux oscillateurs désaccordés, sub | désaccord : [5] ; sub : [6] (*Tuba* du SH-101) |
| qui ondule, chorusé | désaccord léger, PWM, chorus | [3][5][7] |
| métallique, cloche | FM à rapport non entier, ring mod | [8][9] |
| qui grogne à l'attaque, « rasp » | modulation rapide du cutoff pendant l'attaque (growl) | [10] |
| cuivré | une scie, filtre qui s'ouvre plus lentement que l'ampli, suivi de clavier, un peu de résonance | [11] |
| « voyelle », qui parle | passe-bande résonant, cutoff qui bouge (formant) | [12] ; un seul formant possible sur nos machines |
| figé, « orgue », sans vie | rien ne bouge dans le temps : ajouter enveloppe de filtre, vibrato, growl | [13] |
| sonne « synthé » au lieu de l'instrument | attaque trop nette, vibrato trop régulier, plusieurs oscillateurs qui dérivent | [10][11] |
| se perd dans le mix | filtre statique un peu résonant pour faire ressortir une zone | [14] |

## Temps et mouvement

| On entend / on dit… | Paramètres probables | Origine |
|---|---|---|
| percussif, pluck | attaque 0, decay de filtre court, sustain 0 | non sourcé ; valeurs calées : blueprints 08-12 |
| basse plate qui ne claque pas | EG AMOUNT plus fort, cutoff plus bas | essais (2026-12-03, `08-basses.md`) |
| mou, lent à parler | attaque d'ampli ou de filtre trop longue | non sourcé |
| la note ne se réattaque pas | single trigger en legato, gate tenue entre deux notes | [15] ; essais (Philadelphia) |
| liquide, acid | résonance haute, enveloppe de filtre courte, glide | non sourcé ; voir `08-basses.md` (B6) |
| wah | LFO de 1 à 2 Hz sur le cutoff, ou cutoff à la main | [3] |
| balayage lent | LFO vers 0,1 Hz sur le cutoff | [3] |
| growl | LFO de 10 à 20 Hz sur le cutoff ; vers 80 Hz pour un cuivre, à l'attaque seulement | [3][10] |
| vibre (hauteur) | LFO vers la hauteur ; réaliste = retardé, autour de 5-6 Hz | [3][10][16] |
| pulse (volume) | trémolo (LFO vers le volume) ou enveloppe en boucle | [3] ; boucle : manuel Messenger p. 20 |
| glisse, « chante » | glide | non sourcé (type de courbe : `04-modulation.md`) |
| la queue « bave » sur l'accord suivant | release trop long | essais (nappes, `12-nappes-cordes-cuivres.md`) |
| écho, espace | delay, reverb ; Messenger : rien d'intégré | `05-effets.md` |
| soufflé, aérien | bruit dans le mixer, attaque lente | bruit filtré dans un vrai instrument : [10][13] ; réglage non sourcé |

## Questions de diagnostic (dans cet ordre)

Ordre de travail issu des essais (méthode d'oreille, `12-nappes-cordes-cuivres.md`), pas d'une source publiée :

1. **Registre** : basse, médium, aigu ? Calculer l'octave réelle.
2. **Mono ou accords** ? → machine (Messenger mono, XD 4 voix).
3. **Forme de base** : creux, plein, nasal, pur ? → onde [1][3].
4. **Brillance et son évolution** : statique, s'ouvre, se ferme ? → cutoff et enveloppe de filtre.
5. **Articulation** : attaque, durée, réattaque des notes liées, queue → enveloppe d'ampli, déclenchement.
6. **Mouvement** : vibrato, wah, pulsation → LFO.
7. **Glissés** → glide.
8. **Espace, effets** → `05-effets.md`.

## Sources

1. Gordon Reid, « What's In A Sound? », Synth Secrets 1, Sound On Sound, mai 1999, https://www.soundonsound.com/techniques/whats-sound
2. Gordon Reid, « Practical Percussion Synthesis: Timpani », Synth Secrets 32, Sound On Sound, décembre 2001, https://www.soundonsound.com/techniques/practical-percussion-synthesis-timpani
3. Gordon Reid, « Modulation », Synth Secrets 10, Sound On Sound, février 2000, https://www.soundonsound.com/techniques/modulation
4. Gordon Reid, « Synthesizing Wind Instruments », Synth Secrets 24, Sound On Sound, avril 2001, https://www.soundonsound.com/techniques/synthesizing-wind-instruments
5. Gordon Reid, « Synthesizing Strings: String Machines », Synth Secrets 46, Sound On Sound, février 2003, https://www.soundonsound.com/techniques/synthesizing-strings-string-machines
6. Gordon Reid, « Roland SH101 & ARP Axxe Brass Synthesis », Synth Secrets 27, Sound On Sound, juillet 2001, https://www.soundonsound.com/techniques/roland-sh101-arp-axxe-brass-synthesis
7. Gordon Reid, « More Creative Synthesis With Delays », Synth Secrets 62, Sound On Sound, juin 2004, https://www.soundonsound.com/techniques/more-creative-synthesis-delays
8. Gordon Reid, « Amplitude Modulation », Synth Secrets 11, Sound On Sound, mars 2000, https://www.soundonsound.com/techniques/amplitude-modulation
9. Gordon Reid, « More On Frequency Modulation », Synth Secrets 13, Sound On Sound, mai 2000, https://www.soundonsound.com/techniques/more-frequency-modulation
10. Gordon Reid, « Synthesizing Brass Instruments », Synth Secrets 25, Sound On Sound, mai 2001, https://www.soundonsound.com/techniques/synthesizing-brass-instruments
11. Gordon Reid, « Brass Synthesis On A Minimoog », Synth Secrets 26, Sound On Sound, juin 2001, https://www.soundonsound.com/techniques/brass-synthesis-minimoog
12. Gordon Reid, « Formant Synthesis », Synth Secrets 23, Sound On Sound, mars 2001, https://www.soundonsound.com/techniques/formant-synthesis
13. Gordon Reid, « An Introduction To Additive Synthesis », Synth Secrets 14, Sound On Sound, juin 2000, https://www.soundonsound.com/techniques/introduction-additive-synthesis
14. Gordon Reid, « Of Responses & Resonance », Synth Secrets 6, Sound On Sound, octobre 1999, https://www.soundonsound.com/techniques/responses-resonance
15. Gordon Reid, « Envelopes, Gates & Triggers », Synth Secrets 7, Sound On Sound, novembre 1999, https://www.soundonsound.com/techniques/envelopes-gates-triggers
16. Gordon Reid, « Practical Bowed-string Synthesis », Synth Secrets 49, Sound On Sound, mai 2003, https://www.soundonsound.com/techniques/practical-bowed-string-synthesis
