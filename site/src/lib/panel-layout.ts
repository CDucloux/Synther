// Disposition de la vraie façade de chaque synthé, pour la façade modifiable des fiches (calcul pur, aucune
// interface). Ordre et regroupement d'après les schémas des manuels : Messenger p. 6 (« Messenger overview » :
// LFO 1 | OSCILLATORS | MIXER | FILTER | ENVELOPES | OUTPUT, puis la bande du bas et le contrôleur main
// gauche), minilogue xd p. 5 (« Front panel controls » : MASTER | VOICE MODE | VCO 1/VCO 2/MULTI ENGINE |
// MIXER | FILTER | AMP EG/EG/LFO | EFFECTS, écran, PROGRAM/VALUE, boutons 1 à 16, joystick). Mêmes
// regroupements que les fiches PDF (template/messenger.typ, template/minilogue-xd.typ).
// Une case = une commande du panneau ; `path` renvoie au réglage de la fiche (« section.réglage »). Une case
// sans `path` est dessinée pour la ressemblance (MASTER, VOLUME, boutons de programme) et ne règle rien.

import type { Machine } from './sheet-sound';

export type PanelCell =
  /** Potard ; `big` = le gros CUTOFF du Messenger. */
  | { kind: 'knob'; path?: string; label: string; big?: boolean; bipolar?: boolean }
  /** Sélecteur du Messenger : bouton ▲▼ et colonne de LED. */
  | { kind: 'select'; path: string; label: string }
  /** Levier du minilogue xd (deux ou trois positions, une option par position). */
  | { kind: 'lever'; path: string; label: string }
  /** Bouton à LED (Messenger : SYNC, KB TRACKING…). `note` = mention entre crochets au-dessus. */
  | { kind: 'button'; path?: string; label: string; note?: string }
  /** Écran (type du MULTI ENGINE, écran principal). */
  | { kind: 'screen'; path?: string; label: string; wide?: boolean }
  /** Nom d'une rangée (« FILTER ENVELOPE »), numéro d'oscillateur, ou case vide. */
  | { kind: 'row'; label: string }
  | { kind: 'gap' }
  /** Sélecteur des effets du minilogue xd : un levier DEL / REV / MOD choisit l'effet que règlent les potards. */
  | { kind: 'fx-select' }
  | { kind: 'fx-knob'; key: 'time' | 'depth'; label: string }
  | { kind: 'fx-on' };

export interface PanelSection {
  title: string;
  /** Colonnes de la grille ; les cases se rangent ligne par ligne. */
  cols: number;
  cells: (PanelCell & { span?: number; rows?: number })[];
}

export interface PanelLayout {
  /** Bande principale (de gauche à droite), puis bande du bas. */
  top: PanelSection[];
  bottom: PanelSection[];
  /** Nom écrit sur la façade. */
  brand: string;
  /** Nombre de boutons de programme ou de pas en bas du panneau. */
  pads: number;
}

const knob = (path: string, label: string, extra: { big?: boolean; bipolar?: boolean } = {}): PanelCell => ({ kind: 'knob', path, label, ...extra });
const select = (path: string, label: string): PanelCell => ({ kind: 'select', path, label });
const lever = (path: string, label: string): PanelCell => ({ kind: 'lever', path, label });
const button = (path: string, label: string, note?: string): PanelCell => ({ kind: 'button', path, label, note });
const row = (label: string): PanelCell => ({ kind: 'row', label });
const gap: PanelCell = { kind: 'gap' };

const MESSENGER: PanelLayout = {
  brand: 'moog',
  pads: 16,
  top: [
    {
      title: 'LFO 1',
      cols: 2,
      cells: [knob('lfo1.rate', 'RATE'), select('lfo1.wave', 'WAVESHAPE'), knob('lfo1.depth', 'DEPTH', { bipolar: true }), select('lfo1.dest', 'DESTINATION'), button('lfo1.sync', 'SYNC'), button('lfo1.kb_reset', 'KB RESET', 'LFO 1 ASSIGN')],
    },
    {
      title: 'OSCILLATORS',
      cols: 5,
      cells: [
        select('osc.oct1', 'OCTAVE'), row('1'), knob('osc.tune', 'TUNE', { bipolar: true }), knob('osc.sub_wave', 'SUB WAVE'), knob('osc.wave1', 'WAVESHAPE'),
        select('osc.oct2', 'OCTAVE'), row('2'), knob('osc.osc2_freq', 'OSC 2 FREQ', { bipolar: true }), knob('osc.mod_amount', 'MOD AMOUNT', { bipolar: true }), knob('osc.wave2', 'WAVESHAPE'),
        gap, gap, button('osc.sync', 'SYNC 1→2'), { ...select('osc.mod_dest', 'MOD DESTINATION'), span: 2 },
      ],
    },
    { title: 'MIXER', cols: 2, cells: [knob('mixer.osc1', 'OSC 1'), knob('mixer.sub', 'SUB OSC'), knob('mixer.osc2', 'OSC 2'), knob('mixer.noise', 'NOISE')] },
    {
      title: 'FILTER',
      cols: 3,
      cells: [
        knob('filter.fb_ext', 'FB / EXT IN'), { ...knob('filter.cutoff', 'CUTOFF', { big: true }), rows: 2 }, knob('filter.eg_amount', 'EG AMOUNT', { bipolar: true }),
        knob('filter.osc2_cutoff', 'OSC 2 → CUTOFF'), knob('filter.resonance', 'RESONANCE'),
        button('filter.kb_tracking', 'KB TRACKING', 'KB ASSIGN'), select('filter.mode', 'MODE'), button('filter.res_bass', 'RES BASS'),
      ],
    },
    {
      title: 'ENVELOPES',
      cols: 5,
      cells: [
        row('FILTER ENVELOPE'), knob('fenv.a', 'ATTACK'), knob('fenv.d', 'DECAY'), knob('fenv.s', 'SUSTAIN'), knob('fenv.r', 'RELEASE'),
        row('AMPLIFIER ENVELOPE'), knob('aenv.a', 'ATTACK'), knob('aenv.d', 'DECAY'), knob('aenv.s', 'SUSTAIN'), knob('aenv.r', 'RELEASE'),
        button('env.multi_trig', 'MULTI-TRIG'), button('env.f_vel', 'F ENV VEL'), button('env.f_loop', 'F ENV LOOP', 'F ENV ASSIGN'), button('env.a_vel', 'A ENV VEL'), button('env.a_loop', 'A ENV LOOP', 'A ENV ASSIGN'),
      ],
    },
    { title: 'OUTPUT', cols: 1, cells: [{ kind: 'knob', label: 'VOLUME' }] },
  ],
  bottom: [
    { title: 'LEFT-HAND CONTROLLER', cols: 2, cells: [knob('perf.glide', 'GLIDE'), knob('perf.lfo2_rate', 'LFO 2 RATE')] },
    { title: '', cols: 1, cells: [{ kind: 'screen', label: 'PGM' }] },
  ],
};

const XD: PanelLayout = {
  brand: 'minilogue xd',
  pads: 16,
  top: [
    {
      title: 'MASTER',
      cols: 2,
      cells: [{ kind: 'knob', label: 'MASTER' }, lever('voice.octave', 'OCTAVE'), knob('voice.tempo', 'TEMPO'), knob('voice.portamento', 'PORTAMENTO')],
    },
    { title: 'VOICE MODE', cols: 1, cells: [knob('voice.depth', 'V.M. DEPTH'), lever('voice.mode', 'TYPE')] },
    {
      title: 'VCO 1 · VCO 2 · MULTI ENGINE',
      cols: 6,
      cells: [
        row('VCO 1'), lever('vco1.wave', 'WAVE'), lever('vco1.octave', 'OCTAVE'), knob('vco1.pitch', 'PITCH', { bipolar: true }), knob('vco1.shape', 'SHAPE'), gap,
        row('VCO 2'), lever('vco2.wave', 'WAVE'), lever('vco2.octave', 'OCTAVE'), knob('vco2.pitch', 'PITCH', { bipolar: true }), knob('vco2.shape', 'SHAPE'), knob('vco2.cross_mod', 'CROSS MOD'),
        row('MULTI ENGINE'), lever('multi.engine', 'ENGINE'), { kind: 'screen', path: 'multi.type', label: 'TYPE', span: 2 }, knob('multi.shape', 'SHAPE'), { ...lever('vco2.sync', 'SYNC') },
        gap, gap, gap, gap, gap, lever('vco2.ring', 'RING'),
      ],
    },
    { title: 'MIXER', cols: 1, cells: [knob('mixer.vco1', 'VCO 1'), knob('mixer.vco2', 'VCO 2'), knob('mixer.multi', 'MULTI')] },
    {
      title: 'FILTER',
      cols: 2,
      cells: [{ ...knob('filter.cutoff', 'CUTOFF'), span: 2 }, { ...knob('filter.resonance', 'RESONANCE'), span: 2 }, lever('filter.drive', 'DRIVE'), lever('filter.keytrack', 'KEYTRACK')],
    },
    {
      title: 'AMP EG · EG · LFO',
      cols: 6,
      cells: [
        row('AMP EG'), knob('amp_eg.a', 'ATTACK'), knob('amp_eg.d', 'DECAY'), knob('amp_eg.s', 'SUSTAIN'), knob('amp_eg.r', 'RELEASE'), gap,
        row('EG'), knob('eg.a', 'ATTACK'), knob('eg.d', 'DECAY'), knob('eg.int', 'EG INT', { bipolar: true }), lever('eg.target', 'TARGET'), gap,
        row('LFO'), lever('lfo.wave', 'WAVE'), lever('lfo.mode', 'MODE'), knob('lfo.rate', 'RATE'), knob('lfo.int', 'INT', { bipolar: true }), lever('lfo.target', 'TARGET'),
      ],
    },
    { title: 'EFFECTS', cols: 2, cells: [{ kind: 'fx-select' }, { kind: 'fx-on' }, { kind: 'fx-knob', key: 'time', label: 'TIME' }, { kind: 'fx-knob', key: 'depth', label: 'DEPTH' }] },
  ],
  bottom: [
    { title: '', cols: 2, cells: [{ kind: 'screen', label: 'PROGRAM', wide: true }, { kind: 'knob', label: 'PROGRAM/VALUE' }] },
  ],
};

export const PANEL_LAYOUTS: Record<Machine, PanelLayout> = { messenger: MESSENGER, 'minilogue-xd': XD };

/** Effets du minilogue xd, dans l'ordre du levier DEL / REV / MOD. */
export const XD_EFFECTS = [
  { section: 'delay', label: 'DEL' },
  { section: 'reverb', label: 'REV' },
  { section: 'mod_fx', label: 'MOD' },
] as const;
