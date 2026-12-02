// Module « synth » du parcours, parties 3 à 6 (au-delà du soustractif, jouer et contrôler, imiter des
// instruments, conclure) : leçons et tests d'oreille. Assemblé avec synth.ts dans course.ts.

import type { Lesson } from './types';
import { soon, part } from './helpers';

export const synthBeyond: Lesson[] = [
  {
    slug: 'am-ring',
    title: { fr: 'AM et modulateur en anneau', en: 'AM and ring modulation' },
    subtitle: { fr: 'Somme, différence et sons métalliques', en: 'Sum, difference and metallic sounds' },
    minutes: 9,
    available: true,
    part: part('Au-delà du soustractif', 'Beyond subtractive'),
    requires: ['modulation'],
    test: [
      {
        wave: 'sine',
        freq: 200,
        am: { carrier: 200, modulator: 100, depth: 1, ring: false },
        seconds: 2,
        prompt: { fr: 'Ce son modulé est plutôt…', en: 'This modulated sound is rather…' },
        options: [
          { fr: 'Harmonieux', en: 'Harmonious' },
          { fr: 'Métallique, discordant', en: 'Metallic, clangorous' },
        ],
        answer: 0,
        explain: {
          fr: 'Porteuse 200 Hz, modulante 100 Hz : 100, 200 et 300 Hz, tous multiples de 100 Hz. Le son garde une hauteur nette.',
          en: 'Carrier 200 Hz, modulator 100 Hz: 100, 200 and 300 Hz, all multiples of 100 Hz. The sound keeps a clear pitch.',
        },
      },
      {
        wave: 'sine',
        freq: 371,
        am: { carrier: 371, modulator: 100, depth: 1, ring: false },
        seconds: 2,
        prompt: { fr: 'Ce son modulé est plutôt…', en: 'This modulated sound is rather…' },
        options: [
          { fr: 'Harmonieux', en: 'Harmonious' },
          { fr: 'Métallique, discordant', en: 'Metallic, clangorous' },
        ],
        answer: 1,
        explain: {
          fr: 'Porteuse 371 Hz, modulante 100 Hz : 271, 371 et 471 Hz, sans fondamentale commune. Le son devient métallique.',
          en: 'Carrier 371 Hz, modulator 100 Hz: 271, 371 and 471 Hz, with no common fundamental. The sound turns metallic.',
        },
      },
      {
        wave: 'sine',
        freq: 200,
        am: { carrier: 200, modulator: 100, depth: 1, ring: false, notes: [200, 267, 356], tracking: false },
        seconds: 3,
        prompt: { fr: 'D’une note à l’autre, le timbre…', en: 'From one note to the next, the timbre…' },
        options: [
          { fr: 'Reste le même', en: 'Stays the same' },
          { fr: 'Change', en: 'Changes' },
        ],
        answer: 1,
        explain: {
          fr: 'La modulante reste à 100 Hz : la somme et la différence ne gardent pas le même rapport avec la porteuse. Chaque note sonne autrement, plus ou moins harmonieuse.',
          en: 'The modulator stays at 100 Hz: sum and difference do not keep the same ratio to the carrier. Each note sounds different, more or less harmonious.',
        },
      },
    ],
  },
  {
    slug: 'fm',
    title: { fr: 'La FM', en: 'FM synthesis' },
    subtitle: { fr: 'Indice, rapport C:M, opérateurs', en: 'Index, C:M ratio, operators' },
    minutes: 10,
    available: true,
    requires: ['am-ring'],
    test: [
      {
        wave: 'sine',
        freq: 220,
        fm: { carrier: 220, ratio: 1.41, index: 3 },
        seconds: 2,
        prompt: { fr: 'Ce son FM est plutôt…', en: 'This FM sound is rather…' },
        options: [
          { fr: 'Harmonique, comme une scie filtrée', en: 'Harmonic, like a filtered saw' },
          { fr: 'Métallique, comme une cloche', en: 'Metallic, like a bell' },
        ],
        answer: 1,
        explain: {
          fr: 'Rapport 1:1,41, non entier : les bandes latérales n’ont pas de fondamentale commune, le son sonne comme une cloche.',
          en: 'A 1:1.41 ratio, not a whole number: the sidebands share no fundamental, so the sound rings like a bell.',
        },
      },
      {
        wave: 'sine',
        freq: 220,
        fm: { carrier: 220, ratio: 2, index: 1.5 },
        seconds: 2,
        prompt: { fr: 'Ce son FM ressemble plutôt à…', en: 'This FM sound is closer to…' },
        options: [
          { fr: 'Une scie : toutes les harmoniques', en: 'A saw: every harmonic' },
          { fr: 'Un carré : son creux', en: 'A square: hollow sound' },
        ],
        answer: 1,
        explain: {
          fr: 'Rapport 1:2 : seules les harmoniques impaires sortent, comme dans un carré filtré. D’où ce timbre creux.',
          en: 'A 1:2 ratio: only odd harmonics come out, as in a filtered square. Hence the hollow tone.',
        },
      },
      {
        wave: 'sine',
        freq: 220,
        fm: { carrier: 220, ratio: 1, index: 0.1 },
        seconds: 2,
        prompt: { fr: 'L’indice de modulation est…', en: 'The modulation index is…' },
        options: [
          { fr: 'Faible : presque un sinus', en: 'Low: almost a sine' },
          { fr: 'Fort : un son riche', en: 'High: a rich sound' },
        ],
        answer: 0,
        explain: {
          fr: 'Avec un indice de 0,1, seules les bandes voisines de la porteuse comptent, à peine audibles : on entend presque un sinus pur.',
          en: 'With an index of 0.1 only the sidebands next to the carrier count, barely audible: you hear almost a pure sine.',
        },
      },
    ],
  },
  {
    slug: 'additive',
    title: { fr: 'La synthèse additive', en: 'Additive synthesis' },
    subtitle: { fr: 'Des sinus, chacun son contour, plus du bruit', en: 'Sines, each with its own contour, plus noise' },
    minutes: 8,
    available: true,
    requires: ['sound'],
    test: [
      {
        wave: 'sine',
        freq: 196,
        additive: { contour: 'organ', length: 1.8, noise: 0 },
        seconds: 2,
        prompt: { fr: 'Pendant la note, le timbre…', en: 'During the note, the timbre…' },
        options: [
          { fr: 'Il reste figé, comme un orgue', en: 'It stays frozen, like an organ' },
          { fr: 'Il s’assombrit en s’éteignant', en: 'It darkens as it dies away' },
        ],
        answer: 0,
        explain: {
          fr: 'Chaque harmonique garde son niveau du début à la fin : riche, mais figé. Reid y voit la raison pour laquelle un orgue sonne comme un orgue.',
          en: 'Each harmonic keeps its level from start to finish: rich, but frozen. Reid sees this as the reason an organ sounds like an organ.',
        },
      },
      {
        wave: 'sine',
        freq: 196,
        additive: { contour: 'pluck', length: 1.8, noise: 0 },
        seconds: 2,
        prompt: { fr: 'Pendant la note, le timbre…', en: 'During the note, the timbre…' },
        options: [
          { fr: 'Il reste figé, comme un orgue', en: 'It stays frozen, like an organ' },
          { fr: 'Il s’assombrit en s’éteignant', en: 'It darkens as it dies away' },
        ],
        answer: 1,
        explain: {
          fr: 'L’harmonique n s’éteint en T / n : les aigus partent les premiers, comme sur une corde pincée.',
          en: 'Harmonic n dies away in T / n: the highs go first, as on a plucked string.',
        },
      },
      {
        wave: 'sine',
        freq: 196,
        additive: { contour: 'swell', length: 2.2, noise: 0 },
        seconds: 2.4,
        prompt: { fr: 'Au fil de la note, les aigus…', en: 'As the note goes on, the highs…' },
        options: [
          { fr: 'S’éteignent les premiers', en: 'Die away first' },
          { fr: 'Enflent, puis tombent à la fin', en: 'Swell, then drop at the end' },
        ],
        answer: 1,
        explain: {
          fr: 'Les harmoniques 3 à 6 montent pendant que le fondamental s’éteint : un contour qu’un seul filtre ne sait pas faire.',
          en: 'Harmonics 3 to 6 rise while the fundamental dies away: a contour no single filter can make.',
        },
      },
    ],
  },
  soon('formants', 'Formants et voix', 'Formants and the voice', { requires: ['additive', 'filter'] }),
  soon('vocoder', 'Le vocodeur', 'The vocoder', { requires: ['formants'] }),
  soon('sample-hold', 'Sample and hold et séquenceurs', 'Sample and hold and sequencers', {
    part: part('Jouer et contrôler', 'Playing and control'),
    requires: ['modulation'],
  }),
  soon('mono-keyboards', 'Clavier mono : priorités et glide', 'Mono keyboards: priority and glide', { requires: ['envelope'] }),
  soon('polyphony', 'Duophonie et polyphonie', 'Duophony and polyphony', { requires: ['mono-keyboards'] }),
  soon('effects', 'Délais, chorus et réverbération', 'Delay, chorus and reverb', { requires: ['modulation'] }),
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
    part: part('Imiter des instruments', 'Imitating instruments'),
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
  soon('piano', 'Le piano', 'The piano', { requires: ['brass'] }),
  soon('string-ensembles', 'Ensembles de cordes et PWM', 'String ensembles and PWM', { requires: ['polyphony', 'effects'] }),
  soon('bowed-strings', 'Cordes frottées et articulation', 'Bowed strings and articulation', { requires: ['string-ensembles'] }),
  soon('flutes', 'Flûtes', 'Flutes', { requires: ['brass'] }),
  soon('hammond', 'Orgue Hammond et Leslie', 'Hammond organ and Leslie', { requires: ['additive', 'effects'] }),
  // Les grands sons du synthé : des sons qui n'imitent rien, d'après knowledge/synthesis/08 à 12.
  soon('bass-sounds', 'Basses de synthé : ronde, pincée, sub', 'Synth basses: round, plucked, sub', {
    part: part('Les grands sons du synthé', 'Classic synth sounds'),
    requires: ['filter', 'envelope'],
  }),
  soon('acid', 'La basse acid', 'Acid bass', { requires: ['bass-sounds', 'mono-keyboards'] }),
  soon('leads', 'Leads qui chantent : glide, vibrato, saturation', 'Singing leads: glide, vibrato, drive', { requires: ['mono-keyboards'] }),
  soon('sync', 'Synchro d’oscillateurs et lead sync', 'Oscillator sync and sync leads', { requires: ['leads'] }),
  soon('sequences', 'Séquences et arpèges', 'Sequences and arpeggios', { requires: ['sample-hold'] }),
  soon('sweeps', 'Balayages de filtre', 'Filter sweeps', { requires: ['filter', 'modulation'] }),
  soon('risers', 'Risers, chutes et transitions', 'Risers, drops and transitions', { requires: ['sweeps'] }),
  soon('wobble', 'Wobble, sirènes et lasers', 'Wobble, sirens and lasers', { requires: ['sweeps'] }),
  soon('pads', 'Nappes', 'Pads', { requires: ['polyphony', 'effects'] }),
  soon('synth-brass', 'Cuivres de synthé', 'Synth brass', { requires: ['brass', 'polyphony'] }),
  soon('plucks-stabs', 'Plucks et stabs', 'Plucks and stabs', { requires: ['polyphony'] }),
  soon('supersaw', 'Supersaw et unisson', 'Supersaw and unison', { requires: ['pads'] }),
  soon('patch', 'Penser un patch', 'Thinking a patch', { part: part('Conclure', 'Wrapping up'), requires: ['sources-modifiers'] }),
];
