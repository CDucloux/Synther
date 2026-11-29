<script lang="ts">
  // Ligne de basse en tablature (Sol en haut), jouable : tempo réglable, boucle, curseur de lecture.
  // Écriture : « E0 E0 A2 - D2. G4 » = corde + case par pas, « - » silence, « . » note étouffée.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { BASS_PLUCK, CLICK, CLICK_HZ, playSequence } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { BASS_STRINGS, bassNote, midiToFreq, parseTab, stringName } from '../lib/music';

  interface Props {
    lang: Lang;
    title: string;
    tab: string;
    bpm?: number;
    /** Pas par temps : 2 = croches, 4 = doubles croches. */
    perBeat?: number;
    /** Part du pas tenue par chaque note (0,9 = lié, 0,35 = piqué). */
    gate?: number;
    /** Métronome actif au départ. */
    click?: boolean;
  }
  let { lang, title, tab, bpm = 80, perBeat = 2, gate = 0.9, click = true }: Props = $props();

  const steps = $derived(parseTab(tab));
  const strings = [...BASS_STRINGS].reverse();
  let tempo = $state(bpm);
  let loop = $state(true);
  let metronome = $state(click);
  let current = $state(-1);
  let scroller: HTMLDivElement | undefined = $state();

  // Pendant la lecture, la tablature défile pour garder la case jouée en vue (lignes longues sur mobile).
  $effect(() => {
    if (current < 0 || !scroller) return;
    const cell = scroller.querySelector<HTMLElement>(`[data-step="${current}"]`);
    if (!cell) return;
    const left = cell.offsetLeft - scroller.clientWidth / 3;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  });
  let stop: (() => void) | null = null;
  let stopClick: (() => void) | null = null;
  const id = `tab-${Math.random().toString(36).slice(2, 8)}`;

  const ui = {
    tempo: { fr: 'Tempo', en: 'Tempo' },
    loop: { fr: 'En boucle', en: 'Loop' },
    click: { fr: 'Métronome', en: 'Metronome' },
  };

  function start(): void {
    const step = 60 / tempo / perBeat;
    const notes = steps.map((item, index) =>
      item.string === null || item.fret === null
        ? null
        : {
            freq: midiToFreq(bassNote(item.string, item.fret)),
            gate: item.ghost ? 0.15 : gate + tiesAfter(index),
            level: item.ghost ? (BASS_PLUCK.level ?? 0.5) * 0.4 : undefined,
          },
    );
    stop = playSequence(
      notes,
      step,
      BASS_PLUCK,
      (index) => (current = index),
      () => {
        if (loop && stop) start();
        else halt();
      },
    );
    if (!stop) current = -1;
    stopClick?.();
    stopClick = metronome
      ? playSequence(
          Array.from({ length: Math.ceil(steps.length / perBeat) }, (_, index) => ({
            freq: index % 4 === 0 ? CLICK_HZ.bar : CLICK_HZ.beat,
          })),
          60 / tempo,
          CLICK,
        )
      : null;
  }

  /** Nombre de liaisons « ~ » qui prolongent la note du pas `index`. */
  function tiesAfter(index: number): number {
    let count = 0;
    while (steps[index + count + 1]?.tie) count += 1;
    return count;
  }

  /** Corde de la note que prolonge la liaison du pas `index`. */
  function tiedString(index: number): string | null {
    for (let back = index - 1; back >= 0; back -= 1) {
      if (!steps[back].tie) return steps[back].string;
    }
    return null;
  }

  function halt(): void {
    stop?.();
    stop = null;
    stopClick?.();
    stopClick = null;
    current = -1;
  }

  function toggle(): void {
    if (stop) halt();
    else start();
  }

  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="bass" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={stop ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon playing={current >= 0} size={15} />
    </button>
  </header>
  <div class="tab__scroll" bind:this={scroller}>
    <div class="tab" style="grid-template-columns: 22px repeat({steps.length}, minmax(19px, 1fr))">
      {#each strings as line (line.id)}
        <span class="tab__string">{stringName(line.id, lang)}</span>
        {#each steps as item, index (index)}
          <span
            class="tab__cell"
            class:tab__cell--beat={index % perBeat === 0}
            class:tab__cell--now={index === current}
            data-step={line.id === strings[0].id ? index : undefined}
          >
            {#if item.string === line.id}
              <span class="tab__fret" class:tab__fret--ghost={item.ghost}>{item.ghost ? 'x' : item.fret}</span>
            {:else if item.tie && tiedString(index) === line.id}
              <span class="tab__fret tab__fret--ghost">~</span>
            {/if}
          </span>
        {/each}
      {/each}
    </div>
  </div>
  <div class="tab__controls">
    <label for={id} class="card__label">{ui.tempo[lang]}</label>
    <input id={id} class="range" type="range" min="50" max="140" step="1" bind:value={tempo} />
    <span class="mono tab__bpm">{tempo} BPM</span>
  </div>
  <div class="tab__options">
    <label class="tab__loop">
      <input type="checkbox" bind:checked={loop} />
      {ui.loop[lang]}
    </label>
    <label class="tab__loop">
      <input type="checkbox" bind:checked={metronome} />
      {ui.click[lang]}
    </label>
  </div>
</section>

<style>
  .tab__scroll {
    position: relative;
    margin: 0 -14px;
    padding: 0 14px;
    overflow-x: auto;
  }
  .tab {
    display: grid;
    min-width: 100%;
    width: max-content;
  }
  .tab__string {
    height: 30px;
    display: flex;
    align-items: center;
    font: 600 11px/1 var(--font-sans);
    color: var(--muted);
  }
  .tab__cell {
    position: relative;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-image: linear-gradient(to bottom, transparent calc(50% - 0.5px), var(--muted) calc(50% - 0.5px), var(--muted) calc(50% + 0.5px), transparent calc(50% + 0.5px));
    transition: background-color var(--dur-fast) var(--ease-out);
  }
  .tab__cell--beat {
    box-shadow: inset 1px 0 0 var(--border);
  }
  .tab__cell--now {
    background-color: var(--hint-bg);
  }
  .tab__fret {
    position: relative;
    min-width: 17px;
    padding: 0 2px;
    border-radius: 6px;
    background: var(--surface-1);
    font: 500 13px/20px var(--font-mono);
    color: var(--ink);
    text-align: center;
  }
  .tab__cell--now .tab__fret {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .tab__fret--ghost {
    color: var(--muted);
  }
  .tab__controls {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-3);
  }
  .tab__bpm {
    min-width: 64px;
    text-align: right;
  }
  .tab__options {
    display: flex;
    gap: var(--space-5);
  }
  .tab__loop {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    font-size: 14px;
    color: var(--ink-2);
  }
  .tab__loop input {
    width: 20px;
    height: 20px;
    accent-color: var(--accent);
  }
</style>
