<script lang="ts">
  // Labo delay et looper (module Effets) : une mesure de noires puis une mesure de silence, et les échos tracés
  // sur la grille des temps. Retard libre ou calé sur le tempo (noire, croche pointée, croche, triolet, double),
  // feedback jusqu'à l'emballement, couleur de la boucle, wow & flutter, saturation, ping-pong ; mode looper.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { divisionTime, echoTaps, repeatsTo60, startEcho, type Division, type EchoSettings, type EchoSource } from '../lib/echo';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'slap' | 'doubling' | 'quarter' | 'dotted' | 'tape' | 'pingpong' | 'runaway' | 'looper';
  type Sync = Division | 'free';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'quarter' }: Props = $props();

  interface Recipe {
    source: EchoSource;
    sync: Sync;
    time: number;
    feedback: number;
    tone: number;
    wow: number;
    drive: number;
    pingpong: boolean;
  }
  const PRESETS: Record<Preset, Recipe> = {
    slap: { source: 'beat', sync: 'free', time: 0.08, feedback: 0, tone: 0.6, wow: 0, drive: 0.2, pingpong: false },
    doubling: { source: 'beat', sync: 'free', time: 0.02, feedback: 0, tone: 1, wow: 0, drive: 0, pingpong: false },
    quarter: { source: 'beat', sync: '1/4', time: 0.6, feedback: 0.45, tone: 1, wow: 0, drive: 0, pingpong: false },
    dotted: { source: 'beat', sync: '1/8.', time: 0.45, feedback: 0.45, tone: 1, wow: 0, drive: 0, pingpong: false },
    tape: { source: 'beat', sync: '1/4', time: 0.6, feedback: 0.6, tone: 0.25, wow: 0.6, drive: 0.5, pingpong: false },
    pingpong: { source: 'beat', sync: '1/8', time: 0.3, feedback: 0.55, tone: 0.8, wow: 0, drive: 0, pingpong: true },
    runaway: { source: 'beat', sync: '1/8.', time: 0.45, feedback: 1.05, tone: 0.3, wow: 0.5, drive: 0.8, pingpong: false },
    looper: { source: 'drone', sync: 'free', time: 4, feedback: 0.85, tone: 0.7, wow: 0.2, drive: 0.1, pingpong: false },
  };
  const SYNCS: Sync[] = ['1/4', '1/8.', '1/8', '1/8T', '1/16', 'free'];
  const MAX_FEEDBACK = 1.05;
  /** Position 0 à 100 → retard libre de 10 ms à 6 s (échelle logarithmique). */
  const toTime = (position: number): number => 0.01 * Math.pow(600, position / 100);
  const toTimePosition = (time: number): number => (Math.log(time / 0.01) / Math.log(600)) * 100;
  const toTempo = (position: number): number => Math.round(60 + position);
  const WIDTH = 320;
  const HEIGHT = 110;
  const TOP = 14;
  const BOTTOM = HEIGHT - 4;
  const uid = $props.id();
  const id = `echo-${uid}`;

  const first = PRESETS[startPreset];
  let preset = $state<Preset | null>(startPreset);
  let source = $state<EchoSource>(first.source);
  let sync = $state<Sync>(first.sync);
  let tempoPosition = $state(40);
  let timePosition = $state(toTimePosition(first.time));
  let feedbackPosition = $state((first.feedback / MAX_FEEDBACK) * 100);
  let tonePosition = $state(first.tone * 100);
  let wowPosition = $state(first.wow * 100);
  let drivePosition = $state(first.drive * 100);
  let pingpong = $state(first.pingpong);
  let playing = $state(false);
  let running: { set(settings: EchoSettings): void; stop(): void } | null = null;

  const tempo = $derived(toTempo(tempoPosition));
  const settings = $derived<EchoSettings>({
    source,
    tempo,
    time: sync === 'free' ? toTime(timePosition) : divisionTime(tempo, sync),
    feedback: (feedbackPosition / 100) * MAX_FEEDBACK,
    tone: tonePosition / 100,
    wow: wowPosition / 100,
    drive: drivePosition / 100,
    pingpong,
  });
  /** Deux mesures tracées (la mesure jouée et la mesure de silence), ou trois boucles en looper. */
  const span = $derived(source === 'drone' ? Math.max(8, settings.time * 3) : (8 * 60) / tempo);
  const taps = $derived(echoTaps(settings, span));
  const x = (time: number): number => (time / span) * WIDTH;
  const y = (level: number): number => BOTTOM - Math.sqrt(level) * (BOTTOM - TOP);
  const beats = $derived(source === 'beat' ? Array.from({ length: 9 }, (_, index) => (index * 60) / tempo) : []);
  const repeats = $derived(repeatsTo60(settings));

  const ui = {
    presets: {
      slap: { fr: 'Slapback', en: 'Slapback' },
      doubling: { fr: 'Doubling', en: 'Doubling' },
      quarter: { fr: 'Noire', en: 'Quarter' },
      dotted: { fr: 'Croche pointée', en: 'Dotted eighth' },
      tape: { fr: 'Tape echo', en: 'Tape echo' },
      pingpong: { fr: 'Ping-pong', en: 'Ping-pong' },
      runaway: { fr: 'Emballement', en: 'Runaway' },
      looper: { fr: 'Looper', en: 'Looper' },
    },
    syncs: { '1/4': '1/4', '1/8.': '1/8.', '1/8': '1/8', '1/8T': '1/8T', '1/16': '1/16', free: { fr: 'ms', en: 'ms' } },
    tempo: { fr: 'Tempo', en: 'Tempo' },
    time: { fr: 'Time', en: 'Time' },
    feedback: { fr: 'Feedback', en: 'Feedback' },
    tone: { fr: 'Tone', en: 'Tone' },
    wow: { fr: 'Wow', en: 'Wow' },
    drive: { fr: 'Saturation', en: 'Saturation' },
    pingpong: { fr: 'Ping-pong', en: 'Ping-pong' },
    delay: { fr: 'delay time', en: 'delay time' },
    repeats: { fr: 'répétitions avant −60 dB', en: 'repeats before −60 dB' },
    tail: { fr: 'durée de la queue', en: 'tail length' },
    endless: { fr: 'sans fin', en: 'endless' },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const seconds = (time: number): string => (time < 1 ? `${Math.round(time * 1000)} ms` : `${decimal(time, 2)} s`);
  const timeText = $derived(seconds(settings.time));
  const tempoText = $derived(`${tempo} BPM`);
  const feedbackText = $derived(`${Math.round(settings.feedback * 100)} %`);
  const percent = (value: number): string => `${Math.round(value * 100)} %`;
  const repeatsText = $derived(repeats === Infinity ? ui.endless[lang] : String(repeats));
  const tailText = $derived(repeats === Infinity ? '∞' : seconds(repeats * settings.time));
  const syncLabel = (value: Sync): string => (value === 'free' ? ui.syncs.free[lang] : value);

  function choose(name: Preset): void {
    const chosen = PRESETS[name];
    preset = name;
    const restart = playing && chosen.source !== source;
    source = chosen.source;
    sync = chosen.sync;
    if (chosen.sync === 'free') timePosition = toTimePosition(chosen.time);
    feedbackPosition = (chosen.feedback / MAX_FEEDBACK) * 100;
    tonePosition = chosen.tone * 100;
    wowPosition = chosen.wow * 100;
    drivePosition = chosen.drive * 100;
    const pingChanged = chosen.pingpong !== pingpong;
    pingpong = chosen.pingpong;
    if (restart || (playing && pingChanged)) start();
  }

  function pickSync(value: Sync): void {
    if (value === 'free') timePosition = toTimePosition(settings.time);
    sync = value;
    preset = null;
  }

  function togglePing(): void {
    pingpong = !pingpong;
    preset = null;
    // Le montage change (une ligne ou deux croisées) : la lecture repart.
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
    running = startEcho(ctx, settings);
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
    <span class="chip-icon"><Icon name="loop" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    {#each beats as beat, index (index)}
      <line x1={x(beat)} x2={x(beat)} y1={TOP - 6} y2={BOTTOM} stroke="var(--border)" stroke-width={index % 4 === 0 ? 1.5 : 0.6} />
    {/each}
    <line x1="0" x2={WIDTH} y1={BOTTOM} y2={BOTTOM} stroke="var(--border)" />
    {#each taps as tap, index (index)}
      {@const color = tap.dry ? 'var(--ink-2)' : tap.side === 0 ? 'var(--accent)' : tap.side === 1 ? 'var(--muted)' : 'var(--signal)'}
      <line x1={x(tap.time)} x2={x(tap.time)} y1={BOTTOM} y2={y(tap.level)} stroke={color} stroke-width={tap.dry ? 2.5 : 1.6} stroke-opacity={tap.dry ? 1 : 0.35 + 0.65 * tap.bright} />
    {/each}
    {#if source === 'beat'}
      <text x={x((2 * 60) / tempo)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{lang === 'fr' ? 'mesure jouée' : 'played bar'}</text>
      <text x={x((6 * 60) / tempo)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{lang === 'fr' ? 'silence : les échos' : 'silence: the echoes'}</text>
    {:else}
      {#each [0, 2, 4, 6, 8] as tick (tick)}
        {#if tick <= span}<text x={x(tick)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{tick} s</text>{/if}
      {/each}
    {/if}
  </svg>
  <div class="stats stats--inset" style="--stats-count: 3">
    <div class="stats__item"><span class="stats__value">{timeText}</span><span class="stats__label">{ui.delay[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{repeatsText}</span><span class="stats__label">{ui.repeats[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{tailText}</span><span class="stats__label">{ui.tail[lang]}</span></div>
  </div>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="row-controls">
    <div class="seg" role="group" aria-label={ui.time[lang]} style="--seg-count: {SYNCS.length}; --seg-index: {SYNCS.indexOf(sync)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each SYNCS as value (value)}
        <button class="seg__item" aria-pressed={sync === value} onclick={() => pickSync(value)}>{syncLabel(value)}</button>
      {/each}
    </div>
    <button class="seg__item toggle-pill" aria-pressed={pingpong} onclick={togglePing}>{ui.pingpong[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-tempo" label={ui.tempo[lang]} text={tempoText} bind:value={tempoPosition} oninput={() => (preset = null)} />
    <Knob id="{id}-time" label={ui.time[lang]} text={timeText} bind:value={timePosition} disabled={sync !== 'free'} oninput={() => (preset = null)} />
    <Knob id="{id}-feedback" label={ui.feedback[lang]} text={feedbackText} bind:value={feedbackPosition} oninput={() => (preset = null)} />
  </div>
  <div class="knobs">
    <Knob id="{id}-tone" label={ui.tone[lang]} text={percent(settings.tone)} bind:value={tonePosition} oninput={() => (preset = null)} />
    <Knob id="{id}-wow" label={ui.wow[lang]} text={percent(settings.wow)} bind:value={wowPosition} oninput={() => (preset = null)} />
    <Knob id="{id}-drive" label={ui.drive[lang]} text={percent(settings.drive)} bind:value={drivePosition} oninput={() => (preset = null)} />
  </div>
</section>
