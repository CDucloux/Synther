// En-tête collant d'une leçon : bascule « module » → « titre + section en cours » une fois le
// titre passé, barre de progression de lecture, sommaire en volet (dialog) qui glisse du bas.
import { duration, token } from './motion';

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Branche l'en-tête de la page de leçon (une fois, dans la page). */
export function initLessonNav(): void {
  const bar = document.querySelector<HTMLElement>('[data-lesson-bar]');
  if (!bar) return;
  const title = document.querySelector<HTMLElement>('[data-lesson-title]');
  const fill = bar.querySelector<HTMLElement>('[data-reading-progress]');
  const sectionName = bar.querySelector<HTMLElement>('[data-bar-section]');
  const sectionCount = bar.querySelector<HTMLElement>('[data-bar-count]');
  const sectionIcon = bar.querySelector<HTMLElement>('[data-bar-icon]');
  const article = document.querySelector<HTMLElement>('.lesson-body');
  const headings = [...document.querySelectorAll<HTMLElement>('.lesson-body h2.section-title')];
  const sheet = document.querySelector<HTMLDialogElement>('[data-toc-sheet]');
  let current = -1;

  // Titre de la leçon sorti de l'écran : l'en-tête affiche le titre et la section en cours.
  if (title) {
    new IntersectionObserver(
      ([entry]) => bar.classList.toggle('is-scrolled', !entry.isIntersecting),
      { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` },
    ).observe(title);
  }

  function showSection(position: number): void {
    if (position === current || !headings[position]) return;
    const first = current === -1;
    current = position;
    const heading = headings[position];
    if (sectionName) sectionName.textContent = heading.textContent?.trim() ?? '';
    if (sectionCount) sectionCount.textContent = `· ${position + 1} / ${headings.length}`;
    if (sectionIcon) sectionIcon.innerHTML = heading.querySelector('[data-section-icon]')?.innerHTML ?? '';
    for (const link of document.querySelectorAll<HTMLElement>('[data-toc-link]')) {
      link.toggleAttribute('aria-current', link.dataset.tocLink === heading.id);
    }
    if (!first) {
      sectionName?.parentElement?.animate(
        [
          { opacity: 0, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: duration('--dur-base'), easing: token('--ease-out') },
      );
    }
  }

  let queued = false;
  function update(): void {
    queued = false;
    const offset = bar!.offsetHeight + 24;
    // Section en cours : la dernière dont le titre a passé le tiers haut de l'écran.
    const line = Math.max(offset, window.innerHeight / 3);
    let position = 0;
    headings.forEach((heading, index) => {
      if (heading.getBoundingClientRect().top <= line) position = index;
    });
    showSection(position);
    if (fill && article) {
      const box = article.getBoundingClientRect();
      const read = clamp((offset - box.top) / Math.max(1, box.height - window.innerHeight + offset));
      fill.style.transform = `scaleX(${read})`;
    }
  }
  function schedule(): void {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  update();

  if (!sheet) return;
  const panel = sheet.querySelector<HTMLElement>('.sheet__panel');

  function closeSheet(then?: () => void): void {
    if (!sheet!.open) return;
    const time = duration('--dur-base');
    const out = panel?.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], {
      duration: time,
      easing: token('--ease-in-out'),
    });
    sheet!.classList.add('is-closing');
    const finish = (): void => {
      sheet!.classList.remove('is-closing');
      sheet!.close();
      then?.();
    };
    if (out && time > 0) out.finished.then(finish, finish);
    else finish();
  }

  document.querySelector('[data-toc-open]')?.addEventListener('click', () => {
    sheet.showModal();
    panel?.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
      duration: duration('--dur-slow'),
      easing: token('--ease-out'),
    });
  });
  sheet.querySelector('[data-toc-close]')?.addEventListener('click', () => closeSheet());
  // Toucher le fond (hors du volet) ferme le sommaire.
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) closeSheet();
  });
  sheet.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeSheet();
  });
  for (const link of sheet.querySelectorAll<HTMLAnchorElement>('[data-toc-link]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const target = document.getElementById(link.dataset.tocLink ?? '');
      closeSheet(() => {
        target?.scrollIntoView({ behavior: duration('--dur-base') > 0 ? 'smooth' : 'auto' });
        history.replaceState(null, '', `#${target?.id ?? ''}`);
      });
    });
  }
}

