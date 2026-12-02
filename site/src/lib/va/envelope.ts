// Enveloppes du moteur (charge de condensateur), sans rien du navigateur.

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

/**
 * Enveloppe à cinq étapes, quatre durées et trois niveaux (comme celle du Roland Alpha Juno, Synth
 * Secrets n° 8) : `[T1, L1, T2, L2, T3, L3, T4]`. Touche enfoncée : du niveau atteint à L1 en T1, puis à
 * L2 en T2, puis à L3 en T3, tenu tant que la touche reste enfoncée ; relâchée : du niveau atteint à 0
 * en T4. Segments en ligne droite, temps en secondes, niveaux de 0 à 1.
 */
export type Stages = [number, number, number, number, number, number, number];

export class StageEnvelope {
  level = 0;
  /** 'attack' pendant les trois premiers segments, 'decay' sur le niveau tenu (même sens qu'`Envelope`). */
  stage: Stage = 'idle';
  private readonly step: number;
  private segment = 0;
  private from = 0;
  private elapsed = 0;

  constructor(rate: number) {
    this.step = 1 / rate;
  }

  gate(on: boolean): void {
    if (on) {
      this.stage = 'attack';
      this.segment = 0;
    } else if (this.stage !== 'idle') {
      this.stage = 'release';
    } else {
      return;
    }
    this.from = this.level;
    this.elapsed = 0;
  }

  next(stages: Stages): number {
    if (this.stage === 'release') {
      this.elapsed += this.step;
      const duration = Math.max(stages[6], this.step);
      this.level = this.from * Math.max(0, 1 - this.elapsed / duration);
      if (this.elapsed >= duration) {
        this.level = 0;
        this.stage = 'idle';
      }
    } else if (this.stage === 'attack') {
      // Segment en cours ; un segment de durée nulle passe directement à son niveau.
      while (this.segment < 3) {
        const duration = stages[this.segment * 2];
        const target = stages[this.segment * 2 + 1];
        if (this.elapsed + this.step < duration) {
          this.elapsed += this.step;
          this.level = this.from + ((target - this.from) * this.elapsed) / duration;
          return this.level;
        }
        this.level = target;
        this.from = target;
        this.elapsed = 0;
        this.segment += 1;
        if (duration > 0) return this.level;
      }
      this.stage = 'decay';
    }
    return this.level;
  }
}
