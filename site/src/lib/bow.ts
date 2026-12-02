// Cordes frottées (Synth Secrets n° 48 à 51) : le violon de Reid, au clavier puis à la main.
// - Au clavier (Korg 700, n° 49) : une scie 4', passe-bas un peu fermé, passe-haut un peu monté,
//   attaque d'archet (montée lente, maintien plein), vibrato retardé vers 6 Hz avec un peu de trémolo,
//   un soupçon de portamento ; sans « archet », une porte d'orgue sans vibrato ni glissé.
// - La caisse (n° 48 et 49) : trois résonances, vers 300 Hz, 700 Hz et une bosse large vers 3 kHz ; les
//   gains et largeurs ne sont pas publiés par Reid, ils sont reconstitués à l'oreille.
// - À la main (n° 50 et 51) : comme l'anneau et la touche des Ondes Martenot, la position sur le pavé
//   donne la hauteur sans paliers, la pression (hauteur sur le pavé) donne le volume, et la brillance
//   suit le volume, comme le passage de la scie au triangle chez Reid. Aucune enveloppe.
// Archet, vibrato et caisse agissent en direct.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';

export interface BowSettings {
  /** Attaque d'archet et soupçon de portamento (sinon : porte d'orgue). */
  bow: boolean;
  /** Vibrato retardé (avec un peu de trémolo). */
  vibrato: boolean;
  /** Résonances de la caisse (trois filtres de formants). */
  body: boolean;
}

/** Résonances de la caisse : fréquence (Hz), largeur (Q), gain (dB). */
export const BODY = [
  { freq: 300, q: 4, gain: 9 },
  { freq: 700, q: 4, gain: 7 },
  { freq: 3000, q: 1, gain: 6 },
];
/** Vibrato : vitesse (Hz), retard et montée (s), profondeur (demi-ton), trémolo (0 à 1). */
export const BOW_VIBRATO = { rate: 6, delay: 0.3, rise: 0.4, depth: 0.3, tremolo: 0.12 };
/** Phrase de la carte (La4, Si4, Do♯5, Mi5, Ré5, Do♯5, en notation anglaise), une note toutes les 0,7 s. */
export const BOW_PHRASE = [440, 493.88, 554.37, 659.25, 587.33, 554.37];
export const BOW_STEP = 0.7;
/** Étendue du pavé : du La3 au La5 (notation française), soit deux octaves. */
export const PAD_RANGE = { low: 440, octaves: 2 };

const TICK = 15;
const LEVEL = 0.22;

/** Caisse : passe-haut, puis trois filtres en cloche, avant la sortie. */
class Body {
  readonly input: BiquadFilterNode;
  private readonly peaks: BiquadFilterNode[];
  private readonly ctx: AudioContext;

  constructor(ctx: AudioContext, on: boolean) {
    this.ctx = ctx;
    this.input = ctx.createBiquadFilter();
    this.input.type = 'highpass';
    this.input.frequency.value = 220;
    let last: AudioNode = this.input;
    this.peaks = BODY.map(({ freq, q }) => {
      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.value = freq;
      peak.Q.value = q;
      last.connect(peak);
      last = peak;
      return peak;
    });
    last.connect(roomOutput(ctx));
    this.set(on);
  }

  set(on: boolean): void {
    this.peaks.forEach((peak, index) => peak.gain.setTargetAtTime(on ? BODY[index].gain : 0, this.ctx.currentTime, 0.03));
  }
}

function patch(settings: BowSettings) {
  return {
    wave1: 'saw' as const,
    cutoff: 2600,
    keyTrack: 0.5,
    poles: 2 as const,
    glide: settings.bow ? 0.035 : 0,
    amp: (settings.bow ? [0.16, 0.2, 1, 0.12] : [0.003, 0.1, 1, 0.02]) as [number, number, number, number],
    lfoRate: BOW_VIBRATO.rate,
  };
}

/** La phrase au clavier ; `set` agit en direct. */
export class BowPhrase {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly body: Body;
  private readonly starts: number[];
  private settings: BowSettings;
  private timer = 0;
  private stopper = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: BowSettings, notes: number[], step: number) {
    this.ctx = ctx;
    this.settings = settings;
    this.body = new Body(ctx, settings.body);
    this.va = new VaNode(ctx, { ...patch(settings), level: LEVEL }, this.body.input);
    const now = ctx.currentTime + 0.05;
    this.starts = notes.map((_, index) => now + index * step);
    notes.forEach((freq, index) => this.va.note(freq, this.starts[index], index === notes.length - 1 ? step * 1.8 : step * 0.94));
    const end = notes.length * step + step;
    this.va.release(end + 0.6);
    this.timer = window.setInterval(() => this.tick(), TICK);
    this.stopper = window.setTimeout(() => this.finish(), (end + 0.2) * 1000);
  }

  /** Secondes depuis le début de la note en cours. */
  private sinceNote(): number {
    const now = this.ctx.currentTime;
    const started = this.starts.filter((start) => start <= now);
    return started.length ? now - started[started.length - 1] : -1;
  }

  set(settings: BowSettings): void {
    this.settings = settings;
    this.va.set(patch(settings));
    this.body.set(settings.body);
  }

  private tick(): void {
    const t = this.sinceNote();
    // Vibrato retardé : rien au coup d'archet, puis il monte ; à chaque note, il repart de zéro.
    const rise = this.settings.vibrato && t > BOW_VIBRATO.delay ? Math.min(1, (t - BOW_VIBRATO.delay) / BOW_VIBRATO.rise) : 0;
    this.va.set({ lfoPitch: BOW_VIBRATO.depth * rise, lfoAmp: BOW_VIBRATO.tremolo * rise });
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    window.clearTimeout(this.stopper);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    this.va.end(0.3);
    this.finish();
  }
}

/** Hauteur (Hz) pour une position horizontale de 0 à 1 sur le pavé, sans paliers. */
export function padPitch(x: number): number {
  return PAD_RANGE.low * Math.pow(2, PAD_RANGE.octaves * Math.max(0, Math.min(1, x)));
}

/** Le violon joué à la main : pas d'enveloppe, le doigt fait tout. */
export class HandBow {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly gain: GainNode;
  private readonly body: Body;
  private ended = false;

  constructor(ctx: AudioContext, body: boolean) {
    this.ctx = ctx;
    this.body = new Body(ctx, body);
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(this.body.input);
    this.va = new VaNode(ctx, { wave1: 'saw', cutoff: 800, keyTrack: 0.5, poles: 2, amp: [0.003, 0.1, 1, 0.05], level: LEVEL }, this.gain);
    this.va.note(PAD_RANGE.low, ctx.currentTime + 0.02);
  }

  /** Position du doigt : `x` (0 à 1) = hauteur, `y` (0 à 1, 1 en haut) = pression. */
  play(x: number, y: number): void {
    if (this.ended) return;
    const now = this.ctx.currentTime;
    const press = Math.max(0, Math.min(1, y));
    this.va.param('frequency', (param) => param.setTargetAtTime(padPitch(x), now, 0.012));
    // Plus fort = plus brillant : la coupure suit la pression (Reid fait de même en passant du triangle à la scie).
    this.va.param('cutoff', (param) => param.setTargetAtTime(500 + 4500 * press * press, now, 0.03));
    this.gain.gain.setTargetAtTime(Math.pow(press, 1.5), now, 0.03);
  }

  /** Doigt levé : silence (la touche remonte). */
  lift(): void {
    this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
  }

  setBody(on: boolean): void {
    this.body.set(on);
  }

  stop(): void {
    if (this.ended) return;
    this.ended = true;
    this.lift();
    this.va.end(0.3);
  }
}

/** La phrase de la carte au clavier. */
export function playBow(settings: BowSettings): BowPhrase | null {
  const ctx = audioContext();
  return ctx ? new BowPhrase(ctx, settings, BOW_PHRASE, BOW_STEP) : null;
}

/** Le pavé « à la main ». */
export function startHandBow(body: boolean): HandBow | null {
  const ctx = audioContext();
  return ctx ? new HandBow(ctx, body) : null;
}

/** Test d'oreille : la phrase (raccourcie à `count` notes) avec chaque réglage, l'un après l'autre. */
export function playBows(list: BowSettings[], seconds: number, count = 3): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: BowPhrase | null = null;
  const step = Math.min(BOW_STEP * 1.4, (seconds - 0.5) / (count + 1));
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new BowPhrase(ctx, settings, BOW_PHRASE.slice(0, count), step);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
