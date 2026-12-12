// Envoi de messages MIDI à un synthé branché en USB, par Web MIDI (Chrome et Edge sur ordinateur et
// Android ; pas Safari, donc pas d'iPhone). Le navigateur demande l'autorisation au premier envoi.

import type { ControlChange } from './messenger-midi';

/** Le navigateur sait-il parler aux appareils MIDI ? */
export function midiSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
}

let access: Promise<MIDIAccess> | null = null;

/** Accès MIDI du navigateur, demandé une seule fois (refus : on redemande la fois suivante). */
export function midiAccess(): Promise<MIDIAccess> {
  access ??= navigator.requestMIDIAccess({ sysex: false }).catch((error: unknown) => {
    access = null;
    throw error;
  });
  return access;
}

/** Sorties MIDI visibles (synthés branchés), après autorisation. */
export async function midiOutputs(): Promise<MIDIOutput[]> {
  return [...(await midiAccess()).outputs.values()];
}

/** Entrées MIDI visibles (ce que les synthés envoient), après autorisation. */
export async function midiInputs(): Promise<MIDIInput[]> {
  return [...(await midiAccess()).inputs.values()];
}

/** Joue une note courte sur un canal (test de liaison) : Do4 par défaut, une demi-seconde. */
export function sendTestNote(output: MIDIOutput, channel: number, note = 60): void {
  const index = Math.min(15, Math.max(0, channel - 1));
  output.send([0x90 + index, note, 100]);
  output.send([0x80 + index, note, 0], performance.now() + 500);
}

/** Port à proposer d'abord : celui dont le nom contient `hint` (« Messenger »), sinon le premier. */
export function preferredOutput<Port extends MIDIPort>(ports: Port[], hint: string): Port | undefined {
  return ports.find((port) => (port.name ?? '').toLowerCase().includes(hint.toLowerCase())) ?? ports[0];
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

/** Événement MIDI daté (secondes depuis le départ) : note ou Control Change, sans le canal. */
export type TimedMidi = { at: number } & ({ kind: 'cc'; cc: number; value: number } | { kind: 'on' | 'off'; note: number });

/**
 * Envoie une suite d'événements datés, une demi-seconde à l'avance (horodatage Web MIDI, précis à la
 * milliseconde même si la page est occupée). `progress` reçoit le temps écoulé en secondes.
 * `loop` (secondes) : la suite recommence sans fin, décalée d'autant à chaque tour.
 * Rend la fonction d'arrêt : coupe les notes (All Notes Off, CC 123) et le reste de l'envoi.
 */
export function sendTimeline(output: MIDIOutput, events: TimedMidi[], channel: number, progress: (seconds: number) => void, loop?: number): () => void {
  const index = Math.min(15, Math.max(0, channel - 1));
  const start = performance.now() + 100;
  let next = 0;
  let turn = 0;
  const pump = (): void => {
    const elapsed = (performance.now() - start) / 1000;
    for (;;) {
      if (next >= events.length) {
        if (!loop) break;
        next = 0;
        turn += 1;
      }
      const event = events[next];
      const at = event.at + turn * (loop ?? 0);
      if (at >= elapsed + 0.5) break;
      const time = start + at * 1000;
      if (event.kind === 'cc') output.send([0xb0 + index, event.cc, event.value], time);
      else output.send([(event.kind === 'on' ? 0x90 : 0x80) + index, event.note, event.kind === 'on' ? 100 : 0], time);
      next += 1;
    }
    progress(Math.max(0, elapsed));
    if (!loop && next >= events.length && elapsed > events[events.length - 1].at + 0.5) clearInterval(timer);
  };
  const timer = setInterval(pump, 100);
  pump();
  return () => {
    clearInterval(timer);
    // Les messages déjà horodatés (une demi-seconde d'avance) partent quand même : coupure après eux aussi.
    output.send([0xb0 + index, 123, 0]);
    output.send([0xb0 + index, 123, 0], performance.now() + 700);
  };
}

const CHANNEL_KEY = 'synther:midi-channel';

/** Canal MIDI choisi la dernière fois (1 par défaut). */
export function savedChannel(): number {
  try {
    const saved = Number(localStorage.getItem(CHANNEL_KEY));
    return saved >= 1 && saved <= 16 ? saved : 1;
  } catch {
    return 1;
  }
}

/** Garde le canal choisi (stockage indisponible : il vaut pour cette page seulement). */
export function saveChannel(channel: number): void {
  try {
    localStorage.setItem(CHANNEL_KEY, String(channel));
  } catch {
    // Rien à faire.
  }
}
