<script lang="ts">
  // Labo « Saturation, distorsion, fuzz » : trois montages (d'après Yeh, Abel et Smith, DAFx 2007), gain et
  // tonalité en potards, source au choix. Deux périodes de sinus avant (pointillé) et après l'écrêtage.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { DISTORTION_KINDS, distortionTransfer, startDistortion, type DistortionKind, type DistortionSettings } from '../lib/distortion';
  import { PEDAL_SOURCES, type PedalSource } from '../lib/pedal';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    kind?: DistortionKind;
    /** Montre le potard Blend (son propre remêlé), pour la basse. */
    blend?: boolean;
  }
  let { lang, title, kind: initial = 'overdrive', blend: withBlend = false }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 110;
  const MID = HEIGHT / 2;
  const AMP = 44;

  let kind = $state<DistortionKind>(initial);
  let source = $state<PedalSource>('bass');
  let gain = $state(50);
  let tone = $state(50);
  let blend = $state(0);
  let playing = $state(false);
  let voice: ReturnType<typeof startDistortion> = null;

  const settings = $derived<DistortionSettings>({ source, kind, gain: gain / 100, tone: tone / 100, blend: blend / 100 });
  const traces = $derived.by(() => {
    const input: [number, number][] = [];
    const output: [number, number][] = [];
    for (let index = 0; index <= 200; index++) {
      const px = (index / 200) * WIDTH;
      const value = 0.5 * Math.sin((index / 200) * 4 * Math.PI);
      input.push([px, MID - value * AMP]);
      const part = blend / 100;
      output.push([px, MID - (distortionTransfer(settings, value) * (1 - part) + value * part) * AMP]);
    }
    return { input: linePath(input), output: linePath(output) };
  });

  const kindNames: Record<DistortionKind, { fr: string; en: string }> = {
    overdrive: { fr: 'Overdrive', en: 'Overdrive' },
    distortion: { fr: 'Distortion', en: 'Distortion' },
    fuzz: { fr: 'Fuzz', en: 'Fuzz' },
  };
  const sourceNames: Record<PedalSource, { fr: string; en: string }> = {
    bass: { fr: 'Basse', en: 'Bass' },
    synth: { fr: 'Synthé', en: 'Synth' },
    chord: { fr: 'Accord', en: 'Chord' },
  };
  const notes: Record<DistortionKind, { fr: string; en: string }> = {
    overdrive: { fr: 'Seuls les médiums et les aigus sont écrêtés, en douceur, puis remêlés au son propre : le grave reste net.', en: 'Only the mids and highs are clipped, softly, then mixed back with the clean sound: the lows stay tight.' },
    distortion: { fr: 'Tout le signal est écrêté net. La tonalité passe d’un passe-bas à 320 Hz à un passe-haut à 1,16 kHz : creux au milieu.', en: 'The whole signal is clipped flat. Tone moves from a 320 Hz low-pass to a 1.16 kHz high-pass: a dip in the middle.' },
    fuzz: { fr: 'Gain énorme, écrêtage asymétrique : presque un créneau, des harmoniques paires, un son qui bave.', en: 'Huge gain, asymmetric clipping: almost a square wave, even harmonics, a fuzzy, spitting sound.' },
  };
  const ui = { gain: { fr: 'Gain', en: 'Gain' }, tone: { fr: 'Tone', en: 'Tone' }, blend: { fr: 'Blend', en: 'Blend' } };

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
    voice = startDistortion(settings);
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
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={MID} y2={MID} stroke="var(--border)" />
    <path d={traces.input} fill="none" stroke="var(--muted)" stroke-dasharray="3 3" />
    <path d={traces.output} fill="none" stroke="var(--signal)" stroke-width="2" />
  </svg>
  <div class="seg" role="group" aria-label="Type" style="--seg-count: {DISTORTION_KINDS.length}; --seg-index: {DISTORTION_KINDS.indexOf(kind)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each DISTORTION_KINDS as option (option)}
      <button class="seg__item" aria-pressed={kind === option} onclick={() => (kind = option)}>{kindNames[option][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label="Source" style="--seg-count: {PEDAL_SOURCES.length}; --seg-index: {PEDAL_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PEDAL_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{sourceNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-gain" label={ui.gain[lang]} text="{gain} %" step={2} bind:value={gain} />
    <Knob id="{uid}-tone" label={ui.tone[lang]} text="{tone} %" step={2} bind:value={tone} />
    {#if withBlend}
      <Knob id="{uid}-blend" label={ui.blend[lang]} text="{blend} %" step={2} bind:value={blend} />
    {/if}
  </div>
  <p class="data-card__note" aria-live="polite">{notes[kind][lang]}</p>
</section>
