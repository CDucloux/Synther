// Synchro d'oscillateurs : le second oscillateur (esclave, scie) repart à zéro à chaque cycle du premier
// (maître). La hauteur entendue reste celle du maître ; l'écart de l'esclave ne change plus que le timbre,
// avec un pic de formant qui suit sa fréquence. D'où le lead sync : on balaie l'esclave à chaque note
// (ici une enveloppe qui part deux octaves au-dessus et redescend), le timbre « parle ».
// Le maître ne sonne pas : on n'entend que l'esclave, comme sur un Prophet-5 en lead sync.
// Synchro, écart et balayage agissent en direct.

import { audioContext, VaNode } from './audio';
import { roomOutput } from './room';
import { midiHz, StepPlayer, type Step } from './stepper';

export interface SyncSettings {
  sync: boolean;
  /** Écart de l'esclave au-dessus du maître, en demi-tons (0 à 24). */
  slave: number;
  /** Balayage de l'écart à chaque note. */
  sweep: boolean;
}

/** Étendue du balayage, en demi-tons, et sa constante de temps. */
export const SWEEP_RANGE = 24;
export const SWEEP_TIME = 0.18;

/** Riff original : [note MIDI, durée en croches]. */
const RIFF: [number, number][] = [
  [57, 2],
  [57, 1],
  [60, 1],
  [62, 2],
  [64, 2],
  [57, 2],
  [57, 1],
  [55, 1],
  [57, 4],
];

export const SYNC_EIGHTH = 0.2;

function patch(settings: SyncSettings) {
  return {
    wave1: 'saw' as const,
    wave2: 'saw' as const,
    osc1: 0,
    osc2: 1,
    sync: settings.sync,
    cutoff: 6000,
    resonance: 0,
    keyTrack: 0.5,
    envAmount: 0,
    amp: [0.004, 0.3, 0.8, 0.12] as [number, number, number, number],
    level: 0.2,
  };
}

/** Le riff, en boucle (carte) ou `count` notes (test). */
export class SyncLead {
  private readonly va: VaNode;
  private readonly player: StepPlayer;
  private settings: SyncSettings;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, settings: SyncSettings, loop: boolean, count = RIFF.length) {
    this.settings = settings;
    this.va = new VaNode(ctx, { ...patch(settings), interval: settings.slave }, roomOutput(ctx));
    const line: Step[] = RIFF.slice(0, count).map(([midi, length]) => ({ freq: midiHz(midi), length }));
    this.player = new StepPlayer(ctx, this.va, line, {
      step: () => SYNC_EIGHTH,
      gate: () => 0.85,
      loop,
      onStep: (_step, _index, at) => {
        const slave = this.settings.slave;
        const sweep = this.settings.sweep;
        this.va.param('interval', (param) => {
          param.cancelScheduledValues(at);
          if (sweep) {
            param.setValueAtTime(slave + SWEEP_RANGE, at);
            param.setTargetAtTime(slave, at, SWEEP_TIME);
          } else {
            param.setValueAtTime(slave, at);
          }
        });
      },
    });
    this.player.onEnd = () => this.onEnd?.();
  }

  get step(): number {
    return this.player.playing;
  }

  set(settings: SyncSettings): void {
    const moved = settings.slave !== this.settings.slave || settings.sweep !== this.settings.sweep;
    this.settings = settings;
    this.va.set(patch(settings));
    if (moved && !settings.sweep) {
      this.va.param('interval', (param) => {
        param.cancelScheduledValues(0);
        param.value = settings.slave;
      });
    }
  }

  stop(): void {
    this.player.stop();
  }
}

export function playSync(settings: SyncSettings): SyncLead | null {
  const ctx = audioContext();
  return ctx ? new SyncLead(ctx, settings, true) : null;
}

/** Test d'oreille : quatre notes avec chaque réglage. */
export function playSyncs(list: SyncSettings[], seconds: number): { stop: () => void } | null {
  const ctx = audioContext();
  if (!ctx) return null;
  let current: SyncLead | null = null;
  const timers = list.map((settings, index) =>
    window.setTimeout(() => {
      current?.stop();
      current = new SyncLead(ctx, settings, false, 4);
    }, index * seconds * 1000),
  );
  return {
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      current?.stop();
    },
  };
}

/** Forme d'onde de l'esclave sur deux cycles du maître (pour le tracé) : `phase` du maître de 0 à 2. */
export function syncedSaw(phase: number, ratio: number, sync: boolean): number {
  const slave = sync ? (ratio * (phase % 1)) % 1 : (ratio * phase) % 1;
  return 2 * slave - 1;
}
