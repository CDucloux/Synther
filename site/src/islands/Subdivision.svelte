<script lang="ts">
  // Labo de subdivision : une mesure de 4 temps, chaque temps divisé en 1, 2, 3 ou 4 ;
  // clic de métronome sur les temps, note de basse sur chaque subdivision, grille qui s'allume.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { BASS_PLUCK, CLICK, CLICK_HZ, playSequence, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { bassNote, midiToFreq } from '../lib/music';

  interface Props {
    lang: Lang;
    title: string;
    /** Divisions proposées par temps. */
    divisions?: number[];
    bpm?: number;
  }
  let { lang, title, divisions = [1, 2, 4, 3], bpm = 80 }: Props = $props();

  const BEATS = 4;
  let division = $state(2);
  let tempo = $state(bpm);
  let current = $state(-1);
  let stops: (() => void)[] = [];
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `sub-${uid}`;

  const names: Record<number, Record<Lang, string>> = {
    1: { fr: 'Noires', en: 'Quarters' },
    2: { fr: 'Croches', en: 'Eighths' },
    3: { fr: 'Triolets', en: 'Triplets' },
    4: { fr: 'Doubles', en: 'Sixteenths' },
  };
  const counts: Record<number, string[]> = {
    1: ['1'],
    2: ['1', '&'],
    3: ['1', 'tri', 'let'],
    4: ['1', 'e', '&', 'a'],
  };
  const ui = {
    tempo: { fr: 'Tempo', en: 'Tempo' },
    note: {
      fr: (n: number) => `${n} note${n > 1 ? 's' : ''} par temps, ${n * BEATS} par mesure de 4 temps.`,
      en: (n: number) => `${n} note${n > 1 ? 's' : ''} per beat, ${n * BEATS} per 4-beat bar.`,
    },
  };
  const cells = $derived(Array.from({ length: BEATS * division }, (_, index) => index));
  const playing = $derived(current >= 0);

  function halt(): void {
    for (const stop of stops) stop();
    stops = [];
    current = -1;
  }

  function start(): void {
    solo.claim();
    const beat = 60 / tempo;
    const bass = cells.map(() => ({ freq: midiToFreq(bassNote('E', 0)) }));
    const clicks = Array.from({ length: BEATS }, (_, index) => ({ freq: index === 0 ? CLICK_HZ.bar : CLICK_HZ.beat }));
    const stopBass = playSequence(bass, beat / division, BASS_PLUCK, (index) => (current = index), () => {
      if (stops.length) {
        stops = [];
        start();
      }
    });
    const stopClick = playSequence(clicks, beat, CLICK);
    stops = [stopBass, stopClick].filter((stop): stop is () => void => stop !== null);
  }

  function toggle(): void {
    if (stops.length) halt();
    else start();
  }

  function choose(value: number): void {
    const wasPlaying = stops.length > 0;
    halt();
    division = value;
    if (wasPlaying) start();
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    halt();
  });
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="clock" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div
    class="seg"
    role="group"
    aria-label={title}
    style="--seg-count: {divisions.length}; --seg-index: {divisions.indexOf(division)}"
  >
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each divisions as value (value)}
      <button class="seg__item" aria-pressed={value === division} onclick={() => choose(value)}>{names[value][lang]}</button>
    {/each}
  </div>
  <div class="grid" style="--per-beat: {division}" aria-hidden="true">
    {#each Array.from({ length: BEATS }, (_, beat) => beat) as beat (beat)}
      <div class="grid__beat">
        {#each counts[division] as syllable, index (index)}
          {@const cell = beat * division + index}
          <span class="grid__cell" class:grid__cell--beat={index === 0} class:grid__cell--now={cell === current}>
            {index === 0 ? beat + 1 : syllable}
          </span>
        {/each}
      </div>
    {/each}
  </div>
  <div class="grid__tempo">
    <label for={id} class="card__label">{ui.tempo[lang]}</label>
    <Slider id={id} min={50} max={140} step={5} bind:value={tempo} onchange={() => stops.length && (halt(), start())} />
    <span class="mono">{tempo} BPM</span>
  </div>
  <p class="data-card__note" aria-live="polite">{ui.note[lang](division)}</p>
</section>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .grid__beat {
    display: grid;
    grid-template-columns: repeat(var(--per-beat), minmax(0, 1fr));
    gap: 3px;
  }
  .grid__cell {
    height: 44px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    display: flex;
    align-items: center;
    justify-content: center;
    font: 500 12px/1 var(--font-mono);
    color: var(--muted);
    transition:
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .grid__cell--beat {
    color: var(--ink);
  }
  .grid__cell--now {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .grid__tempo {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-3);
  }
</style>
