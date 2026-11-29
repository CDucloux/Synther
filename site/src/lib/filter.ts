// Réponse du filtre du moteur audio (src/lib/audio.ts), calculée par le navigateur lui-même
// (BiquadFilterNode.getFrequencyResponse, W3C Web Audio API) : la courbe affichée est celle qu'on entend.
import { FLAT_Q, resonanceQ } from './audio';

export interface FilterSettings {
  cutoff: number;
  /** De 0 à 1. */
  resonance: number;
  poles: 2 | 4;
}

let offline: OfflineAudioContext | null = null;

/** Gain du filtre (linéaire, 1 = inchangé) à chacune des fréquences `freqs` ; null hors navigateur. */
export function filterResponse(freqs: number[], settings: FilterSettings): number[] | null {
  if (typeof window === 'undefined' || typeof OfflineAudioContext === 'undefined') return null;
  offline ??= new OfflineAudioContext(1, 128, 48000);
  const hz = new Float32Array(freqs);
  const magnitude = new Float32Array(freqs.length);
  const phase = new Float32Array(freqs.length);
  const first = new BiquadFilterNode(offline, { type: 'lowpass', frequency: settings.cutoff, Q: resonanceQ(settings.resonance) });
  first.getFrequencyResponse(hz, magnitude, phase);
  const gains = Array.from(magnitude);
  if (settings.poles === 4) {
    const second = new BiquadFilterNode(offline, { type: 'lowpass', frequency: settings.cutoff, Q: FLAT_Q });
    second.getFrequencyResponse(hz, magnitude, phase);
    magnitude.forEach((value, index) => (gains[index] *= value));
  }
  return gains;
}

/** Gain en décibels (20 log10), borné à −120 dB. */
export function toDb(gain: number): number {
  return 20 * Math.log10(Math.max(gain, 1e-6));
}
