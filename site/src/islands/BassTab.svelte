<script lang="ts">
  // Ligne de basse en tablature (Sol en haut), jouable : boucle, métronome, curseur de lecture.
  // Tempo réglable en direct pour un exercice ; figé (`locked`) pour la transcription d'un vrai morceau.
  // Écriture : « E0 E0 A2 - D2. G4 » = corde + case par pas, « - » silence, « . » note étouffée.
  import { onDestroy, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { BASS_PLUCK, CLICK, CLICK_HZ, playSequence, warmStrings } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { BASS_STRINGS, bassNote, midiToFreq, parseTab, stringName } from '../lib/music';

  interface Props {
    lang: Lang;
    title: string;
    tab: string;
    bpm?: number;
    /** Pas par temps : 2 = croches, 4 = doubles croches. */
    perBeat?: number;
    /** Part du pas tenue par chaque note (1 = lié jusqu'à la note suivante, 0,35 = piqué). */
    gate?: number;
    /** Métronome actif au départ (non par défaut). */
    click?: boolean;
    /** Tempo figé : transcription d'un morceau, jouée à son tempo d'origine (`bpm`). */
    locked?: boolean;
  }
  let { lang, title, tab, bpm = 80, perBeat = 2, gate = 1, click = false, locked = false }: Props = $props();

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
  let playing = $state(false);

  // Tempo ou métronome changés pendant la lecture : on reprend tout de suite au pas suivant, au nouveau réglage.
  $effect(() => {
    const settings = [tempo, metronome];
    void settings;
    untrack(() => {
      if (!playing) return;
      const next = (current + 1) % steps.length;
      halt();
      start(next);
    });
  });
  const id = `tab-${Math.random().toString(36).slice(2, 8)}`;

  const ui = {
    tempo: { fr: 'Tempo', en: 'Tempo' },
    loop: { fr: 'En boucle', en: 'Loop' },
    click: { fr: 'Métronome', en: 'Metronome' },
    original: { fr: 'tempo du disque', en: 'record tempo' },
  };

  /** Lance la lecture à partir du pas `from` ; la boucle repart du début. */
  function start(from = 0): void {
    const step = 60 / tempo / perBeat;
    const notes = steps.slice(from).map((item, offset) => {
      const index = from + offset;
      return item.string === null || item.fret === null
        ? null
        : {
            freq: midiToFreq(bassNote(item.string, item.fret)),
            gate: item.ghost ? 0.5 : gate + tiesAfter(index),
            level: item.ghost ? (BASS_PLUCK.level ?? 0.5) * 0.55 : undefined,
            fret: item.fret,
            ghost: item.ghost,
          };
    });
    stop = playSequence(
      notes,
      step,
      BASS_PLUCK,
      (offset) => (current = from + offset),
      () => {
        if (loop && stop) {
          stopClick?.();
          start(0);
        } else halt();
      },
    );
    playing = stop !== null;
    if (!stop) current = -1;
    stopClick?.();
    // Un clic par temps, calé sur la grille des pas (premier temps de chaque mesure plus aigu).
    stopClick = metronome
      ? playSequence(
          steps.slice(from).map((_, offset) => {
            const index = from + offset;
            if (index % perBeat !== 0) return null;
            return { freq: (index / perBeat) % 4 === 0 ? CLICK_HZ.bar : CLICK_HZ.beat };
          }),
          step,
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
    playing = false;
  }

  function toggle(): void {
    if (stop) halt();
    else start();
  }

  // Dès que la tablature est visible, ses notes sont calculées en tâche de fond.
  let card: HTMLElement | undefined = $state();
  $effect(() => {
    if (!card || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      warmStrings(
        steps
          .filter((item) => item.string !== null && item.fret !== null)
          .map((item) => ({ freq: midiToFreq(bassNote(item.string!, item.fret!)), fret: item.fret!, ghost: item.ghost })),
      );
    });
    observer.observe(card);
    return () => observer.disconnect();
  });

  onDestroy(halt);
</script>

<section class="data-card" bind:this={card}>
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="bass" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon playing={playing} size={15} />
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
  {#if locked}
    <div class="tab__fixed">
      <Icon name="lock" size={16} stroke={2} />
      <span class="card__label">{ui.tempo[lang]}</span>
      <span class="mono">{tempo} BPM</span>
      <span class="tab__fixed-note">· {ui.original[lang]}</span>
    </div>
  {:else}
    <div class="tab__controls">
      <label for={id} class="card__label">{ui.tempo[lang]}</label>
      <input id={id} class="range" type="range" min="50" max="140" step="1" bind:value={tempo} />
      <span class="mono tab__bpm">{tempo} BPM</span>
    </div>
  {/if}
  <div class="tab__options">
    <button class="toggle" data-ripple aria-pressed={loop} onclick={() => (loop = !loop)}>
      <Icon name="loop" size={18} stroke={2} />
      {ui.loop[lang]}
    </button>
    <button class="toggle" data-ripple aria-pressed={metronome} onclick={() => (metronome = !metronome)}>
      <Icon name="metronome" size={18} stroke={2} />
      {ui.click[lang]}
    </button>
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
  .tab__fixed {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    color: var(--muted);
  }
  .tab__fixed .mono {
    color: var(--ink);
  }
  .tab__fixed-note {
    font-size: 13px;
  }
  .tab__options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .toggle {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color var(--dur-fast) var(--ease-out),
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .toggle[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--hint-bg);
    color: var(--ink);
  }
</style>
