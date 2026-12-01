// Moteur de synthé « analogique virtuel » : le calcul, échantillon par échantillon, sans rien du
// navigateur (le même code tourne dans l'AudioWorklet et dans les tests sous Node).
// Références :
// - Oscillateurs sans repliement par correction des sauts (« polyBLEP ») : Välimäki et Huovilainen,
//   « Oscillator and Filter Algorithms for Virtual Analog Synthesis », Computer Music Journal 30(2), 2006.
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

export type OscWave = 'saw' | 'pulse' | 'triangle' | 'sine';

/**
 * Oscillateur à phase libre. Forme naïve, plus une correction de chaque saut (front de la scie,
 * fronts de l'impulsion, remise à zéro par synchronisation) répartie sur l'échantillon d'avant et
 * celui d'après : la sortie a donc un échantillon de retard, mais presque plus de repliement.
 */
export class Oscillator {
  phase = Math.random();
  wave: OscWave = 'saw';
  /** Rapport cyclique de l'impulsion (0,02 à 0,98). */
  width = 0.5;
  private held = 0;

  /** Valeur naïve (sans correction) à la phase `phase`. */
  private naive(phase: number): number {
    switch (this.wave) {
      case 'saw':
        return 2 * phase - 1;
      case 'pulse':
        return phase < this.width ? 1 : -1;
      case 'triangle':
        return phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
      default:
        return Math.sin(2 * Math.PI * phase);
    }
  }

  /**
   * Saut de hauteur `height` survenu `since` échantillon (0 à 1) avant l'échantillon en cours :
   * correction sur l'échantillon d'avant (`held`) et sur celui en cours (renvoyée).
   */
  private jump(height: number, since: number): number {
    const half = height / 2;
    this.held += half * since * since;
    return half * (2 * since - since * since - 1);
  }

  /**
   * Avance d'un échantillon. `step` = fréquence / fréquence d'échantillonnage. `reset` : le maître
   * est repassé par zéro `reset` échantillon avant l'échantillon en cours (synchronisation dure),
   * ou -1. Renvoie la valeur de l'échantillon précédent, corrigée ; `wrapped` dit si la phase a bouclé.
   */
  tick(step: number, reset = -1): { value: number; wrapped: number } {
    const old = this.phase;
    let phase = old + step;
    let current = 0;
    let wrapped = -1;
    if (phase >= 1) {
      phase -= 1;
      wrapped = phase / step;
      if (this.wave === 'saw') current += this.jump(-2, wrapped);
      else if (this.wave === 'pulse') current += this.jump(2, wrapped);
    }
    if (this.wave === 'pulse' && phase >= this.width && (wrapped >= 0 || old < this.width)) {
      current += this.jump(-2, (phase - this.width) / step);
    }
    if (reset >= 0 && this.wave !== 'sine') {
      // Phase au moment où le maître repasse par zéro : la forme repart de son début.
      const at = Math.max(0, phase - reset * step);
      current += this.jump(this.naive(0) - this.naive(at), reset);
      phase = reset * step;
    }
    this.phase = phase;
    // Le triangle et la sinusoïde n'ont pas de saut (seulement des coudes) : pas de correction.
    const value = this.naive(phase) + current;
    const out = this.held;
    this.held = value;
    return { value: out, wrapped };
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
export class Ladder {
  private readonly rate: number;
  private readonly state = [0, 0, 0, 0];
  private input = 0;

  constructor(rate: number) {
    this.rate = rate;
  }

  /**
   * Un échantillon. `cutoff` en hertz, `resonance` de 0 à 1,1 (1 = début de l'auto-oscillation),
   * `poles` : sortie après 2 étages (12 dB/octave) ou 4 (24 dB/octave).
   */
  process(sample: number, cutoff: number, resonance: number, poles: 2 | 4): number {
    const fast = 2 * this.rate;
    const warped = Math.tan((Math.PI * Math.min(cutoff, 0.45 * this.rate)) / fast);
    const gain = warped / (1 + warped);
    const keep = 1 / (1 + warped);
    const feedback = 4 * resonance;
    const state = this.state;
    let out = 0;
    for (let pass = 0; pass < 2; pass += 1) {
      const x = pass === 0 ? 0.5 * (this.input + sample) : sample;
      // Sortie prévue d'après l'état (solution linéaire de la boucle), puis entrée saturée.
      const g2 = gain * gain;
      const free = g2 * gain * keep * state[0] + g2 * keep * state[1] + gain * keep * state[2] + keep * state[3];
      const g4 = g2 * g2;
      const predicted = (g4 * x + free) / (1 + feedback * g4);
      let stage = softTanh(x - feedback * predicted);
      let second = 0;
      for (let index = 0; index < 4; index += 1) {
        const v = (stage - state[index]) * gain;
        const y = v + state[index];
        state[index] = y + v;
        stage = y;
        if (index === 1) second = y;
      }
      out += poles === 4 ? stage : second;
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

  next(attack: number, decay: number, sustain: number, release: number): number {
    switch (this.stage) {
      case 'attack':
        this.level += (1.3 - this.level) * this.coef(attack, 1.466);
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
  /** Écart du second oscillateur, en demi-tons (décimales = désaccord fin). */
  interval: number;
  /** Second oscillateur synchronisé sur le premier (synchronisation dure). */
  sync: boolean;
  width: number;
  cutoff: number;
  resonance: number;
  poles: 2 | 4;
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
}

export const DEFAULTS: VaSettings = {
  wave1: 'saw',
  wave2: 'saw',
  osc1: 1,
  osc2: 0,
  noise: 0,
  interval: 0,
  sync: false,
  width: 0.5,
  cutoff: 2000,
  resonance: 0,
  poles: 4,
  envAmount: 0,
  keyTrack: 0,
  drive: 1,
  glide: 0,
  level: 0.5,
  amp: [0.003, 0.2, 1, 0.08],
  filter: [0.003, 0.3, 0, 0.1],
};

/** Une voix complète : deux oscillateurs et du bruit, mélangeur, filtre en échelle, amplificateur. */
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

  get silent(): boolean {
    return this.ampEnv.stage === 'idle';
  }

  next(): number {
    const set = this.settings;
    const glide = set.glide > 0 ? 1 - Math.exp(-4 / (set.glide * this.rate)) : 1;
    this.freq += (this.target - this.freq) * glide;
    const pitch1 = this.freq * Math.pow(2, this.drift1.next() / 1200);
    const pitch2 = this.freq * Math.pow(2, (set.interval * 100 + this.drift2.next()) / 1200);
    this.one.wave = set.wave1;
    this.two.wave = set.wave2;
    this.one.width = set.width;
    this.two.width = set.width;
    const first = this.one.tick(pitch1 / this.rate);
    const second = this.two.tick(pitch2 / this.rate, set.sync ? first.wrapped : -1);
    let mix = set.osc1 * first.value + set.osc2 * second.value;
    if (set.noise > 0) mix += set.noise * (Math.random() * 2 - 1);
    const [fa, fd, fs, fr] = set.filter;
    const sweep = this.filterEnv.next(fa, fd, fs, fr);
    const track = set.keyTrack * Math.log2(this.freq / 261.63);
    const cutoff = Math.min(0.45 * this.rate, Math.max(20, set.cutoff * Math.pow(2, set.envAmount * sweep + track)));
    const filtered = this.ladder.process(mix * 0.5 * set.drive, cutoff, set.resonance, set.poles);
    const [aa, ad, as, ar] = set.amp;
    return (filtered / Math.max(0.25, 0.5 * set.drive)) * this.ampEnv.next(aa, ad, as, ar) * set.level;
  }
}
