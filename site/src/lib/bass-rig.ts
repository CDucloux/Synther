// Montage à deux amplis de Tim Commerford (« Evil Empire » : deux têtes Ampeg SVT, deux baffles 8x10 ; un ampli
// toujours allumé, l'autre ajouté pour changer le son). La voie propre est l'étage ampli commun de la basse ; la
// voie saturée est écrêtée puis passe dans un baffle sans aigus (« une lame de scie sans beaucoup de dents »).
// Filtres, gain et dosage choisis par nous : aucun réglage du disque n'est publié.
import { audioContext, bassOutput } from './audio';

export interface BassRig {
  /** Entrée du montage : la basse, avant les amplis. */
  input: AudioNode;
  /** Ampli saturé ajouté au propre, ou non (en direct). */
  setDrive(on: boolean): void;
}

/** Niveau de chaque ampli, saturé allumé ou non : volume perçu à peu près égal dans les deux cas. */
const CLEAN = { alone: 1, both: 0.75 };
const DIRTY = 0.2;

/** Écrêtage d'un ampli à lampes poussé : doux, légèrement asymétrique (harmoniques paires et impaires). */
function tubeCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  const drive = 40;
  const bias = 0.35;
  for (let index = 0; index < curve.length; index++) {
    const level = (index / (curve.length - 1)) * 2 - 1;
    curve[index] = Math.tanh(drive * level + bias) - Math.tanh(bias);
  }
  return curve;
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, gain = 0): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = 0.7;
  node.gain.value = gain;
  return node;
}

/** Voie saturée seule : de l'entrée à la sortie du baffle. */
export function dirtyAmp(ctx: BaseAudioContext, input: AudioNode): AudioNode {
  const shaper = ctx.createWaveShaper();
  shaper.curve = tubeCurve();
  shaper.oversample = '4x';
  return input
    .connect(filter(ctx, 'highpass', 70))
    .connect(filter(ctx, 'peaking', 800, 6))
    .connect(shaper)
    .connect(filter(ctx, 'highpass', 180))
    .connect(filter(ctx, 'peaking', 1600, 6))
    .connect(filter(ctx, 'lowpass', 3000))
    .connect(filter(ctx, 'lowpass', 3000));
}

export function createBassRig(drive: boolean): BassRig | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const input = ctx.createGain();
  const clean = ctx.createGain();
  const dirty = ctx.createGain();
  input.connect(clean).connect(bassOutput(ctx));
  dirtyAmp(ctx, input).connect(dirty).connect(bassOutput(ctx));
  clean.gain.value = drive ? CLEAN.both : CLEAN.alone;
  dirty.gain.value = drive ? DIRTY : 0;
  return {
    input,
    setDrive: (on) => {
      clean.gain.setTargetAtTime(on ? CLEAN.both : CLEAN.alone, ctx.currentTime, 0.015);
      dirty.gain.setTargetAtTime(on ? DIRTY : 0, ctx.currentTime, 0.015);
    },
  };
}
