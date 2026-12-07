// Échantillonnage et repliement (Synth Secrets n° 17) : un sinus de 1 kHz lu `rate` fois par seconde par un
// sample and hold. On entend le sinus d'origine, les échantillons bruts (paliers tenus, sans filtre) ou ce
// que rend un filtre de reconstruction idéal : le sinus d'origine sous la moitié de la fréquence
// d'échantillonnage, sinon son « alias », replié sous cette moitié. Exemples de Reid divisés par 10
// (10 kHz lus à 50 ; 25 ; 13,33 et 11,11 kHz).

import { audioContext } from './audio';
import { dryOutput } from './room';

/** Fréquence du sinus d'entrée, en hertz. */
export const INPUT_HZ = 1000;

export type AliasListen = 'original' | 'held' | 'rebuilt';

/** Fréquence rendue après le filtre de reconstruction : l'entrée repliée sous la moitié de `rate`. */
export function aliasHz(rate: number, input = INPUT_HZ): number {
  return Math.abs(input - Math.round(input / rate) * rate);
}

const LEVEL = 0.16;
const FADE = 0.012;

/** Signal entendu au temps `time` (s), de -1 à 1. */
export function signalAt(listen: AliasListen, rate: number, time: number): number {
  if (listen === 'original') return Math.sin(2 * Math.PI * INPUT_HZ * time);
  if (listen === 'held') return Math.sin(2 * Math.PI * INPUT_HZ * (Math.floor(time * rate) / rate));
  // Le sinus replié garde le signe des échantillons : au-dessus de la moitié de `rate`, sa phase s'inverse.
  const folded = INPUT_HZ - Math.round(INPUT_HZ / rate) * rate;
  return Math.sin(2 * Math.PI * folded * time);
}

/** Lecture en boucle d'une seconde de signal calculé ; `stop` la coupe en douceur. */
export class AliasVoice {
  private readonly ctx: AudioContext;
  private readonly gain: GainNode;
  private readonly source: AudioBufferSourceNode;
  private stopped = false;

  constructor(ctx: AudioContext, listen: AliasListen, rate: number, length?: number) {
    this.ctx = ctx;
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleRate, sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index++) data[index] = signalAt(listen, rate, index / sampleRate);
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    // Une seconde entière : 1 kHz et toute fréquence d'échantillonnage entière bouclent sans raccord.
    this.source.loop = true;
    this.gain = ctx.createGain();
    const now = ctx.currentTime;
    this.gain.gain.setValueAtTime(0, now);
    this.gain.gain.linearRampToValueAtTime(LEVEL, now + FADE);
    this.source.connect(this.gain).connect(dryOutput(ctx));
    this.source.start(now);
    if (length !== undefined) {
      this.gain.gain.setValueAtTime(LEVEL, now + length - FADE);
      this.gain.gain.linearRampToValueAtTime(0, now + length);
      this.source.stop(now + length + 0.05);
    }
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(0, now + FADE);
    this.source.stop(now + FADE + 0.02);
  }
}

/** Joue un signal (tenu, ou `length` secondes), ou null sans audio. */
export function startAlias(listen: AliasListen, rate: number, length?: number): AliasVoice | null {
  const ctx = audioContext();
  return ctx ? new AliasVoice(ctx, listen, Math.round(rate), length) : null;
}

/** Avant / après (tests d'oreille) : chaque écoute pendant `each` secondes, l'une après l'autre. */
export function playAliases(list: { listen: AliasListen; rate: number }[], each: number): { stop(): void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const voices = list.map((item, index) => ({ item, at: index * each }));
  let current: AliasVoice | null = null;
  const timers = voices.map(({ item, at }) =>
    window.setTimeout(() => {
      current = new AliasVoice(ctx, item.listen, Math.round(item.rate), each - 0.15);
    }, at * 1000),
  );
  return {
    stop(): void {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
      current = null;
    },
  };
}
