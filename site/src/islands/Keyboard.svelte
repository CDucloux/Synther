<script lang="ts">
  // Clavier d'une octave (ou plus) : touches jouables, notes repérées en violet, nom de la note jouée.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { PIANO, playNote, warmPiano, type Playing } from '../lib/audio';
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
  let last = $state<number | null>(null);
  let voice: Playing | null = null;
  onMount(() => warmPiano(notes));

  function play(midi: number): void {
    voice?.stop();
    voice = playNote({ ...PIANO, freq: midiToFreq(midi) }, 1.4);
    last = midi;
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

  onDestroy(() => voice?.stop());
</script>

<section class:data-card={!bare} class:bare={bare}>
  {#if !bare}
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="keys" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <span class="data-card__badge mono" aria-live="polite">
      {last === null ? '' : `${fullName(last, lang, flats)} · ${Math.round(midiToFreq(last) * 10) / 10} Hz`}
    </span>
  </header>
  {/if}
  <div class="keys" style="--white-count: {whites.length}">
    {#each whites as midi (midi)}
      <button
        class="key key--white"
        class:key--mark={marks.includes(midi)}
        class:key--on={last === midi}
        data-ripple
        aria-label={fullName(midi, lang, flats)}
        onclick={() => play(midi)}
      >
        {#if showLabel(midi)}<span class="key__label">{pitchName(midi, lang, flats)}</span>{/if}
      </button>
    {/each}
    {#each notes.filter(isBlack) as midi (midi)}
      <button
        class="key key--black"
        class:key--mark={marks.includes(midi)}
        class:key--on={last === midi}
        data-ripple
        style="left: {blackLeft(midi)}%"
        aria-label={fullName(midi, lang, flats)}
        onclick={() => play(midi)}
      >
        {#if showLabel(midi)}<span class="key__label">{pitchName(midi, lang, flats)}</span>{/if}
      </button>
    {/each}
  </div>
</section>

<style>
  .keys {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--white-count), minmax(0, 1fr));
    gap: 3px;
    height: 150px;
  }
  .key {
    border: 0;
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
  }
  .key__label {
    pointer-events: none;
  }
</style>
