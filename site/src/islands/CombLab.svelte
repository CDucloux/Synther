<script lang="ts">
  import { exclusive } from '../lib/audio';
  // Filtre en peigne : un signal (bruit ou dent de scie) plus sa copie retardée de 0,2 à 10 ms.
  // Courbe de réponse |cos(π f τ)| de 0 à 5 kHz : trous à (2k + 1) / (2τ), sommets à k / τ
  // (J. O. Smith, Introduction to Digital Filters). Bascule pour couper la copie et comparer.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { t, type Lang } from '../lib/i18n';
  import { combGain, startMix, type MixVoice } from '../lib/phase';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  type Source = 'noise' | 'sawtooth';
  const SOURCES: Source[] = ['noise', 'sawtooth'];
  const FREQ = 110;
  const MAX_HZ = 5000;
  const DELAY_MIN = 0.2;
  const DELAY_MAX = 10;
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `comb-${uid}`;

  let source = $state<Source>('noise');
  let position = $state(50);
  let copy = $state(true);
  let playing = $state(false);
  let voice: MixVoice | null = null;

  const delayMs = $derived(DELAY_MIN * Math.pow(DELAY_MAX / DELAY_MIN, position / 100));
  const delay = $derived(delayMs / 1000);
  const firstNotch = $derived(1 / (2 * delay));
  const spacing = $derived(1 / delay);

  const curve = $derived.by(() => {
    const points: string[] = [];
    for (let index = 0; index <= 300; index++) {
      const freq = (index / 300) * MAX_HZ;
      const gain = copy ? combGain(freq, delay) : 1;
      points.push(`${index ? 'L' : 'M'}${index} ${(70 - gain * 60).toFixed(1)}`);
    }
    return points.join(' ');
  });
  const ticks = [1000, 2000, 3000, 4000];

  const ui = {
    sources: { noise: { fr: 'Bruit blanc', en: 'White noise' }, sawtooth: { fr: 'Dent de scie', en: 'Sawtooth' } },
    delay: { fr: 'Retard de la copie', en: 'Delay of the copy' },
    copy: { fr: 'Copie retardée', en: 'Delayed copy' },
    note: {
      fr: (notch: string, gap: string) =>
        `Premier trou à ${notch} Hz, puis un tous les ${gap} Hz : les dents du peigne. Plus le retard est court, plus elles s’écartent.`,
      en: (notch: string, gap: string) =>
        `First notch at ${notch} Hz, then one every ${gap} Hz: the teeth of the comb. The shorter the delay, the wider apart they are.`,
    },
    off: {
      fr: 'Copie coupée : le signal passe seul, la réponse est plate.',
      en: 'Copy off: the signal passes alone, the response is flat.',
    },
  };
  const format = (value: number) => Math.round(value).toLocaleString(lang);
  const note = $derived(copy ? ui.note[lang](format(firstNotch), format(spacing)) : ui.off[lang]);

  function begin(): void {
    solo.claim();
    voice = startMix({ source, freq: FREQ, delay, copy });
    playing = voice !== null;
  }

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else begin();
  }

  function choose(next: Source): void {
    if (next === source) return;
    source = next;
    if (playing) {
      voice?.stop();
      begin();
    }
  }

  function flip(): void {
    copy = !copy;
    voice?.setCopy(copy);
  }

  // Lire le réglage avant de tester la voix : sinon Svelte ne le suit pas tant que rien ne joue.
  $effect(() => {
    const next = delay;
    voice?.setDelay(next);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="filter" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>

  <div class="seg" role="group" style="--seg-count: {SOURCES.length}; --seg-index: {SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SOURCES as kind (kind)}
      <button class="seg__item" aria-pressed={kind === source} onclick={() => choose(kind)}>{ui.sources[kind][lang]}</button>
    {/each}
  </div>

  <svg class="comb__graph" viewBox="0 0 300 84" preserveAspectRatio="none" aria-hidden="true">
    {#each ticks as tick (tick)}
      <line x1={(tick / MAX_HZ) * 300} y1="6" x2={(tick / MAX_HZ) * 300} y2="72" class="comb__grid"></line>
    {/each}
    <path d={curve} class="comb__curve"></path>
  </svg>
  <div class="comb__axis mono" aria-hidden="true">
    <span>0</span><span>1 k</span><span>2 k</span><span>3 k</span><span>4 k</span><span>5 kHz</span>
  </div>

  <div class="comb__line">
    <label class="card__label" for={id}>{ui.delay[lang]}</label>
    <span class="mono">{delayMs.toLocaleString(lang, { maximumFractionDigits: delayMs < 1 ? 2 : 1 })} ms</span>
  </div>
  <Slider id={id} min={0} max={100} step={1} bind:value={position} />

  <button class="comb__toggle" class:comb__toggle--on={copy} aria-pressed={copy} data-ripple onclick={flip}>
    <Icon name="stack" size={18} stroke={2} />{ui.copy[lang]}
  </button>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .comb__graph {
    width: 100%;
    height: 84px;
    background: var(--surface-2);
    border-radius: var(--radius-sm);
  }
  .comb__grid {
    stroke: var(--border);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .comb__curve {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .comb__axis {
    display: flex;
    justify-content: space-between;
    color: var(--muted);
    font-size: 11px;
  }
  .comb__line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .comb__toggle {
    align-self: flex-start;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color var(--dur-base) var(--ease-out),
      color var(--dur-base) var(--ease-out);
  }
  .comb__toggle--on {
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
