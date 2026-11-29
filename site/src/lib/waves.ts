// Formes d'onde classiques : tracé pour l'oscilloscope et amplitudes des harmoniques.
// Amplitudes (séries de Fourier) : dent de scie 1/n pour toutes les harmoniques,
// carré 1/n pour les impaires, triangle 1/n² pour les impaires.

export type WaveType = 'sine' | 'triangle' | 'square' | 'sawtooth';

export const waveTypes: WaveType[] = ['sine', 'triangle', 'square', 'sawtooth'];

/** Valeur de l'onde `type` à la phase `phase` (0 à 1), entre -1 et 1. */
export function waveValue(type: WaveType, phase: number): number {
  const local = phase - Math.floor(phase);
  switch (type) {
    case 'sine':
      return Math.sin(2 * Math.PI * local);
    case 'square':
      return local < 0.5 ? 1 : -1;
    case 'triangle':
      if (local < 0.25) return 4 * local;
      if (local < 0.75) return 2 - 4 * local;
      return 4 * local - 4;
    case 'sawtooth':
      return 2 * local - 1;
  }
}

/** Chemin SVG de `periods` périodes de l'onde, dans une boîte `width` × `height`. */
export function wavePath(type: WaveType, periods: number, width: number, height: number, samples = 480): string {
  const points: string[] = [];
  for (let index = 0; index <= samples; index++) {
    const position = index / samples;
    const value = waveValue(type, position * periods);
    const x = (position * width).toFixed(1);
    const y = (height / 2 - value * height * 0.38).toFixed(1);
    points.push(`${index === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  return points.join(' ');
}

/** Amplitudes relatives des harmoniques 1 à `count` (la fondamentale vaut 1). */
export function harmonicAmplitudes(type: WaveType, count = 12): number[] {
  const amplitudes: number[] = [];
  for (let rank = 1; rank <= count; rank++) {
    const odd = rank % 2 === 1;
    if (type === 'sine') amplitudes.push(rank === 1 ? 1 : 0);
    else if (type === 'sawtooth') amplitudes.push(1 / rank);
    else if (type === 'square') amplitudes.push(odd ? 1 / rank : 0);
    else amplitudes.push(odd ? 1 / (rank * rank) : 0);
  }
  return amplitudes;
}

const noteNames = {
  fr: ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
  en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
};

/**
 * Nom de la note la plus proche de `freq`.
 * Convention française : 440 Hz = La3 ; anglaise : 440 Hz = A4.
 */
export function noteName(freq: number, lang: 'fr' | 'en'): string {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  const name = noteNames[lang][((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - (lang === 'fr' ? 2 : 1);
  return `${name}${octave}`;
}
