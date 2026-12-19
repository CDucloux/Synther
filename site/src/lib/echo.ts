// Delay et looper (module Effets, leçon « Délai et looper »). Une ligne réinjectée dont la boucle contient ce
// qu'une bande ou un BBD ajoute à chaque passage (Reid, Synth Secrets 61 ; Dattorro, JAES 1997, note 82 : filtres
// passe-bas dans la boucle pour simuler l'absorption ; manuel Roland RE-202 : REPEAT RATE, INTENSITY qui fait
// osciller, SATURATION, WOW & FLUTTER). Le retard peut se caler sur le tempo. Mode looper : une longue boucle
// presque sans perte où chaque phrase s'ajoute aux précédentes (système à deux Revox d'Eno et Fripp).
import { VaNode } from './va';
import { dryOutput } from './room';

export type EchoSource = 'beat' | 'drone';

export interface EchoSettings {
  source: EchoSource;
  /** Tempo de la source, en BPM. */
  tempo: number;
  /** Retard, en secondes. */
  time: number;
  /** Réinjection : 0 à 1,05 (au-delà de 1, la boucle s'emballe et la saturation la borne). */
  feedback: number;
  /** Couleur de la boucle, 0 (sombre, bande usée) à 1 (net, numérique). */
  tone: number;
  /** Instabilité de la bande, 0 à 1. */
  wow: number;
  /** Saturation dans la boucle, 0 à 1. */
  drive: number;
  /** Échos alternés gauche et droite. */
  pingpong: boolean;
}

/** Valeurs de note : part d'une noire. */
export const DIVISIONS = { '1/4': 1, '1/8.': 0.75, '1/8': 0.5, '1/8T': 1 / 3, '1/16': 0.25 } as const;
export type Division = keyof typeof DIVISIONS;
/** Retard d'une valeur de note au tempo donné : 60 / BPM secondes par noire. */
export const divisionTime = (tempo: number, division: Division): number => (60 / tempo) * DIVISIONS[division];

/** Coupure du passe-bas de la boucle, en hertz. */
export const toneCutoff = (tone: number): number => 1500 * Math.pow(10, tone);
/** Perte d'un tour de boucle dans les aigus, mesurée vers 3 kHz (pour le tracé) : 1 pôle. */
const loopLoss = (tone: number): number => 1 / Math.sqrt(1 + Math.pow(3000 / toneCutoff(tone), 2));

/** Gain d'un tour de boucle (en amplitude), sans la saturation. */
export const roundTrip = (settings: EchoSettings): number => Math.min(1, settings.feedback);
/** Nombre de répétitions avant de tomber 60 dB sous la première (infini si la boucle ne perd rien). */
export function repeatsTo60(settings: EchoSettings): number {
  const gain = roundTrip(settings);
  if (gain <= 0) return 1;
  if (gain >= 1) return Infinity;
  return 1 + Math.ceil(60 / (-20 * Math.log10(gain)));
}

/** Une note de la source et ses échos, pour le tracé : temps, niveau, côté (0 gauche, 1 droite, 2 les deux), aigus restants. */
export interface EchoTap {
  time: number;
  level: number;
  side: 0 | 1 | 2;
  bright: number;
  dry: boolean;
}

/** Notes de la source sur une mesure de 4/4 (temps en noires) et leur hauteur MIDI. */
const BEAT_NOTES: [number, number][] = [
  [0, 64],
  [1, 67],
  [2, 71],
  [3, 67],
];
/** Mode looper : une note longue toutes les deux mesures, prise dans une gamme pentatonique. */
const DRONE_NOTES = [57, 60, 64, 67, 69, 72, 64, 62];

/** Réponse sur `span` secondes : chaque note de la mesure, puis ses échos. */
export function echoTaps(settings: EchoSettings, span: number): EchoTap[] {
  const beat = 60 / settings.tempo;
  const result: EchoTap[] = [];
  const notes = settings.source === 'beat' ? BEAT_NOTES.map(([at]) => at * beat) : [0];
  for (const start of notes) {
    result.push({ time: start, level: 1, side: 2, bright: 1, dry: true });
    let level = 0.8;
    let bright = 1;
    for (let repeat = 1; start + repeat * settings.time <= span && level > 0.004; repeat++) {
      const side = settings.pingpong ? ((repeat % 2 === 1 ? 0 : 1) as 0 | 1) : 2;
      result.push({ time: start + repeat * settings.time, level: Math.min(1, level), side, bright, dry: false });
      level *= Math.min(1.0, settings.feedback) * (1 - 0.15 * settings.drive);
      bright *= loopLoss(settings.tone);
    }
  }
  return result.sort((first, second) => first.time - second.time);
}

/** Courbe de saturation douce (tanh), normalisée pour que les petits signaux passent à gain 1. */
function saturation(drive: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1025);
  const push = 1 + drive * 3;
  for (let index = 0; index < curve.length; index++) {
    const input = (index / 512 - 1) * 2;
    curve[index] = Math.tanh(input * push) / push;
  }
  return curve;
}

export interface EchoRack {
  input: GainNode;
  set(settings: EchoSettings): void;
  stop(): void;
}

/** Monte la boucle : retard, passe-bas et coupe-bas, saturation, réinjection ; une ou deux lignes (ping-pong). */
export function buildEcho(ctx: AudioContext, settings: EchoSettings): EchoRack {
  const input = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  const output = ctx.createGain();
  merger.connect(output).connect(dryOutput(ctx));
  const nodes: AudioNode[] = [input, merger, output];
  const lfos: OscillatorNode[] = [];
  const live: ((next: EchoSettings, now: number) => void)[] = [];
  const gain = (value: number): GainNode => {
    const node = ctx.createGain();
    node.gain.value = value;
    nodes.push(node);
    return node;
  };
  // Instabilité de la bande : wow lent (0,6 Hz) et flutter rapide (7 Hz) sur le retard.
  const wobble = (hz: number, amount: number): AudioNode => {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    osc.start();
    lfos.push(osc);
    const depth = gain(amount * settings.wow);
    live.push((next, now) => depth.gain.setTargetAtTime(amount * next.wow, now, 0.1));
    return osc.connect(depth);
  };
  const wow = wobble(0.6, 0.002);
  const flutter = wobble(7, 0.00015);

  /** Une ligne : retard puis traitement de la boucle ; renvoie l'entrée de la ligne et sa sortie traitée. */
  const line = (): { delay: DelayNode; out: AudioNode } => {
    const delay = ctx.createDelay(8);
    delay.delayTime.value = settings.time;
    wow.connect(delay.delayTime);
    flutter.connect(delay.delayTime);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.Q.value = 0.5;
    lowpass.frequency.value = toneCutoff(settings.tone);
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 90;
    const shaper = ctx.createWaveShaper();
    shaper.curve = saturation(settings.drive);
    shaper.oversample = '2x';
    nodes.push(delay, lowpass, highpass, shaper);
    live.push((next, now) => {
      delay.delayTime.setTargetAtTime(next.time, now, 0.08);
      lowpass.frequency.setTargetAtTime(toneCutoff(next.tone), now, 0.05);
    });
    let curveDrive = settings.drive;
    live.push((next) => {
      if (Math.abs(next.drive - curveDrive) > 0.02) {
        curveDrive = next.drive;
        shaper.curve = saturation(next.drive);
      }
    });
    return { delay, out: delay.connect(lowpass).connect(highpass).connect(shaper) };
  };
  const feedbackGain = (): GainNode => {
    const node = gain(settings.feedback);
    live.push((next, now) => node.gain.setTargetAtTime(next.feedback, now, 0.05));
    return node;
  };

  // Son direct au centre.
  input.connect(merger, 0, 0);
  input.connect(merger, 0, 1);
  const wet = 0.8;
  if (settings.pingpong) {
    const left = line();
    const right = line();
    input.connect(left.delay);
    left.out.connect(feedbackGain()).connect(right.delay);
    right.out.connect(feedbackGain()).connect(left.delay);
    // Premier écho à gauche : la sortie de la ligne gauche porte les échos impairs.
    left.out.connect(gain(wet)).connect(merger, 0, 0);
    right.out.connect(gain(wet)).connect(merger, 0, 1);
  } else {
    const single = line();
    input.connect(single.delay);
    single.out.connect(feedbackGain()).connect(single.delay);
    const out = single.out.connect(gain(wet));
    out.connect(merger, 0, 0);
    out.connect(merger, 0, 1);
  }

  return {
    input,
    set(next: EchoSettings): void {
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

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Une note de la source à `at` : pincée et brève (mesure), ou longue et douce (looper). */
function note(ctx: AudioContext, input: AudioNode, midi: number, at: number, long: boolean): void {
  const node = new VaNode(
    ctx,
    long
      ? { wave1: 'triangle', cutoff: 1400, envAmount: 0, amp: [0.15, 0.4, 0.7, 0.8], level: 0.2 }
      : { wave1: 'saw', cutoff: 1100, envAmount: 3, amp: [0.002, 0.22, 0, 0.1], filter: [0.002, 0.14, 0, 0.1], level: 0.3 },
    input,
  );
  const length = long ? 1.2 : 0.1;
  node.note(hz(midi), at, length);
  node.release(at - ctx.currentTime + length + 1.2);
}

/**
 * Joue la source dans `input` à partir de `at`, passage numéro `pass` : une mesure de noires puis une mesure
 * de silence (on entend les échos remplir le vide), ou, en looper, une note longue toutes les deux mesures.
 * Renvoie la durée du passage.
 */
export function playEchoSource(ctx: AudioContext, settings: EchoSettings, input: AudioNode, at: number, pass: number): number {
  const beat = 60 / settings.tempo;
  if (settings.source === 'drone') {
    note(ctx, input, DRONE_NOTES[pass % DRONE_NOTES.length], at, true);
    return 8 * beat;
  }
  for (const [start, midi] of BEAT_NOTES) note(ctx, input, midi, at + start * beat, false);
  return 8 * beat;
}

/** Delay en marche : la source revient à chaque passage jusqu'à l'arrêt. */
export function startEcho(ctx: AudioContext, settings: EchoSettings): { set(settings: EchoSettings): void; stop(): void } {
  const rack = buildEcho(ctx, settings);
  let current = settings;
  let next = ctx.currentTime + 0.05;
  let pass = 0;
  const schedule = (): void => {
    while (next < ctx.currentTime + 0.5) next += playEchoSource(ctx, current, rack.input, next, pass++);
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
export function playEchoes(ctx: AudioContext, list: EchoSettings[], each: number): { stop(): void } {
  const racks = list.map((settings, index) => {
    const at = ctx.currentTime + 0.05 + index * each;
    const rack = buildEcho(ctx, settings);
    playEchoSource(ctx, settings, rack.input, at, 0);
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
