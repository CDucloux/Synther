<script lang="ts">
  // Labo effets de modulation (module Effets) : chorus, flanger, phaser, trémolo, vibrato et chorus stéréo à
  // la Juno. La courbe montre le gain du montage selon la fréquence (creux du comb filter ou du phaser), ou le
  // gain dans le temps pour le trémolo ; pendant la lecture, elle suit le LFO (même vitesse, phase approchée).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { delayCenter, delaySwing, isDelayMode, MOD_MODES, pitchCents, response, startModFx, tremoloGain, usesFeedback, type ModFxSettings, type ModMode } from '../lib/modfx';
  import type { EffectSource } from '../lib/effects';
  import { dbAxis, formatDb, linePath, logAxis } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  type Juno = 'I' | 'II' | 'I+II';
  interface Props {
    lang: Lang;
    title: string;
    mode?: ModMode;
  }
  let { lang, title, mode: startMode = 'chorus' }: Props = $props();

  const DEFAULTS: Record<ModMode, { rate: number; depth: number; feedback: number }> = {
    chorus: { rate: 0.8, depth: 0.6, feedback: 0 },
    flanger: { rate: 0.25, depth: 0.9, feedback: 0.5 },
    phaser: { rate: 0.4, depth: 0.8, feedback: 0 },
    tremolo: { rate: 5, depth: 0.7, feedback: 0 },
    vibrato: { rate: 5.5, depth: 0.5, feedback: 0 },
    juno: { rate: 0.5, depth: 0.6, feedback: 0 },
  };
  /** Les trois boutons du Juno : vitesses et profondeurs choisies à l'oreille (Roland n'en publie pas). */
  const JUNO: Record<Juno, { rate: number; depth: number }> = {
    I: { rate: 0.5, depth: 0.6 },
    II: { rate: 0.8, depth: 1 },
    'I+II': { rate: 8, depth: 0.22 },
  };
  const SOURCES: EffectSource[] = ['pad', 'pluck'];
  const toRate = (position: number): number => 0.05 * Math.pow(200, position / 100);
  const toRatePosition = (rate: number): number => (Math.log(rate / 0.05) / Math.log(200)) * 100;
  const MAX_FEEDBACK = 0.9;
  const WIDTH = 320;
  const HEIGHT = 120;
  const TOP_DB = 3;
  const BOTTOM_DB = -30;
  const x = logAxis(40, 16000, WIDTH);
  const y = dbAxis(TOP_DB, BOTTOM_DB, HEIGHT);
  const FREQS = Array.from({ length: 241 }, (_, index) => 40 * Math.pow(400, index / 240));
  const uid = $props.id();
  const id = `modfx-${uid}`;

  let mode = $state<ModMode>(startMode);
  let source = $state<EffectSource>('pad');
  let juno = $state<Juno>('I');
  let ratePosition = $state(toRatePosition(DEFAULTS[startMode].rate));
  let depthPosition = $state(DEFAULTS[startMode].depth * 100);
  let feedbackPosition = $state((DEFAULTS[startMode].feedback / MAX_FEEDBACK) * 100);
  let playing = $state(false);
  /** Phase du LFO affichée (radians), avancée pendant la lecture. */
  let phase = $state(0);
  let running: { set(settings: ModFxSettings): void; stop(): void } | null = null;
  let frame = 0;

  const settings = $derived<ModFxSettings>({
    mode,
    source,
    rate: toRate(ratePosition),
    depth: depthPosition / 100,
    feedback: (feedbackPosition / 100) * MAX_FEEDBACK,
  });
  /** Position du LFO entre -1 et 1. */
  const position = $derived(Math.sin(phase));
  const curve = (at: number): string => linePath(FREQS.map((freq) => [x(freq), y(response(settings, freq, at))]));
  const live = $derived(curve(position));
  const low = $derived(curve(-1));
  const high = $derived(curve(1));
  /** Trémolo : gain sur deux périodes du LFO. */
  const tremoloPath = $derived(
    linePath(
      Array.from({ length: 161 }, (_, index) => {
        const at = (index / 160) * 4 * Math.PI;
        return [(index / 160) * WIDTH, y(20 * Math.log10(Math.max(1e-3, tremoloGain(settings, at))))] as [number, number];
      }),
    ),
  );
  const cursor = $derived(((phase % (4 * Math.PI)) / (4 * Math.PI)) * WIDTH);

  const ui = {
    modes: {
      chorus: { fr: 'Chorus', en: 'Chorus' },
      flanger: { fr: 'Flanger', en: 'Flanger' },
      phaser: { fr: 'Phaser', en: 'Phaser' },
      tremolo: { fr: 'Trémolo', en: 'Tremolo' },
      vibrato: { fr: 'Vibrato', en: 'Vibrato' },
      juno: { fr: 'Juno', en: 'Juno' },
    },
    sources: { pad: { fr: 'Accord tenu', en: 'Held chord' }, pluck: { fr: 'Notes brèves', en: 'Short notes' } },
    rate: { fr: 'Rate', en: 'Rate' },
    depth: { fr: 'Depth', en: 'Depth' },
    feedback: { fr: 'Feedback', en: 'Feedback' },
    delay: { fr: 'retard moyen', en: 'mean delay' },
    pitch: { fr: 'écart de hauteur', en: 'pitch swing' },
    notches: { fr: 'entre deux creux', en: 'between notches' },
    count: { fr: 'creux, pas harmoniques', en: 'notches, not harmonic' },
    stages: { fr: 'passe-tout du premier ordre', en: 'first-order allpasses' },
    dip: { fr: 'creux de volume', en: 'volume dip' },
    pulses: { fr: 'pulsations par seconde', en: 'pulses per second' },
    flat: { fr: 'Pas de son direct : aucun creux, seule la hauteur bouge', en: 'No dry signal: no notches, only the pitch moves' },
    stereo: { fr: 'gauche et droite modulées en sens opposés', en: 'left and right modulated in opposite directions' },
    time: { fr: 'temps (deux cycles du LFO)', en: 'time (two LFO cycles)' },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const rateText = $derived(`${decimal(settings.rate, settings.rate < 1 ? 2 : 1)} Hz`);
  const depthText = $derived(`${Math.round(settings.depth * 100)} %`);
  const feedbackText = $derived(`${Math.round(settings.feedback * 100)} %`);
  const centerText = $derived(`${decimal(delayCenter(settings) * 1000, 1)} ms ± ${decimal(delaySwing(settings) * 1000, 1)}`);
  const pitchText = $derived(`± ${decimal(pitchCents(settings), 1)} cents`);
  const notchText = $derived(`${Math.round(1 / delayCenter(settings))} Hz`);
  const dipText = $derived(`${formatDb(20 * Math.log10(Math.max(1e-3, 1 - settings.depth)), lang)} dB`);

  function chooseMode(next: ModMode): void {
    mode = next;
    const preset = next === 'juno' ? { ...JUNO[juno], feedback: 0 } : DEFAULTS[next];
    ratePosition = toRatePosition(preset.rate);
    depthPosition = preset.depth * 100;
    feedbackPosition = (preset.feedback / MAX_FEEDBACK) * 100;
    if (playing) start();
  }

  function chooseJuno(next: Juno): void {
    juno = next;
    ratePosition = toRatePosition(JUNO[next].rate);
    depthPosition = JUNO[next].depth * 100;
  }

  function pickSource(value: EffectSource): void {
    source = value;
    if (playing) start();
  }

  function animate(): void {
    let last = performance.now();
    const step = (now: number): void => {
      phase += ((now - last) / 1000) * 2 * Math.PI * settings.rate;
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function halt(): void {
    running?.stop();
    running = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    playing = false;
  }

  function start(): void {
    running?.stop();
    if (frame) cancelAnimationFrame(frame);
    solo.claim();
    const ctx = audioContext();
    if (!ctx) return;
    running = startModFx(ctx, settings);
    phase = 0;
    playing = true;
    animate();
  }

  function toggle(): void {
    if (playing) halt();
    else start();
  }

  // Les potards changent l'effet en direct. Lire les réglages d'abord, sinon l'effet ne s'abonne à rien.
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
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    {#each [0, -10, -20, -30] as db (db)}
      <line x1="0" x2={WIDTH} y1={y(db)} y2={y(db)} stroke="var(--border)" />
      <text x="2" y={y(db) - 2} class="plot__label">{formatDb(db, lang)} dB</text>
    {/each}
    {#if mode === 'tremolo'}
      <path d={tremoloPath} fill="none" stroke="var(--signal)" stroke-width="2" />
      {#if playing}<line x1={cursor} x2={cursor} y1="0" y2={HEIGHT} stroke="var(--accent)" stroke-width="1.5" />{/if}
      <text x={WIDTH / 2} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{ui.time[lang]}</text>
    {:else}
      {#if mode !== 'vibrato'}
        <path d={low} fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" />
        <path d={high} fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" />
      {/if}
      <path d={live} fill="none" stroke="var(--signal)" stroke-width="2" />
      {#if mode === 'vibrato'}
        <text x={WIDTH / 2} y={y(-12)} text-anchor="middle" class="plot__label">{ui.flat[lang]}</text>
      {/if}
      {#each [100, 1000, 10000] as tick (tick)}
        <text x={x(tick)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{tick < 1000 ? `${tick} Hz` : `${tick / 1000} kHz`}</text>
      {/each}
    {/if}
  </svg>
  <div class="stats stats--inset" style="--stats-count: {usesFeedback(mode) ? 3 : 2}">
    {#if isDelayMode(mode)}
      <div class="stats__item"><span class="stats__value">{centerText}</span><span class="stats__label">{ui.delay[lang]}</span></div>
      <div class="stats__item"><span class="stats__value">{pitchText}</span><span class="stats__label">{mode === 'juno' ? ui.stereo[lang] : ui.pitch[lang]}</span></div>
      {#if usesFeedback(mode)}
        <div class="stats__item"><span class="stats__value">{notchText}</span><span class="stats__label">{ui.notches[lang]}</span></div>
      {/if}
    {:else if mode === 'phaser'}
      <div class="stats__item"><span class="stats__value">2</span><span class="stats__label">{ui.count[lang]}</span></div>
      <div class="stats__item"><span class="stats__value">4</span><span class="stats__label">{ui.stages[lang]}</span></div>
    {:else}
      <div class="stats__item"><span class="stats__value">{dipText}</span><span class="stats__label">{ui.dip[lang]}</span></div>
      <div class="stats__item"><span class="stats__value">{rateText}</span><span class="stats__label">{ui.pulses[lang]}</span></div>
    {/if}
  </div>
  <div class="presets" role="group">
    {#each MOD_MODES as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={mode === name} onclick={() => chooseMode(name)}>{ui.modes[name][lang]}</button>
    {/each}
  </div>
  {#if mode === 'juno'}
    <div class="seg" role="group" aria-label="Juno" style="--seg-count: 3; --seg-index: {(['I', 'II', 'I+II'] as Juno[]).indexOf(juno)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each ['I', 'II', 'I+II'] as Juno[] as value (value)}
        <button class="seg__item" aria-pressed={juno === value} onclick={() => chooseJuno(value)}>{value}</button>
      {/each}
    </div>
  {/if}
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SOURCES as value (value)}
      <button class="seg__item" aria-pressed={source === value} onclick={() => pickSource(value)}>{ui.sources[value][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-rate" label={ui.rate[lang]} text={rateText} bind:value={ratePosition} />
    <Knob id="{id}-depth" label={ui.depth[lang]} text={depthText} bind:value={depthPosition} />
    <Knob id="{id}-feedback" label={ui.feedback[lang]} text={feedbackText} bind:value={feedbackPosition} disabled={!usesFeedback(mode)} />
  </div>
</section>
