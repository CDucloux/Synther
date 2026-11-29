// Sortie commune du synthé et du piano : un peu de « pièce » (réverbération courte, en stéréo) et une
// compression douce qui soude les notes. Le son direct reste dominant : on entend toujours ce qu'on règle.

interface Room {
  ctx: AudioContext;
  input: GainNode;
}

let room: Room | null = null;

/** Part du son envoyée dans la réverbération. */
const SEND = 0.16;

/** Réponse impulsionnelle d'une petite pièce : bruit stéréo qui s'éteint et s'assombrit en ~1,4 s. */
function impulse(ctx: AudioContext): AudioBuffer {
  const seconds = 1.4;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let index = 0; index < length; index += 1) {
      const time = index / ctx.sampleRate;
      // Les aigus s'éteignent plus vite que les graves : lissage qui se renforce avec le temps.
      const darkness = Math.min(0.92, 0.25 + time * 0.6);
      smooth = smooth * darkness + (Math.random() * 2 - 1) * (1 - darkness);
      const predelay = time < 0.012 ? 0 : 1;
      data[index] = smooth * Math.exp(-time * 4.2) * predelay * 2.2;
    }
  }
  return buffer;
}

/** Entrée de la sortie commune (créée au premier usage). */
export function roomOutput(ctx: AudioContext): AudioNode {
  if (room && room.ctx === ctx) return room.input;
  const input = ctx.createGain();
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 22;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 10;
  glue.ratio.value = 2.5;
  glue.attack.value = 0.01;
  glue.release.value = 0.25;
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx);
  const send = ctx.createGain();
  send.gain.value = SEND;
  input.connect(lowCut);
  lowCut.connect(glue);
  lowCut.connect(send).connect(reverb).connect(glue);
  glue.connect(ctx.destination);
  room = { ctx, input };
  return input;
}
