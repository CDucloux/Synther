// Rendu d'une fiche son hors navigateur, échantillon par échantillon, par le calcul du moteur
// (`lib/va/dsp`) : sert à la compilation (volume commun des cartes) et au calage des fiches sur un
// enregistrement (`tools/render-sheet.ts`, appelé par scripts/fit.py). Calcul pur, déterministe :
// le hasard du moteur (phase de départ, dérive) suit une graine fixe.

import type { SheetSound } from './sheet-sound';
import { DEFAULTS, VaVoice } from './va/dsp';

/** Générateur pseudo-aléatoire mulberry32 (graine 32 bits). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Rendered {
  samples: Float32Array;
  /** Attaques des notes jouées, en secondes. */
  onsets: number[];
}

/** Joue la grille de la fiche (première note de chaque pas), `loops` fois, en mono. */
export function renderSheet(sound: SheetSound, rate = 44100, loops = 2, seed = 1): Rendered {
  const random = Math.random;
  Math.random = seeded(seed);
  try {
    const voice = new VaVoice(rate);
    Object.assign(voice.settings, DEFAULTS, sound.voice);
    const events: { time: number; on: boolean; freq: number }[] = [];
    const onsets: number[] = [];
    let time = 0.05;
    for (let loop = 0; loop < loops; loop += 1) {
      for (const step of sound.steps) {
        if (step.notes.length) {
          const freq = 440 * 2 ** ((step.notes[0] + sound.shift - 69) / 12);
          events.push({ time, on: true, freq });
          events.push({ time: time + step.length * sound.stepSeconds * sound.gate, on: false, freq });
          onsets.push(time);
        }
        time += step.length * sound.stepSeconds;
      }
    }
    const samples = new Float32Array(Math.ceil((time + 0.5) * rate));
    let next = 0;
    for (let index = 0; index < samples.length; index += 1) {
      while (next < events.length && events[next].time * rate <= index) {
        const event = events[next];
        if (event.on) voice.target = event.freq;
        voice.gate(event.on);
        next += 1;
      }
      samples[index] = voice.next();
    }
    return { samples, onsets };
  } finally {
    Math.random = random;
  }
}

/**
 * Volume commun des cartes du Messenger : moyenne quadratique visée sur la grille jouée. Une fiche au
 * filtre fermé et aux notes brèves sortait jusqu'à 9 dB moins fort qu'une autre (Chameleon), et à bas
 * volume une basse paraît plus fine : son niveau est ramené à celui-ci.
 */
export const TARGET_RMS = 0.06;

/** Facteur à appliquer au niveau de la voix pour atteindre TARGET_RMS (entre 0,25 et 4). */
export function loudnessGain(sound: SheetSound): number {
  const { samples } = renderSheet(sound, 22050, 1);
  let sum = 0;
  for (const value of samples) sum += value * value;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return rms > 0 ? Math.min(4, Math.max(0.25, TARGET_RMS / rms)) : 1;
}
