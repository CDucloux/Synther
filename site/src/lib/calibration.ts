// Plan de calibration du Moog Messenger piloté par MIDI (protocole de knowledge/calibration/README.md) :
// le site place un seul réglage à la fois sur des positions exactes, joue la note de test, et l'utilisateur
// enregistre la sortie AUDIO OUT d'une traite. Le plan est déterministe : chaque mesure a son début et sa
// fin, à la milliseconde, comptés depuis le premier des trois bips de repère ; l'analyse découpe
// l'enregistrement avec ces temps (plan exporté dans knowledge/calibration/messenger-plan.json).
// Calcul pur, sans navigateur.

import { fullParams, messengerMessages, type ControlChange } from './messenger-midi';
import type { TimedMidi } from './midi-out';
import type { Params } from './sheet-sound';

/** Version du plan : à changer à chaque modification, l'analyse la vérifie. */
export const PLAN_VERSION = 1;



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
  events: TimedMidi[];
  measures: Measure[];
  /** Durée totale en secondes. */
  duration: number;
}

/** Positions du protocole, en heures d'horloge (7 = MIN, 17 = MAX). */
export const POSITIONS = [7, 8.5, 10, 11, 12, 13, 14, 15.5, 17];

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
  note: number;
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

const TESTS: Test[] = [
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
  { param: 'aenv.a', positions: POSITIONS, patch: (pos) => set('aenv', 'a', pos), note: 48, hold: (pos) => envTime(pos) + 0.5, tail: () => 0.3 },
  { param: 'aenv.d', positions: POSITIONS, patch: (pos) => set('aenv', 'd', pos, set('aenv', 's', 7)), note: 48, hold: (pos) => envTime(pos) + 0.5, tail: () => 0.3 },
  { param: 'aenv.r', positions: POSITIONS, patch: (pos) => set('aenv', 'r', pos), note: 48, hold: () => 0.6, tail: (pos) => envTime(pos) + 0.5 },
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
    positions: POSITIONS,
    patch: (pos) => ({ perf: { glide: pos, lfo2_dest: [], mod_wheel: 0, kb_octave: 0 } }),
    note: 48,
    to: 60,
    hold: (pos) => 1 + envTime(pos),
    tail: () => 0.3,
  },
];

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
export function calibrationPlan(neutral: Params): CalibrationPlan {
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
  for (const test of TESTS) {
    for (const position of test.positions) {
      sendPatch(clock, patchOf(neutral, test.patch(position)));
      const start = clock + PATCH_GAP;
      const release = start + test.hold(position);
      events.push({ kind: 'on', at: start, note: test.note });
      if (test.to !== undefined) {
        const second = start + 1;
        events.push({ kind: 'on', at: second, note: test.to }, { kind: 'off', at: second + 0.05, note: test.note }, { kind: 'off', at: release, note: test.to });
      } else {
        events.push({ kind: 'off', at: release, note: test.note });
      }
      const end = release + test.tail(position);
      measures.push({ param: test.param, position, note: test.note, ...(test.to !== undefined ? { to: test.to } : {}), start: round(start), release: round(release), end: round(end) });
      clock = end;
    }
  }
  const shifted = events.map((event) => ({ ...event, at: round(event.at + 1) })).sort((left, right) => left.at - right.at);
  // Temps des événements comptés depuis le début de l'envoi (façade initiale 1 s avant le premier bip) ;
  // temps des mesures comptés depuis le premier bip.
  return { version: PLAN_VERSION, events: shifted, measures, duration: round(clock + 1) };
}

const round = (seconds: number): number => Math.round(seconds * 1000) / 1000;
