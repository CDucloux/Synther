/** Appui long : `action` tout de suite, puis de plus en plus vite jusqu'à l'appel de la fonction rendue. */
export function holdRepeat(action: () => void): () => void {
  action();
  let wait = 380;
  const tick = (): void => {
    action();
    wait = Math.max(45, wait * 0.8);
    timer = window.setTimeout(tick, wait);
  };
  let timer = window.setTimeout(tick, wait);
  return () => clearTimeout(timer);
}
