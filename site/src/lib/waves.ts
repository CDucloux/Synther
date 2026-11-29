// Formes d'onde classiques : tracé pour l'oscilloscope et amplitudes des harmoniques.
// Amplitudes (séries de Fourier) : dent de scie 1/n pour toutes les harmoniques,
// carré 1/n pour les impaires, triangle 1/n² pour les impaires.

export type WaveType = 'sine' | 'triangle' | 'square' | 'sawtooth';

export const waveTypes: WaveType[] = ['sine', 'triangle', 'square', 'sawtooth'];

/** Nom de chaque onde, en français et en anglais. */
export const waveLabels: Record<WaveType, { fr: string; en: string }> = {
  sine: { fr: 'Sinus', en: 'Sine' },
  triangle: { fr: 'Triangle', en: 'Triangle' },
  square: { fr: 'Carré', en: 'Square' },
  sawtooth: { fr: 'Scie', en: 'Saw' },
};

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

/**
 * Onde rectangulaire (impulsion) de rapport cyclique `duty` (part haute de la période, 0 à 1).
 * Elle vaut la somme de deux dents de scie décalées de `duty` période (Puckette, ch. 10) :
 * l'harmonique k a une amplitude proportionnelle à |sin(π k duty)| / k, nulle quand k × duty est entier.
 */
export function pulseAmplitudes(duty: number, count = 12): number[] {
  const raw: number[] = [];
  for (let rank = 1; rank <= count; rank++) {
    const value = Math.abs(Math.sin(Math.PI * rank * duty)) / rank;
    raw.push(value < 1e-9 ? 0 : value);
  }
  const top = Math.max(...raw);
  return raw.map((value) => (top > 0 ? value / top : 0));
}

/** Coefficients de Fourier (cosinus, sinus) d'une impulsion, pour PeriodicWave du Web Audio. */
export function pulseCoefficients(duty: number, count = 128): { real: Float32Array; imag: Float32Array } {
  const real = new Float32Array(count + 1);
  const imag = new Float32Array(count + 1);
  for (let rank = 1; rank <= count; rank++) {
    real[rank] = Math.sin(2 * Math.PI * rank * duty) / (Math.PI * rank);
    imag[rank] = (1 - Math.cos(2 * Math.PI * rank * duty)) / (Math.PI * rank);
  }
  return { real, imag };
}

/** Chemin SVG de `periods` périodes d'une impulsion de rapport cyclique `duty`. */
export function pulsePath(duty: number, periods: number, width: number, height: number): string {
  const high = (height / 2 - height * 0.38).toFixed(1);
  const low = (height / 2 + height * 0.38).toFixed(1);
  const period = width / periods;
  const parts: string[] = [`M0 ${low}`];
  for (let index = 0; index < periods; index++) {
    const start = (index * period).toFixed(1);
    const fall = (index * period + duty * period).toFixed(1);
    const end = ((index + 1) * period).toFixed(1);
    parts.push(`L${start} ${low}`, `L${start} ${high}`, `L${fall} ${high}`, `L${fall} ${low}`, `L${end} ${low}`);
  }
  return parts.join(' ');
}

/** Écart en cents entre `freq` et `freq + offset` (100 cents = un demi-ton, 1 200 = une octave). */
export function centsBetween(freq: number, offset: number): number {
  return 1200 * Math.log2((freq + offset) / freq);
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
