// Lecture d'une fiche son (`sheet-sound.ts`) par le moteur du site : une voix `VaNode` par note d'accord
// (une seule pour le Messenger), chacune menée par son lecteur de pas, et les effets de la fiche
// (chorus, écho, réverbération du minilogue XD) en nœuds du navigateur avant la sortie commune.

import { audioContext, VaNode } from './audio';
import { dryOutput } from './room';
import { midiHz, StepPlayer, type Step } from './stepper';
import type { SheetFx, SheetSound } from './sheet-sound';

/** Chaîne d'effets : entrée → (son direct, chorus, écho, réverbération) → sortie commune. */
function effects(ctx: AudioContext, fx: SheetFx): { input: GainNode; nodes: AudioNode[] } {
  // Sans la réverbération commune du site : la fiche sonne comme la machine, effets de la fiche seuls.
  const output = dryOutput(ctx);
  const input = ctx.createGain();
  const nodes: AudioNode[] = [input];
  // Écho externe (I Feel Love) : direct à gauche, écho à droite ; sinon direct au centre.
  const side = (pan: number): AudioNode => {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(output);
    nodes.push(panner);
    return panner;
  };
  input.connect(fx.split ? side(-0.8) : output);
  if (fx.chorus > 0) {
    // Deux lignes à retard courtes, modulées en sens contraire par un LFO lent, l'une à gauche, l'autre
    // à droite : le son s'élargit en stéréo (Chorus Stereo du XD).
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.6;
    for (const sign of [1, -1]) {
      const delay = ctx.createDelay(0.05);
      delay.delayTime.value = 0.012;
      const depth = ctx.createGain();
      depth.gain.value = sign * 0.004 * fx.chorus;
      const level = ctx.createGain();
      level.gain.value = fx.chorus;
      lfo.connect(depth).connect(delay.delayTime);
      input.connect(delay).connect(level).connect(side(-0.9 * sign));
      nodes.push(delay, depth, level);
    }
    lfo.start();
    nodes.push(lfo);
  }
  if (fx.delayTime > 0) {
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = fx.delayTime;
    const feedback = ctx.createGain();
    feedback.gain.value = fx.delayFeedback;
    const level = ctx.createGain();
    level.gain.value = fx.split ? 0.9 : 0.35;
    input.connect(delay).connect(feedback).connect(delay);
    delay.connect(level).connect(fx.split ? side(0.8) : output);
    nodes.push(delay, feedback, level);
  }
  if (fx.reverb > 0) {
    // Réverbération légère : quelques échos rapprochés et assombris, répartis dans l'espace stéréo
    // (pas de convolution, trop coûteuse).
    for (const [seconds, gain, pan] of [
      [0.043, 0.5, -0.7],
      [0.071, 0.45, 0.7],
      [0.097, 0.4, 0],
    ]) {
      const delay = ctx.createDelay(0.2);
      delay.delayTime.value = seconds;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 3000;
      const feedback = ctx.createGain();
      feedback.gain.value = gain;
      const level = ctx.createGain();
      level.gain.value = 0.35 * fx.reverb;
      input.connect(delay).connect(damp).connect(feedback).connect(delay);
      damp.connect(level).connect(side(pan));
      nodes.push(delay, damp, feedback, level);
    }
  }
  return { input, nodes };
}

/** Une fiche jouée en boucle. */
export class SheetPlayback {
  private readonly players: StepPlayer[];
  private readonly nodes: AudioNode[];
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, sound: SheetSound) {
    const chain = effects(ctx, sound.fx);
    this.nodes = chain.nodes;
    const voices = Math.max(1, ...sound.steps.map((step) => step.notes.length));
    this.players = Array.from({ length: voices }, (_, index) => {
      const va = new VaNode(ctx, sound.voice, chain.input);
      const steps: Step[] = sound.steps.map((step) => {
        const note = step.notes[index];
        return { freq: note === undefined ? null : midiHz(note + sound.shift), length: step.length };
      });
      return new StepPlayer(ctx, va, steps, { step: () => sound.stepSeconds, gate: () => sound.gate, loop: true });
    });
  }

  /** Pas qui sonne maintenant (index dans la grille), ou -1. */
  get step(): number {
    return this.players[0].playing;
  }

  stop(): void {
    for (const player of this.players) player.stop();
    const nodes = this.nodes;
    window.setTimeout(() => {
      for (const node of nodes) {
        if (node instanceof OscillatorNode) node.stop();
        node.disconnect();
      }
    }, 3000);
    this.onEnd?.();
  }
}

/** La fiche en boucle, pour la carte. */
export function playSheet(sound: SheetSound): SheetPlayback | null {
  const ctx = audioContext();
  return ctx ? new SheetPlayback(ctx, sound) : null;
}
