// Cordes pincées (Synth Secrets n° 28 à 30) : une corde de guitare calculée harmonique par harmonique,
// et le patch de synthé qui l'imite.
// Corde : pincée en un point, elle part d'une forme en triangle ; l'harmonique n vaut sin(nπp) / n²
// (p = point de pincement depuis le chevalet), donc toute harmonique qui a un nœud au point pincé manque
// (au milieu : les paires ; au tiers : une sur trois). Un médiator doux arrondit le triangle : passe-bas.
// Les aigus s'éteignent plus vite, la note tend vers un sinus ; la hauteur est un peu haute à l'attaque.
// Électrique : le micro ne voit que la vitesse de la corde au-dessus de lui (harmonique n fois n), et
// rien là où une harmonique a un nœud (fois sin(nπq), q = place du micro) : un peigne de plus.
// Synthé : une impulsion de largeur p (mêmes trous, mais en 1 / n), un filtre et un volume en AD, le
// filtre plus court que le volume (Electric Guitar de Tom Rhea, d'après Reid).
// Chaque coup de médiator est calculé au moment où il part : changer un réglage agit au coup suivant,
// comme un guitariste qui déplace sa main. Un nouveau coup coupe le précédent : une seule corde.

import { audioContext } from './audio';
import { roomOutput } from './room';

export type PluckModel = 'acoustic' | 'electric' | 'synth';

export interface PluckSettings {
  model: PluckModel;
  /** Point de pincement (ou largeur d'impulsion pour le synthé), fraction de la corde depuis le chevalet, 0.05 à 0.5. */
  position: number;
  /** Dureté du médiator (ou ouverture du filtre pour le synthé), 0 à 1. */
  hardness: number;
}

/** Note de la carte : la corde de sol à vide (Sol2, 196 Hz). */
export const PLUCK_FREQ = 196;
/** Harmoniques calculées. */
export const HARMONICS = 40;
/** Place du micro de la guitare électrique, fraction depuis le chevalet. */
export const PICKUP = 0.12;
/** Durée de chaque coup, en secondes. */
const LENGTH = 2.4;
/** Écart entre deux coups dans la carte, et nombre de coups. */
export const STRUM = { gap: 1.1, count: 6 };
const LEVEL = 0.22;

/** Amplitude de départ (signée) de l'harmonique `n`. */
function initial(settings: PluckSettings, n: number): number {
  const { model, position, hardness } = settings;
  const node = Math.sin(n * Math.PI * position);
  if (model === 'synth') return node / n;
  // Médiator : doux = passe-bas tôt (vers l'harmonique 3), dur = presque rien de coupé.
  const corner = 3 + 30 * hardness * hardness;
  const pick = 1 / (1 + (n / corner) ** 2);
  const string = (node / (n * n)) * pick;
  return model === 'electric' ? string * n * Math.sin(n * Math.PI * PICKUP) : string;
}

/** Durée de vie de l'harmonique `n` : les aigus s'éteignent d'abord. */
function lifetime(model: PluckModel, n: number): number {
  const base = model === 'electric' ? 1.6 : 1.1;
  return base / (1 + 0.3 * (n - 1));
}

/** Filtre du synthé à l'instant `t` : coupure en multiple du fondamental (enveloppe plus courte que le volume). */
function synthCutoff(hardness: number, t: number): number {
  return 1.2 + (2 + 22 * hardness) * Math.exp(-t / 0.3);
}

/** Niveau (0 à 1, relatif au plus fort au départ) de chaque harmonique `t` secondes après le coup. */
export function levelsAt(settings: PluckSettings, t: number, count = HARMONICS): number[] {
  const raw = Array.from({ length: count }, (_, index) => Math.abs(initial(settings, index + 1)));
  const top = Math.max(...raw, 1e-9);
  return raw.map((level, index) => {
    const n = index + 1;
    if (settings.model === 'synth') {
      const ratio = n / synthCutoff(settings.hardness, t);
      return ((level / top) * Math.exp(-t / 1.2)) / Math.sqrt(1 + ratio ** 8);
    }
    return (level / top) * Math.exp(-t / lifetime(settings.model, n));
  });
}

/** L'harmonique `n` a un nœud au point pincé (ou, en électrique, sous le micro) : elle manque. */
export function missing(settings: PluckSettings, n: number): boolean {
  const node = (at: number): boolean => Math.abs(Math.sin(n * Math.PI * at)) < 0.05;
  return node(settings.position) || (settings.model === 'electric' && node(PICKUP));
}

const cache = new Map<string, AudioBuffer>();

/** Un coup de médiator calculé : somme des harmoniques, chacune avec sa propre extinction. */
function render(ctx: AudioContext, settings: PluckSettings, freq: number): AudioBuffer {
  const key = `${ctx.sampleRate}:${freq}:${settings.model}:${settings.position.toFixed(2)}:${settings.hardness.toFixed(2)}`;
  const known = cache.get(key);
  if (known) return known;
  const rate = ctx.sampleRate;
  const frames = Math.round(LENGTH * rate);
  const buffer = ctx.createBuffer(1, frames, rate);
  const data = buffer.getChannelData(0);
  const count = Math.min(HARMONICS, Math.floor(rate / 2.2 / freq));
  const start = Array.from({ length: count }, (_, index) => initial(settings, index + 1));
  const synth = settings.model === 'synth';
  // Corde : un peu haute à l'attaque (la corde paraît plus courte quand elle vibre fort), puis se pose.
  const sharp = synth ? 0 : 0.004;
  const settle = 0.25;
  // Extinction de chaque harmonique par multiplication, et filtre du synthé recalculé tous les 64 points.
  const decay = start.map((_, index) => Math.exp(-1 / (rate * lifetime(settings.model, index + 1))));
  const envelope = start.map(() => 1);
  const filter = start.map(() => 1);
  let peak = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    const t = frame / rate;
    const phase = 2 * Math.PI * freq * (t + sharp * settle * (1 - Math.exp(-t / settle)));
    if (synth && frame % 64 === 0) {
      const cutoff = synthCutoff(settings.hardness, t);
      for (let index = 0; index < count; index += 1) filter[index] = 1 / Math.sqrt(1 + ((index + 1) / cutoff) ** 8);
    }
    let sample = 0;
    for (let index = 0; index < count; index += 1) {
      sample += start[index] * filter[index] * envelope[index] * Math.sin((index + 1) * phase);
      if (!synth) envelope[index] *= decay[index];
    }
    if (synth) sample *= Math.exp(-t / 1.2);
    sample *= Math.min(1, t / 0.002) * Math.min(1, (LENGTH - t) / 0.05);
    data[frame] = sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  if (peak > 0) for (let frame = 0; frame < frames; frame += 1) data[frame] /= peak;
  if (cache.size > 40) cache.delete(cache.keys().next().value as string);
  cache.set(key, buffer);
  return buffer;
}

/** Des coups de médiator sur une même corde : chaque coup coupe le précédent. */
export class PluckVoice {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private readonly plan: (index: number) => PluckSettings;
  private readonly freqs: number[];
  private readonly gap: number;
  private current: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private index = 0;
  private last = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, plan: (index: number) => PluckSettings, freqs: number[], gap: number) {
    this.ctx = ctx;
    this.plan = plan;
    this.freqs = freqs;
    this.gap = gap;
    this.out = ctx.createGain();
    this.out.gain.value = LEVEL;
    this.out.connect(roomOutput(ctx));
    this.pluck();
  }

  /** Secondes depuis le dernier coup (négatif avant le premier). */
  sinceNote(): number {
    return this.last ? this.ctx.currentTime - this.last : -1;
  }

  private pluck(): void {
    if (this.done) return;
    if (this.index >= this.freqs.length) {
      this.timer = window.setTimeout(() => this.finish(), 1200);
      return;
    }
    const at = this.ctx.currentTime + 0.03;
    this.damp(at);
    const source = this.ctx.createBufferSource();
    source.buffer = render(this.ctx, this.plan(this.index), this.freqs[this.index]);
    const gain = this.ctx.createGain();
    source.connect(gain).connect(this.out);
    source.start(at);
    this.current = { source, gain };
    this.last = at;
    this.index += 1;
    this.timer = window.setTimeout(() => this.pluck(), this.gap * 1000);
  }

  /** Coupe le coup qui sonne (la corde est reprise par le médiator). */
  private damp(at: number): void {
    if (!this.current) return;
    const { source, gain } = this.current;
    gain.gain.setTargetAtTime(0, at, 0.008);
    source.stop(at + 0.06);
    this.current = null;
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearTimeout(this.timer);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    this.damp(this.ctx.currentTime);
    this.finish();
  }
}

/** Carte : `STRUM.count` coups sur la corde de sol ; les réglages lus à chaque coup (`settings()`). */
export function playPluck(settings: () => PluckSettings): PluckVoice | null {
  const ctx = audioContext();
  return ctx ? new PluckVoice(ctx, settings, Array(STRUM.count).fill(PLUCK_FREQ), STRUM.gap) : null;
}

/** Test d'oreille : un coup par réglage, l'un après l'autre. */
export function playPlucks(list: PluckSettings[], gap: number, freq = PLUCK_FREQ): PluckVoice | null {
  const ctx = audioContext();
  return ctx ? new PluckVoice(ctx, (index) => list[index], list.map(() => freq), gap) : null;
}
