<script lang="ts">
  // Labo cuivres de synthé : deux mesures d'accords (do, si bémol) jouées en stab, en swell ou en cor. Le
  // tracé montre le cutoff d'une mesure (ouverture à chaque accord, retombée), avec le point qui avance.
  // Cutoff, enveloppe, désaccord, octave et vélocité se règlent ; désaccord et octave s'entendent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { BAR, BRASS_STYLES, brassAmount, brassCutoff, brassCutoffAt, brassDetune, brassHits, playSynthBrass, type BrassStyle, type SynthBrass, type SynthBrassSettings } from '../lib/synth-brass';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    style?: BrassStyle;
  }
  let { lang, title, style: initial = 'stab' }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 110;
  const LOW = Math.log2(150);
  const HIGH = Math.log2(12000);
  const uid = $props.id();
  const id = `synth-brass-${uid}`;

  let style = $state<BrassStyle>(initial);
  let cutoff = $state(35);
  let amount = $state(55);
  let detune = $state(45);
  let octave = $state(false);
  let velocity = $state(false);
  let playing = $state(false);
  let moment = $state(-1);
  let voice: SynthBrass | null = null;
  let frame = 0;

  const settings = $derived<SynthBrassSettings>({ style, cutoff: cutoff / 100, amount: amount / 100, detune: detune / 100, octave, velocity });
  const plotY = (hz: number): number => HEIGHT - 6 - ((Math.min(HIGH, Math.max(LOW, Math.log2(hz))) - LOW) / (HIGH - LOW)) * (HEIGHT - 16);
  const path = $derived(linePath(Array.from({ length: 401 }, (_, step) => [(step / 400) * WIDTH, plotY(brassCutoffAt(settings, (step / 400) * BAR))] as [number, number])));
  const baseY = $derived(plotY(brassCutoff(settings.cutoff)));
  const dot = $derived.by(() => {
    if (moment < 0) return null;
    const time = moment % BAR;
    return { x: (time / BAR) * WIDTH, y: plotY(brassCutoffAt(settings, time)) };
  });
  const hits = $derived(brassHits(style).map((hit) => (hit.beat / 4) * WIDTH));

  const hzText = (hz: number): string => (hz >= 1000 ? `${(hz / 1000).toFixed(1).replace('.', lang === 'fr' ? ',' : '.')} kHz` : `${Math.round(hz)} Hz`);
  const ui = {
    stab: { fr: 'Stab', en: 'Stab' },
    swell: { fr: 'Swell', en: 'Swell' },
    horn: { fr: 'Cor', en: 'Horn' },
    cutoff: { fr: 'Cutoff', en: 'Cutoff' },
    amount: { fr: 'Enveloppe', en: 'Envelope' },
    detune: { fr: 'Désaccord', en: 'Detune' },
    octave: { fr: 'Octave en plus', en: 'Octave up' },
    velocity: { fr: 'Vélocité', en: 'Velocity' },
    base: { fr: 'cutoff de base', en: 'base cutoff' },
    bar: { fr: 'une mesure', en: 'one bar' },
  };
  const note = $derived(
    style === 'stab'
      ? { fr: 'Accords brefs et rythmés : le filtre s’ouvre d’un coup à chaque accord et retombe aussitôt. Le cuivre des années 80, joué comme une guitare rythmique.', en: 'Short, rhythmic chords: the filter snaps open on each chord and falls right back. 80s synth brass, played like a rhythm guitar.' }
      : style === 'swell'
        ? { fr: 'Filtre et volume montent lentement, ensemble : l’accord gonfle au lieu de frapper.', en: 'Filter and volume rise slowly, together: the chord swells instead of hitting.' }
        : { fr: 'Attaque et decay bien plus lents, moins d’enveloppe, sustain du filtre plus haut : un cor, plus rond, d’après Magnus.', en: 'Much slower attack and decay, less envelope, higher filter sustain: a horn, rounder, after Magnus.' },
  );
  const extra = $derived(
    octave
      ? { fr: ' Le second oscillateur une octave au-dessus : une section plutôt qu’un seul pupitre.', en: ' Second oscillator an octave up: a section rather than a single player.' }
      : velocity
        ? { fr: ' Vélocité vers l’enveloppe : les accords appuyés s’ouvrent plus que les autres.', en: ' Velocity to envelope: accented chords open more than the others.' }
        : { fr: '', en: '' },
  );

  function animate(): void {
    moment = voice ? voice.elapsed : -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    voice?.stop();
    voice = null;
    playing = false;
    moment = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playSynthBrass(settings);
    if (!voice) return;
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  // Les réglages valent dès l'accord suivant ; désaccord et octave, tout de suite.
  // Lire les réglages d'abord : sinon, tant que rien ne joue, l'effet ne s'abonne à rien et ne repart jamais.
  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="stack" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each hits as x (x)}
      <line x1={x} x2={x} y1="14" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="3 3" />
    {/each}
    <line x1="0" x2={WIDTH} y1={baseY} y2={baseY} stroke="var(--border)" />
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    {#if dot}
      <circle cx={dot.x} cy={dot.y} r="4" fill="var(--signal)" />
    {/if}
    <text x="4" y="10" class="plot__label">cutoff</text>
    <text x={WIDTH - 4} y="10" text-anchor="end" class="plot__label">{ui.bar[lang]}</text>
    <text x={WIDTH - 4} y={Math.min(HEIGHT - 4, baseY + 12)} text-anchor="end" class="plot__label">{ui.base[lang]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {BRASS_STYLES.indexOf(style)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each BRASS_STYLES as option (option)}
      <button class="seg__item" aria-pressed={style === option} onclick={() => (style = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-cutoff" label={ui.cutoff[lang]} text={hzText(brassCutoff(settings.cutoff))} bind:value={cutoff} />
    <Knob id="{id}-amount" label={ui.amount[lang]} text="{brassAmount(settings).toFixed(1).replace('.', lang === 'fr' ? ',' : '.')} oct" bind:value={amount} />
    <Knob id="{id}-detune" label={ui.detune[lang]} text="{Math.round(brassDetune(settings.detune))} cents" bind:value={detune} />
  </div>
  <div class="row-controls">
    <button class="toggle-pill" aria-pressed={octave} onclick={() => (octave = !octave)}>{ui.octave[lang]}</button>
    <button class="toggle-pill" aria-pressed={velocity} onclick={() => (velocity = !velocity)}>{ui.velocity[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}{extra[lang]}</p>
</section>
