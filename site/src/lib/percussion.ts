// Sons sans hauteur nette : coups faits de modes (sinusoïdes à des rapports non entiers, chacune avec
// sa propre extinction) et bruit blanc filtré. Base des leçons « Sons sans hauteur » et des percussions.
import { audioContext, type Playing } from './audio';
import { roomOutput } from './room';

/** Un mode de vibration : rapport à la fondamentale, niveau, constante de temps d'extinction (s). */
export interface Mode {
  ratio: number;
  level: number;
  decay: number;
}

export type NoiseFilter = 'none' | 'lowpass' | 'bandpass' | 'highpass';

export interface NoiseSettings {
  filter: NoiseFilter;
  /** Fréquence du filtre, en hertz. */
  cutoff: number;
  /** Raideur (passe-bande : plus haut = bande plus étroite). */
  q?: number;
}

export interface Hit {
  /** Fréquence du premier mode, en hertz. */
  freq?: number;
  modes?: Mode[];
  /** Hauteur un peu plus haute à l'impact (part de la fréquence, 0,05 = +5 %), qui redescend aussitôt. */
  bend?: number;
  /** Bruit filtré, avec sa propre extinction (s). */
  noise?: NoiseSettings & { level: number; decay: number };
  /** Volume d'ensemble. */
  level?: number;
}

let noiseBuffer: AudioBuffer | null = null;

/** Deux secondes de bruit blanc (échantillons au hasard, indépendants), lues en boucle. */
export function whiteNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = ctx.sampleRate * 2;
  noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let index = 0; index < length; index++) data[index] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function noiseFilter(ctx: AudioContext, settings: NoiseSettings): BiquadFilterNode {
  const filter = ctx.createBiquadFilter();
  filter.type = settings.filter === 'none' ? 'allpass' : settings.filter;
  filter.frequency.value = settings.cutoff;
  filter.Q.value = settings.filter === 'bandpass' ? (settings.q ?? 2) : (settings.q ?? 0.7);
  return filter;
}

/** Frappe : chaque mode et le bruit montent en 2 ms puis s'éteignent chacun à son rythme. */
export function strike(hit: Hit): Playing | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const now = ctx.currentTime + 0.01;
  const out = ctx.createGain();
  out.gain.value = hit.level ?? 0.5;
  out.connect(roomOutput(ctx));
  const sources: AudioScheduledSourceNode[] = [];
  let end = now;
  const envelope = (level: number, decay: number): GainNode => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.002);
    gain.gain.setTargetAtTime(0, now + 0.002, decay);
    end = Math.max(end, now + decay * 7);
    return gain;
  };
  const base = hit.freq ?? 110;
  const total = (hit.modes ?? []).reduce((sum, mode) => sum + mode.level, 0) || 1;
  for (const mode of hit.modes ?? []) {
    const osc = ctx.createOscillator();
    const freq = base * mode.ratio;
    osc.frequency.setValueAtTime(freq * (1 + (hit.bend ?? 0)), now);
    osc.frequency.setTargetAtTime(freq, now, 0.03);
    osc.connect(envelope(mode.level / total, mode.decay)).connect(out);
    sources.push(osc);
  }
  if (hit.noise) {
    const source = ctx.createBufferSource();
    source.buffer = whiteNoise(ctx);
    source.loop = true;
    source.connect(noiseFilter(ctx, hit.noise)).connect(envelope(hit.noise.level, hit.noise.decay)).connect(out);
    sources.push(source);
  }
  for (const source of sources) {
    source.start(now);
    source.stop(end);
  }
  sources[0]?.addEventListener('ended', () => out.disconnect());
  return {
    stop(): void {
      const at = ctx.currentTime;
      out.gain.cancelScheduledValues(at);
      out.gain.setTargetAtTime(0, at, 0.015);
      for (const source of sources) source.stop(at + 0.1);
    },
  };
}

/** Bruit continu, dont on peut changer le filtre en jouant. */
export class NoiseVoice implements Playing {
  private readonly source: AudioBufferSourceNode;
  private readonly filter: BiquadFilterNode;
  private readonly amp: GainNode;

  constructor(
    private readonly ctx: AudioContext,
    settings: NoiseSettings,
    level = 0.12,
  ) {
    this.source = ctx.createBufferSource();
    this.source.buffer = whiteNoise(ctx);
    this.source.loop = true;
    this.filter = noiseFilter(ctx, settings);
    this.amp = ctx.createGain();
    const now = ctx.currentTime;
    this.amp.gain.setValueAtTime(0, now);
    this.amp.gain.linearRampToValueAtTime(level, now + 0.03);
    this.source.connect(this.filter).connect(this.amp).connect(roomOutput(ctx));
    this.source.start(now);
  }

  set(settings: NoiseSettings): void {
    const now = this.ctx.currentTime;
    this.filter.type = settings.filter === 'none' ? 'allpass' : settings.filter;
    this.filter.frequency.setTargetAtTime(settings.cutoff, now, 0.02);
    this.filter.Q.setTargetAtTime(settings.filter === 'bandpass' ? (settings.q ?? 2) : (settings.q ?? 0.7), now, 0.02);
  }

  stop(): void {
    const now = this.ctx.currentTime;
    this.amp.gain.cancelScheduledValues(now);
    this.amp.gain.setValueAtTime(this.amp.gain.value, now);
    this.amp.gain.linearRampToValueAtTime(0, now + 0.05);
    this.source.stop(now + 0.06);
  }
}

export function startNoise(settings: NoiseSettings, level?: number): NoiseVoice | null {
  const ctx = audioContext();
  return ctx ? new NoiseVoice(ctx, settings, level) : null;
}

/** Réponse en gain (linéaire) d'un filtre de bruit aux fréquences `freqs` (calculée par le navigateur). */
export function noiseResponse(freqs: number[], settings: NoiseSettings): number[] | null {
  if (typeof window === 'undefined' || typeof OfflineAudioContext === 'undefined') return null;
  const offline = new OfflineAudioContext(1, 128, 48000);
  const filter = new BiquadFilterNode(offline, {
    type: settings.filter === 'none' ? 'allpass' : settings.filter,
    frequency: settings.cutoff,
    Q: settings.filter === 'bandpass' ? (settings.q ?? 2) : (settings.q ?? 0.7),
  });
  const magnitude = new Float32Array(freqs.length);
  filter.getFrequencyResponse(new Float32Array(freqs), magnitude, new Float32Array(freqs.length));
  return Array.from(magnitude);
}
