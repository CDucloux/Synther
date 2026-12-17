<script lang="ts">
  // Labo des mesures irrégulières : 5/4 (3+2), 7/8 (2+2+3), 7/4 (2+2+3), 3/4 et 4/4 qui alternent,
  // et un 4/4 groupé 3+3+2 (la mesure ne change pas, seuls les accents bougent). Clic aigu au début de
  // la mesure, moyen au début d'un groupe, grave sur les autres pulsations. Tempo et choix en direct.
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
  let { lang, title, start = '7/8' }: Props = $props();

  interface Pattern {
    id: string;
    /** Valeur d'une pulsation : la noire (1) ou la croche (0,5). */
    pulse: 1 | 0.5;
    /** Mesures successives, chacune en groupes de pulsations. */
    bars: number[][];
    note: { fr: string; en: string };
  }
  const PATTERNS: Pattern[] = [
    { id: '5/4', pulse: 1, bars: [[3, 2]], note: { fr: '5/4 groupé 3+2 : un temps long, un temps court. Le cycle reste régulier, les groupes non.', en: '5/4 grouped 3+2: a long beat, a short one. The cycle stays regular, the groups do not.' } },
    { id: '7/8', pulse: 0.5, bars: [[2, 2, 3]], note: { fr: '7/8 groupé 2+2+3 : deux temps courts, un long. On peut aussi grouper 3+2+2.', en: '7/8 grouped 2+2+3: two short beats, one long. It can also be grouped 3+2+2.' } },
    { id: '7/4', pulse: 1, bars: [[2, 2, 3]], note: { fr: '7/4 : sept noires, souvent senties comme 2+2+3 ou 3+2+2.', en: '7/4: seven quarter notes, often felt as 2+2+3 or 3+2+2.' } },
    { id: '3/4 + 4/4', pulse: 1, bars: [[1, 1, 1], [1, 1, 1, 1]], note: { fr: 'Une mesure à 3 temps, une à 4 : la paire forme un cycle de 7 temps.', en: 'One bar of 3, one of 4: the pair forms a 7-beat cycle.' } },
    { id: '4/4 : 3+3+2', pulse: 0.5, bars: [[3, 3, 2]], note: { fr: 'Toujours 4/4 (8 croches), mais groupé 3+3+2 : la mesure ne change pas, seuls les accents trompent l’oreille.', en: 'Still 4/4 (8 eighths), but grouped 3+3+2: the meter does not change, only the accents fool the ear.' } },
  ];
  /** Clic des pulsations à l'intérieur d'un groupe, plus grave que celui des groupes. */
  const PULSE_HZ = 900;

  let chosen = $state(start);
  let tempo = $state(100);
  let current = $state(-1);
  let stop: (() => void) | null = null;
  const uid = $props.id();

  const pattern = $derived(PATTERNS.find((item) => item.id === chosen) ?? PATTERNS[1]);
  const playing = $derived(current >= 0);
  /** Chaque pulsation dessinée : mesure, groupe, place dans le groupe, rang dans le cycle. */
  const cells = $derived.by(() => {
    let index = 0;
    return pattern.bars.map((groups) =>
      groups.map((size, group) =>
        Array.from({ length: size }, (_, place) => ({ index: index++, first: place === 0, bar: group === 0 && place === 0, label: place === 0 ? String(size) : '·' })),
      ),
    );
  });
  const ui = { tempo: { fr: 'Tempo (noire)', en: 'Tempo (quarter)' } };

  function halt(): void {
    stop?.();
    stop = null;
    current = -1;
  }

  function play(): void {
    solo.claim();
    const clicks = cells.flat(2).map((cell) => ({ freq: cell.bar ? CLICK_HZ.bar : cell.first ? CLICK_HZ.beat : PULSE_HZ }));
    stop = playSequence(clicks, (60 / tempo) * pattern.pulse, CLICK, (index) => (current = index), () => {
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
  <div class="presets" role="group" aria-label={title}>
    {#each PATTERNS as item (item.id)}
      <button class="preset-chip" aria-pressed={item.id === chosen} onclick={() => choose(item.id)}>{item.id}</button>
    {/each}
  </div>
  {#each cells as bar, barIndex (barIndex)}
    <div class="odd-bar" aria-hidden="true">
      {#each bar as group, groupIndex (groupIndex)}
        <div class="odd-group" style="--size: {group.length}">
          {#each group as cell (cell.index)}
            <span class="odd-cell" class:odd-cell--first={cell.first} class:odd-cell--bar={cell.bar} class:odd-cell--now={cell.index === current}>{cell.label}</span>
          {/each}
        </div>
      {/each}
    </div>
  {/each}
  <div class="control">
    <label for="{uid}-tempo" class="card__label">{ui.tempo[lang]}</label>
    <span class="control__value mono">{tempo} BPM</span>
    <Slider id="{uid}-tempo" min={60} max={180} step={5} bind:value={tempo} onchange={restart} />
  </div>
  <p class="data-card__note" aria-live="polite">{pattern.note[lang]}</p>
</section>

<style>
  .odd-bar {
    display: flex;
    gap: 6px;
  }
  .odd-group {
    flex: var(--size) 1 0;
    display: grid;
    grid-template-columns: repeat(var(--size), minmax(0, 1fr));
    gap: 3px;
  }
  .odd-cell {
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
  .odd-cell--first {
    color: var(--ink);
  }
  .odd-cell--bar {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .odd-cell--now {
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
