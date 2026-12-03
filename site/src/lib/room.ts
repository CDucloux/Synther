// Sortie commune du synthé et du piano : un peu de « pièce » (réverbération courte, en stéréo) et un
// garde-fou contre la saturation. Le son direct reste dominant : on entend toujours ce qu'on règle.

interface Room {
  ctx: AudioContext;
  input: GainNode;
  /** Entrée sans la réverbération (même garde-fou, même niveau). */
  dry: AudioNode;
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
  // Simple garde-fou contre la saturation : seuil au-dessus du niveau normal des notes.
  // Un compresseur qui travaille en continu (ancien réglage : seuil -16 dB) déforme les accords :
  // son gain suit les battements entre les notes et crée un grésillement (intermodulation mesurée
  // à -37 dB sur un accord, contre -68 dB sans compresseur).
  glue.threshold.value = -6;
  glue.knee.value = 6;
  glue.ratio.value = 4;
  glue.attack.value = 0.003;
  glue.release.value = 0.3;
  const room = reverb(ctx);
  const send = ctx.createGain();
  send.gain.value = SEND;
  input.connect(lowCut);
  lowCut.connect(glue);
  lowCut.connect(send).connect(room.input);
  room.output.connect(glue);
  // Le niveau perdu avec l'ancienne compression (environ 2 dB) est rendu ici, après le garde-fou.
  const makeup = ctx.createGain();
  makeup.gain.value = 1.3;
  glue.connect(makeup).connect(ctx.destination);
  const dry = ctx.createBiquadFilter();
  dry.type = 'highpass';
  dry.frequency.value = 22;
  dry.connect(glue);
  shared = { ctx, input, dry };
  return input;
}

/**
 * Sortie commune sans la petite pièce : pour les fiches son, qui doivent sonner comme la machine
 * (le Messenger n'a pas de réverbération ; celle du minilogue XD passe par les effets de la fiche).
 */
export function dryOutput(ctx: AudioContext): AudioNode {
  roomOutput(ctx);
  return (shared as Room).dry;
}
