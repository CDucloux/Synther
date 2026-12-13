// Percussions de synthé : timbale, grosse caisse, caisse claire, cloche, cowbell, cymbale.
// Chaque pièce = des partiels (sinus ou carrés) qui s'éteignent chacun à leur rythme, plus un bruit filtré,
// d'après les analyses de Synth Secrets (parties 31 à 41). Le lecteur frappe la pièce en boucle ;
// chaque coup lit les réglages du moment : un réglage changé s'entend au coup suivant.
import { audioContext } from './audio';
import { whiteNoise } from './percussion';
import { roomOutput } from './room';

export const KIT_PIECES = ['timpani', 'kick', 'snare', 'bell', 'cowbell', 'cymbal'] as const;
export type KitPiece = (typeof KIT_PIECES)[number];

export interface KitSettings {
  piece: KitPiece;
  /** Accord, en demi-tons autour de la hauteur de la recette (-7 à +7). */
  tune: number;
  /** Multiplie toutes les extinctions (0,4 à 2,5). */
  decay: number;
  /** Niveau du bruit, en part de la recette (0 à 2). */
  noise: number;
  /** Timbale seulement : frappe au centre (modes circulaires) au lieu du quart du rayon. */
  center?: boolean;
}

interface Partial {
  freq: number;
  level: number;
  /** Constante de temps d'extinction (s). */
  decay: number;
  square?: boolean;
  /** Seconde étape plus longue (cowbell : impact puis queue). */
  tail?: { level: number; decay: number };
}

interface Recipe {
  partials: Partial[];
  /** Filtre sur les partiels (métaux : ne garder qu'une bande). */
  tone?: { type: BiquadFilterType; freq: number; q: number };
  noise?: { type: BiquadFilterType; freq: number; q: number; level: number; decay: number };
  /** Hauteur plus haute à l'impact (part de la fréquence) et temps de retour (s). */
  drop?: { amount: number; time: number };
  gain: number;
  /** Écart entre deux coups (s). */
  every: number;
}

/** Rapports et niveaux de la timbale frappée au quart (Reid, SS 32 : 1 ; 1,5 ; 1,98 ; 2,44, niveaux 5:4:3:1). */
const TIMPANI_EDGE: Array<[number, number, number]> = [
  [1, 5, 0.45],
  [1.5, 4, 0.73],
  [1.98, 3, 0.91],
  [2.44, 1, 0.84],
];
/** Modes circulaires 0,1, 0,2 et 0,3 rapportés au mode 1,1 (Reid, SS 31, tableau 1 : 1/1,59 ; 2,30/1,59 ; 3,60/1,59). */
const TIMPANI_CENTER: Array<[number, number, number]> = [
  [0.63, 5, 0.12],
  [1.45, 3, 0.08],
  [2.26, 2, 0.06],
  [1, 1, 0.45],
];

function recipe(settings: KitSettings): Recipe {
  const pitch = 2 ** (settings.tune / 12);
  const time = settings.decay;
  switch (settings.piece) {
    case 'timpani': {
      const modes = settings.center ? TIMPANI_CENTER : TIMPANI_EDGE;
      return {
        partials: modes.map(([ratio, level, decay]) => ({ freq: 150 * pitch * ratio, level, decay: decay * 1.4 * time })),
        noise: { type: 'bandpass', freq: 700, q: 0.8, level: 0.25, decay: 0.05 * time },
        gain: 0.5,
        every: 1.4,
      };
    }
    case 'kick':
      // Série harmonique de 43 Hz décalée de 7 Hz (Reid, SS 33), hauteur qui baisse d'environ 10 %.
      return {
        partials: [50, 93, 136, 179].map((freq, index) => ({ freq: freq * pitch, level: [1, 0.4, 0.2, 0.1][index], decay: [0.22, 0.1, 0.07, 0.05][index] * time })),
        noise: { type: 'bandpass', freq: 600, q: 0.7, level: 0.25, decay: 0.025 * time },
        drop: { amount: 0.1, time: 0.04 },
        gain: 0.8,
        every: 0.5,
      };
    case 'snare':
      // Deux modes 0,1 vers 180 et 330 Hz, bruit passé dans un coupe-bas (Reid, SS 35 et 36).
      return {
        partials: [
          { freq: 180 * pitch, level: 1, decay: 0.07 * time },
          { freq: 330 * pitch, level: 0.6, decay: 0.05 * time },
        ],
        noise: { type: 'highpass', freq: 1500, q: 0.7, level: 1.1, decay: 0.12 * time },
        gain: 0.45,
        every: 0.5,
      };
    case 'bell':
      // Coup (bruit bref), note de frappe : partiels dominants en 2:3:4, on entend la hauteur 1 absente (Reid, SS 40).
      // Partiels aigus sans rapport simple : nos valeurs, pour le côté métal.
      return {
        partials: [
          { freq: 392 * pitch, level: 1, decay: 1.6 * time },
          // Bourdon : un sous-harmonique une octave sous la note entendue, qui s'attarde (Reid, SS 40).
          { freq: 98 * pitch, level: 0.35, decay: 3 * time },
          { freq: 588 * pitch, level: 0.8, decay: 1.2 * time },
          { freq: 784 * pitch, level: 0.6, decay: 0.9 * time },
          { freq: 1045 * pitch, level: 0.3, decay: 0.3 * time },
          { freq: 1313 * pitch, level: 0.25, decay: 0.2 * time },
        ],
        noise: { type: 'bandpass', freq: 3000, q: 1.5, level: 0.5, decay: 0.015 * time },
        gain: 0.35,
        every: 1.8,
      };
    case 'cowbell':
      // Deux carrés à 587 et 845 Hz, passe-bande à 2,64 kHz, impact court puis queue (Reid, SS 41).
      return {
        partials: [587, 845].map((freq) => ({ freq: freq * pitch, level: 1, decay: 0.02 * time, square: true, tail: { level: 0.3, decay: 0.16 * time } })),
        tone: { type: 'bandpass', freq: 2640 * pitch, q: 1.2 },
        noise: { type: 'bandpass', freq: 2640, q: 1, level: 0.15, decay: 0.02 * time },
        gain: 0.7,
        every: 0.5,
      };
    case 'cymbal':
      // Six carrés sans rapport simple puis coupe-bas, comme le principe de la TR808 (Reid, SS 39) ;
      // hauteurs choisies par nous, celles de la TR808 ne sont pas données par l'article.
      return {
        partials: [300, 444, 540, 765, 789, 1170].map((freq) => ({ freq: freq * pitch, level: 1, decay: 0.5 * time, square: true })),
        tone: { type: 'highpass', freq: 6000, q: 0.7 },
        noise: { type: 'highpass', freq: 7000, q: 0.7, level: 0.6, decay: 0.45 * time },
        gain: 0.5,
        every: 1.4,
      };
  }
}

/** Un coup : tous les partiels et le bruit partent ensemble, chacun s'éteint à son rythme. */
function hit(ctx: AudioContext, settings: KitSettings, at: number, destination: AudioNode): number {
  const plan = recipe(settings);
  const out = ctx.createGain();
  out.gain.value = plan.gain;
  out.connect(destination);
  const tonal = ctx.createGain();
  if (plan.tone) {
    const filter = new BiquadFilterNode(ctx, { type: plan.tone.type, frequency: Math.min(plan.tone.freq, ctx.sampleRate * 0.45), Q: plan.tone.q });
    tonal.connect(filter).connect(out);
  } else tonal.connect(out);
  let end = at;
  const shape = (level: number, decay: number): GainNode => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.002);
    // Première seconde en courbe calculée (exponentielle), puis la suite de l'extinction.
    const curve = Float32Array.from({ length: 48 }, (_, index) => level * Math.exp(-index / 47 / decay));
    gain.gain.setValueCurveAtTime(curve, at + 0.003, 1);
    gain.gain.setTargetAtTime(0, at + 1.02, decay);
    end = Math.max(end, at + 0.003 + decay * 7);
    return gain;
  };
  const total = plan.partials.reduce((sum, partial) => sum + partial.level, 0) || 1;
  const sources: AudioScheduledSourceNode[] = [];
  for (const partial of plan.partials) {
    const osc = new OscillatorNode(ctx, { type: partial.square ? 'square' : 'sine' });
    osc.frequency.setValueAtTime(partial.freq, at);
    if (plan.drop) {
      osc.frequency.setValueAtTime(partial.freq * (1 + plan.drop.amount), at);
      osc.frequency.setTargetAtTime(partial.freq, at, plan.drop.time);
    }
    const scale = partial.square ? 0.4 : 1;
    osc.connect(shape((partial.level / total) * scale, partial.decay)).connect(tonal);
    if (partial.tail) osc.connect(shape((partial.tail.level / total) * scale, partial.tail.decay)).connect(tonal);
    sources.push(osc);
  }
  if (plan.noise && settings.noise > 0) {
    const source = new AudioBufferSourceNode(ctx, { buffer: whiteNoise(ctx), loop: true, loopStart: Math.random() });
    const filter = new BiquadFilterNode(ctx, { type: plan.noise.type, frequency: plan.noise.freq, Q: plan.noise.q });
    source.connect(filter).connect(shape(plan.noise.level * settings.noise, plan.noise.decay)).connect(out);
    sources.push(source);
  }
  for (const source of sources) {
    source.start(at);
    source.stop(end + 0.05);
  }
  sources[0]?.addEventListener('ended', () => out.disconnect());
  return plan.every;
}

/** Frappe la pièce en boucle ; chaque coup prend les réglages du moment. */
export class KitPlayer {
  onEnd: (() => void) | null = null;
  private settings: KitSettings;
  private readonly bus: GainNode;
  private next: number;
  private timer = 0;
  private count = 0;
  private done = false;

  constructor(
    private readonly ctx: AudioContext,
    settings: KitSettings,
    private readonly hits = Infinity,
  ) {
    this.settings = settings;
    this.bus = ctx.createGain();
    this.bus.connect(roomOutput(ctx));
    this.next = ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  set(settings: KitSettings): void {
    this.settings = settings;
  }

  private schedule(): void {
    while (!this.done && this.next < this.ctx.currentTime + 0.12) {
      if (this.count >= this.hits) {
        window.clearInterval(this.timer);
        this.done = true;
        window.setTimeout(() => this.onEnd?.(), 1500);
        return;
      }
      this.next += hit(this.ctx, this.settings, this.next, this.bus);
      this.count += 1;
    }
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.done = true;
    this.onEnd = null;
    const now = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0, now, 0.02);
    window.setTimeout(() => this.bus.disconnect(), 300);
  }
}

export function playKit(settings: KitSettings): KitPlayer | null {
  const ctx = audioContext();
  return ctx ? new KitPlayer(ctx, settings) : null;
}

/** Test d'oreille : chaque réglage frappé quelques fois, l'un après l'autre. */
export function playKits(list: KitSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: KitPlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new KitPlayer(ctx, settings, Math.max(2, Math.floor((seconds - 1) / recipe(settings).every)));
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
