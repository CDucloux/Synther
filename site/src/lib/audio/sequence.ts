// Notes et suites de notes, quel que soit l'instrument (synthé, basse, piano), calées sur l'horloge audio.

import { PianoNote, type PianoSound } from '../piano';
import { roomOutput } from '../room';
import { type Link } from '../bass-samples';
import { audioContext, type Playing } from './context';
import { type VoiceOptions, Voice } from './voice';
import { type StringSound, prepareString, bassOutput } from './string';
import { bassNote, bassReady, prepareBass } from './bass';

/** Clic de métronome : bref, aigu ; plus aigu sur le premier temps. */
export const CLICK = { wave: 'sine', decay: 0.06, level: 0.1 } as const;

export const CLICK_HZ = { beat: 1500, bar: 2200 } as const;

export type Sound = Omit<VoiceOptions, 'freq'> | StringSound | PianoSound;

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
  /** Destination de la suite (amplis, effets) ; sortie commune de l'instrument par défaut. */
  output?: AudioNode;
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
  bus.connect(timing.output ?? (isString(sound) ? bassOutput(ctx) : roomOutput(ctx)));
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
