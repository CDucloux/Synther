// Diviseur d'octave analogique (type OC-2), calculé dans le fil audio. D'après Phil Walsh (Workbench, IM&RW,
// avril 1985) : le signal est filtré (moins d'harmoniques), un trigger de Schmitt le change en créneau, une
// bascule ne change d'état qu'aux fronts montants (fréquence divisée par deux), une seconde bascule divise
// encore (deux octaves). Le créneau suit le volume de la note. Il ne sait suivre qu'une note à la fois : sur
// un accord ou quand l'harmonique 2 domine, il se trompe, comme le vrai.
declare const sampleRate: number;
declare function registerProcessor(name: string, processor: unknown): void;
declare class AudioWorkletProcessor {
  constructor();
}

class OctaveDivider extends AudioWorkletProcessor {
  private low1 = 0;
  private low2 = 0;
  private envelope = 0;
  private high = false;
  private first = false;
  private second = false;
  private readonly smooth = 1 - Math.exp((-2 * Math.PI * 350) / sampleRate);
  private readonly rise = 1 - Math.exp(-1 / (0.004 * sampleRate));
  private readonly fall = 1 - Math.exp(-1 / (0.08 * sampleRate));

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    const [down1, down2] = outputs[0];
    if (!input) return true;
    for (let index = 0; index < input.length; index++) {
      const sample = input[index];
      const level = Math.abs(sample);
      this.envelope += (level > this.envelope ? this.rise : this.fall) * (level - this.envelope);
      this.low1 += this.smooth * (sample - this.low1);
      this.low2 += this.smooth * (this.low1 - this.low2);
      const threshold = 0.2 * this.envelope;
      if (!this.high && this.low2 > threshold) {
        this.high = true;
        this.first = !this.first;
        if (this.first) this.second = !this.second;
      } else if (this.high && this.low2 < -threshold) {
        this.high = false;
      }
      const gate = this.envelope > 0.004 ? this.envelope : 0;
      down1[index] = (this.first ? 1 : -1) * gate;
      down2[index] = (this.second ? 1 : -1) * gate;
    }
    return true;
  }
}

registerProcessor('octave-divider', OctaveDivider);
