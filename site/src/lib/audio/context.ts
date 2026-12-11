// Contexte audio partagé, règle « un seul son à la fois », horloge audio.

import { loadVa } from '../va';

let context: AudioContext | null = null;

const WAKE_EVENTS = ['pointerup', 'touchend', 'keydown', 'click'] as const;

/** Contexte audio partagé, créé au premier geste de l'utilisateur. */
export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) {
    // 60 ms de tampon de sortie plutôt que le minimum ('interactive', environ 3 ms) : le calcul du synthé
    // (AudioWorklet) a de la marge contre un à-coup du téléphone, sinon le son grésille ou saccade (nappes de
    // quatre voix avec effets : 25 ms ne suffisaient pas). Les séquences sont programmées 250 ms en avance.
    context = new Ctor({ latencyHint: 0.06 });
    // Le moteur de synthé (AudioWorklet) se charge tout de suite, en tâche de fond.
    void loadVa(context);
    // Contexte créé avant tout geste (préparation d'une carte) : il démarre au premier toucher de la
    // page, quel qu'il soit (défilement compris), pour être déjà prêt quand on joue.
    const created = context;
    const wake = (): void => {
      if (created.state === 'suspended') void created.resume();
      if (created.state === 'running') for (const type of WAKE_EVENTS) document.removeEventListener(type, wake, true);
    };
    for (const type of WAKE_EVENTS) document.addEventListener(type, wake, true);
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** Carte qui joue en ce moment (un seul son à la fois sur le site). */
let soloOwner: { stop: () => void } | null = null;

/**
 * Un seul son à la fois (demande de l'utilisateur) : chaque carte qui joue s'enregistre avec la
 * fonction qui l'arrête (son et affichage). `claim()` avant de jouer coupe la carte qui jouait avant ;
 * une carte qui rejoue garde la main (elle coupe elle-même son ancien son).
 */
export function exclusive(stop: () => void): { claim(): void } {
  const self = { stop };
  return {
    claim(): void {
      const previous = soloOwner;
      soloOwner = self;
      if (previous && previous !== self) previous.stop();
    },
  };
}

/** Ce qui sonne et peut être arrêté (voix de synthé ou corde). */
export interface Playing {
  stop(): void;
}

/** Temps courant de l'horloge audio (s), ou null sans audio. */
export function audioNow(): number | null {
  return audioContext()?.currentTime ?? null;
}
