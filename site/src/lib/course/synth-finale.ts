// Module « synth » du parcours : fin de la partie 6 (cuivres de synthé, plucks et stabs, supersaw) et
// partie 7 (conclure). Après les nappes (synth-sounds.ts) ; assemblé dans course.ts.

import type { Lesson } from './types';
import { soon, part } from './helpers';

export const synthFinale: Lesson[] = [
  soon('synth-brass', 'Cuivres de synthé', 'Synth brass', { requires: ['brass', 'polyphony'] }),
  soon('plucks-stabs', 'Plucks et stabs', 'Plucks and stabs', { requires: ['polyphony'] }),
  soon('supersaw', 'Supersaw et unisson', 'Supersaw and unison', { requires: ['pads'] }),
  soon('patch', 'Penser un patch', 'Thinking a patch', { part: part('Conclure', 'Wrapping up'), requires: ['sources-modifiers'] }),
];
