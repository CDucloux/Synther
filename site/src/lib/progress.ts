// Progression de l'utilisateur, enregistrée dans le navigateur (localStorage).
// Pas de compte ni de serveur : la progression reste sur l'appareil.

const KEY = 'synther:progress:v1';
const EVENT = 'synther:progress';

interface Stored {
  done: string[];
}

function read(): Stored {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Stored>) : {};
    return { done: Array.isArray(parsed.done) ? parsed.done : [] };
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
