// Flûtes d'après Synth Secrets 52 à 54 (Reid) : une onde pauvre en harmoniques dans un passe-bas fixe
// vers 2 kHz, la pression du souffle qui ouvre le filtre, un « chiff » de bruit à l'attaque, et une
// modulation de brillance (pression ±10 % à 5-6 Hz) plutôt qu'un vibrato de hauteur.
// Le lecteur joue une phrase en boucle ; chaque note lit les réglages du moment.
import { audioContext } from './audio';
import { whiteNoise } from './percussion';
import { roomOutput } from './room';

export const FLUTE_KINDS = ['flute', 'panpipe'] as const;
export type FluteKind = (typeof FLUTE_KINDS)[number];
export const FLUTE_MODS = ['brightness', 'pitch', 'none'] as const;
export type FluteMod = (typeof FLUTE_MODS)[number];

export interface FluteSettings {
  /** Flûte traversière (tuyau ouvert : toutes les harmoniques, triangle) ou flûte de Pan (tuyau fermé : impaires, carré). */
  kind: FluteKind;
  /** Pression du souffle, 0 à 1 : ouvre le passe-bas. */
  pressure: number;
  /** Souffle continu mêlé à la note, 0 à 1. */
  breath: number;
  /** Bouffée de bruit à l'attaque. */
  chiff: boolean;
  /** Ce que module le LFO à 5,5 Hz. */
  mod: FluteMod;
}

/** Phrase en Ré majeur, dans le registre de la flûte (MIDI) ; 0 = silence. */
const PHRASE = [74, 76, 78, 81, 79, 78, 76, 0];
const STEP = 0.42;

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Une note : onde, passe-bas, LFO à 5,5 Hz après 0,25 s, bruit d'attaque et souffle. */
function note(ctx: AudioContext, settings: FluteSettings, midi: number, at: number, length: number, out: AudioNode): void {
  const freq = hz(midi);
  const end = at + length;
  const osc = new OscillatorNode(ctx, { type: settings.kind === 'flute' ? 'triangle' : 'square' });
  osc.frequency.setValueAtTime(freq, at);
  // Passe-bas fixe vers 2 kHz, un peu de suivi du clavier ; la pression l'ouvre ou le ferme.
  const cutoff = (2000 + (freq - 600) * 0.05) * 2 ** ((settings.pressure - 0.5) * 2.4);
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.6 });
  filter.frequency.setValueAtTime(cutoff, at);
  const amp = new GainNode(ctx, { gain: 0 });
  const level = settings.kind === 'flute' ? 0.5 : 0.28;
  amp.gain.setValueAtTime(0, at);
  amp.gain.linearRampToValueAtTime(level, at + 0.06);
  amp.gain.setValueAtTime(level, end - 0.05);
  amp.gain.linearRampToValueAtTime(0, end);
  osc.connect(filter).connect(amp).connect(out);
  const lfo = new OscillatorNode(ctx);
  // Sans modulation, le LFO est arrêté (presque) plutôt que branché à vide.
  lfo.frequency.setValueAtTime(settings.mod === 'none' ? 0.01 : 5.5, at);
  const depth = new GainNode(ctx, { gain: 0 });
  lfo.connect(depth);
  if (settings.mod === 'brightness') depth.connect(filter.frequency);
  if (settings.mod === 'pitch') depth.connect(osc.frequency);
  const amount = settings.mod === 'brightness' ? cutoff * 0.35 : freq * 0.012;
  depth.gain.setValueAtTime(0, at);
  depth.gain.linearRampToValueAtTime(settings.mod === 'none' ? 0 : amount, at + 0.25);
  const sources: AudioScheduledSourceNode[] = [osc, lfo];
  const noise = (level: number, attack: number, hold: number, release: number, centre: number): void => {
    if (level <= 0) return;
    const source = new AudioBufferSourceNode(ctx, { buffer: whiteNoise(ctx), loop: true, loopStart: Math.random() });
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: centre, Q: 0.9 });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.setTargetAtTime(level * hold, at + attack, release);
    gain.gain.setValueAtTime(level * hold, end - 0.05);
    gain.gain.linearRampToValueAtTime(0, end);
    source.connect(band).connect(gain).connect(out);
    sources.push(source);
  };
  if (settings.chiff) noise(0.35, 0.008, 0, 0.03, Math.min(6000, freq * 4));
  noise(settings.breath * 0.18, 0.05, 1, 0.1, Math.min(5000, freq * 2));
  for (const source of sources) {
    source.start(at);
    source.stop(end + 0.02);
  }
  osc.addEventListener('ended', () => amp.disconnect());
}

export class FlutePlayer {
  onEnd: (() => void) | null = null;
  private settings: FluteSettings;
  private readonly bus: GainNode;
  private next: number;
  private index = 0;
  private timer = 0;
  private done = false;

  constructor(
    private readonly ctx: AudioContext,
    settings: FluteSettings,
    private readonly notes = Infinity,
  ) {
    this.settings = settings;
    this.bus = new GainNode(ctx, { gain: 1 });
    this.bus.connect(roomOutput(ctx));
    this.next = ctx.currentTime + 0.05;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  set(settings: FluteSettings): void {
    this.settings = settings;
  }

  private schedule(): void {
    while (!this.done && this.next < this.ctx.currentTime + 0.12) {
      if (this.index >= this.notes) {
        window.clearInterval(this.timer);
        this.done = true;
        window.setTimeout(() => this.onEnd?.(), 600);
        return;
      }
      const midi = PHRASE[this.index % PHRASE.length];
      const long = this.index % PHRASE.length === PHRASE.length - 2 ? 2 : 1;
      if (midi) note(this.ctx, this.settings, midi, this.next, STEP * long - 0.03, this.bus);
      this.next += midi ? STEP * long : STEP;
      this.index += midi && long === 2 ? 2 : 1;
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

export function playFlute(settings: FluteSettings): FlutePlayer | null {
  const ctx = audioContext();
  return ctx ? new FlutePlayer(ctx, settings) : null;
}

/** Test d'oreille : la phrase avec chaque réglage, l'un après l'autre. */
export function playFlutes(list: FluteSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: FlutePlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new FlutePlayer(ctx, settings, PHRASE.length);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}
