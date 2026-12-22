// Tests d'oreille des leçons de pédales : chaque question donne une liste de réglages d'un seul montage,
// joués l'un après l'autre sur la même durée.
import type { EarQuestion } from './course';
import { playCables } from './cable';
import { playCompressors } from './compressor';
import { playDistortions } from './distortion';
import { playWahs } from './wah';
import { playOctavers } from './octaver';
import { playSlaps } from './slap';

/** Lecture d'une question de pédale, ou null si la question n'en est pas une. */
export function playPedalQuestion(question: EarQuestion, seconds: number): { stop(): void } | null | undefined {
  const each = (count: number): number => seconds / count;
  if (question.cable) return playCables(question.cable, each(question.cable.length));
  if (question.compressor) return playCompressors(question.compressor, each(question.compressor.length));
  if (question.distortion) return playDistortions(question.distortion, each(question.distortion.length));
  if (question.wah) return playWahs(question.wah, each(question.wah.length));
  if (question.octave) return playOctavers(question.octave, each(question.octave.length));
  if (question.slap) return playSlaps(question.slap, each(question.slap.length));
  return undefined;
}
