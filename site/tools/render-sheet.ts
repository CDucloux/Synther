// Rendu hors navigateur d'une fiche son par le moteur du site (même calcul que la carte jouable),
// pour le calage automatique (scripts/fit.py). Déterministe : le hasard du moteur (phase de départ,
// dérive, bruit) suit une graine fixe, remise à chaque rendu.
//
// Lancé par scripts/fit.py après regroupement par esbuild. Une ligne JSON par rendu sur l'entrée :
//   {"params": {...}, "sequence": {...}, "out": "chemin.f32", "loops": 2, "rate": 44100}
// Réponse, une ligne JSON par rendu : {"onsets": [s…], "seconds": n}. Le son est écrit en
// flottants 32 bits petit-boutistes, mono, dans `out`.

import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { sheetSound, type Machine, type Params } from '../src/lib/sheet-sound';
import { DEFAULTS, VaVoice } from '../src/lib/va/dsp';

/** Générateur pseudo-aléatoire mulberry32 (graine 32 bits). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

interface Job {
  machine: Machine;
  params: Params;
  sequence: Record<string, unknown>;
  out: string;
  loops?: number;
  rate?: number;
  seed?: number;
}

function render(job: Job): { onsets: number[]; seconds: number } {
  Math.random = seeded(job.seed ?? 1);
  const rate = job.rate ?? 44100;
  const sound = sheetSound(job.machine, job.params, job.sequence);
  const voice = new VaVoice(rate);
  Object.assign(voice.settings, DEFAULTS, sound.voice);
  const events: { time: number; on: boolean; freq: number }[] = [];
  const onsets: number[] = [];
  let time = 0.05;
  for (let loop = 0; loop < (job.loops ?? 2); loop += 1) {
    for (const step of sound.steps) {
      if (step.notes.length) {
        const freq = 440 * 2 ** ((step.notes[0] + sound.shift - 69) / 12);
        events.push({ time, on: true, freq });
        events.push({ time: time + step.length * sound.stepSeconds * sound.gate, on: false, freq });
        onsets.push(time);
      }
      time += step.length * sound.stepSeconds;
    }
  }
  const samples = new Float32Array(Math.ceil((time + 0.5) * rate));
  let next = 0;
  for (let index = 0; index < samples.length; index += 1) {
    while (next < events.length && events[next].time * rate <= index) {
      const event = events[next];
      if (event.on) voice.target = event.freq;
      voice.gate(event.on);
      next += 1;
    }
    samples[index] = voice.next();
  }
  writeFileSync(job.out, Buffer.from(samples.buffer));
  return { onsets, seconds: samples.length / rate };
}

const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  if (line.trim()) process.stdout.write(`${JSON.stringify(render(JSON.parse(line) as Job))}\n`);
});
