// Façade modifiable d'une fiche son : les réglages que le moteur du site joue, présentés comme sur la
// machine (potards en heures d'horloge pour le Messenger, valeurs écran pour le minilogue XD, sélecteurs,
// interrupteurs), pour essayer d'autres valeurs en direct. Calcul pur : la liste des commandes est
// préparée à la compilation (schéma `template/schema/<machine>.yaml`), la carte la lit dans la page.

import { LABELS, show, type MachineSchema } from './sheet-panel';
import type { Machine, Params } from './sheet-sound';

export interface EditControl {
  /** « section.réglage », comme dans le YAML de la fiche. */
  path: string;
  label: string;
  kind: 'knob' | 'choice' | 'toggle';
  /** Potard : bornes et pas (heures d'horloge : 7 à 17 par quart d'heure). */
  min: number;
  max: number;
  step: number;
  clock: boolean;
  /** Sélecteur : identifiant et nom de chaque position. */
  options: [string | number, string][];
  /** Valeur neutre du schéma (gris sur la fiche PDF). */
  neutral: unknown;
  /** Joué par le moteur du site (sinon : dessiné sur la façade, mais pas réglable). */
  played: boolean;
}

export interface EditSection {
  title: string;
  controls: EditControl[];
}

/** Réglages que le moteur joue (`sheet-sound.ts`), dans l'ordre du panneau. Les autres ne changeraient rien. */
const PLAYED: Record<Machine, string[]> = {
  messenger: [
    'lfo1.rate', 'lfo1.depth', 'lfo1.dest',
    'osc.oct1', 'osc.wave1', 'osc.oct2', 'osc.wave2', 'osc.osc2_freq', 'osc.tune', 'osc.sub_wave', 'osc.mod_amount', 'osc.mod_dest', 'osc.sync',
    'mixer.osc1', 'mixer.osc2', 'mixer.sub', 'mixer.noise',
    'filter.cutoff', 'filter.resonance', 'filter.eg_amount', 'filter.fb_ext', 'filter.mode', 'filter.kb_tracking',
    'fenv.a', 'fenv.d', 'fenv.s', 'fenv.r',
    'aenv.a', 'aenv.d', 'aenv.s', 'aenv.r',
    'perf.glide',
  ],
  'minilogue-xd': [
    'voice.portamento',
    'vco1.wave', 'vco1.octave', 'vco1.pitch', 'vco1.shape',
    'vco2.wave', 'vco2.octave', 'vco2.pitch', 'vco2.shape', 'vco2.sync',
    'mixer.vco1', 'mixer.vco2', 'mixer.multi',
    'filter.cutoff', 'filter.resonance', 'filter.drive', 'filter.keytrack',
    'amp_eg.a', 'amp_eg.d', 'amp_eg.s', 'amp_eg.r',
    'eg.a', 'eg.d', 'eg.int', 'eg.target',
    'lfo.rate', 'lfo.int', 'lfo.target',
    'mod_fx.on', 'mod_fx.depth', 'delay.on', 'delay.time', 'delay.depth', 'reverb.on', 'reverb.time', 'reverb.depth',
  ],
};

/** Les commandes de la façade modifiable, rangées par section : celles que le moteur joue, ou toutes
 *  (`all`, pour dessiner la façade complète ; les autres y restent visibles mais fixes). */
export function editSections(machine: Machine, schema: MachineSchema, all = false): EditSection[] {
  const sections: EditSection[] = [];
  const paths = all
    ? Object.entries(schema.params).flatMap(([section, keys]) => Object.keys(keys).map((key) => `${section}.${key}`))
    : PLAYED[machine];
  for (const path of paths) {
    const [section, key] = path.split('.');
    const spec = schema.params[section]?.[key] as { default: unknown; type?: string; options?: string; min?: number; max?: number } | undefined;
    if (!spec) continue;
    const [title, names] = LABELS[machine][section] ?? [section.toUpperCase(), {}];
    const name = names[key] || 'ON';
    const options = spec.options ? schema.options[spec.options] : [];
    const clock = spec.type === 'clock';
    const control: EditControl = {
      path,
      label: name,
      kind: spec.type === 'bool' ? 'toggle' : options.length ? 'choice' : 'knob',
      min: clock ? 7 : Number(spec.min ?? 0),
      max: clock ? 17 : Number(spec.max ?? 1023),
      step: clock ? 0.25 : 1,
      clock,
      options,
      neutral: spec.default,
      played: PLAYED[machine].includes(path),
    };
    const last = sections.at(-1);
    if (last?.title === title) last.controls.push(control);
    else sections.push({ title, controls: [control] });
  }
  return sections;
}

/** Valeur d'une commande dans des réglages (la valeur neutre si la fiche ne la règle pas). */
export function valueOf(params: Params, control: EditControl): unknown {
  const [section, key] = control.path.split('.');
  return params[section]?.[key] ?? control.neutral;
}

/** Réglages avec une commande changée (copie, l'original reste intact). */
export function withValue(params: Params, path: string, value: unknown): Params {
  const [section, key] = path.split('.');
  return { ...params, [section]: { ...params[section], [key]: value } };
}

/** Valeur affichée dans la notation du dépôt (« 12:30 », « 16' », « +40 % », « ON »). */
export function valueText(control: EditControl, value: unknown): string {
  return show(value, control.clock ? 'clock' : undefined, control.options.length ? control.options : undefined, control.path);
}

/** Changements par rapport à la fiche : « CUTOFF 12:30 → 1:30 », une ligne par commande. */
export function changes(sections: EditSection[], original: Params, edited: Params): string[] {
  const lines: string[] = [];
  for (const section of sections) {
    for (const control of section.controls) {
      const before = valueOf(original, control);
      const after = valueOf(edited, control);
      if (JSON.stringify(before) === JSON.stringify(after)) continue;
      const name = ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE', 'ON', 'TIME', 'DEPTH'].includes(control.label) ? `${section.title} ${control.label}` : control.label;
      lines.push(`${name} ${valueText(control, before)} → ${valueText(control, after)}`);
    }
  }
  return lines;
}
