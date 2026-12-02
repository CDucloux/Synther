// Piano de synthé (Synth Secrets n° 42 à 45) : le piano « H1: Acoustic Piano » du Roland Super JX10,
// d'après l'analyse de Reid. Deux patchs superposés :
// - Piano 1B : carré 8' (maître, à 25 % au mélangeur) et scie 4' synchronisée, 14 demi-tons et 10 cents
//   plus haut ; une enveloppe très rapide balaie la hauteur de l'esclave au début : un éclair de timbre,
//   le « clunk » du marteau. Passe-bas au milieu, suivi du clavier faible, enveloppe sans maintien.
// - Piano 1A : scie maître et impulsion esclave près de 33 demi-tons plus haut, sans balayage : plus
//   brillant, plus de corps. Superposé au 1B, un peu désaccordé, il rend le son plus riche et vivant.
// Le toucher (vélocité) règle le volume et la brillance ; dans l'aigu, les notes sont plus brillantes
// mais s'éteignent plus vite. Les valeurs du JX10 (échelles 0 à 99) n'ont pas d'unité publiée : les
// temps et profondeurs ci-dessous sont reconstitués à l'oreille dans ces proportions.
// Chaque note de la phrase est créée au moment où elle part : changer un réglage agit à la note suivante.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export type PianoRegister = 'low' | 'middle' | 'high';

export interface PianoSettings {
  register: PianoRegister;
  /** Toucher, 0 (doux) à 1 (fort). */
  velocity: number;
  /** Balayage de synchro au début de la note (le « clunk » du Piano 1B). */
  sweep: boolean;
  /** Deuxième couche (Piano 1A), un peu désaccordée. */
  layer: boolean;
}

/** Position dans le clavier, 0 (grave) à 1 (aigu), pour chaque registre. */
const PLACE: Record<PianoRegister, number> = { low: 0.15, middle: 0.5, high: 0.85 };
/** Do de chaque registre (Do1, Do3, Do5 en notation française). */
export const PIANO_ROOT: Record<PianoRegister, number> = { low: 65.41, middle: 261.63, high: 1046.5 };

/** Phrase de la carte : demi-tons au-dessus du Do, départ (secondes), et toucher relatif. */
export const PIANO_PHRASE = [
  { step: 0, at: 0, touch: 1 },
  { step: 4, at: 0.55, touch: 0.8 },
  { step: 7, at: 1.1, touch: 0.9 },
  { step: 12, at: 1.65, touch: 1 },
];

/** Volume et brillance d'une note : durée de chute (s) et ouverture du filtre (octaves) selon le registre et le toucher. */
export function pianoShape(settings: PianoSettings): { decay: number; level: number; brightness: number } {
  const place = PLACE[settings.register];
  const velocity = Math.max(0, Math.min(1, settings.velocity));
  return {
    // Les temps raccourcissent vers l'aigu (suivi du clavier des enveloppes du JX10).
    decay: 6 * Math.pow(0.3, place),
    // Courbe 2 du JX10 : volume proportionnel au toucher (avec un plancher pour rester audible).
    level: 0.08 + 0.17 * velocity,
    // Courbe 1 : la brillance part d'une base et monte surtout vers le toucher fort.
    brightness: 1.2 + 2.6 * (0.35 + 0.65 * velocity ** 2),
  };
}

/** Réglages du moteur pour une couche. */
function layerSettings(settings: PianoSettings, upper: boolean) {
  const shape = pianoShape(settings);
  const place = PLACE[settings.register];
  return {
    wave1: upper ? ('saw' as const) : ('pulse' as const),
    wave2: upper ? ('pulse' as const) : ('saw' as const),
    width: upper ? 0.3 : 0.5,
    osc1: upper ? 0.6 : 0.25,
    osc2: upper ? 0.35 : 0.75,
    sync: true,
    interval: upper ? 32.8 : 14.1,
    cutoff: upper ? 700 : 450,
    keyTrack: 0.24,
    resonance: 0.05,
    poles: 4 as const,
    envAmount: shape.brightness,
    filter: [0.002, shape.decay * 0.6, 0, 0.3] as [number, number, number, number],
    amp: [0.002, shape.decay, 0, 0.35 - 0.15 * place] as [number, number, number, number],
    level: shape.level * (settings.layer ? 0.7 : 1),
  };
}

const NOTE_LENGTH = 2.2;

/** Une phrase de piano : chaque note lit les réglages au moment où elle part. */
export class PianoVoice {
  private readonly ctx: AudioContext;
  private readonly plan: (index: number) => PianoSettings;
  private readonly notes: { step: number; at: number; touch: number }[];
  private readonly started: number;
  private readonly nodes: VaNode[] = [];
  private readonly timers: number[] = [];
  private last = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, plan: (index: number) => PianoSettings, notes: { step: number; at: number; touch: number }[]) {
    this.ctx = ctx;
    this.plan = plan;
    this.notes = notes;
    this.started = ctx.currentTime + 0.04;
    notes.forEach((note, index) => {
      this.timers.push(window.setTimeout(() => this.strike(index), Math.max(0, note.at - 0.05) * 1000));
    });
    const end = Math.max(...notes.map((note) => note.at)) + NOTE_LENGTH + 0.6;
    this.timers.push(window.setTimeout(() => this.finish(), end * 1000));
  }

  /** Secondes depuis la dernière note frappée (négatif avant la première). */
  sinceNote(): number {
    return this.last ? this.ctx.currentTime - this.last : -1;
  }

  private strike(index: number): void {
    if (this.done) return;
    const note = this.notes[index];
    const base = this.plan(index);
    const settings = { ...base, velocity: base.velocity * note.touch };
    const at = Math.max(this.ctx.currentTime + 0.02, this.started + note.at);
    const layers = settings.layer ? [false, true] : [false];
    for (const upper of layers) {
      const shape = layerSettings(settings, upper);
      const va = new VaNode(this.ctx, shape, roomOutput(this.ctx));
      // Couche 1A un peu désaccordée (le « detune » du mode Dual).
      const pitch = PIANO_ROOT[settings.register] * Math.pow(2, note.step / 12);
      const freq = upper ? pitch * Math.pow(2, 6 / 1200) : pitch;
      va.note(freq, at, NOTE_LENGTH);
      if (!upper && settings.sweep) {
        // Balayage de l'esclave : un éclair très haut, retombé en quelques millisecondes sur un maintien « filé ».
        va.param('interval', (param) => {
          param.setValueAtTime(14.1 + 24, at);
          param.setTargetAtTime(14.1 + 5, at + 0.002, 0.012);
          param.setTargetAtTime(14.1, at + NOTE_LENGTH, 0.15);
        });
      }
      va.release(at - this.ctx.currentTime + NOTE_LENGTH + 1.2);
      this.nodes.push(va);
    }
    this.last = at;
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    for (const timer of this.timers) window.clearTimeout(timer);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const va of this.nodes) va.end(0.3);
    this.finish();
  }
}

/** La phrase de la carte ; `settings()` (registre compris) est lu à chaque note. */
export function playPiano(settings: () => PianoSettings): PianoVoice | null {
  const ctx = audioContext();
  if (!ctx) return null;
  return new PianoVoice(ctx, settings, PIANO_PHRASE);
}

/** Test d'oreille : une note (Do du registre) par réglage, l'une après l'autre, espacées de `gap` secondes. */
export function playPianoNotes(list: PianoSettings[], gap: number): PianoVoice | null {
  const ctx = audioContext();
  if (!ctx) return null;
  return new PianoVoice(ctx, (index) => list[index], list.map((_, index) => ({ step: 0, at: index * gap, touch: 1 })));
}
