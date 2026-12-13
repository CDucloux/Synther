// Orgue à roues phoniques et cabine Leslie, d'après Synth Secrets 55 à 59 (Reid).
// Neuf tirettes de 0 à 8 = neuf sinus aux harmoniques 1, 3, 2, 4, 6, 8, 10, 12 et 16 du 16' ;
// percussion = 2e ou 3e harmonique du 8' qui s'éteint ; Leslie = graves et aigus séparés à 800 Hz,
// chaque moitié tournant : vibrato (délai modulé) et trémolo (volume) décalés d'un quart de tour.
// Le lecteur plaque deux accords en boucle ; chaque accord lit les réglages, la Leslie change en direct.
import { audioContext } from './audio';
import { roomOutput } from './room';

/** Harmonique du 16' donné par chaque tirette, dans l'ordre du panneau : 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3', 1'. */
export const DRAWBAR_HARMONICS = [1, 3, 2, 4, 6, 8, 10, 12, 16];
export const DRAWBAR_NAMES = ["16'", "5⅓'", "8'", "4'", "2⅔'", "2'", "1⅗'", "1⅓'", "1'"];
export const REGISTRATIONS = ['008000000', '800000000', '888000000', '888800000', '888888888'] as const;
export const LESLIE_SPEEDS = ['off', 'slow', 'fast'] as const;
export type LeslieSpeed = (typeof LESLIE_SPEEDS)[number];

export interface HammondSettings {
  /** Neuf chiffres de 0 à 8, un par tirette. */
  registration: string;
  /** Percussion sur la 3e harmonique du 8' (2 2/3'). */
  percussion: boolean;
  leslie: LeslieSpeed;
}

/** « 888000000 » écrit comme sur une partition d'organiste : « 88 8000 000 ». */
export function formatRegistration(registration: string): string {
  return `${registration.slice(0, 2)} ${registration.slice(2, 6)} ${registration.slice(6)}`;
}

/** Vitesses de rotation (Hz) : nos valeurs, lent sous 1 Hz comme le rotor décrit par Reid. */
const SPEED: Record<LeslieSpeed, { horn: number; rotor: number }> = {
  off: { horn: 0, rotor: 0 },
  slow: { horn: 0.8, rotor: 0.7 },
  fast: { horn: 6.7, rotor: 5.8 },
};
/** Profondeur du vibrato : ±1 % environ (Reid, SS 59), soit un délai qui varie de 0,01 / (2π f). */
const DOPPLER = 0.01;

const CHORDS = [
  [60, 64, 67, 70],
  [65, 69, 72, 75],
];
const CHORD_TIME = 1.6;

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Une moitié de la cabine : délai modulé (vibrato) et volume modulé, décalés d'un quart de tour. */
class Rotor {
  readonly input: GainNode;
  private readonly fm: OscillatorNode;
  private readonly am: OscillatorNode;
  private readonly fmDepth: GainNode;
  private readonly amDepth: GainNode;

  constructor(
    private readonly ctx: AudioContext,
    filter: BiquadFilterType,
    out: AudioNode,
    private readonly role: 'horn' | 'rotor',
  ) {
    this.input = new GainNode(ctx);
    const split = new BiquadFilterNode(ctx, { type: filter, frequency: 800, Q: 0.5 });
    const delay = new DelayNode(ctx, { maxDelayTime: 0.05, delayTime: 0.005 });
    const amp = new GainNode(ctx, { gain: 0.75 });
    this.input.connect(split).connect(delay).connect(amp).connect(out);
    const sine = new PeriodicWave(ctx, { real: [0, 0], imag: [0, 1] });
    const cosine = new PeriodicWave(ctx, { real: [0, 1], imag: [0, 0] });
    this.fm = new OscillatorNode(ctx, { frequency: 0 });
    this.fm.setPeriodicWave(sine);
    this.am = new OscillatorNode(ctx, { frequency: 0 });
    this.am.setPeriodicWave(cosine);
    this.fmDepth = new GainNode(ctx, { gain: 0 });
    this.amDepth = new GainNode(ctx, { gain: 0 });
    this.fm.connect(this.fmDepth).connect(delay.delayTime);
    this.am.connect(this.amDepth).connect(amp.gain);
    const at = ctx.currentTime;
    this.fm.start(at);
    this.am.start(at);
  }

  /** Change de vitesse en glissant (la cabine a de l'inertie) ; arrêtée, plus de modulation. */
  speed(speed: LeslieSpeed): void {
    const rate = SPEED[speed][this.role];
    const now = this.ctx.currentTime;
    const glide = speed === 'off' ? 0.05 : 0.8;
    for (const osc of [this.fm, this.am]) osc.frequency.setTargetAtTime(Math.max(rate, 0.01), now, glide);
    const depth = rate > 0 ? DOPPLER / (2 * Math.PI * rate) : 0;
    this.fmDepth.gain.setTargetAtTime(depth, now, glide);
    this.amDepth.gain.setTargetAtTime(speed === 'off' ? 0 : this.role === 'horn' ? 0.25 : 0.12, now, glide);
  }

  stop(at: number): void {
    this.fm.stop(at);
    this.am.stop(at);
  }
}

/** Un accord : une onde par note (somme des tirettes) et, si demandé, la percussion. */
function chord(ctx: AudioContext, settings: HammondSettings, notes: number[], at: number, length: number, out: AudioNode): void {
  const end = at + length;
  const levels = [...settings.registration].map(Number);
  for (const midi of notes) {
    const unison = hz(midi);
    const gain = new GainNode(ctx, { gain: 0 });
    // Pas de vraie enveloppe sur un orgue : le contact s'établit en quelques millisecondes.
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.05, at + 0.005);
    gain.gain.setValueAtTime(0.05, end - 0.01);
    gain.gain.linearRampToValueAtTime(0, end);
    gain.connect(out);
    // Une roue phonique par tirette tirée : un sinus à l'harmonique du 16', dosé par la tirette.
    levels.forEach((level, index) => {
      if (level === 0) return;
      const osc = new OscillatorNode(ctx, { type: 'sine' });
      osc.frequency.setValueAtTime((unison / 2) * DRAWBAR_HARMONICS[index], at);
      const bar = new GainNode(ctx);
      bar.gain.setValueAtTime(2 ** ((level - 8) / 2) / 2.2, at);
      osc.connect(bar).connect(gain);
      osc.start(at);
      osc.stop(end + 0.01);
    });
    if (settings.percussion) {
      const perc = new OscillatorNode(ctx, { type: 'sine' });
      perc.frequency.setValueAtTime(unison * 3, at);
      const decay = new GainNode(ctx, { gain: 0 });
      decay.gain.setValueAtTime(0, at);
      decay.gain.linearRampToValueAtTime(0.06, at + 0.004);
      decay.gain.setTargetAtTime(0, at + 0.004, 0.18);
      perc.connect(decay).connect(out);
      perc.start(at);
      perc.stop(Math.min(end, at + 1.3));
    }
  }
}

export class HammondPlayer {
  onEnd: (() => void) | null = null;
  private settings: HammondSettings;
  private readonly bus: GainNode;
  private readonly cabinet: GainNode;
  private readonly rotors: Rotor[];
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;

  constructor(
    private readonly ctx: AudioContext,
    settings: HammondSettings,
    private readonly chords = Infinity,
  ) {
    this.settings = settings;
    this.bus = new GainNode(ctx, { gain: 1 });
    this.bus.connect(roomOutput(ctx));
    this.cabinet = new GainNode(ctx);
    this.rotors = [new Rotor(ctx, 'highpass', this.bus, 'horn'), new Rotor(ctx, 'lowpass', this.bus, 'rotor')];
    for (const rotor of this.rotors) {
      this.cabinet.connect(rotor.input);
      rotor.speed(settings.leslie);
    }
    this.next = ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  set(settings: HammondSettings): void {
    if (settings.leslie !== this.settings.leslie) for (const rotor of this.rotors) rotor.speed(settings.leslie);
    this.settings = settings;
  }

  private schedule(): void {
    while (!this.done && this.next < this.ctx.currentTime + 0.12) {
      if (this.index >= this.chords) {
        window.clearInterval(this.timer);
        this.done = true;
        window.setTimeout(() => this.finish(), Math.max(0, this.next - this.ctx.currentTime) * 1000 + 200);
        return;
      }
      chord(this.ctx, this.settings, CHORDS[this.index % CHORDS.length], this.next, CHORD_TIME - 0.08, this.cabinet);
      this.next += CHORD_TIME;
      this.index += 1;
    }
  }

  private finish(): void {
    for (const rotor of this.rotors) rotor.stop(this.ctx.currentTime + 0.1);
    this.onEnd?.();
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.done = true;
    this.onEnd = null;
    const now = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0, now, 0.02);
    for (const rotor of this.rotors) rotor.stop(now + 0.3);
    window.setTimeout(() => this.bus.disconnect(), 400);
  }
}

export function playHammond(settings: HammondSettings): HammondPlayer | null {
  const ctx = audioContext();
  return ctx ? new HammondPlayer(ctx, settings) : null;
}

/** Test d'oreille : les deux accords avec chaque réglage, l'un après l'autre. */
export function playHammonds(list: HammondSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: HammondPlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new HammondPlayer(ctx, settings, 2);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
