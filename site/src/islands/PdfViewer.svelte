<script lang="ts">
  // Visionneuse des fiches son (PDF Typst) : PDF.js (Mozilla, Apache-2.0) dessine chaque page dans
  // un canevas net à tous les zooms ; les liens de la fiche (sources) restent cliquables. PDF.js et la
  // fiche ne se chargent qu'à l'ouverture (gardés ensuite par le service worker, hors ligne compris).
  import { onDestroy, onMount, tick } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import type { Lang } from '../lib/i18n';

  let { lang, url, download }: { lang: Lang; url: string; download: string } = $props();

  type Link = { left: number; top: number; width: number; height: number; href: string };
  type Page = { width: number; height: number; links: Link[] };

  const ZOOMS = [1, 1.5, 2, 3, 4];
  let zoomIndex = $state(0);
  let pages = $state<Page[]>([]);
  let status = $state<'loading' | 'ready' | 'error'>('loading');
  let frame: HTMLDivElement;
  let canvases: HTMLCanvasElement[] = $state([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let doc: any = null;
  let renderToken = 0;
  let resizeTimer = 0;

  const ui = {
    loading: { fr: 'Ouverture de la fiche', en: 'Opening the sheet' },
    error: { fr: 'La fiche ne s’ouvre pas (hors ligne ?). Télécharge-la plutôt.', en: 'The sheet will not open (offline?). Download it instead.' },
    zoomIn: { fr: 'Agrandir', en: 'Zoom in' },
    zoomOut: { fr: 'Réduire', en: 'Zoom out' },
    download: { fr: 'PDF', en: 'PDF' },
    page: { fr: 'Page', en: 'Page' },
  };

  /** Dessine toutes les pages à la largeur de la visionneuse × zoom, en pixels réels de l'écran. */
  async function render(): Promise<void> {
    if (!doc || !frame) return;
    const token = ++renderToken;
    const width = frame.clientWidth * ZOOMS[zoomIndex];
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const next: Page[] = [];
    const views = [];
    for (let number = 1; number <= doc.numPages; number += 1) {
      const page = await doc.getPage(number);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: width / base.width });
      const annotations = await page.getAnnotations();
      const links: Link[] = annotations
        .filter((item: { subtype: string; url?: string }) => item.subtype === 'Link' && item.url)
        .map((item: { rect: number[]; url: string }) => {
          const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(item.rect);
          return { left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), href: item.url };
        });
      next.push({ width: viewport.width, height: viewport.height, links });
      views.push({ page, viewport });
    }
    if (token !== renderToken) return;
    pages = next;
    await tick();
    for (const [index, { page, viewport }] of views.entries()) {
      if (token !== renderToken) return;
      const canvas = canvases[index];
      if (!canvas) continue;
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      const context = canvas.getContext('2d');
      if (!context) continue;
      await page.render({ canvasContext: context, canvas, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] }).promise;
    }
    status = 'ready';
  }

  function zoom(step: number): void {
    const next = Math.min(ZOOMS.length - 1, Math.max(0, zoomIndex + step));
    if (next === zoomIndex) return;
    // Garde le même endroit de la page au centre après le zoom.
    const ratio = ZOOMS[next] / ZOOMS[zoomIndex];
    const centerX = (frame.scrollLeft + frame.clientWidth / 2) * ratio;
    const centerY = (window.scrollY + window.innerHeight / 2) * ratio;
    zoomIndex = next;
    void render().then(() => {
      frame.scrollLeft = centerX - frame.clientWidth / 2;
      if (ratio !== 1) window.scrollTo({ top: Math.max(0, centerY - window.innerHeight / 2) });
    });
  }

  function resized(): void {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => void render(), 200);
  }

  onMount(async () => {
    try {
      const pdfjs = await import('pdfjs-dist');
      const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = worker;
      // Fichier entier (pas de lecture par morceaux) : le service worker peut le garder pour le hors ligne.
      doc = await pdfjs.getDocument({ url, disableRange: true, disableStream: true }).promise;
      await render();
      window.addEventListener('resize', resized);
    } catch {
      status = 'error';
    }
  });

  onDestroy(() => {
    if (typeof window === 'undefined') return;
    window.removeEventListener('resize', resized);
    void doc?.destroy();
  });
</script>

<div class="viewer">
  <div class="viewer__bar">
    <div class="viewer__zoom">
      <button class="icon-btn" type="button" aria-label={ui.zoomOut[lang]} disabled={zoomIndex === 0} onclick={() => zoom(-1)}>
        <Icon name="minus" size={18} />
      </button>
      <span class="mono viewer__level">{Math.round(ZOOMS[zoomIndex] * 100)} %</span>
      <button class="icon-btn" type="button" aria-label={ui.zoomIn[lang]} disabled={zoomIndex === ZOOMS.length - 1} onclick={() => zoom(1)}>
        <Icon name="plus" size={18} />
      </button>
    </div>
    <a class="viewer__download" href={url} {download} data-ripple>
      <Icon name="download" size={17} />
      {ui.download[lang]}
    </a>
  </div>

  {#if status === 'loading'}
    <p class="viewer__status mono" role="status"><span class="viewer__spinner"></span>{ui.loading[lang]}</p>
  {:else if status === 'error'}
    <p class="viewer__status">{ui.error[lang]}</p>
  {/if}

  <div class="viewer__frame" bind:this={frame}>
    {#each pages as page, index (index)}
      <div class="viewer__page" style="width: {page.width}px; height: {page.height}px" aria-label="{ui.page[lang]} {index + 1}">
        <canvas bind:this={canvases[index]} style="width: {page.width}px; height: {page.height}px"></canvas>
        {#each page.links as link, linkIndex (linkIndex)}
          <a
            class="viewer__link"
            href={link.href}
            target="_blank"
            rel="noopener"
            style="left: {link.left}px; top: {link.top}px; width: {link.width}px; height: {link.height}px"
            aria-label={link.href}
          ></a>
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .viewer {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .viewer__bar {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    background: var(--bg-0);
  }
  .viewer__zoom {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px;
    border-radius: var(--radius-pill);
    background: var(--surface-1);
  }
  .viewer__level {
    min-width: 52px;
    text-align: center;
    font-size: 13px;
    color: var(--muted);
  }
  .viewer__download {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    padding: 0 var(--space-4);
    border-radius: var(--radius-pill);
    background: var(--surface-1);
    color: var(--ink);
    font-weight: 600;
    font-size: 14px;
    text-decoration: none;
  }
  .viewer__status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }
  .viewer__spinner {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid var(--surface-2);
    border-top-color: var(--accent);
    animation: viewer-spin 0.8s linear infinite;
  }
  @keyframes viewer-spin {
    to {
      transform: rotate(360deg);
    }
  }
  .viewer__frame {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  .viewer__page {
    position: relative;
    flex: none;
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--ink);
  }
  .viewer__page canvas {
    display: block;
  }
  .viewer__link {
    position: absolute;
    border-radius: 2px;
  }
  .viewer__link:focus-visible {
    outline: 2px solid var(--accent);
  }
  @media (prefers-reduced-motion: reduce) {
    .viewer__spinner {
      animation: none;
    }
  }
</style>
