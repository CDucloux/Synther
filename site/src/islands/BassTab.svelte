<script lang="ts">
  // Ligne de basse en tablature (Sol en haut), jouable : boucle, métronome, curseur de lecture.
  // Tempo réglable en direct pour un exercice ; figé (`locked`) pour la transcription d'un vrai morceau.
  // Écriture : « E0 E0 A2 - D2. G4 » = corde + case par pas, « - » silence, « . » note étouffée.
  import { onDestroy, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { BASS_PLUCK, CLICK, CLICK_HZ, audioNow, playSequence, prepareBass, warmStrings, exclusive } from '../lib/audio';
  import { createBassRig, type BassRig } from '../lib/bass-rig';
  import { holdRepeat } from '../lib/hold-repeat';
  import { t, type Lang } from '../lib/i18n';
  import { BASS_STRINGS, parseTab, stringName, tabFreq, tabNotes } from '../lib/music';
  import { dotted, rhythmCells } from '../lib/rhythm';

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
    /** Mesure (chiffrage) : temps par mesure, valeur du temps (4 = noire). */
    meter?: [number, number];
    /** Deux amplis (propre, plus saturé à couper ou remettre) au lieu du son de basse commun. */
    twoAmps?: boolean;
  }
  let { lang, title, tab, bpm = 80, perBeat = 2, gate = 1, click = false, locked = false, meter = [4, 4], twoAmps = false }: Props = $props();

  const steps = $derived(parseTab(tab));
  const compound = $derived(meter[1] === 8 && meter[0] % 3 === 0);
  const rhythm = $derived(rhythmCells(steps, perBeat, compound ? meter[0] / 3 : meter[0], compound));
  const bar = $derived(perBeat * (compound ? meter[0] / 3 : meter[0]));
  /** Rangée de la grille de la notation rythmique, sous les quatre cordes. */
  const RHYTHM_ROW = 5;
  const strings = [...BASS_STRINGS].reverse();
  let tempo = $state(bpm);
  let loop = $state(true);
  let metronome = $state(click);
  let current = $state(-1);
  let drive = $state(true);
  let rig: BassRig | null = null;
  $effect(() => {
    const next = drive;
    rig?.setDrive(next);
  });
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
    // Petit délai : pendant un appui long sur « + », on ne relance qu'une fois le tempo posé.
    const timer = window.setTimeout(() =>
      untrack(() => {
        if (!playing) return;
        const next = (current + 1) % steps.length;
        halt();
        start(next);
      }),
      90,
    );
    return () => clearTimeout(timer);
  });

  const ui = {
    tempo: { fr: 'Tempo', en: 'Tempo' },
    loop: { fr: 'En boucle', en: 'Loop' },
    click: { fr: 'Métronome', en: 'Metronome' },
    drive: { fr: 'Ampli saturé ajouté au propre', en: 'Dirty amp added to the clean one' },
    original: { fr: 'Tempo du disque', en: 'Record tempo' },
    slower: { fr: 'Plus lent', en: 'Slower' },
    faster: { fr: 'Plus rapide', en: 'Faster' },
  };

  /**
   * Lance un passage à partir du pas `from`, à l'instant `at` de l'horloge audio (tout de suite par défaut).
   * En boucle, le passage suivant est programmé un peu avant la fin, calé exactement sur la fin de celui-ci.
   */
  /**
   * Force d'attaque selon la place dans la mesure, comme une main qui groove : premier temps appuyé,
   * temps suivants un peu moins, contretemps et doubles croches plus légers. Au doigt, on ne joue presque
   * jamais à pleine force : même le premier temps reste sous la couche la plus forte des échantillons.
   */
  function accent(index: number): number {
    const inBeat = index % perBeat;
    if (inBeat === 0) return index % bar === 0 ? 0.76 : 0.64;
    if (perBeat === 4 && inBeat === 2) return 0.58;
    return perBeat === 4 ? 0.5 : 0.56;
  }

  function start(from = 0, at?: number): void {
    solo.claim();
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
            freq: tabFreq(item.string, item.fret, item.harmonic),
            gate: item.ghost ? 0.5 : gate + tiesAfter(index),
            level: item.ghost ? (BASS_PLUCK.level ?? 0.5) * 0.55 : undefined,
            fret: item.fret,
            ghost: item.ghost,
            velocity: accent(index),
            grace: item.grace ? { semitones: item.grace.fret - item.fret, kind: item.grace.kind } : undefined,
            link: item.link === 'tap' ? ('hammer' as const) : item.link,
            slideOut: item.slideOut,
          };
    });
    if (twoAmps) rig ??= createBassRig(drive);
    const timing = { at: begin, ahead: AHEAD };
    const bass = { ...timing, output: rig?.input };
    const stopNotes = playSequence(
      notes,
      step,
      BASS_PLUCK,
      (offset) => (current = from + offset),
      () => {
        if (loop) start(0, end);
        else endTimer = window.setTimeout(halt, AHEAD * 1000);
      },
      bass,
    );
    if (!stopNotes) return;
    // Doubles cordes : une ligne de plus par corde ajoutée, sur la même grille.
    const alsoNotes = (layer: number) =>
      steps.slice(from).map((item, offset) => {
        const note = item.also?.[layer];
        return note ? { freq: tabFreq(note.string, note.fret, note.harmonic), gate: gate + tiesAfter(from + offset), fret: note.fret, velocity: accent(from + offset) } : null;
      });
    const depth = Math.max(0, ...steps.map((item) => item.also?.length ?? 0));
    const stopAlso = Array.from({ length: depth }, (_, layer) => playSequence(alsoNotes(layer), step, BASS_PLUCK, undefined, undefined, bass));
    // Un clic par temps, calé sur la grille des pas (premier temps de chaque mesure plus aigu).
    const stopClick = metronome
      ? playSequence(
          steps.slice(from).map((_, offset) => {
            const index = from + offset;
            if (index % perBeat !== 0) return null;
            return { freq: index % bar === 0 ? CLICK_HZ.bar : CLICK_HZ.beat };
          }),
          step,
          CLICK,
          undefined,
          undefined,
          timing,
        )
      : null;
    // On garde les deux derniers passages : celui qui finit de sonner et celui qui commence.
    stops = [...stops.slice(-1), () => (stopNotes(), stopClick?.(), stopAlso.forEach((stop) => stop?.()))];
    playing = true;
  }

  /** Nombre de liaisons « ~ » qui prolongent la note du pas `index`. */
  function tiesAfter(index: number): number {
    let count = 0;
    while (steps[index + count + 1]?.tie) count += 1;
    return count;
  }

  function halt(): void {
    if (endTimer) clearTimeout(endTimer);
    for (const stop of stops) stop();
    stops = [];
    current = -1;
    playing = false;
  }

  const TEMPO_MIN = 50;
  const TEMPO_MAX = 160;
  let release = (): void => undefined;

  /** Change le tempo d'un cran ; appui long : le tempo défile, de plus en plus vite. */
  function nudge(delta: number): void {
    tempo = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, tempo + delta));
  }
  function hold(delta: number): void {
    release();
    release = holdRepeat(() => nudge(delta));
  }

  /** Signe écrit d'une liaison (comme sur les tablatures imprimées). */
  const LINK_MARK = { hammer: 'h', pull: 'p', slide: '/', tap: 't' } as const;

  /** Vrai entre le clic sur lecture et l'arrivée des échantillons de basse. */
  let waiting = false;

  function toggle(): void {
    if (playing || waiting) {
      waiting = false;
      halt();
      return;
    }
    // Les enregistrements de la basse doivent être chargés avant la première note (sinon la corde
    // calculée jouerait à leur place) : on les attend, brièvement, puis on lance.
    waiting = true;
    playing = true;
    void prepareBass(tabNotes(steps)).then(() => {
      if (!waiting) return;
      waiting = false;
      start();
    });
  }

  // Dès que la tablature est visible, ses notes sont calculées en tâche de fond.
  let card: HTMLElement | undefined = $state();
  $effect(() => {
    if (!card || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      warmStrings(tabNotes(steps));

    });
    observer.observe(card);
    return () => observer.disconnect();
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    halt();
  });
  onDestroy(() => {
    release();
    halt();
  });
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
    <div class="tab" style="grid-template-columns: 22px 18px repeat({steps.length}, minmax(22px, 1fr))">
      <span class="tab__meter" style="grid-row: 1 / 5; grid-column: 2" aria-label="{meter[0]}/{meter[1]}">
        <span>{meter[0]}</span><span>{meter[1]}</span>
      </span>
      {#each strings as line, row (line.id)}
        <span class="tab__string" style="grid-row: {row + 1}; grid-column: 1">{stringName(line.id, lang)}</span>
        {#each steps as item, index (index)}
          {@const held = rhythm[index]?.held}
          <span
            class="tab__cell"
            class:tab__cell--beat={index % perBeat === 0 && index % bar !== 0}
            class:tab__cell--bar={index % bar === 0 && index > 0}
            class:tab__cell--end={index === steps.length - 1}
            class:tab__cell--now={index === current}
            style="grid-row: {row + 1}; grid-column: {index + 3}"
            data-step={row === 0 ? index : undefined}
          >
            {#if item.string === line.id}
              <span class="tab__fret" class:tab__fret--ghost={item.ghost}
                >{#if item.link}<span class="tab__grace">{LINK_MARK[item.link]}</span>{/if}{#if item.grace}<span class="tab__grace"
                    >{item.grace.fret}{LINK_MARK[item.grace.kind]}</span
                  >{/if}{item.ghost
                  ? 'x'
                  : item.harmonic
                    ? `<${item.fret}>`
                    : item.fret}{#if item.slideOut}<span class="tab__grace">\</span>{/if}</span
              >
            {:else if item.also?.some((note) => note.string === line.id)}
              {@const other = item.also.find((note) => note.string === line.id)}
              <span class="tab__fret">{other?.harmonic ? `<${other.fret}>` : other?.fret}</span>
            {:else if held && held.string === line.id}
              <span class="tab__fret tab__fret--held">({held.fret})</span>
            {/if}
          </span>
        {/each}
      {/each}
      {#each rhythm as cell, index (index)}
        <span class="rhythm" class:tab__cell--now={index === current} style="grid-row: {RHYTHM_ROW}; grid-column: {index + 3}" aria-hidden="true">
          {#if cell.note !== null && cell.note < 4}
            <span class="rhythm__stem" class:rhythm__stem--half={cell.note >= 2}></span>
          {/if}
          {#if cell.note !== null && dotted(cell.note)}<span class="rhythm__dot"></span>{/if}
          {#each cell.beams as beam, level (level)}
            {#if beam.left || beam.right}
              <span class="rhythm__beam" style="top: {level === 0 ? 21 : 16}px; left: {beam.left ? '0' : '50%'}; right: {beam.right ? '0' : '50%'}"></span>
            {/if}
          {/each}
          {#if cell.flags}
            <svg class="rhythm__flags" viewBox="0 0 8 20" width="8" height="20">
              <path d="M0.5 19.5 Q5 17.5 7 12" />
              {#if cell.flags === 2}<path d="M0.5 14.5 Q5 12.5 7 7" />{/if}
            </svg>
          {/if}
          {#if cell.rest !== null}
            <svg class="rhythm__rest" viewBox="0 0 12 20" width="12" height="20">
              {#if cell.rest >= 2}
                <rect x="1" y={cell.rest >= 4 ? 6 : 9} width="10" height="4" />
                <line x1="0" y1={cell.rest >= 4 ? 6 : 13} x2="12" y2={cell.rest >= 4 ? 6 : 13} />
              {:else if cell.rest >= 1}
                <path d="M4 2 L8 7 L5 10 L8 14 Q4 13 5 18" />
              {:else}
                <circle cx="4" cy="5" r="1.8" />
                <path d="M4 7 Q7 7 9 4 L5 17" />
                {#if cell.rest === 0.25}<circle cx="3" cy="10" r="1.8" /><path d="M3 12 Q6 12 7.6 9" />{/if}
              {/if}
              {#if dotted(cell.rest)}<circle cx="11" cy="8" r="1.2" />{/if}
            </svg>
          {/if}
        </span>
      {/each}
    </div>
  </div>
  <div class="tab__bar">
    {#if locked}
      <span class="tempo tempo--locked" title={ui.original[lang]}>
        <Icon name="lock" size={14} stroke={2} />
        <span class="tempo__value">{tempo}<small>BPM</small></span>
      </span>
    {:else}
      <span class="tempo" role="group" aria-label={ui.tempo[lang]}>
        {#each [-1, 1] as delta (delta)}
          {#if delta > 0}<span class="tempo__value" aria-live="polite">{tempo}<small>BPM</small></span>{/if}
          <button
            class="tempo__step"
            aria-label={(delta < 0 ? ui.slower : ui.faster)[lang]}
            disabled={delta < 0 ? tempo <= TEMPO_MIN : tempo >= TEMPO_MAX}
            onpointerdown={() => hold(delta)}
            onpointerup={() => release()}
            onpointerleave={() => release()}
            onpointercancel={() => release()}
            onkeydown={(event) => (event.key === 'Enter' || event.key === ' ') && nudge(delta)}
          >
            <Icon name={delta < 0 ? 'minus' : 'plus'} size={16} stroke={2.2} />
          </button>
        {/each}
      </span>
    {/if}
    {#if twoAmps}
      <button class="toggle-pill seg__item" aria-pressed={drive} title={ui.drive[lang]} onclick={() => (drive = !drive)}>Drive</button>
    {/if}
    <span class="tab__spacer"></span>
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
  .tab__cell--bar {
    box-shadow: inset 1.5px 0 0 var(--muted);
  }
  .tab__cell--end {
    box-shadow: inset -1.5px 0 0 var(--muted);
  }
  .tab__cell--beat.tab__cell--end {
    box-shadow:
      inset 1px 0 0 var(--border),
      inset -1.5px 0 0 var(--muted);
  }
  .tab__cell--bar.tab__cell--end {
    box-shadow:
      inset 1.5px 0 0 var(--muted),
      inset -1.5px 0 0 var(--muted);
  }
  .tab__cell--now {
    background-color: var(--hint-bg);
  }
  /* Chiffrage de la mesure, en grand sur les quatre cordes, comme sur une tablature imprimée. */
  .tab__meter {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font: 800 22px/1 var(--font-sans);
    color: var(--ink);
  }
  .tab__fret--held {
    color: var(--muted);
    font-size: 11px;
  }
  /* Notation rythmique sous la tablature : hampes, ligatures, points, silences. */
  .rhythm {
    position: relative;
    height: 30px;
    color: var(--ink-2);
    transition: background-color var(--dur-fast) var(--ease-out);
  }
  .rhythm__stem {
    position: absolute;
    left: calc(50% - 0.75px);
    top: 4px;
    width: 1.5px;
    height: 20px;
    background: currentColor;
  }
  .rhythm__stem--half {
    top: 4px;
    height: 10px;
  }
  .rhythm__beam {
    position: absolute;
    height: 3px;
    background: currentColor;
  }
  .rhythm__flags {
    position: absolute;
    left: calc(50% - 0.5px);
    top: 4px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
  }
  .rhythm__dot {
    position: absolute;
    left: calc(50% + 4px);
    top: 10px;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: currentColor;
  }
  .rhythm__rest {
    position: absolute;
    left: calc(50% - 6px);
    top: 5px;
    fill: currentColor;
    stroke: currentColor;
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
    color: var(--muted);
  }
  .rhythm__rest path {
    fill: none;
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
  .tab__grace {
    font-size: 0.72em;
    color: var(--muted);
    letter-spacing: -0.02em;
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
  .tab__spacer {
    flex: 1;
  }
  /* Tempo : pastille compacte « − 96 BPM + », appui long pour défiler. */
  .tempo {
    display: inline-flex;
    align-items: center;
    height: 40px;
    padding: 0 4px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    color: var(--ink);
  }
  .tempo--locked {
    gap: 6px;
    padding: 0 14px;
    background: transparent;
    color: var(--muted);
  }
  .tempo__value {
    min-width: 62px;
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
    gap: 3px;
    font: 600 15px/1 var(--font-mono);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }
  .tempo--locked .tempo__value {
    min-width: 0;
    color: var(--ink-2);
  }
  .tempo__value small {
    font: 600 10px/1 var(--font-sans);
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .tempo__step {
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    transition:
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .tempo__step:hover,
  .tempo__step:active {
    background: var(--hint-bg);
    color: var(--accent);
  }
  .tempo__step:disabled {
    opacity: 0.35;
    cursor: default;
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
