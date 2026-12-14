// Le son de la basse avant les effets : où le micro écoute, où le doigt attaque, ce que fait l'égaliseur
// de l'ampli. Une corde à vide pincée est un peigne : l'harmonique k vaut sin(kπ·Rp) · sin(kπ·Rd) / k,
// Rp et Rd étant les distances de l'attaque et du micro au chevalet, rapportées à la longueur de la corde
// (Mohamad, Harte et Dixon, DAFx 2017, éq. 1). Premier creux du micro : f0 · L / d (Tillman).
// Égaliseur : bandes et plages du manuel de l'Ampeg SVT-7PRO ; type de filtre de chaque bande (plateau ou
// cloche) et largeur choisis par nous, le manuel ne les donne pas.
// La boucle joue une note toutes les `STEP` secondes ; chaque note lit les réglages au moment où elle part,
// l'égaliseur suit tout de suite.

import { audioContext, bassOutput, StringNote } from './audio';

/** Diapason d'une basse longue (Fender Precision et Jazz), en millimètres. */
export const SCALE_MM = 864;
/** Mi grave à vide (Mi0 en FR, E1 en EN), en hertz. */
export const LOW_E = 41.2;
/** Riff de la carte : Mi, Mi, La, Mi à vide. */
const RIFF = [41.2, 41.2, 55, 41.2];
const STEP = 0.5;
const AHEAD = 0.12;

/** Où l'on écoute et où l'on attaque, en millimètres depuis le chevalet. */
export interface PickupSettings {
  pickup: number;
  pluck: number;
}

/** Niveau relatif des `count` premières harmoniques (1 = la plus forte). */
export function combLevels(settings: PickupSettings, count = 24): number[] {
  const rp = settings.pluck / SCALE_MM;
  const rd = settings.pickup / SCALE_MM;
  const raw = Array.from({ length: count }, (_, index) => {
    const k = index + 1;
    return Math.abs(Math.sin(k * Math.PI * rp) * Math.sin(k * Math.PI * rd)) / k;
  });
  const top = Math.max(...raw, 1e-9);
  return raw.map((value) => value / top);
}

/** Premier creux dû au micro (ou à l'attaque) placé à `mm` du chevalet, pour une corde de fréquence `freq`. */
export function firstNull(freq: number, mm: number): number {
  return (freq * SCALE_MM) / mm;
}

/** Réglages de l'égaliseur, d'après la façade du SVT-7PRO. */
export interface EqSettings {
  bass: number;
  mid: number;
  midFreq: number;
  treble: number;
  ultraLo: boolean;
  ultraHi: boolean;
}

export const EQ_FLAT: EqSettings = { bass: 0, mid: 0, midFreq: 800, treble: 0, ultraLo: false, ultraHi: false };
/** Fréquences du sélecteur FREQUENCY de la bande médium (positions 1 à 5). */
export const MID_FREQS = [220, 450, 800, 1600, 3000];
/** Plages en décibels. */
export const EQ_RANGE = { bass: [-12, 12], mid: [-20, 10], treble: [-20, 15] } as const;

/** Les filtres de l'égaliseur, dans l'ordre : grave, médium, aigu, Ultra Lo (40 Hz, 500 Hz), Ultra Hi. */
interface EqBands {
  input: GainNode;
  filters: BiquadFilterNode[];
}

function band(ctx: AudioContext, type: BiquadFilterType, freq: number, q = 0.9): BiquadFilterNode {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  return filter;
}

function buildEq(ctx: AudioContext): EqBands {
  const input = ctx.createGain();
  const filters = [
    band(ctx, 'lowshelf', 40),
    band(ctx, 'peaking', 800),
    band(ctx, 'highshelf', 4000),
    band(ctx, 'peaking', 40),
    band(ctx, 'peaking', 500, 0.7),
    band(ctx, 'highshelf', 8000),
  ];
  let node: AudioNode = input;
  for (const filter of filters) node = node.connect(filter);
  node.connect(bassOutput(ctx));
  return { input, filters };
}

/** Gains (dB) et fréquences de chaque filtre pour ces réglages. */
function eqTargets(settings: EqSettings): { gain: number; freq?: number }[] {
  return [
    { gain: settings.bass },
    { gain: settings.mid, freq: settings.midFreq },
    { gain: settings.treble },
    { gain: settings.ultraLo ? 2 : 0 },
    { gain: settings.ultraLo ? -10 : 0 },
    { gain: settings.ultraHi ? 9 : 0 },
  ];
}

/** Courbe de l'égaliseur en décibels aux fréquences `freqs` (calculée par les filtres du navigateur). */
export function eqCurve(settings: EqSettings, freqs: number[]): number[] {
  const ctx = audioContext();
  if (!ctx) return freqs.map(() => 0);
  const grid = new Float32Array(freqs);
  const total = new Float32Array(freqs.length).fill(1);
  const magnitude = new Float32Array(freqs.length);
  const phase = new Float32Array(freqs.length);
  const types: [BiquadFilterType, number, number][] = [
    ['lowshelf', 40, 0.9], ['peaking', settings.midFreq, 0.9], ['highshelf', 4000, 0.9],
    ['peaking', 40, 0.9], ['peaking', 500, 0.7], ['highshelf', 8000, 0.9],
  ];
  const targets = eqTargets(settings);
  types.forEach(([type, freq, q], index) => {
    const filter = band(ctx, type, freq, q);
    filter.gain.value = targets[index].gain;
    filter.getFrequencyResponse(grid, magnitude, phase);
    for (let i = 0; i < total.length; i++) total[i] *= magnitude[i];
  });
  return Array.from(total, (value) => 20 * Math.log10(Math.max(value, 1e-6)));
}

/** Boucle du riff : chaque note lit `pickup()` en partant ; l'égaliseur (s'il y en a un) suit `eq()` en direct. */
export class ToneLoop {
  private readonly ctx: AudioContext;
  private readonly eqBands: EqBands | null;
  private notes: StringNote[] = [];
  private timer = 0;
  private next = 0;
  private index = 0;

  constructor(
    ctx: AudioContext,
    private readonly pickup: () => PickupSettings,
    withEq: boolean,
  ) {
    this.ctx = ctx;
    this.eqBands = withEq ? buildEq(ctx) : null;
    this.next = ctx.currentTime + 0.05;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 40);
  }

  private tick(): void {
    while (this.next < this.ctx.currentTime + AHEAD) {
      const { pickup, pluck } = this.pickup();
      const freq = RIFF[this.index % RIFF.length];
      const note = new StringNote(
        this.ctx,
        freq,
        { string: true, level: 0.55, fret: 0, pickup: pickup / SCALE_MM, pluck: pluck / SCALE_MM, tone: 4200, at: this.next, length: STEP * 0.9, velocity: this.index % 2 ? 0.7 : 0.9 },
        this.eqBands?.input,
      );
      this.notes = [...this.notes.slice(-3), note];
      this.index++;
      this.next += STEP;
    }
  }

  /** Applique l'égaliseur tout de suite (glissé de 20 ms). */
  setEq(settings: EqSettings): void {
    if (!this.eqBands) return;
    const now = this.ctx.currentTime;
    eqTargets(settings).forEach((target, index) => {
      const filter = this.eqBands!.filters[index];
      filter.gain.setTargetAtTime(target.gain, now, 0.02);
      if (target.freq !== undefined) filter.frequency.setTargetAtTime(target.freq, now, 0.02);
    });
  }

  stop(): void {
    window.clearInterval(this.timer);
    for (const note of this.notes) note.stop();
    this.notes = [];
    const bands = this.eqBands;
    if (bands) window.setTimeout(() => bands.input.disconnect(), 600);
  }
}

/** Lance la boucle (null si le son n'est pas disponible). */
export function startToneLoop(pickup: () => PickupSettings, withEq: boolean): ToneLoop | null {
  const ctx = audioContext();
  return ctx ? new ToneLoop(ctx, pickup, withEq) : null;
}
