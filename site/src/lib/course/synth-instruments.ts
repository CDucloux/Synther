// Module « synth » du parcours, partie 5 (imiter des instruments, Synth Secrets n° 24 à 59) : leçons et
// tests d'oreille. Inséré à sa place dans synth-beyond.ts.

import type { Lesson } from './types';
import { soon, part } from './helpers';

export const synthInstruments: Lesson[] = [
  {
    slug: 'brass',
    title: { fr: 'Cuivres', en: 'Brass' },
    subtitle: { fr: 'Une scie, des aigus en retard, du growl', en: 'A saw, late highs, some growl' },
    part: part('Imiter des instruments', 'Imitating instruments'),
    minutes: 10,
    available: true,
    requires: ['vca', 'filter'],
    test: [
      {
        wave: 'sawtooth',
        freq: 233.08,
        brass: { register: 'trumpet', breath: 0.6, growl: false, vibrato: false, fault: 'square' },
        seconds: 3,
        prompt: { fr: 'Ce son sonne plutôt…', en: 'This sound is more…' },
        options: [
          { fr: 'Cuivré : une scie, toute la série', en: 'Brassy: a saw, the whole series' },
          { fr: 'Creux : un carré, sans harmoniques paires', en: 'Hollow: a square, no even harmonics' },
        ],
        answer: 1,
        explain: {
          fr: 'Un carré n’a que les harmoniques impaires, comme une clarinette. Le cuivre produit toute la série : il lui faut une scie.',
          en: 'A square only has odd harmonics, like a clarinet. Brass produces the whole series: it needs a saw.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 233.08,
        brass: { register: 'trumpet', breath: 0.6, growl: false, vibrato: false, fault: 'instant', notes: [233.08, 311.13] },
        seconds: 2.4,
        prompt: { fr: 'Au début de chaque note, les aigus…', en: 'At the start of each note, the highs…' },
        options: [
          { fr: 'Arrivent un peu après le grave', en: 'Arrive a little after the low end' },
          { fr: 'Sont là dès le départ', en: 'Are there from the very start' },
        ],
        answer: 1,
        explain: {
          fr: 'Attaque et filtre instantanés : tout le spectre arrive d’un coup. Sur un vrai cuivre, les aigus parlent après le grave.',
          en: 'Instant attack and filter: the whole spectrum arrives at once. On real brass, the highs speak after the low end.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 116.54,
        brass: { register: 'trombone', breath: 0.85, growl: true, vibrato: false, fault: 'none', notes: [116.54, 155.56] },
        seconds: 2.4,
        prompt: { fr: 'Au tout début de chaque note, on entend…', en: 'At the very start of each note, you hear…' },
        options: [
          { fr: 'Un grognement bref dans le timbre', en: 'A brief growl in the tone' },
          { fr: 'Un vibrato régulier', en: 'A steady vibrato' },
        ],
        answer: 0,
        explain: {
          fr: 'Un triangle vers 80 Hz secoue le filtre pendant l’attaque, puis s’efface : le growl, qui imite le début instable de la note.',
          en: 'A triangle around 80 Hz shakes the filter during the attack, then fades: the growl, imitating the note’s unstable start.',
        },
      },
    ],
  },
  {
    slug: 'guitar',
    title: { fr: 'Cordes pincées et guitare', en: 'Plucked strings and guitar' },
    subtitle: { fr: 'Où l’on pince, ce que la caisse ajoute', en: 'Where you pluck, what the body adds' },
    minutes: 10,
    available: true,
    requires: ['brass'],
    test: [
      {
        wave: 'triangle',
        freq: 196,
        pluck: [
          { model: 'acoustic', position: 0.5, hardness: 0.6 },
          { model: 'acoustic', position: 0.1, hardness: 0.6 },
        ],
        seconds: 2.6,
        prompt: { fr: 'Quelle note a été pincée au milieu de la corde ?', en: 'Which note was plucked in the middle of the string?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'Au milieu, toutes les harmoniques paires manquent : le son est rond et creux. Près du chevalet, presque toute la série est là : plus brillant, plus nasal.',
          en: 'In the middle, all even harmonics are missing: the sound is round and hollow. Near the bridge, almost the whole series is there: brighter, more nasal.',
        },
      },
      {
        wave: 'triangle',
        freq: 196,
        pluck: [
          { model: 'acoustic', position: 0.2, hardness: 1 },
          { model: 'acoustic', position: 0.2, hardness: 0.1 },
        ],
        seconds: 2.6,
        prompt: { fr: 'Quelle note a été pincée avec le doigt plutôt qu’un médiator dur ?', en: 'Which note was plucked with a finger rather than a hard pick?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Un doigt large et mou arrondit la corde au point pincé : c’est un passe-bas, les aigus disparaissent.',
          en: 'A wide, soft finger rounds the string at the plucking point: it acts as a low-pass, the highs vanish.',
        },
      },
      {
        wave: 'triangle',
        freq: 196,
        pluck: [
          { model: 'synth', position: 0.25, hardness: 0.6 },
          { model: 'acoustic', position: 0.25, hardness: 0.6 },
        ],
        seconds: 2.6,
        prompt: { fr: 'Laquelle est le patch de synthé ?', en: 'Which one is the synth patch?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'Une impulsion à 25 % a les mêmes trous qu’une corde pincée au quart, mais un filtre éteint toutes ses harmoniques d’un bloc. Sur la corde, chacune meurt à son rythme.',
          en: 'A 25 % pulse has the same gaps as a string plucked at a quarter, but a filter dims all its harmonics as one block. On the string, each one dies at its own pace.',
        },
      },
    ],
  },
  soon('drums', 'Timbales, grosse caisse, caisse claire', 'Timpani, kick and snare', { requires: ['modes-noise'] }),
  soon('metals', 'Cymbales, cloches, cowbell', 'Cymbals, bells, cowbell', { requires: ['drums', 'am-ring'] }),
  {
    slug: 'piano',
    title: { fr: 'Le piano', en: 'The piano' },
    subtitle: { fr: 'Marteaux, toucher et couches', en: 'Hammers, touch and layers' },
    minutes: 10,
    available: true,
    requires: ['guitar'],
    test: [
      {
        wave: 'sawtooth',
        freq: 261.63,
        synthPiano: [
          { register: 'middle', velocity: 0.8, sweep: false, layer: false },
          { register: 'middle', velocity: 0.8, sweep: true, layer: false },
        ],
        seconds: 4,
        prompt: { fr: 'Laquelle a le « clunk » du marteau à l’attaque ?', en: 'Which one has the hammer’s “clunk” at the attack?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Un balayage très rapide de l’oscillateur synchronisé fait un éclair de timbre au début : c’est le coup du marteau du Piano 1B.',
          en: 'A very fast sweep of the synced oscillator makes a flash of tone at the start: the hammer strike of Piano 1B.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 261.63,
        synthPiano: [
          { register: 'middle', velocity: 1, sweep: true, layer: true },
          { register: 'middle', velocity: 0.15, sweep: true, layer: true },
        ],
        seconds: 4,
        prompt: { fr: 'Laquelle a été jouée avec le toucher le plus fort ?', en: 'Which one was played with the hardest touch?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'Le toucher règle le volume et l’ouverture du filtre : une note frappée fort est plus forte et plus brillante.',
          en: 'Touch sets loudness and filter opening: a note struck hard is louder and brighter.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 261.63,
        synthPiano: [
          { register: 'middle', velocity: 0.8, sweep: true, layer: false },
          { register: 'middle', velocity: 0.8, sweep: true, layer: true },
        ],
        seconds: 4,
        prompt: { fr: 'Laquelle superpose deux patchs désaccordés ?', en: 'Which one layers two detuned patches?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Deux patchs proches mais différents, un peu désaccordés : leurs harmoniques battent entre elles, le son est plus riche et plus vivant.',
          en: 'Two close but different patches, slightly detuned: their harmonics beat against each other, the sound is richer and livelier.',
        },
      },
    ],
  },
  {
    slug: 'string-ensembles',
    title: { fr: 'Ensembles de cordes et PWM', en: 'String ensembles and PWM' },
    subtitle: { fr: 'Désaccord, hasard, et la PWM sans PWM', en: 'Detune, randomness, and PWM without PWM' },
    minutes: 10,
    available: true,
    requires: ['oscillator', 'modulation'],
    test: [
      {
        wave: 'sawtooth',
        freq: 130.81,
        ensemble: [
          { mode: 'one', detune: 0, depth: 0 },
          { mode: 'two', detune: 8, depth: 0 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel fait jouer deux scies un peu désaccordées ?', en: 'Which one plays two slightly detuned saws?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Deux scies à quelques cents d’écart battent entre elles : le son s’épaissit et bouge. Une scie seule reste un bourdonnement figé.',
          en: 'Two saws a few cents apart beat against each other: the sound thickens and moves. A single saw stays a static buzz.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 130.81,
        ensemble: [
          { mode: 'random', detune: 6, depth: 0.7 },
          { mode: 'vibrato', detune: 6, depth: 0.7 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel a une modulation régulière, qui revient en boucle ?', en: 'Which one has a regular, repeating modulation?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Un triangle revient toujours pareil : l’oreille entend le motif. Le hasard (sample and hold sur du bruit) n’en laisse aucun.',
          en: 'A triangle always comes back the same: the ear hears the pattern. Randomness (sample and hold on noise) leaves none.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 130.81,
        ensemble: [
          { mode: 'two', detune: 7, depth: 0 },
          { mode: 'two', detune: 38, depth: 0 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel est trop désaccordé ?', en: 'Which one is detuned too much?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Au-delà de quelques cents, le désaccord ne fait plus épaissir : le son devient faux, façon piano de bastringue.',
          en: 'Beyond a few cents, detune no longer thickens: the sound turns out of tune, honky-tonk style.',
        },
      },
    ],
  },
  {
    slug: 'bowed-strings',
    title: { fr: 'Cordes frottées et articulation', en: 'Bowed strings and articulation' },
    subtitle: { fr: 'Archet, caisse, vibrato retardé, et jouer sans clavier', en: 'Bow, body, delayed vibrato, and playing without a keyboard' },
    minutes: 10,
    available: true,
    requires: ['string-ensembles'],
    test: [
      {
        wave: 'sawtooth',
        freq: 440,
        bow: [
          { bow: false, vibrato: false, body: true },
          { bow: true, vibrato: true, body: true },
        ],
        seconds: 8,
        prompt: { fr: 'Lequel a une attaque d’archet ?', en: 'Which one has a bowed attack?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'L’archet pose la note en douceur et la tient : attaque lente, sustain plein. Sans lui, la note part d’un coup, comme un orgue.',
          en: 'The bow sets the note down gently and holds it: slow attack, full sustain. Without it, the note starts at once, like an organ.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 440,
        bow: [
          { bow: true, vibrato: true, body: true },
          { bow: true, vibrato: false, body: true },
        ],
        seconds: 8,
        prompt: { fr: 'Lequel fait vibrer ses notes après l’attaque ?', en: 'Which one makes its notes waver after the attack?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'Le vibrato retardé arrive après le coup d’archet, à chaque note : c’est le geste du violoniste. Sans lui, la note reste figée.',
          en: 'The delayed vibrato arrives after the bow stroke, on every note: that is the violinist’s gesture. Without it, the note stays frozen.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 440,
        bow: [
          { bow: true, vibrato: true, body: false },
          { bow: true, vibrato: true, body: true },
        ],
        seconds: 8,
        prompt: { fr: 'Lequel passe par les résonances de la caisse ?', en: 'Which one goes through the body resonances?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Les trois résonances (vers 300 Hz, 700 Hz et 3 kHz) colorent la scie comme le bois du violon. Sans elles, elle sonne plus nasillarde, presque cuivrée.',
          en: 'The three resonances (around 300 Hz, 700 Hz and 3 kHz) colour the saw like the violin’s wood. Without them, it sounds more nasal, almost brassy.',
        },
      },
    ],
  },
  {
    slug: 'choirs',
    title: { fr: 'Chœurs et voix', en: 'Choirs and voices' },
    subtitle: { fr: 'Formants, voyelles, ensemble et vocodeur', en: 'Formants, vowels, ensemble and vocoder' },
    minutes: 10,
    available: true,
    requires: ['string-ensembles', 'filter'],
    test: [
      {
        wave: 'square',
        freq: 220,
        choir: [
          { vowel: 'a', formants: false, choir: true },
          { vowel: 'a', formants: true, choir: true },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel passe par des formants ?', en: 'Which one goes through formants?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Les trois bosses fixes du banc de formants font une voyelle. Sans elles, la source reste un bourdonnement d’anche.',
          en: 'The three fixed peaks of the formant bank make a vowel. Without them, the source stays a reedy buzz.',
        },
      },
      {
        wave: 'square',
        freq: 220,
        choir: [
          { vowel: 'u', formants: true, choir: true },
          { vowel: 'a', formants: true, choir: true },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel chante « ou » ?', en: 'Which one sings “oo”?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'En « ou », les deux premiers formants sont bas et serrés (300 et 870 Hz) : le son est sombre. Le « a » les ouvre (660 et 1 700 Hz).',
          en: 'In “oo”, the first two formants are low and close (300 and 870 Hz): the sound is dark. The “a” opens them up (660 and 1,700 Hz).',
        },
      },
      {
        wave: 'square',
        freq: 220,
        choir: [
          { vowel: 'a', formants: true, choir: false },
          { vowel: 'a', formants: true, choir: true },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel sonne comme un chœur ?', en: 'Which one sounds like a choir?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Deux voix un peu désaccordées par note et l’ensemble : l’oreille entend une foule. Une voix par note reste un quatuor trop parfait.',
          en: 'Two slightly detuned voices per note plus the ensemble: the ear hears a crowd. One voice per note stays a too-perfect quartet.',
        },
      },
    ],
  },
  soon('flutes', 'Flûtes', 'Flutes', { requires: ['brass'] }),
  soon('hammond', 'Orgue Hammond et Leslie', 'Hammond organ and Leslie', { requires: ['additive', 'effects'] }),
];
