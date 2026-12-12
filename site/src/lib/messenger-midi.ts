// Réglages d'une fiche Moog Messenger traduits en messages MIDI (Control Change), d'après le tableau
// « MIDI CC » du manuel (Messenger User Manual, p. 35 à 37). Calcul pur : la carte les envoie au synthé
// par Web MIDI (`midi-out.ts`).
// Potards : position en heures d'horloge (7 = MIN, 17 = MAX) → 0 à 16383, en deux messages (MSB puis
// LSB, MIDI 14 bits). Sélecteurs et interrupteurs : un message 7 bits, au milieu de la plage du manuel.
// Non transmis (pas de CC au manuel, ou hors du son) : SETTINGS et CONFIG (Glide Config…), modulations
// Quick Assign, notes de la séquence, volume général.

import type { MachineSchema } from './sheet-panel';
import type { TimedMidi } from './midi-out';
import type { Params, SheetStep } from './sheet-sound';

/** Un message MIDI de canal sans l'octet d'état : numéro de CC et valeur 0 à 127. */
export type ControlChange = [number, number];

/** Potards : réglage → [CC du MSB, CC du LSB] (manuel p. 35-36). */
const KNOBS: Record<string, [number, number]> = {
  'perf.glide': [5, 37],
  'lfo1.rate': [3, 35],
  'lfo1.depth': [4, 36],
  'mixer.noise': [8, 40],
  'osc.wave1': [9, 41],
  'osc.tune': [10, 42],
  'osc.osc2_freq': [12, 44],
  'osc.mod_amount': [13, 45],
  'osc.wave2': [14, 46],
  'mixer.osc1': [15, 47],
  'mixer.osc2': [16, 48],
  'mixer.sub': [17, 49],
  'filter.fb_ext': [18, 50],
  'filter.cutoff': [19, 51],
  'filter.osc2_cutoff': [20, 52],
  'filter.resonance': [21, 53],
  'filter.eg_amount': [22, 54],
  'fenv.a': [23, 55],
  'fenv.d': [24, 56],
  'fenv.s': [25, 57],
  'fenv.r': [26, 58],
  'perf.lfo2_rate': [27, 59],
  'aenv.a': [28, 60],
  'aenv.d': [29, 61],
  'aenv.s': [30, 62],
  'aenv.r': [31, 63],
};

/** Interrupteurs : réglage → CC (0-63 = OFF, 64-127 = ON ; manuel p. 36-37). */
const SWITCHES: Record<string, number> = {
  'osc.sync': 77,
  'filter.res_bass': 79,
  'env.f_vel': 80,
  'env.a_vel': 81,
  'lfo1.kb_reset': 93,
  'lfo1.sync': 102,
  'env.f_loop': 112,
  'env.a_loop': 113,
  'env.multi_trig': 114,
};

/** Sélecteurs : réglage → CC et valeur de chaque position (milieu de la plage du manuel). */
const SELECTORS: Record<string, [number, Record<string, number>]> = {
  'osc.oct1': [75, { 4: 16, 8: 48, 16: 80, 32: 112 }],
  'osc.oct2': [76, { 4: 16, 8: 48, 16: 80, 32: 112 }],
  'osc.mod_dest': [72, { fm: 16, fenv_osc2_freq: 48, fenv_osc2_wave: 80, fenv_sub_wave: 112 }],
  'lfo1.wave': [83, { tri: 16, saw: 48, ramp: 80, sqr: 112 }],
  'lfo1.dest': [85, { cutoff: 0, osc2_freq: 32, osc1_wave: 64, sub_wave: 96 }],
  'filter.mode': [109, { lp4: 16, lp2: 48, bp: 80, hp: 112 }],
  // Le bouton KB TRACKING passe de 0 à 1:1 (2/3 seulement par MIDI ou [KB ASSIGN]).
  'filter.kb_tracking': [78, { false: 0, true: 105 }],
  'perf.kb_octave': [89, { '-2': 12, '-1': 38, 0: 63, 1: 88, 2: 114 }],
};

/** LFO 2 : une destination = un interrupteur (manuel p. 37). */
const LFO2: Record<string, number> = { pitch: 116, cutoff: 117, amp: 118 };

const MAX14 = 16383;

/** Valeur 14 bits en deux messages, MSB puis LSB. */
function fine(msb: number, lsb: number, value: number): ControlChange[] {
  const clamped = Math.round(Math.min(MAX14, Math.max(0, value)));
  return [
    [msb, clamped >> 7],
    [lsb, clamped & 127],
  ];
}

/** Position d'horloge (7 à 17) → 0 à 16383. */
export function clockTo14(position: number): number {
  return ((position - 7) / 10) * MAX14;
}

/** Valeurs neutres de toute la façade (schéma de la machine). */
export function neutralParams(schema: MachineSchema): Params {
  const neutral: Params = {};
  for (const [section, specs] of Object.entries(schema.params)) {
    neutral[section] = {};
    for (const [key, spec] of Object.entries(specs)) neutral[section][key] = spec.default;
  }
  return neutral;
}

/** Réglages complets : valeurs neutres recouvertes par celles de la fiche. */
export function fullParams(neutral: Params, params: Params): Params {
  const full: Params = {};
  for (const [section, values] of Object.entries(neutral)) full[section] = { ...values, ...params[section] };
  return full;
}

/**
 * Messages qui règlent le Messenger comme la fiche : sélecteurs et interrupteurs d'abord, puis les potards,
 * puis le tempo de la séquence (CC 2/34, 30 à 300 BPM) si la fiche en a une.
 * - `params` : réglages complets (`fullParams`).
 */
export function messengerMessages(params: Params, tempo?: number): ControlChange[] {
  const value = (path: string): unknown => {
    const [section, key] = path.split('.');
    return params[section]?.[key];
  };
  const messages: ControlChange[] = [];
  for (const [path, [cc, positions]] of Object.entries(SELECTORS)) {
    const position = positions[String(value(path))];
    if (position !== undefined) messages.push([cc, position]);
  }
  for (const [path, cc] of Object.entries(SWITCHES)) messages.push([cc, value(path) === true ? 127 : 0]);
  const lfo2 = (value('perf.lfo2_dest') as string[] | undefined) ?? [];
  for (const [dest, cc] of Object.entries(LFO2)) messages.push([cc, lfo2.includes(dest) ? 127 : 0]);
  messages.push([71, Math.round(((Number(value('osc.sub_wave') ?? 7) - 7) / 10) * 127)]);
  for (const [path, [msb, lsb]] of Object.entries(KNOBS)) {
    const position = Number(value(path));
    if (Number.isFinite(position)) messages.push(...fine(msb, lsb, clockTo14(position)));
  }
  messages.push(...fine(1, 33, (Number(value('perf.mod_wheel') ?? 0) / 100) * MAX14));
  if (tempo) messages.push(...fine(2, 34, ((tempo - 30) / 270) * MAX14));
  return messages;
}

/** Un message reçu du Messenger, lisible : canal, nom du réglage sur le panneau, valeur. */
export interface Incoming {
  channel: number;
  label: string;
  value: string;
}

const KNOB_BY_CC = new Map<number, [string, 'msb' | 'lsb']>(
  Object.entries(KNOBS).flatMap(([path, [msb, lsb]]) => [
    [msb, [path, 'msb']],
    [lsb, [path, 'lsb']],
  ]),
);
const SWITCH_BY_CC = new Map(Object.entries(SWITCHES).map(([path, cc]) => [cc, path]));
const SELECTOR_BY_CC = new Map(Object.entries(SELECTORS).map(([path, [cc, positions]]) => [cc, [path, positions] as const]));
const LFO2_BY_CC = new Map(Object.entries(LFO2).map(([dest, cc]) => [cc, dest]));
const EXTRA: Record<number, string> = { 1: 'MOD', 2: 'TEMPO', 7: 'VOLUME', 64: 'SUSTAIN', 71: 'SUB WAVE', 73: 'HOLD', 123: 'ALL NOTES OFF' };

/** Position d'horloge en « 12:30 ». */
function clock(position: number): string {
  const hours = Math.floor(position);
  const minutes = Math.round((position - hours) * 12) * 5;
  return `${hours > 12 ? hours - 12 : hours}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * Décodeur des messages du Messenger (notes, CC 7 et 14 bits). Garde le dernier MSB de chaque potard
 * pour lui ajouter son LSB. `labelOf` donne le nom du panneau d'un réglage (« filter.cutoff » → CUTOFF),
 * `noteName` le nom d'une note MIDI dans la langue de la page.
 */
export function incomingDecoder(labelOf: (path: string) => string, noteName: (midi: number) => string): (data: Uint8Array) => Incoming | null {
  const msbs = new Map<string, number>();
  return (data) => {
    const [status, first, second] = data;
    const kind = status & 0xf0;
    const channel = (status & 0x0f) + 1;
    if (kind === 0x90 || kind === 0x80) {
      const on = kind === 0x90 && second > 0;
      return { channel, label: on ? 'NOTE ON' : 'NOTE OFF', value: `${noteName(first)}${on ? ` · ${second}` : ''}` };
    }
    if (kind === 0xe0) return { channel, label: 'PITCH', value: String(((second << 7) | first) - 8192) };
    if (kind === 0xd0) return { channel, label: 'AFTERTOUCH', value: String(first) };
    if (kind === 0xc0) return { channel, label: 'PROGRAM', value: String(first + 1) };
    if (kind !== 0xb0) return null;
    const knob = KNOB_BY_CC.get(first);
    if (knob) {
      const [path, part] = knob;
      if (part === 'msb') msbs.set(path, second);
      const raw = ((msbs.get(path) ?? 0) << 7) | (part === 'lsb' ? second : 0);
      return { channel, label: labelOf(path), value: clock(7 + (raw / MAX14) * 10) };
    }
    const toggle = SWITCH_BY_CC.get(first);
    if (toggle) return { channel, label: labelOf(toggle), value: second >= 64 ? 'ON' : 'OFF' };
    const selector = SELECTOR_BY_CC.get(first);
    if (selector) {
      const [path, positions] = selector;
      // Position la plus proche de la valeur reçue (les plages du manuel entourent ces valeurs).
      const [option] = Object.entries(positions).reduce((best, entry) => (Math.abs(entry[1] - second) < Math.abs(best[1] - second) ? entry : best));
      return { channel, label: labelOf(path), value: option };
    }
    const lfo2 = LFO2_BY_CC.get(first);
    if (lfo2) return { channel, label: `LFO 2 → ${lfo2.toUpperCase()}`, value: second >= 64 ? 'ON' : 'OFF' };
    return { channel, label: EXTRA[first] ?? `CC ${first}`, value: String(second) };
  };
}

/** Geste à la main d'une fiche (`sequence.ride`) : un potard et ses positions réparties sur la grille. */
export interface RidePath {
  control: string;
  path: number[];
}

/**
 * Notes d'une grille de fiche en messages MIDI datés (un tour de boucle), pour que le Messenger la joue :
 * note la plus haute d'un accord (synthé monophonique), liaisons `_` et notes tenues `~` sans nouvelle
 * attaque, gate de la fiche (à 100 % les notes se chevauchent : jeu lié, glide en mode legato), potards
 * « à la main » envoyés à chaque pas (CC 14 bits, position interpolée comme sur le site).
 * Rend les événements et la durée du tour en secondes.
 */
export function gridEvents(steps: SheetStep[], stepSeconds: number, gate: number, rides: RidePath[] = []): { events: TimedMidi[]; loop: number } {
  const events: TimedMidi[] = [];
  const total = steps.reduce((sum, step) => sum + step.length, 0);
  let position = 0;
  let sounding: { note: number; end: number } | null = null;
  const release = (): void => {
    if (sounding) events.push({ kind: 'off', at: sounding.end, note: sounding.note });
    sounding = null;
  };
  steps.forEach((step, index) => {
    const at = position * stepSeconds;
    const note = step.notes.length ? Math.max(...step.notes) : undefined;
    const tiedNext = Boolean(steps[(index + 1) % steps.length].held[0]) && index + 1 < steps.length;
    // Fin de la note : gate de la fiche sur le dernier pas ; à 100 %, juste après l'attaque suivante.
    const end = (position + step.length - 1 + Math.min(gate, 1)) * stepSeconds + (gate >= 1 ? 0.002 : 0);
    if (note !== undefined && step.held[0] && sounding) {
      sounding.end = end;
    } else if (note !== undefined) {
      if (sounding && gate < 1) release();
      events.push({ kind: 'on', at, note });
      if (sounding) release();
      sounding = { note, end };
    } else {
      release();
    }
    if (!tiedNext) release();
    for (const ride of rides) {
      const [msb, lsb] = KNOBS[ride.control] ?? [];
      if (msb === undefined || ride.path.length === 0) continue;
      for (let offset = 0; offset < step.length; offset++) {
        const along = ((position + offset) / total) * (ride.path.length - 1);
        const low = Math.floor(along);
        const value = ride.path[low] + (ride.path[Math.min(low + 1, ride.path.length - 1)] - ride.path[low]) * (along - low);
        for (const [cc, data] of fine(msb, lsb, clockTo14(value))) events.push({ kind: 'cc', at: (position + offset) * stepSeconds, cc, value: data });
      }
    }
    position += step.length;
  });
  release();
  // Ordre d'envoi : par date ; à date égale, le relâchement d'une note passe avant l'attaque suivante
  // sauf en jeu lié (gate 100 %), où le relâchement a été décalé juste après.
  events.sort((left, right) => left.at - right.at || (left.kind === 'off' ? -1 : right.kind === 'off' ? 1 : 0));
  return { events, loop: total * stepSeconds };
}
