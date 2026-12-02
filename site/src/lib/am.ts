// Modulation d'amplitude et modulateur en anneau (Synth Secrets n° 11, Puckette 5.2).
// Une porteuse sinusoïdale entre dans un VCA dont le gain est modulé par une modulante sinusoïdale à
// fréquence audio. Sortie = (a1 + a2 cos(wm t)) cos(wc t) : la porteuse (si a1 ≠ 0), plus deux bandes
// latérales à fc + fm et |fc − fm|, chacune à a2 / 2. En anneau, a1 = 0 : la porteuse disparaît aussi.
// Le son est fait de nœuds du navigateur (deux oscillateurs sinus et un gain), comme le calcul.

import { audioContext, type Playing } from './audio';
import { roomOutput } from './room';

export interface AmSettings {
  /** Fréquence de la porteuse, en hertz. */
  carrier: number;
  /** Fréquence de la modulante, en hertz. */
  modulator: number;
  /** Amplitude de la modulante, de 0 à 1 (1 = autant que la porteuse). */
  depth: number;
  /** Modulateur en anneau : la porteuse ne passe pas, seules restent somme et différence. */
  ring: boolean;
}

export interface AmPartial {
  /** Fréquence en hertz (0 = décalage continu). */
  freq: number;
  /** Amplitude, la porteuse valant 1. */
  amp: number;
  kind: 'carrier' | 'sum' | 'difference';
}

/** Composantes de la sortie (Puckette : une fréquence négative s'entend comme la positive). */
export function amPartials(settings: AmSettings): AmPartial[] {
  const { carrier, modulator, depth, ring } = settings;
  const partials: AmPartial[] = [
    { freq: Math.abs(carrier - modulator), amp: depth / 2, kind: 'difference' },
    { freq: carrier + modulator, amp: depth / 2, kind: 'sum' },
  ];
  if (!ring) partials.splice(1, 0, { freq: carrier, amp: 1, kind: 'carrier' });
  return partials.filter((partial) => partial.amp > 0);
}

/**
 * Fondamentale commune des composantes audibles (hors 0 Hz), si elles sont toutes des multiples
 * entiers d'une même fréquence pas trop basse (le son sonne « harmonique ») ; sinon null.
 */
export function commonRoot(partials: AmPartial[]): number | null {
  const freqs = partials.map((partial) => partial.freq).filter((freq) => freq > 1);
  if (!freqs.length) return null;
  const lowest = Math.min(...freqs);
  for (let divisor = 1; divisor <= 4; divisor += 1) {
    const root = lowest / divisor;
    if (root < 20) break;
    if (freqs.every((freq) => Math.abs(freq / root - Math.round(freq / root)) < 0.015)) return root;
  }
  return null;
}

/** Volume de sortie : porteuse seule = 0,12 environ, AM pleine un peu plus. */
const LEVEL = 0.1;

/** Porteuse, modulante et VCA ; `set` change tout en direct. */
export class AmVoice {
  private readonly ctx: AudioContext;
  private readonly carrier: OscillatorNode;
  private readonly modulator: OscillatorNode;
  private readonly depth: GainNode;
  private readonly vca: GainNode;
  private readonly out: GainNode;
  private stopped = false;

  constructor(ctx: AudioContext, settings: AmSettings, at = ctx.currentTime) {
    this.ctx = ctx;
    this.carrier = ctx.createOscillator();
    this.modulator = ctx.createOscillator();
    this.depth = ctx.createGain();
    this.vca = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, at);
    this.out.gain.linearRampToValueAtTime(LEVEL, at + 0.02);
    this.carrier.connect(this.vca).connect(this.out).connect(roomOutput(ctx));
    // Gain du VCA = a1 (valeur de base) + a2 × modulante.
    this.modulator.connect(this.depth).connect(this.vca.gain);
    this.apply(settings, at, true);
    this.carrier.start(at);
    this.modulator.start(at);
  }

  private apply(settings: AmSettings, at: number, now: boolean): void {
    const pairs: [AudioParam, number][] = [
      [this.carrier.frequency, settings.carrier],
      [this.modulator.frequency, settings.modulator],
      [this.depth.gain, settings.depth],
      [this.vca.gain, settings.ring ? 0 : 1],
    ];
    for (const [param, value] of pairs) {
      if (now) param.setValueAtTime(value, at);
      else param.setTargetAtTime(value, at, 0.015);
    }
  }

  set(settings: AmSettings): void {
    this.apply(settings, this.ctx.currentTime, false);
  }

  /** Change la porteuse (et la modulante) pile à l'instant `at`, pour une suite de notes. */
  setAt(settings: AmSettings, at: number): void {
    this.apply(settings, at, true);
  }

  stop(at = this.ctx.currentTime): void {
    if (this.stopped) return;
    this.stopped = true;
    this.out.gain.cancelScheduledValues(at);
    this.out.gain.setTargetAtTime(0, at, 0.02);
    this.carrier.stop(at + 0.2);
    this.modulator.stop(at + 0.2);
  }
}

/** Démarre une porteuse modulée, ou null sans audio. */
export function startAm(settings: AmSettings): AmVoice | null {
  const ctx = audioContext();
  return ctx ? new AmVoice(ctx, settings) : null;
}

/**
 * Joue les porteuses `notes` l'une après l'autre sur `seconds` secondes. Modulante fixe, ou qui suit
 * la porteuse dans le même rapport (`tracking`). Pour les tests d'oreille.
 */
export function playAm(settings: AmSettings, notes: number[], seconds: number, tracking: boolean): Playing | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const start = ctx.currentTime + 0.05;
  const ratio = settings.modulator / settings.carrier;
  const step = seconds / notes.length;
  const voice = new AmVoice(ctx, { ...settings, carrier: notes[0], modulator: tracking ? notes[0] * ratio : settings.modulator }, start);
  notes.forEach((note, index) => {
    if (index) voice.setAt({ ...settings, carrier: note, modulator: tracking ? note * ratio : settings.modulator }, start + index * step);
  });
  const timer = window.setTimeout(() => voice.stop(), (start - ctx.currentTime + seconds - 0.05) * 1000);
  return {
    stop: () => {
      window.clearTimeout(timer);
      voice.stop();
    },
  };
}
