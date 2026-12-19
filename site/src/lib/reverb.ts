// Réverbération (module Effets, leçon « Réverbération »). Montage décrit par J. O. Smith (Physical Audio Signal
// Processing, « Artificial Reverberation ») : pre-delay, early reflections en ligne à prises (tapped delay line),
// puis tail dense par un réseau de huit lignes réinjectées (FDN) mêlées par une matrice de Householder (sans
// perte). Chaque ligne perd 60 dB en RT60 secondes : gain g = 10^(-3 M / RT60) pour une ligne de M secondes ;
// un passe-bas dans chaque boucle raccourcit la tail des aigus (damping, comme Freeverb et Moorer).
// Option gate : la tail est coupée net après chaque coup (le son de batterie de Padgham, 1981).
// Le tracé vient d'une simulation du même réseau (pas d'échantillonnage réduit, filtres à un pôle).
import { VaNode } from './va';
import { dryOutput } from './room';

export type ReverbSource = 'snare' | 'chord';

export interface ReverbSettings {
  source: ReverbSource;
  /** Taille, 0 à 1 : longueur des lignes et écart des early reflections. */
  size: number;
  /** Temps pour perdre 60 dB, en secondes. */
  rt60: number;
  /** Amortissement des aigus, 0 à 1. */
  damping: number;
  /** Silence avant la reverb, en secondes. */
  predelay: number;
  /** Niveau des early reflections, 0 à 1. */
  early: number;
  /** Tail coupée net après chaque coup. */
  gate: boolean;
  /** Niveau de la reverb (wet), 0 à 1. */
  mix: number;
}

/** Longueurs de base des huit lignes, en secondes (sans diviseur commun, pour ne pas aligner les échos). */
const LINES = [0.0313, 0.0379, 0.0419, 0.0473, 0.0531, 0.0599, 0.0671, 0.0737];
/** Early reflections : retards de base (secondes) et niveaux. */
const EARLY = [
  [0.0043, 0.8],
  [0.0071, 0.7],
  [0.0113, 0.6],
  [0.0157, 0.5],
  [0.0211, 0.42],
  [0.0263, 0.35],
];
/** Durée de la tail laissée par le gate, en secondes (choisie par nous ; aucune source ne la donne). */
export const GATE_TIME = 0.3;

export const lineScale = (size: number): number => 0.35 + size * 1.3;
export const lineLengths = (settings: ReverbSettings): number[] => LINES.map((length) => length * lineScale(settings.size));
/** Gain par tour d'une ligne de `length` secondes pour perdre 60 dB en `rt60` secondes (Smith). */
export const lineGain = (length: number, rt60: number): number => Math.pow(10, (-3 * length) / rt60);
/** Coupure du passe-bas de chaque boucle, en hertz. */
export const dampingCutoff = (damping: number): number => 18000 * Math.pow(0.12, damping);
const earlyScale = (size: number): number => 0.5 + size;

/** Enveloppe de la réponse à un clic, en dB par tranche de `bin` secondes (simulation à 8 kHz). */
export function decayCurve(settings: ReverbSettings, span: number, bin = 0.02): number[] {
  const rate = 8000;
  const total = Math.ceil(span * rate);
  const lengths = lineLengths(settings).map((length) => Math.max(1, Math.round(length * rate)));
  const gains = lineLengths(settings).map((length) => lineGain(length, settings.rt60));
  const pole = Math.exp((-2 * Math.PI * Math.min(dampingCutoff(settings.damping), rate * 0.45)) / rate);
  const buffers = lengths.map((length) => new Float32Array(length));
  const states = new Float32Array(LINES.length);
  const outs = new Float32Array(LINES.length);
  const pre = Math.round(settings.predelay * rate);
  const earlyTaps = EARLY.map(([time, level]) => [pre + Math.round(time * earlyScale(settings.size) * rate), level * settings.early]);
  const binSize = Math.round(bin * rate);
  const energy = new Float32Array(Math.ceil(total / binSize));
  for (let n = 0; n < total; n++) {
    const impulse = n === pre ? 1 : 0;
    let sum = 0;
    for (let line = 0; line < LINES.length; line++) {
      const buffer = buffers[line];
      const read = buffer[n % lengths[line]];
      // Passe-bas à un pôle puis gain de la ligne.
      states[line] = (1 - pole) * read + pole * states[line];
      outs[line] = states[line] * gains[line];
      sum += outs[line];
    }
    const mixed = (-2 / LINES.length) * sum;
    let wet = 0;
    for (let line = 0; line < LINES.length; line++) {
      buffers[line][n % lengths[line]] = outs[line] + mixed + impulse * (line % 2 ? -0.5 : 0.5);
      wet += outs[line] * 0.35;
    }
    for (const [at, level] of earlyTaps) if (n === at) wet += level;
    if (settings.gate && n > pre + GATE_TIME * rate) wet = 0;
    energy[Math.floor(n / binSize)] += wet * wet;
  }
  const peak = Math.max(...energy, 1e-12);
  return Array.from(energy, (value) => 10 * Math.log10(Math.max(value, 1e-12) / peak));
}

export interface ReverbRack {
  input: GainNode;
  /** Un coup de la source à `at` (pour le gate). */
  hit(at: number): void;
  set(settings: ReverbSettings): void;
  stop(): void;
}

/** Monte la reverb : pre-delay, early reflections, réseau de huit lignes, gate, sur la sortie sans reverb. */
export function buildReverb(ctx: AudioContext, settings: ReverbSettings): ReverbRack {
  let current = settings;
  const input = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  const output = ctx.createGain();
  merger.connect(output).connect(dryOutput(ctx));
  const nodes: AudioNode[] = [input, merger, output];
  const live: ((next: ReverbSettings, now: number) => void)[] = [];
  const gain = (value: number): GainNode => {
    const node = ctx.createGain();
    node.gain.value = value;
    nodes.push(node);
    return node;
  };

  // Son direct au centre ; la reverb passe par le gate puis le niveau wet.
  input.connect(merger, 0, 0);
  input.connect(merger, 0, 1);
  const gateLeft = gain(1);
  const gateRight = gain(1);
  const wet = gain(settings.mix);
  live.push((next, now) => wet.gain.setTargetAtTime(next.mix, now, 0.05));
  const splitter = ctx.createChannelMerger(2);
  nodes.push(splitter);
  gateLeft.connect(splitter, 0, 0);
  gateRight.connect(splitter, 0, 1);
  splitter.connect(wet);
  const back = ctx.createChannelSplitter(2);
  nodes.push(back);
  wet.connect(back);
  back.connect(merger, 0, 0);
  back.connect(merger, 1, 1);

  const predelay = ctx.createDelay(1);
  predelay.delayTime.value = settings.predelay;
  nodes.push(predelay);
  live.push((next, now) => predelay.delayTime.setTargetAtTime(next.predelay, now, 0.05));
  input.connect(predelay);

  EARLY.forEach(([time, level], index) => {
    const tap = ctx.createDelay(1);
    tap.delayTime.value = time * earlyScale(settings.size);
    nodes.push(tap);
    const amount = gain(level * settings.early);
    live.push((next, now) => {
      tap.delayTime.setTargetAtTime(time * earlyScale(next.size), now, 0.05);
      amount.gain.setTargetAtTime(level * next.early, now, 0.05);
    });
    predelay.connect(tap).connect(amount).connect(index % 2 ? gateRight : gateLeft);
  });

  const mixer = gain(-2 / LINES.length);
  LINES.forEach((base, index) => {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = base * lineScale(settings.size);
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.Q.value = 0.5;
    damp.frequency.value = dampingCutoff(settings.damping);
    nodes.push(delay, damp);
    const loss = gain(lineGain(base * lineScale(settings.size), settings.rt60));
    live.push((next, now) => {
      delay.delayTime.setTargetAtTime(base * lineScale(next.size), now, 0.1);
      damp.frequency.setTargetAtTime(dampingCutoff(next.damping), now, 0.05);
      loss.gain.setTargetAtTime(lineGain(base * lineScale(next.size), next.rt60), now, 0.05);
    });
    predelay.connect(gain(index % 2 ? -0.5 : 0.5)).connect(delay);
    const out = delay.connect(damp).connect(loss);
    // Matrice de Householder : chaque ligne reçoit sa propre sortie, moins 2/N fois la somme de toutes.
    out.connect(delay);
    out.connect(mixer);
    mixer.connect(delay);
    out.connect(gain(0.35)).connect(index % 2 ? gateRight : gateLeft);
  });

  return {
    input,
    hit(at: number): void {
      for (const gate of [gateLeft, gateRight]) {
        gate.gain.cancelScheduledValues(at);
        gate.gain.setValueAtTime(1, at);
        if (current.gate) {
          const close = at + current.predelay + GATE_TIME;
          gate.gain.setValueAtTime(1, close);
          gate.gain.linearRampToValueAtTime(0, close + 0.012);
        }
      }
    },
    set(next: ReverbSettings): void {
      current = next;
      const now = ctx.currentTime;
      live.forEach((update) => update(next, now));
      if (!next.gate) for (const gate of [gateLeft, gateRight]) {
        gate.gain.cancelScheduledValues(now);
        gate.gain.setTargetAtTime(1, now, 0.02);
      }
    },
    stop(): void {
      output.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => nodes.forEach((node) => node.disconnect()), 400);
    },
  };
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Joue un passage de la source à partir de `at` : caisse claire sur les temps 2 et 4, ou un accord bref. */
export function playReverbSource(ctx: AudioContext, settings: ReverbSettings, rack: ReverbRack, at: number): number {
  if (settings.source === 'snare') {
    for (const start of [0.6, 1.8]) {
      const node = new VaNode(ctx, { wave1: 'triangle', osc1: 0.5, noise: 1, cutoff: 6000, envAmount: 0, amp: [0.001, 0.13, 0, 0.08], level: 0.55 }, rack.input);
      node.note(185, at + start, 0.05);
      node.release(at - ctx.currentTime + start + 1);
      rack.hit(at + start);
    }
    return 2.4;
  }
  for (const midi of [57, 64, 69, 72]) {
    const node = new VaNode(ctx, { wave1: 'saw', cutoff: 1500, envAmount: 2, amp: [0.002, 0.3, 0, 0.15], filter: [0.002, 0.2, 0, 0.1], level: 0.18 }, rack.input);
    node.note(hz(midi), at, 0.15);
    node.release(at - ctx.currentTime + 1.5);
  }
  rack.hit(at);
  return 4.8;
}

/** Reverb en marche : la source revient à chaque passage jusqu'à l'arrêt. */
export function startReverb(ctx: AudioContext, settings: ReverbSettings): { set(settings: ReverbSettings): void; stop(): void } {
  const rack = buildReverb(ctx, settings);
  let current = settings;
  let next = ctx.currentTime + 0.05;
  const schedule = (): void => {
    while (next < ctx.currentTime + 0.5) next += playReverbSource(ctx, current, rack, next);
  };
  schedule();
  const timer = setInterval(schedule, 200);
  return {
    set: (changed) => {
      current = changed;
      rack.set(changed);
    },
    stop: () => {
      clearInterval(timer);
      rack.stop();
    },
  };
}

/** Joue chaque réglage une fois, l'un après l'autre (tests d'oreille). */
export function playReverbs(ctx: AudioContext, list: ReverbSettings[], each: number): { stop(): void } {
  const racks = list.map((settings, index) => {
    const at = ctx.currentTime + 0.05 + index * each;
    const rack = buildReverb(ctx, settings);
    playReverbSource(ctx, settings, rack, at);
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
