// Priorités et déclenchements d'un clavier monophonique (Synth Secrets n° 18). Plusieurs touches se
// chevauchent ; le synthé n'en joue qu'une, choisie par sa règle de priorité (note la plus basse, la plus
// haute, la dernière ou la première enfoncée), et ses enveloppes repartent selon son déclenchement (simple,
// à chaque appui, ou à chaque appui et relâchement). Phrases de Reid (quatre notes de quatre temps,
// espacées d'un temps), plus la « pédale grave » des solistes des années 70. Glide : la hauteur glisse.
import { VaNode } from './va';
import { roomOutput } from './room';

export type Priority = 'low' | 'high' | 'last' | 'first';
export type Triggering = 'single' | 'multi' | 'both';
export type PhraseName = 'up' | 'down' | 'turn' | 'pedal';

export interface PrioritySettings {
  phrase: PhraseName;
  priority: Priority;
  triggering: Triggering;
  /** Temps tenus en trop après le temps suivant (phrases de Reid : 3 ; 0 = jeu détaché). */
  overlap: number;
  /** Glide : constante de temps de la glissade, en secondes (0 = la hauteur saute). */
  glide: number;
}

/** Une touche : note MIDI, appui et relâchement en temps. */
export interface Key {
  midi: number;
  start: number;
  end: number;
}

/** Durée d'un temps, en secondes. */
export const BEAT = 0.34;

/** Notes de chaque phrase (MIDI). Montée et descente : Ré Fa La Do de Reid ; aller-retour : notre exemple. */
const PHRASES: Record<Exclude<PhraseName, 'pedal'>, number[]> = {
  up: [62, 65, 69, 72],
  down: [72, 69, 65, 62],
  turn: [62, 69, 65, 72],
};

/** Touches de la phrase : une note par temps, chacune tenue un temps plus `overlap`. */
export function phraseKeys(phrase: PhraseName, overlap: number): Key[] {
  if (phrase === 'pedal') {
    // Do grave tenu tout du long ; la main droite joue court et laisse des trous entre les notes.
    const right = [72, 76, 79, 84, 79, 76, 81, 77];
    return [{ midi: 48, start: 0, end: 8.6 }, ...right.map((midi, index) => ({ midi, start: 0.5 + index, end: 0.5 + index + 0.55 }))];
  }
  return PHRASES[phrase].map((midi, index) => ({ midi, start: index, end: index + 1 + overlap }));
}

/** Ce que joue le synthé : une note par tranche de temps (null = silence), et ses déclenchements. */
export interface Played {
  keys: Key[];
  /** Tranches [début, fin, note MIDI ou null]. */
  segments: [number, number, number | null][];
  /** Instants (en temps) où les enveloppes repartent. */
  triggers: number[];
  /** Fin de la phrase, en temps. */
  length: number;
}

/** Applique la règle de priorité et le déclenchement aux touches de la phrase. */
export function play(settings: PrioritySettings): Played {
  const keys = phraseKeys(settings.phrase, settings.overlap);
  const times = [...new Set(keys.flatMap((key) => [key.start, key.end]))].sort((first, second) => first - second);
  const segments: [number, number, number | null][] = [];
  const triggers: number[] = [];
  let heldBefore: Key[] = [];
  for (let index = 0; index < times.length; index++) {
    const time = times[index];
    const held = keys.filter((key) => key.start <= time && key.end > time);
    const pressed = keys.some((key) => key.start === time);
    const released = keys.some((key) => key.end === time);
    if (held.length > 0) {
      if (heldBefore.length === 0) triggers.push(time);
      else if (pressed && settings.triggering !== 'single') triggers.push(time);
      else if (released && settings.triggering === 'both') triggers.push(time);
    }
    const chosen = held.length === 0 ? null : choose(held, settings.priority).midi;
    const end = times[index + 1] ?? time;
    if (end > time) {
      const last = segments[segments.length - 1];
      if (last && last[2] === chosen) last[1] = end;
      else segments.push([time, end, chosen]);
    }
    heldBefore = held;
  }
  return { keys, segments, triggers, length: times[times.length - 1] };
}

function choose(held: Key[], priority: Priority): Key {
  return held.reduce((best, key) => {
    if (priority === 'low') return key.midi < best.midi ? key : best;
    if (priority === 'high') return key.midi > best.midi ? key : best;
    if (priority === 'last') return key.start > best.start ? key : best;
    return key.start < best.start ? key : best;
  });
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
/** Enveloppe ADSR avec un maintien : une note qui parle tard s'entend encore (Reid, figure 5). */
const CONTOUR: [number, number, number, number] = [0.01, 0.28, 0.5, 0.18];

/** Joue la phrase sur une voix du moteur ; renvoie l'arrêt, ou null sans audio. */
export function playPriority(ctx: AudioContext, settings: PrioritySettings, at = ctx.currentTime + 0.05): { stop(): void; duration: number } {
  const { segments, triggers, length } = play(settings);
  const va = new VaNode(
    ctx,
    { wave1: 'saw', cutoff: 420, resonance: 0.2, poles: 4, envAmount: 3, amp: CONTOUR, filter: CONTOUR, level: 0.3 },
    roomOutput(ctx),
  );
  const sounding = segments.filter((segment): segment is [number, number, number] => segment[2] !== null);
  va.param('frequency', (param) => {
    param.setValueAtTime(hz(sounding[0][2]), at);
    for (const [start, , midi] of sounding) {
      if (settings.glide > 0) param.setTargetAtTime(hz(midi), at + start * BEAT, settings.glide);
      else param.setValueAtTime(hz(midi), at + start * BEAT);
    }
  });
  // Porte : 0 fermée, 1 ou 0,9 ouverte ; passer de l'une à l'autre porte ouverte = déclenchement.
  va.param('gate', (param) => {
    param.setValueAtTime(0, at);
    let value = 0;
    for (const [start, end, midi] of segments) {
      if (midi === null) {
        value = 0;
        param.setValueAtTime(0, at + start * BEAT);
        continue;
      }
      for (const time of triggers.filter((trigger) => trigger >= start && trigger < end)) {
        value = value === 1 ? 0.9 : 1;
        param.setValueAtTime(value, at + time * BEAT);
      }
    }
    param.setValueAtTime(0, at + length * BEAT);
  });
  const duration = length * BEAT + 0.6;
  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    va.end(0.3);
  };
  const timer = window.setTimeout(stop, (at - ctx.currentTime + duration) * 1000);
  return {
    duration,
    stop: () => {
      window.clearTimeout(timer);
      stop();
    },
  };
}

/** Joue chaque réglage, l'un après l'autre (tests d'oreille) ; renvoie l'arrêt, ou null sans audio. */
export function playPriorities(ctx: AudioContext, list: PrioritySettings[], each: number): { stop(): void } {
  const voices = list.map((settings, index) => playPriority(ctx, settings, ctx.currentTime + 0.05 + index * each));
  return { stop: () => voices.forEach((voice) => voice.stop()) };
}
