// Basse : échantillons enregistrés d'abord (`../bass-samples.ts`), corde calculée sinon ; préchargement.

import { bassLoaded, bassMidi, loadBass, loadBassMain, sampledBass, SampledVoice } from '../bass-samples';
import { audioContext, type Playing } from './context';
import { type StringSound, BASS_PLUCK, bassOutput, prepareString, StringNote } from './string';

/**
 * Note de basse : l'enregistrement d'une vraie basse jouée aux doigts (`bass-samples.ts`) quand il
 * est chargé, sinon la corde calculée (pour ne jamais être en retard).
 */
export function bassNote(ctx: AudioContext, freq: number, sound: StringSound, from?: Playing | null, output?: AudioNode): Playing {
  const ghost = sound.ghost ?? false;
  const sampled = sampledBass(
    ctx,
    freq,
    {
      // Les notes étouffées enregistrées sont déjà plus douces : on ne les baisse pas deux fois.
      level: (sound.level ?? 0.5) * (ghost ? 1.6 : 1) * SAMPLE_GAIN,
      velocity: sound.velocity ?? 0.62,
      ghost,
      grace: sound.grace,
      link: sound.link,
      from: from instanceof SampledVoice ? from : undefined,
      slideOut: sound.slideOut,
      damped: sound.damped,
      at: sound.at,
      length: sound.length,
    },
    output ?? bassOutput(ctx),
  );
  return sampled ?? new StringNote(ctx, freq, sound, output);
}

/** Gain des échantillons pour sonner aussi fort que la corde calculée. */
const SAMPLE_GAIN = 1.3;

/** Notes de basse dans l'étendue enregistrée, en numéros MIDI. */
function bassWanted(notes: { freq: number; ghost?: boolean }[]): { midi: number; ghost?: boolean }[] {
  return notes.flatMap((note) => {
    const midi = bassMidi(note.freq);
    return midi === null ? [] : [{ midi, ghost: note.ghost }];
  });
}

/** Charge tous les échantillons de ces notes de basse (nuances, prises, relâchers). */
export function loadBassNotes(ctx: AudioContext, notes: { freq: number; ghost?: boolean }[]): Promise<unknown> {
  return loadBass(ctx, bassWanted(notes));
}

/**
 * Précharge l'enregistrement principal de chaque note (un fichier par note) avant de rendre une carte
 * jouable (manche) ; `progress` reçoit le nombre de notes prêtes sur le total. Résolu quand toutes sont
 * prêtes ou en échec (une note sans enregistrement joue la corde calculée).
 */
export function preloadBass(notes: { freq: number; ghost?: boolean }[], progress: (done: number, total: number) => void): Promise<void> {
  const ctx = audioContext();
  const wanted = bassWanted(notes);
  const unique = [...new Map(wanted.map((note) => [`${note.midi}${note.ghost ? 'g' : ''}`, note])).values()];
  if (!ctx || unique.length === 0) {
    progress(1, 1);
    return Promise.resolve();
  }
  let done = 0;
  progress(0, unique.length);
  return Promise.all(
    unique.map((note) =>
      loadBassMain(ctx, [note]).then(() => {
        done += 1;
        progress(done, unique.length);
      }),
    ),
  ).then(() => undefined);
}

/** Vrai si toutes ces notes de basse (dans l'étendue enregistrée) ont de quoi jouer. */
export function bassReady(notes: { freq: number; ghost?: boolean }[]): boolean {
  return notes.every((note) => {
    const midi = bassMidi(note.freq);
    return midi === null || bassLoaded(midi, note.ghost);
  });
}

/** Attente maximale des échantillons de basse avant de jouer quand même (corde calculée), en ms. */
const BASS_WAIT = 2500;

/**
 * Charge les échantillons de ces notes de basse avant de jouer ; résolu au plus tard après
 * `BASS_WAIT` (on joue alors la corde calculée pour ce qui manque).
 */
export function prepareBass(notes: { freq: number; ghost?: boolean }[]): Promise<void> {
  const ctx = audioContext();
  if (!ctx || bassReady(notes)) return Promise.resolve();
  // D'abord un fichier par note (en tête de file), puis le reste (nuances, prises) en tâche de fond.
  const main = loadBassMain(ctx, bassWanted(notes), true).then(() => {
    void loadBassNotes(ctx, notes);
  });
  return Promise.race([main, new Promise<void>((resolve) => window.setTimeout(resolve, BASS_WAIT))]);
}

/**
 * Prépare à l'avance les notes de basse d'une ligne (en tâche de fond, quand le navigateur est libre),
 * pour que le premier clic sur lecture parte sans attendre le calcul.
 */
export function warmStrings(notes: { freq: number; fret?: number; ghost?: boolean }[]): void {
  const ctx = audioContext();
  if (!ctx) return;
  void loadBassNotes(ctx, notes);
  const queue = [...notes];
  const work = (): void => {
    const note = queue.shift();
    if (!note) return;
    prepareString(ctx, note.freq, BASS_PLUCK, note.fret, note.ghost);
    const idle = (window as { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback;
    if (idle) idle(work);
    else setTimeout(work, 30);
  };
  work();
}
