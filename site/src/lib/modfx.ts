// Effets de modulation (module Effets, leçon « Chorus, flanger, phaser, trémolo »). Un retard qui bouge
// (Dattorro, JAES 1997, partie 2 ; J. O. Smith, Physical Audio Signal Processing) ou une chaîne de passe-tout
// qui bouge (phaser), ou un gain qui bouge (trémolo). Chaque montage suit le schéma de Dattorro :
// sortie = blend × direct + feedforward × retardé, la ligne pouvant être réinjectée (feedback).
// Les plages de retard viennent de son tableau 7 (vibrato 0 à 5 ms, flange 0 à 10 ms, chorus 1 à 30 ms).
// La courbe de réponse est calculée sur le même modèle que le son (mêmes retards, mêmes filtres).
import { dryOutput } from './room';
import { playSource, PASSAGE, type EffectSource } from './effects';

export type ModMode = 'vibrato' | 'chorus' | 'flanger' | 'juno' | 'phaser' | 'tremolo';
export const MOD_MODES: ModMode[] = ['chorus', 'flanger', 'phaser', 'tremolo', 'vibrato', 'juno'];

export interface ModFxSettings {
  mode: ModMode;
  source: EffectSource;
  /** Vitesse du LFO, en hertz. */
  rate: number;
  /** Profondeur, 0 à 1. */
  depth: number;
  /** Réinjection de la ligne (flanger, chorus), 0 à 0,9. */
  feedback: number;
}

/** Montage d'un mode : retard central et excursion maximale (secondes), mélange direct et retardé, forme du LFO. */
interface DelayShape {
  center: number;
  swing: number;
  blend: number;
  forward: number;
  wave: OscillatorType;
}

/** Retards : vibrato et flanger dans les premières millisecondes, chorus vers 15 ms (Dattorro, tableau 7 ; Reid). */
const SHAPES: Record<'vibrato' | 'chorus' | 'flanger' | 'juno', DelayShape> = {
  vibrato: { center: 0.003, swing: 0.0025, blend: 0, forward: 1, wave: 'sine' },
  flanger: { center: 0.0026, swing: 0.0024, blend: Math.SQRT1_2, forward: Math.SQRT1_2, wave: 'triangle' },
  chorus: { center: 0.015, swing: 0.006, blend: 1, forward: Math.SQRT1_2, wave: 'sine' },
  // Chorus à BBD en stéréo : deux lignes modulées en sens opposés, son direct des deux côtés (réglages choisis à l'oreille).
  juno: { center: 0.0055, swing: 0.0032, blend: 1, forward: 0.85, wave: 'triangle' },
};

/** Phaser : deux paires de passe-tout du premier ordre (biquads à Q = 0,5), la seconde trois fois plus haut. */
const PHASER_CENTER = 700;
const PHASER_RATIO = 3;
const PHASER_Q = 0.5;

export const isDelayMode = (mode: ModMode): mode is keyof typeof SHAPES => mode in SHAPES;
export const usesFeedback = (mode: ModMode): boolean => mode === 'flanger' || mode === 'chorus';

/** Excursion du retard, en secondes. */
export const delaySwing = (settings: ModFxSettings): number => (isDelayMode(settings.mode) ? SHAPES[settings.mode].swing * settings.depth : 0);
/** Retard central, en secondes. */
export const delayCenter = (settings: ModFxSettings): number => (isDelayMode(settings.mode) ? SHAPES[settings.mode].center : 0);

/**
 * Écart de hauteur maximal, en cents : un retard qui varie de dτ/dt change la hauteur du facteur 1 - dτ/dt
 * (effet Doppler, Smith et Dattorro). Sinus d'amplitude A : pente maximale 2πfA ; triangle : 4fA.
 */
export function pitchCents(settings: ModFxSettings): number {
  if (!isDelayMode(settings.mode)) return 0;
  const swing = delaySwing(settings);
  const slope = SHAPES[settings.mode].wave === 'sine' ? 2 * Math.PI * settings.rate * swing : 4 * settings.rate * swing;
  return 1200 * Math.log2(1 + slope);
}

/** Fréquence de coupure de chaque paire du phaser, pour une position du LFO entre -1 et 1. */
export function phaserBreaks(settings: ModFxSettings, position: number): number[] {
  const base = PHASER_CENTER * Math.pow(2, position * settings.depth * 1.6);
  return [base, base * PHASER_RATIO];
}

/** Gain (en dB) du montage à la fréquence `freq`, pour une position du LFO entre -1 et 1. */
export function response(settings: ModFxSettings, freq: number, position: number): number {
  const omega = 2 * Math.PI * freq;
  if (isDelayMode(settings.mode)) {
    const shape = SHAPES[settings.mode];
    const tau = shape.center + position * delaySwing(settings);
    const feedback = usesFeedback(settings.mode) ? settings.feedback : 0;
    // Retardé et réinjecté : e^{-jωτ} / (1 - g e^{-jωτ}).
    const cos = Math.cos(omega * tau);
    const sin = -Math.sin(omega * tau);
    const denRe = 1 - feedback * cos;
    const denIm = -feedback * sin;
    const den = denRe * denRe + denIm * denIm;
    const wetRe = (cos * denRe + sin * denIm) / den;
    const wetIm = (sin * denRe - cos * denIm) / den;
    const re = shape.blend + shape.forward * wetRe;
    const im = shape.forward * wetIm;
    const norm = shape.blend + shape.forward / (1 - feedback);
    return 20 * Math.log10(Math.max(1e-4, Math.hypot(re, im) / norm));
  }
  if (settings.mode === 'phaser') {
    // Passe-tout du second ordre (s² - sω0/Q + ω0²) / (s² + sω0/Q + ω0²) : phase seulement.
    let phase = 0;
    for (const breakFreq of phaserBreaks(settings, position)) {
      const w0 = 2 * Math.PI * breakFreq;
      phase += -2 * Math.atan2((omega * w0) / PHASER_Q, w0 * w0 - omega * omega);
    }
    // Moitié direct, moitié déphasé (Smith : g = 1, normalisé par 2).
    return 20 * Math.log10(Math.max(1e-4, Math.hypot(1 + Math.cos(phase), Math.sin(phase)) / 2));
  }
  return 0;
}

/** Trémolo : gain entre 1 - depth et 1, en sinus. */
export const tremoloGain = (settings: ModFxSettings, phase: number): number => 1 - (settings.depth * (1 - Math.cos(phase))) / 2;

export interface ModRack {
  input: GainNode;
  set(settings: ModFxSettings): void;
  stop(): void;
}

/** Monte l'effet du réglage sur la sortie sans réverbération (on entend l'effet seul). */
export function buildModFx(ctx: AudioContext, settings: ModFxSettings): ModRack {
  const input = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  const output = ctx.createGain();
  merger.connect(output).connect(dryOutput(ctx));
  const nodes: AudioNode[] = [input, merger, output];
  const lfos: OscillatorNode[] = [];
  /** Réglages à suivre en direct : chaque fonction reçoit le nouveau réglage. */
  const live: ((next: ModFxSettings, now: number) => void)[] = [];
  const gain = (value: number): GainNode => {
    const node = ctx.createGain();
    node.gain.value = value;
    nodes.push(node);
    return node;
  };
  const lfo = (wave: OscillatorType, invert = false): AudioNode => {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = settings.rate;
    osc.start();
    lfos.push(osc);
    live.push((next, now) => osc.frequency.setTargetAtTime(next.rate, now, 0.05));
    return invert ? osc.connect(gain(-1)) : osc;
  };
  const toBoth = (node: AudioNode): void => {
    node.connect(merger, 0, 0);
    node.connect(merger, 0, 1);
  };

  if (isDelayMode(settings.mode)) {
    const shape = SHAPES[settings.mode];
    const sides = settings.mode === 'juno' ? [0, 1] : [2];
    for (const side of sides) {
      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = shape.center;
      nodes.push(delay);
      const swing = gain(delaySwing(settings));
      lfo(shape.wave, side === 1).connect(swing).connect(delay.delayTime);
      live.push((next, now) => swing.gain.setTargetAtTime(delaySwing(next), now, 0.05));
      const feedback = gain(usesFeedback(settings.mode) ? settings.feedback : 0);
      live.push((next, now) => feedback.gain.setTargetAtTime(usesFeedback(next.mode) ? next.feedback : 0, now, 0.05));
      input.connect(delay);
      delay.connect(feedback).connect(delay);
      let wet: AudioNode = delay.connect(gain(shape.forward));
      if (settings.mode === 'juno') {
        // Filtres autour du BBD : le signal retardé perd ses aigus.
        const smooth = ctx.createBiquadFilter();
        smooth.type = 'lowpass';
        smooth.frequency.value = 7000;
        nodes.push(smooth);
        wet = wet.connect(smooth);
      }
      const dry = input.connect(gain(shape.blend));
      const scale = 1 / (shape.blend + shape.forward);
      if (side === 2) {
        toBoth(dry.connect(gain(scale)));
        toBoth(wet.connect(gain(scale)));
      } else {
        dry.connect(gain(scale)).connect(merger, 0, side);
        wet.connect(gain(scale)).connect(merger, 0, side);
      }
    }
  } else if (settings.mode === 'phaser') {
    const filters = [1, PHASER_RATIO].map((ratio) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'allpass';
      filter.Q.value = PHASER_Q;
      filter.frequency.value = PHASER_CENTER * ratio;
      nodes.push(filter);
      return { filter, ratio };
    });
    // LFO en sinus vers la coupure : ±depth autour du centre (en hertz, approximation de la courbe en octaves).
    const sweep = lfo('sine');
    for (const { filter, ratio } of filters) {
      const amount = gain(PHASER_CENTER * ratio * settings.depth * 0.8);
      sweep.connect(amount).connect(filter.frequency);
      live.push((next, now) => amount.gain.setTargetAtTime(PHASER_CENTER * ratio * next.depth * 0.8, now, 0.05));
    }
    const chain = filters.reduce<AudioNode>((node, { filter }) => node.connect(filter), input);
    toBoth(input.connect(gain(0.5)));
    toBoth(chain.connect(gain(0.5)));
  } else {
    // Trémolo : un VCA dont le gain oscille entre 1 - depth et 1.
    const vca = gain(1 - settings.depth / 2);
    const amount = gain(settings.depth / 2);
    lfo('sine').connect(amount).connect(vca.gain);
    live.push((next, now) => {
      vca.gain.setTargetAtTime(1 - next.depth / 2, now, 0.05);
      amount.gain.setTargetAtTime(next.depth / 2, now, 0.05);
    });
    toBoth(input.connect(vca));
  }

  return {
    input,
    set(next: ModFxSettings): void {
      const now = ctx.currentTime;
      live.forEach((update) => update(next, now));
    },
    stop(): void {
      output.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => {
        lfos.forEach((osc) => osc.stop());
        nodes.forEach((node) => node.disconnect());
      }, 400);
    },
  };
}

/** Effet en marche : la source revient toutes les `PASSAGE` secondes jusqu'à l'arrêt. */
export function startModFx(ctx: AudioContext, settings: ModFxSettings): { set(settings: ModFxSettings): void; stop(): void } {
  const rack = buildModFx(ctx, settings);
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
export function playModFxs(ctx: AudioContext, list: ModFxSettings[], each: number): { stop(): void } {
  const racks = list.map((settings, index) => {
    const at = ctx.currentTime + 0.05 + index * each;
    const rack = buildModFx(ctx, settings);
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
