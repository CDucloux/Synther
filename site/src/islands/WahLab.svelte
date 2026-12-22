<script lang="ts">
  // Labo « Filtres d'effet » : wah (pédale au pied, ou balancée toute seule) et filtre d'enveloppe
  // (le volume de la note ouvre ou ferme le filtre). Courbe du filtre à la position de la pédale ou au repos.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { ENVELOPE_BASE, FILTER_FX_MODES, envelopeQ, startWah, wahFrequency, wahQ, type FilterFxMode, type WahSettings } from '../lib/wah';
  import { PEDAL_SOURCES, type PedalSource } from '../lib/pedal';
  import { dbAxis, linePath, logAxis } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    mode?: FilterFxMode;
  }
  let { lang, title, mode: initial = 'wah' }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 110;
  const x = logAxis(100, 10000, WIDTH);
  const y = dbAxis(24, -24, HEIGHT);

  let mode = $state<FilterFxMode>(initial);
  let source = $state<PedalSource>('bass');
  let pedal = $state(50);
  let rock = $state(false);
  let sensitivity = $state(60);
  let peak = $state(50);
  let up = $state(true);
  let playing = $state(false);
  let voice: ReturnType<typeof startWah> = null;

  const settings = $derived<WahSettings>({ source, mode, pedal: pedal / 100, rock, sensitivity: sensitivity / 100, peak: peak / 100, up });
  const center = $derived(mode === 'wah' ? wahFrequency(pedal / 100) : up ? ENVELOPE_BASE.up : ENVELOPE_BASE.down);
  const quality = $derived(mode === 'wah' ? wahQ(pedal / 100) : envelopeQ(peak / 100));
  const curve = $derived.by(() => {
    const points: [number, number][] = [];
    for (let index = 0; index <= 120; index++) {
      const freq = 100 * Math.pow(100, index / 120);
      const ratio = freq / center;
      const denominator = Math.sqrt((1 - ratio * ratio) ** 2 + (ratio / quality) ** 2);
      const magnitude = mode === 'wah' ? ratio / quality / denominator : 1 / denominator;
      points.push([x(freq), y(20 * Math.log10(magnitude) + (mode === 'wah' ? 6 : 0))]);
    }
    return linePath(points);
  });
  const hzText = (freq: number): string => (freq >= 1000 ? `${(freq / 1000).toFixed(1)} kHz` : `${Math.round(freq)} Hz`).replace('.', lang === 'fr' ? ',' : '.');

  const modeNames: Record<FilterFxMode, { fr: string; en: string }> = {
    wah: { fr: 'Wah', en: 'Wah' },
    envelope: { fr: 'Filtre d’enveloppe', en: 'Envelope filter' },
  };
  const sourceNames: Record<PedalSource, { fr: string; en: string }> = {
    bass: { fr: 'Basse', en: 'Bass' },
    synth: { fr: 'Synthé', en: 'Synth' },
    chord: { fr: 'Accord', en: 'Chord' },
  };
  const ui = {
    pedal: { fr: 'Pédale', en: 'Pedal' },
    rock: { fr: 'Balancer', en: 'Rock it' },
    sensitivity: { fr: 'Gain', en: 'Gain' },
    peak: { fr: 'Peak', en: 'Peak' },
    up: { fr: 'Vers le haut', en: 'Up' },
  };
  const note = $derived(
    mode === 'wah'
      ? lang === 'fr'
        ? `Pic à ${hzText(center)}, Q ${quality.toFixed(1).replace('.', ',')} : talon = grave et pointu, pointe = aigu et plus large.`
        : `Peak at ${hzText(center)}, Q ${quality.toFixed(1)}: heel = low and sharp, toe = high and wider.`
      : lang === 'fr'
        ? `Au repos à ${hzText(center)} ; chaque attaque ${up ? 'ouvre' : 'ferme'} le filtre, d’autant plus que la note est forte.`
        : `Resting at ${hzText(center)}; each attack ${up ? 'opens' : 'closes'} the filter, more so when the note is loud.`,
  );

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
    voice = startWah(settings);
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
    <span class="chip-icon"><Icon name="filter" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 -4 {WIDTH} {HEIGHT + 20}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--border)" />
    {#each [200, 1000, 5000] as tick (tick)}
      <text x={x(tick)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{tick >= 1000 ? `${tick / 1000} k` : tick}</text>
    {/each}
    <path d={curve} fill="none" stroke="var(--signal)" stroke-width="2" />
  </svg>
  <div class="seg" role="group" aria-label="Mode" style="--seg-count: 2; --seg-index: {FILTER_FX_MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each FILTER_FX_MODES as option (option)}
      <button class="seg__item" aria-pressed={mode === option} onclick={() => (mode = option)}>{modeNames[option][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label="Source" style="--seg-count: {PEDAL_SOURCES.length}; --seg-index: {PEDAL_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PEDAL_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{sourceNames[option][lang]}</button>
    {/each}
  </div>
  {#if mode === 'wah'}
    <div class="row-controls">
      <button class="seg__item toggle-pill" aria-pressed={rock} onclick={() => (rock = !rock)}>{ui.rock[lang]}</button>
    </div>
    <div class="knobs">
      <Knob id="{uid}-pedal" label={ui.pedal[lang]} text={hzText(center)} step={2} disabled={rock} bind:value={pedal} />
    </div>
  {:else}
    <div class="row-controls">
      <button class="seg__item toggle-pill" aria-pressed={up} onclick={() => (up = !up)}>{ui.up[lang]}</button>
    </div>
    <div class="knobs">
      <Knob id="{uid}-sensitivity" label={ui.sensitivity[lang]} text="{sensitivity} %" step={2} bind:value={sensitivity} />
      <Knob id="{uid}-peak" label={ui.peak[lang]} text="Q {quality.toFixed(1).replace('.', lang === 'fr' ? ',' : '.')}" step={2} bind:value={peak} />
    </div>
  {/if}
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>
