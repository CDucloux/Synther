// Module « synth » du parcours, partie 6 (grands sons du synthé) : risers, chutes et transitions, puis
// wobble, sirènes et lasers. Entre les balayages (synth-sounds.ts) et les nappes ; assemblé dans course.ts.

import type { Lesson } from './types';

const FIRST = { fr: 'Le premier', en: 'The first' };
const SECOND = { fr: 'Le second', en: 'The second' };

export const synthMoves: Lesson[] = [
  {
    slug: 'risers',
    title: { fr: 'Risers, chutes et transitions', en: 'Risers, drops and transitions' },
    subtitle: { fr: 'Un son qui monte toute une montée, puis retombe : bruit, hauteur, LFO qui accélère', en: 'A sound that rises through a whole build-up, then falls: noise, pitch, a speeding LFO' },
    minutes: 8,
    available: true,
    requires: ['sweeps'],
    test: [
      {
        wave: 'sawtooth',
        freq: 110,
        riser: [
          { kind: 'noise', length: 5, resonance: 0, curve: 0, reverb: false },
          { kind: 'noise', length: 5, resonance: 0.75, curve: 0, reverb: false },
        ],
        seconds: 13,
        prompt: { fr: 'Lequel siffle en montant ?', en: 'Which one whistles as it rises?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'La résonance accentue la zone du cutoff : sur du bruit, elle devient un sifflement qui monte avec lui, et le bas s’amincit.',
          en: 'Resonance boosts the area around the cutoff: on noise, it becomes a whistle that rises with it, and the low end thins out.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 110,
        riser: [
          { kind: 'down', length: 5, resonance: 0.3, curve: 0, reverb: false },
          { kind: 'pitch', length: 5, resonance: 0.3, curve: 0, reverb: false },
        ],
        seconds: 13,
        prompt: { fr: 'Lequel annonce le sommet (et pas la retombée) ?', en: 'Which one leads into the peak (not the fall)?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le riser monte vers le sommet ; la chute (le downer de Roland) descend après lui, pour vider la place.',
          en: 'The riser climbs toward the peak; the drop (Roland’s “downer”) goes down after it, to clear the space.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 110,
        riser: [
          { kind: 'noise', length: 5, resonance: 0.5, curve: 0, reverb: false },
          { kind: 'noise', length: 5, resonance: 0.5, curve: 1, reverb: false },
        ],
        seconds: 13,
        prompt: { fr: 'Lequel traîne puis s’emballe sur la fin ?', en: 'Which one lingers, then rushes at the end?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'En courbe, le cutoff bouge peu au début et presque tout sur la fin. En ligne droite, il avance au même pas du début à la fin.',
          en: 'On a curve, the cutoff barely moves at first and does almost everything at the end. On a straight line, it moves at the same pace throughout.',
        },
      },
    ],
  },
  {
    slug: 'wobble',
    title: { fr: 'Wobble, sirènes et lasers', en: 'Wobble, sirens and lasers' },
    subtitle: { fr: 'Un LFO calé sur le tempo fait parler la basse ; sur la hauteur, il fait la sirène', en: 'A tempo-synced LFO makes the bass talk; on pitch, it makes the siren' },
    minutes: 8,
    available: true,
    requires: ['sweeps'],
    test: [
      {
        wave: 'sawtooth',
        freq: 110,
        wobble: [{ kind: 'wobble', speed: 2, depth: 0.7, resonance: 0.6, shape: 'triangle', retrigger: true }, { kind: 'wobble', speed: 4, depth: 0.7, resonance: 0.6, shape: 'triangle', retrigger: true }],
        seconds: 9,
        prompt: { fr: 'Lequel ouvre et ferme le filtre le plus vite ?', en: 'Which one opens and closes the filter faster?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le premier LFO fait un cycle par croche, le second par double croche : deux fois plus de « wob » sur la même ligne.',
          en: 'The first LFO does one cycle per eighth note, the second per sixteenth: twice as many “wobs” on the same line.',
        },
      },
      {
        wave: 'square',
        freq: 523,
        wobble: [{ kind: 'siren', speed: 0.35, depth: 0.8, resonance: 0.6, shape: 'down', retrigger: true }, { kind: 'siren', speed: 0.35, depth: 0.8, resonance: 0.6, shape: 'up', retrigger: true }],
        seconds: 8,
        prompt: { fr: 'Laquelle monte à chaque cycle, puis retombe d’un coup ?', en: 'Which one rises on each cycle, then drops at once?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'C’est la forme du LFO qui décide : dent montante pour la seconde, descendante pour la première, qui chute puis remonte d’un coup.',
          en: 'The LFO shape decides: a rising ramp for the second, a falling one for the first, which falls then jumps back up.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 261,
        wobble: [{ kind: 'laser', speed: 0.4, depth: 0.4, resonance: 0.6, shape: 'triangle', retrigger: true }, { kind: 'siren', speed: 0.4, depth: 0.8, resonance: 0.6, shape: 'triangle', retrigger: true }],
        seconds: 8,
        prompt: { fr: 'Lequel ne joue aucun oscillateur ?', en: 'Which one uses no oscillator at all?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Le laser, c’est le filtre qui siffle seul, résonance au bout, et dont le cutoff tombe à chaque tir. La sirène, elle, est un oscillateur dont la hauteur bouge.',
          en: 'The laser is the filter whistling on its own, resonance at maximum, its cutoff falling on each shot. The siren is an oscillator whose pitch moves.',
        },
      },
    ],
  },
];
