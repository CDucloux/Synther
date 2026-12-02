// Piano échantillonné (`../piano.ts`) : préchargement et note tenue au clavier.

import { loadPiano, PIANO, PianoNote, preloadPianoSamples } from '../piano';
import { audioContext, type Playing } from './context';

/** Précharge le piano de ces notes avant de rendre une carte jouable (voir `preloadPianoSamples`). */
export function preloadPiano(midis: number[], progress: (done: number, total: number) => void): Promise<void> {
  const ctx = audioContext();
  if (!ctx) {
    progress(1, 1);
    return Promise.resolve();
  }
  return preloadPianoSamples(ctx, midis, progress);
}

/** Précharge les échantillons de piano des notes `midis` (Do2 à Do6 par défaut), en tâche de fond. */
export function warmPiano(midis?: number[]): void {
  const ctx = audioContext();
  if (ctx) loadPiano(ctx, midis);
}

/** Note de piano tenue tant qu'on ne l'arrête pas (`stop()` = étouffoirs) : pour jouer au clavier. */
export function holdPiano(freq: number): Playing | null {
  const ctx = audioContext();
  return ctx ? new PianoNote(ctx, freq, PIANO) : null;
}
