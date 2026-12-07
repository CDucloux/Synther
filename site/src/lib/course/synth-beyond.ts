// Module « synth » du parcours, parties 3 à 7 (au-delà du soustractif, jouer et contrôler, imiter des
// instruments, grands sons, conclure) : leçons et tests d'oreille. La partie 5 est dans synth-instruments.ts,
// les parties 6 et 7 dans synth-sounds.ts. Assemblé avec synth.ts dans course.ts.

import type { Lesson } from './types';
import { soon, part } from './helpers';

export const synthBeyond: Lesson[] = [
  {
    slug: 'am-ring',
    title: { fr: 'AM et ring mod', en: 'AM and ring modulation' },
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
  {
    slug: 'sample-hold',
    title: { fr: 'Sample and hold et séquenceurs', en: 'Sample and hold and sequencers' },
    subtitle: { fr: 'Hasard, quantificateur, séquenceur, échantillonnage', en: 'Randomness, quantiser, sequencer, sampling' },
    minutes: 10,
    available: true,
    part: part('Jouer et contrôler', 'Playing and control'),
    requires: ['modulation'],
    test: [
      {
        wave: 'sawtooth',
        freq: 220,
        sampleHold: [
          { source: 'noise', target: 'pitch', quantize: 'off', rate: 6, slew: 0, depth: 1 },
          { source: 'noise', target: 'pitch', quantize: 'semitones', rate: 6, slew: 0, depth: 1 },
        ],
        seconds: 5,
        prompt: { fr: 'Deux passages de notes au hasard. Lequel passe par un quantificateur ?', en: 'Two runs of random notes. Which one goes through a quantiser?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Sans quantificateur, les hauteurs tombent entre les notes et sonnent faux ; arrondies au demi-ton, ce sont de vraies notes, tirées au hasard.',
          en: 'Without a quantiser the pitches land between the notes and sound out of tune; rounded to the semitone, they are real notes, drawn at random.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        sampleHold: [{ source: 'noise', target: 'cutoff', quantize: 'off', rate: 4, slew: 0.09, depth: 0.9 }],
        seconds: 3,
        prompt: { fr: 'D’un coup d’horloge à l’autre, le timbre…', en: 'From one clock tick to the next, the tone…' },
        options: [
          { fr: 'Saute d’un coup', en: 'Jumps at once' },
          { fr: 'Glisse d’une valeur à l’autre', en: 'Glides from one value to the next' },
        ],
        answer: 1,
        explain: {
          fr: 'Un lissage (slew) arrondit chaque palier : le cutoff glisse vers sa nouvelle valeur, la « dent de requin » de Reid.',
          en: 'A slew rounds off each step: the cutoff glides to its new value, Reid’s “shark’s tooth”.',
        },
      },
      {
        wave: 'sine',
        freq: 1000,
        alias: [
          { listen: 'original', rate: 1111 },
          { listen: 'rebuilt', rate: 1111 },
        ],
        seconds: 3,
        prompt: { fr: 'Un sinus de 1 kHz, puis le même lu 1 111 fois par seconde et reconstruit. Le second son est…', en: 'A 1 kHz sine, then the same one read 1,111 times a second and rebuilt. The second sound is…' },
        options: [
          { fr: 'Le même sinus', en: 'The same sine' },
          { fr: 'Bien plus grave', en: 'Much lower' },
        ],
        answer: 1,
        explain: {
          fr: 'Moins de deux échantillons par cycle : le 1 kHz se replie sous 555 Hz et ressort à 111 Hz. C’est un alias, et on ne peut plus l’enlever.',
          en: 'Fewer than two samples per cycle: the 1 kHz folds back below 555 Hz and comes out at 111 Hz. It is an alias, and it can no longer be removed.',
        },
      },
    ],
  },
  {
    slug: 'mono-keyboards',
    title: { fr: 'Clavier mono : priorités et glide', en: 'Mono keyboards: priority and glide' },
    subtitle: { fr: 'Note basse, haute ou dernière, déclenchements, glide', en: 'Lowest, highest or last note, triggering, glide' },
    minutes: 9,
    available: true,
    requires: ['envelope'],
    test: [
      {
        wave: 'sawtooth',
        freq: 294,
        priority: [
          { phrase: 'up', priority: 'low', triggering: 'single', overlap: 3, glide: 0 },
          { phrase: 'up', priority: 'high', triggering: 'single', overlap: 3, glide: 0 },
        ],
        seconds: 6.2,
        prompt: { fr: 'La même montée, touches tenues trop longtemps, sur deux claviers. Sur lequel les notes partent-elles à l’heure ?', en: 'The same rising line, keys held too long, on two keyboards. On which one do the notes start on time?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Le premier donne la priorité à la note la plus basse : chaque note plus haute attend qu’on lâche la précédente. Le second joue la plus haute, donc chaque nouvelle note tout de suite.',
          en: 'The first gives priority to the lowest note: each higher note waits until the previous one is released. The second plays the highest, so each new note at once.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 131,
        priority: [{ phrase: 'pedal', priority: 'high', triggering: 'multi', overlap: 0, glide: 0.05 }],
        seconds: 3.6,
        prompt: { fr: 'Entre deux notes de la main droite, on entend…', en: 'Between two right-hand notes, you hear…' },
        options: [
          { fr: 'Un silence', en: 'Silence' },
          { fr: 'Une note grave tenue', en: 'A held low note' },
        ],
        answer: 1,
        explain: {
          fr: 'Un Do grave reste enfoncé. Priorité à la note haute : dès que la main droite lâche, la hauteur retombe sur lui, en glissant, sans nouvelle attaque.',
          en: 'A low C stays held down. Highest-note priority: as soon as the right hand lets go, the pitch drops back to it, gliding, with no new attack.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 294,
        priority: [
          { phrase: 'up', priority: 'last', triggering: 'single', overlap: 0.5, glide: 0 },
          { phrase: 'up', priority: 'last', triggering: 'multi', overlap: 0.5, glide: 0 },
        ],
        seconds: 5,
        prompt: { fr: 'Deux montées liées. Dans laquelle chaque note a-t-elle sa propre attaque ?', en: 'Two legato rising lines. In which one does each note get its own attack?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'En déclenchement simple, comme le Minimoog, les enveloppes ne repartent que si toutes les touches ont été lâchées. Le déclenchement multiple les relance à chaque appui.',
          en: 'With single triggering, as on the Minimoog, the envelopes only restart once every key has been released. Multiple triggering restarts them on every key press.',
        },
      },
    ],
  },
  {
    slug: 'polyphony',
    title: { fr: 'Duophonie et polyphonie', en: 'Duophony and polyphony' },
    subtitle: { fr: 'Deux notes, paraphonie, voix attribuées, vol de note', en: 'Two notes, paraphony, assigned voices, note stealing' },
    minutes: 10,
    available: true,
    requires: ['mono-keyboards'],
    test: [
      {
        wave: 'sawtooth',
        freq: 131,
        polyphony: [
          { phrase: 'chord', mode: 'para' },
          { phrase: 'chord', mode: 'poly' },
        ],
        seconds: 7.6,
        prompt: { fr: 'Le même accord égrené, sur deux synthés. Sur lequel chaque note a-t-elle sa propre attaque ?', en: 'The same broken chord, on two synths. On which one does each note get its own attack?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Le premier est paraphonique : un seul filtre et un seul VCA, lancés par la première note. Les suivantes entrent au niveau de maintien, sans attaque.',
          en: 'The first is paraphonic: a single filter and VCA, started by the first note. The next ones come in at the sustain level, with no attack.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 131,
        polyphony: [
          { phrase: 'chord', mode: 'voices' },
          { phrase: 'chord', mode: 'poly' },
        ],
        seconds: 7.6,
        prompt: { fr: 'Cinq notes égrenées puis tenues. Sur quel synthé la note grave disparaît-elle avant la fin ?', en: 'Five notes played one by one, then held. On which synth does the low note vanish before the end?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'Le premier n’a que quatre voix : la cinquième note vole la voix de la première, le Do grave, qui se tait.',
          en: 'The first only has four voices: the fifth note steals the voice of the first one, the low C, which goes silent.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 147,
        polyphony: [{ phrase: 'drone', mode: 'duo' }],
        seconds: 4.4,
        prompt: { fr: 'Un bourdon grave tenu, une note aiguë détachée, sur un duophonique. Quand la note aiguë se tait, le bourdon…', en: 'A held low drone and a detached high note, on a duophonic synth. When the high note stops, the drone…' },
        options: [
          { fr: 'reste identique', en: 'stays the same' },
          { fr: 'change de volume et de timbre', en: 'changes in level and tone' },
        ],
        answer: 1,
        explain: {
          fr: 'Une seule touche tenue est à la fois la plus haute et la plus basse : les deux oscillateurs la jouent, le son grossit d’un coup. Et chaque appui relance l’enveloppe du bourdon.',
          en: 'A single held key is both the highest and the lowest: both oscillators play it, and the sound suddenly thickens. And every press restarts the drone’s envelope.',
        },
      },
    ],
  },
  {
    slug: 'effects',
    title: { fr: 'Délais, chorus et réverbération', en: 'Delay, chorus and reverb' },
    subtitle: { fr: 'Une ligne à retard : écho, réverbération, chorus, flanger', en: 'One delay line: echo, reverb, chorus, flanger' },
    minutes: 11,
    available: true,
    requires: ['modulation'],
    test: [
      {
        wave: 'sawtooth',
        freq: 262,
        effects: [
          { kind: 'single', source: 'pluck', time: 0.015, feedback: 0.3, depth: 0, rate: 0.5 },
          { kind: 'single', source: 'pluck', time: 0.35, feedback: 0.3, depth: 0, rate: 0.5 },
        ],
        seconds: 7,
        prompt: { fr: 'Les mêmes notes, retardées de 15 ms puis de 350 ms. Dans lequel entends-tu des répétitions distinctes ?', en: 'The same notes, delayed by 15 ms then by 350 ms. In which one do you hear distinct repeats?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Sous 30 ms environ, l’oreille ne sépare plus les échos : ils se fondent dans le son et changent son timbre. À 350 ms, chaque répétition s’entend.',
          en: 'Below about 30 ms, the ear no longer separates the echoes: they merge into the sound and change its tone. At 350 ms, each repeat can be heard.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 131,
        effects: [
          { kind: 'single', source: 'pad', time: 0.02, feedback: 0, depth: 0, rate: 0.8 },
          { kind: 'ensemble', source: 'pad', time: 0.015, feedback: 0, depth: 0.7, rate: 6 },
        ],
        seconds: 8,
        prompt: { fr: 'Le même accord, avec un retard d’une vingtaine de millisecondes. Dans lequel le son bouge-t-il ?', en: 'The same chord, with a delay of about twenty milliseconds. In which one does the sound move?' },
        options: [
          { fr: 'Le premier', en: 'The first' },
          { fr: 'Le second', en: 'The second' },
        ],
        answer: 1,
        explain: {
          fr: 'Un retard fixe mélangé au son direct ne fait que le colorer. Modulé, ici trois voies à 120° l’une de l’autre, il désaccorde sans cesse la copie : c’est l’ensemble.',
          en: 'A fixed delay mixed with the direct sound only colours it. Modulated, here three paths 120° apart, it keeps detuning the copy: that is the ensemble.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 262,
        effects: [
          { kind: 'single', source: 'pluck', time: 0.025, feedback: 0.8, depth: 0.1, rate: 0.7 },
          { kind: 'reverb', source: 'pluck', time: 0.09, feedback: 0.6, depth: 0, rate: 0.5 },
        ],
        seconds: 7,
        prompt: { fr: 'Deux traînes après les mêmes notes. Laquelle a la sonorité métallique d’un ressort ?', en: 'Two tails after the same notes. Which one has the metallic sound of a spring?' },
        options: [
          { fr: 'La première', en: 'The first' },
          { fr: 'La seconde', en: 'The second' },
        ],
        answer: 0,
        explain: {
          fr: 'Un seul retard court qui se répète renforce une seule série de fréquences : le « boing » du ressort. Trois retards en série mélangent leurs échos en un nuage plus proche d’une réverbération.',
          en: 'A single short delay repeating reinforces a single series of frequencies: the spring’s “boing”. Three delays in series blend their echoes into a cloud closer to reverb.',
        },
      },
    ],
  },
];

