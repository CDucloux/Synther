// Module « synth » du parcours, parties 6 et 7 (grands sons du synthé, conclure) : leçons et tests
// d'oreille. Après synth-instruments.ts ; assemblé dans course.ts.

import type { Lesson } from './types';
import { soon, part } from './helpers';

const FIRST = { fr: 'Le premier', en: 'The first' };
const SECOND = { fr: 'Le second', en: 'The second' };

export const synthSounds: Lesson[] = [
  // Les grands sons du synthé : des sons qui n'imitent rien, d'après knowledge/synthesis/08 à 12.
  {
    slug: 'bass-sounds',
    title: { fr: 'Basses de synthé : ronde, pincée, sub', en: 'Synth basses: round, plucked, sub' },
    subtitle: { fr: 'Trois enveloppes, un octaveur, et la résonance qui mange le grave', en: 'Three envelopes, a sub octave, and resonance that eats the low end' },
    minutes: 9,
    available: true,
    part: part('Les grands sons du synthé', 'Classic synth sounds'),
    requires: ['filter', 'envelope'],
    test: [
      {
        wave: 'sawtooth',
        freq: 55,
        synthBass: [
          { kind: 'round', cutoff: 0.3, envelope: 0.5, sub: false, resonance: false },
          { kind: 'plucked', cutoff: 0.3, envelope: 0.5, sub: false, resonance: false },
        ],
        seconds: 5,
        prompt: { fr: 'Laquelle est pincée ?', en: 'Which one is plucked?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'La basse pincée n’a pas de sustain : volume et filtre retombent dès l’attaque, chaque note claque. La ronde tient sa note jusqu’au bout.',
          en: 'The plucked bass has no sustain: level and filter fall right after the attack, every note snaps. The round one holds its note to the end.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 55,
        synthBass: [
          { kind: 'round', cutoff: 0.3, envelope: 0.5, sub: true, resonance: false },
          { kind: 'round', cutoff: 0.3, envelope: 0.5, sub: false, resonance: false },
        ],
        seconds: 5,
        prompt: { fr: 'Laquelle a un oscillateur une octave en dessous ?', en: 'Which one has an oscillator one octave below?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'L’octave du dessous ajoute un poids sous la note sans changer la mélodie : le son descend dans le ventre. Écoute au casque.',
          en: 'The octave below adds weight under the note without changing the melody: the sound drops into your stomach. Use headphones.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 55,
        synthBass: [
          { kind: 'round', cutoff: 0.3, envelope: 0.5, sub: false, resonance: false },
          { kind: 'round', cutoff: 0.3, envelope: 0.5, sub: false, resonance: true },
        ],
        seconds: 5,
        prompt: { fr: 'Laquelle a la résonance poussée ?', en: 'Which one has the resonance pushed?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Un sifflement suit le cutoff et le bas maigrit : sur une échelle de Moog classique, la résonance creuse le grave.',
          en: 'A whistle follows the cutoff and the bottom thins: on a classic Moog ladder, resonance hollows out the bass.',
        },
      },
    ],
  },
  {
    slug: 'acid',
    title: { fr: 'La basse acid', en: 'Acid bass' },
    subtitle: { fr: 'TB-303 : accents, liaisons, et les potards qui tournent pendant le motif', en: 'TB-303: accents, slides, and knobs turned while the pattern runs' },
    minutes: 9,
    available: true,
    requires: ['bass-sounds', 'mono-keyboards'],
    test: [
      {
        wave: 'sawtooth',
        freq: 65,
        acid: [
          { wave: 'saw', cutoff: 0.25, resonance: 0.2, envMod: 0.55, decay: 0.35, accent: true, slide: true, drive: false },
          { wave: 'saw', cutoff: 0.25, resonance: 0.9, envMod: 0.55, decay: 0.35, accent: true, slide: true, drive: false },
        ],
        seconds: 4.4,
        prompt: { fr: 'Lequel « couine » ?', en: 'Which one squelches?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le couinement acid, c’est la résonance haute balayée par l’enveloppe à chaque note. Sans résonance, il reste une basse filtrée banale.',
          en: 'The acid squelch is high resonance swept by the envelope on every note. Without resonance, you get an ordinary filtered bass.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 65,
        acid: [
          { wave: 'saw', cutoff: 0.25, resonance: 0.7, envMod: 0.55, decay: 0.35, accent: true, slide: true, drive: false },
          { wave: 'saw', cutoff: 0.25, resonance: 0.7, envMod: 0.55, decay: 0.35, accent: false, slide: false, drive: false },
        ],
        seconds: 4.4,
        prompt: { fr: 'Lequel a ses accents et ses liaisons ?', en: 'Which one has its accents and slides?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Accents qui claquent et notes qui glissent donnent le groove. Sans eux, les seize notes se ressemblent toutes.',
          en: 'Snapping accents and sliding notes make the groove. Without them, all sixteen notes sound alike.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 65,
        acid: [
          { wave: 'saw', cutoff: 0.25, resonance: 0.7, envMod: 0.55, decay: 0.05, accent: true, slide: true, drive: false },
          { wave: 'saw', cutoff: 0.25, resonance: 0.7, envMod: 0.55, decay: 0.8, accent: true, slide: true, drive: false },
        ],
        seconds: 4.4,
        prompt: { fr: 'Lequel a le DECAY le plus long ?', en: 'Which one has the longer DECAY?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Un DECAY long laisse le filtre ouvert plus longtemps après chaque note : le son devient baveux. Court, chaque note est un petit « tic ».',
          en: 'A long DECAY keeps the filter open longer after each note: the sound turns smeary. Short, each note is a little tick.',
        },
      },
    ],
  },
  {
    slug: 'leads',
    title: { fr: 'Leads qui chantent : glide, vibrato, saturation', en: 'Singing leads: glide, vibrato, drive' },
    subtitle: { fr: 'Jeu lié, glissé, molette : une voix mono qui chante', en: 'Legato, glide, mod wheel: a mono voice that sings' },
    minutes: 9,
    available: true,
    requires: ['mono-keyboards'],
    test: [
      {
        wave: 'sawtooth',
        freq: 440,
        lead: [
          { legato: false, glide: 0.4, wheel: 0, drive: 0.3 },
          { legato: true, glide: 0.4, wheel: 0, drive: 0.3 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel glisse d’une note à l’autre ?', en: 'Which one slides from note to note?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Joué lié avec du glide, la hauteur rejoint la note suivante au lieu de sauter, sans nouvelle attaque. Détaché, chaque note repart de zéro.',
          en: 'Played legato with glide, the pitch travels to the next note instead of jumping, with no new attack. Detached, each note starts from zero.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 440,
        lead: [
          { legato: true, glide: 0.2, wheel: 1, drive: 0.3 },
          { legato: true, glide: 0.2, wheel: 0, drive: 0.3 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel a la molette poussée ?', en: 'Which one has the mod wheel pushed?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'La molette envoie le LFO vers la hauteur : la note ondule autour de sa justesse, comme le vibrato d’un chanteur.',
          en: 'The wheel sends the LFO to pitch: the note wavers around its tuning, like a singer’s vibrato.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 440,
        lead: [
          { legato: true, glide: 0.2, wheel: 0, drive: 0 },
          { legato: true, glide: 0.2, wheel: 0, drive: 1 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel est saturé ?', en: 'Which one is driven?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Poussé dans le filtre, le signal se tasse : plus dense, plus rauque, il passe devant le reste du morceau.',
          en: 'Pushed into the filter, the signal compresses: denser and rougher, it cuts in front of the rest of the track.',
        },
      },
    ],
  },
  {
    slug: 'sync',
    title: { fr: 'Synchro d’oscillateurs et lead sync', en: 'Oscillator sync and sync leads' },
    subtitle: { fr: 'Un oscillateur qui en remet un autre à zéro, et le timbre qui parle', en: 'One oscillator resetting another, and a tone that talks' },
    minutes: 8,
    available: true,
    requires: ['leads'],
    test: [
      {
        wave: 'sawtooth',
        freq: 220,
        sync: [
          { sync: false, slave: 0, sweep: false },
          { sync: true, slave: 10, sweep: false },
        ],
        seconds: 4,
        prompt: { fr: 'Lequel est synchronisé ?', en: 'Which one is synced?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Même mélodie, mais le second est plus nasillard et plus dur : l’esclave remis à zéro à chaque cycle du maître donne un pic dans le spectre.',
          en: 'Same melody, but the second is more nasal and harder: the slave reset on every master cycle puts a peak in the spectrum.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        sync: [
          { sync: true, slave: 10, sweep: true },
          { sync: true, slave: 10, sweep: false },
        ],
        seconds: 4,
        prompt: { fr: 'Lequel balaie l’esclave à chaque note ?', en: 'Which one sweeps the slave on every note?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Le balayage fait « parler » chaque note : le timbre part très aigu et redescend. C’est le geste du lead sync.',
          en: 'The sweep makes each note talk: the tone starts very bright and falls back. That is the sync lead gesture.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        sync: [
          { sync: false, slave: 7, sweep: false },
          { sync: true, slave: 7, sweep: false },
        ],
        seconds: 4,
        prompt: { fr: 'Dans lequel l’esclave joue sa propre note (une quinte au-dessus) ?', en: 'In which one does the slave play its own note (a fifth above)?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Sans synchro, l’esclave réglé une quinte plus haut joue la mélodie une quinte plus haut. Synchronisé, la hauteur revient à celle du maître.',
          en: 'Without sync, a slave tuned a fifth higher plays the melody a fifth higher. Synced, the pitch comes back to the master’s.',
        },
      },
    ],
  },
  {
    slug: 'sequences',
    title: { fr: 'Séquences et arpèges', en: 'Sequences and arpeggios' },
    subtitle: { fr: 'Des pas qui tournent, un accord égrené, et un filtre qui bouge pour que ça vive', en: 'Steps that loop, a broken chord, and a moving filter to keep it alive' },
    minutes: 9,
    available: true,
    requires: ['sample-hold'],
    test: [
      {
        wave: 'sawtooth',
        freq: 220,
        arp: [
          { mode: 'down', octaves: 2, gate: 0.5, accent: 0.5, motion: 0 },
          { mode: 'up', octaves: 2, gate: 0.5, accent: 0.5, motion: 0 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel égrène l’accord en montant ?', en: 'Which one plays the chord going up?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Mode montant : de la note la plus grave à la plus aiguë, puis retour en bas. Le premier descend.',
          en: 'Up mode: from the lowest note to the highest, then back to the bottom. The first one goes down.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        arp: [
          { mode: 'updown', octaves: 2, gate: 0.95, accent: 0.5, motion: 0 },
          { mode: 'updown', octaves: 2, gate: 0.15, accent: 0.5, motion: 0 },
        ],
        seconds: 6,
        prompt: { fr: 'Lequel a la gate la plus courte ?', en: 'Which one has the shorter gate?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Gate courte : la note se coupe tôt dans le pas, il reste un silence avant la suivante. Les notes sont piquées.',
          en: 'Short gate: the note stops early in the step, leaving a gap before the next one. The notes are staccato.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        arp: [
          { mode: 'up', octaves: 1, gate: 0.5, accent: 0.5, motion: 1 },
          { mode: 'up', octaves: 1, gate: 0.5, accent: 0.5, motion: 0 },
        ],
        seconds: 8,
        prompt: { fr: 'Dans lequel le filtre bouge-t-il ?', en: 'In which one does the filter move?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Mêmes notes, mais le cutoff s’ouvre puis se referme : la séquence change de couleur. Le second reste figé.',
          en: 'Same notes, but the cutoff opens then closes: the sequence changes colour. The second one stays frozen.',
        },
      },
    ],
  },
  {
    slug: 'sweeps',
    title: { fr: 'Balayages de filtre', en: 'Filter sweeps' },
    subtitle: { fr: 'À la main, au LFO ou à l’enveloppe : la résonance fait chanter les harmoniques', en: 'By hand, by LFO or by envelope: resonance makes the harmonics sing' },
    minutes: 8,
    available: true,
    requires: ['filter', 'modulation'],
    test: [
      {
        wave: 'sawtooth',
        freq: 55,
        filterSweep: [
          { source: 'lfo', cutoff: 0.4, resonance: 0.1, amount: 0.5, speed: 0.3 },
          { source: 'lfo', cutoff: 0.4, resonance: 0.85, amount: 0.5, speed: 0.3 },
        ],
        seconds: 9,
        prompt: { fr: 'Lequel a le plus de résonance ?', en: 'Which one has more resonance?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Même balayage, mais la résonance fait chanter chaque harmonique au passage de la coupure : on entend une mélodie de sifflements.',
          en: 'Same sweep, but resonance makes each harmonic sing as the cutoff passes: you hear a melody of whistles.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 55,
        filterSweep: [
          { source: 'envelope', cutoff: 0.35, resonance: 0.5, amount: 0.6, speed: 0.4 },
          { source: 'lfo', cutoff: 0.35, resonance: 0.5, amount: 0.6, speed: 0.45 },
        ],
        seconds: 9,
        prompt: { fr: 'Lequel est balayé par une enveloppe ?', en: 'Which one is swept by an envelope?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'L’enveloppe redonne la même courbe à chaque note rejouée. Le LFO balaie en continu, sans s’occuper des notes.',
          en: 'The envelope gives the same curve on every new note. The LFO sweeps continuously, without caring about the notes.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 55,
        filterSweep: [
          { source: 'envelope', cutoff: 0.8, resonance: 0.4, amount: -0.6, speed: 0.35 },
          { source: 'envelope', cutoff: 0.3, resonance: 0.4, amount: 0.6, speed: 0.35 },
        ],
        seconds: 9,
        prompt: { fr: 'Dans lequel l’enveloppe ferme-t-elle le filtre ?', en: 'In which one does the envelope close the filter?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Quantité négative sur un cutoff haut : chaque note part sourde puis s’ouvre en revenant au cutoff. Le second s’ouvre d’un coup puis se referme.',
          en: 'Negative amount on a high cutoff: each note starts dull, then opens back up to the cutoff. The second one opens at once, then closes.',
        },
      },
    ],
  },
  soon('risers', 'Risers, chutes et transitions', 'Risers, drops and transitions', { requires: ['sweeps'] }),
  soon('wobble', 'Wobble, sirènes et lasers', 'Wobble, sirens and lasers', { requires: ['sweeps'] }),
  {
    slug: 'pads',
    title: { fr: 'Nappes', en: 'Pads' },
    subtitle: { fr: 'Des accords qui entrent doucement, bougent, et laissent de la place', en: 'Chords that fade in, move, and leave room' },
    minutes: 9,
    available: true,
    requires: ['polyphony', 'effects'],
    test: [
      {
        wave: 'sawtooth',
        freq: 220,
        pad: [
          { attack: 0.02, release: 0.4, detune: 0.35, chorus: 0.5, lowCut: false },
          { attack: 0.7, release: 0.4, detune: 0.35, chorus: 0.5, lowCut: false },
        ],
        seconds: 13,
        prompt: { fr: 'Lequel entre en douceur ?', en: 'Which one fades in?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Attaque lente : l’accord monte au lieu de frapper. C’est le premier trait d’une nappe ; le premier extrait est plutôt un stab.',
          en: 'Slow attack: the chord swells instead of hitting. That is the first trait of a pad; the first excerpt is more of a stab.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        pad: [
          { attack: 0.5, release: 0.4, detune: 0.6, chorus: 0, lowCut: false },
          { attack: 0.5, release: 0.4, detune: 0, chorus: 0, lowCut: false },
        ],
        seconds: 13,
        prompt: { fr: 'Lequel a ses oscillateurs désaccordés ?', en: 'Which one has its oscillators detuned?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Deux scies un peu désaccordées battent l’une contre l’autre : le son ondule et s’épaissit. Le second est juste, mais immobile.',
          en: 'Two slightly detuned saws beat against each other: the sound wavers and thickens. The second one is in tune, but static.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        pad: [
          { attack: 0.5, release: 0.4, detune: 0.35, chorus: 0.5, lowCut: false },
          { attack: 0.5, release: 0.4, detune: 0.35, chorus: 0.5, lowCut: true },
        ],
        seconds: 13,
        prompt: { fr: 'Lequel a le grave coupé ?', en: 'Which one has its low end cut?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le coupe-bas retire les fondamentales graves : la nappe sonne plus légère, et laisse le bas du spectre à la basse.',
          en: 'The low cut removes the low fundamentals: the pad sounds lighter and leaves the bottom of the spectrum to the bass.',
        },
      },
    ],
  },
  soon('synth-brass', 'Cuivres de synthé', 'Synth brass', { requires: ['brass', 'polyphony'] }),
  soon('plucks-stabs', 'Plucks et stabs', 'Plucks and stabs', { requires: ['polyphony'] }),
  soon('supersaw', 'Supersaw et unisson', 'Supersaw and unison', { requires: ['pads'] }),
  soon('patch', 'Penser un patch', 'Thinking a patch', { part: part('Conclure', 'Wrapping up'), requires: ['sources-modifiers'] }),
];
