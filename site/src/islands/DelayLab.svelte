<script lang="ts">
  // Labo lignes à retard (Synth Secrets n° 22, 61 et 62) : la réponse à un clic sur une échelle de temps
  // logarithmique, de 1 ms à 3 s. Sous 10 ms, le retard colore le son (flanger, corps, peigne) ; de 10 à
  // 50 ms, modulé, il le dédouble (chorus) ; au-delà, on entend des échos. Huit préréglages d'après Reid.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { SPAN, startEffect, taps, type EffectKind, type EffectSettings, type EffectSource } from '../lib/effects';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'echo' | 'pingpong' | 'spring' | 'body' | 'flanger' | 'chorus' | 'ensemble' | 'reverb';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'echo' }: Props = $props();

  const PRESETS: Record<Preset, EffectSettings> = {
    echo: { kind: 'single', source: 'pluck', time: 0.32, feedback: 0.45, depth: 0, rate: 0.5 },
    pingpong: { kind: 'pingpong', source: 'pluck', time: 0.26, feedback: 0.55, depth: 0, rate: 0.5 },
    spring: { kind: 'single', source: 'pluck', time: 0.025, feedback: 0.8, depth: 0.1, rate: 0.7 },
    body: { kind: 'single', source: 'pluck', time: 0.002, feedback: 0.7, depth: 0, rate: 0.5 },
    flanger: { kind: 'single', source: 'pad', time: 0.003, feedback: 0.5, depth: 0.9, rate: 0.25 },
    chorus: { kind: 'single', source: 'pad', time: 0.02, feedback: 0, depth: 0.6, rate: 0.8 },
    ensemble: { kind: 'ensemble', source: 'pad', time: 0.015, feedback: 0, depth: 0.7, rate: 6 },
    reverb: { kind: 'reverb', source: 'pluck', time: 0.09, feedback: 0.6, depth: 0, rate: 0.5 },
  };
  const SOURCES: EffectSource[] = ['pluck', 'pad'];
  /** Positions 0 à 100 → retard de 1 ms à 1,2 s et vitesse de 0,1 à 8 Hz, sur des échelles logarithmiques. */
  const toTime = (position: number): number => 0.001 * Math.pow(1200, position / 100);
  const toTimePosition = (time: number): number => (Math.log(time / 0.001) / Math.log(1200)) * 100;
  const toRate = (position: number): number => 0.1 * Math.pow(80, position / 100);
  const toRatePosition = (rate: number): number => (Math.log(rate / 0.1) / Math.log(80)) * 100;
  const MAX_FEEDBACK = 0.9;
  const WIDTH = 320;
  const HEIGHT = 120;
  const TOP = 16;
  const BOTTOM = HEIGHT - 4;
  const uid = $props.id();
  const id = `delay-${uid}`;

  let preset = $state<Preset | null>(startPreset);
  let kind = $state<EffectKind>(PRESETS[startPreset].kind);
  let source = $state<EffectSource>(PRESETS[startPreset].source);
  let timePosition = $state(toTimePosition(PRESETS[startPreset].time));
  let feedbackPosition = $state((PRESETS[startPreset].feedback / MAX_FEEDBACK) * 100);
  let depthPosition = $state(PRESETS[startPreset].depth * 100);
  let ratePosition = $state(toRatePosition(PRESETS[startPreset].rate));
  let playing = $state(false);
  let running: { set(settings: EffectSettings): void; stop(): void } | null = null;

  const settings = $derived<EffectSettings>({
    kind,
    source,
    time: toTime(timePosition),
    feedback: (feedbackPosition / 100) * MAX_FEEDBACK,
    depth: depthPosition / 100,
    rate: toRate(ratePosition),
  });
  const response = $derived(taps(settings));
  /** Échelle logarithmique décalée : 0 à gauche, 1 ms, 10 ms, 100 ms, 1 s, puis 3 s au bord droit. */
  const x = (time: number): number => (Math.log(1 + time / 0.001) / Math.log(1 + SPAN / 0.001)) * WIDTH;
  const y = (level: number): number => BOTTOM - Math.sqrt(level) * (BOTTOM - TOP);
  const echoes = $derived(response.filter((tap) => tap.time > 0 && tap.level > 0.05).length);

  const ui = {
    presets: {
      echo: { fr: 'Delay', en: 'Delay' },
      pingpong: { fr: 'Ping-pong', en: 'Ping-pong' },
      spring: { fr: 'Spring', en: 'Spring' },
      body: { fr: 'Body', en: 'Body' },
      flanger: { fr: 'Flanger', en: 'Flanger' },
      chorus: { fr: 'Chorus', en: 'Chorus' },
      ensemble: { fr: 'Ensemble', en: 'Ensemble' },
      reverb: { fr: 'Reverb', en: 'Reverb' },
    },
    sources: { pluck: { fr: 'Notes brèves', en: 'Short notes' }, pad: { fr: 'Accord tenu', en: 'Held chord' } },
    time: { fr: 'Time', en: 'Time' },
    feedback: { fr: 'Feedback', en: 'Feedback' },
    depth: { fr: 'Depth', en: 'Depth' },
    rate: { fr: 'Rate', en: 'Rate' },
    zones: { flanger: 'flanger', chorus: 'chorus', echo: { fr: 'delay', en: 'delay' } },
    echoes: { fr: 'répétitions audibles', en: 'audible repeats' },
    voices: { fr: 'voies modulées', en: 'modulated paths' },
    comb: { fr: 'entre deux pics du comb filter', en: 'between two comb filter peaks' },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const seconds = (time: number): string => (time < 0.01 ? `${decimal(time * 1000, 1)} ms` : time < 1 ? `${Math.round(time * 1000)} ms` : `${decimal(time, 2)} s`);
  const timeText = $derived(seconds(settings.time));
  const feedbackText = $derived(`${Math.round(settings.feedback * 100)} %`);
  const depthText = $derived(`${Math.round(settings.depth * 100)} %`);
  const rateText = $derived(`${decimal(settings.rate, settings.rate < 1 ? 2 : 1)} Hz`);
  const combText = $derived(`${Math.round(1 / settings.time)} Hz`);

  function choose(name: Preset): void {
    const chosen = PRESETS[name];
    preset = name;
    const restart = playing && (chosen.kind !== kind || chosen.source !== source);
    kind = chosen.kind;
    source = chosen.source;
    timePosition = toTimePosition(chosen.time);
    feedbackPosition = (chosen.feedback / MAX_FEEDBACK) * 100;
    depthPosition = chosen.depth * 100;
    ratePosition = toRatePosition(chosen.rate);
    if (restart) start();
  }

  function pickSource(value: EffectSource): void {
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
    running = startEffect(ctx, settings);
    playing = true;
  }

  function toggle(): void {
    if (playing) halt();
    else start();
  }

  // Les potards changent l'effet en direct, sans relancer la source.
  // Lire les réglages d'abord : sinon, tant que rien ne joue, l'effet ne s'abonne à rien et ne repart jamais.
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
    <rect x={x(0.01)} y={TOP - 12} width={x(0.05) - x(0.01)} height={BOTTOM - TOP + 12} fill="var(--surface-2)" />
    <text x={(x(0.001) + x(0.01)) / 2} y={TOP - 4} text-anchor="middle" class="plot__label">{ui.zones.flanger}</text>
    <text x={(x(0.01) + x(0.05)) / 2} y={TOP - 4} text-anchor="middle" class="plot__label">{ui.zones.chorus}</text>
    <text x={(x(0.05) + x(SPAN)) / 2} y={TOP - 4} text-anchor="middle" class="plot__label">{ui.zones.echo[lang]}</text>
    <line x1="0" x2={WIDTH} y1={BOTTOM} y2={BOTTOM} stroke="var(--border)" />
    {#each response as tap, index (index)}
      {@const color = tap.side === 0 ? 'var(--accent)' : tap.side === 1 ? 'var(--muted)' : 'var(--signal)'}
      <line x1={x(tap.time)} x2={x(tap.time)} y1={BOTTOM} y2={y(tap.level)} stroke={color} stroke-width={tap.time === 0 ? 2.5 : 1.5} />
      {#if tap.spread > 0}
        <line x1={x(Math.max(0, tap.time - tap.spread))} x2={x(tap.time + tap.spread)} y1={y(tap.level)} y2={y(tap.level)} stroke={color} stroke-width="3" stroke-linecap="round" />
      {/if}
    {/each}
    {#each [0.001, 0.01, 0.1, 1] as tick (tick)}
      <text x={x(tick)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{tick < 1 ? `${tick * 1000} ms` : '1 s'}</text>
    {/each}
  </svg>
  <div class="stats stats--inset" style="--stats-count: 2">
    <div class="stats__item">
      <span class="stats__value">{kind === 'ensemble' ? 3 : echoes}</span><span class="stats__label">{kind === 'ensemble' ? ui.voices[lang] : ui.echoes[lang]}</span>
    </div>
    <div class="stats__item"><span class="stats__value">{combText}</span><span class="stats__label">{ui.comb[lang]}</span></div>
  </div>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SOURCES as value (value)}
      <button class="seg__item" aria-pressed={source === value} onclick={() => pickSource(value)}>{ui.sources[value][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-time" label={ui.time[lang]} text={timeText} bind:value={timePosition} oninput={() => (preset = null)} />
    <Knob id="{id}-feedback" label={ui.feedback[lang]} text={feedbackText} bind:value={feedbackPosition} disabled={kind === 'ensemble'} oninput={() => (preset = null)} />
    <Knob id="{id}-depth" label={ui.depth[lang]} text={depthText} bind:value={depthPosition} disabled={kind === 'reverb'} oninput={() => (preset = null)} />
    <Knob id="{id}-rate" label={ui.rate[lang]} text={rateText} bind:value={ratePosition} disabled={kind === 'reverb' || settings.depth === 0} oninput={() => (preset = null)} />
  </div>
</section>
