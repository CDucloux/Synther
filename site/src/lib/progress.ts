// Progression de l'utilisateur, enregistrée dans le navigateur (localStorage).
// Pas de compte ni de serveur : la progression reste sur l'appareil.

const KEY = 'synther:progress:v1';
const EVENT = 'synther:progress';

interface Stored {
  done: string[];
}

/** Anciens slugs français (avant les adresses en anglais, 2026-11-29) : la progression déjà cochée suit. */
const RENAMED: Record<string, string> = {
  'le-son': 'sound',
  'modes-bruit': 'modes-noise',
  'sources-modificateurs': 'sources-modifiers',
  'oscillateur': 'oscillator',
  'pentes': 'slopes',
  'filtre': 'filter',
  'enveloppe': 'envelope',
  'adsr-plus': 'beyond-adsr',
  'am-anneau': 'am-ring',
  'vocodeur': 'vocoder',
  'clavier-mono': 'mono-keyboards',
  'polyphonie': 'polyphony',
  'effets': 'effects',
  'cuivres': 'brass',
  'guitare': 'guitar',
  'peaux': 'drums',
  'metaux': 'metals',
  'ensembles': 'string-ensembles',
  'cordes-frottees': 'bowed-strings',
  'intervalles': 'intervals',
  'gammes': 'scales',
  'accords': 'chords',
  'tonalite': 'keys',
  'modes': 'rock-modes',
  'rythme': 'rhythm',
  'forme': 'form',
  'septiemes': 'sevenths',
  'blues-jazz': 'jazz-blues',
  'manche': 'fretboard',
  'placement': 'timing',
  'arpeges': 'arpeggios',
  'approches': 'approach-notes',
  'main-gauche': 'fretting-hand',
  'main-droite': 'plucking-hand',
  'etouffer': 'muting',
  'harmoniques': 'harmonics',
  'double-cordes': 'double-stops',
  'aigu': 'upper-register',
  'micros': 'pickups',
  'attaque': 'plucking-position',
  'cordes-reglages': 'strings-setup',
  'ampli': 'amp',
  'egaliseur': 'eq',
  'studio-scene': 'studio-stage',
  'pedales': 'pedals',
  'saturation': 'drive',
  'effets-filtres': 'filter-effects',
  'effets-modulation': 'modulation-effects',
  'delai': 'delay-reverb',
  'chaine': 'signal-chain',
  'psyche': 'psych',
  'ballade': 'ballads',
  'grille': 'chord-charts',
  'construire': 'writing-lines',
  'basse-pedale': 'pedal-points',
  'modes-basse': 'bass-modes',
  'relever': 'transcribing',
  'batteur': 'drummer',
  'travail': 'practicing-time',
};

function read(): Stored {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Stored>) : {};
    return { done: Array.isArray(parsed.done) ? [...new Set(parsed.done.map((slug) => RENAMED[slug] ?? slug))] : [] };
  } catch {
    return { done: [] };
  }
}

/** Slugs des leçons terminées (vide côté serveur). */
export function doneLessons(): string[] {
  if (typeof window === 'undefined') return [];
  return read().done;
}

/** Marque la leçon `slug` comme terminée et prévient les composants abonnés. */
export function markDone(slug: string): void {
  const stored = read();
  if (!stored.done.includes(slug)) stored.done.push(slug);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stored));
  } catch {
    // Stockage indisponible (navigation privée) : la progression ne sera pas gardée.
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** Appelle `listener` à chaque changement de progression ; renvoie la fonction de désabonnement. */
export function onProgress(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
