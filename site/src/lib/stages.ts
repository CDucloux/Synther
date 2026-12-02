// Au-delà de l'ADSR (Synth Secrets n° 8) : enveloppes à cinq étapes, quatre durées et trois niveaux
// (`[T1, L1, T2, L2, T3, L3, T4]`, comme le Roland Alpha Juno). Préréglages tirés de l'article, contour
// calculé par la même enveloppe que le moteur (`va/envelope.ts`) et note de cuivre qui la joue.
import { StageEnvelope, type Stages } from './va/dsp';
import { VaNode } from './va';
import { roomOutput } from './room';

export type { Stages };

/** Touche tenue, puis temps laissé au relâchement, en secondes. */
export const HOLD = 1.5;
export const STAGES_SECONDS = HOLD + 0.7;

export type StagePreset = 'adsr' | 'trapezoid' | 'ad' | 'delay' | 'breakpoint' | 'spit';

export const STAGE_PRESETS: Record<StagePreset, Stages> = {
  // ADSR ordinaire : T3 nul, le niveau tenu est celui de la fin du déclin.
  adsr: [0.01, 1, 0.3, 0.45, 0, 0.45, 0.3],
  // ADSR au maintien maximal : un trapèze.
  trapezoid: [0.01, 1, 0, 1, 0, 1, 0.3],
  // Maintien à zéro : une AD.
  ad: [0.01, 1, 0.5, 0, 0, 0, 0.5],
  // Retard puis attaque, sommet tenu (DAR du Korg MS20) : premier segment à zéro.
  delay: [0.4, 0, 0.2, 1, 0, 1, 0.3],
  // Point de rupture (Korg Poly 800) : déclin jusqu'à un point, puis pente vers le maintien.
  breakpoint: [0.01, 1, 0.12, 0.25, 0.6, 0.7, 0.3],
  // Cuivre qui crache : petit éclat, retombée, puis montée lente jusqu'au maximum (L1 sous L3).
  spit: [0.02, 0.6, 0.1, 0.2, 0.8, 1, 0.12],
};

/** Niveau de l'enveloppe au fil de la note (touche tenue HOLD secondes), `rate` points par seconde. */
export function stageCurve(stages: Stages, rate = 400): number[] {
  const envelope = new StageEnvelope(rate);
  const levels: number[] = [];
  envelope.gate(true);
  const total = Math.round(STAGES_SECONDS * rate);
  for (let index = 0; index < total; index += 1) {
    if (index === Math.round(HOLD * rate)) envelope.gate(false);
    levels.push(envelope.next(stages));
  }
  return levels;
}

/**
 * Ce qu'un ADSR ne sait pas faire de ce contour (Reid relève neuf limites ; deux comptent ici) :
 * 'start' = rien ne monte à l'appui (retard), 'top' = le maximum n'arrive pas à la fin de l'attaque,
 * 'sustain' = le niveau tenu n'est pas celui de la fin du déclin ; null = un ADSR peut le faire.
 */
export function adsrLimit(stages: Stages): 'start' | 'top' | 'sustain' | null {
  const [t1, l1, , l2, t3, l3] = stages;
  if (t1 > 0.05 && l1 === 0) return 'start';
  if (l1 < Math.max(l2, l3) || l1 === 0) return 'top';
  if (t3 > 0 && Math.abs(l3 - l2) > 0.02) return 'sustain';
  return null;
}

/**
 * Joue une note de cuivre (deux scies, passe-bas ouvert par le même contour que le volume) façonnée
 * par `stages`, touche tenue HOLD secondes. Renvoie l'arrêt, et `update` pour changer le contour
 * pendant que la note sonne (le moteur le relit à chaque échantillon).
 */
export function playStages(ctx: AudioContext, stages: Stages, freq = 196, at = ctx.currentTime + 0.05): { stop: () => void; update: (stages: Stages) => void } {
  const va = new VaNode(
    ctx,
    {
      wave1: 'saw',
      wave2: 'saw',
      osc1: 0.6,
      osc2: 0.6,
      detuneHz: 0.8,
      cutoff: 420,
      resonance: 0.1,
      poles: 4,
      envAmount: 3.2,
      // Copie simple : un tableau réactif (Svelte) ne passe pas tel quel au processeur audio.
      stages: [...stages] as Stages,
      level: 0.3,
    },
    roomOutput(ctx),
  );
  va.note(freq, at, HOLD);
  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    va.end(0.3);
  };
  const timer = typeof window === 'undefined' ? 0 : window.setTimeout(stop, (at - ctx.currentTime + STAGES_SECONDS) * 1000);
  return {
    stop: () => {
      window.clearTimeout(timer);
      stop();
    },
    update: (next: Stages) => {
      if (!stopped) va.set({ stages: [...next] as Stages });
    },
  };
}
