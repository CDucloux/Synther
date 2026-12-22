// Garde-fou « un seul son à la fois » (règle du projet, demande de l'utilisateur) : lancé avant chaque
// compilation (`npm run build`, donc aussi en CI avant la mise en ligne), il échoue si une carte joue
// un son sans passer par `exclusive()` de `src/lib/audio.ts`.
// Pour chaque îlot ou composant (hors `src/lib`, où vit le moteur) :
// 1. tout appel à une fonction qui lance un son doit être précédé, dans la même fonction, d'un
//    `solo.claim()` (qui coupe la carte qui jouait avant) ;
// 2. le fichier doit déclarer `const solo = exclusive(...)` (la fonction qui l'arrête, son et affichage).
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FOLDERS = ['src/islands', 'src/components', 'src/pages', 'src/layouts'];
/** Fonctions qui lancent un son (moteur, piano, basse, percussions, phases, PWM, tests d'oreille). */
const STARTERS = [
  'startVoice',
  'startToneLoop',
  'startSlap',
  'playNote',
  'playSequence',
  'startEnvelopedNote',
  'playTremolo',
  'holdPiano',
  'startPwm',
  'startVca',
  'playBrass',
  'playPluck',
  'playPlucks',
  'playPiano',
  'playPianoNotes',
  'playEnsemble',
  'playEnsembles',
  'playBow',
  'playBows',
  'startHandBow',
  'playTheremin',
  'playTheremins',
  'startHandTheremin',
  'playSynthBass',
  'playSynthBasses',
  'playAcid',
  'playAcids',
  'playLead',
  'playLeads',
  'playArpeggio',
  'playArpeggios',
  'playFilterSweep',
  'playFilterSweeps',
  'playPad',
  'playPads',
  'playWobble',
  'playWobbles',
  'playSynthBrass',
  'playSynthBrasses',
  'playPluckStab',
  'playPluckStabs',
  'playSupersaw',
  'playSupersaws',
  'playPatch',
  'playPatches',
  'playKit',
  'playKits',
  'playFlute',
  'playFlutes',
  'playHammond',
  'playHammonds',
  'playDrive',
  'playDrives',
  'playWavetable',
  'playWavetables',
  'playChoir',
  'playChoirs',
  'playSync',
  'playSyncs',
  'playSheet',
  'playSheetKey',
  'startLfo',
  'playPriority',
  'playPriorities',
  'playPolyphony',
  'playPolyphonies',
  'startEffect',
  'playEffects',
  'startSampleHold',
  'playSampleHolds',
  'startAlias',
  'playAliases',
  'startAm',
  'playAm',
  'startFm',
  'playFm',
  'playAdditive',
  'playPhrase',
  'playStages',
  'startMix',
  'playBeforeAfter',
  'strike',
  'startNoise',
  'playQuestion',
  'startCable',
  'startCompressor',
  'startDistortion',
  'startWah',
  'startOctaver',
  // Accès direct au contexte audio : une carte qui construit son propre circuit doit aussi réclamer la main.
  'audioContext',
];
const CALL = new RegExp(`(?<![.\\w])(${STARTERS.join('|')})\\(`);
const FUNCTION_START = /^\s*(export\s+)?(async\s+)?function\s+\w+|^\s*(const|let)\s+\w+\s*=\s*(async\s*)?\([^)]*\)\s*(:\s*[^=]+)?=>\s*\{\s*$/;

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(entries.map((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)])));
  return found.flat().filter((file) => /\.(svelte|astro|ts)$/.test(file));
}

const problems = [];
for (const folder of FOLDERS) {
  for (const file of await files(join(ROOT, folder))) {
    const lines = (await readFile(file, 'utf8')).split('\n');
    const name = relative(ROOT, file);
    let calls = 0;
    lines.forEach((line, index) => {
      if (/^\s*(import|\/\/|\*)/.test(line) || !CALL.test(line)) return;
      calls += 1;
      // Remonte jusqu'au début de la fonction qui contient l'appel : il faut un solo.claim() entre les deux.
      let claimed = false;
      for (let back = index; back >= 0; back -= 1) {
        if (lines[back].includes('solo.claim()')) {
          claimed = true;
          break;
        }
        if (back < index && FUNCTION_START.test(lines[back])) break;
      }
      if (!claimed) problems.push(`${name}:${index + 1} : ${line.trim()}\n    → appeler solo.claim() juste avant (dans la même fonction).`);
    });
    if (calls > 0 && !lines.some((line) => /const solo = exclusive\(/.test(line))) {
      problems.push(`${name} : joue un son sans déclarer « const solo = exclusive(() => { /* arrêt */ }) ».`);
    }
  }
}

if (problems.length) {
  console.error(`Règle « un seul son à la fois » non respectée (voir site/CLAUDE.md) :\n\n${problems.join('\n')}\n`);
  process.exit(1);
}
console.log('[solo] un seul son à la fois : toutes les cartes passent par exclusive()');
