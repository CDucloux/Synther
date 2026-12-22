<script lang="ts">
  // Labo « Effets de hauteur » : diviseur analogique (une note à la fois), octave au-dessus par redressement,
  // pitch shift par lignes à retard (marche sur un accord). Niveaux direct et effet, deuxième octave, intervalle.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { OCTAVE_MODES, startOctaver, type OctaveMode, type OctaveSettings } from '../lib/octaver';
  import { PEDAL_SOURCES, type PedalSource } from '../lib/pedal';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  let mode = $state<OctaveMode>('analog');
  let source = $state<PedalSource>('synth');
  let dry = $state(70);
  let wet = $state(80);
  let down2 = $state(0);
  let intervalPosition = $state(79);
  let playing = $state(false);
  let voice: ReturnType<typeof startOctaver> = null;

  /** Potard de 0 à 100 → -12 à +12 demi-tons, par pas d'un demi-ton. */
  const interval = $derived(Math.round((intervalPosition / 100) * 24 - 12));
  const settings = $derived<OctaveSettings>({ source, mode, dry: dry / 100, wet: wet / 100, down2: down2 / 100, interval });

  const modeNames: Record<OctaveMode, { fr: string; en: string }> = {
    analog: { fr: 'Octave −1', en: 'Octave −1' },
    up: { fr: 'Octave +1', en: 'Octave +1' },
    shift: { fr: 'Pitch shift', en: 'Pitch shift' },
  };
  const sourceNames: Record<PedalSource, { fr: string; en: string }> = {
    bass: { fr: 'Basse', en: 'Bass' },
    synth: { fr: 'Synthé', en: 'Synth' },
    chord: { fr: 'Accord', en: 'Chord' },
  };
  const notes: Record<OctaveMode, { fr: string; en: string }> = {
    analog: { fr: 'Une bascule change d’état un front montant sur deux : un créneau à la moitié de la fréquence. Sur un accord, il ne sait plus quelle note suivre.', en: 'A flip-flop changes state on every other rising edge: a square at half the frequency. On a chord, it no longer knows which note to follow.' },
    up: { fr: 'La valeur absolue replie l’alternance négative vers le haut : la période est divisée par deux, une octave plus haut, avec un grain de fuzz.', en: 'Taking the absolute value folds the negative half upwards: the period halves, one octave higher, with a fuzzy edge.' },
    shift: { fr: 'Le retard glisse en continu : l’onde est relue plus vite ou plus lentement. Deux lignes en fondu cachent les sauts ; l’accord passe.', en: 'The delay glides continuously: the wave is read back faster or slower. Two crossfaded lines hide the jumps; the chord survives.' },
  };
  const ui = {
    dry: { fr: 'Direct', en: 'Dry' },
    wet: { fr: 'Effet', en: 'Effect' },
    down2: { fr: 'Octave −2', en: 'Octave −2' },
    interval: { fr: 'Intervalle', en: 'Interval' },
  };

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = startOctaver(settings);
    if (voice) playing = true;
  }

  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="octave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label="Mode" style="--seg-count: {OCTAVE_MODES.length}; --seg-index: {OCTAVE_MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each OCTAVE_MODES as option (option)}
      <button class="seg__item" aria-pressed={mode === option} onclick={() => (mode = option)}>{modeNames[option][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label="Source" style="--seg-count: {PEDAL_SOURCES.length}; --seg-index: {PEDAL_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PEDAL_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{sourceNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-dry" label={ui.dry[lang]} text="{dry} %" step={2} bind:value={dry} />
    <Knob id="{uid}-wet" label={ui.wet[lang]} text="{wet} %" step={2} bind:value={wet} />
    {#if mode === 'analog'}
      <Knob id="{uid}-down2" label={ui.down2[lang]} text="{down2} %" step={2} bind:value={down2} />
    {:else if mode === 'shift'}
      <Knob id="{uid}-interval" label={ui.interval[lang]} text="{interval > 0 ? '+' : interval < 0 ? '−' : ''}{Math.abs(interval)} {lang === 'fr' ? 'dt' : 'st'}" step={2} bind:value={intervalPosition} />
    {/if}
  </div>
  <p class="data-card__note" aria-live="polite">{notes[mode][lang]}</p>
</section>
