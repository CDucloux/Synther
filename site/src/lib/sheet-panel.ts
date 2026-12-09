// Réglages d'une fiche son à recopier sur la façade : seulement ce que la fiche règle (les valeurs
// différentes du neutre du schéma `template/schema/<machine>.yaml`, comme le noir des fiches PDF),
// rangés par section, avec le nom du panneau (en anglais, tel qu'écrit sur la machine) et la valeur
// dans la notation du dépôt (heures d'horloge pour le Messenger, valeurs écran pour le XD).

import type { Machine, Params } from './sheet-sound';

/** Schéma d'une machine : options des sélecteurs et, pour chaque réglage, valeur neutre, type, liste d'options. */
export interface MachineSchema {
  options: Record<string, [string | number, string][]>;
  params: Record<string, Record<string, { default: unknown; type?: string; options?: string }>>;
}

export interface PanelSection {
  title: string;
  rows: { label: string; value: string }[];
}

/** Nom de chaque section et de chaque réglage sur la façade. */
export const LABELS: Record<Machine, Record<string, [string, Record<string, string>]>> = {
  messenger: {
    lfo1: ['LFO 1', { rate: 'RATE', depth: 'DEPTH', wave: 'WAVESHAPE', dest: 'DESTINATION', sync: 'SYNC', kb_reset: 'KB RESET' }],
    osc: [
      'OSCILLATORS',
      { oct1: 'OCTAVE 1', oct2: 'OCTAVE 2', tune: 'TUNE', sub_wave: 'SUB WAVE', wave1: 'WAVESHAPE 1', wave2: 'WAVESHAPE 2', osc2_freq: 'OSC 2 FREQ', mod_amount: 'MOD AMOUNT', mod_dest: 'MOD DESTINATION', sync: 'SYNC 1->2' },
    ],
    mixer: ['MIXER', { osc1: 'OSC 1', osc2: 'OSC 2', sub: 'SUB OSC', noise: 'NOISE' }],
    filter: ['FILTER', { fb_ext: 'FB/EXT IN', cutoff: 'CUTOFF', eg_amount: 'EG AMOUNT', osc2_cutoff: 'OSC 2 → CUTOFF', resonance: 'RESONANCE', res_bass: 'RES BASS', kb_tracking: 'KB TRACKING', mode: 'MODE' }],
    fenv: ['FILTER ENVELOPE', { a: 'ATTACK', d: 'DECAY', s: 'SUSTAIN', r: 'RELEASE' }],
    aenv: ['AMP ENVELOPE', { a: 'ATTACK', d: 'DECAY', s: 'SUSTAIN', r: 'RELEASE' }],
    env: ['ENVELOPES', { multi_trig: 'MULTI-TRIG', f_vel: 'F ENV VEL', f_loop: 'F ENV LOOP', a_vel: 'A ENV VEL', a_loop: 'A ENV LOOP' }],
    perf: ['PERFORMANCE', { glide: 'GLIDE', lfo2_rate: 'LFO 2 RATE', lfo2_dest: 'LFO 2 DESTINATION', mod_wheel: 'MOD', kb_octave: 'KB OCTAVE' }],
  },
  'minilogue-xd': {
    voice: ['VOICE', { mode: 'VOICE MODE', depth: 'V.M. DEPTH', depth_label: 'V.M. DEPTH', portamento: 'PORTAMENTO', octave: 'OCTAVE', tempo: 'TEMPO' }],
    vco1: ['VCO 1', { wave: 'WAVE', octave: 'OCTAVE', pitch: 'PITCH', shape: 'SHAPE' }],
    vco2: ['VCO 2', { wave: 'WAVE', octave: 'OCTAVE', pitch: 'PITCH', shape: 'SHAPE', sync: 'SYNC', ring: 'RING', cross_mod: 'CROSS MOD DEPTH' }],
    multi: ['MULTI ENGINE', { engine: 'ENGINE', type: 'TYPE', shape: 'SHAPE' }],
    mixer: ['MIXER', { vco1: 'VCO 1', vco2: 'VCO 2', multi: 'MULTI' }],
    filter: ['FILTER', { cutoff: 'CUTOFF', resonance: 'RESONANCE', drive: 'DRIVE', keytrack: 'KEYTRACK' }],
    amp_eg: ['AMP EG', { a: 'ATTACK', d: 'DECAY', s: 'SUSTAIN', r: 'RELEASE' }],
    eg: ['EG', { a: 'ATTACK', d: 'DECAY', int: 'EG INT', target: 'TARGET' }],
    lfo: ['LFO', { wave: 'WAVE', mode: 'MODE', rate: 'RATE', rate_label: 'RATE', int: 'INT', target: 'TARGET' }],
    mod_fx: ['MOD FX', { on: '', type: 'TYPE', subtype: 'SUB TYPE', time: 'TIME', depth: 'DEPTH' }],
    reverb: ['REVERB', { on: '', type: 'TYPE', time: 'TIME', depth: 'DEPTH' }],
    delay: ['DELAY', { on: '', type: 'TYPE', time: 'TIME', depth: 'DEPTH' }],
  },
};

/** Position d'horloge en « 12:30 ». */
export function clockText(position: number): string {
  const hours = Math.floor(position);
  const minutes = Math.round((position - hours) * 60);
  const shown = hours > 12 ? hours - 12 : hours;
  return `${shown}:${String(minutes).padStart(2, '0')}`;
}

/** Réglages affichés en pourcentage, et ceux qui portent un signe. */
const PERCENT = ['eg.int', 'mod_fx.depth', 'reverb.depth', 'delay.depth', 'perf.mod_wheel'];
const SIGNED = ['eg.int', 'lfo.int', 'vco1.pitch', 'vco2.pitch', 'perf.kb_octave', 'voice.octave'];

export function show(value: unknown, type: string | undefined, options: [string | number, string][] | undefined, path: string): string {
  if (Array.isArray(value)) return value.map((item) => show(item, undefined, options, path)).join(', ');
  if (typeof value === 'boolean') return value ? 'ON' : 'OFF';
  const option = options?.find(([id]) => String(id) === String(value));
  if (option) return option[1];
  if (type === 'clock') return clockText(Number(value));
  const sign = SIGNED.includes(path) && Number(value) > 0 ? '+' : '';
  const unit = PERCENT.includes(path) ? ' %' : path.endsWith('.pitch') ? ' C' : '';
  return `${sign}${String(value)}${unit}`;
}

/** Geste à la main : nom du potard sur la façade et trajet (« CUTOFF », « 11:00 → 2:00 → 11:00 »). */
export function rideRow(machine: Machine, schema: MachineSchema, control: string, path: number[]): PanelSection['rows'][number] {
  const [section, key] = control.split('.');
  const [title, names] = LABELS[machine][section] ?? [section, {}];
  const name = names[key] ?? key.toUpperCase();
  const label = ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'].includes(name) ? `${title} ${name}` : name;
  const spec = schema.params[section]?.[key];
  return { label, value: path.map((value) => show(value, spec?.type, undefined, control)).join(' → ') };
}

/** Les sections de la façade réglées par la fiche, dans l'ordre du panneau. */
export function panelSections(machine: Machine, schema: MachineSchema, params: Params): PanelSection[] {
  const sections: PanelSection[] = [];
  for (const [section, [title, names]] of Object.entries(LABELS[machine])) {
    const given = params[section] ?? {};
    const rows: PanelSection['rows'] = [];
    for (const [key, label] of Object.entries(names)) {
      if (!(key in given)) continue;
      const spec = schema.params[section]?.[key];
      const value = given[key];
      if (spec && JSON.stringify(spec.default) === JSON.stringify(value)) continue;
      if (key === 'depth' && section === 'voice' && 'depth_label' in given) continue;
      rows.push({ label, value: show(value, spec?.type, spec?.options ? schema.options[spec.options] : undefined, `${section}.${key}`) });
    }
    if (rows.length) sections.push({ title, rows });
  }
  return sections;
}
