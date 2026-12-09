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
import { renderSheet } from '../src/lib/sheet-render';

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
  const rate = job.rate ?? 44100;
  const sound = sheetSound(job.machine, job.params, job.sequence);
  const { samples, onsets } = renderSheet(sound, rate, job.loops ?? 2, job.seed ?? 1);
  writeFileSync(job.out, Buffer.from(samples.buffer));
  return { onsets, seconds: samples.length / rate };
}

const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  if (line.trim()) process.stdout.write(`${JSON.stringify(render(JSON.parse(line) as Job))}\n`);
});
