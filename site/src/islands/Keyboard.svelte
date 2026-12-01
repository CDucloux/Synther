<script lang="ts">
  // Clavier d'une octave (ou plus) : touches jouables, notes repérées en violet, nom des notes jouées.
  // Polyphonique : chaque doigt (ou pointeur) tient sa note, on peut plaquer un accord ; relâcher
  // la touche étouffe la note, comme sur un vrai piano.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import LoadingBar from '../components/LoadingBar.svelte';
  import { holdPiano, preloadPiano, type Playing, exclusive } from '../lib/audio';
  import type { Lang } from '../lib/i18n';
  import { fullName, isBlack, midiToFreq, pitchName } from '../lib/music';

  interface Props {
    lang: Lang;
    title: string;
    /** Première note (MIDI, un Do de préférence) ; 48 = Do2 / C3. */
    from?: number;
    /** Nombre de demi-tons affichés après `from` (12 = une octave, Do à Do). */
    span?: number;
    /** Notes repérées (MIDI). */
    marks?: number[];
    /** Noms sur les touches : blanches, repérées seulement, toutes, aucune. */
    labels?: 'white' | 'marks' | 'all' | 'none';
    flats?: boolean;
    /** Sans carte ni titre, pour être inclus dans un autre îlot. */
    bare?: boolean;
  }
  let { lang, title, from = 48, span = 12, marks = [], labels = 'white', flats = false, bare = false }: Props = $props();

  const notes = $derived(Array.from({ length: span + 1 }, (_, index) => from + index));
  const whites = $derived(notes.filter((midi) => !isBlack(midi)));
  /** Notes tenues en ce moment, et dernier groupe joué (affiché dans le bandeau). */
  let down = $state<number[]>([]);
  let shown = $state<number[]>([]);
  /** Une note par pointeur (doigt, souris) ou par touche du clavier d'ordinateur. */
  const held = new Map<string, { midi: number; note: Playing | null; since: number }>();
  /** Durée minimale d'une note, pour qu'un toucher bref s'entende quand même. */
  const MIN_HOLD = 280;
  // Tout le clavier est préchargé avant de pouvoir jouer, avec une barre d'attente (demande de
  // l'utilisateur) : ensuite chaque touche répond tout de suite.
  let loaded = $state(0);
  let total = $state(0);
  let ready = $state(false);
  onMount(() => {
    const giveUp = window.setTimeout(() => (ready = true), 20000);
    void preloadPiano(notes, (done, count) => {
      loaded = done;
      total = count;
    }).then(() => {
      window.clearTimeout(giveUp);
      ready = true;
    });
  });

  function press(id: string, midi: number): void {
    if (!ready) return;
    release(id);
    if (held.size === 0) solo.claim();
    held.set(id, { midi, note: holdPiano(midiToFreq(midi)), since: performance.now() });
    down = [...held.values()].map((entry) => entry.midi).sort((a, b) => a - b);
    shown = down;
  }

  function release(id: string): void {
    const entry = held.get(id);
    if (!entry) return;
    held.delete(id);
    const wait = MIN_HOLD - (performance.now() - entry.since);
    if (wait > 0) setTimeout(() => entry.note?.stop(), wait);
    else entry.note?.stop();
    down = [...held.values()].map((value) => value.midi).sort((a, b) => a - b);
  }

  function pointerDown(event: PointerEvent, midi: number): void {
    if (event.button > 0) return;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
    press(`p${event.pointerId}`, midi);
  }

  function pointerUp(event: PointerEvent): void {
    release(`p${event.pointerId}`);
  }

  function keyDown(event: KeyboardEvent, midi: number): void {
    if ((event.key !== 'Enter' && event.key !== ' ') || event.repeat) return;
    event.preventDefault();
    press(`k${midi}`, midi);
  }

  function keyUp(event: KeyboardEvent, midi: number): void {
    if (event.key === 'Enter' || event.key === ' ') release(`k${midi}`);
  }

  function stopAll(): void {
    for (const id of [...held.keys()]) release(id);
  }

  function showLabel(midi: number): boolean {
    if (labels === 'none') return false;
    if (labels === 'all') return true;
    if (labels === 'marks') return marks.includes(midi);
    return !isBlack(midi) || marks.includes(midi);
  }

  /** Position de la touche noire `midi` : entre la blanche précédente et la suivante. */
  function blackLeft(midi: number): number {
    const before = whites.filter((white) => white < midi).length;
    return (before / whites.length) * 100;
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    stopAll();
  });
  onDestroy(() => {
    for (const entry of held.values()) entry.note?.stop();
    held.clear();
  });
</script>

<svelte:window onblur={stopAll} />

<section class:data-card={!bare} class:bare={bare}>
  {#if !bare}
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="keys" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <span class="data-card__badge mono" aria-live="polite">
      {shown.length === 0
        ? ''
        : shown.length === 1
          ? `${fullName(shown[0], lang, flats)} · ${Math.round(midiToFreq(shown[0]) * 10) / 10} Hz`
          : shown.map((midi) => fullName(midi, lang, flats)).join(' · ')}
    </span>
  </header>
  {/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  {#if !ready}<LoadingBar {lang} {loaded} {total} />{/if}
  <div class="keys" class:keys--loading={!ready} aria-busy={!ready} style="--white-count: {whites.length}" onpointerup={pointerUp} onpointercancel={pointerUp} oncontextmenu={(event) => event.preventDefault()}>
    {#each whites as midi (midi)}
      <button
        class="key key--white"
        class:key--mark={marks.includes(midi)}
        class:key--on={down.includes(midi)}
        data-ripple
        aria-label={fullName(midi, lang, flats)}
        aria-pressed={down.includes(midi)}
        onpointerdown={(event) => pointerDown(event, midi)}
        onpointerleave={pointerUp}
        onkeydown={(event) => keyDown(event, midi)}
        onkeyup={(event) => keyUp(event, midi)}
      >
        {#if showLabel(midi)}<span class="key__label">{pitchName(midi, lang, flats)}</span>{/if}
      </button>
    {/each}
    {#each notes.filter(isBlack) as midi (midi)}
      <button
        class="key key--black"
        class:key--mark={marks.includes(midi)}
        class:key--on={down.includes(midi)}
        data-ripple
        style="left: {blackLeft(midi)}%"
        aria-label={fullName(midi, lang, flats)}
        aria-pressed={down.includes(midi)}
        onpointerdown={(event) => pointerDown(event, midi)}
        onpointerleave={pointerUp}
        onkeydown={(event) => keyDown(event, midi)}
        onkeyup={(event) => keyUp(event, midi)}
      >
        {#if showLabel(midi)}<span class="key__label">{pitchName(midi, lang, flats)}</span>{/if}
      </button>
    {/each}
  </div>
</section>

<style>
  .keys--loading {
    opacity: 0.45;
    pointer-events: none;
  }
  .keys {
    transition: opacity var(--dur-base) var(--ease-out);
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--white-count), minmax(0, 1fr));
    gap: 3px;
    height: 150px;
  }
  .key {
    border: 0;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    padding: 0 0 8px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    cursor: pointer;
    font: 600 11px/1 var(--font-sans);
  }
  .key--white {
    border-radius: 0 0 var(--radius-sm) var(--radius-sm);
    background: var(--ink-2);
    color: var(--ink-inverse);
  }
  .key--black {
    position: absolute;
    top: 0;
    z-index: 1;
    width: calc(100% / var(--white-count) * 0.62);
    height: 62%;
    transform: translateX(-50%);
    border-radius: 0 0 6px 6px;
    background: var(--bg-0);
    color: var(--ink-2);
    font-size: 9px;
    border: 1px solid var(--border);
  }
  .key--mark.key--white {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .key--mark.key--black {
    background: var(--accent-deep);
    color: var(--ink);
  }
  .key--on {
    box-shadow: inset 0 -4px 0 var(--signal);
    filter: brightness(0.86);
  }
  .key {
    transition:
      box-shadow var(--dur-fast) var(--ease-out),
      filter var(--dur-fast) var(--ease-out);
  }
  .key__label {
    pointer-events: none;
  }
</style>
