// Mouvement : effet ripple au doigt et réglages des transitions Svelte.
// Durées et courbes lues dans tokens.css (seule source), nulles si
// l'utilisateur a demandé moins d'animations.

/** Éléments qui reçoivent le ripple (délégation : marche aussi dans les îlots). */
const RIPPLE_TARGETS = [
  '.cta:not(.cta--disabled)',
  '.play',
  'a.row',
  '.seg__item',
  '.icon-btn',
  '.resume',
  '.choice',
  '.tabbar a',
  '.sources summary',
  '[data-ripple]',
].join(', ');

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Durée d'un jeton `--dur-*` en millisecondes (0 côté serveur). */
export function duration(name: string): number {
  if (typeof document === 'undefined') return 0;
  return Number.parseFloat(token(name)) || 0;
}

/** Courbe `--ease-out` en fonction JS, pour les transitions Svelte. */
export function easeOut(progress: number): number {
  return 1 - Math.pow(1 - progress, 4);
}

/** Paramètres d'apparition (fly) : légère montée, durée `--dur-base`. */
export function rise(): { y: number; duration: number; easing: (p: number) => number } {
  return { y: 8, duration: duration('--dur-base'), easing: easeOut };
}

function startRipple(event: PointerEvent): void {
  if (event.pointerType === 'mouse' || !event.isPrimary || reducedMotion()) return;
  const host = event.target instanceof Element ? event.target.closest<HTMLElement>(RIPPLE_TARGETS) : null;
  if (!host || host.matches(':disabled, [aria-disabled="true"]')) return;

  const box = host.getBoundingClientRect();
  const left = event.clientX - box.left;
  const top = event.clientY - box.top;
  const radius = Math.hypot(Math.max(left, box.width - left), Math.max(top, box.height - top));
  const wave = document.createElement('span');
  wave.className = 'ripple';
  wave.setAttribute('aria-hidden', 'true');
  Object.assign(wave.style, {
    left: `${left - radius}px`,
    top: `${top - radius}px`,
    width: `${radius * 2}px`,
    height: `${radius * 2}px`,
  });
  host.append(wave);

  const easing = token('--ease-out');
  const grow = wave.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
    duration: duration('--dur-ripple'),
    easing,
    fill: 'forwards',
  });
  const released = new Promise<void>((resolve) => {
    const release = (): void => {
      for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
        host.removeEventListener(type, release);
      }
      resolve();
    };
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
      host.addEventListener(type, release, { passive: true });
    }
  });
  // Le cercle finit de s'étendre même si le doigt se lève tôt, puis s'efface.
  void Promise.all([grow.finished.catch(() => undefined), released]).then(() => {
    wave
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: duration('--dur-base'), easing, fill: 'forwards' })
      .finished.catch(() => undefined)
      .finally(() => wave.remove());
  });
}

/** Branche le ripple sur toute la page (une fois, dans Base.astro). */
export function initRipple(): void {
  document.addEventListener('pointerdown', startRipple, { passive: true });
}
