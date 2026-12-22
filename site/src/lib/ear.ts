// Questions d'oreille : jouer l'extrait d'une question et lire ses réponses.
// Partagé par le test de fin de leçon (EarTest) et l'échauffement de l'accueil (HomeWarmup).
import { strike } from './percussion';
import { startPwm } from './pwm';
import { playBeforeAfter } from './phase';
import { playPhrase } from './trigger';
import { playStages } from './stages';
import { startVca } from './vca';
import { startLfo } from './lfo';
import { playAm } from './am';
import { playFm } from './fm';
import { playAdditive } from './additive';
import { playBrass } from './brass';
import { playPlucks } from './guitar';
import { playPianoNotes } from './synth-piano';
import { playEnsembles } from './ensemble';
import { playBows } from './bow';
import { playTheremins } from './theremin';
import { playSynthBasses } from './synth-bass';
import { playAcids } from './acid';
import { playLeads } from './lead';
import { playSyncs } from './hard-sync';
import { playSampleHolds } from './sample-hold';
import { playAliases } from './aliasing';
import { playPriorities } from './priority';
import { playPolyphonies } from './polyphony';
import { playEffects } from './effects';
import { playModFxs } from './modfx';
import { playEchoes } from './echo';
import { playReverbs } from './reverb';
import { playPedalQuestion } from './pedal-ear';
import { playArpeggios } from './arpeggio';
import { playFilterSweeps } from './filter-sweep';
import { playRisers } from './riser';
import { playWobbles } from './wobble';
import { playSynthBrasses } from './synth-brass';
import { playPluckStabs } from './pluck';
import { playSupersaws } from './supersaw';
import { playPatches } from './patch-builder';
import { playKits } from './drum-kit';
import { playFlutes } from './flute';
import { playEPianos } from './epiano';
import { playHammonds } from './hammond';
import { playDrives } from './drive';
import { playWavetables } from './wavetable';
import { playGranulars } from './granular';
import { playPads } from './pad';
import { playChoirs } from './choir';
import { BASS_PLUCK, PIANO, CLICK, CLICK_HZ, audioContext, playNote, playTremolo, playSequence, startEnvelopedNote, startVoice } from './audio';
import type { CourseModule, EarQuestion } from './course';
import type { Lang } from './i18n';
import { waveTypes, type WaveType } from './waves';

/** Instrument qui joue les notes d'une question : celui du module de la leçon. */
export type Instrument = 'synth' | 'bass' | 'piano';

export function instrumentOf(module: CourseModule['id']): Instrument {
  return module === 'bass' ? 'bass' : module === 'theory' ? 'piano' : 'synth';
}

const DURATION = 1.5;

const WAVE_LABELS: Record<WaveType, Record<Lang, string>> = {
  sine: { fr: 'Sinus', en: 'Sine' },
  triangle: { fr: 'Triangle', en: 'Triangle' },
  square: { fr: 'Carré', en: 'Square' },
  sawtooth: { fr: 'Dent de scie', en: 'Sawtooth' },
};

/** Durée de l'extrait, en secondes. */
export function clipSeconds(question: EarQuestion): number {
  return question.seconds ?? DURATION;
}

/** Réponses proposées : celles de la question, sinon les quatre ondes. */
export function answerOptions(question: EarQuestion, lang: Lang): string[] {
  return question.options?.map((option) => option[lang]) ?? waveTypes.map((type) => WAVE_LABELS[type][lang]);
}

/** Index de la bonne réponse. */
export function answerIndex(question: EarQuestion): number {
  return question.answer ?? waveTypes.indexOf(question.wave);
}

/**
 * Joue l'extrait d'une question. `onEnd` est appelé à la fin de l'extrait.
 * Renvoie de quoi l'arrêter, ou null si le son ne peut pas partir.
 */
export function playQuestion(question: EarQuestion, instrument: Instrument, onEnd: () => void): (() => void) | null {
  const seconds = clipSeconds(question);
  const { wave, freq, pulse, detuneHz, sequence, gate, beats } = question;
  const timed = (stop: (() => void) | null): (() => void) | null => {
    if (!stop) return null;
    const timer = window.setTimeout(onEnd, seconds * 1000);
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  };

  if (sequence) {
    // Notes l'une après l'autre, sur toute la durée de l'extrait ; clics sur les temps si demandé.
    const sound =
      instrument === 'bass'
        ? BASS_PLUCK
        : instrument === 'piano'
          ? PIANO
          : { wave, decay: 1.2, level: 0.14, cutoff: wave === 'sawtooth' ? 1200 : undefined };
    const stopNotes = playSequence(
      sequence.map((note) => (note > 0 ? { freq: note, gate } : null)),
      seconds / sequence.length,
      sound,
      undefined,
      onEnd,
    );
    if (!stopNotes) return null;
    const lower = question.lower;
    const stopLower = lower
      ? playSequence(
          lower.map((note) => (note > 0 ? { freq: note, gate } : null)),
          seconds / lower.length,
          sound,
        )
      : null;
    const stopClicks = beats
      ? playSequence(
          Array.from({ length: beats }, (_, index) => ({ freq: index === 0 ? CLICK_HZ.bar : CLICK_HZ.beat })),
          seconds / beats,
          CLICK,
        )
      : null;
    return () => {
      stopNotes();
      stopLower?.();
      stopClicks?.();
    };
  }
  if (question.slopes) {
    // La même note deux fois : d'abord avec la première pente, puis avec la seconde.
    const ctx = audioContext();
    if (!ctx) return null;
    const half = seconds / 2;
    const start = ctx.currentTime + 0.05;
    const voices = question.slopes.map((poles, index) =>
      startVoice({
        wave,
        freq,
        level: 0.12,
        at: start + index * half,
        length: half - 0.12,
        ...(poles ? { cutoff: question.cutoff, poles } : {}),
      }),
    );
    return timed(() => {
      for (const voice of voices) voice?.stop();
    });
  }
  if (question.phrase) {
    const ctx = audioContext();
    if (!ctx) return null;
    const phrase = playPhrase(ctx, question.phrase);
    return timed(() => phrase.stop());
  }
  if (question.stages) {
    const ctx = audioContext();
    if (!ctx) return null;
    const note = playStages(ctx, question.stages, freq);
    return timed(() => note.stop());
  }
  if (question.vca) {
    // Touche tenue la première moitié de l'extrait, puis lâchée : on entend aussi ce qui reste.
    const voice = startVca(question.vca, freq);
    if (!voice) return null;
    voice.press();
    const release = window.setTimeout(() => voice.release(), seconds * 0.5 * 1000);
    const stop = timed(() => voice.stop());
    return () => {
      window.clearTimeout(release);
      stop?.();
    };
  }
  if (question.brass) {
    const { notes, ...settings } = question.brass;
    const span = seconds / Math.max(1, notes?.length ?? 1);
    const voice = notes ? playBrass(settings, notes.map((note, index) => ({ freq: note, at: index * span, length: span * 0.8 }))) : playBrass(settings);
    return timed(voice && (() => voice.stop()));
  }
  if (question.synthBass) {
    const voice = playSynthBasses(question.synthBass, seconds / question.synthBass.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.acid) {
    const voice = playAcids(question.acid, seconds / question.acid.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.lead) {
    const voice = playLeads(question.lead, seconds / question.lead.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.choir) {
    const voice = playChoirs(question.choir, seconds / question.choir.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.pad) {
    const voice = playPads(question.pad, seconds / question.pad.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.drive) {
    const voice = playDrives(question.drive, seconds / question.drive.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.wavetable) {
    const voice = playWavetables(question.wavetable, seconds / question.wavetable.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.granular) {
    const voice = playGranulars(question.granular, seconds / question.granular.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.hammond) {
    const voice = playHammonds(question.hammond, seconds / question.hammond.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.epiano) {
    const voice = playEPianos(question.epiano, seconds / question.epiano.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.flute) {
    const voice = playFlutes(question.flute, seconds / question.flute.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.kit) {
    const voice = playKits(question.kit, seconds / question.kit.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.patch) {
    const voice = playPatches(question.patch, seconds / question.patch.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.supersaw) {
    const voice = playSupersaws(question.supersaw, seconds / question.supersaw.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.pluckStab) {
    const voice = playPluckStabs(question.pluckStab, seconds / question.pluckStab.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.synthBrass) {
    const voice = playSynthBrasses(question.synthBrass, seconds / question.synthBrass.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.wobble) {
    const voice = playWobbles(question.wobble, seconds / question.wobble.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.riser) {
    const voice = playRisers(question.riser, seconds / question.riser.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.filterSweep) {
    const voice = playFilterSweeps(question.filterSweep, seconds / question.filterSweep.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.arp) {
    const voice = playArpeggios(question.arp, seconds / question.arp.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.sync) {
    const voice = playSyncs(question.sync, seconds / question.sync.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.priority) {
    const ctx = audioContext();
    const voice = ctx && playPriorities(ctx, question.priority, seconds / question.priority.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.modfx) {
    const ctx = audioContext();
    const voice = ctx && playModFxs(ctx, question.modfx, seconds / question.modfx.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.echo) {
    const ctx = audioContext();
    const voice = ctx && playEchoes(ctx, question.echo, seconds / question.echo.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.reverb) {
    const ctx = audioContext();
    const voice = ctx && playReverbs(ctx, question.reverb, seconds / question.reverb.length);
    return timed(voice && (() => voice.stop()));
  }
  const pedal = playPedalQuestion(question, seconds);
  if (pedal !== undefined) return timed(pedal && (() => pedal.stop()));
  if (question.effects) {
    const ctx = audioContext();
    const voice = ctx && playEffects(ctx, question.effects, seconds / question.effects.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.polyphony) {
    const ctx = audioContext();
    const voice = ctx && playPolyphonies(ctx, question.polyphony, seconds / question.polyphony.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.sampleHold) {
    const voice = playSampleHolds(question.sampleHold, seconds / question.sampleHold.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.alias) {
    const voice = playAliases(question.alias, seconds / question.alias.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.bow) {
    const voice = playBows(question.bow, seconds / question.bow.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.theremin) {
    const voice = playTheremins(question.theremin, seconds / question.theremin.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.ensemble) {
    const voice = playEnsembles(question.ensemble, seconds / question.ensemble.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.synthPiano) {
    const voice = playPianoNotes(question.synthPiano, seconds / question.synthPiano.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.pluck) {
    const voice = playPlucks(question.pluck, seconds / question.pluck.length);
    return timed(voice && (() => voice.stop()));
  }
  if (question.additive) {
    const note = playAdditive(question.additive, freq);
    return timed(note && (() => note.stop()));
  }
  if (question.fm) {
    const voice = playFm(question.fm, seconds - 0.05);
    return timed(voice && (() => voice.stop()));
  }
  if (question.am) {
    const { notes, tracking, ...settings } = question.am;
    const voice = playAm(settings, notes ?? [settings.carrier], seconds, tracking ?? false);
    return timed(voice && (() => voice.stop()));
  }
  if (question.lfo) {
    const voice = startLfo(question.lfo, freq, seconds - 0.1);
    return timed(voice && (() => voice.stop()));
  }
  if (question.tremolo) {
    const voice = playTremolo(freq, question.tremolo, seconds);
    return timed(voice && (() => voice.stop()));
  }
  if (question.mix) {
    const voice = playBeforeAfter({ source: question.mix.source, freq, delay: question.mix.delayMs / 1000 }, seconds);
    return timed(voice && (() => voice.stop()));
  }
  if (question.pwm) {
    const voice = startPwm({ mode: 'pulse', freq, ...question.pwm }, seconds);
    return timed(voice && (() => voice.stop()));
  }
  if (question.hit) {
    const voice = strike(question.hit);
    return timed(voice && (() => voice.stop()));
  }
  if (question.envelope) {
    const { target, ...env } = question.envelope;
    const note = startEnvelopedNote(env, target, freq);
    if (!note) return null;
    const release = window.setTimeout(() => note.release(), seconds * 0.66 * 1000);
    const stop = timed(() => {
      note.release();
    });
    return () => {
      window.clearTimeout(release);
      stop?.();
    };
  }
  const voice =
    instrument === 'bass'
      ? playNote({ ...BASS_PLUCK, freq }, seconds, onEnd)
      : instrument === 'piano'
        ? playNote({ ...PIANO, freq }, seconds, onEnd)
        : playNote(
            { wave, freq, pulse, detuneHz, cutoff: question.cutoff, resonance: question.resonance, poles: question.cutoff ? (question.poles ?? 4) : undefined, mode: question.mode, sweep: question.sweep },
            seconds,
            onEnd,
          );
  return voice ? () => voice.stop() : null;
}
