// Briques communes des pédales du module Effets (partie « Dynamique et timbre ») : la phrase jouée dans la pédale
// (basse calculée ou synthé), la boucle qui la rejoue tant que la carte joue, et la lecture des tests d'oreille.
// Chaque leçon fournit seulement son montage (`PedalBuilder`) : entrée, réglages en direct, arrêt.
import { StringNote, VaNode } from './audio';
import { dryOutput } from './room';

export type PedalSource = 'bass' | 'synth' | 'chord';
export const PEDAL_SOURCES: PedalSource[] = ['bass', 'synth', 'chord'];

/** Montage d'une pédale : entrée, réglages en direct, arrêt. */
export interface PedalRack<S> {
  input: AudioNode;
  set(settings: S): void;
  stop(): void;
}

export type PedalBuilder<S> = (ctx: AudioContext, settings: S) => PedalRack<S>;

/** Tempo de la phrase et durée d'un passage (la phrase, puis un silence qui laisse entendre la fin du son). */
const STEP = 60 / 112 / 2;
export const PEDAL_PASSAGE = STEP * 12;

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * Riff de huit croches (Mi grave) avec une dynamique marquée : premiers temps appuyés, notes de passage
 * très légères. C'est ce relief que la compression aplatit et que l'octaver doit suivre.
 */
const RIFF: [number, number][] = [
  [28, 1], [28, 0.35], [40, 0.8], [28, 0.4], [31, 0.95], [33, 0.45], [35, 0.7], [38, 0.3],
];

/** Joue une fois la source dans `input` à partir de `at`. */
export function playPedalSource(ctx: AudioContext, source: PedalSource, input: AudioNode, at: number): void {
  if (source === 'chord') {
    // Accord de Mi mineur tenu : ce qu'un effet monophonique ne sait pas suivre.
    const notes = [40, 47, 52, 55].map((midi) => ({ freq: hz(midi), at, length: STEP * 6, velocity: 0.8 }));
    for (const note of notes) {
      const voice = new VaNode(ctx, { wave1: 'saw', cutoff: 2600, envAmount: 0, amp: [0.005, 0.6, 0.7, 0.3], level: 0.16 }, input);
      voice.note(note.freq, at, note.length);
      voice.release(at - ctx.currentTime + note.length + 1);
    }
    return;
  }
  const notes = RIFF.map(([midi, velocity], index) => ({
    freq: hz(source === 'bass' ? midi : midi + 24),
    at: at + index * STEP,
    length: STEP * 0.85,
    velocity,
  }));
  for (const note of notes) {
    if (source === 'bass') {
      // Signal brut du micro (sans l'étage ampli commun) : c'est lui qui entre dans la pédale.
      new StringNote(ctx, note.freq, { string: true, level: 0.75, tone: 9000, pickup: 0.2, velocity: note.velocity, at: note.at, length: note.length }, input);
    } else {
      const voice = new VaNode(
        ctx,
        { wave1: 'saw', cutoff: 3200, envAmount: 0, amp: [0.003, 0.2, 0.5, 0.08], level: 0.12 + 0.3 * note.velocity * note.velocity },
        input,
      );
      voice.note(note.freq, note.at, note.length);
      voice.release(note.at - ctx.currentTime + note.length + 1);
    }
  }
}

/** Sortie commune des pédales : à sec (pas de petite reverb du site), un coupe-très-grave inaudible. */
export function pedalOutput(ctx: AudioContext): AudioNode {
  const cut = ctx.createBiquadFilter();
  cut.type = 'highpass';
  cut.frequency.value = 28;
  cut.connect(dryOutput(ctx));
  return cut;
}

/** Pédale en marche : la phrase revient à chaque passage jusqu'à l'arrêt ; réglages en direct. */
export function startPedal<S extends { source: PedalSource }>(
  ctx: AudioContext,
  build: PedalBuilder<S>,
  settings: S,
): { set(settings: S): void; stop(): void } {
  let current = settings;
  let rack = build(ctx, settings);
  let next = ctx.currentTime + 0.08;
  const schedule = (): void => {
    while (next < ctx.currentTime + 0.6) {
      playPedalSource(ctx, current.source, rack.input, next);
      next += PEDAL_PASSAGE;
    }
  };
  schedule();
  const timer = setInterval(schedule, 200);
  return {
    set: (changed) => {
      if (changed.source !== current.source) {
        // Autre source : le montage repart tout de suite avec elle (les notes déjà programmées s'éteignent
        // avec l'ancien montage, en fondu).
        rack.stop();
        rack = build(ctx, changed);
        current = changed;
        next = ctx.currentTime + 0.06;
        schedule();
        return;
      }
      current = changed;
      rack.set(changed);
    },
    stop: () => {
      clearInterval(timer);
      rack.stop();
      rack = { input: ctx.createGain(), set: () => undefined, stop: () => undefined };
    },
  };
}

/** Joue chaque réglage une fois, l'un après l'autre (tests d'oreille). */
export function playPedals<S extends { source: PedalSource }>(
  ctx: AudioContext,
  build: PedalBuilder<S>,
  list: S[],
  each: number,
): { stop(): void } {
  const racks = list.map((settings, index) => {
    const at = ctx.currentTime + 0.08 + index * each;
    const rack = build(ctx, settings);
    playPedalSource(ctx, settings.source, rack.input, at);
    if (each > PEDAL_PASSAGE * 1.6) playPedalSource(ctx, settings.source, rack.input, at + PEDAL_PASSAGE);
    const timer = setTimeout(() => rack.stop(), (at - ctx.currentTime + each) * 1000);
    return { rack, timer };
  });
  return {
    stop: () =>
      racks.forEach(({ rack, timer }) => {
        clearTimeout(timer);
        rack.stop();
      }),
  };
}

/** Fondu de sortie puis débranchement des nœuds (arrêt sans clic). */
export function fadeAndRelease(ctx: AudioContext, output: GainNode, nodes: AudioNode[], sources: AudioScheduledSourceNode[] = []): void {
  output.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
  setTimeout(() => {
    sources.forEach((source) => source.stop());
    nodes.forEach((node) => node.disconnect());
  }, 400);
}
