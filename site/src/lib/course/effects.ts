// Module « effects » du parcours : effets communs à tous les instruments (synthé, basse, autres).
// Leçons générales, illustrées au synthé et à la basse ; les modules synthèse et basse y renvoient.

import type { CourseModule } from './types';
import { soon, part } from './helpers';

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
    soon('modulation-effects', 'Chorus, flanger, phaser, trémolo', 'Chorus, flanger, phaser, tremolo', {
      part: part('Temps et espace', 'Time and space'),
      requires: ['effects', 'modulation'],
    }),
    soon('delay', 'Délai et looper', 'Delay and looper', { requires: ['effects'] }),
    soon('reverb', 'Réverbération', 'Reverb', { requires: ['effects'] }),
    soon('signal-chain', 'Ordre des effets et boucle d’effets', 'Effects order and effects loop', {
      part: part('Assembler', 'Putting it together'),
      requires: ['pedals', 'distortion', 'modulation-effects', 'delay'],
    }),
  ],
};
