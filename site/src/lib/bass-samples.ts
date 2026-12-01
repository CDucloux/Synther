// Basse échantillonnée, jouée aux doigts : « Black And Blue Basses » de Karoryfer Samples (basse
// « darkblack », Washburn AB-95 à caisse creuse, pincée aux doigts, micro manche), licence CC0.
// Fichiers dans public/audio/bass/, produits par tools/convert_bass.py : « <midi><couche><prise>.mp3 »,
// MIDI 28 (Mi1) à 62 (Ré4), deux prises par couche :
//   a, b, c, d = pincé p, mp, mf, f · y, x = étouffé p, f · r = bruit de relâcher (la main étouffe).
// Chaque note pincée commence par 20 ms de bruit du doigt qui se pose : on la lance 20 ms plus tôt.
//
// Ce que la banque n'a pas enregistré (hammer-on, pull-off, glissé) est construit à partir des vraies
// notes. Hammer-on et pull-off : la note d'arrivée démarre après son attaque (pas de nouveau pincement),
// en fondu enchaîné avec la note de départ ; le hammer-on ajoute le petit choc du doigt sur la touche
// (note étouffée douce). Glissé : c'est la même corde qui continue de vibrer, seule sa longueur change ;
// on garde donc l'enregistrement de la note de départ et sa hauteur avance par paliers d'une case (les
// frettes découpent le glissé), avec une légère perte de volume et, sur un long glissé, un frottement
// discret du doigt sur le filet.
import { asset } from './paths';

export const BASS_FIRST = 28;
export const BASS_LAST = 62;

/** Bruit du doigt avant l'attaque, gardé dans chaque note pincée (s). */
const PREROLL = 0.02;
/** Note de départ et d'arrivée se croisent sur ce temps (s). */
const CROSSFADE = 0.008;
/** Durée de la petite note d'ornement (s). */
const GRACE = 0.07;
/** Durée d'un glissé : temps de départ, puis temps par case franchie (s). */
const SLIDE_BASE = 0.03;
const SLIDE_PER_FRET = 0.022;
/** Arrondi de chaque palier de hauteur quand le doigt passe une frette (constante de temps, s). */
const FRET_STEP = 0.004;
/** Constante de temps de l'étouffement par la main (s). */
const MUTE = 0.022;

export type Link = 'hammer' | 'pull' | 'slide';

type Layer = 'a' | 'b' | 'c' | 'd' | 'x' | 'y' | 'r';
const PLUCK_LAYERS: Layer[] = ['a', 'b', 'c', 'd'];

const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer | null>>();
const nextTake = new Map<string, number>();

function fileKey(midi: number, layer: Layer, take: number): string {
  return `${midi}${layer}${take}`;
}

/**
 * File d'attente des téléchargements : quatre à la fois au plus (un téléphone en 4G sature vite),
 * les fichiers attendus pour jouer tout de suite passent devant ceux qu'on prépare d'avance.
 */
const waiting: (() => void)[] = [];
let active = 0;
const PARALLEL = 4;

function nextDownload(): void {
  while (active < PARALLEL && waiting.length) {
    active += 1;
    waiting.shift()?.();
  }
}

function load(ctx: AudioContext, name: string, urgent = false): Promise<AudioBuffer | null> {
  const known = loading.get(name);
  if (known) {
    // Déjà en file : on le fait passer devant si on en a besoin tout de suite.
    if (urgent) promote.get(name)?.();
    return known;
  }
  let launch: () => void = () => undefined;
  const promise = new Promise<AudioBuffer | null>((resolve) => {
    launch = () => {
      promote.delete(name);
      fetch(asset(`audio/bass/${name}.mp3`))
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(name))))
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          buffers.set(name, buffer);
          resolve(buffer);
        })
        .catch(() => {
          loading.delete(name);
          resolve(null);
        })
        .finally(() => {
          active -= 1;
          nextDownload();
        });
    };
  });
  const run = () => launch();
  promote.set(name, () => {
    const index = waiting.indexOf(run);
    if (index > 0) {
      waiting.splice(index, 1);
      waiting.unshift(run);
    }
  });
  if (urgent) waiting.unshift(run);
  else waiting.push(run);
  loading.set(name, promise);
  nextDownload();
  return promise;
}

const promote = new Map<string, () => void>();

/** Enregistrement principal d'une note : nuance mp (jeu courant), ou note étouffée. */
function mainFile(midi: number, ghost?: boolean): string {
  return fileKey(midi, ghost ? 'x' : 'b', 1);
}

/**
 * Charge l'enregistrement principal de ces notes (un fichier par note) : de quoi jouer tout de suite.
 * `urgent` : on va jouer maintenant, ces fichiers passent en tête de file.
 */
export function loadBassMain(ctx: AudioContext, notes: { midi: number; ghost?: boolean }[], urgent = false): Promise<unknown> {
  const names = new Set(notes.filter((note) => note.midi >= BASS_FIRST && note.midi <= BASS_LAST).map((note) => mainFile(note.midi, note.ghost)));
  return Promise.all([...names].map((name) => load(ctx, name, urgent)));
}

/** Note MIDI jouable par les échantillons, ou null hors de l'étendue enregistrée. */
export function bassMidi(freq: number): number | null {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  return midi >= BASS_FIRST && midi <= BASS_LAST ? midi : null;
}

/** Précharge tout ce qu'il faut pour jouer ces notes (nuances, prises, étouffées, relâchers). */
export function loadBass(ctx: AudioContext, notes: { midi: number; ghost?: boolean }[]): Promise<unknown> {
  const names = new Set<string>();
  for (const note of notes) {
    if (note.midi < BASS_FIRST || note.midi > BASS_LAST) continue;
    const layers: Layer[] = note.ghost ? ['x', 'y'] : [...PLUCK_LAYERS, 'y', 'r'];
    for (const layer of layers) for (const take of [1, 2]) names.add(fileKey(note.midi, layer, take));
  }
  return Promise.all([...names].map((name) => load(ctx, name)));
}

/** Vrai si cette note a de quoi jouer (une nuance au moins ; les autres se remplacent entre voisines). */
export function bassLoaded(midi: number, ghost = false): boolean {
  return ghost ? buffers.has(fileKey(midi, 'x', 1)) : PLUCK_LAYERS.some((layer) => buffers.has(fileKey(midi, layer, 1)));
}

/** Une prise de la couche voulue (en alternant), ou d'une couche voisine si elle manque. */
function take(midi: number, layers: Layer[]): AudioBuffer | null {
  for (const layer of layers) {
    const turn = `${midi}${layer}`;
    const next = nextTake.get(turn) ?? 1;
    const buffer = buffers.get(fileKey(midi, layer, next)) ?? buffers.get(fileKey(midi, layer, next === 1 ? 2 : 1));
    if (buffer) {
      nextTake.set(turn, next === 1 ? 2 : 1);
      return buffer;
    }
  }
  return null;
}

/**
 * Couches pincées de la plus proche à la plus lointaine pour une force d'attaque (0 à 1).
 * Au doigt, on joue rarement à fond : le jeu courant tombe dans la couche « b » (mezzo), les appuis
 * dans « c », et la couche la plus forte « d » est réservée aux attaques franches (0,9 et plus).
 */
function pluckOrder(velocity: number): Layer[] {
  const index = velocity < 0.42 ? 0 : velocity < 0.7 ? 1 : velocity < 0.9 ? 2 : 3;
  return [...PLUCK_LAYERS].sort((left, right) => Math.abs(PLUCK_LAYERS.indexOf(left) - index) - Math.abs(PLUCK_LAYERS.indexOf(right) - index));
}

let noiseBuffer: AudioBuffer | null = null;

function whiteNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

/**
 * Frottement discret du doigt qui glisse sur une corde filée (seulement pour un glissé de plusieurs
 * cases) : un souffle sourd, sans hachage, qui naît et meurt avec le geste.
 */
function slideNoise(ctx: AudioContext, output: AudioNode, start: number, end: number, frets: number, level: number): void {
  if (Math.abs(frets) < 3) return;
  const duration = Math.max(0.03, end - start);
  const noise = ctx.createBufferSource();
  noise.buffer = whiteNoise(ctx);
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1400;
  band.Q.value = 0.6;
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(level, start + duration * 0.4);
  envelope.gain.linearRampToValueAtTime(0, end);
  noise.connect(band).connect(envelope).connect(output);
  noise.start(start);
  noise.stop(end + 0.02);
  noise.onended = () => envelope.disconnect();
}

/** Durée d'un glissé sur `frets` cases (s). */
function slideTime(frets: number): number {
  return Math.min(0.22, SLIDE_BASE + SLIDE_PER_FRET * Math.abs(frets));
}

/** Réglages d'une note échantillonnée. */
export interface SampledBassOptions {
  level: number;
  velocity: number;
  ghost: boolean;
  /** Ornement : petite note juste avant, liée à celle-ci. */
  grace?: { semitones: number; kind: Link };
  /** Note liée à la précédente (`from`) au lieu d'être pincée. */
  link?: Link;
  from?: SampledVoice;
  /** Glissé vers le grave en relâchant. */
  slideOut?: boolean;
  /** Silence après la note : la main l'étouffe (bruit de relâcher). Sinon la note suivante la coupe. */
  damped?: boolean;
  at?: number;
  length?: number;
}

/** Une note qui sonne : on peut la couper, la faire glisser, l'arrêter. */
export class SampledVoice {
  /** Note jouée en ce moment (change après un glissé). */
  midi: number;
  /** Décalage de hauteur courant de l'enregistrement, en cents. */
  private cents = 0;
  private readonly ctx: AudioContext;
  private readonly source: AudioBufferSourceNode;
  private readonly amp: GainNode;
  private readonly output: AudioNode;
  private readonly level: number;
  private end: number;
  private stopped = false;

  constructor(ctx: AudioContext, midi: number, buffer: AudioBuffer, level: number, start: number, offset: number, output: AudioNode, fadeIn = 0) {
    this.ctx = ctx;
    this.midi = midi;
    this.output = output;
    this.level = level;
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.amp = ctx.createGain();
    if (fadeIn > 0) {
      this.amp.gain.setValueAtTime(0, start);
      this.amp.gain.linearRampToValueAtTime(level, start + fadeIn);
    } else {
      this.amp.gain.setValueAtTime(level, start);
    }
    this.source.connect(this.amp).connect(output);
    this.source.start(start, Math.min(offset, buffer.duration - 0.05));
    this.end = start + buffer.duration - offset;
    this.source.stop(this.end);
    this.source.onended = () => {
      this.source.disconnect();
      this.amp.disconnect();
    };
  }

  /**
   * Glissé de `frets` cases (vers l'aigu si positif) entre `fromTime` et `until` : la hauteur avance
   * par paliers d'un demi-ton, un à chaque frette franchie, légèrement arrondis. La corde perd un peu
   * d'énergie en frottant.
   */
  slide(fromTime: number, until: number, frets: number, keepLevel = false): void {
    const count = Math.abs(Math.round(frets));
    if (count === 0) return;
    const direction = Math.sign(frets);
    const span = Math.max(0, until - fromTime);
    for (let step = 1; step <= count; step++) {
      const time = count === 1 ? until - FRET_STEP * 2 : fromTime + (span * (step - 1)) / (count - 1);
      this.source.detune.setTargetAtTime(this.cents + direction * 100 * step, time, FRET_STEP);
    }
    this.cents += direction * 100 * count;
    this.midi += direction * count;
    if (keepLevel) return;
    this.amp.gain.setValueAtTime(this.level, fromTime);
    this.amp.gain.linearRampToValueAtTime(this.level * Math.pow(0.93, Math.min(count, 6)), until);
  }

  /** Saut de hauteur instantané (le doigt frappe ou quitte une case). */
  jump(time: number, cents: number): void {
    this.source.detune.setValueAtTime(this.cents + cents, time);
  }

  /** Fondu de sortie court : une autre note prend le relais (note liée). */
  handOver(time: number): void {
    this.amp.gain.setValueAtTime(this.level, Math.max(this.ctx.currentTime, time - 0.001));
    this.amp.gain.linearRampToValueAtTime(0, time + CROSSFADE);
    this.finish(time + CROSSFADE + 0.01);
  }

  /** La main étouffe la corde à `time`. */
  mute(time: number, constant = MUTE): void {
    this.amp.gain.setTargetAtTime(0, time, constant);
    this.finish(time + constant * 8);
  }

  /** Baisse de volume linéaire (glissé de fin). */
  fade(fromTime: number, until: number, ratio: number): void {
    this.amp.gain.setValueAtTime(this.level, fromTime);
    this.amp.gain.linearRampToValueAtTime(this.level * ratio, until);
  }

  private finish(time: number): void {
    if (time >= this.end) return;
    this.end = time;
    try {
      this.source.stop(time);
    } catch {
      // Déjà arrêtée.
    }
  }

  /** Arrêt immédiat (lecture interrompue), sans bruit de relâcher. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.amp.gain.cancelScheduledValues(now);
    this.amp.gain.setValueAtTime(this.amp.gain.value, now);
    this.amp.gain.setTargetAtTime(0, now, MUTE);
    this.finish(now + MUTE * 8);
  }

  get destination(): AudioNode {
    return this.output;
  }
}

/** Joue un échantillon court (choc, relâcher), sans suivi. */
function oneShot(ctx: AudioContext, buffer: AudioBuffer, level: number, start: number, output: AudioNode, offset = 0): void {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.value = level;
  source.connect(amp).connect(output);
  const when = Math.max(ctx.currentTime, start);
  source.start(when, Math.min(buffer.duration - 0.01, offset + (when - start)));
  source.onended = () => amp.disconnect();
}

/** Note d'arrivée d'une liaison : démarre après l'attaque, sans nouveau pincement. */
const LEGATO = {
  hammer: { skip: 0.035, level: 0.74, tap: 0.32 },
  pull: { skip: 0.012, level: 0.82, tap: 0.14 },
};

/**
 * Note d'arrivée liée à `from` (déjà en train de sonner) à l'instant `at` : glissé de hauteur pour un
 * glissé, puis fondu enchaîné vers l'enregistrement de la note d'arrivée pris après son attaque.
 */
function arrive(ctx: AudioContext, midi: number, kind: Link, from: SampledVoice, at: number, level: number, velocity: number): SampledVoice | null {
  const output = from.destination;
  if (kind === 'slide') {
    // Même corde : l'enregistrement de départ continue, sa hauteur avance case par case.
    const frets = midi - from.midi;
    const begin = Math.max(ctx.currentTime, at - slideTime(frets));
    slideNoise(ctx, output, begin, at, frets, level * 0.012);
    from.slide(begin, at, frets);
    return from;
  }
  const buffer = take(midi, pluckOrder(velocity));
  if (!buffer) return null;
  const shape = LEGATO[kind];
  from.jump(at, (midi - from.midi) * 100);
  const tap = take(midi, ['y', 'x']);
  if (tap && shape.tap > 0) oneShot(ctx, tap, level * shape.tap, at - PREROLL, output);
  from.handOver(at);
  return new SampledVoice(ctx, midi, buffer, level * shape.level, at, PREROLL + shape.skip, output, CROSSFADE);
}

/** Une note pincée : le bruit du doigt qui se pose arrive juste avant `at`. */
function pluck(ctx: AudioContext, midi: number, layers: Layer[], level: number, at: number, output: AudioNode): SampledVoice | null {
  const buffer = take(midi, layers);
  if (!buffer) return null;
  const start = at - PREROLL;
  const now = ctx.currentTime;
  return start >= now
    ? new SampledVoice(ctx, midi, buffer, level, start, 0, output)
    : new SampledVoice(ctx, midi, buffer, level, now, now - start, output);
}

/**
 * Une note de basse échantillonnée. Renvoie null si l'échantillon manque (l'appelant joue alors la
 * corde calculée, pour rester à l'heure).
 */
export function sampledBass(ctx: AudioContext, freq: number, options: SampledBassOptions, output: AudioNode): SampledVoice | null {
  const midi = bassMidi(freq);
  if (midi === null) return null;
  const at = Math.max(ctx.currentTime, options.at ?? ctx.currentTime);
  const velocity = Math.min(1, Math.max(0, options.velocity));
  // Dans une même nuance, la force restante module encore un peu le volume ; jamais deux fois pareil.
  const level = options.level * (0.86 + 0.14 * velocity) * (0.95 + Math.random() * 0.08);

  if (options.ghost) return pluck(ctx, midi, velocity >= 0.7 ? ['x', 'y'] : ['y', 'x'], level, at, output);

  let voice: SampledVoice | null = null;
  if (options.link && options.from) {
    voice = arrive(ctx, midi, options.link, options.from, at, level, velocity);
  } else if (options.grace) {
    // Petite note pincée, puis liaison vers la note écrite.
    const graceMidi = midi + options.grace.semitones;
    const first = graceMidi >= BASS_FIRST && graceMidi <= BASS_LAST ? pluck(ctx, graceMidi, pluckOrder(velocity), level, at, output) : null;
    voice = first ? arrive(ctx, midi, options.grace.kind, first, at + GRACE, level, velocity) : null;
  }
  voice ??= pluck(ctx, midi, pluckOrder(velocity), level, at, output);
  if (!voice) return null;

  if (options.length !== undefined) {
    const lift = at + Math.max(0.03, options.length);
    if (options.slideOut) {
      const from = Math.max(at + 0.05, lift - 0.18);
      voice.fade(from, lift, 0.3);
      voice.slide(from, lift + 0.04, -7, true);
      slideNoise(ctx, output, from, lift, -7, level * 0.01);
      voice.mute(lift, 0.035);
    } else if (options.damped) {
      // La main étouffe la corde : l'enregistrement du relâcher (fin de vibration et bruit de doigt)
      // prend le relais, d'autant plus doux que la note a été tenue longtemps (4 dB par seconde).
      const release = take(midi, ['r']);
      if (release) oneShot(ctx, release, level * 0.55 * Math.pow(10, (-4 * (lift - at)) / 20), lift, output);
      voice.mute(lift, release ? 0.012 : MUTE);
    } else {
      voice.mute(lift);
    }
  }
  return voice;
}
