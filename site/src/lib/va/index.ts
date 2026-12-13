// Moteur analogique virtuel, côté page : charge le processeur (AudioWorklet) et pilote une voix.
// Le calcul est dans `dsp.ts` (oscillateurs à bande limitée, filtre en échelle, enveloppes analogiques).
// Le processeur se charge en tâche de fond dès que le contexte audio existe ; une voix créée avant
// la fin du chargement garde ses ordres et les applique dès qu'elle est prête.
import processorUrl from './processor.ts?worker&url';
import { TABLE_SIZE, type VaSettings } from './dsp';

export type { VaSettings, OscWave } from './dsp';
export { OPEN, DEFAULTS } from './dsp';

const loading = new WeakMap<BaseAudioContext, Promise<void>>();
const ready = new WeakSet<BaseAudioContext>();

/** Charge le processeur dans ce contexte audio (une fois). */
export function loadVa(ctx: BaseAudioContext): Promise<void> {
  let promise = loading.get(ctx);
  if (!promise) {
    promise = ctx.audioWorklet.addModule(processorUrl).then(() => {
      ready.add(ctx);
    });
    loading.set(ctx, promise);
  }
  return promise;
}

export type VaParam = 'frequency' | 'gate' | 'cutoff' | 'resonance' | 'interval';

/** Réglages qui sont aussi des paramètres audio du processeur. */
const LIVE = ['cutoff', 'resonance', 'interval'] as const;

/** Fait glisser `param` vers `value` à partir de `now`, en coupant ce qui était programmé après. */
function glideTo(param: AudioParam, value: number, now: number): void {
  if ('cancelAndHoldAtTime' in param) param.cancelAndHoldAtTime(now);
  else (param as AudioParam).cancelScheduledValues(now);
  try {
    param.setTargetAtTime(value, now, 0.01);
  } catch {
    // Navigateur sans cancelAndHoldAtTime : une courbe en cours garde la main jusqu'à sa fin.
  }
}

/**
 * Une période d'onde faite d'harmoniques (coefficients de Fourier : cosinus `real`, sinus `imag`,
 * index = rang), sans celles qui dépasseraient 45 % de la fréquence d'échantillonnage à `freq` hertz.
 * `normalize` : crête ramenée à 1 (comme une PeriodicWave du navigateur).
 */
export function waveTable(real: ArrayLike<number>, imag: ArrayLike<number>, freq: number, rate: number, normalize: boolean): Float32Array {
  const table = new Float32Array(TABLE_SIZE);
  const top = Math.min(Math.max(real.length, imag.length) - 1, Math.floor((0.45 * rate) / Math.max(freq, 1)));
  for (let rank = 1; rank <= top; rank += 1) {
    const cos = real[rank] ?? 0;
    const sin = imag[rank] ?? 0;
    if (!cos && !sin) continue;
    for (let index = 0; index < TABLE_SIZE; index += 1) {
      const angle = (2 * Math.PI * rank * index) / TABLE_SIZE;
      table[index] += cos * Math.cos(angle) + sin * Math.sin(angle);
    }
  }
  if (normalize) {
    let peak = 0;
    for (const value of table) peak = Math.max(peak, Math.abs(value));
    if (peak > 0) for (let index = 0; index < TABLE_SIZE; index += 1) table[index] /= peak;
  }
  return table;
}

/** Une voix : notes et porte programmées à l'échantillon près sur l'horloge audio. */
export class VaNode {
  /** Sortie de la voix (existe tout de suite, même si le processeur se charge encore). */
  readonly output: GainNode;
  private readonly ctx: BaseAudioContext;
  private node: AudioWorkletNode | null = null;
  private waiting: ((node: AudioWorkletNode) => void)[] = [];
  private ended = false;

  constructor(ctx: BaseAudioContext, settings: Partial<VaSettings>, output: AudioNode) {
    this.ctx = ctx;
    this.output = ctx.createGain();
    this.output.connect(output);
    this.send(settings);
    this.param('cutoff', (param) => (param.value = settings.cutoff ?? 2000));
    this.param('resonance', (param) => (param.value = settings.resonance ?? 0));
    this.param('interval', (param) => (param.value = settings.interval ?? 0));
    if (ready.has(ctx)) this.build();
    else void loadVa(ctx).then(() => this.build());
  }

  private build(): void {
    if (this.ended) return;
    const node = new AudioWorkletNode(this.ctx, 'va-voice', { numberOfInputs: 0, outputChannelCount: [1] });
    node.connect(this.output);
    this.node = node;
    for (const run of this.waiting) run(node);
    this.waiting = [];
  }

  private with(run: (node: AudioWorkletNode) => void): void {
    if (this.node) run(this.node);
    else this.waiting.push(run);
  }

  /** Agit sur un paramètre audio de la voix (tout de suite, ou dès qu'elle est prête). */
  param(name: VaParam, run: (param: AudioParam) => void): void {
    this.with((node) => {
      const param = node.parameters.get(name);
      if (param) run(param);
    });
  }

  /**
   * Règle la voix en direct, tout ce qu'on lui passe compris. Coupure, résonance et intervalle sont des
   * paramètres audio du processeur (le message seul ne les change pas) : ils glissent en 10 ms vers la
   * nouvelle valeur, et une courbe déjà programmée sur eux est coupée (le réglage gagne).
   */
  set(settings: Partial<VaSettings>): void {
    this.send(settings);
    for (const name of LIVE) {
      const value = settings[name];
      if (value !== undefined) this.param(name, (param) => glideTo(param, value, this.ctx.currentTime));
    }
  }

  private send(settings: Partial<VaSettings>): void {
    this.with((node) => node.port.postMessage({ type: 'set', settings }));
  }

  /** Forme sur mesure (voir `waveTable`). */
  table(table: Float32Array): void {
    this.with((node) => node.port.postMessage({ type: 'table', table }));
  }

  /** Note `freq` jouée de `at` à `at + length` secondes (porte ouverte puis fermée). */
  note(freq: number, at: number, length?: number): void {
    this.param('frequency', (param) => param.setValueAtTime(freq, at));
    this.param('gate', (param) => {
      param.setValueAtTime(1, at);
      if (length !== undefined) param.setValueAtTime(0, at + length);
    });
  }

  /** Ferme la porte maintenant (relâchement), puis libère le processeur `after` secondes plus tard. */
  end(after: number): void {
    const now = this.ctx.currentTime;
    this.param('gate', (param) => {
      param.cancelScheduledValues(now);
      param.setValueAtTime(0, now);
    });
    this.release(after);
  }

  /** Libère le processeur `after` secondes plus tard (la porte est déjà programmée). */
  release(after: number): void {
    // Le processeur finit par un fondu de 15 ms (une voix coupée net en plein son claque) : on ne
    // débranche qu'ensuite.
    const finish = () => {
      this.ended = true;
      this.node?.port.postMessage({ type: 'end' });
      const node = this.node;
      const unplug = () => {
        node?.disconnect();
        this.output.disconnect();
      };
      if (typeof window === 'undefined') unplug();
      else window.setTimeout(unplug, 60);
    };
    if (typeof window === 'undefined') finish();
    else window.setTimeout(finish, after * 1000);
  }
}
