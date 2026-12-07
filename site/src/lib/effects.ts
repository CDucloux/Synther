// Effets à lignes à retard (Synth Secrets n° 22, 60, 61 et 62). Un seul principe, un retard, et quatre
// montages : une ligne réinjectée (écho, ressort, corps d'instrument, flanger, chorus selon le temps et la
// modulation), deux lignes croisées (ping-pong), trois lignes modulées à 0°, 120° et 240° par deux LFO
// (ensemble, comme la Solina) et trois lignes en série, chacune réinjectée (réverbération faite d'échos,
// montage de Reid). Le modèle donne la réponse à une impulsion (tracé) ; le son passe par les mêmes nœuds.
import { VaNode } from './va';
import { dryOutput } from './room';

export type EffectKind = 'single' | 'pingpong' | 'ensemble' | 'reverb';
export type EffectSource = 'pluck' | 'pad';

export interface EffectSettings {
  kind: EffectKind;
  source: EffectSource;
  /** Retard de la ligne, en secondes. */
  time: number;
  /** Réinjection (« regeneration »), 0 à 0,9. */
  feedback: number;
  /** Modulation du retard, 0 à 1 (au plus la moitié du retard, et 5 ms). */
  depth: number;
  /** Vitesse du LFO, en hertz. */
  rate: number;
}

/** Écart de retard produit par la modulation, en secondes. */
export const swing = (settings: EffectSettings): number => settings.depth * Math.min(settings.time * 0.5, 0.005);
/** Réverbération : les trois lignes en série, de plus en plus courtes (Reid, mai 2004). */
const SERIES = [1, 0.41, 0.15];
/** Ensemble : second LFO, lent, sans rapport entier avec le premier. */
const SLOW_RATIO = 0.15;
const WET = 0.75;
/** Fin du tracé, en secondes. */
export const SPAN = 3;

/** Un instant de la réponse à une impulsion : retard, niveau, côté (0 gauche, 1 droite, 2 les deux), plage de modulation. */
export interface Tap {
  time: number;
  level: number;
  side: 0 | 1 | 2;
  spread: number;
}

/** Réponse à un clic : le son direct puis chaque retard qui en sort. */
export function taps(settings: EffectSettings): Tap[] {
  const { time, feedback, kind } = settings;
  const spread = swing(settings);
  // Ensemble : trois voies au même retard moyen, sans son direct (elles ne diffèrent que par la phase du LFO).
  if (kind === 'ensemble') return [0, 1, 2].map(() => ({ time, level: 0.5, side: 2, spread }));
  const result: Tap[] = [{ time: 0, level: 1, side: 2, spread: 0 }];
  if (kind === 'reverb') {
    let stage = new Map<number, number>([[0, 1]]);
    const total = new Map<number, number>();
    for (const factor of SERIES) {
      const next = new Map<number, number>();
      const delay = time * factor;
      for (const [start, level] of stage) {
        for (let repeat = 1, gain = 1; start + repeat * delay <= SPAN && level * gain > 0.004; repeat++, gain *= feedback) {
          const key = Math.round((start + repeat * delay) * 2000) / 2000;
          next.set(key, (next.get(key) ?? 0) + level * gain);
        }
      }
      for (const [key, level] of next) total.set(key, (total.get(key) ?? 0) + (level * WET) / SERIES.length);
      stage = next;
    }
    for (const [key, level] of total) if (level > 0.006) result.push({ time: key, level: Math.min(1, level), side: 2, spread: 0 });
    return result.sort((first, second) => first.time - second.time);
  }
  for (let repeat = 1, level = WET; repeat * time <= SPAN && level > 0.01; repeat++, level *= feedback) {
    const side = kind === 'pingpong' ? ((repeat % 2 === 1 ? 0 : 1) as 0 | 1) : 2;
    result.push({ time: repeat * time, level, side, spread });
  }
  return result;
}

/** Sinus déphasé de `degrees` (pour trois voies à 0°, 120° et 240°). */
function phased(ctx: AudioContext, degrees: number): PeriodicWave {
  const angle = (degrees * Math.PI) / 180;
  return ctx.createPeriodicWave(new Float32Array([0, Math.sin(angle)]), new Float32Array([0, Math.cos(angle)]), { disableNormalization: true });
}

/** Une ligne à retard dont le temps est modulé : son nœud, et les réglages qu'on peut changer en jouant. */
interface Line {
  delay: DelayNode;
  factor: number;
  depths: GainNode[];
}

/** Montage d'effets en place : entrée, réglages en direct, arrêt. */
export interface EffectRack {
  input: GainNode;
  set(settings: EffectSettings): void;
  stop(): void;
}

/** Monte les effets du réglage sur la sortie sans réverbération de la pièce (on entend l'effet seul). */
export function buildEffect(ctx: AudioContext, settings: EffectSettings): EffectRack {
  const input = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  const output = ctx.createGain();
  merger.connect(output).connect(dryOutput(ctx));
  const nodes: AudioNode[] = [input, merger, output];
  const oscillators: OscillatorNode[] = [];
  const lines: Line[] = [];
  const feedbacks: GainNode[] = [];
  const gain = (value: number): GainNode => {
    const node = ctx.createGain();
    node.gain.value = value;
    nodes.push(node);
    return node;
  };
  const toBoth = (node: AudioNode): void => {
    node.connect(merger, 0, 0);
    node.connect(merger, 0, 1);
  };
  /** Une ligne modulée par les LFO donnés ([vitesse relative, déphasage]). */
  const line = (factor: number, lfos: [number, number][]): DelayNode => {
    const delay = ctx.createDelay(2);
    delay.delayTime.value = settings.time * factor;
    const depths = lfos.map(([ratio, degrees]) => {
      const lfo = ctx.createOscillator();
      lfo.setPeriodicWave(phased(ctx, degrees));
      lfo.frequency.value = settings.rate * ratio;
      const depth = gain(swing(settings) * factor);
      lfo.connect(depth).connect(delay.delayTime);
      lfo.start();
      oscillators.push(lfo);
      return depth;
    });
    nodes.push(delay);
    lines.push({ delay, factor, depths });
    return delay;
  };

  if (settings.kind !== 'ensemble') toBoth(input);
  if (settings.kind === 'single') {
    const delay = line(1, [[1, 0]]);
    const feedback = gain(settings.feedback);
    input.connect(delay);
    delay.connect(feedback).connect(delay);
    feedbacks.push(feedback);
    toBoth(delay.connect(gain(WET)));
  } else if (settings.kind === 'pingpong') {
    const left = line(1, [[1, 0]]);
    const right = line(1, [[1, 180]]);
    const feedback = gain(settings.feedback);
    const cross = gain(settings.feedback);
    input.connect(left);
    left.connect(cross).connect(right);
    right.connect(feedback).connect(left);
    feedbacks.push(feedback, cross);
    left.connect(gain(WET)).connect(merger, 0, 0);
    right.connect(gain(WET)).connect(merger, 0, 1);
  } else if (settings.kind === 'ensemble') {
    // Trois voies, chacune modulée par un LFO rapide et un lent, déphasés de 120° ; gauche = 1 + 2, droite = 2 + 3.
    const paths = [0, 120, 240].map((degrees) => {
      const delay = line(1, [
        [1, degrees],
        [SLOW_RATIO, degrees],
      ]);
      input.connect(delay);
      return delay.connect(gain(0.5));
    });
    paths[0].connect(merger, 0, 0);
    paths[1].connect(merger, 0, 0);
    paths[1].connect(merger, 0, 1);
    paths[2].connect(merger, 0, 1);
  } else {
    // Réverbération de Reid : trois lignes en série, chacune réinjectée et assombrie, toutes mélangées.
    let source: AudioNode = input;
    for (const factor of SERIES) {
      const delay = line(factor, []);
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 4500;
      nodes.push(damp);
      const feedback = gain(settings.feedback);
      source.connect(delay);
      delay.connect(damp).connect(feedback).connect(delay);
      feedbacks.push(feedback);
      toBoth(damp.connect(gain(WET / SERIES.length)));
      source = damp;
    }
  }

  return {
    input,
    set(next: EffectSettings): void {
      const now = ctx.currentTime;
      for (const { delay, factor, depths } of lines) {
        delay.delayTime.setTargetAtTime(next.time * factor, now, 0.05);
        depths.forEach((depth) => depth.gain.setTargetAtTime(swing(next) * factor, now, 0.05));
      }
      oscillators.forEach((lfo, index) => lfo.frequency.setTargetAtTime(next.rate * (next.kind === 'ensemble' && index % 2 === 1 ? SLOW_RATIO : 1), now, 0.05));
      feedbacks.forEach((feedback) => feedback.gain.setTargetAtTime(next.feedback, now, 0.05));
    },
    stop(): void {
      const now = ctx.currentTime;
      output.gain.setTargetAtTime(0, now, 0.05);
      setTimeout(() => {
        oscillators.forEach((lfo) => lfo.stop());
        nodes.forEach((node) => node.disconnect());
      }, 400);
    },
  };
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
/** Durée d'un passage de la source, en secondes (le silence qui suit laisse entendre l'effet). */
export const PASSAGE = 4;

/** Joue une fois la source dans l'entrée des effets, à partir de `at`. */
export function playSource(ctx: AudioContext, source: EffectSource, input: AudioNode, at: number): void {
  const length = source === 'pluck' ? 0.12 : 2.6;
  const notes = source === 'pluck' ? [60, 67, 64, 72].map((midi, index) => [midi, index * 0.45] as const) : [48, 55, 60, 64].map((midi) => [midi, 0] as const);
  for (const [midi, start] of notes) {
    const node = new VaNode(
      ctx,
      source === 'pluck'
        ? { wave1: 'saw', cutoff: 900, envAmount: 3, amp: [0.002, 0.25, 0, 0.12], filter: [0.002, 0.15, 0, 0.1], level: 0.34 }
        : { wave1: 'saw', cutoff: 1800, envAmount: 0, amp: [0.3, 0.4, 0.9, 0.6], level: 0.13 },
      input,
    );
    node.note(hz(midi), at + start, length);
    node.release(at - ctx.currentTime + start + length + 1);
  }
}

/** Effet en marche : la source revient toutes les `PASSAGE` secondes jusqu'à l'arrêt. */
export function startEffect(ctx: AudioContext, settings: EffectSettings): { set(settings: EffectSettings): void; stop(): void } {
  const rack = buildEffect(ctx, settings);
  let next = ctx.currentTime + 0.05;
  const schedule = (): void => {
    while (next < ctx.currentTime + 0.5) {
      playSource(ctx, settings.source, rack.input, next);
      next += PASSAGE;
    }
  };
  schedule();
  const timer = setInterval(schedule, 200);
  return {
    set: (changed) => rack.set(changed),
    stop: () => {
      clearInterval(timer);
      rack.stop();
    },
  };
}

/** Joue chaque réglage une fois, l'un après l'autre (tests d'oreille). */
export function playEffects(ctx: AudioContext, list: EffectSettings[], each: number): { stop(): void } {
  const racks = list.map((settings, index) => {
    const at = ctx.currentTime + 0.05 + index * each;
    const rack = buildEffect(ctx, settings);
    playSource(ctx, settings.source, rack.input, at);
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
