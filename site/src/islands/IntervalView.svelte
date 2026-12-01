<script lang="ts">
  // Explorateur d'intervalles : choix de l'intervalle, écoute mélodique (l'une après l'autre) ou
  // harmonique (ensemble), et double vue : clavier et forme sur le manche de basse.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { PIANO, playNote, playSequence, warmPiano, type Playing, exclusive } from '../lib/audio';
  import type { Lang } from '../lib/i18n';
  import { INTERVALS, fullName, intervalShape, midiToFreq, pitchName } from '../lib/music';
  import Fretboard from './Fretboard.svelte';
  import Keyboard from './Keyboard.svelte';

  interface Props {
    lang: Lang;
    title: string;
    /** Demi-tons proposés (par défaut 0 à 12). */
    choices?: number[];
    /** Intervalle choisi au départ. */
    start?: number;
  }
  let { lang, title, choices = INTERVALS.map((item) => item.semitones), start = 7 }: Props = $props();

  const ROOT = 60;
  const BASS_ROOT = { string: 'A' as const, fret: 3 };
  let semitones = $state(start);
  let voices: Playing[] = [];
  let stopMelody: (() => void) | null = null;

  const interval = $derived(INTERVALS[semitones]);
  const target = $derived(ROOT + semitones);
  const shape = $derived(intervalShape(BASS_ROOT.string, BASS_ROOT.fret, semitones));
  const marks = $derived([
    { ...BASS_ROOT, label: pitchName(ROOT, lang) },
    { ...shape, label: pitchName(target, lang) },
  ]);

  const ui = {
    melodic: { fr: 'L’une après l’autre', en: 'One after the other' },
    harmonic: { fr: 'Ensemble', en: 'Together' },
    halfSteps: { fr: 'demi-tons', en: 'half steps' },
    halfStep: { fr: 'demi-ton', en: 'half step' },
    onBass: { fr: 'Sur la basse : la même forme partout', en: 'On the bass: the same shape everywhere' },
  };

  function silence(): void {
    for (const voice of voices) voice.stop();
    voices = [];
    stopMelody?.();
    stopMelody = null;
  }

  function melodic(): void {
    solo.claim();
    silence();
    stopMelody = playSequence(
      [{ freq: midiToFreq(ROOT) }, { freq: midiToFreq(target) }],
      0.7,
      PIANO,
    );
  }

  function harmonic(): void {
    solo.claim();
    silence();
    voices = [ROOT, target]
      .map((midi) => playNote({ ...PIANO, freq: midiToFreq(midi) }, 1.8))
      .filter((voice): voice is Playing => voice !== null);
  }

  function choose(value: number): void {
    semitones = value;
    melodic();
  }

  onMount(() => warmPiano());
  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    silence();
  });
  onDestroy(silence);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="octave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
  </header>
  <div class="chips" role="group" aria-label={title}>
    {#each choices as value (value)}
      <button class="chip" data-ripple aria-pressed={value === semitones} onclick={() => choose(value)}>
        {INTERVALS[value].short[lang]}
      </button>
    {/each}
  </div>
  <div class="interval__info" aria-live="polite">
    <span class="interval__name">{interval.name[lang]}</span>
    <span class="mono">
      {semitones} {semitones > 1 ? ui.halfSteps[lang] : ui.halfStep[lang]} · {fullName(ROOT, lang)} → {fullName(target, lang)}
    </span>
  </div>
  <div class="interval__play">
    <button class="cta cta--quiet interval__btn" onclick={melodic}><Icon name="arrow" size={18} />{ui.melodic[lang]}</button>
    <button class="cta cta--quiet interval__btn" onclick={harmonic}><Icon name="harmonics" size={18} />{ui.harmonic[lang]}</button>
  </div>
  <Keyboard {lang} title="" bare from={ROOT} span={12} marks={[ROOT, target]} labels="marks" />
  <p class="data-card__note">{ui.onBass[lang]}</p>
  <Fretboard {lang} title="" bare frets={7} {marks} />
</section>

<style>
  .chips {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
  }
  .chip {
    min-height: var(--tap-min);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    font: 500 13px/1 var(--font-mono);
    cursor: pointer;
  }
  .chip[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--hint-bg);
    color: var(--ink);
  }
  .interval__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--muted);
  }
  .interval__name {
    font-size: 18px;
    line-height: 24px;
    font-weight: 700;
    color: var(--ink);
  }
  .interval__play {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .interval__btn {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    justify-content: center;
    gap: var(--space-2);
    background: var(--surface-2);
    font-size: 14px;
  }
</style>
