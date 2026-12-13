// Module « synth » du parcours : fin de la partie 6 (cuivres de synthé, plucks et stabs, supersaw) et
// partie 7 (conclure). Après les nappes (synth-sounds.ts) ; assemblé dans course.ts.

import type { Lesson } from './types';
import { soon, part } from './helpers';

const FIRST = { fr: 'Le premier', en: 'The first' };
const SECOND = { fr: 'Le second', en: 'The second' };

export const synthFinale: Lesson[] = [
  {
    slug: 'synth-brass',
    title: { fr: 'Cuivres de synthé', en: 'Synth brass' },
    subtitle: { fr: 'Des scies désaccordées en accords, un filtre qui s’ouvre à chaque attaque', en: 'Detuned saws in chords, a filter that opens on every attack' },
    minutes: 8,
    available: true,
    requires: ['brass', 'polyphony'],
    test: [
      {
        wave: 'sawtooth',
        freq: 131,
        synthBrass: [{ style: 'stab', cutoff: 0.2, amount: 0.7, detune: 0.45, octave: false, velocity: false }, { style: 'stab', cutoff: 0.85, amount: 0, detune: 0.45, octave: false, velocity: false }],
        seconds: 10,
        prompt: { fr: 'Lequel s’ouvre nettement à chaque accord ?', en: 'Which one clearly opens on each chord?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Cutoff bas et enveloppe forte : le filtre part de loin et s’ouvre à chaque attaque. Cutoff haut sans enveloppe : le timbre reste figé.',
          en: 'Low cutoff and strong envelope: the filter starts far down and opens on each attack. High cutoff with no envelope: the tone stays frozen.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 131,
        synthBrass: [{ style: 'swell', cutoff: 0.35, amount: 0.55, detune: 0.45, octave: false, velocity: false }, { style: 'swell', cutoff: 0.35, amount: 0.55, detune: 0.45, octave: true, velocity: false }],
        seconds: 10,
        prompt: { fr: 'Lequel sonne comme une section, avec une octave en plus ?', en: 'Which one sounds like a section, with an extra octave?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le second oscillateur une octave au-dessus double l’accord plus haut : Magnus y entend une section, presque un big band.',
          en: 'The second oscillator an octave up doubles the chord higher: Magnus hears a section, almost a big band.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 131,
        synthBrass: [{ style: 'stab', cutoff: 0.35, amount: 0.55, detune: 0.45, octave: false, velocity: false }, { style: 'horn', cutoff: 0.35, amount: 0.55, detune: 0.45, octave: false, velocity: false }],
        seconds: 10,
        prompt: { fr: 'Lequel ressemble le plus à un cor ?', en: 'Which one sounds most like a horn?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le cor : attaque et decay bien plus lents, moins d’enveloppe, sustain du filtre plus haut. Le stab claque, puis se tait.',
          en: 'The horn: much slower attack and decay, less envelope, higher filter sustain. The stab snaps, then stops.',
        },
      },
    ],
  },
  soon('plucks-stabs', 'Plucks et stabs', 'Plucks and stabs', { requires: ['polyphony'] }),
  soon('supersaw', 'Supersaw et unisson', 'Supersaw and unison', { requires: ['pads'] }),
  soon('patch', 'Penser un patch', 'Thinking a patch', { part: part('Conclure', 'Wrapping up'), requires: ['sources-modifiers'] }),
];
