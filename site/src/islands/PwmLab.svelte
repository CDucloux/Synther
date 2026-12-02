<script lang="ts">
  import { exclusive } from '../lib/audio';
  // PWM : un LFO triangle fait varier la largeur d'une impulsion. Tracé animé de l'onde, et graphe
  // des deux « composantes » de Gordon Reid (Synth Secrets 47) : les fronts montants gardent la
  // hauteur, les fronts descendants montent puis descendent autour d'elle. Second mode : l'astuce
  // de Reid sans PWM, deux dents de scie dont la seconde est modulée en hauteur par un LFO carré.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { t, type Lang } from '../lib/i18n';
  import { edgeDeviation, startPwm, widthAt, type PwmMode, type PwmVoice } from '../lib/pwm';

  interface Props {
    lang: Lang;
    title: string;
    freq?: number;
  }
  let { lang, title, freq = 110 }: Props = $props();

  const MODES: PwmMode[] = ['pulse', 'pair'];
  const RATE_MIN = 0.1;
  const RATE_MAX = 8;
  const SCALE_HZ = 8;
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `pwm-${uid}`;

  let mode = $state<PwmMode>('pulse');
  let ratePosition = $state(45);
  let depthPercent = $state(40);
  let playing = $state(false);
  let clock = $state(0);
  let voice: PwmVoice | null = null;
  let frame = 0;
  let started = 0;

  const rate = $derived(RATE_MIN * Math.pow(RATE_MAX / RATE_MIN, ratePosition / 100));
  const depth = $derived(depthPercent / 100);
  const deviation = $derived(edgeDeviation(rate, depth));
  const width = $derived(widthAt(clock, rate, depth));

  const ui = {
    modes: {
      pulse: { fr: 'Impulsion modulée', en: 'Modulated pulse' },
      pair: { fr: 'Deux scies', en: 'Two saws' },
    },
    rate: { fr: 'Vitesse du LFO', en: 'LFO rate' },
    depth: { fr: 'Profondeur', en: 'Depth' },
    width: { fr: 'Largeur', en: 'Width' },
    rising: { fr: 'fronts montants', en: 'rising edges' },
    falling: { fr: 'fronts descendants', en: 'falling edges' },
    first: { fr: 'scie 1', en: 'saw 1' },
    second: { fr: 'scie 2', en: 'saw 2' },
    notePulse: {
      fr: (dev: string) =>
        `Les fronts montants gardent la note ; les fronts descendants s’en écartent de ±${dev} Hz, au rythme du LFO. Deux composantes, l’une qui bouge autour de l’autre : c’est ce qui épaissit le son.`,
      en: (dev: string) =>
        `Rising edges keep the note; falling edges drift ±${dev} Hz away from it, at the LFO rate. Two components, one moving around the other: that is what thickens the sound.`,
    },
    notePair: {
      fr: (dev: string) =>
        `Sans PWM : une scie fixe, une seconde modulée en hauteur de ±${dev} Hz par un LFO carré. Même écart que les fronts descendants : l’onde a une autre allure, mais le son est très proche.`,
      en: (dev: string) =>
        `Without PWM: one fixed saw, a second one whose pitch a square LFO moves by ±${dev} Hz. Same gap as the falling edges: the wave looks different, but sounds very close.`,
    },
    still: {
      fr: 'Profondeur à 0 : l’impulsion reste un carré fixe, le son est statique.',
      en: 'Depth at 0: the pulse stays a fixed square, the sound is static.',
    },
  };

  const format = (value: number, digits = 1) => value.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const note = $derived(
    depth === 0 ? ui.still[lang] : (mode === 'pulse' ? ui.notePulse : ui.notePair)[lang](format(deviation)),
  );

  /** Tracé de 3 périodes de l'onde, largeur `duty`, sur 300 × 64. */
  function wavePath(duty: number, kind: PwmMode): string {
    const periods = 3;
    const points: string[] = [];
    const steps = 360;
    for (let index = 0; index <= steps; index++) {
      const x = (index / steps) * periods;
      const phase = x % 1;
      let value: number;
      if (kind === 'pulse') value = phase < duty ? 1 : -1;
      else {
        // Deux scies décalées de δ = largeur − (50 % − profondeur), somme divisée par deux.
        const offset = duty - (0.5 - depth);
        const saw = (p: number) => 2 * (((p % 1) + 1) % 1) - 1;
        value = (saw(x) + saw(x - offset)) / 2;
      }
      points.push(`${index ? 'L' : 'M'}${((index / steps) * 300).toFixed(1)} ${(32 - value * 24).toFixed(1)}`);
    }
    return points.join(' ');
  }
  const path = $derived(wavePath(width, mode));

  // Graphe des composantes : une période du LFO, 300 × 90, centre = la note.
  const center = 45;
  const hzToY = (hz: number) => center - (Math.max(-9, Math.min(9, hz)) / SCALE_HZ) * 36;
  const fallingPath = $derived.by(() => {
    const up = hzToY(-deviation).toFixed(1);
    const down = hzToY(deviation).toFixed(1);
    // Largeur qui monte = front descendant qui recule (plus bas), puis l'inverse.
    return `M0 ${up} L75 ${up} L75 ${down} L225 ${down} L225 ${up} L300 ${up}`;
  });

  function tick(now: number): void {
    clock = (now - started) / 1000;
    frame = requestAnimationFrame(tick);
  }

  function toggle(): void {
    if (playing) stop();
    else {
      solo.claim();
      voice = startPwm({ mode, freq, rate, depth });
      playing = voice !== null;
      if (playing) {
        started = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
  }

  function stop(): void {
    voice?.stop();
    voice = null;
    playing = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    clock = 0;
  }

  function choose(next: PwmMode): void {
    if (next === mode) return;
    mode = next;
    if (playing) {
      stop();
      toggle();
    }
  }

  // Lire le réglage avant de tester la voix : sinon Svelte ne le suit pas tant que rien ne joue.
  $effect(() => {
    const [speed, amount] = [rate, depth];
    voice?.set(speed, amount);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    stop();
  });
  onDestroy(stop);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="loop" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>

  <div class="seg" role="group" style="--seg-count: {MODES.length}; --seg-index: {MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MODES as kind (kind)}
      <button class="seg__item" aria-pressed={kind === mode} onclick={() => choose(kind)}>{ui.modes[kind][lang]}</button>
    {/each}
  </div>

  <svg class="pwm__scope" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="32" x2="300" y2="32" stroke="var(--border)" stroke-width="1"></line>
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"></path>
  </svg>
  {#if mode === 'pulse'}
    <div class="pwm__line">
      <span class="card__label">{ui.width[lang]}</span>
      <span class="mono">{Math.round(width * 100)} %</span>
    </div>
  {/if}

  <div class="pwm__control">
    <label class="card__label" for="{id}-rate">{ui.rate[lang]}</label>
    <Slider id="{id}-rate" min={0} max={100} step={1} bind:value={ratePosition} />
    <span class="mono pwm__value">{format(rate, rate < 1 ? 2 : 1)} Hz</span>
  </div>
  <div class="pwm__control">
    <label class="card__label" for="{id}-depth">{ui.depth[lang]}</label>
    <Slider id="{id}-depth" min={0} max={45} step={1} bind:value={depthPercent} />
    <span class="mono pwm__value">{50 - depthPercent} {lang === 'fr' ? 'à' : 'to'} {50 + depthPercent} %</span>
  </div>

  <svg class="pwm__graph" viewBox="0 0 300 90" aria-hidden="true">
    <line x1="0" y1={center} x2="300" y2={center} class="pwm__steady"></line>
    <path d={fallingPath} class="pwm__moving"></path>
    <text x="4" y={center - 5} class="pwm__label">{mode === 'pulse' ? ui.rising[lang] : ui.first[lang]} · {freq} Hz</text>
    <text x="296" y="86" class="pwm__label pwm__label--end">{mode === 'pulse' ? ui.falling[lang] : ui.second[lang]} · ±{format(deviation)} Hz</text>
  </svg>

  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .pwm__scope {
    width: 100%;
    height: 64px;
  }
  .pwm__line,
  .pwm__control {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    gap: var(--space-1) var(--space-2);
  }
  .pwm__control .range {
    grid-column: 1 / -1;
    grid-row: 2;
  }
  .pwm__value {
    grid-column: 2;
    grid-row: 1;
  }
  .pwm__graph {
    width: 100%;
    height: auto;
    display: block;
    background: var(--surface-2);
    border-radius: var(--radius-sm);
  }
  .pwm__steady {
    stroke: var(--ink-2);
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
  }
  .pwm__moving {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
    transition: d var(--dur-base) var(--ease-out);
  }
  .pwm__label {
    font: 600 9px var(--font-sans);
    fill: var(--muted);
  }
  .pwm__label--end {
    text-anchor: end;
  }
</style>
