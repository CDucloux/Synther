// Module « synth » du parcours : fin de la partie 6 (cuivres de synthé, plucks et stabs, supersaw) et
// partie 7 (conclure). Après les nappes (synth-sounds.ts) ; assemblé dans course.ts.

import type { Lesson } from './types';
import { part } from './helpers';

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
  {
    slug: 'plucks-stabs',
    title: { fr: 'Plucks et stabs', en: 'Plucks and stabs' },
    subtitle: { fr: 'Un son qui claque et s’éteint ; un accord entier sous un seul doigt', en: 'A sound that snaps and dies away; a whole chord under one finger' },
    minutes: 7,
    available: true,
    requires: ['polyphony'],
    test: [
      {
        wave: 'sawtooth',
        freq: 220,
        pluckStab: [{ kind: 'pluck', decay: 0.15, amount: 0.65, cutoff: 0.3, sustain: false, reverb: false }, { kind: 'pluck', decay: 0.75, amount: 0.65, cutoff: 0.3, sustain: false, reverb: false }],
        seconds: 9,
        prompt: { fr: 'Lequel s’éteint le plus vite ?', en: 'Which one dies away faster?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Le decay règle tout : court, chaque note claque et disparaît ; long, elle traîne et les notes se chevauchent.',
          en: 'The decay sets it all: short, each note snaps and vanishes; long, it lingers and the notes overlap.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        pluckStab: [{ kind: 'pluck', decay: 0.4, amount: 0.65, cutoff: 0.3, sustain: true, reverb: false }, { kind: 'pluck', decay: 0.4, amount: 0.65, cutoff: 0.3, sustain: false, reverb: false }],
        seconds: 9,
        prompt: { fr: 'Lequel est un vrai pluck ?', en: 'Which one is a real pluck?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Un pluck n’a pas de sustain : le filtre et le volume retombent même si la touche reste enfoncée. Avec un sustain à fond, la note tient.',
          en: 'A pluck has no sustain: filter and volume fall even while the key is held. With full sustain, the note holds.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        pluckStab: [{ kind: 'pluck', decay: 0.3, amount: 0.65, cutoff: 0.3, sustain: false, reverb: false }, { kind: 'stab', decay: 0.3, amount: 0.65, cutoff: 0.3, sustain: false, reverb: false }],
        seconds: 9,
        prompt: { fr: 'Lequel joue un accord entier à chaque coup ?', en: 'Which one plays a whole chord on each hit?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Le stab joue l’accord mineur de septième sur chaque touche, transposé tel quel : la mémoire d’accord. Le pluck joue des notes seules.',
          en: 'The stab plays the minor seventh chord on every key, transposed as is: chord memory. The pluck plays single notes.',
        },
      },
    ],
  },
  {
    slug: 'supersaw',
    title: { fr: 'Supersaw et unisson', en: 'Supersaw and unison' },
    subtitle: { fr: 'Sept scies désaccordées sur chaque note : le mur de son de la trance', en: 'Seven detuned saws on every note: the trance wall of sound' },
    minutes: 7,
    available: true,
    requires: ['pads'],
    test: [
      {
        wave: 'sawtooth',
        freq: 220,
        supersaw: [{ saws: 1, detune: 0.5, mix: 0.6 }, { saws: 7, detune: 0.5, mix: 0.6 }],
        seconds: 10,
        prompt: { fr: 'Lequel sonne le plus large ?', en: 'Which one sounds wider?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Sept scies légèrement désaccordées battent entre elles : le son s’épaissit et s’élargit. Une seule scie reste nette et étroite.',
          en: 'Seven slightly detuned saws beat against each other: the sound thickens and widens. A single saw stays clean and narrow.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        supersaw: [{ saws: 7, detune: 0.55, mix: 0.6 }, { saws: 7, detune: 1.0, mix: 0.6 }],
        seconds: 10,
        prompt: { fr: 'Lequel finit par sonner faux ?', en: 'Which one ends up sounding out of tune?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Au bout du DETUNE, les scies extrêmes s’écartent d’environ deux demi-tons : on n’entend plus une note, mais un nuage. Szabo a mesuré que le désaccord reste fin sur la plus grande partie de la course.',
          en: 'At full DETUNE, the outer saws move about two semitones away: you no longer hear a note, but a cloud. Szabo measured that the detune stays fine over most of the knob’s travel.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 220,
        supersaw: [{ saws: 7, detune: 0.6, mix: 0.1 }, { saws: 7, detune: 0.6, mix: 0.9 }],
        seconds: 10,
        prompt: { fr: 'Lequel fait surtout entendre la scie centrale ?', en: 'Which one mostly lets you hear the center saw?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Le MIX règle la part des six scies latérales. Bas, la centrale domine et la note est nette ; haut, les latérales prennent le dessus.',
          en: 'MIX sets the share of the six side saws. Low, the center saw dominates and the note is clear; high, the side saws take over.',
        },
      },
    ],
  },
  {
    slug: 'patch',
    part: part('Conclure', 'Wrapping up'),
    title: { fr: 'Penser un patch', en: 'Thinking a patch' },
    subtitle: { fr: 'Écouter, décomposer, assembler : la méthode plutôt que le gros bouton rouge', en: 'Listen, break down, assemble: a method rather than a big red button' },
    minutes: 8,
    available: true,
    requires: ['sources-modifiers'],
    test: [
      {
        wave: 'sawtooth',
        freq: 110,
        patch: [{ source: 'saw', modifier: 'lowpass', controller: 'pluck' }, { source: 'saw', modifier: 'lowpass', controller: 'swell' }],
        seconds: 13,
        prompt: { fr: 'Lequel a pour contrôleur une enveloppe lente ?', en: 'Which one has a slow envelope as its controller?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Même source et même filtre : seul le contrôleur change. L’enveloppe lente fait enfler chaque note, la courte la fait claquer puis s’éteindre.',
          en: 'Same source and same filter: only the controller changes. The slow envelope makes each note swell, the short one makes it snap and die away.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 110,
        patch: [{ source: 'filter', modifier: 'lowpass', controller: 'swell' }, { source: 'saw', modifier: 'lowpass', controller: 'swell' }],
        seconds: 13,
        prompt: { fr: 'Dans lequel le filtre devient-il la source ?', en: 'In which one does the filter become the source?' },
        options: [FIRST, SECOND],
        answer: 0,
        explain: {
          fr: 'Poussé jusqu’à l’auto-oscillation, le filtre sonne seul, presque comme un sinus : plus aucune harmonique de scie. Le même module a changé de rôle.',
          en: 'Pushed into self-oscillation, the filter sounds on its own, almost like a sine: no saw harmonics left. The same module has changed role.',
        },
      },
      {
        wave: 'sawtooth',
        freq: 110,
        patch: [{ source: 'saw', modifier: 'open', controller: 'lfo' }, { source: 'saw', modifier: 'lowpass', controller: 'lfo' }],
        seconds: 13,
        prompt: { fr: 'Dans lequel le LFO agit-il sur un filtre ?', en: 'In which one does the LFO act on a filter?' },
        options: [FIRST, SECOND],
        answer: 1,
        explain: {
          fr: 'Sur le filtre, le LFO change le timbre : le son « parle ». Sans filtre, il ne peut que faire varier le volume : un trémolo.',
          en: 'On the filter, the LFO changes the tone: the sound “talks”. With no filter, it can only vary the volume: a tremolo.',
        },
      },
    ],
  },
];
