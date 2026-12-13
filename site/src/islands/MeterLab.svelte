<script lang="ts">
  // Labo des mesures : 2/4, 3/4, 4/4, 6/8, 12/8. Chaque temps est divisé en deux (mesure simple)
  // ou en trois (mesure composée) ; clic aigu sur le premier temps, clic moyen sur les autres temps,
  // clic grave sur les divisions. La grille s'allume ; tempo réglable pendant la lecture.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { CLICK, CLICK_HZ, playSequence, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Mesure choisie au départ. */
    start?: string;
  }
  let { lang, title, start = '4/4' }: Props = $props();

  interface Meter {
    id: string;
    beats: number;
    division: 2 | 3;
  }
  const METERS: Meter[] = [
    { id: '2/4', beats: 2, division: 2 },
    { id: '3/4', beats: 3, division: 2 },
    { id: '4/4', beats: 4, division: 2 },
    { id: '6/8', beats: 2, division: 3 },
    { id: '12/8', beats: 4, division: 3 },
  ];
  /** Clic des divisions, plus grave que celui des temps. */
  const DIVISION_HZ = 900;

  let chosen = $state(start);
  let tempo = $state(80);
  let current = $state(-1);
  let stop: (() => void) | null = null;
  const uid = $props.id();

  const meter = $derived(METERS.find((item) => item.id === chosen) ?? METERS[2]);
  const playing = $derived(current >= 0);
  const kinds = { 2: { fr: 'binaire', en: 'duple' }, 3: { fr: 'ternaire', en: 'triple' }, 4: { fr: 'quaternaire', en: 'quadruple' } } as const;
  const note = $derived.by(() => {
    const simple = meter.division === 2;
    const kind = kinds[meter.beats as 2 | 3 | 4][lang];
    return lang === 'fr'
      ? `${meter.id} : ${meter.beats} temps, chacun divisé en ${meter.division}. Mesure ${simple ? 'simple' : 'composée'} à ${meter.beats} temps (${kind}).`
      : `${meter.id}: ${meter.beats} beats, each divided into ${meter.division}. ${simple ? 'Simple' : 'Compound'} ${kind} meter.`;
  });
  const ui = { tempo: { fr: 'Tempo', en: 'Tempo' }, beat: { fr: 'temps', en: 'beats' } };

  function halt(): void {
    stop?.();
    stop = null;
    current = -1;
  }

  function play(): void {
    solo.claim();
    const { beats, division } = meter;
    const clicks = Array.from({ length: beats * division }, (_, index) => ({
      freq: index === 0 ? CLICK_HZ.bar : index % division === 0 ? CLICK_HZ.beat : DIVISION_HZ,
    }));
    stop = playSequence(clicks, 60 / tempo / division, CLICK, (index) => (current = index), () => {
      if (stop) {
        stop = null;
        play();
      }
    });
  }

  function restart(): void {
    if (!stop) return;
    halt();
    play();
  }

  function choose(id: string): void {
    chosen = id;
    restart();
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="metronome" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={() => (playing ? halt() : play())}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label={title} style="--seg-count: {METERS.length}; --seg-index: {METERS.indexOf(meter)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each METERS as item (item.id)}
      <button class="seg__item" aria-pressed={item.id === chosen} onclick={() => choose(item.id)}>{item.id}</button>
    {/each}
  </div>
  <div class="grid" style="--beats: {meter.beats}; --per-beat: {meter.division}" aria-hidden="true">
    {#each Array.from({ length: meter.beats }, (_, beat) => beat) as beat (beat)}
      <div class="grid__beat">
        {#each Array.from({ length: meter.division }, (_, index) => index) as index (index)}
          {@const cell = beat * meter.division + index}
          <span class="grid__cell" class:grid__cell--bar={cell === 0} class:grid__cell--beat={index === 0} class:grid__cell--now={cell === current}>
            {index === 0 ? beat + 1 : '·'}
          </span>
        {/each}
      </div>
    {/each}
  </div>
  <div class="control">
    <label for="{uid}-tempo" class="card__label">{ui.tempo[lang]}</label>
    <span class="control__value mono">{tempo} BPM</span>
    <Slider id="{uid}-tempo" min={50} max={160} step={5} bind:value={tempo} onchange={restart} />
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--beats), minmax(0, 1fr));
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
  .grid__cell--bar {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .grid__cell--now {
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
