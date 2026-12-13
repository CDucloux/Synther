<script lang="ts">
  // Labo des syncopes : une mesure en 4/4 découpée en 16 doubles croches. Un motif (préréglage ou
  // cases touchées) joue par-dessus un métronome régulier sur les temps. La lecture est programmée
  // temps par temps : une case ou le métronome changés s'entendent au temps suivant, un tempo ou un
  // préréglage changé relance la mesure. Les attaques hors des temps sonnent une quinte plus haut pour les repérer.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { CLICK, CLICK_HZ, audioNow, playSequence, exclusive, type SequenceNote } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Préréglage choisi au départ. */
    start?: string;
  }
  let { lang, title, start = 'straight' }: Props = $props();

  interface Preset {
    id: string;
    label: { fr: string; en: string };
    hits: number[];
    note: { fr: string; en: string };
  }
  const PRESETS: Preset[] = [
    {
      id: 'straight',
      label: { fr: 'Droit', en: 'Straight' },
      hits: [0, 4, 8, 12],
      note: { fr: 'Une note sur chaque temps : rien ne bouscule la pulsation.', en: 'One note on every beat: nothing pushes against the pulse.' },
    },
    {
      id: 'shifted',
      label: { fr: 'Décalé', en: 'Shifted' },
      hits: [0, 2, 6, 10],
      note: {
        fr: 'Première note raccourcie de moitié, les suivantes avancées d’une croche : elles tombent entre les temps.',
        en: 'First note cut in half, the others moved an eighth earlier: they land between the beats.',
      },
    },
    {
      id: '332',
      label: { fr: '3+3+2', en: '3+3+2' },
      hits: [0, 6, 12],
      note: { fr: 'Huit croches groupées 3+3+2 : la deuxième attaque tombe entre les temps 2 et 3.', en: 'Eight eighths grouped 3+3+2: the second attack falls between beats 2 and 3.' },
    },
    {
      id: 'tresillo',
      label: { fr: 'Tresillo', en: 'Tresillo' },
      hits: [0, 3, 6, 8, 11, 14],
      note: { fr: '3+3+2 en doubles croches, deux fois par mesure : le tresillo.', en: '3+3+2 in sixteenths, twice per bar: the tresillo.' },
    },
    {
      id: '333322',
      label: { fr: '3+3+3+3+2+2', en: '3+3+3+3+2+2' },
      hits: [0, 3, 6, 9, 12, 14],
      note: { fr: 'Seize doubles croches groupées 3+3+3+3+2+2 : le motif de « Beautiful Day ».', en: 'Sixteen sixteenths grouped 3+3+3+3+2+2: the pattern of « Beautiful Day ».' },
    },
  ];
  const CELLS = 16;
  /** Son du motif : note brève, plus grave que les clics ; une quinte plus haut hors des temps. */
  const HIT = { wave: 'triangle', decay: 0.14, level: 0.35 } as const;
  const HIT_HZ = { on: 220, off: 330 };

  let pattern = $state<boolean[]>(cellsOf(PRESETS.find((item) => item.id === start) ?? PRESETS[0]));
  let tempo = $state(90);
  let metronome = $state(true);
  let current = $state(-1);
  let running = false;
  let stops: (() => void)[] = [];
  const uid = $props.id();

  const preset = $derived(PRESETS.find((item) => cellsOf(item).every((on, index) => on === pattern[index])));
  const offbeats = $derived(pattern.filter((on, index) => on && index % 4 !== 0).length);
  const note = $derived(
    preset
      ? preset.note[lang]
      : lang === 'fr'
        ? `Ton motif : ${offbeats} attaque${offbeats > 1 ? 's' : ''} hors des temps.`
        : `Your pattern: ${offbeats} attack${offbeats === 1 ? '' : 's'} off the beat.`,
  );
  const ui = {
    tempo: { fr: 'Tempo', en: 'Tempo' },
    metronome: { fr: 'Métronome', en: 'Metronome' },
    hint: { fr: 'Touche une case pour ajouter ou retirer une note.', en: 'Tap a cell to add or remove a note.' },
  };

  function cellsOf(item: Preset): boolean[] {
    return Array.from({ length: CELLS }, (_, index) => item.hits.includes(index));
  }

  function halt(): void {
    running = false;
    for (const stop of stops) stop();
    stops = [];
    current = -1;
  }

  /** Programme un temps (4 doubles croches) à l'instant `at`, puis le suivant juste avant sa fin. */
  function scheduleBeat(beat: number, at: number): void {
    if (!running) return;
    solo.claim();
    const step = 60 / tempo / 4;
    const cells = Array.from({ length: 4 }, (_, index) => beat * 4 + index);
    const hits: (SequenceNote | null)[] = cells.map((cell) => (pattern[cell] ? { freq: cell % 4 === 0 ? HIT_HZ.on : HIT_HZ.off } : null));
    const clicks: (SequenceNote | null)[] = cells.map((cell) =>
      metronome && cell % 4 === 0 ? { freq: cell === 0 ? CLICK_HZ.bar : CLICK_HZ.beat } : null,
    );
    const next = at + step * 4;
    stops = stops.slice(-4);
    const clickStop = playSequence(clicks, step, CLICK, undefined, undefined, { at });
    const hitStop = playSequence(
      hits,
      step,
      HIT,
      (index) => (current = cells[index]),
      () => scheduleBeat((beat + 1) % 4, next),
      { at, ahead: 0.15 },
    );
    if (clickStop) stops.push(clickStop);
    if (hitStop) stops.push(hitStop);
  }

  function play(): void {
    solo.claim();
    const now = audioNow();
    if (now === null) return;
    running = true;
    scheduleBeat(0, now + 0.08);
  }

  /** Tempo ou préréglage changé : la lecture repart tout de suite au début de la mesure. */
  function restart(): void {
    if (!running) return;
    halt();
    play();
  }

  function choose(item: Preset): void {
    pattern = cellsOf(item);
    restart();
  }

  function toggle(cell: number): void {
    pattern = pattern.map((on, index) => (index === cell ? !on : on));
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="drum" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={current >= 0 ? t(lang, 'stop') : t(lang, 'listen')} onclick={() => (current >= 0 || running ? halt() : play())}>
      <PlayIcon playing={current >= 0} size={15} />
    </button>
  </header>
  <div class="presets" role="group" aria-label={title}>
    {#each PRESETS as item (item.id)}
      <button class="preset-chip" aria-pressed={preset?.id === item.id} onclick={() => choose(item)}>{item.label[lang]}</button>
    {/each}
  </div>
  <div class="grid" role="group" aria-label={ui.hint[lang]}>
    {#each Array.from({ length: 4 }, (_, beat) => beat) as beat (beat)}
      <div class="grid__beat">
        {#each Array.from({ length: 4 }, (_, index) => beat * 4 + index) as cell (cell)}
          <button
            class="grid__cell"
            class:grid__cell--beat={cell % 4 === 0}
            class:grid__cell--on={pattern[cell]}
            class:grid__cell--now={cell === current}
            aria-pressed={pattern[cell]}
            aria-label={`${beat + 1}.${(cell % 4) + 1}`}
            data-ripple
            onclick={() => toggle(cell)}
          >
            {cell % 4 === 0 ? beat + 1 : ''}
          </button>
        {/each}
      </div>
    {/each}
  </div>
  <div class="row-controls">
    <div class="control">
      <label for="{uid}-tempo" class="card__label">{ui.tempo[lang]}</label>
      <span class="control__value mono">{tempo} BPM</span>
      <Slider id="{uid}-tempo" min={60} max={140} step={5} bind:value={tempo} onchange={restart} />
    </div>
    <button class="seg__item toggle-pill" aria-pressed={metronome} onclick={() => (metronome = !metronome)}>
      <Icon name="metronome" size={15} stroke={1.9} />{ui.metronome[lang]}
    </button>
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .grid__beat {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 2px;
  }
  .grid__cell {
    height: 44px;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font: 500 12px/1 var(--font-mono);
    color: var(--muted);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) var(--ease-out),
      box-shadow var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .grid__cell--beat {
    color: var(--ink);
  }
  .grid__cell--on {
    background: var(--accent-deep);
    box-shadow: inset 0 0 0 2px var(--accent);
    color: var(--ink);
  }
  .grid__cell--now {
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
