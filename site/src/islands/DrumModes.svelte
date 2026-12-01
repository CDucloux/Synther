<script lang="ts">
  // Peau de tambour vue de dessus : les premiers modes de vibration d'une membrane circulaire.
  // Mode (d, c) : d diamètres immobiles, c cercles immobiles (le bord compte). Rapports de fréquence
  // d'après D. A. Russell (Penn State) ; forme calculée avec les fonctions de Bessel J_d.
  // On voit le mode vibrer, on l'entend (sinus), et on compare ses rapports à ceux d'une corde.
  // « Frapper » joue la somme des modes : au centre (modes sans diamètre, brefs : un « toc » sans
  // hauteur nette) ou à mi-chemin du bord (modes à diamètres, plus longs : une hauteur se dégage).
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive, type Playing } from '../lib/audio';
  import { strike, type Mode } from '../lib/percussion';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Fréquence du mode (0,1), en hertz. */
    base?: number;
  }
  let { lang, title, base = 110 }: Props = $props();

  // `rings` : rayons des cercles immobiles intérieurs (zéros de J_d rapportés au dernier),
  // déduits des rapports ci-dessous : (0,2) à 0,436 du rayon (Russell), (0,3) à 0,278 et 0,638.
  /** Premier zéro de J0 : la forme du mode (d, c) est J_d(J01 × rapport × r) cos(d θ). */
  const J01 = 2.4048;
  const MODES = [
    { d: 0, c: 1, ratio: 1, rings: [] },
    { d: 1, c: 1, ratio: 1.593, rings: [] },
    { d: 2, c: 1, ratio: 2.135, rings: [] },
    { d: 0, c: 2, ratio: 2.295, rings: [0.436] },
    { d: 1, c: 2, ratio: 2.917, rings: [1.593 / 2.917] },
    { d: 0, c: 3, ratio: 3.598, rings: [1 / 3.598, 2.295 / 3.598] },
  ];
  const SIZE = 120;
  const MAX_RATIO = 4;

  /** Durées et niveaux indicatifs (en secondes) : modes sans diamètre brefs, modes à diamètres plus longs (Russell). */
  const CENTER: Mode[] = [
    { ratio: 1, level: 1, decay: 0.07 },
    { ratio: 2.295, level: 0.5, decay: 0.1 },
    { ratio: 3.598, level: 0.3, decay: 0.07 },
  ];
  const OFF_CENTER: Mode[] = [
    { ratio: 1, level: 0.5, decay: 0.07 },
    { ratio: 1.593, level: 0.9, decay: 0.55 },
    { ratio: 2.135, level: 0.7, decay: 0.6 },
    { ratio: 2.295, level: 0.25, decay: 0.12 },
    { ratio: 2.917, level: 0.35, decay: 0.4 },
    { ratio: 3.598, level: 0.12, decay: 0.08 },
  ];

  const ui = {
    mode: { fr: 'Mode', en: 'Mode' },
    diameters: { fr: ['aucun diamètre immobile', '1 diamètre immobile', '2 diamètres immobiles'], en: ['no still diameter', '1 still diameter', '2 still diameters'] },
    circles: { fr: ['', '1 cercle immobile (le bord)', '2 cercles immobiles', '3 cercles immobiles'], en: ['', '1 still circle (the rim)', '2 still circles', '3 still circles'] },
    string: { fr: 'corde', en: 'string' },
    skin: { fr: 'peau', en: 'skin' },
    center: { fr: 'Frapper au centre', en: 'Hit the centre' },
    off: { fr: 'Frapper à mi-chemin du bord', en: 'Hit halfway to the rim' },
    harmonic: { fr: 'la fondamentale', en: 'the fundamental' },
    notHarmonic: { fr: 'pas un multiple entier : pas une harmonique', en: 'not a whole multiple: not a harmonic' },
  };

  let chosen = $state(1);
  let playing = $state(false);
  let voice: Voice | null = null;
  let canvas: HTMLCanvasElement | undefined = $state();
  let frame = 0;
  let still = false;

  const mode = $derived(MODES[chosen]);
  const freq = $derived(Math.round(base * mode.ratio * 10) / 10);
  const freqLabel = $derived(freq.toLocaleString(lang));

  /** J_n(x) par sa série entière (assez précise jusqu'à x ≈ 12). */
  function bessel(order: number, x: number): number {
    let sum = 0;
    let term = Math.pow(x / 2, order);
    for (let k = 1; k <= order; k++) term /= k;
    for (let k = 0; k < 40; k++) {
      sum += term;
      term *= -(x * x) / 4 / ((k + 1) * (k + 1 + order));
    }
    return sum;
  }

  /** Forme du mode sur une grille SIZE × SIZE (NaN hors de la peau), normalisée à 1. */
  function shape(d: number, ratio: number): Float32Array {
    const values = new Float32Array(SIZE * SIZE);
    const k = J01 * ratio;
    let peak = 0;
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const x = (col + 0.5) / (SIZE / 2) - 1;
        const y = (row + 0.5) / (SIZE / 2) - 1;
        const r = Math.hypot(x, y);
        const index = row * SIZE + col;
        if (r > 1) {
          values[index] = Number.NaN;
          continue;
        }
        const value = bessel(d, k * r) * Math.cos(d * Math.atan2(y, x));
        values[index] = value;
        peak = Math.max(peak, Math.abs(value));
      }
    }
    for (let index = 0; index < values.length; index++) values[index] /= peak || 1;
    return values;
  }

  function rgb(name: string): [number, number, number] {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const match = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g) ?? ['0', '0', '0'];
    probe.remove();
    return [Number(match[0]), Number(match[1]), Number(match[2])];
  }

  let current: Float32Array | null = null;
  let up: [number, number, number] = [0, 0, 0];
  let down: [number, number, number] = [0, 0, 0];
  let rest: [number, number, number] = [0, 0, 0];

  function paint(swing: number): void {
    const context = canvas?.getContext('2d');
    if (!context || !current) return;
    const image = context.createImageData(SIZE, SIZE);
    for (let index = 0; index < current.length; index++) {
      const value = current[index];
      const offset = index * 4;
      if (Number.isNaN(value)) {
        image.data[offset + 3] = 0;
        continue;
      }
      const amount = value * swing;
      const tint = amount >= 0 ? up : down;
      const mix = Math.min(1, Math.sqrt(Math.abs(amount)));
      for (let channel = 0; channel < 3; channel++) image.data[offset + channel] = rest[channel] + (tint[channel] - rest[channel]) * mix;
      image.data[offset + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }

  $effect(() => {
    current = shape(mode.d, mode.ratio);
    if (still) paint(1);
  });

  onMount(() => {
    up = rgb('--signal');
    down = rgb('--ink-2');
    rest = rgb('--surface-2');
    current = shape(mode.d, mode.ratio);
    still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      paint(1);
      return;
    }
    const tick = (time: number): void => {
      paint(Math.cos(time * 0.004 * Math.sqrt(MODES[chosen].ratio)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startVoice({ wave: 'sine', freq, level: 0.16 });
      playing = voice !== null;
    }
  }

  function choose(index: number): void {
    chosen = index;
    voice?.setFreq(Math.round(base * MODES[index].ratio * 10) / 10);
  }

  function hit(modes: Mode[]): void {
    solo.claim();
    hitSound?.stop();
    hitSound = strike({ freq: base, modes, level: 0.6, noise: { filter: 'lowpass', cutoff: 1800, level: 0.08, decay: 0.01 } });
  }

  function x(ratio: number): number {
    return 10 + (300 * ratio) / MAX_RATIO;
  }

  let hitSound: Playing | null = null;
  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false; hitSound?.stop();
  });
  onDestroy(() => {
    if (frame) cancelAnimationFrame(frame);
    voice?.stop();
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="drum" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="drum">
    <div class="drum__frame">
      <canvas bind:this={canvas} width={SIZE} height={SIZE} class="drum__skin" role="img" aria-label="{ui.mode[lang]} ({mode.d}, {mode.c})"></canvas>
      <svg class="drum__nodes" viewBox="-1 -1 2 2" aria-hidden="true">
        {#each mode.rings as radius (radius)}
          <circle r={radius} class="drum__node" />
        {/each}
        {#each Array.from({ length: mode.d }, (_, index) => Math.PI / (2 * mode.d) + (index * Math.PI) / mode.d) as angle (angle)}
          <line x1={-Math.cos(angle)} y1={-Math.sin(angle)} x2={Math.cos(angle)} y2={Math.sin(angle)} class="drum__node" />
        {/each}
      </svg>
    </div>
    <p class="data-card__note drum__text" aria-live="polite">
      <span class="mono">({mode.d}, {mode.c}) · × {mode.ratio.toLocaleString(lang)} · {freqLabel} Hz</span><br />
      {ui.diameters[lang][mode.d]}, {ui.circles[lang][mode.c]}<br />
      <span class="drum__verdict">{chosen === 0 ? ui.harmonic[lang] : ui.notHarmonic[lang]}</span>
    </p>
  </div>
  <div class="seg" role="group" aria-label={ui.mode[lang]} style="--seg-count: {MODES.length}; --seg-index: {chosen}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MODES as item, index (index)}
      <button class="seg__item mono" aria-pressed={index === chosen} onclick={() => choose(index)}>{item.d},{item.c}</button>
    {/each}
  </div>
  <svg class="drum__ratios" viewBox="0 0 320 64" aria-hidden="true">
    <text x="10" y="11" class="drum__label">{ui.string[lang]}</text>
    <line x1="10" y1="22" x2="310" y2="22" class="drum__axis" />
    {#each [1, 2, 3, 4] as ratio (ratio)}
      <line x1={x(ratio)} y1="14" x2={x(ratio)} y2="30" class="drum__tick" />
    {/each}
    <text x="10" y="45" class="drum__label">{ui.skin[lang]}</text>
    <line x1="10" y1="56" x2="310" y2="56" class="drum__axis" />
    {#each MODES as item, index (index)}
      <line x1={x(item.ratio)} y1="48" x2={x(item.ratio)} y2="64" class="drum__tick" class:drum__tick--on={index === chosen} />
    {/each}
  </svg>
  <div class="drum__hits">
    <button class="toggle-row" data-ripple onclick={() => hit(CENTER)}><Icon name="drum" size={18} stroke={2} />{ui.center[lang]}</button>
    <button class="toggle-row" data-ripple onclick={() => hit(OFF_CENTER)}><Icon name="drum" size={18} stroke={2} />{ui.off[lang]}</button>
  </div>
</section>

<style>
  .drum {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-4);
  }
  .drum__frame {
    position: relative;
    width: 120px;
    height: 120px;
  }
  .drum__skin {
    width: 120px;
    height: 120px;
    border-radius: 50%;
    box-shadow: 0 0 0 3px var(--border);
  }
  .drum__nodes {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .drum__node {
    fill: none;
    stroke: var(--ink);
    stroke-width: 0.025;
    stroke-dasharray: 0.06 0.05;
  }
  .drum__text {
    margin: 0;
  }
  .drum__verdict {
    color: var(--ink-2);
    font-weight: 600;
  }
  .drum__ratios {
    width: 100%;
    height: auto;
    display: block;
  }
  .drum__label {
    font: 600 10px var(--font-sans);
    fill: var(--muted);
  }
  .drum__axis {
    stroke: var(--border);
    stroke-width: 1;
  }
  .drum__tick {
    stroke: var(--signal);
    stroke-width: 2.4;
    stroke-linecap: round;
    opacity: 0.55;
    transition: opacity var(--dur-fast) var(--ease-out);
  }
  .drum__tick--on {
    opacity: 1;
    stroke-width: 3.4;
  }
  .drum__hits {
    display: grid;
    gap: var(--space-2);
  }
  .toggle-row {
    min-height: var(--tap-min);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);
  }
</style>
