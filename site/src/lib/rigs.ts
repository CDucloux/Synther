// Chaînes de son de vrais morceaux, jouées et dessinées sous leur tablature : pédales en série, puis amplis
// en parallèle. Chaque appareil dit ce qui le prouve (`proof`) ; les positions des potards sont réglées par
// nous, sauf mention contraire.
import { audioContext, bassOutput } from './audio';
import type { Lang } from './i18n';
import { BUILDERS, type GearKind, type GearNode, type KnobValues } from './rig-gear';

type Text = Record<Lang, string>;

export interface RigDevice {
  id: string;
  gear: GearKind;
  title: Text;
  note: Text;
  /** `documented` : cité pour ce morceau ou cet album ; `likely` : l'artiste l'utilise, rien ne le prouve ici. */
  proof: 'documented' | 'likely';
  /** Toujours allumé sur l'original : pas d'interrupteur. */
  always?: boolean;
  on: boolean;
  knobs: KnobValues;
}

export interface Rig {
  source: { title: string; note: Text };
  pedals: RigDevice[];
  amps: RigDevice[];
  capture: { title: Text; note: Text };
}

export type RigSettings = Record<string, { on: boolean; knobs: KnobValues }>;

const BULLS: Rig = {
  source: {
    title: 'Jazz Bass',
    note: {
      fr: 'Sur trois albums de Rage, une basse à micros de Jazz Bass des années 70 (Guitar World). Ici, la basse enregistrée du site.',
      en: 'On three Rage albums, a bass with 1970s Jazz Bass pickups (Guitar World). Here, the site’s recorded bass.',
    },
  },
  pedals: [
    {
      id: 'guvnor',
      gear: 'guvnor',
      title: { fr: 'Guv’nor', en: 'Guv’nor' },
      note: {
        fr: 'La distorsion avec laquelle Commerford a bâti le son de Rage (Guitar World). Rien ne dit qu’elle joue sur ce titre : elle est éteinte au départ.',
        en: 'The distortion Commerford built the Rage sound with (Guitar World). Nothing says it is on this track, so it starts switched off.',
      },
      proof: 'likely',
      on: false,
      knobs: { gain: 5, bass: 6, middle: 5, treble: 5, level: 5 },
    },
  ],
  amps: [
    {
      id: 'clean',
      gear: 'svt2pro',
      title: { fr: 'Ampli 1', en: 'Amp 1' },
      note: {
        fr: 'Toujours allumé, DRIVE à zéro : il tient le grave et l’attaque (Ampeg).',
        en: 'Always on, DRIVE at zero: it holds the lows and the attack (Ampeg).',
      },
      proof: 'documented',
      always: true,
      on: true,
      knobs: { gain: 5, drive: 0, bass: 5, midrange: 5, frequency: 2, treble: 5, master: 5 },
    },
    {
      id: 'dirty',
      gear: 'svt2pro',
      title: { fr: 'Ampli 2', en: 'Amp 2' },
      note: {
        fr: 'Ajouté au premier pour salir le son (Ampeg). Monte DRIVE pour plus de grain, MASTER pour plus de présence dans le mélange.',
        en: 'Added to the first one to dirty the sound (Ampeg). Raise DRIVE for more grit, MASTER for more of it in the blend.',
      },
      proof: 'documented',
      on: true,
      knobs: { gain: 5, drive: 9, bass: 5, midrange: 5, frequency: 2, treble: 5, master: 4 },
    },
  ],
  capture: {
    title: { fr: 'Micro + direct', en: 'Mic + direct' },
    note: {
      fr: 'Les deux baffles repris au micro, plus le signal direct (Guitar World). Leur dosage n’est pas publié : ici, les deux baffles seuls.',
      en: 'Both cabinets miked, plus the direct signal (Guitar World). Their balance is not published: here, the two cabinets only.',
    },
  },
};

export const RIGS = { 'bulls-on-parade': BULLS } satisfies Record<string, Rig>;
export type RigId = keyof typeof RIGS;

/** Réglages de départ d'une chaîne : le son du morceau. */
export function rigDefaults(rig: Rig): RigSettings {
  return Object.fromEntries([...rig.pedals, ...rig.amps].map((device) => [device.id, { on: device.on, knobs: { ...device.knobs } }]));
}

export interface RigSound {
  /** Entrée de la chaîne, à donner à `playSequence` (`output`). */
  input: AudioNode;
  set(settings: RigSettings): void;
}

/** Deux amplis ensemble sonnent plus fort : le mélange est ramené pour comparer le grain, pas le volume. */
const TOGETHER = 0.75;

/** Branche la chaîne de `input` jusqu'à `output`. */
export function connectRig(ctx: BaseAudioContext, rig: Rig, settings: RigSettings, output: AudioNode): RigSound {
  const input = ctx.createGain();
  const mix = ctx.createGain();
  // Garde-fou : deux MASTER à fond ne doivent pas faire craquer la sortie.
  const guard = ctx.createDynamicsCompressor();
  guard.threshold.value = -4;
  guard.knee.value = 4;
  guard.ratio.value = 20;
  guard.attack.value = 0.001;
  guard.release.value = 0.08;
  mix.connect(guard).connect(output);
  const nodes = new Map<string, GearNode>();
  let signal: AudioNode = input;
  for (const pedal of rig.pedals) {
    const node = BUILDERS[pedal.gear](ctx, signal);
    nodes.set(pedal.id, node);
    signal = node.output;
  }
  for (const amp of rig.amps) {
    const node = BUILDERS[amp.gear](ctx, signal);
    nodes.set(amp.id, node);
    node.output.connect(mix);
  }
  const set = (next: RigSettings): void => {
    for (const [id, node] of nodes) node.set(next[id].on, next[id].knobs);
    const lit = rig.amps.filter((amp) => next[amp.id].on).length;
    mix.gain.setTargetAtTime(lit > 1 ? TOGETHER : 1, ctx.currentTime, 0.015);
  };
  set(settings);
  return { input, set };
}

export function createRig(rig: Rig, settings: RigSettings): RigSound | null {
  const ctx = audioContext();
  return ctx && connectRig(ctx, rig, settings, bassOutput(ctx));
}
