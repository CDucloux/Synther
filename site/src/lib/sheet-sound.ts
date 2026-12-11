// Fiches son du dépôt (`sounds/<machine>/<id>.yaml`) jouées par le moteur du site : conversion des
// réglages de façade (positions d'horloge du Messenger, valeurs écran du minilogue XD) en réglages de
// la voix `VaNode`, et de la grille `sequence` en pas. Calcul pur, sans son : utilisé à la compilation.
// Les conversions sont des approximations (Moog et Korg ne publient pas la loi de leurs potards :
// voir knowledge/calibration/) : la carte le dit, et liste ce que le moteur ne joue pas.

import type { VaSettings } from './va';

export type Machine = 'messenger' | 'minilogue-xd';
/** Paramètres d'une fiche : section → réglage → valeur (tels que dans le YAML). */
export type Params = Record<string, Record<string, unknown>>;

export interface SheetFx {
  /** Chorus : profondeur 0 à 1 (0 = coupé). */
  chorus: number;
  /** Écho : temps en secondes, réinjection 0 à 1 (temps 0 = coupé). */
  delayTime: number;
  delayFeedback: number;
  /** Réverbération : part envoyée 0 à 1, durée d'extinction (60 dB) en secondes. */
  reverb: number;
  reverbTime?: number;
  /** Delay Doubling du XD : copie courte à gauche et à droite, sans réinjection ; part 0 à 1, retard en s. */
  doubling?: number;
  doublingTime?: number;
  /** Écho externe d'une fiche Messenger : son direct à gauche, écho seul à droite, même niveau. */
  split?: boolean;
  /** Flanger externe d'une fiche Messenger : durée d'un aller-retour gauche, droite, gauche, en secondes. */
  flanger?: number;
}

export interface SheetStep {
  /** Notes MIDI jouées (une pour le Messenger, jusqu'à quatre pour le XD), vide = silence. */
  notes: number[];
  /** Les mêmes notes écrites comme dans la fiche (« Bb4 »), pour l'affichage. */
  names: string[];
  /** Durée en pas (liaisons `_` comprises). */
  length: number;
  /** Note tenue depuis le pas précédent (`C5~`) : même voix, pas de nouvelle attaque. */
  held: boolean[];
}

/**
 * Geste à la main pendant la lecture (`sequence.ride` de la fiche) : un potard suit un trajet réparti
 * sur toute la grille, qui boucle. `frames` : réglages de la voix qui changent, un jeu par pas de la grille.
 */
export interface SheetRide {
  control: string;
  path: number[];
  frames: Partial<VaSettings>[];
}

/** Partie d'un morceau (intro, refrain…) : sa grille, jouée en boucle quand on la choisit. */
export interface SheetPart {
  title: string;
  steps: SheetStep[];
}

export interface SheetSound {
  machine: Machine;
  voice: Partial<VaSettings>;
  /** Décalage de hauteur de toute la voix (octave de l'oscillateur 1, accord fin), en demi-tons. */
  shift: number;
  fx: SheetFx;
  steps: SheetStep[];
  /** Parties de la grille (`sequence.title` et `sequence.parts`) ; vide s'il n'y en a qu'une. */
  parts: SheetPart[];
  /** Tempo de la fiche (noires par minute) et pas par noire (4 = doubles croches, 2 = croches). */
  tempo: number;
  stepsPerBeat: number;
  /** Durée d'un pas, en secondes, et part tenue (0 à 1). */
  stepSeconds: number;
  gate: number;
  /** Sans grille dans la fiche : son joué sur une note répétée, pas la ligne du morceau. */
  demo: boolean;
  /** Réglages de la fiche que le moteur ne joue pas. */
  missing: string[];
  /** Gestes à la main pendant la lecture (potards qui bougent). */
  rides: SheetRide[];
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
/** Position d'horloge (7 = MIN, 17 = MAX) → 0 à 1. */
const clock = (value: unknown, neutral = 7): number => (clamp(Number(value ?? neutral), 7, 17) - 7) / 10;
/** Position bipolaire (midi = 0) → -1 à 1. */
const bipolar = (value: unknown): number => clamp((Number(value ?? 12) - 12) / 5, -1, 1);
/** Durée d'une étape d'enveloppe pour une course de 0 à 1 (de 1 ms à 10 s environ). */
const time = (amount: number): number => 0.001 + 10 * amount ** 3;
/** Coupure : de 20 Hz à 20 kHz sur la course, une octave par heure environ. */
const cutoffHz = (amount: number): number => 20 * 1000 ** amount;
const feet = (value: unknown): number => 12 * Math.log2(8 / Number(value ?? 8));

/** Forme d'onde du Messenger (WAVESHAPE) : triangle à 11 h, scie à midi, carré vers 13 h 30, impulsion au-delà. */
function messengerWave(value: unknown): { wave: VaSettings['wave1']; width: number } {
  const position = Number(value ?? 12);
  if (position < 11.5) return { wave: 'triangle', width: 0.5 };
  if (position <= 12.5) return { wave: 'saw', width: 0.5 };
  return { wave: 'pulse', width: position <= 13.5 ? 0.5 : 0.5 - (0.48 * (position - 13.5)) / 3.5 };
}

function messenger(params: Params, missing: string[]): { voice: Partial<VaSettings>; shift: number; fx: SheetFx } {
  const { osc = {}, mixer = {}, filter = {}, fenv = {}, aenv = {}, lfo1 = {}, perf = {} } = params;
  const one = messengerWave(osc.wave1);
  const two = messengerWave(osc.wave2);
  const mode = String(filter.mode ?? 'lp4');
  const voice: Partial<VaSettings> = {
    wave1: one.wave,
    wave2: two.wave,
    width: one.wave === 'pulse' ? one.width : two.width,
    width2: two.width,
    osc1: clock(mixer.osc1, 17),
    osc2: clock(mixer.osc2),
    sub: clock(mixer.sub),
    subWave: Number(osc.sub_wave ?? 7) < 9 ? 'triangle' : 'pulse',
    noise: 0.5 * clock(mixer.noise),
    interval: 12 * Math.log2(Number(osc.oct1 ?? 8) / Number(osc.oct2 ?? 8)) + 7 * bipolar(osc.osc2_freq),
    sync: osc.sync === true,
    cutoff: cutoffHz(clock(filter.cutoff, 17)),
    resonance: clock(filter.resonance),
    poles: mode === 'lp2' ? 2 : 4,
    mode: mode === 'hp' ? 'highpass' : mode === 'bp' ? 'bandpass' : 'lowpass',
    keyTrack: filter.kb_tracking === true ? 1 : 0,
    envAmount: 8 * bipolar(filter.eg_amount),
    drive: 1 + 5 * clock(filter.fb_ext),
    filter: [time(clock(fenv.a)), time(clock(fenv.d, 12)), clock(fenv.s, 17), time(clock(fenv.r, 10))],
    amp: [time(clock(aenv.a)), time(clock(aenv.d, 12)), clock(aenv.s, 17), time(clock(aenv.r, 10))],
    glide: Number(perf.glide ?? 7) > 7 ? 0.002 + 2 * clock(perf.glide) ** 2 : 0,
    level: 0.32,
  };
  const amount = bipolar(osc.mod_amount);
  if (amount && osc.mod_dest === 'fenv_osc2_freq') voice.envPitch2 = 24 * amount;
  else if (amount && osc.mod_dest === 'fenv_osc2_wave' && two.wave === 'pulse') {
    // WAVESHAPE 2 déplacé par l'enveloppe (toute la course à fond, hypothèse) ; seule la zone des
    // impulsions est jouée : 0,48 de rapport cyclique pour 3 h 30 de course, borné au carré.
    voice.envWidth2 = clamp((-0.48 / 3.5) * 10 * amount, 0.02 - two.width, 0.5 - two.width);
  }
  else if (amount && (osc.mod_dest ?? 'fm') === 'fm') voice.fm = 2 * Math.abs(amount);
  else if (amount) missing.push(`MOD ${({ fenv_osc2_wave: 'F ENV→OSC 2 WAVE', fenv_sub_wave: 'F ENV→SUB WAVE' } as Record<string, string>)[String(osc.mod_dest)] ?? String(osc.mod_dest)}`);
  // Un seul LFO dans le moteur : le LFO 1 vers la coupure d'abord, sinon le LFO 2 de la molette vers la hauteur.
  const depth = bipolar(lfo1.depth);
  const wheel = Number(perf.mod_wheel ?? 0) / 100;
  if (depth && (lfo1.dest ?? 'cutoff') === 'cutoff') {
    voice.lfoRate = 0.05 * 240 ** clock(lfo1.rate, 12);
    voice.lfoCutoff = 3 * Math.abs(depth);
  } else if (depth) missing.push(`LFO 1 → ${String(lfo1.dest)}`);
  const lfo2 = (perf.lfo2_dest as string[] | undefined) ?? [];
  if (wheel && lfo2.includes('pitch') && !voice.lfoCutoff) {
    voice.lfoRate = 0.05 * 240 ** clock(perf.lfo2_rate, 12);
    voice.lfoPitch = wheel;
  } else if (wheel && lfo2.length) missing.push('LFO 2 (molette)');
  const shift = feet(osc.oct1) + 7 * bipolar(osc.tune) + 12 * Number(perf.kb_octave ?? 0);
  return { voice, shift, fx: { chorus: 0, delayTime: 0, delayFeedback: 0, reverb: 0 } };
}

/** Valeur écran du minilogue XD (0 à 1023) → 0 à 1. */
const screen = (value: unknown, neutral = 0): number => clamp(Number(value ?? neutral), 0, 1023) / 1023;

function xdWave(wave: unknown, shape: unknown): { wave: VaSettings['wave1']; width: number } {
  if (wave === 'tri') return { wave: 'triangle', width: 0.5 };
  if (wave === 'sqr') return { wave: 'pulse', width: 0.5 - 0.45 * screen(shape) };
  return { wave: 'saw', width: 0.5 };
}

function minilogue(params: Params, missing: string[]): { voice: Partial<VaSettings>; shift: number; fx: SheetFx } {
  const { voice: mode = {}, vco1 = {}, vco2 = {}, multi = {}, mixer = {}, filter = {}, amp_eg = {}, eg = {}, lfo = {} } = params;
  const one = xdWave(vco1.wave ?? 'saw', vco1.shape);
  const two = xdWave(vco2.wave ?? 'saw', vco2.shape);
  const pitch1 = Number(vco1.pitch ?? 0) / 100;
  const multiLevel = screen(mixer.multi);
  const voice: Partial<VaSettings> = {
    wave1: one.wave,
    wave2: two.wave,
    width: one.wave === 'pulse' ? one.width : two.width,
    osc1: screen(mixer.vco1, 1023),
    osc2: screen(mixer.vco2),
    noise: multi.engine === 'noise' || multi.engine === undefined ? 0.5 * multiLevel : 0,
    interval: 12 * Math.log2(Number(vco1.octave ?? 8) / Number(vco2.octave ?? 8)) + Number(vco2.pitch ?? 0) / 100 - pitch1,
    sync: vco2.sync === true,
    cutoff: cutoffHz(screen(filter.cutoff, 1023)),
    resonance: 0.95 * screen(filter.resonance),
    keyTrack: Number(filter.keytrack ?? 0) / 100,
    drive: 1 + 0.05 * Number(filter.drive ?? 0),
    amp: [time(screen(amp_eg.a)), time(screen(amp_eg.d, 512)), screen(amp_eg.s, 1023), time(screen(amp_eg.r))],
    filter: [time(screen(eg.a)), time(screen(eg.d, 512)), 0, time(screen(eg.d, 512))],
    glide: Number(mode.portamento ?? 0) > 0 ? (Number(mode.portamento) / 127) ** 2 : 0,
    detuneHz: mode.mode === 'unison' ? 0.4 + 2 * screen(mode.depth) : 0,
    level: 0.22,
  };
  const amount = Number(eg.int ?? 0) / 100;
  const target = eg.target ?? 'cutoff';
  if (target === 'cutoff') voice.envAmount = 8 * amount;
  else if (target === 'pitch') voice.envPitch = 24 * amount;
  else voice.envPitch2 = 24 * amount;
  if (multiLevel > 0 && multi.engine && multi.engine !== 'noise') missing.push(`MULTI ENGINE ${String(multi.engine).toUpperCase()} ${String(multi.type ?? '')}`.trim());
  if (vco2.ring === true) missing.push('RING');
  if (Number(vco2.cross_mod ?? 0) > 0) missing.push('CROSS MOD');
  const depth = Number(lfo.int ?? 0) / 511;
  const lfoTarget = lfo.target ?? 'pitch';
  if (depth && lfoTarget !== 'shape') {
    voice.lfoRate = 0.05 * 560 ** screen(lfo.rate, 512);
    if (lfoTarget === 'cutoff') voice.lfoCutoff = 4 * Math.abs(depth);
    else voice.lfoPitch = 4 * Math.abs(depth);
  } else if (depth) missing.push('LFO → SHAPE');
  const fx: SheetFx = { chorus: 0, delayTime: 0, delayFeedback: 0, reverb: 0 };
  const { mod_fx: mod = {}, delay = {}, reverb = {} } = params;
  if (mod.on === true) fx.chorus = Number(mod.depth ?? 50) / 100;
  if (delay.on === true && delay.type === 'Doubling') {
    fx.doubling = Number(delay.depth ?? 50) / 100;
    fx.doublingTime = 0.008 + 0.03 * screen(delay.time, 512);
  } else if (delay.on === true) {
    fx.delayTime = 0.02 + 0.98 * screen(delay.time, 512);
    fx.delayFeedback = 0.6 * (Number(delay.depth ?? 50) / 100);
  }
  if (reverb.on === true) {
    fx.reverb = Number(reverb.depth ?? 50) / 100;
    fx.reverbTime = 0.4 + 3 * screen(reverb.time, 512);
  }
  const shift = feet(vco1.octave) + pitch1 + 12 * Number(mode.octave ?? 0);
  return { voice, shift, fx };
}

type Convert = (params: Params, missing: string[]) => { voice: Partial<VaSettings> };

/**
 * Trajet d'un potard (`control` = « section.réglage », `path` = positions) → réglages de la voix à
 * chaque pas : la position est interpolée sur la façade, puis convertie comme le reste de la fiche.
 * Seuls les réglages de la voix que le geste fait bouger sont gardés.
 */
function rideFrames(convert: Convert, params: Params, ride: { control: string; path: string }, length: number): SheetRide {
  const [section, key] = ride.control.split('.');
  const path = ride.path.split(/\s+/).filter(Boolean).map(Number);
  const voices = Array.from({ length }, (_, index) => {
    const along = (index / length) * (path.length - 1);
    const low = Math.floor(along);
    const value = path[low] + (path[Math.min(low + 1, path.length - 1)] - path[low]) * (along - low);
    return convert({ ...params, [section]: { ...params[section], [key]: value } }, []).voice;
  });
  const moving = Object.keys(voices[0]).filter((name) =>
    voices.some((voice) => JSON.stringify(voice[name as keyof VaSettings]) !== JSON.stringify(voices[0][name as keyof VaSettings])),
  ) as (keyof VaSettings)[];
  const frames = voices.map((voice) => Object.fromEntries(moving.map((name) => [name, voice[name]])) as Partial<VaSettings>);
  return { control: ride.control, path, frames };
}

const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const STEPS = [0, 2, 4, 5, 7, 9, 11];

/** « Bb4 », « F#3 », « C5 » → MIDI (C4 = 60, comme le manuel du Messenger : C5 = note 72). */
export function noteMidi(name: string): number {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!match) throw new Error(`Note illisible dans la grille : ${name}`);
  const [, letter, accidental, octave] = match;
  return 12 * (Number(octave) + 1) + STEPS[NAMES.indexOf(letter)] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
}

/** Jetons de la grille : note ou accord (« G3+Bb3 »), « . » silence, « _ » liaison, « | » ignoré ;
 *  dans un accord, « C5~ » = note tenue depuis l'accord précédent (même place dans l'accord). */
export function parseSteps(text: string): SheetStep[] {
  const steps: SheetStep[] = [];
  for (const token of text.split(/\s+/).filter((item) => item && item !== '|')) {
    if (token === '_' && steps.length) steps[steps.length - 1].length += 1;
    else if (token === '.' || token === '_') steps.push({ notes: [], names: [], length: 1, held: [] });
    else {
      const parts = token.split('+');
      const names = parts.map((part) => part.replace(/~$/, ''));
      steps.push({ notes: names.map(noteMidi), names, length: 1, held: parts.map((part) => part.endsWith('~')) });
    }
  }
  return steps;
}

/** Pas par noire d'après une division « 1/8 » (2 pas par noire) ; doubles croches par défaut. */
const perBeat = (division: unknown): number => {
  const match = /1\/(\d+)/.exec(String(division ?? '1/16'));
  return match ? Number(match[1]) / 4 : 4;
};

/** Réglage annexe d'une fiche (bloc `settings` : « Clock Div (SETTINGS 9) », « PGM 7 *1/8* »). */
export interface SheetSetting {
  name: string;
  value: string;
}

/** Division d'horloge du séquenceur : `resolution` sur le XD, réglage CLOCK DIV sur le Messenger. */
function division(machine: Machine, sequence?: Record<string, unknown>, settings: SheetSetting[] = []): number {
  if (machine === 'minilogue-xd') return perBeat(sequence?.resolution);
  const clock = settings.find((setting) => /clock div/i.test(setting.name));
  return perBeat(clock?.value);
}

/** Une fiche entière → ce que joue la carte. */
export function sheetSound(
  machine: Machine,
  params: Params,
  sequence?: Record<string, unknown>,
  settings?: SheetSetting[],
): SheetSound {
  const missing: string[] = [];
  const { voice, shift, fx } = machine === 'messenger' ? messenger(params, missing) : minilogue(params, missing);
  const tempo = Number(sequence?.tempo ?? params.voice?.tempo ?? 120);
  const steps = sequence?.steps ? parseSteps(String(sequence.steps)) : [];
  const extra = Array.isArray(sequence?.parts) ? (sequence.parts as { title: string; steps: string }[]) : [];
  const parts: SheetPart[] = extra.length
    ? [
        { title: String(sequence?.title ?? 'Intro'), steps },
        ...extra.map((part) => ({ title: String(part.title), steps: parseSteps(String(part.steps)) })),
      ]
    : [];
  // Sans grille : une note répétée (Do), juste pour entendre le son de la fiche.
  const demo = steps.length === 0;
  const demoSteps: SheetStep[] = [0, 1, 2, 3].map(() => ({ notes: [48], names: ['C3'], length: 2, held: [false] }));
  const stepsPerBeat = demo ? 4 : division(machine, sequence, settings);
  const stepSeconds = 60 / tempo / stepsPerBeat;
  // Écho externe écrit dans la grille (`sequence.echo`, en pas) : une seule répétition, à droite.
  const echo = Number(sequence?.echo ?? 0);
  if (echo > 0) Object.assign(fx, { delayTime: echo * stepSeconds, delayFeedback: 0, split: true });
  // Flanger externe (`sequence.flanger`, en pas) : le son flangé balaie de gauche à droite, puis revient.
  const flanger = Number(sequence?.flanger ?? 0);
  if (flanger > 0) fx.flanger = flanger * stepSeconds;
  // Reverb externe (`sequence.reverb`, part envoyée en %) : la ligne ressort du mix.
  const room = Number(sequence?.reverb ?? 0);
  if (machine === 'messenger' && room > 0) Object.assign(fx, { reverb: room / 100, reverbTime: 1.6 });
  const convert: Convert = machine === 'messenger' ? messenger : minilogue;
  const loop = steps.reduce((sum, step) => sum + step.length, 0);
  const rides = Array.isArray(sequence?.ride) && loop
    ? (sequence.ride as { control: string; path: string }[]).map((ride) => rideFrames(convert, params, ride, loop))
    : [];
  return {
    machine,
    voice,
    shift,
    fx,
    steps: demo ? demoSteps : steps,
    parts,
    tempo,
    stepsPerBeat,
    stepSeconds,
    gate: clamp(Number(sequence?.gate ?? 50) / 100, 0.05, 1),
    demo,
    missing,
    rides,
  };
}

const SOLFEGE: Record<string, string> = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

/** Note de la grille telle qu'à afficher : « Bb4 » → « Si♭4 » (fr) ou « B♭4 » (en), octave de la fiche. */
export function sheetNoteName(token: string, lang: 'fr' | 'en'): string {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(token);
  if (!match) return token;
  const [, letter, accidental, octave] = match;
  const sign = accidental === '#' ? '♯' : accidental === 'b' ? '♭' : '';
  return `${lang === 'fr' ? SOLFEGE[letter] : letter}${sign}${octave}`;
}
