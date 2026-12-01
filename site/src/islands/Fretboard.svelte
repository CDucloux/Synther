<script lang="ts">
  // Manche de basse 4 cordes à la verticale (tête en haut, cordes Mi La Ré Sol de gauche à droite) :
  // il tient dans la largeur d'un téléphone. Hauteur des cases aux proportions réelles
  // (1 − 2^(−case/12)), notes repérées en violet, chaque case jouable.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { BASS_PLUCK, playNote, preloadBass, type Playing, exclusive } from '../lib/audio';
  import type { Lang } from '../lib/i18n';
  import {
    BASS_STRINGS,
    bassNote,
    fretPosition,
    fullName,
    midiToFreq,
    pitchClass,
    pitchName,
    stringName,
    type BassString,
  } from '../lib/music';

  interface Mark {
    string: BassString;
    fret: number;
    /** Texte dans le repère (par défaut le nom de la note). */
    label?: string;
  }
  interface Props {
    lang: Lang;
    title: string;
    frets?: number;
    /** Repères précis (corde, case). */
    marks?: Mark[];
    /** Repère toutes les cases de ces classes de hauteur (0 = Do … 11 = Si). */
    pitchClasses?: number[];
    /** Écrit le nom de la note sur chaque case. */
    names?: boolean;
    /** Sans carte ni titre, pour être inclus dans un autre îlot. */
    bare?: boolean;
  }
  let { lang, title, frets = 12, marks = [], pitchClasses = [], names = false, bare = false }: Props = $props();

  const strings = [...BASS_STRINGS];
  const fretList = $derived(Array.from({ length: frets + 1 }, (_, fret) => fret));
  // Hauteur de chaque case, proportionnelle à l'écart réel entre frettes (la plus courte : 34 px).
  const spans = $derived(fretList.slice(1).map((fret) => fretPosition(fret) - fretPosition(fret - 1)));
  const rows = $derived(`28px 40px ${spans.map((span) => `${Math.round((span / spans[spans.length - 1]) * 34)}px`).join(' ')}`);

  let last = $state<{ string: BassString; fret: number } | null>(null);
  let voice: Playing | null = null;

  function markAt(string: BassString, fret: number): string | null {
    const mark = marks.find((item) => item.string === string && item.fret === fret);
    if (mark) return mark.label ?? pitchName(bassNote(string, fret), lang);
    if (pitchClasses.includes(pitchClass(bassNote(string, fret)))) return pitchName(bassNote(string, fret), lang);
    return null;
  }

  // Tout le manche est préchargé (un enregistrement par note) avant de pouvoir jouer, avec une barre
  // d'attente (demande de l'utilisateur) : ensuite chaque case répond tout de suite.
  let loaded = $state(0);
  let total = $state(0);
  let ready = $state(false);
  onMount(() => {
    const giveUp = window.setTimeout(() => (ready = true), 20000);
    const notes = strings.flatMap((item) => fretList.map((fret) => ({ freq: midiToFreq(bassNote(item.id, fret)) })));
    void preloadBass(notes, (done, count) => {
      loaded = done;
      total = count;
    }).then(() => {
      window.clearTimeout(giveUp);
      ready = true;
    });
  });

  function play(string: BassString, fret: number): void {
    voice?.stop();
    solo.claim();
    voice = playNote({ ...BASS_PLUCK, freq: midiToFreq(bassNote(string, fret)), fret }, 1.4);
    last = { string, fret };
  }

  const ui = {
    loading: { fr: 'Préparation du son', en: 'Loading the sound' },
    open: { fr: 'à vide', en: 'open' },
    fret: { fr: 'case', en: 'fret' },
    string: { fr: 'corde', en: 'string' },
  };
  const readout = $derived(
    last
      ? `${fullName(bassNote(last.string, last.fret), lang)} · ${ui.string[lang]} ${stringName(last.string, lang)}, ${
          last.fret === 0 ? ui.open[lang] : `${ui.fret[lang]} ${last.fret}`
        }`
      : '',
  );

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null;
  });
  onDestroy(() => voice?.stop());
</script>

<section class:data-card={!bare} class:bare={bare}>
  {#if !bare}
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="bass" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
  </header>
  {/if}
  {#if ready}
    <p class="data-card__note mono neck__readout" aria-live="polite">{readout || ' '}</p>
  {:else}
    <div class="neck__loading" role="status">
      <span class="neck__bar"><span class="neck__fill" style="transform: scaleX({total ? loaded / total : 0})"></span></span>
      <span class="mono">{ui.loading[lang]} · {loaded} / {total || '…'}</span>
    </div>
  {/if}
  <div class="neck" class:neck--loading={!ready} aria-busy={!ready} style="grid-template-rows: {rows}">
    <span class="neck__corner"></span>
    {#each strings as item (item.id)}
      <span class="neck__string-name">{stringName(item.id, lang)}</span>
    {/each}
    {#each fretList as fret (fret)}
      <span class="neck__number mono" class:neck__number--dot={[3, 5, 7, 9, 12].includes(fret)}>{fret === 0 ? '' : fret}</span>
      {#each strings as item (item.id)}
        {@const label = markAt(item.id, fret)}
        {@const note = bassNote(item.id, fret)}
        <button
          class="neck__cell"
          class:neck__cell--open={fret === 0}
          class:neck__cell--on={last?.string === item.id && last?.fret === fret}
          data-ripple
          aria-label={`${fullName(note, lang)}, ${ui.string[lang]} ${stringName(item.id, lang)}, ${fret === 0 ? ui.open[lang] : `${ui.fret[lang]} ${fret}`}`}
          disabled={!ready}
          onclick={() => play(item.id, fret)}
        >
          {#if label}
            <span class="neck__mark">{label}</span>
          {:else if names && fret > 0}
            <span class="neck__name">{pitchName(note, lang)}</span>
          {/if}
        </button>
      {/each}
    {/each}
  </div>
</section>

<style>
  .neck__loading {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 24px;
    font-size: 12px;
    color: var(--muted);
  }
  .neck__bar {
    position: relative;
    flex: 1;
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    overflow: hidden;
  }
  .neck__fill {
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform-origin: left;
    transition: transform var(--dur-base) var(--ease-out);
  }
  /* Reflet qui glisse sur la barre : on voit que ça travaille même entre deux notes. */
  .neck__bar::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 40%;
    background: linear-gradient(90deg, transparent, var(--ripple-light), transparent);
    animation: neck-shimmer 1.1s var(--ease-out) infinite;
  }
  @keyframes neck-shimmer {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(250%);
    }
  }
  .neck {
    transition: opacity var(--dur-base) var(--ease-out);
  }
  .neck--loading {
    opacity: 0.45;
  }
  @media (prefers-reduced-motion: reduce) {
    .neck__bar::after {
      animation: none;
    }
  }

  .neck__readout {
    min-height: 19px;
    color: var(--ink-2);
  }
  .neck {
    display: grid;
    grid-template-columns: 30px repeat(4, minmax(0, 1fr));
  }
  .neck__string-name {
    display: flex;
    align-items: center;
    justify-content: center;
    font: 600 12px/1 var(--font-sans);
    color: var(--muted);
  }
  .neck__cell {
    position: relative;
    min-height: 0;
    padding: 0;
    border: 0;
    border-bottom: 2px solid var(--muted);
    background: transparent;
    background-image: linear-gradient(to right, transparent calc(50% - 1px), var(--ink-2) calc(50% - 1px), var(--ink-2) calc(50% + 1px), transparent calc(50% + 1px));
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .neck__cell--open {
    border-bottom: 5px solid var(--ink-2);
    background-image: none;
  }
  .neck__mark {
    position: relative;
    z-index: 1;
    min-width: 30px;
    height: 26px;
    padding: 0 5px;
    border-radius: var(--radius-pill);
    background: var(--accent);
    color: var(--accent-ink);
    font: 700 11px/26px var(--font-sans);
    text-align: center;
  }
  .neck__name {
    position: relative;
    z-index: 1;
    padding: 1px 4px;
    border-radius: 4px;
    background: var(--surface-1);
    font: 500 11px/14px var(--font-sans);
    color: var(--ink-2);
  }
  .neck__cell--on .neck__mark,
  .neck__cell--on .neck__name {
    box-shadow: 0 0 0 2px var(--signal);
  }
  .neck__number {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    color: var(--muted);
    font-size: 11px;
  }
  .neck__number--dot::after {
    content: '';
    width: 4px;
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--muted);
  }
</style>
