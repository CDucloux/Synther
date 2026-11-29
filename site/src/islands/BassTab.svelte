<script lang="ts">
  // Ligne de basse en tablature (Sol en haut), jouable : boucle, métronome, curseur de lecture.
  // Tempo réglable en direct pour un exercice ; figé (`locked`) pour la transcription d'un vrai morceau.
  // Écriture : « E0 E0 A2 - D2. G4 » = corde + case par pas, « - » silence, « . » note étouffée.
  import { onDestroy, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { BASS_PLUCK, CLICK, CLICK_HZ, audioNow, playSequence, warmStrings } from '../lib/audio';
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
  /** Arrêts des passages en cours (le passage suivant est programmé avant la fin du précédent). */
  let stops: (() => void)[] = [];
  let endTimer = 0;
  let playing = $state(false);
  /** Avance (s) avec laquelle le passage suivant est programmé : la boucle s'enchaîne sans trou. */
  const AHEAD = 0.25;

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

  /**
   * Lance un passage à partir du pas `from`, à l'instant `at` de l'horloge audio (tout de suite par défaut).
   * En boucle, le passage suivant est programmé un peu avant la fin, calé exactement sur la fin de celui-ci.
   */
  function start(from = 0, at?: number): void {
    const now = audioNow();
    if (now === null) return;
    const step = 60 / tempo / perBeat;
    const begin = at ?? now + 0.05;
    const end = begin + (steps.length - from) * step;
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
    const timing = { at: begin, ahead: AHEAD };
    const stopNotes = playSequence(
      notes,
      step,
      BASS_PLUCK,
      (offset) => (current = from + offset),
      () => {
        if (loop) start(0, end);
        else endTimer = window.setTimeout(halt, AHEAD * 1000);
      },
      timing,
    );
    if (!stopNotes) return;
    // Un clic par temps, calé sur la grille des pas (premier temps de chaque mesure plus aigu).
    const stopClick = metronome
      ? playSequence(
          steps.slice(from).map((_, offset) => {
            const index = from + offset;
            if (index % perBeat !== 0) return null;
            return { freq: (index / perBeat) % 4 === 0 ? CLICK_HZ.bar : CLICK_HZ.beat };
          }),
          step,
          CLICK,
          undefined,
          undefined,
          timing,
        )
      : null;
    // On garde les deux derniers passages : celui qui finit de sonner et celui qui commence.
    stops = [...stops.slice(-1), () => (stopNotes(), stopClick?.())];
    playing = true;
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
    if (endTimer) clearTimeout(endTimer);
    for (const stop of stops) stop();
    stops = [];
    current = -1;
    playing = false;
  }

  function toggle(): void {
    if (playing) halt();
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
  <div class="tab__bar">
    {#if locked}
      <span class="tab__fixed" title={ui.original[lang]}>
        <Icon name="lock" size={14} stroke={2} />
        <span class="mono">{tempo} BPM</span>
        <span class="tab__fixed-note">{ui.original[lang]}</span>
      </span>
    {:else}
      <input id={id} class="range" type="range" min="50" max="140" step="1" aria-label={ui.tempo[lang]} bind:value={tempo} />
      <span class="mono tab__bpm">{tempo} BPM</span>
    {/if}
    <button class="toggle" aria-pressed={loop} aria-label={ui.loop[lang]} title={ui.loop[lang]} onclick={() => (loop = !loop)}>
      <Icon name="loop" size={18} stroke={2} />
    </button>
    <button class="toggle" aria-pressed={metronome} aria-label={ui.click[lang]} title={ui.click[lang]} onclick={() => (metronome = !metronome)}>
      <Icon name="metronome" size={18} stroke={2} />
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
  .tab__bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
  }
  .tab__bar .range {
    flex: 1;
    min-width: 0;
  }
  .tab__bpm {
    min-width: 58px;
    font-size: 13px;
    text-align: right;
    color: var(--ink-2);
  }
  .tab__fixed {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
    font-size: 13px;
  }
  .tab__fixed .mono {
    color: var(--ink-2);
  }
  .tab__fixed-note {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* Bascules discrètes : icône seule, grisée au repos, couleur d'accent quand active. */
  .toggle {
    flex: none;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    opacity: 0.6;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition:
      color var(--dur-fast) var(--ease-out),
      opacity var(--dur-fast) var(--ease-out),
      background-color var(--dur-fast) var(--ease-out);
  }
  .toggle:hover {
    opacity: 1;
  }
  .toggle[aria-pressed='true'] {
    color: var(--accent);
    background: var(--hint-bg);
    opacity: 1;
  }
</style>
