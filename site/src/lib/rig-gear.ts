// Matériel des chaînes de son (`rigs.ts`) : commandes de chaque modèle et circuit simplifié qui les joue.
// Ampeg SVT-2 PRO : commandes, fréquences et plages du manuel (p. 4) ; courbe d'écrêtage choisie par nous.
// Marshall Guv'nor : cinq potards (page Marshall) ; gain et plages de tonalité choisis par nous.

export type GearKind = 'guvnor' | 'svt2pro';
export type KnobValues = Record<string, number>;

export interface GearControl {
  id: string;
  /** Nom écrit sur l'appareil. */
  label: string;
  /** Positions nommées d'un sélecteur ; sinon potard de 0 à 10. */
  steps?: string[];
}

/** Fréquences du sélecteur FREQUENCY du SVT-2 PRO, de gauche à droite (Hz). */
const MID_HZ = [220, 450, 800, 1600, 3000];

export const GEAR: Record<GearKind, { name: string; controls: GearControl[] }> = {
  guvnor: {
    name: 'Marshall The Guv’nor',
    controls: [
      { id: 'gain', label: 'GAIN' },
      { id: 'bass', label: 'BASS' },
      { id: 'middle', label: 'MIDDLE' },
      { id: 'treble', label: 'TREBLE' },
      { id: 'level', label: 'LEVEL' },
    ],
  },
  svt2pro: {
    name: 'Ampeg SVT-2 PRO',
    controls: [
      { id: 'gain', label: 'GAIN' },
      { id: 'drive', label: 'DRIVE' },
      { id: 'bass', label: 'BASS' },
      { id: 'midrange', label: 'MIDRANGE' },
      { id: 'frequency', label: 'FREQUENCY', steps: ['220 Hz', '450 Hz', '800 Hz', '1.6 kHz', '3 kHz'] },
      { id: 'treble', label: 'TREBLE' },
      { id: 'master', label: 'MASTER' },
    ],
  },
};

/** Appareil branché : `output` à relier à la suite, `set` règle en direct. */
export interface GearNode {
  output: AudioNode;
  set(on: boolean, knobs: KnobValues): void;
}

const GLIDE = 0.015;

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = 0.7;
  return node;
}

/** Écrêtage doux de gain `drive` ; `bias` le rend asymétrique (harmoniques paires). */
function clipper(ctx: BaseAudioContext): { node: WaveShaperNode; set(drive: number, bias: number, level: number): void } {
  const node = ctx.createWaveShaper();
  node.oversample = '4x';
  let known = '';
  return {
    node,
    set: (drive, bias, level) => {
      const key = `${drive.toFixed(3)} ${level.toFixed(4)}`;
      if (key === known) return;
      known = key;
      node.curve = Float32Array.from<number>({ length: 4097 }, (_, index) => level * (Math.tanh(drive * (index / 2048 - 1) + bias) - Math.tanh(bias)));
    },
  };
}

/** Décibels d'un potard de tonalité : 5 = neutre, `cut` à 0, `boost` à 10. */
function toneDb(value: number, cut: number, boost: number): number {
  return value < 5 ? -cut * (1 - value / 5) : boost * (value / 5 - 1);
}

type Builder = (ctx: BaseAudioContext, input: AudioNode) => GearNode;

const guvnor: Builder = (ctx, input) => {
  const clip = clipper(ctx);
  const bass = filter(ctx, 'lowshelf', 120);
  const middle = filter(ctx, 'peaking', 650);
  const treble = filter(ctx, 'highshelf', 2200);
  const wet = ctx.createGain();
  const dry = ctx.createGain();
  const output = ctx.createGain();
  input.connect(filter(ctx, 'highpass', 60)).connect(clip.node).connect(bass).connect(middle).connect(treble).connect(filter(ctx, 'lowpass', 5000)).connect(wet).connect(output);
  input.connect(dry).connect(output);
  return {
    output,
    set: (on, knobs) => {
      const now = ctx.currentTime;
      clip.set(1.5 * Math.pow(10, knobs.gain * 0.17), 0, 0.5);
      bass.gain.setTargetAtTime(toneDb(knobs.bass, 12, 12), now, GLIDE);
      middle.gain.setTargetAtTime(toneDb(knobs.middle, 12, 12), now, GLIDE);
      treble.gain.setTargetAtTime(toneDb(knobs.treble, 12, 12), now, GLIDE);
      wet.gain.setTargetAtTime(on ? Math.pow(knobs.level / 5, 2) * 0.3 : 0, now, GLIDE);
      dry.gain.setTargetAtTime(on ? 0 : 1, now, GLIDE);
    },
  };
};

/** Tête et baffle 8x10 (sans tweeter). DRIVE à 0 : propre ; plus haut, il écrête et le grave s'allège. */
const svt2pro: Builder = (ctx, input) => {
  const focus = filter(ctx, 'peaking', 800);
  const clip = clipper(ctx);
  // Plateau et non passe-haut : un passe-haut déphaserait le grave et l'annulerait en partie avec l'ampli propre.
  const tighten = filter(ctx, 'lowshelf', 200);
  const edge = filter(ctx, 'peaking', 1600);
  const bass = filter(ctx, 'lowshelf', 90);
  const midrange = filter(ctx, 'peaking', 800);
  const treble = filter(ctx, 'highshelf', 2500);
  const output = ctx.createGain();
  input.connect(focus).connect(clip.node).connect(filter(ctx, 'highpass', 20)).connect(tighten).connect(edge).connect(bass).connect(midrange).connect(treble);
  treble.connect(filter(ctx, 'lowpass', 3200)).connect(filter(ctx, 'lowpass', 3200)).connect(output);
  return {
    output,
    set: (on, knobs) => {
      const now = ctx.currentTime;
      const part = knobs.drive / 10;
      const push = 0.6 * Math.pow(10, part * 2);
      // Niveau ramené quand DRIVE monte : sinon l'écrêtage ferait surtout du volume.
      clip.set(push * Math.pow(10, (knobs.gain - 5) * 0.12), 0.35 * part, (1 + push * 0.25) / push);
      focus.gain.setTargetAtTime(6 * part, now, GLIDE);
      tighten.gain.setTargetAtTime(-12 * part, now, GLIDE);
      edge.gain.setTargetAtTime(6 * part, now, GLIDE);
      bass.gain.setTargetAtTime(toneDb(knobs.bass, 12, 12), now, GLIDE);
      midrange.frequency.setTargetAtTime(MID_HZ[knobs.frequency], now, GLIDE);
      midrange.gain.setTargetAtTime(toneDb(knobs.midrange, 15, 12), now, GLIDE);
      treble.gain.setTargetAtTime(toneDb(knobs.treble, 12, 12), now, GLIDE);
      output.gain.setTargetAtTime(on ? Math.pow(knobs.master / 5, 2) : 0, now, GLIDE);
    },
  };
};

export const BUILDERS: Record<GearKind, Builder> = { guvnor, svt2pro };
