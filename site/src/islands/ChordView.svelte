<script lang="ts">
  // Les accords d'une tonalité majeure (Do par défaut) : un bouton par degré en chiffres romains,
  // l'accord sonne plaqué puis arpégé, ses notes sur le clavier et sa forme sur le manche de basse.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { playNote, playSequence, type Voice } from '../lib/audio';
  import type { Lang } from '../lib/i18n';
  import { DIATONIC, QUALITY_STEPS, bassRoot, chordName, degreeLabel, handPosition, midiToFreq, pitchName } from '../lib/music';
  import Fretboard from './Fretboard.svelte';
  import Keyboard from './Keyboard.svelte';

  interface Props {
    lang: Lang;
    title: string;
    /** Ajoute ♭VII, l'accord emprunté si courant dans le rock. */
    rock?: boolean;
  }
  let { lang, title, rock = false }: Props = $props();

  const TONIC = 48;
  const chords = $derived(DIATONIC.filter((chord) => rock || chord.roman !== '♭VII'));
  let chosen = $state(0);
  let voices: Voice[] = [];
  let stopArpeggio: (() => void) | null = null;

  const chord = $derived(chords[chosen] ?? chords[0]);
  const steps = $derived(QUALITY_STEPS[chord.quality]);
  const notes = $derived(steps.map((semitones) => TONIC + chord.degree + semitones));
  const root = $derived(bassRoot(chord.degree % 12));
  const marks = $derived(
    [...steps, 12].map((semitones) => ({ ...handPosition(root.string, root.fret, semitones), label: degreeLabel(semitones) })),
  );

  const qualities = {
    major: { fr: 'majeur', en: 'major' },
    minor: { fr: 'mineur', en: 'minor' },
    dim: { fr: 'diminué', en: 'diminished' },
  };
  const ui = {
    onBass: { fr: 'Sur la basse : fondamentale, tierce, quinte, octave', en: 'On the bass: root, third, fifth, octave' },
    borrowed: {
      fr: '♭VII n’est pas dans la gamme majeure : il vient de la mineure (Si♭ au lieu de Si).',
      en: '♭VII is not in the major scale: it comes from minor (B♭ instead of B).',
    },
  };

  function silence(): void {
    for (const voice of voices) voice.stop();
    voices = [];
    stopArpeggio?.();
    stopArpeggio = null;
  }

  function play(): void {
    silence();
    voices = notes
      .map((midi) => playNote({ wave: 'triangle', freq: midiToFreq(midi), decay: 1.4, level: 0.08 }, 1.2))
      .filter((voice): voice is Voice => voice !== null);
    window.setTimeout(() => {
      stopArpeggio = playSequence(
        notes.map((midi) => ({ freq: midiToFreq(midi) })),
        0.3,
        { wave: 'triangle', decay: 0.8, level: 0.12 },
      );
    }, 1200);
  }

  function choose(index: number): void {
    chosen = index;
    play();
  }

  onDestroy(silence);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="stack" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
  </header>
  <div class="chips" style="--count: {chords.length}" role="group" aria-label={title}>
    {#each chords as item, index (item.roman)}
      <button class="chip" data-ripple aria-pressed={index === chosen} onclick={() => choose(index)}>
        <span class="chip__roman">{item.roman}</span>
        <span class="chip__name">{chordName(item.degree % 12, item.quality, lang)}</span>
      </button>
    {/each}
  </div>
  <div class="chord__info" aria-live="polite">
    <span class="chord__name">{chordName(chord.degree % 12, chord.quality, lang)} · {qualities[chord.quality][lang]}</span>
    <span class="mono">{notes.map((midi) => pitchName(midi, lang, true)).join(' · ')}</span>
  </div>
  {#if chord.roman === '♭VII'}
    <p class="data-card__note">{ui.borrowed[lang]}</p>
  {/if}
  <Keyboard {lang} title="" bare from={TONIC} span={24} marks={notes} labels="marks" flats />
  <p class="data-card__note">{ui.onBass[lang]}</p>
  <Fretboard {lang} title="" bare frets={9} {marks} />
</section>

<style>
  .chips {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .chip {
    min-height: 52px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    cursor: pointer;
    transition:
      border-color var(--dur-fast) var(--ease-out),
      background-color var(--dur-fast) var(--ease-out);
  }
  .chip[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--hint-bg);
    color: var(--ink);
  }
  .chip__roman {
    font: 600 15px/1 var(--font-mono);
  }
  .chip__name {
    font-size: 12px;
    color: var(--muted);
  }
  .chord__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--muted);
  }
  .chord__name {
    font-size: 18px;
    line-height: 24px;
    font-weight: 700;
    color: var(--ink);
  }
</style>
