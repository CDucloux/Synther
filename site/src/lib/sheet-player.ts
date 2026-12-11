// Lecture d'une fiche son (`sheet-sound.ts`) par le moteur du site : une voix `VaNode` par note d'accord
// (une seule pour le Messenger), chacune menée par son lecteur de pas, et les effets de la fiche
// (chorus, écho, réverbération du minilogue XD) en nœuds du navigateur avant la sortie commune.
// Plusieurs fiches superposées (deux couches d'un même son, deux passes enregistrées sur la machine)
// jouent en parallèle, chacune avec ses voix et ses effets, sur la même horloge.

import { audioContext, VaNode } from './audio';
import { DEFAULTS, type VaSettings } from './va';
import { dryOutput } from './room';
import { liveSet, midiHz, StepPlayer, type Step } from './stepper';
import type { SheetFx, SheetSound } from './sheet-sound';

/**
 * Passe-tout de Schroeder (diffusion sans coloration) : sortie = -g·entrée + retard, retard réinjecté.
 *   source, seconds, gain : entrée, retard, coefficient g ; renvoie le nœud de sortie.
 */
function allpass(ctx: AudioContext, source: AudioNode, seconds: number, gain: number, nodes: AudioNode[]): AudioNode {
  const sum = ctx.createGain();
  const delay = ctx.createDelay(0.1);
  delay.delayTime.value = seconds;
  const feedback = ctx.createGain();
  feedback.gain.value = gain;
  const direct = ctx.createGain();
  direct.gain.value = -gain;
  const out = ctx.createGain();
  source.connect(sum).connect(delay).connect(feedback).connect(sum);
  sum.connect(direct).connect(out);
  delay.connect(out);
  nodes.push(sum, delay, feedback, direct, out);
  return out;
}

/**
 * Réverbération stéréo claire (type Smooth du XD) : un canal par côté, chacun fait de quatre peignes
 * amortis aux retards différents (gauche et droite décorrélées, pas de centre mono) puis de deux
 * passe-tout qui diffusent. Entrée sans grave (pas de boue) ni extrême aigu ; amortissement doux dans
 * les boucles : les aigus tiennent. Pas de convolution (trop coûteuse en continu).
 *   input : son sec ; side(pan) : sortie placée ; amount : part envoyée 0 à 1 ; seconds : extinction (60 dB).
 */
function reverb(
  ctx: AudioContext,
  input: AudioNode,
  side: (pan: number) => AudioNode,
  amount: number,
  seconds: number,
  nodes: AudioNode[],
): void {
  const predelay = ctx.createDelay(0.1);
  predelay.delayTime.value = 0.012;
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 250;
  const highCut = ctx.createBiquadFilter();
  highCut.type = 'lowpass';
  highCut.frequency.value = 9000;
  input.connect(predelay).connect(lowCut).connect(highCut);
  nodes.push(predelay, lowCut, highCut);
  const channels: [number, number[], number[]][] = [
    [-1, [0.0297, 0.0371, 0.0411, 0.0437], [0.0051, 0.0017]],
    [1, [0.0313, 0.0359, 0.0427, 0.0453], [0.0057, 0.0019]],
  ];
  for (const [pan, combs, passes] of channels) {
    const sum = ctx.createGain();
    sum.gain.value = 0.11 * amount;
    nodes.push(sum);
    for (const length of combs) {
      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = length;
      // Amortissement à un pôle (gain jamais au-dessus de 1, contrairement au passe-bas du navigateur
      // qui a une bosse avant sa coupure : la boucle s'emballait vers 5,6 kHz).
      const pole = Math.exp((-2 * Math.PI * 7000) / ctx.sampleRate);
      const damp = ctx.createIIRFilter([1 - pole], [1, -pole]);
      const feedback = ctx.createGain();
      feedback.gain.value = Math.min(0.9, 10 ** ((-3 * length) / seconds));
      highCut.connect(delay).connect(damp).connect(feedback).connect(delay);
      damp.connect(sum);
      nodes.push(delay, damp, feedback);
    }
    let out: AudioNode = sum;
    for (const length of passes) out = allpass(ctx, out, length, 0.6, nodes);
    out.connect(side(pan));
  }
}

/**
 * Flanger externe (pédale ou console, Giorgio by Moroder) : retard très court (1 à 7 ms) réinjecté et
 * mélangé au direct, qui creuse des crans qui glissent ; le même LFO lent (cosinus) promène le tout
 * dans la stéréo, en partant de la gauche.
 *   input, output : entrée sèche et sortie commune ; seconds : durée d'un aller-retour.
 */
function flanger(ctx: AudioContext, input: AudioNode, output: AudioNode, seconds: number, nodes: AudioNode[]): void {
  const lfo = ctx.createOscillator();
  lfo.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0])));
  lfo.frequency.value = 1 / seconds;
  const delay = ctx.createDelay(0.02);
  delay.delayTime.value = 0.004;
  const depth = ctx.createGain();
  depth.gain.value = 0.003;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.6;
  const mix = ctx.createGain();
  mix.gain.value = 1;
  const panner = ctx.createStereoPanner();
  const sweep = ctx.createGain();
  sweep.gain.value = -0.9;
  input.connect(mix);
  input.connect(delay).connect(feedback).connect(delay);
  delay.connect(mix);
  lfo.connect(depth).connect(delay.delayTime);
  lfo.connect(sweep).connect(panner.pan);
  mix.connect(panner).connect(output);
  lfo.start();
  nodes.push(lfo, delay, depth, feedback, mix, panner, sweep);
}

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
  if (fx.flanger) flanger(ctx, input, output, fx.flanger, nodes);
  else input.connect(fx.split ? side(-0.8) : output);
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
  if (fx.doubling) {
    // Doubling : deux copies courtes sans réinjection, retards différents, l'une tout à gauche, l'autre
    // tout à droite : le son occupe toute la largeur sans onduler (effet de précédence évité, direct au centre).
    for (const [pan, ratio] of [
      [-1, 1],
      [1, 1.6],
    ]) {
      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = (fx.doublingTime ?? 0.012) * ratio;
      const level = ctx.createGain();
      level.gain.value = fx.doubling;
      input.connect(delay).connect(level).connect(side(pan));
      nodes.push(delay, level);
    }
  }
  if (fx.reverb > 0) reverb(ctx, input, side, fx.reverb, fx.reverbTime ?? 1.2, nodes);
  return { input, nodes };
}

/**
 * Gestes à la main de la fiche (potards qui bougent pendant la boucle) : à chaque pas, les réglages du
 * trajet sont envoyés aux voix de la couche. Mouvements lents : un minuteur suffit (pas de précision
 * à l'échantillon). Renvoie le minuteur, à arrêter avec la lecture.
 */
function ride(ctx: AudioContext, layer: Layer, start: number): number {
  let last = -1;
  return window.setInterval(() => {
    const { sound, vas } = layer;
    const index = Math.floor((ctx.currentTime - start) / sound.stepSeconds);
    if (index < 0 || index === last || !sound.rides.length) return;
    last = index;
    const settings = Object.assign({}, ...sound.rides.map((item) => item.frames[index % item.frames.length]));
    for (const va of vas) liveSet(va, ctx, settings);
  }, 25);
}

/** Une couche en cours de lecture : sa fiche (réglages du moment) et ses voix. */
interface Layer {
  sound: SheetSound;
  vas: VaNode[];
}

/**
 * Réglages de voix à envoyer pour passer de `before` à `after` : ceux qui changent, et ceux que la
 * nouvelle conversion ne donne plus (remis à leur valeur neutre du moteur).
 */
function voiceChanges(before: Partial<VaSettings>, after: Partial<VaSettings>): Partial<VaSettings> {
  const changed: Record<string, unknown> = {};
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)]) as Set<keyof VaSettings>) {
    const next = name in after ? after[name] : DEFAULTS[name];
    if (JSON.stringify(next) !== JSON.stringify(before[name] ?? DEFAULTS[name])) changed[name] = next;
  }
  return changed as Partial<VaSettings>;
}

// Avance de programmation : pas de réglage en direct ici, on peut voir loin. Une page occupée (lecteur
// Spotify qui se charge, défilement sur téléphone) ne retarde plus les changements d'accord.
const AHEAD = 0.25;

/** Une ou plusieurs fiches jouées en boucle, ensemble. */
export class SheetPlayback {
  private readonly players: StepPlayer[] = [];
  private readonly nodes: AudioNode[] = [];
  private readonly timers: number[] = [];
  private readonly layers: Layer[] = [];
  private readonly ctx: AudioContext;
  onEnd: (() => void) | null = null;

  constructor(ctx: AudioContext, layers: SheetSound[]) {
    // Départ commun, assez loin pour laisser le temps de créer toutes les voix (huit pour deux couches).
    this.ctx = ctx;
    const start = ctx.currentTime + 0.12;
    for (const sound of layers) {
      const chain = effects(ctx, sound.fx);
      this.nodes.push(...chain.nodes);
      const voices = Math.max(1, ...sound.steps.map((step) => step.notes.length));
      const vas: VaNode[] = [];
      for (let index = 0; index < voices; index++) {
        const va = new VaNode(ctx, sound.voice, chain.input);
        const steps: Step[] = sound.steps.map((step, position) => {
          const note = step.notes[index];
          // Note tenue au pas suivant (`C5~`) : la porte reste ouverte, pas de nouvelle attaque.
          const slide = Boolean(sound.steps[(position + 1) % sound.steps.length].held[index]);
          return { freq: note === undefined ? null : midiHz(note + sound.shift), length: step.length, slide };
        });
        const options = { step: () => sound.stepSeconds, gate: () => sound.gate, loop: true, ahead: AHEAD, start };
        this.players.push(new StepPlayer(ctx, va, steps, options));
        vas.push(va);
      }
      const layer = { sound, vas };
      this.layers.push(layer);
      this.timers.push(ride(ctx, layer, start));
    }
  }

  /**
   * Réglages d'une couche changés pendant la lecture (façade modifiable) : envoyés aux voix tout de
   * suite. Renvoie `false` quand le changement demande de relancer la lecture (octave de l'oscillateur 1,
   * accord, effets : ils ne se changent pas sur des voix qui jouent).
   */
  update(index: number, sound: SheetSound): boolean {
    const layer = this.layers[index];
    if (!layer) return false;
    if (sound.shift !== layer.sound.shift || JSON.stringify(sound.fx) !== JSON.stringify(layer.sound.fx)) return false;
    const settings = voiceChanges(layer.sound.voice, sound.voice);
    for (const va of layer.vas) liveSet(va, this.ctx, settings);
    layer.sound = sound;
    return true;
  }

  /** Pas qui sonne maintenant (index dans la grille), ou -1. */
  get step(): number {
    return this.players[0].playing;
  }

  stop(): void {
    for (const timer of this.timers) window.clearInterval(timer);
    for (const player of this.players) player.stop();
    dispose(this.nodes, 3);
    this.onEnd?.();
  }
}

/** Débranche les effets `after` secondes plus tard (le temps que la traîne s'éteigne). */
function dispose(nodes: AudioNode[], after: number): void {
  window.setTimeout(() => {
    for (const node of nodes) {
      if (node instanceof OscillatorNode) node.stop();
      node.disconnect();
    }
  }, after * 1000);
}

/** Une touche du piano roll tenue : la note avec le son et les effets de la fiche, jusqu'au relâché. */
export class SheetKey {
  private readonly va: VaNode;
  private readonly nodes: AudioNode[];
  private readonly tail: number;

  constructor(ctx: AudioContext, sound: SheetSound, midi: number) {
    const chain = effects(ctx, sound.fx);
    this.nodes = chain.nodes;
    this.va = new VaNode(ctx, sound.voice, chain.input);
    this.va.note(midiHz(midi + sound.shift), ctx.currentTime + 0.01);
    // Release en charge de condensateur : cinq constantes de temps pour s'éteindre.
    this.tail = Math.min(10, 5 * (sound.voice.amp?.[3] ?? 0.1) + 0.2);
  }

  stop(): void {
    this.va.end(this.tail);
    dispose(this.nodes, this.tail + 3);
  }
}

/** Joue la note `midi` (hauteur écrite de la fiche) tant qu'on tient la touche. */
export function playSheetKey(sound: SheetSound, midi: number): SheetKey | null {
  const ctx = audioContext();
  return ctx ? new SheetKey(ctx, sound, midi) : null;
}

/** La fiche (ou ses couches superposées) en boucle, pour la carte. */
export function playSheet(layers: SheetSound[]): SheetPlayback | null {
  const ctx = audioContext();
  return ctx && layers.length ? new SheetPlayback(ctx, layers) : null;
}
