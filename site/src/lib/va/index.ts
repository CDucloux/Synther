// Moteur analogique virtuel, côté page : charge le processeur (AudioWorklet) et pilote une voix.
// Le calcul est dans `dsp.ts` (oscillateurs anti-repliement, filtre en échelle, enveloppes analogiques).
import processorUrl from './processor.ts?worker&url';
import type { VaSettings } from './dsp';

export type { VaSettings, OscWave } from './dsp';

const loading = new WeakMap<BaseAudioContext, Promise<void>>();

/** Charge le processeur dans ce contexte audio (une fois). */
export function loadVa(ctx: BaseAudioContext): Promise<void> {
  let promise = loading.get(ctx);
  if (!promise) {
    promise = ctx.audioWorklet.addModule(processorUrl);
    loading.set(ctx, promise);
  }
  return promise;
}

/** Une voix : notes et porte programmées à l'échantillon près sur l'horloge audio. */
export class VaNode {
  readonly node: AudioWorkletNode;
  private readonly ctx: BaseAudioContext;

  /** Le processeur doit être chargé (`loadVa`). */
  constructor(ctx: BaseAudioContext, settings: Partial<VaSettings>, output: AudioNode) {
    this.ctx = ctx;
    this.node = new AudioWorkletNode(ctx, 'va-voice', { numberOfInputs: 0, outputChannelCount: [1] });
    this.set(settings);
    if (settings.cutoff !== undefined) this.param('cutoff').value = settings.cutoff;
    if (settings.resonance !== undefined) this.param('resonance').value = settings.resonance;
    if (settings.interval !== undefined) this.param('interval').value = settings.interval;
    this.node.connect(output);
  }

  param(name: 'frequency' | 'gate' | 'cutoff' | 'resonance' | 'interval'): AudioParam {
    const param = this.node.parameters.get(name);
    if (!param) throw new Error(name);
    return param;
  }

  set(settings: Partial<VaSettings>): void {
    this.node.port.postMessage({ type: 'set', settings });
  }

  /** Note `freq` jouée de `at` à `at + length` secondes (porte ouverte puis fermée). */
  note(freq: number, at: number, length: number): void {
    this.param('frequency').setValueAtTime(freq, at);
    this.param('gate').setValueAtTime(1, at);
    this.param('gate').setValueAtTime(0, at + length);
  }

  /** Coupe la voix à `at` (porte fermée), puis libère le processeur après le relâchement. */
  end(after: number): void {
    const at = this.ctx.currentTime;
    this.param('gate').cancelScheduledValues(at);
    this.param('gate').setValueAtTime(0, at);
    window.setTimeout(() => {
      this.node.port.postMessage({ type: 'end' });
      this.node.disconnect();
    }, after * 1000);
  }
}
