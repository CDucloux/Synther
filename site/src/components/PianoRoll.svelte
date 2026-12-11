<script lang="ts">
  // Grille d'une fiche en « piano roll » : le clavier à gauche (une rangée par demi-ton, les notes de la
  // fiche nommées sur leur touche), les notes en barres (longueur = durée, liaisons comprises), le nom
  // écrit à chaque changement de note, les mesures numérotées. Pendant la lecture, la colonne qui sonne
  // et la touche à jouer s'allument, et la grille défile pour suivre.
  //   steps        : les pas (notes MIDI, noms de la fiche, durée en pas)
  //   current      : index du pas qui sonne, -1 sinon
  //   stepsPerBeat : pas par noire (barres de temps et de mesure, mesure à 4 temps)
  //   label        : texte lu par les lecteurs d'écran
  //   onkey        : touche du clavier tenue (note MIDI) ou relâchée (null) ; sans lui, clavier inerte
  import { isBlack } from '../lib/music';
  import { sheetNoteName, type SheetStep } from '../lib/sheet-sound';
  import type { Lang } from '../lib/i18n';

  interface Props {
    steps: SheetStep[];
    current: number;
    stepsPerBeat: number;
    lang: Lang;
    label: string;
    onkey?: (note: number | null) => void;
  }
  let { steps, current, stepsPerBeat, lang, label, onkey }: Props = $props();

  const KEYS = 56;
  const HEAD = 16;
  const MIN_STEP = 14;

  let width = $state(0);
  let scroller: HTMLDivElement | undefined = $state();

  /** Plage jouée, élargie d'un demi-ton de chaque côté. */
  const range = $derived.by(() => {
    const all = steps.flatMap((step) => step.notes);
    return { low: Math.min(...all) - 1, high: Math.max(...all) + 1 };
  });
  const rows = $derived(range.high - range.low + 1);
  const rowHeight = $derived(Math.max(10, Math.min(16, Math.round(190 / rows))));
  const height = $derived(HEAD + rows * rowHeight);
  const total = $derived(steps.reduce((sum, step) => sum + step.length, 0));
  const stepWidth = $derived(Math.max(MIN_STEP, width / Math.max(1, total)));
  const rollWidth = $derived(total * stepWidth);
  const perBar = $derived(stepsPerBeat * 4);

  /** Nom de chaque note jouée, pour les touches. */
  const names = $derived.by(() => {
    const map = new Map<number, string>();
    for (const step of steps) step.notes.forEach((note, index) => map.set(note, sheetNoteName(step.names[index] ?? '', lang)));
    return map;
  });

  const rowY = (note: number): number => HEAD + (range.high - note) * rowHeight;

  /** Touche tenue au doigt (ou à la souris), null sinon. */
  let pressed: number | null = $state(null);

  /** Note de la rangée sous le doigt, ou null au-dessus du clavier. */
  const noteAt = (event: PointerEvent): number | null => {
    const row = Math.floor((event.offsetY - HEAD) / rowHeight);
    return row < 0 || row >= rows ? null : range.high - row;
  };

  function press(event: PointerEvent & { currentTarget: SVGSVGElement }): void {
    const note = noteAt(event);
    if (!onkey || note === null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pressed = note;
    onkey(note);
  }

  /** Glisser le doigt d'une touche à l'autre joue la nouvelle note. */
  function slide(event: PointerEvent): void {
    const note = noteAt(event);
    if (pressed === null || note === null || note === pressed) return;
    pressed = note;
    onkey?.(note);
  }

  function lift(): void {
    if (pressed === null) return;
    pressed = null;
    onkey?.(null);
  }

  /**
   * Barres : début et durée en pas. Nom affiché quand la note change, sauf si elle revient après un
   * seul pas (deux notes qui alternent : les noms se chevaucheraient), et toujours en début de mesure.
   */
  const bars = $derived.by(() => {
    let start = 0;
    let previous: number[] = [];
    let before: number[] = [];
    const out: { step: number; start: number; length: number; note: number; name: string | null }[] = [];
    steps.forEach((step, index) => {
      step.notes.forEach((note, voice) => {
        const changed = previous.length !== step.notes.length || previous[voice] !== note;
        const alternating = before.length === step.notes.length && before[voice] === note;
        const shown = !step.held?.[voice] && (start % perBar === 0 || (changed && !alternating));
        out.push({ step: index, start, length: step.length, note, name: shown ? sheetNoteName(step.names[voice] ?? '', lang) : null });
      });
      before = previous;
      previous = step.notes.length ? step.notes : [];
      start += step.length;
    });
    return out;
  });

  const starts = $derived.by(() => {
    let start = 0;
    return steps.map((step) => {
      const here = start;
      start += step.length;
      return here;
    });
  });

  const playing = $derived(new Set(current >= 0 ? steps[current]?.notes ?? [] : []));

  // Suivre la lecture quand la grille dépasse la largeur de la carte.
  $effect(() => {
    if (!scroller || current < 0) return;
    const x = starts[current] * stepWidth;
    const view = scroller.clientWidth;
    if (x < scroller.scrollLeft || x + stepWidth > scroller.scrollLeft + view) {
      scroller.scrollTo({ left: Math.max(0, x - stepWidth), behavior: 'smooth' });
    }
  });
</script>

<div class="roll" role="img" aria-label={label}>
  <svg
    class="roll__keys"
    class:roll__keys--live={onkey}
    width={KEYS}
    {height}
    viewBox="0 0 {KEYS} {height}"
    aria-hidden="true"
    onpointerdown={press}
    onpointermove={slide}
    onpointerup={lift}
    onpointercancel={lift}
    onlostpointercapture={lift}
  >
    {#each Array.from({ length: rows }, (_, index) => range.high - index) as note (note)}
      {@const black = isBlack(note)}
      {@const name = names.get(note)}
      <rect
        x={black ? 0 : 0}
        y={rowY(note) + 0.5}
        width={black ? KEYS * 0.62 : KEYS - 1}
        height={rowHeight - 1}
        rx="2"
        class="roll__key"
        class:roll__key--black={black}
        class:roll__key--used={name}
        class:roll__key--on={playing.has(note) || pressed === note}
      />
      {#if name}
        <text x={KEYS - 4} y={rowY(note) + rowHeight / 2} class="roll__key-name" class:roll__key-name--on={playing.has(note) || pressed === note}>{name}</text>
      {/if}
    {/each}
  </svg>
  <div class="roll__scroll" bind:this={scroller} bind:clientWidth={width}>
    <svg width={rollWidth} {height} viewBox="0 0 {rollWidth} {height}" aria-hidden="true">
      {#each Array.from({ length: rows }, (_, index) => range.high - index) as note (note)}
        <rect x="0" y={rowY(note)} width={rollWidth} height={rowHeight} class="roll__lane" class:roll__lane--black={isBlack(note)} />
      {/each}
      {#each Array.from({ length: Math.ceil(total / stepsPerBeat) + 1 }, (_, beat) => beat * stepsPerBeat) as at (at)}
        <line x1={at * stepWidth} x2={at * stepWidth} y1={at % perBar ? HEAD : 0} y2={height} class="roll__line" class:roll__line--bar={at % perBar === 0} />
        {#if at % perBar === 0 && at < total}
          <text x={at * stepWidth + 3} y="11" class="roll__bar">{at / perBar + 1}</text>
        {/if}
      {/each}
      {#if current >= 0}
        <rect x={starts[current] * stepWidth} y={HEAD} width={steps[current].length * stepWidth} height={rows * rowHeight} class="roll__now" />
      {/if}
      {#each bars as bar, index (index)}
        <rect
          x={bar.start * stepWidth + 1}
          y={rowY(bar.note) + 1}
          width={Math.max(2, bar.length * stepWidth - 2)}
          height={rowHeight - 2}
          rx="2"
          class="roll__note"
          class:roll__note--on={bar.step === current}
        />
      {/each}
      {#each bars as bar, index (index)}
        {#if bar.name}
          <text x={bar.start * stepWidth + 2} y={rowY(bar.note) - 2} class="roll__name">{bar.name}</text>
        {/if}
      {/each}
    </svg>
  </div>
</div>

<style>
  .roll {
    display: flex;
    margin: var(--space-2) 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-0);
    overflow: hidden;
  }
  .roll__keys {
    flex: none;
    border-right: 1px solid var(--border);
  }
  .roll__keys--live {
    cursor: pointer;
    touch-action: none;
    user-select: none;
  }
  .roll__key {
    fill: var(--ink-2);
    opacity: 0.55;
    transition: fill var(--dur-fast) var(--ease-out), opacity var(--dur-fast) var(--ease-out);
  }
  .roll__key--black {
    fill: var(--surface-2);
    opacity: 1;
  }
  .roll__key--used {
    opacity: 0.9;
  }
  .roll__key--on {
    fill: var(--accent);
    opacity: 1;
  }
  .roll__key-name {
    pointer-events: none;
    font: 600 9px var(--font-mono);
    fill: var(--ink-inverse);
    text-anchor: end;
    dominant-baseline: central;
  }
  .roll__key--black + .roll__key-name {
    fill: var(--ink);
  }
  .roll__key-name--on {
    fill: var(--ink);
  }
  .roll__scroll {
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: thin;
  }
  .roll__scroll svg {
    display: block;
  }
  .roll__lane {
    fill: transparent;
  }
  .roll__lane--black {
    fill: var(--surface-1);
  }
  .roll__line {
    stroke: var(--border);
    stroke-width: 1;
    opacity: 0.6;
  }
  .roll__line--bar {
    stroke: var(--muted);
    opacity: 0.7;
  }
  .roll__bar {
    font: 600 10px var(--font-mono);
    fill: var(--muted);
  }
  .roll__now {
    fill: var(--accent);
    opacity: 0.18;
  }
  .roll__note {
    fill: var(--signal);
    transition: fill var(--dur-fast) var(--ease-out);
  }
  .roll__note--on {
    fill: var(--accent);
  }
  .roll__name {
    font: 600 10px var(--font-mono);
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--bg-0);
    stroke-width: 3px;
  }
</style>
