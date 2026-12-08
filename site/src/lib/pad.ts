// Nappes : une suite de quatre accords tenus (la mineur, fa, do, sol), une voix par note, deux scies
// chacune. Ce qui fait une nappe, et ce qui la rend encombrante :
// - attaque lente : l'accord entre en douceur au lieu de frapper ;
// - release long : chaque accord déborde sur le suivant (au-delà, les changements deviennent pâteux) ;
// - désaccord entre les deux scies : battements, son plus épais ;
// - chorus d'ensemble (trois lignes modulées, `effects.ts`) : largeur et mouvement ;
// - coupe-bas vers 300 Hz : la nappe laisse le grave à la basse.
// Désaccord, chorus et coupe-bas agissent en direct ; attaque et release, à l'accord suivant.

import { audioContext, VaNode } from './audio';
import { buildEffect, type EffectRack, type EffectSettings } from './effects';
import { roomOutput } from './room';

export interface PadSettings {
  /** Potards de 0 à 1. */
  attack: number;
  release: number;
  detune: number;
  chorus: number;
  /** Coupe-bas vers 300 Hz. */
  lowCut: boolean;
}

/** Les accords (notes MIDI) : la mineur, fa majeur, do majeur, sol majeur, en position serrée. */
export const PAD_CHORDS = [
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [48, 55, 60, 64],
  [43, 55, 59, 62],
];
/** Durée d'un accord et part tenue (touches enfoncées). */
export const PAD_CHORD = 2.4;
export const PAD_HOLD = 2.1;
export const PAD_LOW_CUT = 300;

export function padAttack(position: number): number {
  return 0.005 + 2.2 * position * position;
}

export function padRelease(position: number): number {
  return 0.05 + 3 * position * position;
}

/** Désaccord du second oscillateur, en cents. */
export function padDetune(position: number): number {
  return 25 * position;
}

const CHORUS: EffectSettings = { kind: 'ensemble', source: 'pad', time: 0.006, feedback: 0, depth: 0.6, rate: 0.6 };
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Niveau (0 à 1) d'un accord tenu `PAD_HOLD` secondes, `time` secondes après son départ. */
export function padLevel(settings: Pick<PadSettings, 'attack' | 'release'>, time: number): number {
  if (time < 0) return 0;
  const attack = padAttack(settings.attack);
  const rise = (moment: number): number => Math.min(1, 1.3 * (1 - Math.exp((-1.466 * moment) / attack)));
  if (time < PAD_HOLD) return rise(time);
  return rise(PAD_HOLD) * Math.exp((-4 * (time - PAD_HOLD)) / padRelease(settings.release));
}

/** La suite d'accords, en boucle (carte) ou `count` accords (test). */
export class Pad {
  private readonly ctx: AudioContext;
  private readonly input: GainNode;
  private readonly lowCut: BiquadFilterNode;
  private readonly wet: GainNode;
  private readonly rack: EffectRack;
  private readonly voices: VaNode[] = [];
  private readonly start: number;
  private readonly count: number;
  private settings: PadSettings;
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: PadSettings, count = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.count = count;
    this.input = ctx.createGain();
    this.lowCut = ctx.createBiquadFilter();
    this.lowCut.type = 'highpass';
    this.lowCut.Q.value = 0.7;
    this.lowCut.frequency.value = settings.lowCut ? PAD_LOW_CUT : 20;
    this.wet = ctx.createGain();
    this.wet.gain.value = settings.chorus;
    this.rack = buildEffect(ctx, CHORUS);
    this.input.connect(this.lowCut);
    this.lowCut.connect(roomOutput(ctx));
    this.lowCut.connect(this.wet).connect(this.rack.input);
    this.start = ctx.currentTime + 0.05;
    this.next = this.start;
    this.timer = window.setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  private schedule(): void {
    while (!this.done && this.next < this.ctx.currentTime + 0.4) {
      if (this.count && this.index >= this.count) {
        window.clearInterval(this.timer);
        const tail = this.next - this.ctx.currentTime + padRelease(this.settings.release);
        window.setTimeout(() => this.finish(), tail * 1000);
        return;
      }
      this.play(PAD_CHORDS[this.index % PAD_CHORDS.length], this.next);
      this.index += 1;
      this.next += PAD_CHORD;
    }
  }

  private play(chord: number[], at: number): void {
    const { attack, release, detune } = this.settings;
    // Voix libérée quand le release est à environ -50 dB (1,5 fois sa durée) : inaudible sous l'accord
    // suivant, et assez tôt pour ne pas empiler les voix (chacune coûte du calcul ; trop, et le son grésille).
    const length = PAD_HOLD + 1.5 * padRelease(release) + 0.1;
    for (const midi of chord) {
      const voice = new VaNode(
        this.ctx,
        {
          wave1: 'saw',
          wave2: 'saw',
          osc1: 1,
          osc2: 1,
          interval: padDetune(detune) / 100,
          cutoff: 1900,
          resonance: 0.1,
          keyTrack: 0.4,
          amp: [padAttack(attack), 0.3, 1, padRelease(release)],
          level: 0.055,
        },
        this.input,
      );
      voice.note(hz(midi), at, PAD_HOLD);
      voice.release(at - this.ctx.currentTime + length);
      this.voices.push(voice);
      window.setTimeout(
        () => {
          const position = this.voices.indexOf(voice);
          if (position >= 0) this.voices.splice(position, 1);
        },
        (at - this.ctx.currentTime + length) * 1000,
      );
    }
  }

  /** Secondes écoulées depuis le premier accord. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  set(settings: PadSettings): void {
    this.settings = settings;
    const now = this.ctx.currentTime;
    this.wet.gain.setTargetAtTime(settings.chorus, now, 0.05);
    this.lowCut.frequency.setTargetAtTime(settings.lowCut ? PAD_LOW_CUT : 20, now, 0.05);
    for (const voice of this.voices) voice.param('interval', (param) => param.setTargetAtTime(padDetune(settings.detune) / 100, now, 0.05));
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    this.rack.stop();
    window.setTimeout(() => {
      this.input.disconnect();
      this.lowCut.disconnect();
      this.wet.disconnect();
    }, 500);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    for (const voice of this.voices) voice.end(0.4);
    this.finish();
  }
}

export function playPad(settings: PadSettings): Pad | null {
  const ctx = audioContext();
  return ctx ? new Pad(ctx, settings) : null;
}

/** Test d'oreille : deux accords avec chaque réglage, l'un après l'autre. */
export function playPads(list: PadSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: Pad | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new Pad(ctx, settings, 2);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
