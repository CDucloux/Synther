// Plan de calibration du Moog Messenger piloté par MIDI (protocole de knowledge/calibration/README.md) :
// le site place un seul réglage à la fois sur des positions exactes, joue la note de test, et l'utilisateur
// enregistre la sortie AUDIO OUT d'une traite. Le plan est déterministe : chaque mesure a son début et sa
// fin, à la milliseconde, comptés depuis le premier des trois bips de repère ; l'analyse découpe
// l'enregistrement avec ces temps (plans exportés dans knowledge/calibration/messenger-plan-<passe>.json).
// Calcul pur, sans navigateur.

import { fullParams, messengerMessages, type ControlChange } from './messenger-midi';
import type { TimedMidi } from './midi-out';
import type { Params } from './sheet-sound';

/** Version du plan : à changer à chaque modification, l'analyse la vérifie. */
export const PLAN_VERSION = 4;

/** Une mesure : quel réglage, à quelle position, où la trouver dans l'enregistrement (secondes). */
export interface Measure {
  param: string;
  position: number;
  /** Note jouée (numéro MIDI) et, pour le glide, note d'arrivée. */
  note: number;
  to?: number;
  start: number;
  /** Relâchement de la touche (le release se mesure après). */
  release: number;
  end: number;
}

export interface CalibrationPlan {
  version: number;
  pass: number;
  events: TimedMidi[];
  measures: Measure[];
  /** Durée totale en secondes. */
  duration: number;
}

/** Positions du protocole, en heures d'horloge (7 = MIN, 17 = MAX). */
export const POSITIONS = [7, 8.5, 10, 11, 12, 13, 14, 15.5, 17];
/** Temps (enveloppes, glide) : resserrés au début de course, où la durée change le plus vite. */
const TIMES = [7, 7.5, 8, 8.5, 9, 9.5, 10, 11, 12, 13, 14, 15.5, 17];

/** Patch de base : oscillateur 1 seul en scie, filtre ouvert, enveloppe d'ampli en orgue, rien ne bouge. */
const BASE: Params = {
  osc: { oct1: 8, oct2: 8, wave1: 12, wave2: 12, osc2_freq: 12, tune: 12 },
  mixer: { osc1: 17, osc2: 7, sub: 7, noise: 7 },
  filter: { cutoff: 17, resonance: 7, eg_amount: 12, kb_tracking: false, res_bass: false, mode: 'lp4', fb_ext: 7 },
  aenv: { a: 7, d: 12, s: 17, r: 7 },
  fenv: { a: 7, d: 12, s: 17, r: 7 },
  lfo1: { depth: 12, rate: 12 },
  perf: { glide: 7, lfo2_dest: [], mod_wheel: 0, kb_octave: 0 },
  env: { multi_trig: true },
};

/** Course du potard de 0 à 1. */
const travel = (position: number): number => (position - 7) / 10;

interface Test {
  param: string;
  positions: number[];
  /** Réglages du test, la position du réglage mesuré en plus. */
  patch: (position: number) => Params;
  /** Note jouée, fixe ou selon la position (suivi du clavier). */
  note: number | ((position: number) => number);
  to?: number;
  /** Temps de touche tenue et de silence après, en secondes, selon la position. */
  hold: (position: number) => number;
  tail: (position: number) => number;
}

const set = (section: string, key: string, value: unknown, extra: Params = {}): Params => ({ ...extra, [section]: { ...extra[section], [key]: value } });
// Durée d'un temps d'enveloppe inconnue (rien de publié) : jusqu'à 10 s prévus au maximum.
const envTime = (position: number): number => 1 + 10 * travel(position) ** 2;
// LFO : 0,05 à 12 Hz (manuel p. 7, 21) ; au moins trois périodes, 30 s au plus.
const lfoTime = (position: number): number => Math.min(30, Math.max(3, 3 / (0.05 * 240 ** travel(position))));
const LOW = 36; // Do grave : 65 Hz en 8', harmoniques serrées pour lire la coupure.
const short = { hold: () => 1, tail: () => 0.2 };
const steady = { hold: () => 1.5, tail: () => 0.3 };
const only = (source: string, extra: Params = {}): Params => ({ ...extra, mixer: { osc1: 7, osc2: 7, sub: 7, noise: 7, ...extra.mixer, [source]: 17 } });
/** Positions par demi-heure, de 7 à 17 (21 positions). */
const HALVES = Array.from({ length: 21 }, (_, index) => 7 + index / 2);
const FOUR = [7, 11, 14, 16];
const LFO_WAVES = ['tri', 'saw', 'ramp', 'sqr'];

// Passe 1 : sortie du Messenger seule (oscillateurs, filtre sur la scie, enveloppe d'ampli, LFO, glide).
const PASS1: Test[] = [
  { param: 'filter.cutoff', positions: POSITIONS, patch: (pos) => set('filter', 'cutoff', pos), note: LOW, hold: () => 1.5, tail: () => 0.3 },
  {
    param: 'filter.resonance',
    positions: POSITIONS,
    patch: (pos) => set('filter', 'resonance', pos, set('filter', 'cutoff', 12)),
    note: LOW,
    hold: () => 1.5,
    tail: () => 0.3,
  },
  {
    // Oscillateurs coupés : ce qui sort est le filtre qui oscille seul (seuil d'auto-oscillation).
    param: 'filter.resonance:self',
    positions: POSITIONS,
    patch: (pos) => set('filter', 'resonance', pos, set('filter', 'cutoff', 12, set('mixer', 'osc1', 7))),
    note: 60,
    hold: () => 1.5,
    tail: () => 0.3,
  },
  { param: 'osc.wave1', positions: POSITIONS, patch: (pos) => set('osc', 'wave1', pos), note: 48, hold: () => 1, tail: () => 0.2 },
  {
    param: 'osc.osc2_freq',
    positions: [7, 8.5, 10, 11, 11.5, 11.75, 12, 12.25, 12.5, 13, 14, 15.5, 17],
    patch: (pos) => set('osc', 'osc2_freq', pos, set('mixer', 'osc2', 17, set('mixer', 'osc1', 7))),
    note: 48,
    hold: () => 1,
    tail: () => 0.2,
  },
  { param: 'aenv.a', positions: TIMES, patch: (pos) => set('aenv', 'a', pos), note: 48, hold: (pos) => envTime(pos) + 0.5, tail: () => 0.3 },
  { param: 'aenv.d', positions: TIMES, patch: (pos) => set('aenv', 'd', pos, set('aenv', 's', 7)), note: 48, hold: (pos) => envTime(pos) + 0.5, tail: () => 0.3 },
  { param: 'aenv.r', positions: TIMES, patch: (pos) => set('aenv', 'r', pos), note: 48, hold: () => 0.6, tail: (pos) => envTime(pos) + 0.5 },
  {
    // LFO 1 vers la hauteur de l'oscillateur 2, seul entendu : vibrato dont on lit la période.
    param: 'lfo1.rate',
    positions: POSITIONS,
    patch: (pos) => set('lfo1', 'rate', pos, { ...set('mixer', 'osc2', 17, set('mixer', 'osc1', 7)), lfo1: { rate: pos, depth: 13, dest: 'osc2_freq', wave: 'tri' } }),
    note: 60,
    hold: lfoTime,
    tail: () => 0.3,
  },
  {
    // LFO 2 vers la hauteur, profondeur = molette à moitié.
    param: 'perf.lfo2_rate',
    positions: POSITIONS,
    patch: (pos) => ({ perf: { glide: 7, lfo2_rate: pos, lfo2_dest: ['pitch'], mod_wheel: 50, kb_octave: 0 } }),
    note: 60,
    hold: lfoTime,
    tail: () => 0.3,
  },
  {
    // Glide : Do3 puis Do4 lié (la deuxième touche avant le relâchement de la première), une octave à parcourir.
    param: 'perf.glide',
    positions: TIMES,
    patch: (pos) => ({ perf: { glide: pos, lfo2_dest: [], mod_wheel: 0, kb_octave: 0 } }),
    note: 48,
    to: 60,
    hold: (pos) => 1 + envTime(pos),
    tail: () => 0.3,
  },
  { param: 'aenv.s', positions: POSITIONS, patch: (pos) => set('aenv', 's', pos, set('aenv', 'd', 7)), note: 48, ...steady },
  { param: 'mixer.osc1', positions: POSITIONS, patch: (pos) => set('mixer', 'osc1', pos), note: 48, ...short },
  { param: 'mixer.sub', positions: POSITIONS, patch: (pos) => set('mixer', 'sub', pos, set('mixer', 'osc1', 7)), note: 48, ...short },
  { param: 'osc.sub_wave', positions: POSITIONS, patch: (pos) => set('osc', 'sub_wave', pos, only('sub')), note: 48, ...short },
  { param: 'mixer.noise', positions: POSITIONS, patch: (pos) => set('mixer', 'noise', pos, set('mixer', 'osc1', 7)), note: 48, ...short },
  { param: 'osc.wave2', positions: POSITIONS, patch: (pos) => set('osc', 'wave2', pos, only('osc2')), note: 48, ...short },
  { param: 'osc.tune', positions: POSITIONS, patch: (pos) => set('osc', 'tune', pos), note: 48, ...short },
  {
    // Profondeur du LFO 1 (vitesse fixe, vers la hauteur de l'oscillateur 2 seul) : écart du vibrato.
    param: 'lfo1.depth',
    positions: POSITIONS,
    patch: (pos) => ({ ...only('osc2'), lfo1: { rate: 14, depth: pos, dest: 'osc2_freq', wave: 'tri' } }),
    note: 60,
    hold: () => 3,
    tail: () => 0.3,
  },
  {
    // Molette (0 à 100 %) : profondeur du LFO 2 vers la hauteur, vitesse au milieu.
    param: 'perf.mod_wheel',
    positions: [0, 25, 50, 75, 100],
    patch: (pos) => ({ perf: { glide: 7, lfo2_rate: 12, lfo2_dest: ['pitch'], mod_wheel: pos, kb_octave: 0 } }),
    note: 60,
    hold: () => 3,
    tail: () => 0.3,
  },
  {
    // Coupure lue sur le filtre qui oscille seul (RESONANCE au maximum, oscillateurs coupés) : sa hauteur
    // est la coupure, à quelques cents près ; recoupe la mesure sur le bruit de la passe 2.
    param: 'filter.cutoff:self',
    positions: HALVES,
    patch: (pos) => ({ mixer: { osc1: 7 }, filter: { cutoff: pos, resonance: 17 } }),
    note: 60,
    ...short,
  },
  {
    // Niveau d'entrée du filtre (saturation de l'échelle) : scie plus ou moins forte, coupure et résonance à midi.
    param: 'mixer.osc1:drive',
    positions: POSITIONS,
    patch: (pos) => ({ mixer: { osc1: pos }, filter: { cutoff: 12, resonance: 12 } }),
    note: LOW,
    ...short,
  },
  {
    // Les trois sources à fond ensemble : jusqu'où le mixer pousse le filtre.
    param: 'mixer.all:drive',
    positions: [12, 14.5, 17],
    patch: (pos) => ({ mixer: { osc1: pos, osc2: pos, sub: pos, noise: 7 }, filter: { cutoff: 12, resonance: 12 } }),
    note: LOW,
    ...short,
  },
  {
    // FB/EXT IN sans rien dans EXT IN : réinjection du mixer (grain, saturation).
    param: 'filter.fb_ext:feedback',
    positions: POSITIONS,
    patch: (pos) => ({ filter: { cutoff: 12, fb_ext: pos } }),
    note: LOW,
    ...short,
  },
  // Pieds de l'oscillateur 1 (la « position » est le pied : 32, 16, 8, 4) : justesse des octaves.
  { param: 'osc.oct1', positions: [32, 16, 8, 4], patch: (pos) => set('osc', 'oct1', pos), note: 48, ...short },
  {
    // MOD AMOUNT en FM 1 → 2 : oscillateur 2 seul entendu, modulé par l'oscillateur 1 (indice de modulation).
    param: 'osc.mod_amount:fm',
    positions: POSITIONS,
    patch: (pos) => ({ ...only('osc2'), osc: { mod_dest: 'fm', mod_amount: pos } }),
    note: 48,
    ...short,
  },
  {
    // MOD AMOUNT en F ENV → OSC 2 FREQ, sustain de l'enveloppe au maximum : écart de hauteur constant.
    param: 'osc.mod_amount:fenv_osc2_freq',
    positions: POSITIONS,
    patch: (pos) => ({ ...only('osc2'), osc: { mod_dest: 'fenv_osc2_freq', mod_amount: pos }, fenv: { a: 7, d: 12, s: 17, r: 7 } }),
    note: 48,
    ...short,
  },
  {
    // SYNC 1→2 coupé puis en marche (0 / 1), oscillateur 2 seul à 2:00 : spectre synchronisé.
    param: 'osc.sync',
    positions: [0, 1],
    patch: (pos) => ({ ...only('osc2'), osc: { osc2_freq: 14, sync: pos === 1 } }),
    note: 48,
    ...short,
  },
  {
    // Formes du LFO 1 (0 triangle, 1 dent montante, 2 descendante, 3 carré) vers la hauteur de l'oscillateur 2.
    param: 'lfo1.wave',
    positions: [0, 1, 2, 3],
    patch: (pos) => ({ ...only('osc2'), lfo1: { rate: 12, depth: 14, dest: 'osc2_freq', wave: LFO_WAVES[pos] } }),
    note: 60,
    hold: () => 4,
    tail: () => 0.3,
  },
  {
    // Boucle de l'enveloppe d'ampli (A = D = position) : période d'un cycle.
    param: 'env.a_loop',
    positions: [9, 11, 13],
    patch: (pos) => ({ aenv: { a: pos, d: pos, s: 7, r: 7 }, env: { multi_trig: true, a_loop: true } }),
    note: 48,
    hold: () => 4,
    tail: () => 0.5,
  },
];

// Passe 2 : le filtre seul, nourri par un bruit blanc joué par l'ordinateur dans EXT IN (oscillateurs
// coupés, FB / EXT à 11, touche tenue pour ouvrir le VCA). Le spectre du bruit est plat : la courbe du
// filtre se lit directement, coupure, pente et résonance comprises.
const EXT = 11;
const ext = (filter: Params[string] = {}, extra: Params = {}): Params => ({
  ...extra,
  mixer: { osc1: 7, osc2: 7, sub: 7, noise: 7 },
  filter: { cutoff: 17, resonance: 7, eg_amount: 12, kb_tracking: false, res_bass: false, mode: 'lp4', fb_ext: EXT, ...filter },
});
const MODES = ['lp2', 'bp', 'hp'];
const fenvTest = (stage: string, sustain: number): Test => ({
  param: `fenv.${stage}`,
  positions: TIMES,
  patch: (pos) => ext({ cutoff: 7, eg_amount: 17 }, { fenv: { a: 7, d: 12, s: sustain, r: 7, [stage]: pos }, aenv: { a: 7, d: 12, s: 17, r: 15.5 } }),
  note: LOW,
  hold: (pos) => (stage === 'r' ? 0.8 : envTime(pos) + 0.5),
  tail: (pos) => (stage === 'r' ? envTime(pos) + 0.5 : 0.3),
});

const PASS2: Test[] = [
  { param: 'ext.reference', positions: [EXT], patch: () => ext(), note: LOW, ...steady },
  { param: 'ext.silence', positions: [7], patch: () => ext({ fb_ext: 7 }), note: LOW, ...steady },
  { param: 'filter.cutoff:lp4', positions: HALVES, patch: (pos) => ext({ cutoff: pos }), note: LOW, ...steady },
  ...MODES.map((mode): Test => ({ param: `filter.cutoff:${mode}`, positions: POSITIONS, patch: (pos) => ext({ cutoff: pos, mode }), note: LOW, ...steady })),
  { param: 'filter.resonance:lp4', positions: POSITIONS, patch: (pos) => ext({ cutoff: 12, resonance: pos }), note: LOW, ...steady },
  { param: 'filter.resonance:lp4+bass', positions: POSITIONS, patch: (pos) => ext({ cutoff: 12, resonance: pos, res_bass: true }), note: LOW, ...steady },
  ...MODES.map((mode): Test => ({ param: `filter.resonance:${mode}`, positions: FOUR, patch: (pos) => ext({ cutoff: 12, resonance: pos, mode }), note: LOW, ...steady })),
  {
    // Suivi du clavier : même coupure, quatre notes ; la « position » est la note jouée.
    param: 'filter.kb_tracking',
    positions: [36, 48, 60, 72],
    patch: () => ext({ cutoff: 11, kb_tracking: true }),
    note: (pos) => pos,
    ...steady,
  },
  {
    param: 'filter.eg_amount',
    positions: POSITIONS,
    patch: (pos) => ext({ cutoff: 10, eg_amount: pos }, { fenv: { a: 7, d: 12, s: 17, r: 7 } }),
    note: LOW,
    ...steady,
  },
  fenvTest('a', 17),
  fenvTest('d', 7),
  fenvTest('r', 17),
  {
    // Sustain de l'enveloppe de filtre : coupure tenue selon le niveau (EG AMOUNT au maximum, coupure fermée).
    param: 'fenv.s',
    positions: POSITIONS,
    patch: (pos) => ext({ cutoff: 7, eg_amount: 17 }, { fenv: { a: 7, d: 7, s: pos, r: 7 } }),
    note: LOW,
    ...steady,
  },
  {
    // OSC 2 → CUTOFF : l'oscillateur 2 (muet au mixer) module la coupure à fréquence audio ; bandes latérales.
    param: 'filter.osc2_cutoff',
    positions: POSITIONS,
    patch: (pos) => ext({ cutoff: 12, osc2_cutoff: pos }),
    note: 48,
    ...steady,
  },
  {
    // LFO 1 vers la coupure, vitesse fixe : amplitude du balayage selon DEPTH.
    param: 'lfo1.depth:cutoff',
    positions: POSITIONS,
    patch: (pos) => ext({ cutoff: 12 }, { lfo1: { rate: 12, depth: pos, dest: 'cutoff', wave: 'tri' } }),
    note: LOW,
    hold: () => 4,
    tail: () => 0.3,
  },
  { param: 'filter.fb_ext', positions: POSITIONS, patch: (pos) => ext({ fb_ext: pos }), note: LOW, ...steady },
];

/** Passes du protocole : 1 = Messenger seul, 2 = filtre par EXT IN (bruit blanc de l'ordinateur). */
export const PASSES = { 1: PASS1, 2: PASS2 } as const;
export type Pass = keyof typeof PASSES;

/** Réglages complets du test : base, puis le test. */
function patchOf(neutral: Params, extra: Params): Params {
  const merged = fullParams(neutral, BASE);
  for (const [section, values] of Object.entries(extra)) merged[section] = { ...merged[section], ...values };
  return merged;
}

const PATCH_GAP = 0.4; // temps laissé au synthé pour recevoir la façade (environ 80 messages) avant la note
const BEEP = 84;

/**
 * Plan complet : trois bips de repère (Do6, 0,1 s, toutes les 0,5 s ; le temps 0 est l'attaque du
 * premier), puis chaque test, position par position.
 * - `neutral` : valeurs neutres de la façade (schéma du Messenger).
 */
export function calibrationPlan(neutral: Params, pass: Pass = 1): CalibrationPlan {
  const events: TimedMidi[] = [];
  const measures: Measure[] = [];
  const sendPatch = (at: number, params: Params): void => {
    messengerMessages(params).forEach(([cc, value]: ControlChange, index) => events.push({ kind: 'cc', at: at + index * 0.002, cc, value }));
  };
  sendPatch(-1, patchOf(neutral, {}));
  for (let beep = 0; beep < 3; beep += 1) {
    events.push({ kind: 'on', at: beep * 0.5, note: BEEP }, { kind: 'off', at: beep * 0.5 + 0.1, note: BEEP });
  }
  let clock = 2;
  for (const test of PASSES[pass]) {
    for (const position of test.positions) {
      const note = typeof test.note === 'number' ? test.note : test.note(position);
      sendPatch(clock, patchOf(neutral, test.patch(position)));
      const start = clock + PATCH_GAP;
      const release = start + test.hold(position);
      events.push({ kind: 'on', at: start, note });
      if (test.to !== undefined) {
        const second = start + 1;
        events.push({ kind: 'on', at: second, note: test.to }, { kind: 'off', at: second + 0.05, note }, { kind: 'off', at: release, note: test.to });
      } else {
        events.push({ kind: 'off', at: release, note });
      }
      const end = release + test.tail(position);
      measures.push({ param: test.param, position, note, ...(test.to !== undefined ? { to: test.to } : {}), start: round(start), release: round(release), end: round(end) });
      clock = end;
    }
  }
  const shifted = events.map((event) => ({ ...event, at: round(event.at + 1) })).sort((left, right) => left.at - right.at);
  // Temps des événements comptés depuis le début de l'envoi (façade initiale 1 s avant le premier bip) ;
  // temps des mesures comptés depuis le premier bip.
  return { version: PLAN_VERSION, pass, events: shifted, measures, duration: round(clock + 1) };
}

const round = (seconds: number): number => Math.round(seconds * 1000) / 1000;
