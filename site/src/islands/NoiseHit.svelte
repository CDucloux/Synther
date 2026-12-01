<script lang="ts">
  import { exclusive, type Playing } from '../lib/audio';
  // Bruit blanc, puis filtré, puis frappé : la matière des percussions analogiques sans hauteur
  // (Synth Secrets, partie 2). Bruit continu avec filtre réglable en direct, et coup bref dont on
  // règle la durée. La courbe montre le filtre (réponse calculée par le navigateur).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { noiseResponse, startNoise, strike, type NoiseFilter, type NoiseSettings, type NoiseVoice } from '../lib/percussion';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `noise-${uid}`;
  const FILTERS: NoiseFilter[] = ['none', 'lowpass', 'bandpass', 'highpass'];
  const LOW = 60;
  const HIGH = 16000;
  const WIDTH = 320;
  const HEIGHT = 70;
  const labels: Record<NoiseFilter, Record<Lang, string>> = {
    none: { fr: 'Blanc', en: 'White' },
    lowpass: { fr: 'Grave', en: 'Low' },
    bandpass: { fr: 'Bande', en: 'Band' },
    highpass: { fr: 'Aigu', en: 'High' },
  };
  const notes: Record<NoiseFilter, Record<Lang, string>> = {
    none: { fr: 'Toutes les fréquences à la fois : un souffle.', en: 'Every frequency at once: a hiss.' },
    lowpass: { fr: 'Passe-bas : il ne reste que le grave, un grondement.', en: 'Low-pass: only the low end is left, a rumble.' },
    bandpass: { fr: 'Passe-bande : une seule région du spectre, un souffle « accordé ».', en: 'Band-pass: one region of the spectrum, a “tuned” hiss.' },
    highpass: { fr: 'Passe-haut : il ne reste que l’aigu, un chuintement.', en: 'High-pass: only the top is left, a sizzle.' },
  };
  const ui = {
    filter: { fr: 'Filtre', en: 'Filter' },
    freq: { fr: 'Fréquence', en: 'Frequency' },
    length: { fr: 'Durée du coup', en: 'Hit length' },
    hit: { fr: 'Frapper', en: 'Hit' },
  };

  let filter = $state<NoiseFilter>('none');
  let position = $state(55);
  let length = $state(30);
  let playing = $state(false);
  let voice: NoiseVoice | null = null;

  const cutoff = $derived(Math.round(LOW * Math.pow(HIGH / LOW, position / 100)));
  const decay = $derived(0.02 + (length / 100) * 0.4);
  const settings = $derived<NoiseSettings>({ filter, cutoff, q: filter === 'bandpass' ? 3 : 0.7 });
  const freqs = Array.from({ length: 80 }, (_, index) => LOW * Math.pow(HIGH / LOW, index / 79));
  const curve = $derived.by(() => {
    const gains = filter === 'none' ? freqs.map(() => 1) : noiseResponse(freqs, settings);
    if (!gains) return '';
    return gains
      .map((gain, index) => {
        const db = Math.max(-36, 20 * Math.log10(Math.max(gain, 1e-6)));
        const x = (WIDTH * index) / (freqs.length - 1);
        const y = 8 + ((HEIGHT - 8) * -Math.min(0, db)) / 36 - Math.max(0, db) * 1.2;
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  });
  const area = $derived(curve ? `${curve} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z` : '');

  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startNoise(settings, 0.1);
      playing = voice !== null;
    }
  }

  function hit(): void {
    solo.claim();
    hitSound?.stop();
    hitSound = strike({ noise: { ...settings, level: 1, decay }, level: filter === 'none' || filter === 'highpass' ? 0.22 : 0.4 });
  }

  function format(hz: number): string {
    return hz >= 1000 ? `${(hz / 1000).toLocaleString(lang, { maximumFractionDigits: 1 })} kHz` : `${hz} Hz`;
  }

  let hitSound: Playing | null = null;
  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false; hitSound?.stop();
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="noise" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label={ui.filter[lang]} style="--seg-count: {FILTERS.length}; --seg-index: {FILTERS.indexOf(filter)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each FILTERS as type (type)}
      <button class="seg__item" aria-pressed={type === filter} onclick={() => (filter = type)}>{labels[type][lang]}</button>
    {/each}
  </div>
  <svg class="noise__curve" viewBox="0 0 {WIDTH} {HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
    <path d={area} class="noise__area" />
    <path d={curve} class="noise__line" vector-effect="non-scaling-stroke" />
  </svg>
  <div class="noise__axis mono" aria-hidden="true"><span>60 Hz</span><span>1 kHz</span><span>16 kHz</span></div>
  <div class="noise__control" class:noise__control--off={filter === 'none'}>
    <label class="card__label" for="{id}-freq">{ui.freq[lang]}</label>
    <input id="{id}-freq" class="range" type="range" min="0" max="100" step="1" bind:value={position} disabled={filter === 'none'} />
    <span class="mono noise__value">{format(cutoff)}</span>
  </div>
  <div class="noise__control">
    <label class="card__label" for="{id}-length">{ui.length[lang]}</label>
    <input id="{id}-length" class="range" type="range" min="0" max="100" step="1" bind:value={length} />
    <span class="mono noise__value">{Math.round(decay * 1000)} ms</span>
  </div>
  <p class="data-card__note" aria-live="polite">{notes[filter][lang]}</p>
  <button class="toggle-row" data-ripple onclick={hit}><Icon name="drum" size={18} stroke={2} />{ui.hit[lang]}</button>
</section>

<style>
  .noise__curve {
    width: 100%;
    height: 70px;
    display: block;
  }
  .noise__area {
    fill: var(--signal);
    opacity: 0.16;
    transition: d var(--dur-base) var(--ease-out);
  }
  .noise__line {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
    transition: d var(--dur-base) var(--ease-out);
  }
  .noise__axis {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: var(--muted);
  }
  .noise__control {
    display: grid;
    grid-template-columns: 7.5em 1fr 4.5em;
    align-items: center;
    gap: var(--space-3);
    transition: opacity var(--dur-fast) var(--ease-out);
  }
  .noise__control--off {
    opacity: 0.45;
  }
  .noise__value {
    text-align: right;
    font-size: 12px;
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
