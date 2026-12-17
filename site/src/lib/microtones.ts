// Microtonalité : hauteurs en cents (Puckette 1.3 : un demi-ton = 100 cents, une octave = 1200),
// quarts de ton du 24-TET (24 pas de 50 cents par octave). Deux écoutes : un accord Do, tierce
// réglable au cent près, Sol (la tierce glisse tout de suite quand on la change) ; une échelle qui
// monte de Do à Do par demi-tons ou par quarts de ton.
import { audioContext } from './audio';
import { roomOutput } from './room';

export const MICRO_MODES = ['third', 'ladder'] as const;
export type MicroMode = (typeof MICRO_MODES)[number];

export interface MicroSettings {
  mode: MicroMode;
  /** Tierce au-dessus de Do, en cents (300 mineure, 350 neutre, 400 majeure). */
  third: number;
  /** Pas de l'échelle, en cents : 100 (demi-ton) ou 50 (quart de ton). */
  step: 50 | 100;
}

/** Do4 (Do du milieu) en hertz. */
export const ROOT_HZ = 261.626;

/** Fréquence d'une note à `cents` au-dessus de Do4. */
export function centsToHz(cents: number): number {
  return ROOT_HZ * 2 ** (cents / 1200);
}

/** Écart en cents entre deux fréquences. */
export function hzToCents(low: number, high: number): number {
  return 1200 * Math.log2(high / low);
}

const NOTE_SECONDS = 0.32;

export class MicroPlayer {
  /** Position courante en cents (échelle) : pour le dessin. */
  current = -1;
  private settings: MicroSettings;
  private readonly output: GainNode;
  private readonly voices: OscillatorNode[] = [];
  private timer = 0;
  private stepIndex = 0;
  private next = 0;

  constructor(
    private readonly ctx: AudioContext,
    settings: MicroSettings,
  ) {
    this.settings = settings;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.gain.setTargetAtTime(0.16, ctx.currentTime, 0.02);
    this.output.connect(filter).connect(roomOutput(ctx));
    this.start();
  }

  set(settings: MicroSettings): void {
    const modeChanged = settings.mode !== this.settings.mode || settings.step !== this.settings.step;
    this.settings = settings;
    if (modeChanged) {
      this.clear();
      this.start();
      return;
    }
    if (settings.mode === 'third' && this.voices[1]) this.voices[1].frequency.setTargetAtTime(centsToHz(settings.third), this.ctx.currentTime, 0.02);
  }

  private start(): void {
    if (this.settings.mode === 'third') {
      for (const cents of [0, this.settings.third, 700]) this.voices.push(this.oscillator(centsToHz(cents)));
      return;
    }
    this.stepIndex = 0;
    this.next = this.ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  private oscillator(freq: number): OscillatorNode {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(this.output);
    osc.start();
    return osc;
  }

  /** Échelle de Do4 à Do5 puis retour, une note à la fois, programmée un peu en avance. */
  private schedule(): void {
    const { step } = this.settings;
    const count = 1200 / step;
    while (this.next < this.ctx.currentTime + 0.12) {
      const position = this.stepIndex % (2 * count);
      const cents = (position <= count ? position : 2 * count - position) * step;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = centsToHz(cents);
      const env = this.ctx.createGain();
      env.gain.value = 0;
      env.gain.setTargetAtTime(1, this.next, 0.005);
      env.gain.setTargetAtTime(0, this.next + NOTE_SECONDS * 0.8, 0.03);
      osc.connect(env).connect(this.output);
      osc.start(this.next);
      osc.stop(this.next + NOTE_SECONDS + 0.2);
      osc.onended = () => env.disconnect();
      const at = this.next;
      window.setTimeout(() => (this.current = cents), Math.max(0, (at - this.ctx.currentTime) * 1000));
      this.next += NOTE_SECONDS;
      this.stepIndex += 1;
    }
  }

  private clear(): void {
    window.clearInterval(this.timer);
    for (const osc of this.voices) osc.stop(this.ctx.currentTime + 0.05);
    this.voices.length = 0;
    this.current = -1;
  }

  stop(): void {
    this.clear();
    this.output.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    window.setTimeout(() => this.output.disconnect(), 300);
  }
}

export function playMicro(settings: MicroSettings): MicroPlayer | null {
  const ctx = audioContext();
  return ctx ? new MicroPlayer(ctx, settings) : null;
}
