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
  soon('fm', 'La FM', 'FM synthesis', { requires: ['am-ring'] }),
  soon('additive', 'La synthèse additive', 'Additive synthesis', { requires: ['sound'] }),
  soon('formants', 'Formants et voix', 'Formants and the voice', { requires: ['additive', 'filter'] }),
  soon('vocoder', 'Le vocodeur', 'The vocoder', { requires: ['formants'] }),
  soon('sample-hold', 'Sample and hold et séquenceurs', 'Sample and hold and sequencers', {
    part: part('Jouer et contrôler', 'Playing and control'),
    requires: ['modulation'],
  }),
  soon('mono-keyboards', 'Clavier mono : priorités et glide', 'Mono keyboards: priority and glide', { requires: ['envelope'] }),
  soon('polyphony', 'Duophonie et polyphonie', 'Duophony and polyphony', { requires: ['mono-keyboards'] }),
  soon('effects', 'Délais, chorus et réverbération', 'Delay, chorus and reverb', { requires: ['modulation'] }),
  soon('brass', 'Cuivres', 'Brass', { part: part('Imiter des instruments', 'Imitating instruments'), requires: ['vca', 'filter'] }),
  soon('guitar', 'Cordes pincées et guitare', 'Plucked strings and guitar', { requires: ['brass'] }),
  soon('drums', 'Timbales, grosse caisse, caisse claire', 'Timpani, kick and snare', { requires: ['modes-noise'] }),
  soon('metals', 'Cymbales, cloches, cowbell', 'Cymbals, bells, cowbell', { requires: ['drums', 'am-ring'] }),
  soon('piano', 'Le piano', 'The piano', { requires: ['brass'] }),
  soon('string-ensembles', 'Ensembles de cordes et PWM', 'String ensembles and PWM', { requires: ['polyphony', 'effects'] }),
  soon('bowed-strings', 'Cordes frottées et articulation', 'Bowed strings and articulation', { requires: ['string-ensembles'] }),
  soon('flutes', 'Flûtes', 'Flutes', { requires: ['brass'] }),
  soon('hammond', 'Orgue Hammond et Leslie', 'Hammond organ and Leslie', { requires: ['additive', 'effects'] }),
  soon('patch', 'Penser un patch', 'Thinking a patch', { part: part('Conclure', 'Wrapping up'), requires: ['sources-modifiers'] }),
];
