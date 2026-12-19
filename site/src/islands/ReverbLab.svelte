<script lang="ts">
  // Labo réverbération (module Effets) : réseau de huit lignes réinjectées (FDN) avec pre-delay, early
  // reflections, damping et gate. Le tracé montre la décroissance de la réponse à un clic, en dB, calculée sur
  // le même réseau : on y lit le pre-delay, les premières réflexions, puis la droite de la tail jusqu'à −60 dB.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { decayCurve, GATE_TIME, lineLengths, startReverb, type ReverbSettings, type ReverbSource } from '../lib/reverb';
  import { dbAxis, formatDb, linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'room' | 'hall' | 'cathedral' | 'plate' | 'dark' | 'gated';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'hall' }: Props = $props();

  const PRESETS: Record<Preset, Omit<ReverbSettings, 'source'> & { source?: ReverbSource }> = {
    room: { size: 0.15, rt60: 0.5, damping: 0.5, predelay: 0.004, early: 0.9, gate: false, mix: 0.45 },
    hall: { size: 0.75, rt60: 2, damping: 0.45, predelay: 0.025, early: 0.5, gate: false, mix: 0.4 },
    cathedral: { size: 1, rt60: 6, damping: 0.35, predelay: 0.05, early: 0.3, gate: false, mix: 0.45 },
    plate: { size: 0.45, rt60: 2.2, damping: 0.1, predelay: 0.01, early: 0, gate: false, mix: 0.4 },
    dark: { size: 0.75, rt60: 2.5, damping: 0.95, predelay: 0.025, early: 0.4, gate: false, mix: 0.45 },
    gated: { source: 'snare', size: 0.5, rt60: 1.8, damping: 0.4, predelay: 0.004, early: 0.8, gate: true, mix: 0.7 },
  };
  const SOURCES: ReverbSource[] = ['snare', 'chord'];
  /** Positions 0 à 100 → RT60 de 0,2 à 8 s, pre-delay de 0 à 150 ms. */
  const toRt = (position: number): number => 0.2 * Math.pow(40, position / 100);
  const toRtPosition = (rt: number): number => (Math.log(rt / 0.2) / Math.log(40)) * 100;
  const MAX_PRE = 0.15;
  const WIDTH = 320;
  const HEIGHT = 120;
  const y = dbAxis(0, -70, HEIGHT);
  const uid = $props.id();
  const id = `reverb-${uid}`;

  const first = PRESETS[startPreset];
  let preset = $state<Preset | null>(startPreset);
  let source = $state<ReverbSource>(first.source ?? 'snare');
  let sizePosition = $state(first.size * 100);
  let rtPosition = $state(toRtPosition(first.rt60));
  let dampingPosition = $state(first.damping * 100);
  let prePosition = $state((first.predelay / MAX_PRE) * 100);
  let earlyPosition = $state(first.early * 100);
  let mixPosition = $state(first.mix * 100);
  let gate = $state(first.gate);
  let playing = $state(false);
  let running: { set(settings: ReverbSettings): void; stop(): void } | null = null;

  const settings = $derived<ReverbSettings>({
    source,
    size: sizePosition / 100,
    rt60: toRt(rtPosition),
    damping: dampingPosition / 100,
    predelay: (prePosition / 100) * MAX_PRE,
    early: earlyPosition / 100,
    gate,
    mix: mixPosition / 100,
  });
  const span = $derived(Math.min(8, Math.max(1, settings.predelay + settings.rt60 * 1.25)));
  const BIN = 0.01;
  const curve = $derived(decayCurve(settings, span, BIN));
  const x = (time: number): number => (time / span) * WIDTH;
  const path = $derived(linePath(curve.map((db, index) => [x(index * BIN), y(db)])));
  const rtX = $derived(x(Math.min(span, settings.predelay + settings.rt60)));
  const mean = $derived(lineLengths(settings).reduce((sum, length) => sum + length, 0) / 8);

  const ui = {
    presets: {
      room: { fr: 'Petite pièce', en: 'Small room' },
      hall: { fr: 'Salle', en: 'Hall' },
      cathedral: { fr: 'Cathédrale', en: 'Cathedral' },
      plate: { fr: 'Plate', en: 'Plate' },
      dark: { fr: 'Sombre', en: 'Dark' },
      gated: { fr: 'Gated', en: 'Gated' },
    },
    sources: { snare: { fr: 'Caisse claire', en: 'Snare' }, chord: { fr: 'Accord bref', en: 'Short chord' } },
    size: { fr: 'Size', en: 'Size' },
    decay: { fr: 'Decay', en: 'Decay' },
    damping: { fr: 'Damping', en: 'Damping' },
    pre: { fr: 'Pre-delay', en: 'Pre-delay' },
    early: { fr: 'Early', en: 'Early' },
    mix: { fr: 'Mix', en: 'Mix' },
    gate: { fr: 'Gate', en: 'Gate' },
    rt: { fr: 'RT60 (tail des graves)', en: 'RT60 (low-end tail)' },
    predelay: { fr: 'pre-delay', en: 'pre-delay' },
    lines: { fr: 'ligne moyenne (8 lignes)', en: 'mean line (8 lines)' },
    gated: { fr: 'coupée', en: 'cut' },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const seconds = (time: number): string => (time < 1 ? `${Math.round(time * 1000)} ms` : `${decimal(time, time < 10 ? 1 : 0)} s`);
  const percent = (value: number): string => `${Math.round(value * 100)} %`;
  const rtText = $derived(gate ? `${ui.gated[lang]} · ${seconds(GATE_TIME)}` : seconds(settings.rt60));

  function choose(name: Preset): void {
    const chosen = PRESETS[name];
    preset = name;
    const restart = playing && chosen.source !== undefined && chosen.source !== source;
    if (chosen.source) source = chosen.source;
    sizePosition = chosen.size * 100;
    rtPosition = toRtPosition(chosen.rt60);
    dampingPosition = chosen.damping * 100;
    prePosition = (chosen.predelay / MAX_PRE) * 100;
    earlyPosition = chosen.early * 100;
    mixPosition = chosen.mix * 100;
    gate = chosen.gate;
    if (restart) start();
  }

  function pickSource(value: ReverbSource): void {
    source = value;
    if (playing) start();
  }

  function halt(): void {
    running?.stop();
    running = null;
    playing = false;
  }

  function start(): void {
    running?.stop();
    solo.claim();
    const ctx = audioContext();
    if (!ctx) return;
    running = startReverb(ctx, settings);
    playing = true;
  }

  function toggle(): void {
    if (playing) halt();
    else start();
  }

  // Tous les réglages agissent en direct. Lire les réglages d'abord, sinon l'effet ne s'abonne à rien.
  $effect(() => {
    const next = settings;
    running?.set(next);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="globe" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    {#each [0, -20, -40, -60] as db (db)}
      <line x1="0" x2={WIDTH} y1={y(db)} y2={y(db)} stroke="var(--border)" stroke-dasharray={db === -60 ? '4 3' : undefined} />
      <text x={WIDTH - 2} y={y(db) - 2} text-anchor="end" class="plot__label">{formatDb(db, lang)} dB</text>
    {/each}
    {#if !gate}
      <line x1={rtX} x2={rtX} y1={y(0)} y2={y(-60)} stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="3 3" />
      <text x={Math.max(14, rtX - 3)} y={y(-66)} text-anchor="end" class="plot__label">RT60</text>
    {/if}
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="1.8" />
    {#each [0, 0.25, 0.5, 0.75, 1] as fraction (fraction)}
      <text x={Math.min(WIDTH - 12, Math.max(10, fraction * WIDTH))} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{seconds(fraction * span)}</text>
    {/each}
  </svg>
  <div class="stats stats--inset" style="--stats-count: 3">
    <div class="stats__item"><span class="stats__value">{rtText}</span><span class="stats__label">{ui.rt[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{seconds(settings.predelay)}</span><span class="stats__label">{ui.predelay[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{seconds(mean)}</span><span class="stats__label">{ui.lines[lang]}</span></div>
  </div>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="row-controls">
    <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {SOURCES.indexOf(source)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each SOURCES as value (value)}
        <button class="seg__item" aria-pressed={source === value} onclick={() => pickSource(value)}>{ui.sources[value][lang]}</button>
      {/each}
    </div>
    <button class="seg__item toggle-pill" aria-pressed={gate} onclick={() => ((gate = !gate), (preset = null))}>{ui.gate[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-size" label={ui.size[lang]} text={percent(settings.size)} bind:value={sizePosition} oninput={() => (preset = null)} />
    <Knob id="{id}-decay" label={ui.decay[lang]} text={seconds(settings.rt60)} bind:value={rtPosition} oninput={() => (preset = null)} />
    <Knob id="{id}-damping" label={ui.damping[lang]} text={percent(settings.damping)} bind:value={dampingPosition} oninput={() => (preset = null)} />
  </div>
  <div class="knobs">
    <Knob id="{id}-pre" label={ui.pre[lang]} text={seconds(settings.predelay)} bind:value={prePosition} oninput={() => (preset = null)} />
    <Knob id="{id}-early" label={ui.early[lang]} text={percent(settings.early)} bind:value={earlyPosition} oninput={() => (preset = null)} />
    <Knob id="{id}-mix" label={ui.mix[lang]} text={percent(settings.mix)} bind:value={mixPosition} oninput={() => (preset = null)} />
  </div>
</section>
