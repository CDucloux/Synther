<script lang="ts">
  // Labo « Compression » : courbe statique (entrée → sortie, en dB) et réduction de gain en direct.
  // Threshold, ratio, attack, release en potards ; compresseur en marche ou contourné ; source au choix.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { compressedDb, makeupDb, startCompressor, type CompressorPlayer, type CompressorSettings } from '../lib/compressor';
  import { PEDAL_SOURCES, type PedalSource } from '../lib/pedal';
  import { formatDb, linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  const SIZE = 150;
  const LOW = -60;
  const at = (db: number): number => ((db - LOW) / -LOW) * SIZE;

  let source = $state<PedalSource>('bass');
  let on = $state(true);
  let thresholdPosition = $state(50);
  let ratioPosition = $state(40);
  let attackPosition = $state(30);
  let releasePosition = $state(35);
  let playing = $state(false);
  let reduction = $state(0);
  let voice: CompressorPlayer | null = null;
  let frame = 0;

  const threshold = $derived(Math.round(-48 * (thresholdPosition / 100)));
  const ratio = $derived(Math.round(10 * Math.pow(20, ratioPosition / 100)) / 10);
  const attack = $derived(Math.round(100 * 0.1 * Math.pow(1000, attackPosition / 100)) / 100);
  const release = $derived(Math.round(20 * Math.pow(50, releasePosition / 100)));
  const settings = $derived<CompressorSettings>({ source, on, threshold, ratio, attack, release });
  const curve = $derived(linePath(Array.from({ length: 61 }, (_, index): [number, number] => [at(LOW + index), SIZE - at(compressedDb(settings, LOW + index))])));
  const decimal = (value: number): string => (lang === 'fr' ? String(value).replace('.', ',') : String(value));

  const ui = {
    on: { fr: 'Compresseur', en: 'Compressor' },
    threshold: { fr: 'Threshold', en: 'Threshold' },
    ratio: { fr: 'Ratio', en: 'Ratio' },
    attack: { fr: 'Attack', en: 'Attack' },
    release: { fr: 'Release', en: 'Release' },
    reduction: { fr: 'Réduction', en: 'Reduction' },
    makeup: { fr: 'Makeup', en: 'Makeup' },
  };
  const sourceNames: Record<PedalSource, { fr: string; en: string }> = {
    bass: { fr: 'Basse', en: 'Bass' },
    synth: { fr: 'Synthé', en: 'Synth' },
    chord: { fr: 'Accord', en: 'Chord' },
  };

  function meter(): void {
    reduction = voice ? voice.reduction() : 0;
    frame = requestAnimationFrame(meter);
  }

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
    reduction = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = startCompressor(settings);
    if (voice) {
      playing = true;
      frame = requestAnimationFrame(meter);
    }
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
    <span class="chip-icon"><Icon name="stairs" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="comp">
    <svg class="plot comp__curve" viewBox="-4 -4 {SIZE + 8} {SIZE + 8}" aria-hidden="true">
      <rect x="0" y="0" width={SIZE} height={SIZE} fill="none" stroke="var(--border)" />
      <line x1="0" y1={SIZE} x2={SIZE} y2="0" stroke="var(--muted)" stroke-dasharray="3 3" />
      {#if on}<line x1={at(threshold)} x2={at(threshold)} y1="0" y2={SIZE} stroke="var(--border)" />{/if}
      <path d={curve} fill="none" stroke="var(--signal)" stroke-width="2" />
    </svg>
    <div class="comp__meter" aria-live="off">
      <span class="plot__label">{ui.reduction[lang]}</span>
      <div class="comp__track"><div class="comp__fill" style="height: {Math.min(100, (-reduction / 24) * 100)}%"></div></div>
      <span class="control__value">{formatDb(reduction, lang)} dB</span>
      <span class="plot__label">{ui.makeup[lang]} +{formatDb(makeupDb(settings), lang)} dB</span>
    </div>
  </div>
  <div class="seg" role="group" aria-label="Source" style="--seg-count: {PEDAL_SOURCES.length}; --seg-index: {PEDAL_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PEDAL_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{sourceNames[option][lang]}</button>
    {/each}
  </div>
  <div class="row-controls">
    <button class="seg__item toggle-pill" aria-pressed={on} onclick={() => (on = !on)}>{ui.on[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{uid}-threshold" label={ui.threshold[lang]} text="{formatDb(threshold, lang)} dB" step={2} bind:value={thresholdPosition} />
    <Knob id="{uid}-ratio" label={ui.ratio[lang]} text="{decimal(ratio)}:1" step={2} bind:value={ratioPosition} />
    <Knob id="{uid}-attack" label={ui.attack[lang]} text="{decimal(attack)} ms" step={2} bind:value={attackPosition} />
    <Knob id="{uid}-release" label={ui.release[lang]} text="{release} ms" step={2} bind:value={releasePosition} />
  </div>
</section>

<style>
  .comp {
    display: flex;
    gap: var(--space-3);
    align-items: stretch;
  }
  .comp__curve {
    flex: 1;
    max-width: 220px;
  }
  .comp__meter {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    flex: 1;
  }
  .comp__track {
    flex: 1;
    width: 14px;
    min-height: 80px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    overflow: hidden;
  }
  .comp__fill {
    width: 100%;
    background: var(--signal);
    transition: height var(--dur-fast) linear;
  }
</style>
