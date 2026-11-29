// Sortie commune du synthé et du piano : un peu de « pièce » (réverbération courte, en stéréo) et une
// compression douce qui soude les notes. Le son direct reste dominant : on entend toujours ce qu'on règle.

interface Room {
  ctx: AudioContext;
  input: GainNode;
}

let shared: Room | null = null;

/** Part du son envoyée dans la réverbération. */
const SEND = 0.05;

/**
 * Petite pièce, version légère : quatre lignes à retard qui se réinjectent (filtres en peigne),
 * chacune assombrie par un passe-bas, deux à gauche, deux à droite. Coût très faible, contrairement
 * à une convolution (qui tournait en continu et faisait grésiller les téléphones).
 */
function reverb(ctx: AudioContext): { input: AudioNode; output: AudioNode } {
  const input = ctx.createGain();
  const output = ctx.createChannelMerger(2);
  const combs: [number, number][] = [
    [0.0297, 0],
    [0.0371, 1],
    [0.0411, 0],
    [0.0437, 1],
  ];
  for (const [seconds, channel] of combs) {
    const delay = ctx.createDelay(0.1);
    delay.delayTime.value = seconds;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 3500;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.72;
    input.connect(delay);
    delay.connect(damp).connect(feedback).connect(delay);
    damp.connect(output, 0, channel);
  }
  return { input, output };
}

/** Entrée de la sortie commune (créée au premier usage). */
export function roomOutput(ctx: AudioContext): AudioNode {
  if (shared && shared.ctx === ctx) return shared.input;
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
  const room = reverb(ctx);
  const send = ctx.createGain();
  send.gain.value = SEND;
  input.connect(lowCut);
  lowCut.connect(glue);
  lowCut.connect(send).connect(room.input);
  room.output.connect(glue);
  glue.connect(ctx.destination);
  shared = { ctx, input };
  return input;
}
