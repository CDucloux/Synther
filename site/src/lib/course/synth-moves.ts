// Module « synth » du parcours, partie 6 (grands sons du synthé) : risers, chutes et transitions, puis
// wobble, sirènes et lasers. Entre les balayages (synth-sounds.ts) et les nappes ; assemblé dans course.ts.

import type { Lesson } from './types';
import { soon } from './helpers';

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
  soon('wobble', 'Wobble, sirènes et lasers', 'Wobble, sirens and lasers', { requires: ['sweeps'] }),
];
