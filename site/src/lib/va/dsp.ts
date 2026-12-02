// Moteur de synthé « analogique virtuel » : le calcul, échantillon par échantillon, sans rien du
// navigateur (le même code tourne dans l'AudioWorklet et dans les tests sous Node).
// Références :
// - Oscillateurs sans repliement : chaque saut de la forme d'onde est remplacé par une marche à bande
//   limitée (« BLEP », Stilson et Smith, « Alias-Free Digital Synthesis of Classic Analog Waveforms »,
//   ICMC 1996 ; Välimäki et Huovilainen, Computer Music Journal 30(2), 2006), ici une marche tirée d'un
//   sinus cardinal fenêtré sur 16 échantillons : presque aussi propre qu'une onde calculée harmonique par
//   harmonique, mais elle garde la synchronisation dure.
// - Filtre en échelle : structure « sans retard dans la boucle » de Zavalishin, The Art of VA Filter
//   Design (Native Instruments, 2018), et saturation de l'entrée d'après Huovilainen, « Non-Linear
//   Digital Implementation of the Moog Ladder Filter », DAFx 2004.
// - Enveloppes en charge de condensateur (courbes exponentielles, attaque qui vise au-delà de 1).
//
// Point d'entrée du calcul (pur : aucun accès au navigateur, testable sous Node) ; le code est réparti
// en oscillator.ts, ladder.ts, envelope.ts et voice.ts.

export { softTanh, type Poles, type FilterMode, Ladder } from './ladder';
export { type OscWave, TABLE_SIZE, Oscillator } from './oscillator';
export { type Stage, type Stages, Envelope, StageEnvelope } from './envelope';
export { type VaSettings, DEFAULTS, OPEN, Drift, VaVoice } from './voice';
