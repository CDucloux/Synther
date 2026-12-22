// Slap : le groove de « Higher Ground » (Red Hot Chili Peppers), d'après la transcription de bonedo (12/8,
// pouce sur Mi et La, pop sur Ré et Sol). Joué aux doigts ou en slap sur la corde calculée (`StringNote`).
// Modèle simplifié, choisi par nous (aucune mesure publiée trouvée) : en slap, l'attaque se fait en bout de
// manche (près de 0,3 de la corde depuis le chevalet), plus fort, plus clair, et la corde frappe les frettes :
// un court claquement de bruit aigu s'ajoute à chaque note, plus fort sur un pop que sur un coup de pouce.
// La boucle lit les réglages à chaque note : un changement s'entend à la note suivante.

import { audioContext, bassOutput, StringNote } from './audio';
import { parseTab, tabFreq, type TabStep } from './music';

export type SlapTechnique = 'fingers' | 'slap';
export const SLAP_TECHNIQUES: SlapTechnique[] = ['fingers', 'slap'];

export interface SlapSettings {
  technique: SlapTechnique;
  /** Claquement sur les frettes, de 0 à 1 (slap seulement). */
  click: number;
  /** Tempo en noires pointées par minute. */
  bpm: number;
}

/** Deux mesures de 12/8 en croches (bonedo, « Higher Ground », groove). */
export const HIGHER_GROUND = 'E0 ~ E0 D2 ~ E0 E3 E3 D5 E5 E5 D7 E0 ~ E0 D2 ~ E0 E3 E3 G0 E5 D7 E5.';
const PER_BEAT = 3;
const AHEAD = 0.15;

/** Pouce sur les cordes graves, pop (index qui tire la corde) sur les aiguës, comme sur la transcription. */
export function strokeOf(step: TabStep): 'thumb' | 'pop' | null {
  if (step.string === null) return null;
  return step.string === 'E' || step.string === 'A' ? 'thumb' : 'pop';
}

let noise: AudioBuffer | null = null;
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.05), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  return noise;
}

/** Claquement de la corde sur les frettes : bruit filtré autour de 3 kHz, éteint en 12 ms. */
function fretClick(ctx: AudioContext, at: number, level: number): void {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 3000;
  band.Q.value = 0.8;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(level, at);
  amp.gain.setTargetAtTime(0, at + 0.002, 0.012);
  source.connect(band).connect(amp).connect(bassOutput(ctx));
  source.start(at);
  source.stop(at + 0.05);
  source.onended = () => amp.disconnect();
}

export class SlapLoop {
  private readonly ctx: AudioContext;
  private readonly steps = parseTab(HIGHER_GROUND);
  private notes: StringNote[] = [];
  private timer = 0;
  private next: number;
  private index = 0;

  constructor(
    ctx: AudioContext,
    private readonly settings: () => SlapSettings,
  ) {
    this.ctx = ctx;
    this.next = ctx.currentTime + 0.06;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 40);
  }

  private tick(): void {
    while (this.next < this.ctx.currentTime + AHEAD) {
      const { technique, click, bpm } = this.settings();
      const step = 60 / bpm / PER_BEAT;
      const at = this.index % this.steps.length;
      const item = this.steps[at];
      const stroke = strokeOf(item);
      if (stroke && item.string && item.fret !== null) {
        let length = 1;
        while (this.steps[(at + length) % this.steps.length].tie && length < this.steps.length) length++;
        const slap = technique === 'slap';
        const pop = stroke === 'pop';
        const note = new StringNote(this.ctx, tabFreq(item.string, item.fret), {
          string: true,
          level: slap ? (pop ? 0.62 : 0.56) : 0.5,
          fret: item.fret,
          ghost: item.ghost,
          pluck: slap ? 0.3 : 0.14,
          pickup: 0.17,
          tone: slap ? 6000 : 2200,
          velocity: slap ? 1 : at % PER_BEAT === 0 ? 0.85 : 0.65,
          at: this.next,
          length: step * length * 0.92,
        });
        this.notes = [...this.notes.slice(-6), note];
        if (slap && click > 0) fretClick(this.ctx, this.next, click * (pop ? 0.32 : 0.16) * (item.ghost ? 1.4 : 1));
      }
      this.index++;
      this.next += step;
    }
  }

  stop(): void {
    window.clearInterval(this.timer);
    for (const note of this.notes) note.stop();
    this.notes = [];
  }
}

/** Lance la boucle (null si le son n'est pas disponible). */
export function startSlap(settings: () => SlapSettings): SlapLoop | null {
  const ctx = audioContext();
  return ctx ? new SlapLoop(ctx, settings) : null;
}

/** Test d'oreille : `bars` passages du groove avec ces réglages, l'un après l'autre (`each` secondes chacun). */
export function playSlaps(list: SlapSettings[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: SlapLoop | null = null;
  let index = 0;
  const run = (): void => {
    current?.stop();
    if (index >= list.length) return;
    const settings = list[index++];
    current = new SlapLoop(ctx, () => settings);
    timer = window.setTimeout(run, each * 1000);
  };
  let timer = 0;
  run();
  return {
    stop: () => {
      window.clearTimeout(timer);
      current?.stop();
      current = null;
    },
  };
}
