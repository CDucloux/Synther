// Filtre en échelle de Moog du moteur (structure TPT de Zavalishin, entrée saturée d'après Huovilainen), sans rien du navigateur.

/** Saturation douce, proche de la tangente hyperbolique (approximation de Padé, bornée à ±1). */
export function softTanh(value: number): number {
  if (value > 3) return 1;
  if (value < -3) return -1;
  const square = value * value;
  return (value * (27 + square)) / (27 + 9 * square);
}

/** Nombre d'étages du filtre en sortie : 6 dB/octave chacun. */
export type Poles = 1 | 2 | 3 | 4;

/**
 * Réponse prise sur l'échelle en mélangeant les sorties des étages (comme le Messenger, manuel p. 16) :
 * passe-bas (sortie de l'étage `poles`), passe-haut 2 pôles (u − 2y1 + y2, soit (1 − G)²), passe-bande
 * 4 pôles (4 (y2 − 2y3 + y4), soit 4 G²(1 − G)², gain 1 au sommet sans résonance).
 */
export type FilterMode = 'lowpass' | 'highpass' | 'bandpass';

/**
 * Filtre passe-bas en échelle (Moog) : quatre étages à un pôle en série, retour de la sortie vers
 * l'entrée. Structure « sans retard dans la boucle » (TPT) de Zavalishin (The Art of VA Filter Design,
 * chapitre sur le ladder) : coupure juste sur tout le registre, auto-oscillation dès une résonance de 1
 * quelle que soit la coupure. L'entrée de la boucle sature (tangente hyperbolique, comme la paire de
 * transistors du bas de l'échelle, Huovilainen, DAFx 2004) : elle borne le sifflement et donne le
 * grain quand on pousse le niveau. Le grave baisse quand la résonance monte, comme sur l'original.
 * Calcul à fréquence double contre le repliement de la saturation.
 */
export class Ladder {
  private readonly rate: number;
  private readonly state = [0, 0, 0, 0];
  private readonly gains = [0, 0, 0, 0];
  private readonly keeps = [0, 0, 0, 0];
  /** Entrée saturée de l'échelle puis sortie de chaque étage. */
  private readonly taps = [0, 0, 0, 0, 0];
  private input = 0;
  /** Coupure et écart des coefficients en cours (-1 : pas encore calculés). */
  private lastCutoff = -1;
  private lastSpread = -1;

  constructor(rate: number) {
    this.rate = rate;
  }

  /**
   * Un échantillon. `cutoff` en hertz, `resonance` de 0 à 1,1 (1 = début de l'auto-oscillation),
   * `poles` : sortie prise après 1 à 4 étages (6 dB/octave par étage). `spread` (0 à 1) écarte les
   * coupures des quatre étages autour de `cutoff` (étages qui ne sont pas tous au même endroit, comme
   * dans un filtre passif en cascade ou des composants imparfaits, Synth Secrets n° 5) ; 0 = identiques.
   */
  process(sample: number, cutoff: number, resonance: number, poles: Poles, spread = 0, mode: FilterMode = 'lowpass'): number {
    const gains = this.gains;
    const keeps = this.keeps;
    // Coefficients recalculés seulement quand la coupure a bougé de plus de 0,1 % (environ 2 cents,
    // inaudible) : la tangente coûte cher, et une coupure qui suit une enveloppe change à chaque échantillon.
    if (spread !== this.lastSpread || Math.abs(cutoff - this.lastCutoff) > 0.001 * this.lastCutoff) {
      this.lastCutoff = cutoff;
      this.lastSpread = spread;
      const fast = 2 * this.rate;
      const top = 0.45 * this.rate;
      for (let index = 0; index < 4; index += 1) {
        if (!spread && index > 0) {
          gains[index] = gains[0];
          keeps[index] = keeps[0];
          continue;
        }
        const stageCutoff = spread ? cutoff * Math.pow(2, spread * 2 * (index - 1.5)) : cutoff;
        const warped = Math.tan((Math.PI * Math.min(stageCutoff, top)) / fast);
        gains[index] = warped / (1 + warped);
        keeps[index] = 1 / (1 + warped);
      }
    }
    const feedback = 4 * resonance;
    const state = this.state;
    let out = 0;
    for (let pass = 0; pass < 2; pass += 1) {
      const x = pass === 0 ? 0.5 * (this.input + sample) : sample;
      // Sortie prévue d'après l'état (solution linéaire de la boucle), puis entrée saturée.
      // Étage i : y = G·entrée + s·keep ; en cascade, y4 = (G1G2G3G4)·u + terme libre.
      let through = 1;
      let free = 0;
      for (let index = 0; index < 4; index += 1) {
        free = free * gains[index] + state[index] * keeps[index];
        through *= gains[index];
      }
      const predicted = (through * x + free) / (1 + feedback * through);
      let stage = softTanh(x - feedback * predicted);
      const taps = this.taps;
      taps[0] = stage;
      for (let index = 0; index < 4; index += 1) {
        const v = (stage - state[index]) * gains[index];
        const y = v + state[index];
        state[index] = y + v;
        stage = y;
        taps[index + 1] = y;
      }
      if (mode === 'highpass') out += taps[0] - 2 * taps[1] + taps[2];
      else if (mode === 'bandpass') out += 4 * (taps[2] - 2 * taps[3] + taps[4]);
      else out += taps[poles];
    }
    this.input = sample;
    return out / 2;
  }
}
