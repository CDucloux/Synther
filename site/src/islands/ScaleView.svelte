<script lang="ts">
  // Explorateur de gammes ou d'arpèges : choix de l'ensemble, écoute montante avec les degrés qui
  // s'allument, écarts entre notes voisines, double vue clavier et manche de basse (depuis Do).
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { BASS_PLUCK, PIANO, playSequence, warmPiano, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { MODES, SCALES, TRIADS, degreeLabel, handPosition, midiToFreq, pitchName, stepLabel } from '../lib/music';
  import Fretboard from './Fretboard.svelte';
  import Keyboard from './Keyboard.svelte';

  interface Props {
    lang: Lang;
    title: string;
    /** Gammes, modes depuis Do ou arpèges de triades. */
    kind?: 'scales' | 'modes' | 'triads';
    /** Identifiant de l'ensemble choisi au départ. */
    start?: string;
    /** Son de basse pincée plutôt que triangle. */
    bass?: boolean;
  }
  let { lang, title, kind = 'scales', start = 'major', bass = false }: Props = $props();

  const ROOT = 48;
  const BASS_ROOT = { string: 'A' as const, fret: 3 };
  const sets = $derived(kind === 'scales' ? SCALES : kind === 'modes' ? MODES : TRIADS);
  const stepwise = $derived(kind !== 'triads');
  /** Degré d'une note : rang dans le mode (♯4 du lydien) ou écart au majeur. */
  const label = (semitones: number, index: number): string => (kind === 'modes' ? degreeLabel(semitones, index) : degreeLabel(semitones));
  let chosen = $state(start);
  let current = $state(-1);
  let stop: (() => void) | null = null;

  const set = $derived(sets.find((item) => item.id === chosen) ?? sets[0]);
  const notes = $derived(set.semitones.map((semitones) => ROOT + semitones));
  const steps = $derived(set.semitones.slice(1).map((semitones, index) => semitones - set.semitones[index]));
  const marks = $derived(set.semitones.map((semitones, index) => ({ ...handPosition(BASS_ROOT.string, BASS_ROOT.fret, semitones), label: label(semitones, index) })));
  const playing = $derived(current >= 0);
  const ui = {
    onBass: { fr: 'Sur la basse, depuis le Do de la corde de La', en: 'On the bass, from C on the A string' },
    steps: { fr: 'Écarts', en: 'Steps' },
  };

  function halt(): void {
    stop?.();
    stop = null;
    current = -1;
  }

  function play(): void {
    solo.claim();
    halt();
    const sound = bass ? BASS_PLUCK : PIANO;
    const octave = bass ? -12 : 0;
    stop = playSequence(
      notes.map((midi) => ({ freq: midiToFreq(midi + octave) })),
      kind === 'scales' ? 0.42 : 0.5,
      sound,
      (index) => (current = index),
      () => {
        stop = null;
        current = -1;
      },
    );
  }

  function choose(id: string): void {
    chosen = id;
    play();
  }

  onMount(() => {
    if (!bass) warmPiano();
  });
  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    halt();
  });
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name={kind === 'triads' ? 'stack' : 'stairs'} size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={() => (playing ? halt() : play())}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  {#if kind === 'modes'}
    <div class="presets" role="group" aria-label={title}>
      {#each sets as item (item.id)}
        <button class="preset-chip" aria-pressed={item.id === chosen} onclick={() => choose(item.id)}>{item.name[lang]}</button>
      {/each}
    </div>
  {:else}
    <div class="seg" role="group" aria-label={title} style="--seg-count: {sets.length}; --seg-index: {sets.indexOf(set)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each sets as item (item.id)}
        <button class="seg__item" aria-pressed={item.id === chosen} onclick={() => choose(item.id)}>{item.name[lang]}</button>
      {/each}
    </div>
  {/if}
  <ol class="degrees" style="--count: {notes.length}" aria-live="polite">
    {#each notes as midi, index (index)}
      <li class="degree" class:degree--now={index === current} class:degree--color={set.color === set.semitones[index]}>
        <span class="degree__number mono">{label(set.semitones[index], index)}</span>
        <span class="degree__name">{pitchName(midi, lang, true)}</span>
      </li>
    {/each}
  </ol>
  {#if stepwise}
    <div class="steps" style="--count: {notes.length}" aria-label={ui.steps[lang]}>
      {#each steps as semitones, index (index)}
        <span class="step mono" class:step--half={semitones === 1}>{stepLabel(semitones, lang)}</span>
      {/each}
    </div>
  {/if}
  <Keyboard {lang} title="" bare from={ROOT} span={12} marks={notes} labels="marks" flats />
  <p class="data-card__note">{ui.onBass[lang]}</p>
  <Fretboard {lang} title="" bare frets={6} {marks} />
</section>

<style>
  .degrees {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: 4px;
  }
  .degree {
    min-height: var(--tap-min);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    transition:
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .degree__number {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
  }
  .degree__name {
    font-size: 11px;
    color: var(--muted);
  }
  .degree--now {
    background: var(--accent);
  }
  /* Note caractéristique du mode : cerclée. */
  .degree--color {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .degree--now .degree__number,
  .degree--now .degree__name {
    color: var(--accent-ink);
  }
  /* Les écarts se placent entre deux degrés : décalés d'une demi-case. */
  .steps {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: 4px;
    padding-left: calc((100% - (var(--count) - 1) * 4px) / var(--count) / 2);
    margin-top: calc(-1 * var(--space-2));
  }
  .step {
    text-align: center;
    font-size: 12px;
    color: var(--muted);
  }
  .step--half {
    color: var(--ink);
    font-weight: 600;
  }
</style>
