// Moteur de synthé « analogique virtuel » : le calcul, échantillon par échantillon, sans rien du
// navigateur (le même code tourne dans l'AudioWorklet et dans les tests sous Node).
// Références :
// - Oscillateurs sans repliement : chaque saut de la forme d'onde est remplacé par une marche à bande
//   limitée (« BLEP », Stilson et Smith, « Alias-Free Digital Synthesis of Classic Analog Waveforms »,
//   ICMC 1996 ; Välimäki et Huovilainen, Computer Music Journal 30(2), 2006), ici une marche tirée d'un
//   sinus cardinal fenêtré sur 16 échantillons : presque aussi propre qu'une onde calculée harmonique par
//   harmonique, mais elle garde la synchronisation dure.
// - Filtre en échelle : structure « sans retard dans la boucle » de Zavalishin, The Art of VA Filter
//   Design (Native Instruments, 2018), et saturation de l'entrée d'après Huovilainen, « Non-Linear
//   Digital Implementation of the Moog Ladder Filter », DAFx 2004.
// - Enveloppes en charge de condensateur (courbes exponentielles, attaque qui vise au-delà de 1).

/** Saturation douce, proche de la tangente hyperbolique (approximation de Padé, bornée à ±1). */
export function softTanh(value: number): number {
  if (value > 3) return 1;
  if (value < -3) return -1;
  const square = value * value;
  return (value * (27 + square)) / (27 + 9 * square);
}

/** Nombre d'étages du filtre en sortie : 6 dB/octave chacun. */
export type Poles = 1 | 2 | 3 | 4;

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
  /** Forme sur mesure (une période, TABLE_SIZE points), pour `wave = 'table'`. */
  table: Float32Array | null = null;
  private readonly ring = new Float32Array(RING);
  private count = 0;
  private integral = 0;
  /** Phase du premier échantillon : le triangle part de là quand il sort (ZERO échantillons plus tard). */
  private first = -1;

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
   * ou -1. `wrapped` : moment où la phase a bouclé (même convention), ou -1.
   */
  tick(step: number, reset = -1): { value: number; wrapped: number } {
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
    if ((this.wave === 'pulse' || this.wave === 'triangle') && phase >= edge && (wrapped >= 0 || old < edge)) {
      this.jump(-2, (phase - edge) / step);
    }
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
    const slot = (this.count - ZERO) & (RING - 1);
    let value = ring[slot];
    ring[slot] = 0;
    this.count += 1;
    if (this.wave === 'triangle') {
      // Intégrale du carré, avec une très légère fuite (sous 5 Hz) pour ne pas dériver.
      if (this.count === ZERO + 1) this.integral = this.first < 0.5 ? 4 * this.first - 1 : 3 - 4 * this.first;
      else this.integral = this.integral * (1 - 2e-4) + 4 * step * value;
      value = this.count > ZERO ? this.integral : 0;
    }
    return { value, wrapped };
  }
}

/**
 * Filtre passe-bas en échelle (Moog) : quatre étages à un pôle en série, retour de la sortie vers
 * l'entrée. Structure « sans retard dans la boucle » (TPT) de Zavalishin (The Art of VA Filter Design,
 * chapitre sur le ladder) : coupure juste sur tout le registre, auto-oscillation dès une résonance de 1
 * quelle que soit la coupure. L'entrée de la boucle sature (tangente hyperbolique, comme la paire de
 * transistors du bas de l'échelle, Huovilainen, DAFx 2004) : elle borne le sifflement et donne le
 * grain quand on pousse le niveau. Le grave baisse quand la résonance monte, comme sur l'original.
 * Calcul à fréquence double contre le repliement de la saturation.
 */
/**
 * Réponse prise sur l'échelle en mélangeant les sorties des étages (comme le Messenger, manuel p. 16) :
 * passe-bas (sortie de l'étage `poles`), passe-haut 2 pôles (u − 2y1 + y2, soit (1 − G)²), passe-bande
 * 4 pôles (4 (y2 − 2y3 + y4), soit 4 G²(1 − G)², gain 1 au sommet sans résonance).
 */
export type FilterMode = 'lowpass' | 'highpass' | 'bandpass';

export class Ladder {
  private readonly rate: number;
  private readonly state = [0, 0, 0, 0];
  private readonly gains = [0, 0, 0, 0];
  private readonly keeps = [0, 0, 0, 0];
  /** Entrée saturée de l'échelle puis sortie de chaque étage. */
  private readonly taps = [0, 0, 0, 0, 0];
  private input = 0;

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
    const fast = 2 * this.rate;
    const top = 0.45 * this.rate;
    const gains = this.gains;
    const keeps = this.keeps;
    for (let index = 0; index < 4; index += 1) {
      const stageCutoff = spread ? cutoff * Math.pow(2, spread * 2 * (index - 1.5)) : cutoff;
      const warped = Math.tan((Math.PI * Math.min(stageCutoff, top)) / fast);
      gains[index] = warped / (1 + warped);
      keeps[index] = 1 / (1 + warped);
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

export type Stage = 'idle' | 'attack' | 'decay' | 'release';

/**
 * Enveloppe ADSR en charge de condensateur : l'attaque vise 1,3 et s'arrête à 1 (montée qui
 * ralentit à peine), déclin et relâchement en exponentielle. Temps en secondes (98 % du chemin).
 */
export class Envelope {
  level = 0;
  stage: Stage = 'idle';
  private readonly rate: number;

  constructor(rate: number) {
    this.rate = rate;
  }

  gate(on: boolean): void {
    if (on) this.stage = 'attack';
    else if (this.stage !== 'idle') this.stage = 'release';
  }

  private coef(seconds: number, curve: number): number {
    return 1 - Math.exp(-curve / Math.max(1, seconds * this.rate));
  }

  /** Attaque en ligne droite (comme le dessin des leçons sur l'enveloppe) au lieu de la charge de condensateur. */
  linear = false;

  next(attack: number, decay: number, sustain: number, release: number): number {
    switch (this.stage) {
      case 'attack':
        if (this.linear) this.level += 1 / Math.max(1, attack * this.rate);
        else this.level += (1.3 - this.level) * this.coef(attack, 1.466);
        if (this.level >= 1) {
          this.level = 1;
          this.stage = 'decay';
        }
        break;
      case 'decay':
        this.level += (sustain - this.level) * this.coef(decay, 4);
        break;
      case 'release':
        this.level += -this.level * this.coef(release, 4);
        if (this.level < 1e-5) {
          this.level = 0;
          this.stage = 'idle';
        }
        break;
      default:
        break;
    }
    return this.level;
  }
}

/** Dérive lente de la hauteur (en cents) : une cible au hasard toutes les secondes environ, rejointe en douceur. */
export class Drift {
  private value = (Math.random() * 2 - 1) * 1.5;
  private target = 0;
  private count = 0;
  private readonly rate: number;

  constructor(rate: number) {
    this.rate = rate;
  }

  next(): number {
    if (this.count <= 0) {
      this.target = (Math.random() * 2 - 1) * 3;
      this.count = Math.floor(this.rate * (0.6 + Math.random()));
    }
    this.count -= 1;
    this.value += (this.target - this.value) * (2 / this.rate);
    return this.value;
  }
}

/** Réglages d'une voix (ce que l'on tourne sur la façade). */
export interface VaSettings {
  wave1: OscWave;
  wave2: OscWave;
  /** Niveaux du mélangeur, 0 à 1. */
  osc1: number;
  osc2: number;
  noise: number;
  /** Écart du second oscillateur, en demi-tons (décimales = désaccord fin), plus `detuneHz` hertz. */
  interval: number;
  detuneHz: number;
  /** Second oscillateur synchronisé sur le premier (synchronisation dure). */
  sync: boolean;
  width: number;
  /** Coupure ; à 20 kHz ou plus sans résonance, le filtre est retiré du circuit (son pur). */
  cutoff: number;
  resonance: number;
  poles: Poles;
  /** Écart entre les coupures des étages (0 = étages identiques). */
  spread: number;
  /** Passe-bas (pente `poles`), passe-haut 2 pôles ou passe-bande 4 pôles. */
  mode: FilterMode;
  /** Profondeur de l'enveloppe de filtre, en octaves. */
  envAmount: number;
  /** Suivi du clavier par la coupure, 0 à 1. */
  keyTrack: number;
  /** Niveau d'entrée dans le filtre (saturation). */
  drive: number;
  /** Glissé entre deux notes, en secondes. */
  glide: number;
  level: number;
  amp: [number, number, number, number];
  filter: [number, number, number, number];
  /** Attaques en ligne droite (enveloppes dessinées dans les leçons). */
  linearAttack: boolean;
  /** Un redéclenchement remet les enveloppes à zéro avant l'attaque (au lieu de repartir du niveau atteint). */
  resetOnTrigger: boolean;
  /** LFO sinusoïdal : vitesse (Hz) et profondeurs vers le volume (0 à 1), la coupure (octaves), la hauteur (demi-tons). */
  lfoRate: number;
  lfoAmp: number;
  lfoCutoff: number;
  lfoPitch: number;
}

export const DEFAULTS: VaSettings = {
  wave1: 'saw',
  wave2: 'saw',
  osc1: 1,
  osc2: 0,
  noise: 0,
  interval: 0,
  detuneHz: 0,
  sync: false,
  width: 0.5,
  cutoff: 2000,
  resonance: 0,
  poles: 4,
  spread: 0,
  mode: 'lowpass',
  envAmount: 0,
  keyTrack: 0,
  drive: 1,
  glide: 0,
  level: 0.5,
  amp: [0.003, 0.2, 1, 0.08],
  filter: [0.003, 0.3, 0, 0.1],
  linearAttack: false,
  resetOnTrigger: false,
  lfoRate: 0,
  lfoAmp: 0,
  lfoCutoff: 0,
  lfoPitch: 0,
};

/** Coupure au-delà de laquelle (sans résonance) le filtre est retiré du circuit. */
export const OPEN = 20000;

/** Une voix complète : deux oscillateurs et du bruit, mélangeur, filtre en échelle, amplificateur, LFO. */
export class VaVoice {
  settings: VaSettings = { ...DEFAULTS, amp: [...DEFAULTS.amp], filter: [...DEFAULTS.filter] };
  /** Fréquence visée (la note jouée) et fréquence actuelle (qui glisse vers elle). */
  target = 110;
  private freq = 110;
  private readonly rate: number;
  private readonly one = new Oscillator();
  private readonly two = new Oscillator();
  private readonly ladder: Ladder;
  readonly ampEnv: Envelope;
  private readonly filterEnv: Envelope;
  private readonly drift1: Drift;
  private readonly drift2: Drift;
  private lfoPhase = 0;
  private gated = false;
  private started = false;

  constructor(rate: number) {
    this.rate = rate;
    this.ladder = new Ladder(rate);
    this.ampEnv = new Envelope(rate);
    this.filterEnv = new Envelope(rate);
    this.drift1 = new Drift(rate);
    this.drift2 = new Drift(rate);
  }

  /** Forme sur mesure (une période, TABLE_SIZE points) pour les deux oscillateurs ; ils partent de la phase 0. */
  setTable(table: Float32Array): void {
    if (!this.one.table) {
      this.one.phase = 0;
      this.two.phase = 0;
    }
    this.one.table = table;
    this.two.table = table;
  }

  /** Porte (touche enfoncée ou non) ; une nouvelle note repart du niveau atteint, comme en analogique. */
  gate(on: boolean): void {
    if (on === this.gated) return;
    this.gated = on;
    if (on && !this.started) {
      this.freq = this.target;
      this.started = true;
    }
    this.ampEnv.gate(on);
    this.filterEnv.gate(on);
  }

  /**
   * Déclenchement (trigger) sans que la porte se ferme : les enveloppes repartent en attaque, du niveau
   * atteint ou de zéro (`resetOnTrigger`). Porte fermée : sans effet (l'ouverture déclenche déjà).
   */
  retrigger(): void {
    if (!this.gated) return;
    for (const envelope of [this.ampEnv, this.filterEnv]) {
      if (this.settings.resetOnTrigger) envelope.level = 0;
      envelope.gate(true);
    }
  }

  get silent(): boolean {
    return this.ampEnv.stage === 'idle';
  }

  next(): number {
    const set = this.settings;
    const glide = set.glide > 0 ? 1 - Math.exp(-4 / (set.glide * this.rate)) : 1;
    this.freq += (this.target - this.freq) * glide;
    let lfo = 0;
    if (set.lfoRate > 0) {
      this.lfoPhase = (this.lfoPhase + set.lfoRate / this.rate) % 1;
      lfo = Math.sin(2 * Math.PI * this.lfoPhase);
    }
    const base = set.lfoPitch ? this.freq * Math.pow(2, (set.lfoPitch * lfo) / 12) : this.freq;
    const pitch1 = base * Math.pow(2, this.drift1.next() / 1200);
    const pitch2 = (base * Math.pow(2, set.interval / 12) + set.detuneHz) * Math.pow(2, this.drift2.next() / 1200);
    this.one.wave = set.wave1;
    this.two.wave = set.wave2;
    this.one.width = set.width;
    this.two.width = set.width;
    const first = this.one.tick(pitch1 / this.rate);
    const second = set.osc2 > 0 || set.sync ? this.two.tick(pitch2 / this.rate, set.sync ? first.wrapped : -1).value : 0;
    let mix = set.osc1 * first.value + set.osc2 * second;
    if (set.noise > 0) mix += set.noise * (Math.random() * 2 - 1);
    this.ampEnv.linear = set.linearAttack;
    this.filterEnv.linear = set.linearAttack;
    const [fa, fd, fs, fr] = set.filter;
    const sweep = this.filterEnv.next(fa, fd, fs, fr);
    let out = mix;
    if (set.cutoff < OPEN || set.resonance > 0 || set.envAmount !== 0 || set.mode !== 'lowpass') {
      const track = set.keyTrack * Math.log2(this.freq / 261.63);
      const octaves = set.envAmount * sweep + track + set.lfoCutoff * lfo;
      const cutoff = Math.min(0.45 * this.rate, Math.max(20, set.cutoff * Math.pow(2, octaves)));
      // Un souffle infime (−130 dB) : sans entrée, le filtre poussé au bout peut quand même partir seul.
      const input = mix * 0.5 * set.drive + (Math.random() - 0.5) * 6e-7;
      out = this.ladder.process(input, cutoff, set.resonance, set.poles, set.spread, set.mode) / Math.max(0.25, 0.5 * set.drive);
    }
    const [aa, ad, as, ar] = set.amp;
    let gain = this.ampEnv.next(aa, ad, as, ar) * set.level;
    if (set.lfoAmp) gain *= 1 - set.lfoAmp * (0.5 - 0.5 * lfo);
    return out * gain;
  }
}
