// Moteur audio du site, sur l'interface audio intégrée au navigateur (Web Audio API).
// Une voix = un ou deux oscillateurs (onde classique ou impulsion), puis filtre passe-bas, puis amplificateur.
// Les montées et descentes de volume sont courtes mais jamais instantanées, pour éviter les clics.

import type { Adsr } from './envelope';
import type { WaveType } from './waves';
import { loadPiano, PIANO, PianoNote, preloadPianoSamples, type PianoSound } from './piano';
import { roomOutput } from './room';
import type { FilterMode } from './va/dsp';
import { OPEN, VaNode, loadVa, waveTable, type OscWave, type VaSettings } from './va';
import { bassLoaded, bassMidi, loadBass, loadBassMain, sampledBass, SampledVoice, type Link } from './bass-samples';

export { PIANO, type PianoSound } from './piano';

/** Précharge le piano de ces notes avant de rendre une carte jouable (voir `preloadPianoSamples`). */
export function preloadPiano(midis: number[], progress: (done: number, total: number) => void): Promise<void> {
  const ctx = audioContext();
  if (!ctx) {
    progress(1, 1);
    return Promise.resolve();
  }
  return preloadPianoSamples(ctx, midis, progress);
}

/** Précharge les échantillons de piano des notes `midis` (Do2 à Do6 par défaut), en tâche de fond. */
export function warmPiano(midis?: number[]): void {
  const ctx = audioContext();
  if (ctx) loadPiano(ctx, midis);
}

let context: AudioContext | null = null;
const WAKE_EVENTS = ['pointerup', 'touchend', 'keydown', 'click'] as const;

/** Contexte audio partagé, créé au premier geste de l'utilisateur. */
export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) {
    context = new Ctor({ latencyHint: 'interactive' });
    // Le moteur de synthé (AudioWorklet) se charge tout de suite, en tâche de fond.
    void loadVa(context);
    // Contexte créé avant tout geste (préparation d'une carte) : il démarre au premier toucher de la
    // page, quel qu'il soit (défilement compris), pour être déjà prêt quand on joue.
    const created = context;
    const wake = (): void => {
      if (created.state === 'suspended') void created.resume();
      if (created.state === 'running') for (const type of WAKE_EVENTS) document.removeEventListener(type, wake, true);
    };
    for (const type of WAKE_EVENTS) document.addEventListener(type, wake, true);
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

export interface VoiceOptions {
  wave: WaveType;
  freq: number;
  /** Entrée où brancher la voix (une suite de notes a la sienne) ; la sortie commune par défaut. */
  output?: AudioNode;
  /** Fréquence de coupure du filtre passe-bas, en hertz. */
  cutoff?: number;
  /** Résonance du filtre en échelle, de 0 à 1 (1 : le filtre se met à siffler seul). */
  resonance?: number;
  /** Pente du filtre : 1 à 4 pôles, 6 dB/octave chacun (2 pôles = 12 dB/octave, 4 pôles = 24). */
  poles?: 1 | 2 | 3 | 4;
  /** Écart entre les coupures des quatre étages du filtre (0 = étages identiques). */
  spread?: number;
  /** Type de filtre : passe-bas (par défaut, pente `poles`), passe-haut 2 pôles, passe-bande 4 pôles. */
  mode?: FilterMode;
  /** Coupure balancée par un LFO sinusoïdal : vitesse (Hz) et profondeur (octaves de part et d'autre). */
  sweep?: { rate: number; octaves: number };
  /** Volume de sortie, de 0 à 1. */
  level?: number;
  /** Impulsion de ce rapport cyclique (0,01 à 0,5) au lieu de `wave`. */
  pulse?: number;
  /** Onde faite sur mesure : amplitude de chaque harmonique (index 0 = fondamentale), au lieu de `wave`. */
  harmonics?: number[];
  /** Second oscillateur, même onde, à `freq + detuneHz` hertz (désaccord, battements). */
  detuneHz?: number;
  /** Début, en temps du contexte audio (secondes) ; par défaut tout de suite. */
  at?: number;
  /** Durée : la voix s'arrête seule à `at + length` secondes. */
  length?: number;
  /** Extinction naturelle (corde pincée) : le volume décroît en `decay` secondes. */
  decay?: number;
}

const ATTACK = 0.01;

const RELEASE = 0.06;

/** Ondes du site → formes du moteur analogique virtuel. */
const VA_WAVES: Record<WaveType, OscWave> = { sine: 'sine', triangle: 'triangle', square: 'pulse', sawtooth: 'saw' };

/**
 * Une voix de synthé qui joue tant qu'on ne l'arrête pas : un ou deux oscillateurs mélangés, filtre en
 * échelle, amplificateur. Calcul dans le moteur analogique virtuel (`lib/va` : oscillateurs à bande
 * limitée qui dérivent lentement, filtre de Moog saturé, enveloppes analogiques), sortie commune avec un
 * peu de pièce (`room.ts`). Filtre grand ouvert (sans résonance) : retiré du circuit, la sinusoïde reste pure.
 */
export class Voice {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private freq: number;
  private stopped = false;
  /** Forme sur mesure en cours (harmoniques), recalculée si la note change de registre. */
  private custom: { real: ArrayLike<number>; imag: ArrayLike<number>; normalize: boolean; top: number } | null = null;

  constructor(ctx: AudioContext, options: VoiceOptions) {
    this.ctx = ctx;
    this.freq = options.freq;
    const two = options.detuneHz !== undefined;
    this.va = new VaNode(
      ctx,
      {
        osc1: two ? 0.5 : 1,
        osc2: two ? 0.5 : 0,
        detuneHz: options.detuneHz ?? 0,
        cutoff: options.cutoff ?? OPEN,
        resonance: options.resonance ?? 0,
        poles: options.poles ?? 2,
        spread: options.spread ?? 0,
        mode: options.mode ?? 'lowpass',
        lfoRate: options.sweep?.rate ?? 0,
        lfoCutoff: options.sweep?.octaves ?? 0,
        level: options.level ?? 0.12,
        amp: [ATTACK, options.decay ?? 0.2, options.decay ? 0 : 1, RELEASE],
        linearAttack: true,
      },
      options.output ?? roomOutput(ctx),
    );
    if (options.harmonics) this.setHarmonics(options.harmonics);
    else if (options.pulse !== undefined) this.setPulse(options.pulse);
    else this.setWave(options.wave);
    const start = Math.max(ctx.currentTime, options.at ?? ctx.currentTime);
    const length = options.length === undefined ? undefined : Math.max(ATTACK, options.length);
    this.va.note(this.freq, start, length);
    if (length !== undefined) {
      this.stopped = true;
      this.va.release(start - ctx.currentTime + length + RELEASE * 4 + 0.1);
    }
  }

  setWave(wave: WaveType): void {
    this.custom = null;
    this.va.set({ wave1: VA_WAVES[wave], wave2: VA_WAVES[wave], width: 0.5 });
  }

  /** Passe en impulsion de rapport cyclique `duty` (0,01 à 0,5). */
  setPulse(duty: number): void {
    this.custom = null;
    const width = Math.min(0.5, Math.max(0.01, duty));
    this.va.set({ wave1: 'pulse', wave2: 'pulse', width });
  }

  /** Onde sur mesure : `amplitudes[k]` = amplitude de l'harmonique k + 1 (synthèse additive), crête à 1. */
  setHarmonics(amplitudes: number[]): void {
    this.setCustom(new Float32Array(amplitudes.length + 1), new Float32Array([0, ...amplitudes]), true);
  }

  /** Onde donnée par ses coefficients de Fourier (cosinus `real`, sinus `imag`), phases comprises. */
  setCoefficients(real: Float32Array, imag: Float32Array): void {
    // Sans normalisation : deux ondes de même spectre gardent le même volume.
    this.setCustom(real, imag, false);
  }

  private setCustom(real: ArrayLike<number>, imag: ArrayLike<number>, normalize: boolean): void {
    this.custom = { real, imag, normalize, top: this.top() };
    this.va.table(waveTable(real, imag, this.freq, this.ctx.sampleRate, normalize));
    this.va.set({ wave1: 'table', wave2: 'table' });
  }

  /** Rang de la plus haute harmonique gardée à la note jouée (au-delà, elle se replierait). */
  private top(): number {
    return Math.floor((0.45 * this.ctx.sampleRate) / Math.max(this.freq, 1));
  }

  setFreq(freq: number): void {
    this.freq = freq;
    this.va.param('frequency', (param) => param.setTargetAtTime(freq, this.ctx.currentTime, 0.01));
    const custom = this.custom;
    if (custom && custom.top !== this.top()) this.setCustom(custom.real, custom.imag, custom.normalize);
  }

  /** Écart du second oscillateur, en hertz (voix créée avec `detuneHz`). */
  setDetune(detuneHz: number): void {
    this.va.set({ detuneHz });
  }

  setCutoff(cutoff: number): void {
    this.va.param('cutoff', (param) => param.setTargetAtTime(cutoff, this.ctx.currentTime, 0.01));
  }

  /** Résonance de 0 à 1 (1 : le filtre se met à siffler seul). */
  setResonance(resonance: number): void {
    this.va.param('resonance', (param) => param.setTargetAtTime(resonance, this.ctx.currentTime, 0.01));
  }

  /** 1 à 4 pôles : 6 dB/octave chacun. */
  setPoles(poles: 1 | 2 | 3 | 4): void {
    this.va.set({ poles });
  }

  /** Écart entre les coupures des étages du filtre (0 = étages identiques). */
  setSpread(spread: number): void {
    this.va.set({ spread });
  }

  /** Passe-bas, passe-haut ou passe-bande. */
  setMode(mode: FilterMode): void {
    this.va.set({ mode });
  }

  /** Niveau de l'oscillateur à l'entrée du filtre (0 = filtre seul, qui ne sonne que s'il oscille). */
  setInput(level: number): void {
    this.va.set({ osc1: level });
  }

  /** Arrête la voix avec une courte descente de volume (y compris une voix programmée plus tard). */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.va.end(RELEASE * 4 + 0.1);
  }
}

/** Carte qui joue en ce moment (un seul son à la fois sur le site). */
let soloOwner: { stop: () => void } | null = null;

/**
 * Un seul son à la fois (demande de l'utilisateur) : chaque carte qui joue s'enregistre avec la
 * fonction qui l'arrête (son et affichage). `claim()` avant de jouer coupe la carte qui jouait avant ;
 * une carte qui rejoue garde la main (elle coupe elle-même son ancien son).
 */
export function exclusive(stop: () => void): { claim(): void } {
  const self = { stop };
  return {
    claim(): void {
      const previous = soloOwner;
      soloOwner = self;
      if (previous && previous !== self) previous.stop();
    },
  };
}

/** Démarre une voix, ou renvoie null si le navigateur n'a pas d'audio. */
export function startVoice(options: VoiceOptions): Voice | null {
  const ctx = audioContext();
  return ctx ? new Voice(ctx, options) : null;
}

/** Note de piano tenue tant qu'on ne l'arrête pas (`stop()` = étouffoirs) : pour jouer au clavier. */
export function holdPiano(freq: number): Playing | null {
  const ctx = audioContext();
  return ctx ? new PianoNote(ctx, freq, PIANO) : null;
}

/** Clic de métronome : bref, aigu ; plus aigu sur le premier temps. */
export const CLICK = { wave: 'sine', decay: 0.06, level: 0.1 } as const;
export const CLICK_HZ = { beat: 1500, bar: 2200 } as const;

/**
 * Corde de basse pincée, calculée note par note (synthèse additive des modes de la corde) au lieu
 * d'un oscillateur. Chaque harmonique n a une amplitude fixée par le point d'attaque et la place du
 * micro, une légère inharmonicité (raideur de la corde), et s'éteint d'autant plus vite qu'elle est
 * aiguë. Pour un son plus naturel : deux plans de vibration (extinction en deux temps, battements
 * lents), timbre qui dépend de la case jouée, petites variations d'une attaque à l'autre, hauteur
 * un peu haute à l'attaque, étouffement qui ferme d'abord les aigus, puis un étage « ampli »
 * commun (haut-parleur et compression légère).
 */
export interface StringSound {
  string: true;
  level?: number;
  /** Point d'attaque, en fraction de la longueur de la corde à vide depuis le chevalet. */
  pluck?: number;
  /** Place du micro, en fraction de la longueur de la corde à vide depuis le chevalet. */
  pickup?: number;
  /** Coupure de la tonalité (micro, câble, potentiomètre), en hertz. */
  tone?: number;
  /** Case jouée (0 = corde à vide) ; déduite de la fréquence si absente. */
  fret?: number;
  /** Note étouffée : claquement presque sans hauteur. */
  ghost?: boolean;
  /** Force de l'attaque, de 0 à 1 (1 par défaut) : plus douce = moins forte et plus sombre. */
  velocity?: number;
  /** Ornement : petite note à `semitones` demi-tons, puis hammer-on, pull-off ou glissé vers la note. */
  grace?: { semitones: number; kind: Link };
  /** Note liée à la précédente (hammer-on, pull-off, glissé) au lieu d'être pincée. */
  link?: Link;
  /** Glissé vers le grave en fin de note (la main glisse en relâchant). */
  slideOut?: boolean;
  /** Silence après la note : la main l'étouffe (bruit de relâcher enregistré). */
  damped?: boolean;
  at?: number;
  length?: number;
}

/** Son de basse pincée aux doigts, micro type P. */
export const BASS_PLUCK: StringSound = { string: true, level: 0.5, pluck: 0.14, pickup: 0.17, tone: 2200 };

/**
 * Pincé au doigt, pas au médiator : la pulpe touche la corde sur environ 2 cm (part de la longueur
 * à vide) et la lâche progressivement, ce qui adoucit les modes aigus (pente douce au-delà d'environ 900 Hz).
 */
const FINGER_WIDTH = 0.022;
const FINGER_SOFTNESS_HZ = 900;
/** Le doigt quitte la corde en quelques millisecondes : pas de front raide, donc pas de « clic ». */
const FINGER_RELEASE = 0.004;

export type Sound = Omit<VoiceOptions, 'freq'> | StringSound | PianoSound;

/** Ce qui sonne et peut être arrêté (voix de synthé ou corde). */
export interface Playing {
  stop(): void;
}

const STRING_SECONDS = 2.4;
const GHOST_SECONDS = 0.3;
/** Constante de temps de l'étouffement par la main, en secondes. */
const DAMP = 0.018;
/** Durée de la petite note d'ornement avant un hammer-on ou au départ d'un glissé, en secondes. */
const GRACE = 0.06;
/** Glissé de fin de note : jusqu'à 7 demi-tons plus bas, en fondu. */
const SLIDE_OUT_CENTS = -700;
/** Variantes d'attaque par note (point d'attaque et force légèrement différents). */
const VARIANTS = [
  { pluck: 0.94, noise: 0.8 },
  { pluck: 1, noise: 1 },
  { pluck: 1.08, noise: 1.2 },
];
/** Cordes à vide d'une basse 4 cordes (Mi1, La1, Ré2, Sol2), en hertz. */
const OPEN_STRINGS = [41.2, 55, 73.42, 98];
const stringCache = new Map<string, AudioBuffer>();

/** Case probable d'une note : sur la corde la plus aiguë qui peut la jouer (jeu en position basse). */
function fretOf(freq: number): number {
  let fret = 0;
  for (const open of OPEN_STRINGS) {
    if (freq >= open * 0.995) fret = 12 * Math.log2(freq / open);
  }
  return Math.max(0, Math.round(fret));
}

/** Échantillons de la corde : somme des modes, deux plans de vibration, extinction propre à chacun. */
function stringBuffer(
  ctx: AudioContext,
  freq: number,
  pluck: number,
  pickup: number,
  fret: number,
  variant: number,
  ghost: boolean,
): AudioBuffer {
  const key = `${ctx.sampleRate}:${freq.toFixed(2)}:${pluck}:${pickup}:${fret}:${variant}:${ghost}`;
  const cached = stringCache.get(key);
  if (cached) return cached;
  const rate = ctx.sampleRate;
  const length = Math.round((ghost ? GHOST_SECONDS : STRING_SECONDS) * rate);
  const data = new Float32Array(length);
  const inharmonicity = 0.00012;
  // Le doigt et le micro restent à la même distance du chevalet : plus la case est haute, plus la
  // corde qui vibre est courte, et plus ces points sont loin du chevalet en proportion.
  const shorter = Math.pow(2, fret / 12);
  const pluckAt = Math.min(0.45, pluck * shorter * VARIANTS[variant].pluck);
  const pickupAt = Math.min(0.45, pickup * shorter);
  // Corde frettée : la pulpe du doigt amortit un peu, surtout les aigus ; corde à vide plus longue et claire.
  const fretted = fret > 0;
  for (let n = 1; ; n++) {
    const partial = n * freq * Math.sqrt(1 + inharmonicity * n * n);
    if (partial > 4500 || partial > rate / 2.2 || (ghost && (n > 8 || partial > 1400))) break;
    // Corde pincée en un point : harmonique n en sin(n·π·attaque) / n² ; le micro capte sin(n·π·micro),
    // et sa tension suit la vitesse de la corde (× n).
    // Note étouffée : la main qui touche la corde éteint d'abord les modes aigus ; reste un « toc » grave.
    const width = n * Math.PI * FINGER_WIDTH * shorter;
    const finger = (width > 1e-6 ? Math.sin(width) / width : 1) / Math.sqrt(1 + (partial / FINGER_SOFTNESS_HZ) ** 2);
    const amplitude = (Math.sin(n * Math.PI * pluckAt) * Math.sin(n * Math.PI * pickupAt) * finger) / (ghost ? n * n : n);
    if (Math.abs(amplitude) < 1e-4) continue;
    let tau = 1 / (0.35 + 0.9e-5 * partial * partial + 0.002 * partial);
    if (fretted) tau /= 1.12 + 0.00025 * partial;
    if (ghost) tau = 0.055 / (1 + partial / 220);
    // Deux plans de vibration : l'un s'éteint plus vite, l'autre plus lentement et un peu désaccordé,
    // d'où une extinction en deux temps et de lents battements.
    const planes = ghost
      ? [{ weight: 1, tau, shift: 0 }]
      : [
          { weight: 0.68, tau, shift: 0 },
          { weight: 0.32, tau: tau * 2.4, shift: 0.12 + 0.0006 * partial },
        ];
    for (const plane of planes) {
      const decay = Math.exp(-1 / (plane.tau * rate));
      const step = (2 * Math.PI * (partial + plane.shift)) / rate;
      const cos = Math.cos(step);
      const sin = Math.sin(step);
      let re = 0;
      let im = amplitude * plane.weight;
      let gain = 1;
      for (let index = 0; index < length && gain > 1e-4; index++) {
        data[index] += im * gain;
        const next = re * cos - im * sin;
        im = re * sin + im * cos;
        re = next;
        gain *= decay;
      }
    }
  }
  // Bruit d'attaque (doigt contre la corde), adouci par une moyenne glissante. Note étouffée : un coup
  // sourd et grave (la pulpe du doigt sur une corde morte, lissage vers 250 Hz), pas un souffle aigu.
  // Aux doigts, ce bruit est un léger frottement de la pulpe, grave et court (lissage vers 500 Hz).
  const noiseLength = rate * (ghost ? 0.02 : 0.01);
  const noiseLevel = (ghost ? 0.5 : 0.08) * VARIANTS[variant].noise;
  const smooth = Math.exp((-2 * Math.PI * (ghost ? 250 : 500)) / rate);
  let noise = 0;
  for (let index = 0; index < noiseLength; index++) {
    noise = smooth * noise + (1 - smooth) * (Math.random() * 2 - 1);
    const fall = ghost ? Math.exp(-index / (0.005 * rate)) : 1 - index / noiseLength;
    data[index] += noise * noiseLevel * (ghost ? 6 : 1) * fall;
  }
  if (!ghost) {
    const release = Math.round(FINGER_RELEASE * rate);
    for (let index = 0; index < release; index++) data[index] *= 0.5 - 0.5 * Math.cos((Math.PI * index) / release);
  }
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  for (let index = 0; index < length; index++) data[index] /= peak || 1;
  const fade = Math.round((ghost ? 0.03 : 0.05) * rate);
  for (let index = 0; index < fade; index++) data[length - 1 - index] *= index / fade;
  const buffer = ctx.createBuffer(1, length, rate);
  buffer.copyToChannel(data, 0);
  stringCache.set(key, buffer);
  return buffer;
}

/** Calcule à l'avance toutes les variantes d'une note, pour que la lecture parte à l'heure. */
function prepareString(ctx: AudioContext, freq: number, sound: StringSound, fret?: number, ghost = false): void {
  for (let variant = 0; variant < VARIANTS.length; variant++) {
    stringBuffer(ctx, freq, sound.pluck ?? 0.14, sound.pickup ?? 0.17, fret ?? fretOf(freq), variant, ghost);
  }
}

/**
 * Prépare à l'avance les notes de basse d'une ligne (en tâche de fond, quand le navigateur est libre),
 * pour que le premier clic sur lecture parte sans attendre le calcul.
 */
export function warmStrings(notes: { freq: number; fret?: number; ghost?: boolean }[]): void {
  const ctx = audioContext();
  if (!ctx) return;
  void loadBassNotes(ctx, notes);
  const queue = [...notes];
  const work = (): void => {
    const note = queue.shift();
    if (!note) return;
    prepareString(ctx, note.freq, BASS_PLUCK, note.fret, note.ghost);
    const idle = (window as { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback;
    if (idle) idle(work);
    else setTimeout(work, 30);
  };
  work();
}

let bassBus: { ctx: AudioContext; input: AudioNode } | null = null;

/**
 * Étage « ampli » commun à toutes les notes de basse : coupe du très grave inaudible, corps vers
 * 100 Hz, haut-parleur qui coupe l'extrême aigu, compression légère qui lisse les écarts de volume.
 */
function bassOutput(ctx: AudioContext): AudioNode {
  if (bassBus && bassBus.ctx === ctx) return bassBus.input;
  const input = ctx.createGain();
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 32;
  lowCut.Q.value = 0.7;
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  body.frequency.value = 100;
  body.Q.value = 0.9;
  body.gain.value = 2;
  const speaker = ctx.createBiquadFilter();
  speaker.type = 'lowpass';
  speaker.frequency.value = 4200;
  speaker.Q.value = 0.6;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 12;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.2;
  const makeup = ctx.createGain();
  makeup.gain.value = 1.25;
  input.connect(lowCut).connect(body).connect(speaker).connect(compressor).connect(makeup).connect(ctx.destination);
  bassBus = { ctx, input };
  return input;
}

/** Une note de corde pincée ; `length` = durée tenue avant que la main l'étouffe. */
export class StringNote implements Playing {
  private readonly ctx: AudioContext;
  private readonly source: AudioBufferSourceNode;
  private readonly tone: BiquadFilterNode;
  private readonly amp: GainNode;
  private stopped = false;

  constructor(ctx: AudioContext, freq: number, sound: StringSound, output?: AudioNode) {
    this.ctx = ctx;
    const ghost = sound.ghost ?? false;
    const variant = Math.floor(Math.random() * VARIANTS.length);
    const fret = sound.fret ?? fretOf(freq);
    this.source = ctx.createBufferSource();
    this.source.buffer = stringBuffer(ctx, freq, sound.pluck ?? 0.14, sound.pickup ?? 0.17, fret, variant, ghost);
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    const tone = sound.tone ?? 2200;
    // Note étouffée : la main coupe les aigus, le micro ne capte plus qu'un coup sourd.
    // Une attaque plus douce sonne moins fort et plus sombre (moins d'aigus excités).
    const velocity = Math.min(1, Math.max(0.2, sound.velocity ?? 1));
    const bright = 0.62 + 0.38 * velocity;
    this.tone.frequency.value = ghost ? Math.min(tone, 1100) : tone * bright;
    // Pas de bosse dans les aigus (Q à 0,7) : une bosse de présence sonne « médiator ».
    this.tone.Q.value = 0.7;
    this.amp = ctx.createGain();
    // Une main ne frappe jamais deux fois pareil : force et instant varient un peu.
    const level = (sound.level ?? 0.5) * (0.45 + 0.55 * velocity) * (0.9 + Math.random() * 0.18);
    const start = Math.max(ctx.currentTime, (sound.at ?? ctx.currentTime) + (Math.random() - 0.5) * 0.005);
    this.amp.gain.setValueAtTime(level, start);
    const grace = ghost ? undefined : sound.grace;
    if (grace) {
      // Ornement : la corde est pincée sur la petite note, puis le doigt frappe (hammer-on, saut net
      // de hauteur et léger regain) ou glisse (montée continue) jusqu'à la note écrite.
      const cents = grace.semitones * 100;
      this.source.detune.setValueAtTime(cents, start);
      if (grace.kind !== 'slide') {
        this.source.detune.setValueAtTime(0, start + GRACE);
        this.amp.gain.setValueAtTime(level * 1.12, start + GRACE);
        this.amp.gain.setTargetAtTime(level, start + GRACE, 0.08);
      } else {
        this.source.detune.setValueAtTime(cents, start + GRACE * 0.4);
        this.source.detune.linearRampToValueAtTime(0, start + GRACE * 1.4);
      }
    } else if (!ghost) {
      // Attaque : la corde, plus tendue au premier instant, sonne un peu haut puis se pose.
      this.source.detune.setValueAtTime(6 + Math.random() * 6, start);
      this.source.detune.setTargetAtTime(0, start, 0.045);
    }
    this.source.connect(this.tone).connect(this.amp).connect(output ?? bassOutput(ctx));
    this.source.start(start);
    let end = start + (ghost ? GHOST_SECONDS : STRING_SECONDS);
    if (sound.length !== undefined && !ghost) {
      const lift = start + Math.max(0.03, sound.length);
      if (sound.slideOut) {
        // La main glisse vers le grave en relâchant : la hauteur tombe pendant que le son s'éteint.
        const from = Math.max(start + 0.05, lift - 0.16);
        this.source.detune.setValueAtTime(0, from);
        this.source.detune.linearRampToValueAtTime(SLIDE_OUT_CENTS, lift + 0.06);
        this.amp.gain.setValueAtTime(level, from);
        this.amp.gain.linearRampToValueAtTime(level * 0.35, lift);
        this.amp.gain.setTargetAtTime(0, lift, 0.04);
        end = Math.min(end, lift + 0.3);
      } else {
        this.release(lift);
        end = Math.min(end, lift + DAMP * 8);
      }
    }
    this.source.stop(end);
    this.source.onended = () => this.disconnect();
  }

  /** La main étouffe la corde : les aigus partent d'abord, puis le volume. */
  private release(time: number): void {
    this.tone.frequency.setTargetAtTime(320, time, DAMP / 2);
    this.amp.gain.setTargetAtTime(0, time, DAMP);
  }

  private disconnect(): void {
    this.source.disconnect();
    this.tone.disconnect();
    this.amp.disconnect();
  }

  /** Étouffe la corde. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.amp.gain.cancelScheduledValues(now);
    this.amp.gain.setValueAtTime(this.amp.gain.value, now);
    this.tone.frequency.cancelScheduledValues(now);
    this.release(now);
    try {
      this.source.stop(now + DAMP * 8);
    } catch {
      // Déjà arrêtée.
    }
  }
}

/**
 * Note de basse : l'enregistrement d'une vraie basse jouée aux doigts (`bass-samples.ts`) quand il
 * est chargé, sinon la corde calculée (pour ne jamais être en retard).
 */
function bassNote(ctx: AudioContext, freq: number, sound: StringSound, from?: Playing | null, output?: AudioNode): Playing {
  const ghost = sound.ghost ?? false;
  const sampled = sampledBass(
    ctx,
    freq,
    {
      // Les notes étouffées enregistrées sont déjà plus douces : on ne les baisse pas deux fois.
      level: (sound.level ?? 0.5) * (ghost ? 1.6 : 1) * SAMPLE_GAIN,
      velocity: sound.velocity ?? 0.62,
      ghost,
      grace: sound.grace,
      link: sound.link,
      from: from instanceof SampledVoice ? from : undefined,
      slideOut: sound.slideOut,
      damped: sound.damped,
      at: sound.at,
      length: sound.length,
    },
    output ?? bassOutput(ctx),
  );
  return sampled ?? new StringNote(ctx, freq, sound, output);
}

/** Gain des échantillons pour sonner aussi fort que la corde calculée. */
const SAMPLE_GAIN = 1.3;

/** Notes de basse dans l'étendue enregistrée, en numéros MIDI. */
function bassWanted(notes: { freq: number; ghost?: boolean }[]): { midi: number; ghost?: boolean }[] {
  return notes.flatMap((note) => {
    const midi = bassMidi(note.freq);
    return midi === null ? [] : [{ midi, ghost: note.ghost }];
  });
}

/** Charge tous les échantillons de ces notes de basse (nuances, prises, relâchers). */
function loadBassNotes(ctx: AudioContext, notes: { freq: number; ghost?: boolean }[]): Promise<unknown> {
  return loadBass(ctx, bassWanted(notes));
}

/**
 * Précharge l'enregistrement principal de chaque note (un fichier par note) avant de rendre une carte
 * jouable (manche) ; `progress` reçoit le nombre de notes prêtes sur le total. Résolu quand toutes sont
 * prêtes ou en échec (une note sans enregistrement joue la corde calculée).
 */
export function preloadBass(notes: { freq: number; ghost?: boolean }[], progress: (done: number, total: number) => void): Promise<void> {
  const ctx = audioContext();
  const wanted = bassWanted(notes);
  const unique = [...new Map(wanted.map((note) => [`${note.midi}${note.ghost ? 'g' : ''}`, note])).values()];
  if (!ctx || unique.length === 0) {
    progress(1, 1);
    return Promise.resolve();
  }
  let done = 0;
  progress(0, unique.length);
  return Promise.all(
    unique.map((note) =>
      loadBassMain(ctx, [note]).then(() => {
        done += 1;
        progress(done, unique.length);
      }),
    ),
  ).then(() => undefined);
}

/** Vrai si toutes ces notes de basse (dans l'étendue enregistrée) ont de quoi jouer. */
function bassReady(notes: { freq: number; ghost?: boolean }[]): boolean {
  return notes.every((note) => {
    const midi = bassMidi(note.freq);
    return midi === null || bassLoaded(midi, note.ghost);
  });
}

/** Attente maximale des échantillons de basse avant de jouer quand même (corde calculée), en ms. */
const BASS_WAIT = 2500;

/**
 * Charge les échantillons de ces notes de basse avant de jouer ; résolu au plus tard après
 * `BASS_WAIT` (on joue alors la corde calculée pour ce qui manque).
 */
export function prepareBass(notes: { freq: number; ghost?: boolean }[]): Promise<void> {
  const ctx = audioContext();
  if (!ctx || bassReady(notes)) return Promise.resolve();
  // D'abord un fichier par note (en tête de file), puis le reste (nuances, prises) en tâche de fond.
  const main = loadBassMain(ctx, bassWanted(notes), true).then(() => {
    void loadBassNotes(ctx, notes);
  });
  return Promise.race([main, new Promise<void>((resolve) => window.setTimeout(resolve, BASS_WAIT))]);
}

function isString(sound: Sound): sound is StringSound {
  return 'string' in sound;
}

function isPiano(sound: Sound): sound is PianoSound {
  return 'piano' in sound;
}

/** Démarre une voix de synthé ou une corde selon `sound`. */
function startSound(
  ctx: AudioContext,
  freq: number,
  sound: Sound,
  at?: number,
  length?: number,
  extra: Pick<StringSound, 'fret' | 'ghost' | 'velocity' | 'grace' | 'link' | 'slideOut' | 'damped'> = {},
  from?: Playing | null,
  output?: AudioNode,
): Playing {
  if (isPiano(sound)) return new PianoNote(ctx, freq, { ...sound, at, length, output });
  return isString(sound)
    ? bassNote(ctx, freq, { ...sound, ...extra, at, length }, from, output)
    : new Voice(ctx, { ...sound, freq, at, length, output });
}

/** Une note d'une suite : fréquence, et réglages propres (note étouffée plus courte et plus douce). */
export interface SequenceNote {
  freq: number;
  /** Part du pas jouée (0 à 1) ; 0,92 par défaut. */
  gate?: number;
  level?: number;
  /** Corde de basse : case jouée (timbre) et note étouffée. */
  fret?: number;
  ghost?: boolean;
  /** Corde de basse : force d'attaque (0 à 1), ornement, liaison avec la note précédente, glissé de fin. */
  velocity?: number;
  grace?: { semitones: number; kind: Link };
  link?: Link;
  slideOut?: boolean;
}

/** Calage d'une séquence sur l'horloge audio. */
export interface SequenceTiming {
  /** Début, en temps de l'horloge audio (`audioNow`) : enchaîner deux passages sans le moindre trou. */
  at?: number;
  /** Avance (s) avec laquelle `onEnd` est appelé : laisse le temps de programmer la suite. */
  ahead?: number;
}

/** Temps courant de l'horloge audio (s), ou null sans audio. */
export function audioNow(): number | null {
  return audioContext()?.currentTime ?? null;
}

/**
 * Joue une suite de notes (`null` = silence), une par pas de `step` secondes, calée sur l'horloge
 * audio (pas de décalage même si la page est chargée). `onStep(index)` à chaque pas.
 * Renvoie une fonction qui arrête la suite.
 */
export function playSequence(
  notes: (SequenceNote | null)[],
  step: number,
  sound: Sound,
  onStep?: (index: number) => void,
  onEnd?: () => void,
  timing: SequenceTiming = {},
): (() => void) | null {
  const ctx = audioContext();
  if (!ctx) return null;
  // Basse : si des échantillons manquent et que rien n'impose l'instant de départ, on les attend.
  const bassNotes = isString(sound) ? notes.filter((note): note is SequenceNote => note !== null) : [];
  if (isString(sound) && timing.at === undefined && !bassReady(bassNotes)) {
    let cancelled = false;
    let inner: (() => void) | null = null;
    void prepareBass(bassNotes).then(() => {
      if (!cancelled) inner = playSequence(notes, step, sound, onStep, onEnd, { ...timing, at: 0 });
    });
    return () => {
      cancelled = true;
      inner?.();
    };
  }
  if (isString(sound)) {
    for (const note of notes) if (note) prepareString(ctx, note.freq, sound, note.fret, note.ghost);
  }
  const start = Math.max(timing.at ?? 0, ctx.currentTime + 0.05);
  const lead = start - ctx.currentTime;
  const voices: Playing[] = [];
  const timers: number[] = [];
  let previous: Playing | null = null;
  // Toute la suite passe par sa propre entrée, coupée net à l'arrêt : rien de ce qui est programmé
  // d'avance ne sonne après (notes à venir, et pour la basse bruits de relâcher, chocs des liés,
  // frottements, ornements).
  const bus = ctx.createGain();
  bus.connect(isString(sound) ? bassOutput(ctx) : roomOutput(ctx));
  notes.forEach((note, index) => {
    if (note) {
      const gate = note.gate ?? 0.92;
      // La note suivante est-elle liée à celle-ci (hammer-on, pull-off, glissé) ? Alors c'est elle qui
      // prend le relais : pas d'étouffement ici. Suivie d'un silence : la main l'étouffe (relâcher).
      const after = index + Math.max(1, Math.round(gate));
      const next = notes[after];
      const linkedNext = Boolean(next?.link);
      const voice = startSound(
        ctx,
        note.freq,
        { ...sound, level: note.level ?? sound.level },
        start + index * step,
        linkedNext ? undefined : step * gate,
        {
          fret: note.fret,
          ghost: note.ghost,
          velocity: note.velocity,
          grace: note.grace,
          link: note.link,
          slideOut: note.slideOut,
          damped: !next,
        },
        note.link ? previous : null,
        bus,
      );
      voices.push(voice);
      previous = voice;
    }
    timers.push(window.setTimeout(() => onStep?.(index), (lead + index * step) * 1000));
  });
  timers.push(window.setTimeout(() => onEnd?.(), Math.max(0, lead + notes.length * step - (timing.ahead ?? 0)) * 1000));
  return () => {
    for (const timer of timers) window.clearTimeout(timer);
    for (const voice of voices) voice.stop();
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.setTargetAtTime(0, now, BUS_CUT);
    window.setTimeout(() => bus.disconnect(), BUS_CUT * 8000);
  };
}

/** Constante de temps de la coupure d'une suite de basse à l'arrêt (s) : rapide, sans clic. */
const BUS_CUT = 0.012;

/** Joue une note de `duration` secondes ; appelle `onEnd` à la fin. */
export function playNote(options: VoiceOptions, duration: number, onEnd?: () => void): Voice | null;
export function playNote(options: (StringSound | PianoSound) & { freq: number }, duration: number, onEnd?: () => void): Playing | null;
export function playNote(
  options: VoiceOptions | ((StringSound | PianoSound) & { freq: number }),
  duration: number,
  onEnd?: () => void,
): Playing | null {
  const ctx = audioContext();
  if (!ctx) return null;
  if ('string' in options && !bassReady([options])) {
    // Échantillon pas encore chargé : on l'attend (court), puis on joue.
    let cancelled = false;
    let inner: Playing | null = null;
    void prepareBass([options]).then(() => {
      if (!cancelled) inner = playNoteNow(ctx, options, duration, onEnd);
    });
    return {
      stop(): void {
        cancelled = true;
        inner?.stop();
      },
    };
  }
  return playNoteNow(ctx, options, duration, onEnd);
}

function playNoteNow(
  ctx: AudioContext,
  options: VoiceOptions | ((StringSound | PianoSound) & { freq: number }),
  duration: number,
  onEnd?: () => void,
): Playing {
  const voice: Playing =
    'piano' in options
      ? new PianoNote(ctx, options.freq, options)
      : 'string' in options
        ? bassNote(ctx, options.freq, options)
        : new Voice(ctx, options);
  window.setTimeout(() => {
    voice.stop();
    onEnd?.();
  }, duration * 1000);
  return voice;
}

/** Ce que pilote l'enveloppe : le volume (amplificateur) ou la coupure du filtre. */
export type EnvelopeTarget = 'amp' | 'cutoff';

/** Coupure au repos et étendue (en octaves) parcourue par l'enveloppe de filtre. */
const CUTOFF_BASE = 150;
const CUTOFF_OCTAVES = 6;

/**
 * Note tenue façonnée par une enveloppe ADSR : elle démarre à la création (appui) et
 * `release()` lance le relâchement (touche lâchée). Attaque en ligne droite, déclin et relâchement en
 * courbe : les mêmes calculs que le dessin (envelope.ts). Dent de scie du moteur analogique virtuel.
 */
export class EnvelopedNote {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly start: number;
  private released = false;

  constructor(
    ctx: AudioContext,
    private readonly env: Adsr,
    target: EnvelopeTarget,
    freq: number,
    level = 0.12,
  ) {
    this.ctx = ctx;
    const shape: [number, number, number, number] = [Math.max(env.attack, 0.002), Math.max(env.decay, 0.001), env.sustain, Math.max(env.release, 0.002)];
    const settings: Partial<VaSettings> =
      target === 'amp'
        ? { wave1: 'saw', cutoff: 4000, poles: 2, amp: shape, level, linearAttack: true }
        : { wave1: 'saw', cutoff: CUTOFF_BASE, envAmount: CUTOFF_OCTAVES, poles: 2, filter: shape, amp: [0.005, 0.1, 1, shape[3]], level, linearAttack: true };
    this.va = new VaNode(ctx, settings, roomOutput(ctx));
    this.start = ctx.currentTime + 0.01;
    this.va.note(freq, this.start);
  }

  /** Secondes écoulées depuis l'appui. */
  elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  /** Touche lâchée : relâchement depuis le niveau atteint. Renvoie la durée tenue. */
  release(): number {
    const held = this.elapsed();
    if (this.released) return held;
    this.released = true;
    this.va.end(Math.max(this.env.release, 0.002) * 2 + 0.2);
    return held;
  }
}

/** Note de dent de scie au volume balancé par un LFO sinusoïdal (trémolo) pendant `seconds`. */
export function playTremolo(freq: number, rate: number, seconds: number, level = 0.14): Playing | null {
  const ctx = audioContext();
  if (!ctx) return null;
  const voice = new VaNode(
    ctx,
    { wave1: 'saw', cutoff: 2400, poles: 2, lfoRate: rate, lfoAmp: 1, amp: [0.01, 0.1, 1, 0.05], level, linearAttack: true },
    roomOutput(ctx),
  );
  voice.note(freq, ctx.currentTime + 0.01, seconds - 0.05);
  voice.release(seconds + 0.4);
  return {
    stop(): void {
      voice.end(0.4);
    },
  };
}

/** Démarre une note à enveloppe, ou null sans audio. */
export function startEnvelopedNote(env: Adsr, target: EnvelopeTarget, freq: number): EnvelopedNote | null {
  const ctx = audioContext();
  return ctx ? new EnvelopedNote(ctx, env, target, freq) : null;
}
