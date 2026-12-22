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
    {
      slug: 'pedals',
      part: part('Dynamique et timbre', 'Dynamics and tone'),
      title: { fr: 'La chaîne de signal et la pédale', en: 'The signal chain and the pedal' },
      subtitle: { fr: 'Impédance, câble qui filtre, buffer et true bypass', en: 'Impedance, a cable that filters, buffer and true bypass' },
      minutes: 9,
      available: true,
      requires: ['effects'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          cable: [
            { source: 'bass', length: 2, buffer: false },
            { source: 'bass', length: 30, buffer: false },
          ],
          prompt: { fr: 'Lequel passe par 30 m de câble ?', en: 'Which one goes through 30 m of cable?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Plus de câble, plus de capacité : la résonance descend vers 1,8 kHz et les aigus de l’attaque disparaissent.',
            en: 'More cable, more capacitance: the resonance falls towards 1.8 kHz and the attack loses its highs.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          cable: [
            { source: 'bass', length: 30, buffer: true },
            { source: 'bass', length: 30, buffer: false },
          ],
          prompt: { fr: 'Même câble de 30 m : lequel a un buffer au début ?', en: 'Same 30 m of cable: which one has a buffer at the start?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Le buffer isole le micro : seuls les 3 premiers mètres chargent la bobine, les aigus restent.',
            en: 'The buffer isolates the pickup: only the first 3 metres load the coil, the highs stay.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          cable: [
            { source: 'synth', length: 2, buffer: false },
            { source: 'synth', length: 30, buffer: false },
          ],
          prompt: { fr: 'Un synthé, 2 m puis 30 m de câble : qu’entends-tu ?', en: 'A synth, 2 m then 30 m of cable: what do you hear?' },
          options: [
            { fr: 'Pas de différence', en: 'No difference' },
            { fr: 'Le second est plus sombre', en: 'The second is darker' },
          ],
          answer: 0,
          explain: {
            fr: 'Une sortie de synthé a une impédance basse : la capacité du câble ne forme pas de filtre audible.',
            en: 'A synth output has a low impedance: the cable capacitance forms no audible filter.',
          },
        },
      ],
    },
    {
      slug: 'compression',
      title: { fr: 'Compression et dynamique', en: 'Compression and dynamics' },
      subtitle: { fr: 'Threshold, ratio, attack, release : le volume qui se règle tout seul', en: 'Threshold, ratio, attack, release: volume that adjusts itself' },
      minutes: 11,
      available: true,
      requires: ['pedals', 'envelope'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          compressor: [
            { source: 'bass', on: false, threshold: -30, ratio: 8, attack: 2, release: 120 },
            { source: 'bass', on: true, threshold: -36, ratio: 10, attack: 2, release: 120 },
          ],
          prompt: { fr: 'Lequel est compressé ?', en: 'Which one is compressed?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Les notes faibles et fortes finissent au même niveau : le relief du riff est aplati.',
            en: 'Soft and loud notes end up at the same level: the riff’s light and shade is flattened.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          compressor: [
            { source: 'bass', on: true, threshold: -36, ratio: 10, attack: 0.2, release: 120 },
            { source: 'bass', on: true, threshold: -36, ratio: 10, attack: 60, release: 120 },
          ],
          prompt: { fr: 'Lequel laisse passer l’attaque de chaque note ?', en: 'Which one lets each note’s attack through?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Une attack de 60 ms laisse partir le début de la note avant de baisser le gain : le claquement ressort.',
            en: 'A 60 ms attack lets the start of the note through before pulling the gain down: the snap stands out.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          compressor: [
            { source: 'bass', on: true, threshold: -40, ratio: 20, attack: 0.1, release: 30 },
            { source: 'bass', on: true, threshold: -40, ratio: 20, attack: 0.1, release: 800 },
          ],
          prompt: { fr: 'Lequel « pompe » : le volume remonte vite après chaque note ?', en: 'Which one “pumps”: the level climbs back fast after each note?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Release de 30 ms : le gain remonte entre les notes et pendant leur chute, on entend la queue gonfler.',
            en: '30 ms release: the gain recovers between notes and during their decay, you hear the tail swell.',
          },
        },
      ],
    },
    {
      slug: 'distortion',
      title: { fr: 'Saturation, distorsion, fuzz', en: 'Overdrive, distortion, fuzz' },
      subtitle: { fr: 'Écrêter doux, écrêter dur, écrêter de travers', en: 'Clip softly, clip hard, clip lopsided' },
      minutes: 12,
      available: true,
      requires: ['pedals', 'drive'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          distortion: [
            { source: 'bass', kind: 'overdrive', gain: 0.6, tone: 0.5 },
            { source: 'bass', kind: 'fuzz', gain: 0.8, tone: 0.5 },
          ],
          prompt: { fr: 'Lequel est la fuzz ?', en: 'Which one is the fuzz?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'La fuzz écrase tout en un créneau qui bave ; l’overdrive garde le grave propre et la dynamique.',
            en: 'The fuzz squashes everything into a spitting square; the overdrive keeps the lows clean and the dynamics.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          distortion: [
            { source: 'bass', kind: 'distortion', gain: 0.6, tone: 0.05 },
            { source: 'bass', kind: 'distortion', gain: 0.6, tone: 0.95 },
          ],
          prompt: { fr: 'Lequel a le Tone au maximum ?', en: 'Which one has Tone at maximum?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Tone au maximum : on n’entend plus que le passe-haut à 1,16 kHz, le son devient fin et mordant.',
            en: 'Tone at maximum: only the 1.16 kHz high-pass is left, the sound turns thin and biting.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          distortion: [
            { source: 'chord', kind: 'overdrive', gain: 0.4, tone: 0.5 },
            { source: 'chord', kind: 'fuzz', gain: 0.9, tone: 0.5 },
          ],
          prompt: { fr: 'Sur un accord, lequel devient une bouillie ?', en: 'On a chord, which one turns to mush?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Écrêter fort un accord crée des sommes et différences entre toutes ses notes : l’accord se brouille.',
            en: 'Clipping a chord hard creates sums and differences between all its notes: the chord blurs.',
          },
        },
      ],
    },
    {
      slug: 'filter-effects',
      title: { fr: 'Filtres d’effet : wah, filtre d’enveloppe', en: 'Effect filters: wah, envelope filter' },
      subtitle: { fr: 'Une résonance au pied, une résonance qui suit la note', en: 'A resonance under the foot, a resonance that follows the note' },
      minutes: 11,
      available: true,
      requires: ['pedals', 'filter', 'envelope'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          wah: [
            { source: 'bass', mode: 'wah', pedal: 0.05, rock: false, sensitivity: 0.6, peak: 0.5, up: true },
            { source: 'bass', mode: 'wah', pedal: 0.95, rock: false, sensitivity: 0.6, peak: 0.5, up: true },
          ],
          prompt: { fr: 'Lequel a la pédale au talon ?', en: 'Which one has the pedal at the heel?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Au talon, la résonance est vers 450 Hz et très pointue : un son nasal et étouffé.',
            en: 'At the heel the resonance sits near 450 Hz and is very sharp: a nasal, muffled sound.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          wah: [
            { source: 'synth', mode: 'wah', pedal: 0.5, rock: true, sensitivity: 0.6, peak: 0.5, up: true },
            { source: 'synth', mode: 'envelope', pedal: 0.5, rock: false, sensitivity: 0.8, peak: 0.6, up: true },
          ],
          prompt: { fr: 'Lequel suit la force de chaque note ?', en: 'Which one follows the strength of each note?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Le filtre d’enveloppe s’ouvre à chaque attaque, plus sur les notes fortes ; la wah balancée ignore le jeu.',
            en: 'The envelope filter opens on every attack, more on loud notes; the rocked wah ignores the playing.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          wah: [
            { source: 'bass', mode: 'envelope', pedal: 0.5, rock: false, sensitivity: 0.8, peak: 0.6, up: true },
            { source: 'bass', mode: 'envelope', pedal: 0.5, rock: false, sensitivity: 0.8, peak: 0.6, up: false },
          ],
          prompt: { fr: 'Lequel est réglé vers le bas (Down) ?', en: 'Which one is set to Down?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Down : le filtre part ouvert et se ferme à chaque attaque, la note s’assombrit au lieu de s’ouvrir.',
            en: 'Down: the filter starts open and closes on each attack, the note darkens instead of opening up.',
          },
        },
      ],
    },
    {
      slug: 'octaver',
      title: { fr: 'Effets de hauteur : octaver, pitch shift', en: 'Pitch effects: octaver, pitch shift' },
      subtitle: { fr: 'Diviser, redresser, relire plus vite', en: 'Divide, rectify, read back faster' },
      minutes: 11,
      available: true,
      requires: ['pedals'],
      test: [
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          octave: [
            { source: 'synth', mode: 'analog', dry: 0.8, wet: 0, down2: 0, interval: -12 },
            { source: 'synth', mode: 'analog', dry: 0.8, wet: 0.9, down2: 0, interval: -12 },
          ],
          prompt: { fr: 'Lequel a l’octave du dessous ajoutée ?', en: 'Which one has the octave below added?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Le diviseur ajoute un créneau à la moitié de la fréquence : le riff gagne un plancher grave.',
            en: 'The divider adds a square at half the frequency: the riff gains a low floor.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          octave: [
            { source: 'chord', mode: 'analog', dry: 0.5, wet: 0.9, down2: 0, interval: -12 },
            { source: 'chord', mode: 'shift', dry: 0.5, wet: 0.9, down2: 0, interval: -12 },
          ],
          prompt: { fr: 'Sur un accord, lequel garde une octave du dessous propre ?', en: 'On a chord, which one keeps a clean octave below?' },
          options: [FIRST, SECOND],
          answer: 1,
          explain: {
            fr: 'Le pitch shift relit tout le signal plus lentement, accord compris ; le diviseur, lui, ne suit qu’une note et se trompe.',
            en: 'The pitch shifter reads the whole signal back slower, chord included; the divider follows one note only and gets lost.',
          },
        },
        {
          wave: 'sawtooth',
          freq: 110,
          seconds: 8,
          octave: [
            { source: 'synth', mode: 'up', dry: 0.5, wet: 0.9, down2: 0, interval: 12 },
            { source: 'synth', mode: 'analog', dry: 0.5, wet: 0.9, down2: 0, interval: 12 },
          ],
          prompt: { fr: 'Lequel ajoute l’octave du dessus ?', en: 'Which one adds the octave above?' },
          options: [FIRST, SECOND],
          answer: 0,
          explain: {
            fr: 'Le redressement replie l’onde : période divisée par deux, une octave plus haut, avec un grain rugueux.',
            en: 'Rectifying folds the wave: the period halves, one octave higher, with a rough grain.',
          },
        },
      ],
    },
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
