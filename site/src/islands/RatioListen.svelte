<script lang="ts">
  // L'observation attribuée à Pythagore : deux cordes dont les longueurs sont dans un rapport simple
  // (1:2, 2:3) sonnent bien ensemble, un rapport quelconque non. Explication visible : les harmoniques
  // des deux cordes tombent alors aux mêmes fréquences (traits reliés).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { playNote, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Fondamentale de la corde longue, en hertz. */
    base?: number;
  }
  let { lang, title, base = 110 }: Props = $props();

  /** Rapports de longueur (longue : courte) ; la corde courte vibre `ratio` fois plus vite. */
  const choices = [
    { id: 'octave', label: '1:2', ratio: 2 },
    { id: 'fifth', label: '2:3', ratio: 1.5 },
    { id: 'odd', label: { fr: '1:1,21', en: '1:1.21' }, ratio: 1.2135 },
  ] as const;
  const COUNT = 8;
  const WIDTH = 320;
  const TOP = 22;
  const BOTTOM = 74;
  const SPAN = base * COUNT;

  const notes = {
    octave: {
      fr: 'Chaque harmonique de la corde courte tombe sur une harmonique paire de la longue.',
      en: 'Every harmonic of the short string lands on an even harmonic of the long one.',
    },
    fifth: {
      fr: 'Une harmonique sur deux de la corde courte tombe sur une harmonique de la longue (3 sur 2, 6 sur 4…).',
      en: 'Every other harmonic of the short string lands on one of the long string (3 on 2, 6 on 4…).',
    },
    odd: {
      fr: 'Aucune harmonique ne coïncide : les deux sons se frottent.',
      en: 'No harmonic coincides: the two sounds rub against each other.',
    },
  };
  const ui = {
    long: { fr: 'corde longue', en: 'long string' },
    short: { fr: 'corde courte', en: 'short string' },
  };

  let chosen = $state<(typeof choices)[number]['id']>('fifth');
  let playing = $state(false);
  let voices: Voice[] = [];
  let timer = 0;

  const ratio = $derived(choices.find((choice) => choice.id === chosen)!.ratio);
  const low = $derived(Array.from({ length: COUNT }, (_, index) => base * (index + 1)));
  const high = $derived(
    Array.from({ length: COUNT }, (_, index) => base * ratio * (index + 1)).filter((freq) => freq <= SPAN + 1),
  );
  const shared = $derived(high.filter((freq) => low.some((other) => Math.abs(other - freq) < 0.5)));

  function x(freq: number): number {
    return 12 + ((WIDTH - 24) * freq) / SPAN;
  }

  function label(choice: (typeof choices)[number]): string {
    return typeof choice.label === 'string' ? choice.label : choice.label[lang];
  }

  function stop(): void {
    for (const voice of voices) voice.stop();
    voices = [];
    if (timer) clearTimeout(timer);
    playing = false;
  }

  function play(): void {
    solo.claim();
    stop();
    // Cordes pincées : onde riche, filtre un peu fermé, extinction naturelle.
    voices = [base, base * ratio]
      .map((freq) => playNote({ wave: 'sawtooth', freq, cutoff: 1800, decay: 2.2, level: 0.1 }, 2.6))
      .filter((voice): voice is Voice => voice !== null);
    playing = voices.length > 0;
    timer = window.setTimeout(() => (playing = false), 2600);
  }

  function choose(id: (typeof choices)[number]['id']): void {
    chosen = id;
    play();
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    stop();
  });
  onDestroy(stop);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="tuning" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={() => (playing ? stop() : play())}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" style="--seg-count: {choices.length}; --seg-index: {choices.findIndex((choice) => choice.id === chosen)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each choices as choice (choice.id)}
      <button class="seg__item mono" aria-pressed={choice.id === chosen} onclick={() => choose(choice.id)}>{label(choice)}</button>
    {/each}
  </div>
  <svg class="ratio" viewBox="0 0 {WIDTH} 96" aria-hidden="true">
    <text x="12" y="12" class="ratio__label">{ui.long[lang]} · {base} Hz</text>
    <text x="12" y="92" class="ratio__label">{ui.short[lang]} · {Math.round(base * ratio * 10) / 10} Hz</text>
    <line x1="12" y1={TOP} x2={WIDTH - 12} y2={TOP} class="ratio__axis" />
    <line x1="12" y1={BOTTOM} x2={WIDTH - 12} y2={BOTTOM} class="ratio__axis" />
    {#each shared as freq (freq)}
      <line x1={x(freq)} y1={TOP} x2={x(freq)} y2={BOTTOM} class="ratio__link" />
    {/each}
    {#each low as freq (freq)}
      <circle cx={x(freq)} cy={TOP} r="4" class="ratio__dot" />
    {/each}
    {#each high as freq (freq)}
      <circle cx={x(freq)} cy={BOTTOM} r="4" class="ratio__dot" class:ratio__dot--shared={shared.includes(freq)} />
    {/each}
  </svg>
  <p class="data-card__note" aria-live="polite">{notes[chosen][lang]}</p>
</section>

<style>
  .ratio {
    width: 100%;
    height: auto;
    display: block;
  }
  .ratio__label {
    font: 600 10px var(--font-sans);
    fill: var(--muted);
  }
  .ratio__axis {
    stroke: var(--border);
    stroke-width: 1;
  }
  .ratio__link {
    stroke: var(--ink-2);
    stroke-width: 2;
    stroke-dasharray: 3 3;
  }
  .ratio__dot {
    fill: var(--signal);
  }
  .ratio__dot--shared {
    fill: var(--ink);
  }
</style>
