// Nombre d'écoutes d'une leçon : composants qui jouent du son dans son texte MDX.
// Sert aux pastilles de la leçon et à la carte « prochaine leçon » de l'accueil.
const LISTENING =
  /<(ListenCard|OctaveLadder|Spectrum|PulseWidth|DetuneCard|Keyboard|Fretboard|BassTab|IntervalView|Subdivision|ScaleView|FilterLab|ChordView|EnvLab|PwmLab|PhaseMix|CombLab|FilterPhase|TriggerLab|StagesLab)\b/g;

export function countListens(body: string | undefined): number {
  return (body?.match(LISTENING) ?? []).length;
}
