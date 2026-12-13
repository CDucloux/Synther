<script lang="ts">
  // Deux voix superposées (ou une ligne seule) : chaque accord de deux notes est nommé (intervalle,
  // consonance) et chaque passage de l'un au suivant aussi (mouvement). Lecture au piano, accord par
  // accord ; toucher une colonne joue cet accord et le montre sur le clavier et le manche de basse.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { PIANO, audioNow, playNote, playSequence, warmPiano, exclusive, type Playing } from '../lib/audio';
  import {
    CONSONANCE_NAMES,
    MOTION_NAMES,
    VOICE_EXAMPLES,
    bassSpot,
    consonance,
    intervalName,
    intervalOf,
    motion,
    parsePitch,
    type Pitch,
  } from '../lib/counterpoint';
  import { t, type Lang } from '../lib/i18n';
  import { fullName, isBlack, midiToFreq, pitchName } from '../lib/music';
  import Fretboard from './Fretboard.svelte';
  import Keyboard from './Keyboard.svelte';

  interface Props {
    lang: Lang;
    title: string;
    /** Exemples proposés (identifiants de `VOICE_EXAMPLES`), le premier choisi au départ. */
    examples: string[];
  }
  let { lang, title, examples }: Props = $props();

  /** Durée d'un accord à la lecture (s). */
  const STEP = 0.8;
  const shown = $derived(VOICE_EXAMPLES.filter((item) => examples.includes(item.id)));
  let chosen = $state('');
  let current = $state(-1);
  let selected = $state(0);
  let stopLine: (() => void) | null = null;
  let voices: Playing[] = [];

  const example = $derived(shown.find((item) => item.id === chosen) ?? shown[0]);
  const upper = $derived(example.upper.map(parsePitch));
  const lower = $derived(example.lower?.map(parsePitch) ?? null);
  const playing = $derived(current >= 0);
  /** Clavier commun à tous les exemples de la carte (il ne saute pas d'un exemple à l'autre). */
  const range = $derived.by(() => {
    const all = shown.flatMap((item) => [...item.upper, ...(item.lower ?? [])]).map((name) => parsePitch(name).midi);
    const low = Math.min(...all);
    const high = Math.max(...all);
    const from = low - (low % 12);
    const end = isBlack(high + 1) ? high + 2 : high + 1;
    return { from, span: end - from };
  });
  /** Manche coupé juste après la case la plus haute des exemples de la carte. */
  const frets = $derived(
    Math.max(5, ...shown.flatMap((item) => [...item.upper, ...(item.lower ?? [])]).map((name) => bassSpot(parsePitch(name).midi).fret + 1)),
  );
  const focus = $derived(Math.min(selected, upper.length - 1));
  const focusNotes = $derived(lower ? [lower[focus], upper[focus]] : [upper[focus]]);

  const ui = {
    motion: { fr: 'mouvement', en: 'motion' },
    onBass: { fr: 'Sur la basse, deux octaves plus bas', en: 'On the bass, two octaves lower' },
  };

  function dyad(index: number): [Pitch, Pitch] | null {
    return lower ? [lower[index], upper[index]] : null;
  }

  /** Sous chaque colonne : mouvement depuis l'accord précédent, ou intervalle mélodique pour une ligne seule. */
  function between(index: number): string {
    if (index === 0) return '';
    const from = dyad(index - 1);
    const to = dyad(index);
    if (from && to) return MOTION_NAMES[motion(from, to)][lang];
    const { number } = intervalOf(upper[index - 1], upper[index]);
    const arrow = upper[index].midi > upper[index - 1].midi ? '↑' : upper[index].midi < upper[index - 1].midi ? '↓' : '=';
    return `${arrow}${number}`;
  }

  const info = $derived.by(() => {
    const pair = dyad(focus);
    if (!pair) {
      const note = fullName(upper[focus].midi, lang);
      return focus === 0 ? note : `${fullName(upper[focus - 1].midi, lang)} → ${note} : ${intervalName(upper[focus - 1], upper[focus], lang)}`;
    }
    const names = `${fullName(pair[0].midi, lang)} - ${fullName(pair[1].midi, lang)}`;
    const kind = `${intervalName(pair[0], pair[1], lang)}, ${CONSONANCE_NAMES[consonance(pair[0], pair[1])][lang]}`;
    const move = focus > 0 ? ` · ${ui.motion[lang]} ${between(focus)}` : '';
    return `${names} : ${kind}${move}`;
  });

  function silence(): void {
    stopLine?.();
    stopLine = null;
    for (const voice of voices) voice.stop();
    voices = [];
    current = -1;
  }

  function play(): void {
    solo.claim();
    silence();
    const now = audioNow();
    if (now === null) return;
    const at = now + 0.06;
    const top = playSequence(
      upper.map((pitch) => ({ freq: midiToFreq(pitch.midi) })),
      STEP,
      PIANO,
      (index) => {
        current = index;
        selected = index;
      },
      () => (current = -1),
      { at },
    );
    const bottom = lower ? playSequence(lower.map((pitch) => ({ freq: midiToFreq(pitch.midi) })), STEP, PIANO, undefined, undefined, { at }) : null;
    stopLine = () => {
      top?.();
      bottom?.();
    };
  }

  function sound(index: number): void {
    solo.claim();
    silence();
    selected = index;
    const notes = lower ? [lower[index], upper[index]] : [upper[index]];
    voices = notes.map((pitch) => playNote({ ...PIANO, freq: midiToFreq(pitch.midi) }, 1.6)).filter((voice): voice is Playing => voice !== null);
  }

  function choose(id: string): void {
    const wasPlaying = playing;
    chosen = id;
    selected = 0;
    if (wasPlaying) play();
  }

  onMount(() => warmPiano());
  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(silence);
  onDestroy(silence);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="stack" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={() => (playing ? silence() : play())}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  {#if shown.length > 1}
    <div class="presets" role="group" aria-label={title}>
      {#each shown as item (item.id)}
        <button class="preset-chip" aria-pressed={item.id === example.id} onclick={() => choose(item.id)}>{item.label[lang]}</button>
      {/each}
    </div>
  {/if}
  <div class="voices" style="--steps: {upper.length}">
    {#each upper as pitch, index (index)}
      {@const pair = dyad(index)}
      <button
        class="voices__step"
        class:voices__step--now={index === current}
        class:voices__step--focus={index === focus}
        data-ripple
        aria-label={pair ? `${fullName(pair[0].midi, lang)}, ${fullName(pitch.midi, lang)}` : fullName(pitch.midi, lang)}
        onclick={() => sound(index)}
      >
        <span class="voices__note">{pitchName(pitch.midi, lang)}</span>
        {#if pair}
          <span class="voices__interval voices__interval--{consonance(pair[0], pair[1])}">{intervalOf(pair[0], pair[1]).number}</span>
          <span class="voices__note">{pitchName(pair[0].midi, lang)}</span>
        {/if}
      </button>
    {/each}
    {#each upper as _, index (index)}
      <span class="voices__move">{between(index)}</span>
    {/each}
  </div>
  <p class="voices__info mono" aria-live="polite">{info}</p>
  <p class="data-card__note">{example.note[lang]}</p>
  <Keyboard {lang} title="" bare from={range.from} span={range.span} marks={focusNotes.map((pitch) => pitch.midi)} labels="marks" />
  <p class="data-card__note">{ui.onBass[lang]}</p>
  <Fretboard {lang} title="" bare {frets} marks={focusNotes.map((pitch) => ({ ...bassSpot(pitch.midi), label: pitchName(pitch.midi, lang) }))} />
</section>

<style>
  .voices {
    display: grid;
    grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
    gap: 3px 4px;
  }
  .voices__step {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 0;
    min-height: var(--tap-min);
    padding: 6px 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: 500 12px/1 var(--font-mono);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) var(--ease-out),
      border-color var(--dur-fast) var(--ease-out);
  }
  .voices__step--focus {
    border-color: var(--accent);
  }
  .voices__step--now {
    background: var(--accent-deep);
  }
  .voices__note {
    white-space: nowrap;
  }
  .voices__interval {
    min-width: 22px;
    padding: 3px 0;
    border-radius: var(--radius-sm);
    text-align: center;
    color: var(--muted);
    box-shadow: inset 0 0 0 1px var(--border);
  }
  .voices__interval--perfect {
    color: var(--ink);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .voices__interval--imperfect {
    color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--accent-line);
  }
  .voices__move {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: center;
    font: 500 10px/1.2 var(--font-mono);
    color: var(--muted);
    white-space: nowrap;
  }
  .voices__info {
    margin: 0;
    color: var(--ink-2);
    font-size: 13px;
  }
</style>
