// Moteur audio du site, sur l'interface audio intégrée au navigateur (Web Audio API) : point d'entrée unique.
// Le code vit dans audio/ : context (contexte partagé, un seul son à la fois), voice (synthé), enveloped
// (enveloppe, trémolo), piano, string (corde calculée), bass (échantillons d'abord), sequence (notes et suites).

export { PIANO, type PianoSound } from './piano';
export { audioContext, exclusive, type Playing, audioNow } from './audio/context';
export { type VoiceOptions, Voice, startVoice } from './audio/voice';
export { preloadPiano, warmPiano, holdPiano } from './audio/piano';
export { type StringSound, BASS_PLUCK, StringNote, bassOutput } from './audio/string';
export { warmStrings, preloadBass, prepareBass } from './audio/bass';
export { CLICK, CLICK_HZ, type Sound, type SequenceNote, type SequenceTiming, playSequence, playNote } from './audio/sequence';
export { type EnvelopeTarget, EnvelopedNote, playTremolo, startEnvelopedNote } from './audio/enveloped';
// Voix brute du moteur, pour les cartes qui pilotent elles-mêmes oscillateur et amplificateur (ControlLab).
export { VaNode } from './va';
