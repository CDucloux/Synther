// Penser un patch (Reid, Synth Secrets 63) : choisir une source, un modificateur et un contrôleur, et
// entendre ce que donne l'assemblage. Le même module change de rôle selon sa place : le filtre poussé
// jusqu'à l'auto-oscillation devient une source (keytrack complet : il joue la note) ; l'enveloppe de
// filtre, sur lui, fait alors tomber sa hauteur (le « zap » du laser).
// Une phrase de quatre notes en boucle (carte) ou deux passages (test) ; un changement vaut à la note suivante.

import { audioContext, VaNode } from './audio';
import type { VaSettings } from './va';
import { roomOutput } from './room';

export type PatchSource = 'saw' | 'pulse' | 'noise' | 'filter';
export type PatchModifier = 'lowpass' | 'bandpass' | 'open';
export type PatchController = 'pluck' | 'swell' | 'lfo';
export const PATCH_SOURCES: PatchSource[] = ['saw', 'pulse', 'noise', 'filter'];
export const PATCH_MODIFIERS: PatchModifier[] = ['lowpass', 'bandpass', 'open'];
export const PATCH_CONTROLLERS: PatchController[] = ['pluck', 'swell', 'lfo'];

export interface PatchSettings {
  source: PatchSource;
  modifier: PatchModifier;
  controller: PatchController;
}

/** La phrase : la1, mi2, la2, sol2 ; une note par temps à 80 BPM. */
const LINE = [45, 52, 57, 55];
export const NOTE_LENGTH = 0.75;
const HOLD = 0.6;
const C4 = 261.63;

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Le filtre ne peut pas être à la fois source et absent : source « filtre » = passe-bas résonant. */
export const effectiveModifier = (settings: PatchSettings): PatchModifier => (settings.source === 'filter' ? 'lowpass' : settings.modifier);

/** Réglages du moteur pour l'assemblage choisi. */
export function patchVoice(settings: PatchSettings): Partial<VaSettings> {
  const modifier = effectiveModifier(settings);
  const filtered = modifier !== 'open';
  const voice: Partial<VaSettings> = {
    wave1: settings.source === 'pulse' ? 'pulse' : 'saw',
    width: 0.5,
    osc1: settings.source === 'saw' || settings.source === 'pulse' ? 1 : 0,
    osc2: 0,
    noise: settings.source === 'noise' ? 0.8 : settings.source === 'filter' ? 0.002 : 0,
    mode: modifier === 'bandpass' ? 'bandpass' : 'lowpass',
    cutoff: !filtered ? 16000 : settings.source === 'filter' ? C4 : modifier === 'bandpass' ? 700 : 350,
    resonance: settings.source === 'filter' ? 1.05 : modifier === 'bandpass' ? 0.5 : 0.3,
    poles: 4,
    keyTrack: settings.source === 'filter' ? 1 : 0.5,
    envAmount: 0,
    lfoRate: 0,
    lfoAmp: 0,
    lfoCutoff: 0,
    level: settings.source === 'noise' ? 0.16 : settings.source === 'filter' ? 0.12 : 0.2,
  };
  if (settings.controller === 'pluck') {
    voice.amp = [0.002, 0.45, 0, 0.15];
    voice.filter = [0.002, settings.source === 'filter' ? 0.12 : 0.25, 0, 0.15];
    voice.envAmount = filtered ? (settings.source === 'filter' ? 2.5 : 4) : 0;
  } else if (settings.controller === 'swell') {
    voice.amp = [0.45, 0.5, 0.9, 0.5];
    voice.filter = [0.55, 0.8, 0.6, 0.5];
    voice.envAmount = filtered ? (settings.source === 'filter' ? 0.5 : 2.5) : 0;
  } else {
    voice.amp = [0.01, 0.2, 1, 0.15];
    voice.lfoRate = 4;
    // Sur un filtre, le LFO fait parler le timbre (ou la hauteur du filtre-source) ; sans filtre, le volume.
    if (filtered) voice.lfoCutoff = settings.source === 'filter' ? 0.4 : 1.6;
    else voice.lfoAmp = 0.7;
  }
  return voice;
}

/** La phrase en boucle (carte) ou `rounds` passages (test). */
export class PatchPlayer {
  private readonly ctx: AudioContext;
  private readonly va: VaNode;
  private readonly start: number;
  private readonly rounds: number;
  private settings: PatchSettings;
  private index = 0;
  private timer = 0;
  private done = false;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: PatchSettings, rounds = 0) {
    this.ctx = ctx;
    this.settings = settings;
    this.rounds = rounds;
    this.va = new VaNode(ctx, patchVoice(settings), roomOutput(ctx));
    this.start = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  /** Secondes écoulées depuis le départ. */
  get elapsed(): number {
    return Math.max(0, this.ctx.currentTime - this.start);
  }

  /** Indice de la note qui joue (ou -1). */
  get step(): number {
    return Math.floor(this.elapsed / NOTE_LENGTH) % LINE.length;
  }

  set(settings: PatchSettings): void {
    this.settings = settings;
    this.va.set(patchVoice(settings));
  }

  private schedule(): void {
    while (!this.done && this.start + this.index * NOTE_LENGTH < this.ctx.currentTime + 0.3) {
      if (this.rounds && this.index >= this.rounds * LINE.length) {
        window.clearInterval(this.timer);
        window.setTimeout(() => this.finish(), (this.start + this.index * NOTE_LENGTH - this.ctx.currentTime + 0.3) * 1000);
        return;
      }
      const hold = this.settings.controller === 'swell' ? NOTE_LENGTH - 0.02 : HOLD;
      this.va.note(hz(LINE[this.index % LINE.length]), this.start + this.index * NOTE_LENGTH, hold);
      this.index += 1;
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    window.clearInterval(this.timer);
    this.va.release(0.6);
    this.onEnd?.();
  }

  stop(): void {
    if (this.done) return;
    window.clearInterval(this.timer);
    this.done = true;
    this.va.end(0.1);
    this.onEnd = null;
  }
}

export function playPatch(settings: PatchSettings): PatchPlayer | null {
  const ctx = audioContext();
  return ctx ? new PatchPlayer(ctx, settings) : null;
}

/** Test d'oreille : la phrase deux fois avec chaque assemblage, l'un après l'autre. */
export function playPatches(list: PatchSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: PatchPlayer | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new PatchPlayer(ctx, settings, 2);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}

type Text = { fr: string; en: string };

/** Ce que donne l'assemblage, en une phrase : la famille de sons la plus proche, ou un simple point de départ. */
export function patchFamily(settings: PatchSettings): Text {
  const { source, controller } = settings;
  const modifier = effectiveModifier(settings);
  if (source === 'filter') {
    if (controller === 'pluck') return { fr: 'Un laser : le filtre auto-oscillant devient la source, et l’enveloppe de filtre fait tomber sa hauteur.', en: 'A laser: the self-oscillating filter becomes the source, and the filter envelope makes its pitch fall.' };
    if (controller === 'lfo') return { fr: 'Une sirène : le LFO fait monter et descendre la hauteur du filtre devenu source.', en: 'A siren: the LFO moves the pitch of the filter-turned-source up and down.' };
    return { fr: 'Un sifflement presque pur qui enfle : le filtre chante seul, sans oscillateur.', en: 'An almost pure whistle that swells: the filter sings alone, with no oscillator.' };
  }
  if (source === 'noise') {
    if (controller === 'pluck') return { fr: 'Un coup de bruit bref : la base des percussions de synthé.', en: 'A short burst of noise: the basis of synth percussion.' };
    if (controller === 'swell') return { fr: 'Un souffle qui enfle : vent, vagues, ou le début d’un riser.', en: 'A swelling hiss: wind, waves, or the start of a riser.' };
    return modifier === 'open'
      ? { fr: 'Du bruit haché par le LFO : un effet, pas encore un son.', en: 'Noise chopped by the LFO: an effect, not yet a sound.' }
      : { fr: 'Du vent qui souffle par rafales : le LFO balaie le filtre dans le bruit.', en: 'Gusting wind: the LFO sweeps the filter through the noise.' };
  }
  if (controller === 'pluck') {
    if (modifier === 'lowpass') return { fr: 'Une basse ou un pluck : la note claque, puis le filtre se referme vite.', en: 'A bass or a pluck: the note snaps, then the filter closes quickly.' };
    if (modifier === 'bandpass') return { fr: 'Un pluck nasal et fin : le passe-bande ne garde qu’une tranche du spectre.', en: 'A thin, nasal pluck: the band-pass keeps only one slice of the spectrum.' };
    return { fr: 'Une note percussive sans filtre : brillante, mais sans le « pop » du filtre qui se ferme.', en: 'A percussive note with no filter: bright, but without the “pop” of a closing filter.' };
  }
  if (controller === 'swell') {
    if (modifier === 'open') return { fr: 'Une nappe plate : le volume enfle, mais le timbre ne bouge pas.', en: 'A flat pad: the volume swells, but the tone does not move.' };
    return { fr: 'Une nappe ou un cuivre lent : le timbre s’ouvre en même temps que le volume.', en: 'A pad or a slow brass: the tone opens along with the volume.' };
  }
  if (modifier === 'lowpass') return { fr: 'Un wobble : le LFO fait parler le filtre.', en: 'A wobble: the LFO makes the filter talk.' };
  if (modifier === 'bandpass') return { fr: 'Une wah-wah automatique : le LFO promène la bande.', en: 'An auto wah: the LFO moves the band around.' };
  return { fr: 'Un trémolo : sans filtre, le LFO n’a plus que le volume à moduler.', en: 'A tremolo: with no filter, the LFO has only the volume left to modulate.' };
}
