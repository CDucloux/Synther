// Enveloppe ADSR (attaque, déclin, maintien, relâchement), d'après Puckette, chapitre 4.1 :
// la note enclenche attaque puis déclin vers le niveau de maintien ; la relâcher lance le
// relâchement depuis le niveau atteint. Le moteur audio et le dessin utilisent les mêmes calculs.

export interface Adsr {
  /** Durées en secondes. */
  attack: number;
  decay: number;
  /** Niveau de maintien, de 0 à 1. */
  sustain: number;
  release: number;
}

/** Les déclins se font en courbe (comme une charge de condensateur) : 98 % du chemin en `time`. */
export const CURVE = 4;

/** Niveau (0 à 1) `t` secondes après l'appui, touche tenue. */
export function heldLevel(env: Adsr, t: number): number {
  if (t < env.attack) return env.attack > 0 ? t / env.attack : 1;
  const after = t - env.attack;
  return env.sustain + (1 - env.sustain) * Math.exp((-after * CURVE) / Math.max(env.decay, 0.001));
}

/** Niveau `t` secondes après le relâchement, parti de `from`. */
export function releasedLevel(env: Adsr, from: number, t: number): number {
  return from * Math.exp((-t * CURVE) / Math.max(env.release, 0.001));
}

/** Niveau à l'instant `t` d'une note tenue `held` secondes. */
export function levelAt(env: Adsr, held: number, t: number): number {
  return t <= held ? heldLevel(env, t) : releasedLevel(env, heldLevel(env, held), t - held);
}

/** Tracé SVG de l'enveloppe d'une note tenue `held` secondes, sur `span` secondes. */
export function envelopePath(env: Adsr, held: number, span: number, width: number, height: number): string {
  const steps = 160;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = (index / steps) * span;
    const x = (t / span) * width;
    const y = height - levelAt(env, held, t) * height;
    return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}
