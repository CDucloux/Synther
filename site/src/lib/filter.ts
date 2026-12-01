// Réponse du filtre du moteur audio (filtre en échelle de Moog, `lib/va/dsp.ts`), calculée par la
// formule du circuit linéaire : quatre étages à un pôle identiques et un retour k = 4 × résonance,
// H = 1 / ((1 + jf/fc)^4 + k) ; sortie 2 pôles prise après le deuxième étage : (1 + jf/fc)^2 / ((1 + jf/fc)^4 + k).
// La courbe affichée est donc celle qu'on entend (à la saturation près, qui n'agit qu'aux forts niveaux).

export interface FilterSettings {
  cutoff: number;
  /** De 0 à 1. */
  resonance: number;
  poles: 2 | 4;
}

/** Gain du filtre (linéaire, 1 = inchangé) à chacune des fréquences `freqs`. */
export function filterResponse(freqs: number[], settings: FilterSettings): number[] {
  const feedback = 4 * settings.resonance;
  return freqs.map((freq) => {
    // s = 1 + j·x, x = f / fc ; s² et s⁴ en nombres complexes.
    const x = freq / settings.cutoff;
    const re2 = 1 - x * x;
    const im2 = 2 * x;
    const re4 = re2 * re2 - im2 * im2 + feedback;
    const im4 = 2 * re2 * im2;
    const denominator = Math.hypot(re4, im4);
    const numerator = settings.poles === 4 ? 1 : Math.hypot(re2, im2);
    return numerator / denominator;
  });
}

/** Gain en décibels (20 log10), borné à −120 dB. */
export function toDb(gain: number): number {
  return 20 * Math.log10(Math.max(gain, 1e-6));
}
