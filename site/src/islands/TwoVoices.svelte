<script lang="ts">
  // Deux voix superposées (ou une ligne seule), mesure par mesure (une ronde du cantus) : chaque
  // tranche où rien ne change est nommée (intervalle, consonance, nature d'une dissonance) et le
  // passage d'une tranche à la suivante aussi (mouvement). Lecture au piano ; toucher une tranche
  // joue ses deux notes et les montre sur le clavier et le manche de basse.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { PIANO, audioNow, playNote, playSequence, warmPiano, exclusive, type Playing } from '../lib/audio';
  import {
    CONSONANCE_NAMES,
    DISSONANCE_NAMES,
    MOTION_NAMES,
    bassSpot,
    consonance,
    dissonanceKind,
    intervalName,
    intervalOf,
    motion,
    slicesOf,
    voiceEvents,
    type Pitch,
    type Slice,
    type VoiceEvent,
  } from '../lib/counterpoint';
  import { VOICE_EXAMPLES } from '../lib/counterpoint-examples';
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

  const shown = $derived(VOICE_EXAMPLES.filter((item) => examples.includes(item.id)));
  let chosen = $state('');
  let current = $state(-1);
  let selected = $state(0);
  let stopLine: (() => void) | null = null;
  let voices: Playing[] = [];

  const example = $derived(shown.find((item) => item.id === chosen) ?? shown[0]);
  const upper = $derived(voiceEvents(example.upper));
  const lower = $derived(example.lower ? voiceEvents(example.lower) : null);
  const slices = $derived(slicesOf(upper, lower));
  const bars = $derived(
    Array.from({ length: Math.max(...slices.map((slice) => slice.bar)) + 1 }, (_, bar) =>
      slices.map((slice, index) => ({ slice, index })).filter((item) => item.slice.bar === bar),
    ),
  );
  /** Une seule tranche par mesure (note contre note) : le mouvement s'écrit sous chaque mesure. */
  const noteAgainstNote = $derived(bars.every((bar) => bar.length === 1));
  /** Durée d'une ronde (s) : plus lente quand des notes plus courtes la découpent. */
  const whole = $derived(noteAgainstNote ? 0.9 : 1.8);
  const playing = $derived(current >= 0);
  const pitchesOf = (tokens: string[]): number[] => voiceEvents(tokens).flatMap((event) => (event.pitch ? [event.pitch.midi] : []));
  /** Clavier commun à tous les exemples de la carte (il ne saute pas d'un exemple à l'autre). */
  const allPitches = $derived(shown.flatMap((item) => [...pitchesOf(item.upper), ...(item.lower ? pitchesOf(item.lower) : [])]));
  const range = $derived.by(() => {
    const low = Math.min(...allPitches);
    const high = Math.max(...allPitches);
    const from = low - (low % 12);
    const end = isBlack(high + 1) ? high + 2 : high + 1;
    return { from, span: end - from };
  });
  /** Manche coupé juste après la case la plus haute des exemples de la carte. */
  const frets = $derived(Math.max(5, ...allPitches.map((midi) => bassSpot(midi).fret + 1)));
  const focus = $derived(Math.min(selected, slices.length - 1));
  const focusNotes = $derived(sounding(slices[focus]));

  const ui = {
    motion: { fr: 'mouvement', en: 'motion' },
    held: { fr: 'tenue', en: 'held' },
    rest: { fr: 'silence', en: 'rest' },
    onBass: { fr: 'Sur la basse, deux octaves plus bas', en: 'On the bass, two octaves lower' },
  };

  function sounding(slice: Slice): Pitch[] {
    return [slice.lower, slice.upper].filter((pitch): pitch is Pitch => pitch !== null);
  }

  function pair(slice: Slice): [Pitch, Pitch] | null {
    return slice.lower && slice.upper ? [slice.lower, slice.upper] : null;
  }

  /** Mouvement depuis la tranche précédente, ou intervalle mélodique pour une ligne seule. */
  function between(index: number): string {
    if (index === 0) return '';
    const from = pair(slices[index - 1]);
    const to = pair(slices[index]);
    if (from && to) return MOTION_NAMES[motion(from, to)][lang];
    const before = slices[index - 1].upper;
    const now = slices[index].upper;
    if (lower || !before || !now) return '';
    const { number } = intervalOf(before, now);
    return `${now.midi > before.midi ? '↑' : now.midi < before.midi ? '↓' : '='}${number}`;
  }

  const info = $derived.by(() => {
    const slice = slices[focus];
    const dyad = pair(slice);
    if (!dyad) {
      if (!slice.upper) return ui.rest[lang];
      const before = focus > 0 ? slices[focus - 1].upper : null;
      const note = fullName(slice.upper.midi, lang);
      return before ? `${fullName(before.midi, lang)} → ${note} : ${intervalName(before, slice.upper, lang)}` : note;
    }
    const kind = consonance(...dyad);
    const what = kind === 'dissonant' ? DISSONANCE_NAMES[dissonanceKind(upper, slice)][lang] : CONSONANCE_NAMES[kind][lang];
    const held = slice.upperAttack ? '' : ` (${ui.held[lang]})`;
    const move = between(focus);
    return `${fullName(dyad[0].midi, lang)} - ${fullName(dyad[1].midi, lang)}${held} : ${intervalName(...dyad, lang)}, ${what}${move ? ` · ${ui.motion[lang]} ${move}` : ''}`;
  });

  function silence(): void {
    stopLine?.();
    stopLine = null;
    for (const voice of voices) voice.stop();
    voices = [];
    current = -1;
  }

  /** Une voix sur une grille de noires : chaque note à son attaque, tenue sur toute sa durée. */
  function grid(events: VoiceEvent[], length: number): ({ freq: number; gate: number } | null)[] {
    const cells: ({ freq: number; gate: number } | null)[] = Array.from({ length }, () => null);
    for (const event of events) if (event.pitch) cells[event.start] = { freq: midiToFreq(event.pitch.midi), gate: event.length * 0.96 };
    return cells;
  }

  function play(): void {
    solo.claim();
    silence();
    const now = audioNow();
    if (now === null) return;
    const at = now + 0.06;
    const length = slices[slices.length - 1].start + slices[slices.length - 1].length;
    const step = whole / 4;
    const top = playSequence(
      grid(upper, length),
      step,
      PIANO,
      (time) => {
        const index = slices.findIndex((slice) => time >= slice.start && time < slice.start + slice.length);
        if (index < 0) return;
        current = index;
        selected = index;
      },
      () => (current = -1),
      { at },
    );
    const bottom = lower ? playSequence(grid(lower, length), step, PIANO, undefined, undefined, { at }) : null;
    stopLine = () => {
      top?.();
      bottom?.();
    };
  }

  function sound(index: number): void {
    solo.claim();
    silence();
    selected = index;
    voices = sounding(slices[index])
      .map((pitch) => playNote({ ...PIANO, freq: midiToFreq(pitch.midi) }, 1.6))
      .filter((voice): voice is Playing => voice !== null);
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
  <div class="voices">
    {#each bars as bar, barIndex (barIndex)}
      {@const bass = bar[0].slice.lower}
      <div class="voices__bar" style="--cells: {bar.length}; --columns: {bar.map((item) => `${item.slice.length}fr`).join(' ')}">
        <div class="voices__cells">
          {#each bar as { slice, index } (index)}
            {@const dyad = pair(slice)}
            <button
              class="voices__step"
              class:voices__step--now={index === current}
              class:voices__step--focus={index === focus}
              data-ripple
              aria-label={sounding(slice).map((pitch) => fullName(pitch.midi, lang)).join(', ') || ui.rest[lang]}
              onclick={() => sound(index)}
            >
              <span class="voices__note" class:voices__note--held={!slice.upperAttack}>
                {slice.upper ? (slice.upperAttack ? pitchName(slice.upper.midi, lang) : '~') : '·'}
              </span>
              {#if dyad}
                <span class="voices__interval voices__interval--{consonance(...dyad)}">{intervalOf(...dyad).number}</span>
              {/if}
            </button>
          {/each}
        </div>
        {#if bass}
          <span class="voices__bass">{pitchName(bass.midi, lang)}</span>
        {/if}
        {#if noteAgainstNote}
          <span class="voices__move">{between(bar[0].index)}</span>
        {/if}
      </div>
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
    display: flex;
    flex-wrap: wrap;
    gap: 6px 4px;
  }
  .voices__bar {
    flex: 1 0 calc(var(--cells) * 30px);
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .voices__cells {
    display: grid;
    grid-template-columns: var(--columns);
    gap: 2px;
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
  .voices__note--held {
    color: var(--muted);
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
  .voices__interval--dissonant {
    outline: 1px dashed var(--muted);
    outline-offset: -1px;
    box-shadow: none;
  }
  .voices__bass {
    padding: 5px 0;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    text-align: center;
    font: 500 12px/1 var(--font-mono);
    color: var(--ink);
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
