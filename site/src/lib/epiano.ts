// Pianos électriques : Rhodes, Wurlitzer et piano FM.
// Rhodes (Shear et Wright, NIME 2011 ; Pfeifle, DAFx 2017) : la lame vibre presque en sinus, avec un
// partiel inharmonique bien plus haut qui s'éteint vite ; le micro magnétique est non linéaire : lame
// décalée de l'axe = fondamentale forte, lame sur l'axe = deuxième harmonique dominante (« voicing »).
// On le modélise par un champ en cloche autour de l'axe du micro, lu par la position de la lame.
// Wurlitzer (Pfeifle) : lame (reed) dans un condensateur dont la capacité varie comme l'inverse de la
// distance : sortie en 1 / (1 - x), asymétrique, d'autant plus riche que la frappe est forte.
// Piano FM (Russ, SOS 1988) : une paire porteuse et modulante 1:1 pour le corps, une modulante en
// rapport 13 pour la « lame ». Durées d'extinction et niveaux : choisis par nous.
// Chaque note lit les réglages du moment : tout changement s'entend à la note suivante.
import { audioContext } from './audio';
import { roomOutput } from './room';

export const EPIANO_KINDS = ['rhodes', 'wurlitzer', 'fm'] as const;
export type EPianoKind = (typeof EPIANO_KINDS)[number];

export interface EPianoSettings {
  kind: EPianoKind;
  /** Force de frappe, 0 à 1 : plus de lame, plus d'excursion dans le micro, donc plus d'harmoniques. */
  velocity: number;
  /** Rhodes : 0 = lame loin de l'axe du micro (rond), 1 = sur l'axe (deuxième harmonique, « bark »).
   *  Wurlitzer : distance lame-plaque, 1 = très proche (plus de distorsion). FM : niveau de la lame 13:1. */
  pickup: number;
}

/** Une mesure à 4 temps, 90 BPM : accords (MIDI) et durée en temps. */
const BEAT = 60 / 90;
const BAR: { at: number; notes: number[]; beats: number; accent: number }[] = [
  { at: 0, notes: [57, 64, 67, 72], beats: 1.5, accent: 0.1 },
  { at: 1.5, notes: [57, 64, 67, 72], beats: 0.5, accent: -0.15 },
  { at: 2, notes: [50, 66, 69, 72], beats: 1.5, accent: 0 },
  { at: 3.5, notes: [76], beats: 0.5, accent: -0.1 },
];

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

const curves = new Map<string, Float32Array<ArrayBuffer>>();

/** Courbe du micro : entrée = déplacement de la lame (-1 à 1), sortie = tension, centrée sur le repos. */
function pickupCurve(kind: EPianoKind, pickup: number): Float32Array<ArrayBuffer> {
  const key = `${kind}:${pickup.toFixed(2)}`;
  const cached = curves.get(key);
  if (cached) return cached;
  const size = 1025;
  const curve = new Float32Array(size);
  if (kind === 'rhodes') {
    // Champ en cloche autour de l'axe ; la lame au repos est décalée de `offset`.
    const offset = (1 - pickup) * 1.1;
    const field = (u: number): number => Math.exp(-u * u);
    for (let i = 0; i < size; i++) {
      const x = (i / (size - 1)) * 2 - 1;
      curve[i] = field(x * 1.5 + offset) - field(offset);
    }
  } else if (kind === 'wurlitzer') {
    // Condensateur : capacité en 1 / (distance - x) ; plus la lame est proche, plus la courbe se tord.
    const near = 0.35 + pickup * 0.5;
    for (let i = 0; i < size; i++) {
      const x = (i / (size - 1)) * 2 - 1;
      curve[i] = 1 / (1 - near * x) - 1;
    }
  } else {
    for (let i = 0; i < size; i++) curve[i] = (i / (size - 1)) * 2 - 1;
  }
  let peak = 0;
  for (const value of curve) peak = Math.max(peak, Math.abs(value));
  for (let i = 0; i < size; i++) curve[i] /= peak || 1;
  curves.set(key, curve);
  return curve;
}

/** Une note de Rhodes ou de Wurlitzer : lame (sinus + partiel inharmonique), courbe du micro, coupe-continu. */
function tineNote(ctx: AudioContext, settings: EPianoSettings, midi: number, force: number, at: number, length: number, out: AudioNode): void {
  const freq = hz(midi);
  const end = at + length;
  const rhodes = settings.kind === 'rhodes';
  // Extinction : plus longue dans le grave, plus courte pour le Wurlitzer.
  const decay = (rhodes ? 1.6 : 0.9) * Math.min(2, Math.sqrt(220 / freq));
  const swing = 0.25 + force * 0.75;
  const tine = new OscillatorNode(ctx, { frequency: freq });
  const tineGain = new GainNode(ctx, { gain: 0 });
  tineGain.gain.setValueAtTime(swing, at);
  tineGain.gain.setTargetAtTime(swing * 0.35, at + 0.005, decay);
  // Premier partiel d'une lame encastrée d'un côté : inharmonique, plusieurs fois plus haut, bref.
  const partial = new OscillatorNode(ctx, { frequency: Math.min(12000, freq * (rhodes ? 6.27 : 5.9)) });
  const partialGain = new GainNode(ctx, { gain: 0 });
  partialGain.gain.setValueAtTime(force * (rhodes ? 0.22 : 0.12), at);
  partialGain.gain.setTargetAtTime(0, at + 0.002, 0.04);
  const shaper = new WaveShaperNode(ctx, { curve: pickupCurve(settings.kind, settings.pickup), oversample: '2x' });
  const dc = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 25 });
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: rhodes ? 5000 : 3500, Q: 0.5 });
  const amp = new GainNode(ctx, { gain: 0 });
  const level = 0.16;
  amp.gain.setValueAtTime(level, at);
  amp.gain.setValueAtTime(level, end - 0.06);
  amp.gain.linearRampToValueAtTime(0, end);
  tine.connect(tineGain).connect(shaper);
  partial.connect(partialGain).connect(shaper);
  shaper.connect(dc).connect(tone).connect(amp).connect(out);
  for (const source of [tine, partial]) {
    source.start(at);
    source.stop(end + 0.02);
  }
  tine.addEventListener('ended', () => amp.disconnect());
}

/** Une note de piano FM : porteuse sinus, modulante 1:1 (corps) et modulante 13:1 (lame), indices qui décroissent. */
function fmNote(ctx: AudioContext, settings: EPianoSettings, midi: number, force: number, at: number, length: number, out: AudioNode): void {
  const freq = hz(midi);
  const end = at + length;
  const decay = 1.4 * Math.min(2, Math.sqrt(220 / freq));
  const carrier = new OscillatorNode(ctx, { frequency: freq });
  const body = new OscillatorNode(ctx, { frequency: freq });
  const bodyIndex = new GainNode(ctx, { gain: 0 });
  // Indice de modulation en hertz : indice × fréquence de la modulante.
  bodyIndex.gain.setValueAtTime(freq * (0.4 + force * 1.6), at);
  bodyIndex.gain.setTargetAtTime(freq * 0.2, at + 0.005, 0.3);
  const bell = new OscillatorNode(ctx, { frequency: Math.min(15000, freq * 13) });
  const bellIndex = new GainNode(ctx, { gain: 0 });
  bellIndex.gain.setValueAtTime(freq * 13 * settings.pickup * (0.2 + force * 0.6), at);
  bellIndex.gain.setTargetAtTime(0, at + 0.002, 0.05);
  body.connect(bodyIndex).connect(carrier.frequency);
  bell.connect(bellIndex).connect(carrier.frequency);
  const amp = new GainNode(ctx, { gain: 0 });
  const level = 0.09 + force * 0.05;
  amp.gain.setValueAtTime(level, at);
  amp.gain.setTargetAtTime(level * 0.3, at + 0.005, decay);
  amp.gain.setValueAtTime(level * 0.3, end - 0.06);
  amp.gain.linearRampToValueAtTime(0, end);
  carrier.connect(amp).connect(out);
  for (const source of [carrier, body, bell]) {
    source.start(at);
    source.stop(end + 0.02);
  }
  carrier.addEventListener('ended', () => amp.disconnect());
}

export class EPianoPlayer {
  onEnd: (() => void) | null = null;
  private settings: EPianoSettings;
  private readonly bus: GainNode;
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;

  constructor(
    private readonly ctx: AudioContext,
    settings: EPianoSettings,
    private readonly bars = Infinity,
  ) {
    this.settings = settings;
    this.bus = new GainNode(ctx, { gain: 1 });
    this.bus.connect(roomOutput(ctx));
    this.next = ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  set(settings: EPianoSettings): void {
    this.settings = settings;
  }

  private schedule(): void {
    while (!this.done) {
      const event = BAR[this.index % BAR.length];
      const barStart = this.next;
      const at = barStart + event.at * BEAT;
      if (at > this.ctx.currentTime + 0.12) return;
      if (Math.floor(this.index / BAR.length) >= this.bars) {
        window.clearInterval(this.timer);
        this.done = true;
        window.setTimeout(() => this.onEnd?.(), 1200);
        return;
      }
      const force = Math.max(0, Math.min(1, this.settings.velocity + event.accent));
      const play = this.settings.kind === 'fm' ? fmNote : tineNote;
      for (const midi of event.notes) play(this.ctx, this.settings, midi, force, at, event.beats * BEAT, this.bus);
      this.index += 1;
      if (this.index % BAR.length === 0) this.next += 4 * BEAT;
    }
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.done = true;
    this.onEnd = null;
    this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    window.setTimeout(() => this.bus.disconnect(), 300);
  }
}

export function playEPiano(settings: EPianoSettings): EPianoPlayer | null {
  const ctx = audioContext();
  return ctx ? new EPianoPlayer(ctx, settings) : null;
}

/** Test d'oreille : une mesure avec chaque réglage, l'une après l'autre. */
export function playEPianos(list: EPianoSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: EPianoPlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new EPianoPlayer(ctx, settings, 1);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
