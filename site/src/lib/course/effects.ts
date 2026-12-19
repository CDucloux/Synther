// Module « effects » du parcours : effets communs à tous les instruments (synthé, basse, autres).
// Leçons générales, illustrées au synthé et à la basse ; les modules synthèse et basse y renvoient.

import type { CourseModule } from './types';
import { soon, part } from './helpers';

const FIRST = { fr: 'Le premier', en: 'The first' };
const SECOND = { fr: 'Le second', en: 'The second' };

export const effects: CourseModule = {
  id: 'effects',
  title: { fr: 'Effets', en: 'Effects' },
  short: { fr: 'Effets', en: 'Effects' },
  icon: 'stack',
  lessons: [
    soon('pedals', 'La chaîne de signal et la pédale', 'The signal chain and the pedal', { part: part('Dynamique et timbre', 'Dynamics and tone') }),
    soon('compression', 'Compression et dynamique', 'Compression and dynamics', { requires: ['pedals', 'envelope'] }),
    soon('distortion', 'Saturation, distorsion, fuzz', 'Overdrive, distortion, fuzz', { requires: ['pedals', 'drive'] }),
    soon('filter-effects', 'Filtres d’effet : wah, filtre d’enveloppe', 'Effect filters: wah, envelope filter', {
      requires: ['pedals', 'filter', 'envelope'],
    }),
    soon('octaver', 'Effets de hauteur : octaver, pitch shift', 'Pitch effects: octaver, pitch shift', { requires: ['pedals'] }),
    {
      slug: 'modulation-effects',
      part: part('Temps et espace', 'Time and space'),
      title: { fr: 'Chorus, flanger, phaser, trémolo', en: 'Chorus, flanger, phaser, tremolo' },
      subtitle: { fr: 'Un retard qui bouge, des passe-tout qui bougent, un gain qui bouge', en: 'A moving delay, moving allpasses, a moving gain' },
      minutes: 12,
      available: true,
      requires: ['effects', 'modulation'],
      test: [
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 8,
          modfx: [
            { mode: 'chorus', source: 'pad', rate: 0.8, depth: 0.6, feedback: 0 },
            { mode: 'flanger', source: 'pad', rate: 0.25, depth: 0.9, feedback: 0.6 },
          ],
          prompt: { fr: 'Lequel est le flanger ?', en: 'Which one is the flanger?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Retard de quelques millisecondes et feedback : des creux régulièrement espacés balaient le spectre, le « jet » qui passe. Le chorus, vers 15 ms, épaissit sans siffler.',
            en: 'A few milliseconds of delay plus feedback: evenly spaced notches sweep the spectrum, the passing jet. The chorus, around 15 ms, thickens without whistling.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 8,
          modfx: [
            { mode: 'tremolo', source: 'pad', rate: 5, depth: 0.7, feedback: 0 },
            { mode: 'vibrato', source: 'pad', rate: 5.5, depth: 0.6, feedback: 0 },
          ],
          prompt: { fr: 'Lequel fait bouger la hauteur ?', en: 'Which one moves the pitch?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Le vibrato est un retard modulé sans son direct : la hauteur ondule. Le trémolo ne touche qu’au volume.',
            en: 'Vibrato is a modulated delay with no dry signal: the pitch wavers. Tremolo only touches the volume.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 8,
          modfx: [
            { mode: 'phaser', source: 'pad', rate: 0.4, depth: 0.9, feedback: 0 },
            { mode: 'chorus', source: 'pad', rate: 0.8, depth: 0.6, feedback: 0 },
          ],
          prompt: { fr: 'Lequel ne change jamais la hauteur ?', en: 'Which one never changes the pitch?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Le phaser ne retarde pas le son, il le déphase : deux creux glissent, la hauteur reste fixe. Le chorus, lui, désaccorde légèrement sa copie.',
            en: 'The phaser does not delay the sound, it shifts its phase: two notches glide, the pitch stays put. The chorus slightly detunes its copy.',
          },
        },
      ],
    },
    {
      slug: 'delay',
      title: { fr: 'Délai et looper', en: 'Delay and looper' },
      subtitle: { fr: 'Le temps en notes, la boucle qui s’use, la boucle qui garde tout', en: 'Time as note values, a loop that wears, a loop that keeps everything' },
      minutes: 11,
      available: true,
      requires: ['effects'],
      test: [
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 9,
          echo: [
            { source: 'beat', tempo: 100, time: 0.08, feedback: 0, tone: 0.6, wow: 0, drive: 0.2, pingpong: false },
            { source: 'beat', tempo: 100, time: 0.6, feedback: 0.45, tone: 1, wow: 0, drive: 0, pingpong: false },
          ],
          prompt: { fr: 'Lequel est le slapback ?', en: 'Which one is the slapback?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Un seul écho à 80 ms, collé à la note : le slapback. L’autre répète chaque note sur le temps suivant.',
            en: 'A single echo at 80 ms, glued to the note: slapback. The other repeats each note on the next beat.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 9,
          echo: [
            { source: 'beat', tempo: 100, time: 0.6, feedback: 0.6, tone: 1, wow: 0, drive: 0, pingpong: false },
            { source: 'beat', tempo: 100, time: 0.6, feedback: 0.6, tone: 0.2, wow: 0.7, drive: 0.5, pingpong: false },
          ],
          prompt: { fr: 'Lequel imite une bande ?', en: 'Which one imitates tape?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Chaque tour perd des aigus et la hauteur flotte (wow) : les échos s’assombrissent et ondulent. Le delay net rend des copies identiques, seulement moins fortes.',
            en: 'Each pass loses treble and the pitch drifts (wow): the echoes darken and waver. The clean delay returns identical copies, only quieter.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 9,
          echo: [
            { source: 'beat', tempo: 100, time: 0.45, feedback: 0.3, tone: 1, wow: 0, drive: 0, pingpong: false },
            { source: 'beat', tempo: 100, time: 0.45, feedback: 0.75, tone: 1, wow: 0, drive: 0, pingpong: false },
          ],
          prompt: { fr: 'Lequel a le plus de feedback ?', en: 'Which one has more feedback?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'À 75 %, chaque écho ne perd que 2,5 dB : il en faut environ vingt-quatre pour tomber de 60 dB. À 30 %, la queue s’éteint en moins de sept répétitions.',
            en: 'At 75 %, each echo loses only 2.5 dB: it takes about twenty-four to drop 60 dB. At 30 %, the tail dies in fewer than seven repeats.',
          },
        },
      ],
    },
    {
      slug: 'reverb',
      title: { fr: 'Réverbération', en: 'Reverb' },
      subtitle: { fr: 'Early reflections, tail, RT60 : construire une pièce avec des delays', en: 'Early reflections, tail, RT60: building a room out of delays' },
      minutes: 12,
      available: true,
      requires: ['effects', 'delay'],
      test: [
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 9,
          reverb: [
            { source: 'chord', size: 0.15, rt60: 0.5, damping: 0.5, predelay: 0.004, early: 0.9, gate: false, mix: 0.45 },
            { source: 'chord', size: 1, rt60: 4, damping: 0.35, predelay: 0.04, early: 0.3, gate: false, mix: 0.45 },
          ],
          prompt: { fr: 'Lequel a le plus long RT60 ?', en: 'Which one has the longer RT60?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Le second met quatre secondes à perdre 60 dB : une grande salle. Le premier s’éteint en une demi-seconde, une petite pièce.',
            en: 'The second takes four seconds to lose 60 dB: a large hall. The first dies in half a second, a small room.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 9,
          reverb: [
            { source: 'snare', size: 0.5, rt60: 1.8, damping: 0.4, predelay: 0.004, early: 0.8, gate: false, mix: 0.7 },
            { source: 'snare', size: 0.5, rt60: 1.8, damping: 0.4, predelay: 0.004, early: 0.8, gate: true, mix: 0.7 },
          ],
          prompt: { fr: 'Lequel est gated ?', en: 'Which one is gated?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Une grande reverb coupée net : le coup est énorme puis s’arrête, sans tail qui traîne.',
            en: 'A big reverb cut dead: the hit is huge, then stops, with no lingering tail.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 220,
          seconds: 9,
          reverb: [
            { source: 'chord', size: 0.75, rt60: 2.5, damping: 0.95, predelay: 0.025, early: 0.4, gate: false, mix: 0.5 },
            { source: 'chord', size: 0.75, rt60: 2.5, damping: 0.1, predelay: 0.025, early: 0.4, gate: false, mix: 0.5 },
          ],
          prompt: { fr: 'Lequel a le plus de damping ?', en: 'Which one has more damping?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Avec du damping, les aigus s’éteignent bien avant les graves : la tail s’assombrit, comme dans une salle pleine de tissus et d’air.',
            en: 'With damping, the highs die long before the lows: the tail darkens, as in a room full of fabric and air.',
          },
        },
      ],
    },
    soon('signal-chain', 'Ordre des effets et boucle d’effets', 'Effects order and effects loop', {
      part: part('Assembler', 'Putting it together'),
      requires: ['pedals', 'distortion', 'modulation-effects', 'delay'],
    }),
  ],
};
