<script lang="ts">
  // Corde fixée aux deux bouts : les modes de vibration possibles (ondes stationnaires).
  // Le mode n coupe la corde en n parties égales et vibre n fois plus vite : c'est l'harmonique n.
  // On choisit un mode, on le voit vibrer et on l'entend (sinus à n × la fondamentale) ; « La série » joue les 8.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { playSequence, startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { noteName } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    /** Fondamentale, en hertz. */
    base?: number;
  }
  let { lang, title, base = 110 }: Props = $props();

  const MODES = [1, 2, 3, 4, 5, 6, 7, 8];
  const WIDTH = 320;
  const HEIGHT = 96;
  const LEFT = 14;
  const RIGHT = WIDTH - 14;
  const MIDDLE = HEIGHT / 2;
  const SWING = 30;

  /** Intervalle entre l'harmonique n et la fondamentale (écarts au tempérament égal : 1200 × log2). */
  const intervals: Record<number, Record<Lang, string>> = {
    1: { fr: 'la fondamentale', en: 'the fundamental' },
    2: { fr: 'une octave au-dessus', en: 'one octave up' },
    3: { fr: 'une octave et une quinte', en: 'an octave and a fifth' },
    4: { fr: 'deux octaves', en: 'two octaves' },
    5: { fr: 'deux octaves et une tierce majeure, un peu basse (−14 cents)', en: 'two octaves and a major third, a little flat (−14 cents)' },
    6: { fr: 'deux octaves et une quinte', en: 'two octaves and a fifth' },
    7: { fr: 'deux octaves et une septième mineure, nettement basse (−31 cents)', en: 'two octaves and a minor seventh, clearly flat (−31 cents)' },
    8: { fr: 'trois octaves', en: 'three octaves' },
  };
  const ui = {
    mode: { fr: 'Mode', en: 'Mode' },
    series: { fr: 'La série', en: 'The series' },
    node: { fr: 'points immobiles (nœuds)', en: 'still points (nodes)' },
  };

  let mode = $state(1);
  let phase = $state(0);
  let playing = $state(false);
  let voice: Voice | null = null;
  let stopSeries: (() => void) | null = null;
  let frame = 0;

  const freq = $derived(base * mode);
  const nodes = $derived(Array.from({ length: mode + 1 }, (_, index) => LEFT + ((RIGHT - LEFT) * index) / mode));

  /** Tracé de la corde pour une amplitude de -1 à 1. */
  function stringPath(amount: number): string {
    const points: string[] = [];
    for (let step = 0; step <= 120; step += 1) {
      const position = step / 120;
      const x = LEFT + (RIGHT - LEFT) * position;
      const y = MIDDLE - SWING * amount * Math.sin(Math.PI * mode * position);
      points.push(`${step === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return points.join(' ');
  }

  onMount(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      phase = 0;
      return;
    }
    const tick = (time: number): void => {
      // Vitesse d'animation indicative : plus le mode est haut, plus la corde vibre vite.
      phase = time * 0.004 * Math.sqrt(mode);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });

  function silence(): void {
    voice?.stop();
    voice = null;
    stopSeries?.();
    stopSeries = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) silence();
    else {
      solo.claim();
      voice = startVoice({ wave: 'sine', freq, level: 0.16 });
      playing = voice !== null;
    }
  }

  function choose(next: number): void {
    mode = next;
    stopSeries?.();
    stopSeries = null;
    voice?.setFreq(base * next);
  }

  function series(): void {
    silence();
    solo.claim();
    stopSeries = playSequence(
      MODES.map((rank) => ({ freq: base * rank, gate: 0.9 })),
      0.55,
      { wave: 'sine', level: 0.16 },
      (index) => (mode = MODES[index]),
      () => (stopSeries = null),
    );
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    silence();
  });
  onDestroy(() => {
    if (frame) cancelAnimationFrame(frame);
    silence();
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="harmonics" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="modes__string" viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label="{ui.mode[lang]} {mode}">
    <path d={stringPath(1)} class="modes__envelope" />
    <path d={stringPath(-1)} class="modes__envelope" />
    <path d={stringPath(Math.cos(phase))} class="modes__line" />
    {#each nodes as x, index (index)}
      <circle cx={x} cy={MIDDLE} r={index === 0 || index === mode ? 4 : 3.2} class="modes__node" />
    {/each}
  </svg>
  <div class="seg" role="group" aria-label={ui.mode[lang]} style="--seg-count: {MODES.length}; --seg-index: {mode - 1}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MODES as rank (rank)}
      <button class="seg__item" aria-pressed={rank === mode} onclick={() => choose(rank)}>{rank}</button>
    {/each}
  </div>
  <p class="data-card__note" aria-live="polite">
    <span class="mono">{mode} × {base} = {freq} Hz · {noteName(freq, lang)}</span><br />
    {intervals[mode][lang]} · {mode + 1} {ui.node[lang]}
  </p>
  <button class="toggle-row" data-ripple onclick={series}>
    <Icon name="stairs" size={18} stroke={2} />
    {ui.series[lang]} : 1 → 8
  </button>
</section>

<style>
  .modes__string {
    width: 100%;
    height: auto;
    display: block;
  }
  .modes__envelope {
    fill: none;
    stroke: var(--border);
    stroke-width: 1.2;
    stroke-dasharray: 3 4;
  }
  .modes__line {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2.4;
    stroke-linecap: round;
  }
  .modes__node {
    fill: var(--ink);
  }
  .toggle-row {
    min-height: var(--tap-min);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);
  }
</style>
