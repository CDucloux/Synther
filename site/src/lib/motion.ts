// Mouvement : effet ripple au doigt, glissement des contrôles segmentés et
// réglages des transitions Svelte.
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

/** Valeur brute d'une variable CSS de tokens.css (courbe, couleur). */
export function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Durée d'un jeton `--dur-*` en millisecondes (0 côté serveur).
 * Accepte `ms` et `s` : la minification du CSS réécrit `600ms` en `.6s`.
 */
export function duration(name: string): number {
  if (typeof document === 'undefined') return 0;
  const raw = token(name);
  const value = Number.parseFloat(raw) || 0;
  return raw.endsWith('ms') ? value : raw.endsWith('s') ? value * 1000 : value;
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

  // Disque centré sur le doigt, assez grand pour atteindre le coin le plus éloigné.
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

  // Croissance décélérée : l'onde part vite du point touché puis ralentit.
  const spread = duration('--dur-ripple');
  wave.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
    duration: spread,
    easing: token('--ease-ripple'),
    fill: 'forwards',
  });

  // Effacement : au lever du doigt, mais jamais avant la moitié de l'expansion,
  // pour qu'un toucher bref laisse voir l'onde ; l'expansion continue pendant le fondu.
  const halfway = new Promise<void>((resolve) => window.setTimeout(resolve, spread / 2));
  const released = new Promise<void>((resolve) => {
    const release = (): void => {
      for (const type of RELEASE_EVENTS) host.removeEventListener(type, release);
      resolve();
    };
    for (const type of RELEASE_EVENTS) host.addEventListener(type, release, { passive: true });
  });
  void Promise.all([halfway, released]).then(() => {
    wave
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: duration('--dur-ripple-fade'),
        easing: token('--ease-out'),
        fill: 'forwards',
      })
      .finished.catch(() => undefined)
      .finally(() => wave.remove());
  });
}

const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'pointerleave'] as const;

/** Place la pastille d'un contrôle segmenté sur le segment `index`. */
function moveThumb(segment: HTMLElement, index: number): void {
  segment.style.setProperty('--seg-index', String(index));
}

/** Index du segment choisi d'après le balisage (aria-current ou aria-pressed). */
function chosenIndex(segment: HTMLElement): number {
  const items = [...segment.querySelectorAll('.seg__item')];
  return Math.max(
    0,
    items.findIndex((item) => item.matches('[aria-current="true"], [aria-pressed="true"]')),
  );
}

// Segments qui sont des liens (bascule FR / EN) : la pastille part tout de suite
// vers le segment touché, la transition de page prend le relais.
function slideOnNavigate(event: MouseEvent): void {
  const item = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a.seg__item') : null;
  const segment = item?.closest<HTMLElement>('.seg');
  if (!item || !segment || item.matches('[aria-current="true"]')) return;
  moveThumb(segment, [...segment.querySelectorAll('.seg__item')].indexOf(item));
}

// Retour arrière depuis le cache du navigateur : la pastille revient sur le segment de la page.
function resetThumbs(event: PageTransitionEvent): void {
  if (!event.persisted) return;
  for (const segment of document.querySelectorAll<HTMLElement>('.seg:has(a.seg__item)')) {
    moveThumb(segment, chosenIndex(segment));
  }
}

/** Branche le ripple et le glissement des segments sur toute la page (une fois, dans Base.astro). */
export function initMotion(): void {
  document.addEventListener('pointerdown', startRipple, { passive: true });
  document.addEventListener('click', slideOnNavigate);
  window.addEventListener('pageshow', resetThumbs);
}
