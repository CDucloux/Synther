// Module « synth » du parcours, parties 1 et 2 (le son, les modules) : leçons et tests d'oreille.
// La suite (au-delà du soustractif, jeu, instruments, conclusion) est dans synth-beyond.ts ;
// course.ts assemble les deux.

import type { CourseModule } from './types';
import { part } from './helpers';
import type { Mode } from '../percussion';

/** Modes de la peau frappée à mi-chemin du bord (rapports de Russell, durées indicatives). */
const SKIN: Mode[] = [
  { ratio: 1, level: 0.5, decay: 0.07 },
  { ratio: 1.593, level: 0.9, decay: 0.55 },
  { ratio: 2.135, level: 0.7, decay: 0.6 },
  { ratio: 2.295, level: 0.25, decay: 0.12 },
  { ratio: 2.917, level: 0.35, decay: 0.4 },
  { ratio: 3.598, level: 0.12, decay: 0.08 },
];
/** Corde frappée : harmoniques 1 à 6, en 1/n, les aiguës s'éteignent plus vite. */
const STRING: Mode[] = [1, 2, 3, 4, 5, 6].map((rank) => ({ ratio: rank, level: 1 / rank, decay: 0.9 / Math.sqrt(rank) }));

export const synth: CourseModule = {
  id: 'synth',
  title: { fr: 'Synthèse sonore', en: 'Sound synthesis' },
  short: { fr: 'Synthèse', en: 'Synthesis' },
  icon: 'wave',
  lessons: [
    {
      slug: 'sound',
      title: { fr: 'Le son', en: 'Sound' },
      part: part('Le son', 'Sound'),
      subtitle: { fr: 'Corde vibrante, harmoniques, Fourier', en: 'Vibrating string, harmonics, Fourier' },
      minutes: 15,
      available: true,
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          cutoff: 450,
          prompt: { fr: 'Cette dent de scie a-t-elle toutes ses harmoniques ?', en: 'Does this sawtooth have all its harmonics?' },
          options: [
            { fr: 'Oui, toutes', en: 'Yes, all of them' },
            { fr: 'Non, les aiguës ont été retirées', en: 'No, the high ones were removed' },
          ],
          answer: 1,
          explain: {
            fr: 'Un filtre a retiré les harmoniques aiguës : le son est sourd, arrondi. C’est la synthèse soustractive.',
            en: 'A filter removed the high harmonics: the sound is dull and rounded. That is subtractive synthesis.',
          },
        },
        {
          wave: 'sine',
          freq: 220,
          explain: {
            fr: 'C’était un sinus : une seule composante, la fondamentale. C’est le son le plus doux possible.',
            en: 'It was a sine: a single component, the fundamental. It is the softest possible sound.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          explain: {
            fr: 'C’était une dent de scie : toutes les harmoniques sont là, d’où ce son riche et brillant.',
            en: 'It was a sawtooth: every harmonic is there, hence the rich, bright sound.',
          },
        },
      ],
    },
    {
      slug: 'modes-noise',
      title: { fr: 'Sons sans hauteur : modes et bruit', en: 'Unpitched sounds: modes and noise' },
      subtitle: { fr: 'Peau de tambour, bruit filtré, métal', en: 'Drum skin, filtered noise, metal' },
      minutes: 12,
      available: true,
      requires: ['sound'],
      test: [
        {
          wave: 'sine',
          freq: 110,
          hit: { freq: 110, modes: SKIN, level: 0.6 },
          seconds: 1.5,
          prompt: { fr: 'Ce coup vient-il d’une corde ou d’une peau ?', en: 'Does this hit come from a string or a skin?' },
          options: [
            { fr: 'Une corde (harmoniques)', en: 'A string (harmonics)' },
            { fr: 'Une peau (modes non harmoniques)', en: 'A skin (non-harmonic modes)' },
          ],
          answer: 1,
          explain: {
            fr: 'Modes à 1 ; 1,593 ; 2,135… : pas des multiples entiers, d’où ce son de tambour sans note bien nette.',
            en: 'Modes at 1, 1.593, 2.135…: not whole multiples, hence this drum sound with no clear note.',
          },
        },
        {
          wave: 'sine',
          freq: 110,
          hit: { freq: 110, modes: STRING, level: 0.6 },
          seconds: 1.8,
          prompt: { fr: 'Et celui-ci ?', en: 'And this one?' },
          options: [
            { fr: 'Une corde (harmoniques)', en: 'A string (harmonics)' },
            { fr: 'Une peau (modes non harmoniques)', en: 'A skin (non-harmonic modes)' },
          ],
          answer: 0,
          explain: {
            fr: 'Harmoniques à 1, 2, 3… fois la fondamentale : l’oreille entend une note nette.',
            en: 'Harmonics at 1, 2, 3… times the fundamental: the ear hears a clear note.',
          },
        },
        {
          wave: 'sine',
          freq: 110,
          hit: { noise: { filter: 'highpass', cutoff: 7000, level: 1, decay: 0.05 }, level: 0.3 },
          seconds: 1,
          prompt: { fr: 'Ce bruit a été filtré : que reste-t-il ?', en: 'This noise was filtered: what is left?' },
          options: [
            { fr: 'Le grave', en: 'The low end' },
            { fr: 'L’aigu', en: 'The top' },
          ],
          answer: 1,
          explain: {
            fr: 'Passe-haut à 7 kHz et coup très bref : un chuintement de cymbale fermée, le grave a disparu.',
            en: 'High-pass at 7 kHz and a very short hit: a closed-cymbal sizzle, the low end is gone.',
          },
        },
      ],
    },
    {
      slug: 'sources-modifiers',
      title: { fr: 'Sources, modificateurs, contrôleurs', en: 'Sources, modifiers, controllers' },
      subtitle: { fr: 'Tension de commande, enveloppe, LFO', en: 'Control voltage, envelope, LFO' },
      minutes: 12,
      available: true,
      requires: ['sound'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          envelope: { attack: 0.09, decay: 0.3, sustain: 0.6, release: 0.15, target: 'amp' },
          seconds: 1.8,
          prompt: { fr: 'Quel contour de volume ?', en: 'Which loudness contour?' },
          options: [
            { fr: 'Orgue : rectangle', en: 'Organ: a rectangle' },
            { fr: 'Trombone : pic puis palier', en: 'Trombone: peak then plateau' },
            { fr: 'Tonnerre : lente montée, longue extinction', en: 'Thunder: slow rise, long fade' },
          ],
          answer: 1,
          explain: {
            fr: 'Le son culmine après une courte montée, redescend à un niveau tenu, puis s’éteint vite : le contour du trombone.',
            en: 'The sound peaks after a short rise, drops back to a held level, then fades fast: the trombone contour.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          envelope: { attack: 0.005, decay: 0.05, sustain: 1, release: 0.03, target: 'amp' },
          seconds: 1.5,
          prompt: { fr: 'Et celui-ci ?', en: 'And this one?' },
          options: [
            { fr: 'Orgue : rectangle', en: 'Organ: a rectangle' },
            { fr: 'Trombone : pic puis palier', en: 'Trombone: peak then plateau' },
            { fr: 'Tonnerre : lente montée, longue extinction', en: 'Thunder: slow rise, long fade' },
          ],
          answer: 0,
          explain: {
            fr: 'Plein volume d’un coup, tenu, puis coupé net : l’enveloppe d’orgue.',
            en: 'Full level at once, held, then cut cleanly: the organ envelope.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          tremolo: 5,
          seconds: 2,
          prompt: { fr: 'Quel contrôleur agit sur le volume ?', en: 'Which controller acts on the volume?' },
          options: [
            { fr: 'Aucun : son statique', en: 'None: a static sound' },
            { fr: 'Un LFO : trémolo', en: 'An LFO: tremolo' },
            { fr: 'Une enveloppe', en: 'An envelope' },
          ],
          answer: 1,
          explain: {
            fr: 'Le volume bat régulièrement, cinq fois par seconde : un LFO branché sur le VCA.',
            en: 'The volume pulses steadily, five times a second: an LFO patched to the VCA.',
          },
        },
      ],
    },
    {
      slug: 'oscillator',
      part: part('Les modules', 'The modules'),
      title: { fr: 'L’oscillateur', en: 'The oscillator' },
      subtitle: { fr: 'Hauteur, impulsion, PWM, battements', en: 'Pitch, pulse, PWM, beats' },
      minutes: 13,
      available: true,
      test: [
        {
          wave: 'square',
          freq: 110,
          pulse: 0.1,
          seconds: 2,
          prompt: { fr: 'Quelle onde entends-tu ?', en: 'Which wave do you hear?' },
          options: [
            { fr: 'Carré (50 %)', en: 'Square (50%)' },
            { fr: 'Impulsion étroite (10 %)', en: 'Narrow pulse (10%)' },
            { fr: 'Triangle', en: 'Triangle' },
          ],
          answer: 1,
          explain: {
            fr: 'C’était une impulsion à 10 % : ses harmoniques aiguës restent fortes, d’où ce son fin et nasillard.',
            en: 'It was a 10% pulse: its high harmonics stay strong, hence the thin, nasal sound.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          detuneHz: 1,
          seconds: 3,
          prompt: { fr: 'Que fait le volume ?', en: 'What does the volume do?' },
          options: [
            { fr: 'Il ondule lentement, environ une fois par seconde', en: 'It swells slowly, about once per second' },
            { fr: 'Il ondule vite, environ huit fois par seconde', en: 'It swells fast, about eight times per second' },
            { fr: 'Il reste stable', en: 'It stays steady' },
          ],
          answer: 0,
          explain: {
            fr: 'Deux oscillateurs à 220 et 221 Hz : 1 Hz d’écart, donc un battement par seconde.',
            en: 'Two oscillators at 220 and 221 Hz: a 1 Hz gap, so one beat per second.',
          },
        },
        {
          wave: 'square',
          freq: 110,
          pwm: { rate: 0.8, depth: 0.4 },
          seconds: 3,
          prompt: { fr: 'Cette impulsion est…', en: 'This pulse is…' },
          options: [
            { fr: 'Fixe : largeur constante', en: 'Fixed: constant width' },
            { fr: 'Modulée : sa largeur bouge (PWM)', en: 'Modulated: its width moves (PWM)' },
          ],
          answer: 1,
          explain: {
            fr: 'Un LFO fait aller la largeur de 10 à 90 % : le timbre bouge et le son s’épaissit, comme deux oscillateurs.',
            en: 'An LFO sweeps the width from 10 to 90%: the tone moves and the sound thickens, like two oscillators.',
          },
        },
      ],
    },
    {
      slug: 'phase',
      title: { fr: 'Phase et filtres', en: 'Phase and filters' },
      subtitle: { fr: 'Déphasage, filtre en peigne, filtre RC', en: 'Phase shift, comb filter, RC filter' },
      minutes: 13,
      available: true,
      requires: ['oscillator'],
      test: [
        {
          wave: 'sine',
          freq: 220,
          mix: { source: 'sine', delayMs: 1000 / 440 },
          seconds: 3,
          prompt: { fr: 'À mi-parcours, une copie décalée d’une demi-période s’ajoute. La fin sonne…', en: 'Halfway, a copy offset by half a period is added. The end sounds…' },
          options: [
            { fr: 'Deux fois plus fort', en: 'Twice as loud' },
            { fr: 'Silencieuse', en: 'Silent' },
            { fr: 'Une octave plus haut', en: 'An octave higher' },
          ],
          answer: 1,
          explain: {
            fr: 'Deux sinus à 180° l’un de l’autre : chaque bosse tombe sur un creux, ils s’annulent.',
            en: 'Two sines 180° apart: every peak meets a trough, they cancel out.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          mix: { source: 'sawtooth', delayMs: 1000 / 220 },
          seconds: 3,
          prompt: { fr: 'Même chose avec une dent de scie. La fin sonne…', en: 'Same thing with a sawtooth. The end sounds…' },
          options: [
            { fr: 'Deux fois plus fort', en: 'Twice as loud' },
            { fr: 'Silencieuse', en: 'Silent' },
            { fr: 'Une octave plus haut', en: 'An octave higher' },
          ],
          answer: 2,
          explain: {
            fr: 'Les harmoniques impaires s’annulent, les paires s’ajoutent : il reste une dent de scie à 220 Hz.',
            en: 'The odd harmonics cancel, the even ones add up: a sawtooth at 220 Hz is left.',
          },
        },
        {
          wave: 'sine',
          freq: 110,
          mix: { source: 'noise', delayMs: 1 },
          seconds: 3,
          prompt: { fr: 'Du bruit, puis le même bruit mêlé à sa copie retardée de 1 ms. Que fait la copie ?', en: 'Noise, then the same noise mixed with a copy delayed by 1 ms. What does the copy do?' },
          options: [
            { fr: 'Rien, le bruit est le même', en: 'Nothing, the noise is the same' },
            { fr: 'Elle creuse le timbre : un filtre en peigne', en: 'It hollows the tone: a comb filter' },
            { fr: 'Elle coupe le son', en: 'It cuts the sound' },
          ],
          answer: 1,
          explain: {
            fr: 'Avec 1 ms de retard, des trous apparaissent à 500 Hz, 1 500 Hz, 2 500 Hz… : le bruit prend une couleur creuse.',
            en: 'With a 1 ms delay, notches appear at 500 Hz, 1,500 Hz, 2,500 Hz…: the noise takes on a hollow color.',
          },
        },
      ],
    },
    {
      slug: 'slopes',
      title: { fr: 'Pentes et pôles', en: 'Slopes and poles' },
      subtitle: { fr: '−3 dB, 6 dB par octave, filtres actifs', en: '−3 dB, 6 dB per octave, active filters' },
      minutes: 9,
      available: true,
      requires: ['phase'],
      test: [
        {
          wave: 'sawtooth',
          freq: 100,
          cutoff: 500,
          slopes: [1, 4],
          seconds: 3,
          prompt: { fr: 'Même coupure, deux pentes. La seconde est…', en: 'Same cutoff, two slopes. The second is…' },
          options: [
            { fr: 'Plus douce', en: 'Gentler' },
            { fr: 'Plus raide', en: 'Steeper' },
          ],
          answer: 1,
          explain: {
            fr: '1 pôle puis 4 pôles : au-delà de 500 Hz, les harmoniques tombent quatre fois plus vite, le son devient sourd.',
            en: '1 pole then 4 poles: above 500 Hz the harmonics fall four times faster, the sound turns dull.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 100,
          cutoff: 500,
          slopes: [4, 2],
          seconds: 3,
          prompt: { fr: 'Le second son a…', en: 'The second sound has…' },
          options: [
            { fr: 'Plus de pôles', en: 'More poles' },
            { fr: 'Moins de pôles', en: 'Fewer poles' },
          ],
          answer: 1,
          explain: {
            fr: '4 pôles puis 2 : 12 dB par octave au lieu de 24, plus d’harmoniques aiguës passent, c’est plus brillant.',
            en: '4 poles then 2: 12 dB per octave instead of 24, more high harmonics get through, it is brighter.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 100,
          cutoff: 3000,
          slopes: [0, 1],
          seconds: 3,
          prompt: { fr: 'Sans filtre, puis un pôle coupé à 3 kHz. Le second son…', en: 'No filter, then one pole cut at 3 kHz. The second sound…' },
          options: [
            { fr: 'Change complètement de timbre', en: 'Changes timbre completely' },
            { fr: 'Est juste un peu plus sourd', en: 'Is just a little duller' },
          ],
          answer: 1,
          explain: {
            fr: 'Les 30 premières harmoniques passent presque intactes : un seul pôle ne fait qu’enlever un peu d’aigu, comme un réglage de tonalité.',
            en: 'The first 30 harmonics get through almost untouched: a single pole just takes off a little treble, like a tone control.',
          },
        },
      ],
    },
    {
      slug: 'filter',
      title: { fr: 'Coupure et résonance', en: 'Cutoff and resonance' },
      subtitle: { fr: 'Types de filtre, résonance, auto-oscillation', en: 'Filter types, resonance, self-oscillation' },
      minutes: 10,
      available: true,
      requires: ['slopes'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          cutoff: 900,
          resonance: 0.9,
          seconds: 2,
          prompt: { fr: 'Et la résonance ?', en: 'And the resonance?' },
          options: [
            { fr: 'Sans résonance', en: 'No resonance' },
            { fr: 'Résonance forte', en: 'Strong resonance' },
          ],
          answer: 1,
          explain: {
            fr: 'Un pic à 900 Hz renforce l’harmonique 8 : on entend une note aiguë qui chante dans le son.',
            en: 'A peak at 900 Hz boosts harmonic 8: you hear a high pitch singing inside the sound.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          cutoff: 1500,
          mode: 'highpass',
          seconds: 2,
          prompt: { fr: 'Quel filtre ?', en: 'Which filter?' },
          options: [
            { fr: 'Passe-bas', en: 'Low-pass' },
            { fr: 'Passe-haut', en: 'High-pass' },
          ],
          answer: 1,
          explain: {
            fr: 'Le grave a disparu et il ne reste que l’aigu, fin et nasillard : un passe-haut à 1,5 kHz.',
            en: 'The bass is gone and only thin, nasal treble remains: a high-pass at 1.5 kHz.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          cutoff: 700,
          resonance: 0.8,
          sweep: { rate: 0.6, octaves: 1.5 },
          seconds: 3,
          prompt: { fr: 'La coupure…', en: 'The cutoff…' },
          options: [
            { fr: 'Reste fixe', en: 'Stays put' },
            { fr: 'Est balayée', en: 'Is swept' },
          ],
          answer: 1,
          explain: {
            fr: 'Un LFO déplace la coupure : le pic de résonance passe d’une harmonique à l’autre, le son « miaule ».',
            en: 'An LFO moves the cutoff: the resonant peak travels from harmonic to harmonic, the sound “meows”.',
          },
        },
      ],
    },
    {
      slug: 'envelope',
      title: { fr: 'Enveloppes, gates et triggers', en: 'Envelopes, gates and triggers' },
      subtitle: { fr: 'AD, trapèze, ADSR, déclenchement simple ou multiple', en: 'AD, trapezoid, ADSR, single or multiple triggering' },
      minutes: 10,
      available: true,
      requires: ['filter'],
      test: [
        {
          wave: 'sawtooth',
          freq: 220,
          phrase: { contour: 'adsr', multi: true, legato: true },
          seconds: 2.5,
          prompt: { fr: 'Phrase jouée liée. Le clavier est en…', en: 'Phrase played legato. The keyboard uses…' },
          options: [
            { fr: 'Déclenchement simple (Minimoog)', en: 'Single triggering (Minimoog)' },
            { fr: 'Déclenchement multiple (Odyssey)', en: 'Multiple triggering (Odyssey)' },
          ],
          answer: 1,
          explain: {
            fr: 'Chaque note a son attaque alors que les touches se chevauchent : chaque appui relance l’enveloppe.',
            en: 'Every note has its attack although the keys overlap: each press restarts the envelope.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          phrase: { contour: 'ad', multi: false, legato: true },
          seconds: 2.5,
          prompt: { fr: 'Enveloppe AD, déclenchement simple, jeu lié. La phrase…', en: 'AD envelope, single triggering, legato. The phrase…' },
          options: [
            { fr: 'S’éteint après la première note', en: 'Dies after the first note' },
            { fr: 'Garde une attaque sur chaque note', en: 'Keeps an attack on every note' },
          ],
          answer: 0,
          explain: {
            fr: 'L’AD retombe à zéro touche tenue, et rien ne la relance tant que la gate reste ouverte.',
            en: 'The AD falls to zero with the key held, and nothing restarts it while the gate stays open.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          phrase: { contour: 'adsr', multi: false, legato: true },
          seconds: 2.5,
          prompt: { fr: 'Phrase jouée liée. Le clavier est en…', en: 'Phrase played legato. The keyboard uses…' },
          options: [
            { fr: 'Déclenchement simple (Minimoog)', en: 'Single triggering (Minimoog)' },
            { fr: 'Déclenchement multiple (Odyssey)', en: 'Multiple triggering (Odyssey)' },
          ],
          answer: 0,
          explain: {
            fr: 'Seule la première note a son attaque ; les suivantes restent au niveau de maintien, la phrase est plus lisse.',
            en: 'Only the first note has its attack; the next ones stay at the sustain level, the phrase is smoother.',
          },
        },
      ],
    },
    {
      slug: 'beyond-adsr',
      title: { fr: 'Au-delà de l’ADSR', en: 'Beyond the ADSR' },
      subtitle: { fr: 'Neuf limites, enveloppes à cinq étapes, cuivre qui crache', en: 'Nine limits, five-stage envelopes, spitting brass' },
      minutes: 9,
      available: true,
      requires: ['envelope'],
      test: [
        {
          wave: 'sawtooth',
          freq: 196,
          stages: [0.02, 0.6, 0.1, 0.2, 0.8, 1, 0.12],
          seconds: 2.3,
          prompt: { fr: 'Cette note de cuivre…', en: 'This brass note…' },
          options: [
            { fr: 'Attaque nette, puis son tenu', en: 'Sharp attack, then held' },
            { fr: 'Éclat, retombée, puis le son enfle', en: 'Burst, drop, then the sound swells' },
          ],
          answer: 1,
          explain: {
            fr: 'Le maximum arrive à la fin de la montée lente, pas après l’attaque : un contour qu’aucun ADSR ne sait faire.',
            en: 'The maximum comes at the end of the slow swell, not after the attack: a contour no ADSR can make.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 196,
          stages: [0.4, 0, 0.2, 1, 0, 1, 0.3],
          seconds: 2.3,
          prompt: { fr: 'Le son démarre…', en: 'The sound starts…' },
          options: [
            { fr: 'Dès l’appui', en: 'Right on the key press' },
            { fr: 'Avec un retard', en: 'After a delay' },
          ],
          answer: 1,
          explain: {
            fr: 'Près d’une demi-seconde de silence avant l’attaque : un retard, comme l’enveloppe DAR du Korg MS20.',
            en: 'Nearly half a second of silence before the attack: a delay, like the Korg MS20 DAR envelope.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 196,
          stages: [0.01, 1, 0, 1, 0, 1, 0.3],
          seconds: 2.3,
          prompt: { fr: 'Après l’attaque, le son…', en: 'After the attack, the sound…' },
          options: [
            { fr: 'Reste au maximum (trapèze)', en: 'Stays at maximum (trapezoid)' },
            { fr: 'Redescend vers un maintien plus bas (ADSR)', en: 'Falls to a lower sustain (ADSR)' },
          ],
          answer: 0,
          explain: {
            fr: 'Volume et brillance restent au sommet jusqu’au relâchement : un ADSR dont le maintien est au maximum, soit un trapèze.',
            en: 'Loudness and brightness stay at the top until release: an ADSR with sustain at maximum, that is a trapezoid.',
          },
        },
      ],
    },
    {
      slug: 'vca',
      title: { fr: 'Le VCA', en: 'The VCA' },
      subtitle: { fr: 'Gain, gain initial, écrêtage, quantité d’enveloppe', en: 'Gain, initial gain, clipping, envelope amount' },
      minutes: 8,
      available: true,
      requires: ['beyond-adsr'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          vca: { initial: 0, amount: 1.6 },
          seconds: 2.4,
          prompt: { fr: 'Pendant que la touche est tenue, le son…', en: 'While the key is held, the sound…' },
          options: [
            { fr: 'Reste propre du début à la fin', en: 'Stays clean from start to finish' },
            { fr: 'Est dur au début, puis s’adoucit', en: 'Is harsh at first, then softens' },
            { fr: 'Est dur du début à la fin', en: 'Is harsh from start to finish' },
          ],
          answer: 1,
          explain: {
            fr: 'L’enveloppe pousse la commande à 8 V : le VCA voudrait sortir ±16 V et rase la scie à ±10 V. Au maintien, la commande repasse sous 5 V et la scie redevient propre.',
            en: 'The envelope pushes the control to 8 V: the VCA would need ±16 V and shaves the saw at ±10 V. At sustain the control drops below 5 V and the saw is clean again.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          vca: { initial: 1.5, amount: 0.6 },
          seconds: 3,
          prompt: { fr: 'Touche lâchée à mi-extrait, le son…', en: 'Key released halfway, the sound…' },
          options: [
            { fr: 'S’éteint peu à peu', en: 'Fades away' },
            { fr: 'Continue de sonner', en: 'Keeps sounding' },
            { fr: 'Devient dur', en: 'Turns harsh' },
          ],
          answer: 1,
          explain: {
            fr: 'Un gain initial de 1,5 V reste sur la commande quand l’enveloppe retombe : le VCA ne se ferme jamais.',
            en: 'An initial gain of 1.5 V stays on the control when the envelope falls back: the VCA never closes.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          vca: { initial: 0, amount: 1 },
          seconds: 3,
          prompt: { fr: 'Touche lâchée à mi-extrait, le son…', en: 'Key released halfway, the sound…' },
          options: [
            { fr: 'S’éteint peu à peu', en: 'Fades away' },
            { fr: 'Continue de sonner', en: 'Keeps sounding' },
            { fr: 'Devient dur', en: 'Turns harsh' },
          ],
          answer: 0,
          explain: {
            fr: 'Sans gain initial, seule l’enveloppe ouvre le VCA : au relâchement, la commande retombe à 0 V et le volume avec elle.',
            en: 'With no initial gain only the envelope opens the VCA: on release the control falls to 0 V and the loudness with it.',
          },
        },
      ],
    },
    {
      slug: 'modulation',
      title: { fr: 'Le LFO et la modulation', en: 'The LFO and modulation' },
      subtitle: { fr: 'Vibrato, trémolo, wah-wah et grognement', en: 'Vibrato, tremolo, wah-wah and growl' },
      minutes: 8,
      available: true,
      requires: ['vca'],
      test: [
        {
          wave: 'sawtooth',
          freq: 220,
          lfo: { target: 'pitch', rate: 5, depth: 0.5 },
          seconds: 2.5,
          prompt: { fr: 'Qu’est-ce qui oscille ?', en: 'What is wobbling?' },
          options: [
            { fr: 'La hauteur (vibrato)', en: 'The pitch (vibrato)' },
            { fr: 'Le volume (trémolo)', en: 'The loudness (tremolo)' },
            { fr: 'Le timbre (filtre)', en: 'The tone (filter)' },
          ],
          answer: 0,
          explain: {
            fr: 'La note monte et descend autour de sa hauteur, le volume reste égal : le LFO module l’oscillateur.',
            en: 'The note rises and falls around its pitch while the loudness stays even: the LFO modulates the oscillator.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          lfo: { target: 'amp', rate: 5, depth: 0.7 },
          seconds: 2.5,
          prompt: { fr: 'Qu’est-ce qui oscille ?', en: 'What is wobbling?' },
          options: [
            { fr: 'La hauteur (vibrato)', en: 'The pitch (vibrato)' },
            { fr: 'Le volume (trémolo)', en: 'The loudness (tremolo)' },
            { fr: 'Le timbre (filtre)', en: 'The tone (filter)' },
          ],
          answer: 1,
          explain: {
            fr: 'La hauteur ne bouge pas, seul le volume pulse : le LFO module le VCA de sortie.',
            en: 'The pitch does not move, only the loudness pulses: the LFO modulates the output VCA.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          lfo: { target: 'cutoff', rate: 1.5, depth: 0.7 },
          seconds: 3,
          prompt: { fr: 'Qu’est-ce qui oscille ?', en: 'What is wobbling?' },
          options: [
            { fr: 'La hauteur (vibrato)', en: 'The pitch (vibrato)' },
            { fr: 'Le volume (trémolo)', en: 'The loudness (tremolo)' },
            { fr: 'Le timbre (filtre)', en: 'The tone (filter)' },
          ],
          answer: 2,
          explain: {
            fr: 'Ni la hauteur ni vraiment le volume : le son s’ouvre et se ferme une fois et demie par seconde, un wah-wah de filtre.',
            en: 'Neither the pitch nor really the loudness: the sound opens and closes one and a half times a second, a filter wah-wah.',
          },
        },
      ],
    },
  ],
};
