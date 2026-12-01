// Écoute à l'aveugle : les mêmes patchs joués par l'ancien moteur (nœuds du navigateur : oscillateurs,
// deux filtres biquad, saturation après le filtre, une voix neuve par note, comme `Voice`) et par le
// nouveau (`dsp.ts`, une voix qui garde son état d'une note à l'autre).
import { drift, FLAT_Q, resonanceQ, softClip } from '../audio';
import { pulseCoefficients } from '../waves';
import { loadVa, VaNode, type OscWave, type VaSettings } from './index';

export type Engine = 'old' | 'new';

/** Note : pas de départ, demi-tons MIDI, durée en pas. */
type Step = [number, number, number];

export interface Patch {
  id: string;
  name: { fr: string; en: string };
  about: { fr: string; en: string };
  /** Tempo et durée d'un pas (en temps : 0,25 = double croche). */
  bpm: number;
  step: number;
  notes: Step[];
  settings: Partial<VaSettings> & { cutoff: number };
  /** Balayage de la coupure : [secondes, hertz]… (rampes exponentielles). */
  sweep?: [number, number][];
  /** Balayage de l'écart du second oscillateur : [secondes, demi-tons]… (nouveau moteur seulement). */
  intervalSweep?: [number, number][];
  /** Correction de volume par moteur (mesurée : même niveau moyen pour les deux). */
  trim: Record<Engine, number>;
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

export const BLIND: Patch[] = [
  {
    id: 'bass',
    name: { fr: 'Basse résonante', en: 'Resonant bass' },
    about: { fr: 'Dent de scie, filtre 4 pôles, enveloppe de filtre rapide.', en: 'Sawtooth, 4-pole filter, fast filter envelope.' },
    bpm: 112,
    step: 0.25,
    notes: [
      [0, 28, 1], [2, 28, 1], [3, 40, 1], [6, 31, 1], [8, 33, 2], [11, 33, 1], [12, 31, 1], [14, 26, 1], [15, 28, 1],
      [16, 28, 1], [18, 28, 1], [19, 40, 1], [22, 31, 1], [24, 33, 2], [27, 35, 1], [28, 36, 2], [30, 35, 1], [31, 31, 1],
    ],
    settings: { wave1: 'saw', cutoff: 160, resonance: 0.55, poles: 4, envAmount: 3.5, drive: 1.2, amp: [0.002, 0.4, 0.7, 0.06], filter: [0.002, 0.22, 0, 0.08] },
    trim: { old: 0.531, new: 1.549 },
  },
  {
    id: 'sweep',
    name: { fr: 'Balayage du filtre', en: 'Filter sweep' },
    about: { fr: 'Deux scies désaccordées, résonance marquée, coupure qui monte puis redescend.', en: 'Two detuned saws, strong resonance, cutoff up then down.' },
    bpm: 60,
    step: 1,
    notes: [[0, 33, 7.5]],
    settings: { wave1: 'saw', wave2: 'saw', osc2: 1, interval: 0.08, cutoff: 90, resonance: 0.75, poles: 4, amp: [0.05, 0.5, 1, 0.4] },
    sweep: [[0, 90], [4, 5000], [7.5, 90]],
    trim: { old: 0.407, new: 0.902 },
  },
  {
    id: 'acid',
    name: { fr: 'Ligne très résonante', en: 'Highly resonant line' },
    about: { fr: 'Résonance presque au maximum, déclin court du filtre.', en: 'Resonance near maximum, short filter decay.' },
    bpm: 124,
    step: 0.25,
    notes: [
      [0, 33, 1], [1, 33, 1], [2, 45, 1], [3, 33, 1], [4, 36, 1], [6, 33, 1], [7, 43, 1], [8, 33, 1], [10, 40, 1], [11, 33, 1], [12, 38, 2], [14, 45, 1], [15, 36, 1],
      [16, 33, 1], [17, 33, 1], [18, 45, 1], [19, 33, 1], [20, 36, 1], [22, 33, 1], [23, 43, 1], [24, 33, 1], [26, 40, 1], [27, 33, 1], [28, 38, 2], [30, 45, 1], [31, 36, 1],
    ],
    settings: { wave1: 'saw', cutoff: 260, resonance: 0.92, poles: 4, envAmount: 3, amp: [0.002, 0.3, 0.8, 0.04], filter: [0.002, 0.16, 0, 0.05] },
    trim: { old: 0.412, new: 1.29 },
  },
  {
    id: 'lead',
    name: { fr: 'Lead à deux oscillateurs', en: 'Two-oscillator lead' },
    about: { fr: 'Scies légèrement désaccordées, filtre qui s’ouvre à chaque note.', en: 'Slightly detuned saws, filter opening on each note.' },
    bpm: 100,
    step: 0.5,
    notes: [[0, 57, 2], [2, 60, 1], [3, 64, 1], [4, 62, 3], [7, 60, 1], [8, 59, 2], [10, 55, 2], [12, 57, 4]],
    settings: { wave1: 'saw', wave2: 'saw', osc2: 1, interval: 0.1, cutoff: 700, resonance: 0.3, poles: 4, envAmount: 2.2, amp: [0.01, 0.3, 0.8, 0.25], filter: [0.01, 0.6, 0.3, 0.3] },
    trim: { old: 0.556, new: 0.804 },
  },
];

/** Ce que seul le nouveau moteur sait faire. */
export const DEMOS: Patch[] = [
  {
    id: 'sync',
    name: { fr: 'Synchronisation dure', en: 'Hard sync' },
    about: { fr: 'Le second oscillateur repart à chaque cycle du premier ; on fait monter son accord.', en: 'Oscillator 2 restarts on every cycle of oscillator 1; its tuning sweeps up.' },
    bpm: 60,
    step: 1,
    notes: [[0, 45, 5.5]],
    settings: { wave2: 'saw', osc1: 0, osc2: 1, sync: true, cutoff: 5000, resonance: 0.2, amp: [0.01, 0.3, 1, 0.3] },
    intervalSweep: [[0, 0], [2.75, 24], [5.5, 0]],
    trim: { old: 1, new: 0.668 },
  },
  {
    id: 'self',
    name: { fr: 'Le filtre qui chante', en: 'The singing filter' },
    about: { fr: 'Aucun oscillateur : résonance au-delà de 1, la coupure suit le clavier. Le filtre siffle seul, juste.', en: 'No oscillator: resonance past 1, cutoff follows the keyboard. The filter whistles in tune on its own.' },
    bpm: 90,
    step: 0.5,
    notes: [[0, 69, 2], [2, 72, 1], [3, 76, 1], [4, 74, 3], [8, 69, 4]],
    settings: { osc1: 0, noise: 0.002, cutoff: 261.63, resonance: 1.05, keyTrack: 1, poles: 4, amp: [0.01, 0.3, 1, 0.3] },
    trim: { old: 1, new: 1.462 },
  },
];

/** Durée d'un patch, en secondes (dernière note + relâchement). */
export function duration(patch: Patch): number {
  const beat = 60 / patch.bpm;
  const end = Math.max(...patch.notes.map(([at, , length]) => (at + length) * patch.step * beat));
  return end + (patch.settings.amp?.[3] ?? 0.1) + 0.3;
}

export interface Playback {
  stop(): void;
}

/** Joue le patch sur l'horloge audio, à partir de `start`, vers `output`. */
export async function playPatch(ctx: BaseAudioContext, patch: Patch, engine: Engine, output: AudioNode, start?: number): Promise<Playback> {
  const trim = ctx.createGain();
  trim.gain.value = patch.trim[engine];
  trim.connect(output);
  if (engine === 'new') await loadVa(ctx);
  const at = start ?? ctx.currentTime + 0.05;
  return engine === 'new' ? playNew(ctx, patch, trim, at) : playOld(ctx, patch, trim, at);
}

function schedule(param: AudioParam, points: [number, number][], at: number, exponential: boolean): void {
  param.setValueAtTime(points[0][1], at + points[0][0]);
  for (const [time, value] of points.slice(1)) {
    if (exponential) param.exponentialRampToValueAtTime(value, at + time);
    else param.linearRampToValueAtTime(value, at + time);
  }
}

function playNew(ctx: BaseAudioContext, patch: Patch, output: GainNode, at: number): Playback {
  const voice = new VaNode(ctx, patch.settings, output);
  const beat = (60 / patch.bpm) * patch.step;
  for (const [step, midi, length] of patch.notes) voice.note(hz(midi), at + step * beat, length * beat - 0.01);
  if (patch.sweep) schedule(voice.param('cutoff'), patch.sweep, at, true);
  if (patch.intervalSweep) schedule(voice.param('interval'), patch.intervalSweep, at, false);
  const release = patch.settings.amp?.[3] ?? 0.1;
  const timer = typeof window === 'undefined' ? 0 : window.setTimeout(() => voice.end(release + 0.2), (at - ctx.currentTime + duration(patch)) * 1000);
  return {
    stop() {
      window.clearTimeout(timer);
      output.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      voice.end(0.2);
    },
  };
}

const OLD_TYPES: Record<Exclude<OscWave, 'pulse'>, OscillatorType> = { saw: 'sawtooth', triangle: 'triangle', sine: 'sine' };

function oldOscillator(ctx: BaseAudioContext, wave: OscWave, width: number): OscillatorNode {
  const osc = ctx.createOscillator();
  if (wave === 'pulse') {
    const { real, imag } = pulseCoefficients(width);
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  } else osc.type = OLD_TYPES[wave];
  return osc;
}

/** Ancien moteur : une voix neuve par note (oscillateurs, deux biquads, saturation, amplificateur). */
function playOld(ctx: BaseAudioContext, patch: Patch, output: GainNode, at: number): Playback {
  const set = patch.settings;
  const beat = (60 / patch.bpm) * patch.step;
  const [aa, ad, as, ar] = set.amp ?? [0.003, 0.2, 1, 0.08];
  const [fa, fd, fs, fr] = set.filter ?? [0.003, 0.3, 0, 0.1];
  const amount = set.envAmount ?? 0;
  const sources: AudioScheduledSourceNode[] = [];
  for (const [step, midi, length] of patch.notes) {
    const start = at + step * beat;
    const end = start + length * beat - 0.01;
    const freq = hz(midi);
    const mix = ctx.createGain();
    const parts: [OscWave, number, number][] = [[set.wave1 ?? 'saw', set.osc1 ?? 1, 0]];
    if ((set.osc2 ?? 0) > 0) parts.push([set.wave2 ?? 'saw', set.osc2 ?? 0, (set.interval ?? 0) * 100]);
    for (const [wave, level, cents] of parts) {
      if (level <= 0) continue;
      const osc = oldOscillator(ctx, wave, set.width ?? 0.5);
      osc.frequency.value = freq;
      const wobble = drift(ctx, osc.detune);
      osc.detune.value += cents;
      const gain = ctx.createGain();
      gain.gain.value = level / parts.length;
      osc.connect(gain).connect(mix);
      sources.push(osc, wobble);
      osc.start(start);
      wobble.start(start);
      osc.stop(end + ar + 0.3);
      wobble.stop(end + ar + 0.3);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = resonanceQ(Math.min(1, set.resonance ?? 0));
    const stage = ctx.createBiquadFilter();
    stage.type = (set.poles ?? 4) === 4 ? 'lowpass' : 'allpass';
    stage.Q.value = FLAT_Q;
    const shaper = ctx.createWaveShaper();
    shaper.curve = softClip();
    shaper.oversample = '2x';
    const amp = ctx.createGain();
    amp.gain.value = 0;
    mix.connect(filter).connect(stage).connect(shaper).connect(amp).connect(output);
    const cutoffAt = (level: number) => Math.min(20000, set.cutoff * Math.pow(2, amount * level));
    for (const param of [filter.frequency, stage.frequency]) {
      if (patch.sweep) schedule(param, patch.sweep, at, true);
      else {
        param.setValueAtTime(cutoffAt(0), start);
        param.linearRampToValueAtTime(cutoffAt(1), start + Math.max(fa, 0.002));
        param.setTargetAtTime(cutoffAt(fs), start + Math.max(fa, 0.002), Math.max(fd, 0.001) / 4);
        param.setTargetAtTime(cutoffAt(0), end, Math.max(fr, 0.002) / 4);
      }
    }
    const level = set.level ?? 0.5;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level, start + Math.max(aa, 0.002));
    amp.gain.setTargetAtTime(level * as, start + Math.max(aa, 0.002), Math.max(ad, 0.001) / 4);
    amp.gain.setTargetAtTime(0, end, Math.max(ar, 0.002) / 4);
  }
  return {
    stop() {
      const now = ctx.currentTime;
      output.gain.setTargetAtTime(0, now, 0.015);
      for (const source of sources) {
        try {
          source.stop(now + 0.1);
        } catch {
          // Déjà arrêtée.
        }
      }
    },
  };
}
