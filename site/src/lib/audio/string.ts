// Corde de basse calculée (repli quand l'échantillon manque) et sortie « ampli » commune de la basse.

import { type Link } from '../bass-samples';
import { type Playing } from './context';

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
export function prepareString(ctx: AudioContext, freq: number, sound: StringSound, fret?: number, ghost = false): void {
  for (let variant = 0; variant < VARIANTS.length; variant++) {
    stringBuffer(ctx, freq, sound.pluck ?? 0.14, sound.pickup ?? 0.17, fret ?? fretOf(freq), variant, ghost);
  }
}

let bassBus: { ctx: AudioContext; input: AudioNode } | null = null;

/**
 * Étage « ampli » commun à toutes les notes de basse : coupe du très grave inaudible, corps vers
 * 100 Hz, haut-parleur qui coupe l'extrême aigu, compression légère qui lisse les écarts de volume.
 */
export function bassOutput(ctx: AudioContext): AudioNode {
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
