// Duophonie, paraphonie et polyphonie (Synth Secrets n° 19 à 21). Les mêmes touches jouées par quatre
// architectures : duophonique à la façon de l'ARP Odyssey (deux oscillateurs, la note la plus haute et la
// plus basse, un seul filtre et un seul VCA redéclenchés à chaque appui), paraphonique (une porte par note,
// puis un filtre et un VCA communs, déclenchés par la première note seulement), quatre voix attribuées en
// rotation (une cinquième note vole la plus ancienne), et polyphonie complète (filtre, VCA et enveloppes
// pour chaque note). Le modèle donne les événements ; le tracé et le son en découlent.
import { VaNode, type VaSettings } from './va';
import { Envelope } from './va/dsp';
import { roomOutput } from './room';

export type PolyMode = 'duo' | 'para' | 'voices' | 'poly';
export type PolyPhrase = 'chord' | 'drone';

export interface PolySettings {
  phrase: PolyPhrase;
  mode: PolyMode;
}

/** Une touche : note MIDI, appui et relâchement en temps. */
export interface PolyKey {
  midi: number;
  start: number;
  end: number;
}

/** Durée d'un temps, en secondes. */
export const BEAT = 0.4;
/** Voix du mode « quatre voix » (comme l'Oberheim 4-Voice ou le minilogue xd). */
export const VOICES = 4;
/** Enveloppe commune au volume et au filtre : attaque, déclin, maintien, relâchement (secondes). */
const CONTOUR: [number, number, number, number] = [0.15, 0.6, 0.35, 0.5];
/** Pas du tracé, en temps. */
export const STEP = 0.04;

/** Touches de la phrase. Accord égrené : Do Mi Sol Si Ré, un par temps, tenus ensemble. Bourdon : Ré grave tenu, Do aigu détaché. */
export function polyKeys(phrase: PolyPhrase): PolyKey[] {
  if (phrase === 'drone') return [{ midi: 50, start: 0, end: 8.4 }, ...[0, 2, 4, 6].map((start) => ({ midi: 60, start, end: start + 1.2 }))];
  return [48, 52, 55, 59, 62].map((midi, index) => ({ midi, start: index, end: 7 }));
}

/** Une chaîne filtre + VCA avec son enveloppe : déclenchements, fermetures de porte, et ce qu'elle joue. */
export interface Chain {
  triggers: number[];
  releases: number[];
  /** Tranches [début, fin, touches jouées (indices)] : à qui revient le son de la chaîne. */
  plays: [number, number, number[]][];
}

export interface Voicing {
  keys: PolyKey[];
  chains: Chain[];
  /** Paraphonie : les portes de chaque touche avant le mélangeur. */
  keyGates: boolean;
  /** Quatre voix : voix de chaque tranche [touche, voix, début]. */
  voiceOf: [number, number, number][];
  /** Duophonie : à chaque changement, [instant, touche aiguë, touche grave] (-1 = aucune). */
  duo: [number, number, number][];
  length: number;
}

const times = (keys: PolyKey[]): number[] => [...new Set(keys.flatMap((key) => [key.start, key.end]))].sort((first, second) => first - second);
const heldAt = (keys: PolyKey[], time: number): number[] => keys.flatMap((key, index) => (key.start <= time && key.end > time ? [index] : []));

/** Répartit les touches selon l'architecture choisie. */
export function voice(settings: PolySettings): Voicing {
  const keys = polyKeys(settings.phrase);
  const moments = times(keys);
  const length = moments[moments.length - 1];
  const empty: Voicing = { keys, chains: [], keyGates: false, voiceOf: [], duo: [], length };
  if (settings.mode === 'poly') {
    return { ...empty, chains: keys.map((key, index) => ({ triggers: [key.start], releases: [key.end], plays: [[key.start, Infinity, [index]]] })) };
  }
  if (settings.mode === 'voices') return rotate(keys, empty);
  // Duophonie et paraphonie : une seule chaîne.
  const chain: Chain = { triggers: [], releases: [], plays: [] };
  const duo: [number, number, number][] = [];
  let before: number[] = [];
  for (const time of moments) {
    const held = heldAt(keys, time);
    const pressed = keys.some((key) => key.start === time);
    if (held.length > 0 && (before.length === 0 || (settings.mode === 'duo' && pressed))) chain.triggers.push(time);
    if (held.length === 0 && before.length > 0) chain.releases.push(time);
    if (settings.mode === 'duo' && held.length > 0) {
      const sorted = [...held].sort((first, second) => keys[first].midi - keys[second].midi);
      duo.push([time, sorted[sorted.length - 1], sorted[0]]);
    }
    before = held;
  }
  if (settings.mode === 'para') {
    chain.plays.push([0, Infinity, keys.map((_, index) => index)]);
    return { ...empty, chains: [chain], keyGates: true };
  }
  // Duophonie : les oscillateurs gardent leurs dernières notes pendant le relâchement.
  duo.forEach(([time, high, low], index) => chain.plays.push([time, duo[index + 1]?.[0] ?? Infinity, [high, low]]));
  return { ...empty, chains: [chain], duo };
}

/** Quatre voix en rotation 1-2-3-4-1… ; toutes occupées, la nouvelle note vole la suivante dans la rotation. */
function rotate(keys: PolyKey[], empty: Voicing): Voicing {
  const chains: Chain[] = Array.from({ length: VOICES }, () => ({ triggers: [], releases: [], plays: [] }));
  const owner: (number | null)[] = Array(VOICES).fill(null);
  const voiceOf: [number, number, number][] = [];
  let next = 0;
  for (const time of times(keys)) {
    keys.forEach((key, index) => {
      if (key.end !== time) return;
      const slot = owner.indexOf(index);
      if (slot >= 0) chains[slot].releases.push(time);
    });
    keys.forEach((key, index) => {
      if (key.start !== time) return;
      const held = (slot: number): boolean => owner[slot] !== null && keys[owner[slot] as number].end > time;
      const free = Array.from({ length: VOICES }, (_, offset) => (next + offset) % VOICES).find((slot) => !held(slot));
      const slot = free ?? next;
      const chain = chains[slot];
      const last = chain.plays[chain.plays.length - 1];
      if (last) last[1] = time;
      chain.plays.push([time, Infinity, [index]]);
      chain.triggers.push(time);
      owner[slot] = index;
      voiceOf.push([index, slot, time]);
      next = (slot + 1) % VOICES;
    });
  }
  return { ...empty, chains, voiceOf };
}

/** Niveau d'une enveloppe (0 à 1) à chaque pas du tracé, avec le moteur des voix. */
function envelope(triggers: number[], releases: number[], steps: number, contour = CONTOUR): number[] {
  const rate = 1 / (STEP * BEAT);
  const generator = new Envelope(rate);
  const levels: number[] = [];
  for (let step = 0; step < steps; step++) {
    const time = step * STEP;
    // Une voix relâchée puis réattribuée au même instant : la fermeture d'abord, puis le déclenchement.
    if (releases.some((release) => Math.abs(release - time) < STEP / 2)) generator.gate(false);
    if (triggers.some((trigger) => Math.abs(trigger - time) < STEP / 2)) generator.gate(true);
    levels.push(generator.next(...contour));
  }
  return levels;
}

/** Niveau entendu de chaque touche, pas à pas (une note sur deux oscillateurs compte double en duophonie). */
export function levels(voicing: Voicing): number[][] {
  const steps = Math.ceil((voicing.length + CONTOUR[3] / BEAT + 0.6) / STEP);
  const result = voicing.keys.map(() => new Array<number>(steps).fill(0));
  for (const chain of voicing.chains) {
    const curve = envelope(chain.triggers, chain.releases, steps);
    for (let step = 0; step < steps; step++) {
      const time = step * STEP;
      const plays = chain.plays.find(([start, end]) => start <= time && end > time);
      if (!plays) continue;
      for (const index of plays[2]) result[index][step] += voicing.duo.length > 0 ? curve[step] / 2 : curve[step];
    }
  }
  if (voicing.keyGates) {
    voicing.keys.forEach((key, index) => {
      const gate = envelope([key.start], [key.end], steps, [0.005, 0.01, 1, CONTOUR[3]]);
      result[index] = result[index].map((level, step) => level * gate[step]);
    });
  }
  return result;
}

/** Ce que montrent les chiffres de la carte : attaques propres, notes coupées ou muettes, chaînes filtre + VCA. */
export function tally(voicing: Voicing, curves: number[][]): { attacks: number; cut: number; chains: number } {
  const attacks = voicing.keys.filter((key) => voicing.chains.some((chain) => chain.triggers.includes(key.start))).length;
  const cut = voicing.keys.filter((key, index) => {
    const from = Math.ceil((key.start + 0.5) / STEP);
    const to = Math.floor(key.end / STEP);
    return curves[index].slice(from, to).some((level) => level < 0.03);
  }).length;
  return { attacks, cut, chains: voicing.chains.length };
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const SOUND: Partial<VaSettings> = { wave1: 'saw', cutoff: 380, resonance: 0.15, poles: 4, envAmount: 3, amp: CONTOUR, filter: CONTOUR };

/** Joue la phrase avec l'architecture choisie ; renvoie l'arrêt et la durée. */
export function playPolyphony(ctx: AudioContext, settings: PolySettings, at = ctx.currentTime + 0.05): { stop(): void; duration: number } {
  const voicing = voice(settings);
  const output = roomOutput(ctx);
  const nodes: VaNode[] = [];
  const shared: AudioNode[] = [];
  const when = (beat: number): number => at + beat * BEAT;
  if (settings.mode === 'poly') {
    for (const key of voicing.keys) {
      const node = new VaNode(ctx, { ...SOUND, level: 0.13 }, output);
      node.note(hz(key.midi), when(key.start), (key.end - key.start) * BEAT);
      nodes.push(node);
    }
  } else if (settings.mode === 'voices') {
    for (const chain of voicing.chains) {
      if (chain.plays.length === 0) continue;
      const node = new VaNode(ctx, { ...SOUND, level: 0.15 }, output);
      node.param('frequency', (param) => chain.plays.forEach(([start, , [index]]) => param.setValueAtTime(hz(voicing.keys[index].midi), when(start))));
      node.param('gate', (param) => schedule(param, chain, when));
      nodes.push(node);
    }
  } else if (settings.mode === 'para') {
    // Une porte (VCA presque carré) par touche, puis un filtre et un VCA communs.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;
    const amp = ctx.createGain();
    filter.connect(amp).connect(output);
    shared.push(filter, amp);
    const [attack, decay, sustain, release] = CONTOUR;
    const base = 380;
    amp.gain.setValueAtTime(0, at);
    filter.frequency.setValueAtTime(base, at);
    const chain = voicing.chains[0];
    chain.triggers.forEach((trigger, index) => {
      const off = when(chain.releases[index]);
      for (const [param, low, high, held] of [
        [amp.gain, 0, 1, sustain],
        [filter.frequency, base, base * 8, base * Math.pow(8, sustain)],
      ] as [AudioParam, number, number, number][]) {
        param.setValueAtTime(low, when(trigger));
        param.linearRampToValueAtTime(high, when(trigger) + attack);
        param.setTargetAtTime(held, when(trigger) + attack, decay / 4);
        param.setTargetAtTime(low, off, release / 4);
      }
    });
    for (const key of voicing.keys) {
      const node = new VaNode(ctx, { wave1: 'saw', cutoff: 20000, envAmount: 0, amp: [0.005, 0.01, 1, release], level: 0.16 }, filter);
      node.note(hz(key.midi), when(key.start), (key.end - key.start) * BEAT);
      nodes.push(node);
    }
  } else {
    // Duophonie : oscillateur 1 sur la note la plus haute, oscillateur 2 sur la plus basse.
    const node = new VaNode(ctx, { ...SOUND, wave2: 'saw', osc1: 0.5, osc2: 0.5, level: 0.3 }, output);
    node.param('frequency', (param) => voicing.duo.forEach(([time, high]) => param.setValueAtTime(hz(voicing.keys[high].midi), when(time))));
    node.param('interval', (param) => voicing.duo.forEach(([time, high, low]) => param.setValueAtTime(voicing.keys[low].midi - voicing.keys[high].midi, when(time))));
    node.param('gate', (param) => schedule(param, voicing.chains[0], when));
    nodes.push(node);
  }
  const duration = voicing.length * BEAT + CONTOUR[3] + 0.4;
  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    nodes.forEach((node) => node.end(0.3));
    const now = ctx.currentTime;
    for (const node of shared) {
      if (node instanceof GainNode) {
        node.gain.cancelScheduledValues(now);
        node.gain.setTargetAtTime(0, now, 0.03);
      }
    }
    setTimeout(() => shared.forEach((node) => node.disconnect()), 400);
  };
  const timer = setTimeout(stop, (at - ctx.currentTime + duration) * 1000);
  return {
    duration,
    stop: () => {
      clearTimeout(timer);
      stop();
    },
  };
}

/** Porte d'une chaîne : 0 fermée, 1 ou 0,9 ouverte ; passer de l'une à l'autre porte ouverte = déclenchement. */
function schedule(param: AudioParam, chain: Chain, when: (beat: number) => number): void {
  const events = [...chain.triggers.map((time) => [time, 1] as const), ...chain.releases.map((time) => [time, 0] as const)].sort((first, second) => first[0] - second[0] || first[1] - second[1]);
  param.setValueAtTime(0, when(0));
  let value = 0;
  for (const [time, kind] of events) {
    value = kind === 0 ? 0 : value === 1 ? 0.9 : 1;
    param.setValueAtTime(value, when(time));
  }
}

/** Joue chaque réglage, l'un après l'autre (tests d'oreille). */
export function playPolyphonies(ctx: AudioContext, list: PolySettings[], each: number): { stop(): void } {
  const voices = list.map((settings, index) => playPolyphony(ctx, settings, ctx.currentTime + 0.05 + index * each));
  return { stop: () => voices.forEach((started) => started.stop()) };
}
