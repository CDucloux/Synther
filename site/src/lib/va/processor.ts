// Processeur audio (AudioWorklet) d'une voix du moteur analogique virtuel (`dsp.ts`).
// Ce qui doit tomber pile à l'échantillon (note, porte, coupure, écart du second oscillateur) passe
// par des paramètres audio programmables ; le reste du patch arrive par message. La porte porte aussi les
// déclenchements : touche enfoncée alors que la porte est déjà ouverte = valeur ouverte différente (1 ↔ 0,9).
import { VaVoice, type VaSettings } from './dsp';

declare const sampleRate: number;
declare function registerProcessor(name: string, processor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

type Message = { type: 'set'; settings: Partial<VaSettings> } | { type: 'table'; table: Float32Array } | { type: 'end' };

class VaProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'frequency', defaultValue: 110, minValue: 1, maxValue: 20000, automationRate: 'a-rate' },
      { name: 'gate', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'a-rate' },
      { name: 'cutoff', defaultValue: 2000, minValue: 10, maxValue: 22000, automationRate: 'a-rate' },
      { name: 'resonance', defaultValue: 0, minValue: 0, maxValue: 1.2, automationRate: 'k-rate' },
      { name: 'interval', defaultValue: 0, minValue: -48, maxValue: 48, automationRate: 'k-rate' },
    ];
  }

  private readonly voice = new VaVoice(sampleRate);
  private ended = false;
  /** Fondu de sortie demandé par `end` (1 → 0), ou -1 : couper net une voix qui sonne encore claque. */
  private fade = -1;
  private readonly fadeStep = 1 / (0.015 * sampleRate);
  /** Dernière valeur de la porte : passer d'une valeur ouverte à une autre (1 et 0,9) = déclenchement. */
  private lastGate = 0;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<Message>) => {
      const message = event.data;
      if (message.type === 'end') {
        if (this.voice.silent) this.ended = true;
        else if (this.fade < 0) this.fade = 1;
      }
      else if (message.type === 'table') this.voice.setTable(message.table);
      else Object.assign(this.voice.settings, message.settings);
    };
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean {
    if (this.ended) return false;
    const out = outputs[0][0];
    const { frequency, gate, cutoff, resonance, interval } = parameters;
    const voice = this.voice;
    voice.settings.resonance = resonance[0];
    voice.settings.interval = interval[0];
    for (let index = 0; index < out.length; index += 1) {
      voice.target = frequency.length > 1 ? frequency[index] : frequency[0];
      const level = gate.length > 1 ? gate[index] : gate[0];
      if (level > 0.5 && this.lastGate > 0.5 && level !== this.lastGate) voice.retrigger();
      this.lastGate = level;
      voice.gate(level > 0.5);
      voice.settings.cutoff = cutoff.length > 1 ? cutoff[index] : cutoff[0];
      // Porte fermée et volume à zéro : rien à calculer (une nappe garde des voix en attente de libération).
      let sample = level <= 0.5 && voice.silent ? 0 : voice.next();
      if (this.fade >= 0) {
        sample *= this.fade;
        this.fade -= this.fadeStep;
        if (this.fade <= 0) {
          out.fill(0, index);
          this.ended = true;
          return false;
        }
      }
      out[index] = sample;
    }
    return true;
  }
}

registerProcessor('va-voice', VaProcessor);
