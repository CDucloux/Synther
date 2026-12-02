// Réponse du filtre du moteur audio (filtre en échelle de Moog, `lib/va/dsp.ts`), calculée par la
// formule du circuit linéaire : quatre étages à un pôle, G = 1 / (1 + jf/fc), et un retour
// k = 4 × résonance pris après le 4e étage ; sortie après n étages (n pôles) :
// H = G1…Gn / (1 + k G1G2G3G4). Passe-haut et passe-bande : mélange des sorties des étages (`FilterMode`),
// même dénominateur. Avec `spread`, les quatre coupures s'écartent comme dans le moteur.
// La courbe affichée est donc celle qu'on entend (à la saturation près, qui n'agit qu'aux forts niveaux).

import type { FilterMode } from './va/dsp';

export type { FilterMode };
export type Poles = 1 | 2 | 3 | 4;

export interface FilterSettings {
  cutoff: number;
  /** De 0 à 1. */
  resonance: number;
  poles: Poles;
  /** Écart entre les coupures des étages (0 = étages identiques), comme `VaSettings.spread`. */
  spread?: number;
  /** Passe-bas par défaut. */
  mode?: FilterMode;
}

/** Coupure de l'étage `index` (0 à 3). */
export function stageCutoff(cutoff: number, index: number, spread = 0): number {
  return spread ? cutoff * Math.pow(2, spread * 2 * (index - 1.5)) : cutoff;
}

/** Gain du filtre (linéaire, 1 = inchangé) à chacune des fréquences `freqs`. */
export function filterResponse(freqs: number[], settings: FilterSettings): number[] {
  const feedback = 4 * settings.resonance;
  return freqs.map((freq) => {
    // Produit des étages en nombres complexes : G = 1 / (1 + j x), x = f / fc de l'étage.
    // taps[n] = G1…Gn (n = 0 : l'entrée de l'échelle).
    const tapsRe = [1];
    const tapsIm = [0];
    for (let index = 0; index < 4; index += 1) {
      const x = freq / stageCutoff(settings.cutoff, index, settings.spread);
      const norm = 1 + x * x;
      const gRe = 1 / norm;
      const gIm = -x / norm;
      tapsRe.push(tapsRe[index] * gRe - tapsIm[index] * gIm);
      tapsIm.push(tapsRe[index] * gIm + tapsIm[index] * gRe);
    }
    const mix = (weights: number[]): [number, number] => [
      weights.reduce((sum, weight, index) => sum + weight * tapsRe[index], 0),
      weights.reduce((sum, weight, index) => sum + weight * tapsIm[index], 0),
    ];
    const mode = settings.mode ?? 'lowpass';
    const [outRe, outIm] =
      mode === 'highpass' ? mix([1, -2, 1]) : mode === 'bandpass' ? mix([0, 0, 4, -8, 4]) : [tapsRe[settings.poles], tapsIm[settings.poles]];
    const denominator = Math.hypot(1 + feedback * tapsRe[4], feedback * tapsIm[4]);
    return Math.hypot(outRe, outIm) / denominator;
  });
}

/** Gain en décibels (20 log10), borné à −120 dB. */
export function toDb(gain: number): number {
  return 20 * Math.log10(Math.max(gain, 1e-6));
}
