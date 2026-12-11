// Envoi de messages MIDI à un synthé branché en USB, par Web MIDI (Chrome et Edge sur ordinateur et
// Android ; pas Safari, donc pas d'iPhone). Le navigateur demande l'autorisation au premier envoi.

import type { ControlChange } from './messenger-midi';

/** Le navigateur sait-il parler aux appareils MIDI ? */
export function midiSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
}

/** Sorties MIDI visibles (synthés branchés), après autorisation. */
export async function midiOutputs(): Promise<MIDIOutput[]> {
  const access = await navigator.requestMIDIAccess({ sysex: false });
  return [...access.outputs.values()];
}

/** Sortie à proposer d'abord : celle dont le nom contient `hint` (« Messenger »), sinon la première. */
export function preferredOutput(outputs: MIDIOutput[], hint: string): MIDIOutput | undefined {
  return outputs.find((output) => (output.name ?? '').toLowerCase().includes(hint.toLowerCase())) ?? outputs[0];
}

/**
 * Envoie des Control Change sur un canal (1 à 16), espacés de 2 ms pour ne pas saturer l'entrée du synthé.
 * Rend la durée de l'envoi en millisecondes.
 */
export function sendControlChanges(output: MIDIOutput, messages: ControlChange[], channel: number): number {
  const status = 0xb0 + Math.min(15, Math.max(0, channel - 1));
  const start = performance.now();
  messages.forEach(([cc, value], index) => output.send([status, cc, value], start + index * 2));
  return messages.length * 2;
}
