// Basse échantillonnée, jouée aux doigts : « Black And Blue Basses » de Karoryfer Samples (basse
// « darkblack », caisse creuse, 5 cordes, pincée aux doigts), licence CC0. Une note par demi-ton de
// Mi1 (MIDI 28) à Ré4 (MIDI 62), deux nuances (p = mp, f) et deux prises par nuance, plus des notes
// étouffées (x). Fichiers dans public/audio/bass/ : « 40f1.mp3 » = MIDI 40, nuance f, prise 1.
// Rien n'est transposé hors ornements : chaque note est jouée par son propre enregistrement.
import { asset } from './paths';

export const BASS_FIRST = 28;
export const BASS_LAST = 62;

type Layer = 'p' | 'f' | 'x';

const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer | null>>();
/** Prise suivante pour chaque note et nuance (alternance, comme une main qui ne rejoue jamais pareil). */
const nextTake = new Map<string, number>();

function key(midi: number, layer: Layer, take: number): string {
  return `${midi}${layer}${take}`;
}

function load(ctx: AudioContext, name: string): Promise<AudioBuffer | null> {
  const known = loading.get(name);
  if (known) return known;
  const promise = fetch(asset(`audio/bass/${name}.mp3`))
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(name))))
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      buffers.set(name, buffer);
      return buffer;
    })
    .catch(() => {
      loading.delete(name);
      return null;
    });
  loading.set(name, promise);
  return promise;
}

/** Note MIDI jouable par les échantillons, ou null hors de l'étendue enregistrée. */
export function bassMidi(freq: number): number | null {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  return midi >= BASS_FIRST && midi <= BASS_LAST ? midi : null;
}

/** Précharge les échantillons (deux nuances, deux prises, notes étouffées si demandé) de ces notes. */
export function loadBass(ctx: AudioContext, notes: { midi: number; ghost?: boolean }[]): Promise<unknown> {
  const names = new Set<string>();
  for (const note of notes) {
    if (note.midi < BASS_FIRST || note.midi > BASS_LAST) continue;
    const layers: Layer[] = note.ghost ? ['x'] : ['p', 'f'];
    for (const layer of layers) for (const take of [1, 2]) names.add(key(note.midi, layer, take));
  }
  return Promise.all([...names].map((name) => load(ctx, name)));
}

/** Vrai si les échantillons de cette note sont déjà chargés (nuance f, ou étouffée). */
export function bassLoaded(midi: number, ghost = false): boolean {
  return buffers.has(key(midi, ghost ? 'x' : 'f', 1));
}

/** Nuance enregistrée la plus proche de la force d'attaque (0 à 1), et prise suivante. */
function pick(midi: number, velocity: number, ghost: boolean): { buffer: AudioBuffer; layer: Layer } | null {
  const order: Layer[] = ghost ? ['x'] : velocity >= 0.84 ? ['f', 'p'] : ['p', 'f'];
  for (const layer of order) {
    const turn = `${midi}${layer}`;
    const take = nextTake.get(turn) ?? 1;
    const buffer = buffers.get(key(midi, layer, take)) ?? buffers.get(key(midi, layer, take === 1 ? 2 : 1));
    if (buffer) {
      nextTake.set(turn, take === 1 ? 2 : 1);
      return { buffer, layer };
    }
  }
  return null;
}

/** Réglages d'une note échantillonnée (mêmes champs que la corde calculée). */
export interface SampledBassOptions {
  level: number;
  velocity: number;
  ghost: boolean;
  grace?: { semitones: number; kind: 'hammer' | 'slide' };
  slideOut?: boolean;
  at?: number;
  length?: number;
}

/** Durée de la petite note d'ornement, en secondes. */
const GRACE = 0.06;
/** Constante de temps de l'étouffement par la main, en secondes. */
const MUTE = 0.025;

/**
 * Une note de basse échantillonnée. Renvoie null si l'échantillon n'est pas encore chargé
 * (l'appelant joue alors la corde calculée, pour rester à l'heure).
 */
export function sampledBass(ctx: AudioContext, freq: number, options: SampledBassOptions, output: AudioNode): { stop(): void } | null {
  const midi = bassMidi(freq);
  if (midi === null) return null;
  const chosen = pick(midi, options.velocity, options.ghost);
  if (!chosen) return null;
  const source = ctx.createBufferSource();
  source.buffer = chosen.buffer;
  // Accordage fin : la fréquence demandée peut différer de la note tempérée de quelques cents.
  const exact = 1200 * Math.log2(freq / (440 * Math.pow(2, (midi - 69) / 12)));
  const amp = ctx.createGain();
  // Dans une même nuance, la force restante module encore un peu le volume.
  const within = chosen.layer === 'f' ? 0.8 + 0.2 * Math.min(1, options.velocity) : 0.7 + 0.45 * Math.min(1, options.velocity);
  const level = options.level * within * (0.94 + Math.random() * 0.1);
  const start = Math.max(ctx.currentTime, options.at ?? ctx.currentTime);
  amp.gain.setValueAtTime(level, start);
  source.detune.setValueAtTime(exact, start);
  if (options.grace && !options.ghost) {
    const cents = options.grace.semitones * 100 + exact;
    source.detune.setValueAtTime(cents, start);
    if (options.grace.kind === 'hammer') {
      source.detune.setValueAtTime(exact, start + GRACE);
    } else {
      source.detune.setValueAtTime(cents, start + GRACE * 0.4);
      source.detune.linearRampToValueAtTime(exact, start + GRACE * 1.4);
    }
  }
  source.connect(amp).connect(output);
  source.start(start);
  let end = start + chosen.buffer.duration;
  const mute = (time: number, constant = MUTE): void => {
    amp.gain.setTargetAtTime(0, time, constant);
    end = Math.min(end, time + constant * 8);
  };
  if (options.length !== undefined && !options.ghost) {
    const lift = start + Math.max(0.03, options.length);
    if (options.slideOut) {
      const from = Math.max(start + 0.05, lift - 0.16);
      source.detune.setValueAtTime(exact, from);
      source.detune.linearRampToValueAtTime(exact - 700, lift + 0.06);
      amp.gain.setValueAtTime(level, from);
      amp.gain.linearRampToValueAtTime(level * 0.35, lift);
      mute(lift, 0.04);
    } else {
      mute(lift);
    }
  }
  source.stop(end);
  source.onended = () => {
    source.disconnect();
    amp.disconnect();
  };
  let stopped = false;
  return {
    stop(): void {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      if (now < start) {
        amp.gain.cancelScheduledValues(now);
        amp.gain.setValueAtTime(0, now);
        try {
          source.stop(now);
        } catch {
          // Déjà arrêtée.
        }
        return;
      }
      amp.gain.cancelScheduledValues(now);
      amp.gain.setValueAtTime(amp.gain.value, now);
      amp.gain.setTargetAtTime(0, now, MUTE);
      try {
        source.stop(now + MUTE * 8);
      } catch {
        // Déjà arrêtée.
      }
    },
  };
}
