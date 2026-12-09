// Oscillateurs à bande limitée du moteur (marche « BLEP » tirée d'un sinus cardinal fenêtré), sans rien du navigateur.

export type OscWave = 'saw' | 'pulse' | 'triangle' | 'sine' | 'table';

/** Demi-largeur de la marche à bande limitée, en échantillons, et finesse de sa table. */
const ZERO = 8;
const FINE = 64;
const RING = 32;

/**
 * Marche à bande limitée, de -ZERO à +ZERO échantillons autour du saut : intégrale d'un sinus cardinal
 * (coupure à 90 % de la moitié de la fréquence d'échantillonnage) fenêtré par Blackman, de 0 à 1.
 */
const STEP = ((): Float32Array => {
  const count = 2 * ZERO * FINE + 1;
  const impulse = new Float64Array(count);
  const ratio = 0.9;
  for (let index = 0; index < count; index += 1) {
    const time = index / FINE - ZERO;
    const sinc = time === 0 ? ratio : Math.sin(Math.PI * ratio * time) / (Math.PI * time);
    const window = 0.42 + 0.5 * Math.cos((Math.PI * time) / ZERO) + 0.08 * Math.cos((2 * Math.PI * time) / ZERO);
    impulse[index] = sinc * window;
  }
  const total = impulse.reduce((sum, value) => sum + value, 0);
  const step = new Float32Array(count);
  let running = 0;
  for (let index = 0; index < count; index += 1) {
    running += impulse[index];
    step[index] = (running - impulse[index] / 2) / total;
  }
  return step;
})();

/** Écart entre la marche à bande limitée et la marche parfaite, `time` échantillons après le saut. */
function residual(time: number): number {
  const position = (time + ZERO) * FINE;
  const index = Math.floor(position);
  if (index < 0 || index >= STEP.length - 1) return 0;
  const smooth = STEP[index] + (STEP[index + 1] - STEP[index]) * (position - index);
  return smooth - (time >= 0 ? 1 : 0);
}

/** Taille d'une table d'onde (forme faite sur mesure, harmonique par harmonique). */
export const TABLE_SIZE = 4096;

/**
 * Oscillateur à phase libre. Forme naïve, plus une marche à bande limitée à chaque saut (front de la
 * scie, fronts de l'impulsion, remise à zéro par synchronisation), étalée sur les 8 échantillons d'avant
 * et d'après : la sortie a 8 échantillons de retard (0,2 ms). Le triangle est l'intégrale d'un carré
 * ainsi corrigé ; une forme sur mesure (`table`) est déjà à bande limitée.
 */
export class Oscillator {
  phase = Math.random();
  wave: OscWave = 'saw';
  /** Rapport cyclique de l'impulsion (0,02 à 0,98). */
  width = 0.5;
  /** Front de l'impulsion au pas précédent (le rapport cyclique peut bouger d'un pas à l'autre). */
  private lastEdge = 0.5;
  /** Forme sur mesure (une période, TABLE_SIZE points), pour `wave = 'table'`. */
  table: Float32Array | null = null;
  private readonly ring = new Float32Array(RING);
  /** Pas de phase de chaque échantillon, lu avec le même retard que la sortie (intégrale du triangle). */
  private readonly steps = new Float32Array(RING);
  private count = 0;
  private integral = 0;
  /** Coupe-continu du triangle : entrée et sortie précédentes. */
  private dcIn = 0;
  private dcOut = 0;
  /** Phase du premier échantillon : le triangle part de là quand il sort (ZERO échantillons plus tard). */
  private first = -1;
  /** Moment où la phase a bouclé au dernier échantillon (fraction d'échantillon), ou -1. */
  wrapped = -1;

  /** Valeur naïve (sans correction) à la phase `phase` ; carré pour le triangle (intégré ensuite). */
  private naive(phase: number): number {
    switch (this.wave) {
      case 'saw':
        return 2 * phase - 1;
      case 'pulse':
        return (phase < this.width ? 1 : -1) - (2 * this.width - 1);
      case 'triangle':
        return phase < 0.5 ? 1 : -1;
      case 'table': {
        const table = this.table;
        if (!table) return 0;
        const position = phase * TABLE_SIZE;
        const index = Math.floor(position);
        const next = table[(index + 1) & (TABLE_SIZE - 1)];
        const here = table[index & (TABLE_SIZE - 1)];
        return here + (next - here) * (position - index);
      }
      default:
        return Math.sin(2 * Math.PI * phase);
    }
  }

  /** Saut de hauteur `height` survenu `since` échantillon (0 à 1) avant l'échantillon en cours. */
  private jump(height: number, since: number): void {
    if (height === 0) return;
    for (let offset = -ZERO; offset <= ZERO; offset += 1) {
      const time = offset + since;
      if (time <= -ZERO || time >= ZERO) continue;
      this.ring[(this.count + offset) & (RING - 1)] += height * residual(time);
    }
  }

  /**
   * Avance d'un échantillon. `step` = fréquence / fréquence d'échantillonnage. `reset` : le maître
   * est repassé par zéro `reset` échantillon avant l'échantillon en cours (synchronisation dure),
   * ou -1. Rend la valeur ; `wrapped` garde le moment où la phase a bouclé (même convention), ou -1.
   * (Pas d'objet rendu : une allocation par échantillon réveille le ramasse-miettes dans le fil audio.)
   */
  tick(step: number, reset = -1): number {
    const jumps = this.wave === 'saw' || this.wave === 'pulse' || this.wave === 'triangle';
    const old = this.phase;
    let phase = old + step;
    let wrapped = -1;
    if (phase >= 1) {
      phase -= 1;
      wrapped = phase / step;
      if (this.wave === 'saw') this.jump(-2, wrapped);
      else if (this.wave === 'pulse' || this.wave === 'triangle') this.jump(2, wrapped);
    }
    const edge = this.wave === 'triangle' ? 0.5 : this.width;
    // Front descendant franchi ; le rapport cyclique qui bouge (PWM) déplace le front : on compare la phase
    // d'avant au front d'avant, et un front qui repasse devant la phase remonte la forme (marche aussi).
    if ((this.wave === 'pulse' || this.wave === 'triangle') && phase >= edge && (wrapped >= 0 || old < this.lastEdge)) {
      this.jump(-2, (phase - edge) / step);
    } else if (this.wave === 'pulse' && wrapped < 0 && old >= this.lastEdge && phase < edge) {
      this.jump(2, 0);
    }
    this.lastEdge = edge;
    if (reset >= 0) {
      // Le maître repasse par zéro : la forme repart de son début.
      const at = Math.max(0, phase - reset * step);
      if (jumps || this.wave === 'sine' || this.wave === 'table') this.jump(this.naive(0) - this.naive(at), reset);
      phase = reset * step;
    }
    this.phase = phase;
    if (this.first < 0) this.first = phase;
    const ring = this.ring;
    ring[this.count & (RING - 1)] += this.naive(phase);
    this.steps[this.count & (RING - 1)] = step;
    const slot = (this.count - ZERO) & (RING - 1);
    let value = ring[slot];
    ring[slot] = 0;
    this.count += 1;
    if (this.wave === 'triangle') {
      // Intégrale du carré, avec une très légère fuite (sous 5 Hz) pour ne pas dériver. Le pas est celui
      // de l'échantillon qui sort (retardé de ZERO) : sous FM, le pas du moment faussait l'intégrale.
      if (this.count === ZERO + 1) this.integral = this.first < 0.5 ? 4 * this.first - 1 : 3 - 4 * this.first;
      else this.integral = this.integral * (1 - 2e-4) + 4 * this.steps[slot] * value;
      // Sous FM, un front lissé sur 16 échantillons où le pas change ne s'intègre pas tout à fait à zéro :
      // un coupe-continu très bas (même constante que la fuite) retire le décalage qui s'accumule.
      const raw = this.count > ZERO ? this.integral : 0;
      this.dcOut = raw - this.dcIn + (1 - 2e-4) * this.dcOut;
      this.dcIn = raw;
      value = this.dcOut;
    }
    this.wrapped = wrapped;
    return value;
  }
}
