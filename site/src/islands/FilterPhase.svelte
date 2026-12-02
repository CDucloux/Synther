<script lang="ts">
  // Filtrer, c'est aussi déphaser (Synth Secrets 4, figures 7 à 10) : un carré à 100 Hz passe dans un
  // passe-bas RC du premier ordre. Courbe de phase (0° en bas, −45° à la coupure, vers −90° en haut),
  // harmoniques du carré posées dessus, et onde de sortie avec ou sans les déphasages. On peut écouter
  // les deux versions : elles ont exactement les mêmes amplitudes.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { filteredSquareCoefficients, periodSamples, rcPhase } from '../lib/phase';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  type View = 'gain' | 'phase';
  const VIEWS: View[] = ['gain', 'phase'];
  const FREQ = 100;
  const LOW = 20;
  const HIGH = 20000;
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `rc-${uid}`;

  let view = $state<View>('phase');
  let position = $state(40);
  let playing = $state(false);
  let voice: Voice | null = null;

  /** Coupure de 100 Hz à 3,2 kHz, 400 Hz au départ (exemple de Reid). */
  const cutoff = $derived(Math.round(100 * Math.pow(32, position / 100)));
  const coefficients = $derived(filteredSquareCoefficients(cutoff / FREQ, view === 'phase'));

  const toX = (freq: number) => (Math.log(freq / LOW) / Math.log(HIGH / LOW)) * 300;
  const toY = (degrees: number) => 14 + (-degrees / 90) * 54;

  const phaseCurve = $derived.by(() => {
    const points: string[] = [];
    for (let index = 0; index <= 200; index++) {
      const freq = LOW * Math.pow(HIGH / LOW, index / 200);
      points.push(`${index ? 'L' : 'M'}${toX(freq).toFixed(1)} ${toY(rcPhase(freq, cutoff)).toFixed(1)}`);
    }
    return points.join(' ');
  });
  const harmonics = $derived([1, 3, 5, 7, 9, 15, 25, 51].map((rank) => ({ rank, freq: rank * FREQ, phase: rcPhase(rank * FREQ, cutoff) })));

  function wavePath(values: number[]): string {
    const top = 1.35;
    const periods = 2;
    const points: string[] = [];
    const total = values.length * periods;
    for (let index = 0; index <= total; index++) {
      const value = values[index % values.length];
      points.push(`${index ? 'L' : 'M'}${((index / total) * 300).toFixed(1)} ${(36 - (value / top) * 28).toFixed(1)}`);
    }
    return points.join(' ');
  }
  const output = $derived(wavePath(periodSamples(coefficients, 240)));
  const square = wavePath(Array.from({ length: 240 }, (_, index) => (index < 120 ? 1 : -1)));

  const ui = {
    views: {
      gain: { fr: 'Atténuation seule', en: 'Attenuation only' },
      phase: { fr: 'Atténuation et phase', en: 'Attenuation and phase' },
    },
    cutoff: { fr: 'Coupure du filtre RC', en: 'RC filter cutoff' },
    phaseAxis: { fr: 'déphasage', en: 'phase shift' },
    note: {
      gain: {
        fr: 'Ce que donnerait un filtre qui ne toucherait qu’aux volumes : chaque harmonique reste calée sur les autres.',
        en: 'What a filter touching only the levels would give: every harmonic stays lined up with the others.',
      },
      phase: {
        fr: 'Le vrai filtre : chaque harmonique est aussi retardée, d’autant plus qu’elle est aiguë. Même spectre d’amplitudes, autre forme d’onde.',
        en: 'The real filter: each harmonic is also delayed, more so the higher it is. Same amplitude spectrum, different waveform.',
      },
    },
  };

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startVoice({ wave: 'square', freq: FREQ, level: 0.1 });
      voice?.setCoefficients(coefficients.real, coefficients.imag);
      playing = voice !== null;
    }
  }

  // Lire le réglage avant de tester la voix : sinon Svelte ne le suit pas tant que rien ne joue.
  $effect(() => {
    const { real, imag } = coefficients;
    voice?.setCoefficients(real, imag);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="filter" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>

  <svg class="rc__graph" viewBox="0 0 300 86" aria-hidden="true">
    <line x1="0" y1={toY(0)} x2="300" y2={toY(0)} class="rc__grid"></line>
    <line x1="0" y1={toY(-45)} x2="300" y2={toY(-45)} class="rc__grid rc__grid--dash"></line>
    <line x1="0" y1={toY(-90)} x2="300" y2={toY(-90)} class="rc__grid"></line>
    <line x1={toX(cutoff)} y1="8" x2={toX(cutoff)} y2="72" class="rc__cutoff"></line>
    <path d={phaseCurve} class="rc__curve"></path>
    {#each harmonics as harmonic (harmonic.rank)}
      <circle cx={toX(harmonic.freq)} cy={toY(harmonic.phase)} r="2.6" class="rc__dot"></circle>
    {/each}
    <text x="2" y={toY(0) - 2} class="rc__label">0°</text>
    <text x="2" y={toY(-45) - 2} class="rc__label">−45°</text>
    <text x="2" y={toY(-90) - 2} class="rc__label">−90°</text>
    <text x="298" y="83" class="rc__label rc__label--end">{ui.phaseAxis[lang]} · 20 Hz → 20 kHz</text>
  </svg>

  <div class="rc__line">
    <label class="card__label" for={id}>{ui.cutoff[lang]}</label>
    <span class="mono">{cutoff.toLocaleString(lang)} Hz</span>
  </div>
  <Slider id={id} min={0} max={100} step={1} bind:value={position} />

  <div class="seg" role="group" style="--seg-count: {VIEWS.length}; --seg-index: {VIEWS.indexOf(view)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each VIEWS as kind (kind)}
      <button class="seg__item" aria-pressed={kind === view} onclick={() => (view = kind)}>{ui.views[kind][lang]}</button>
    {/each}
  </div>

  <svg class="rc__scope" viewBox="0 0 300 72" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="36" x2="300" y2="36" class="rc__grid"></line>
    <path d={square} class="rc__square"></path>
    <path d={output} class="rc__wave"></path>
  </svg>
  <p class="data-card__note" aria-live="polite">{ui.note[view][lang]}</p>
</section>

<style>
  .rc__graph {
    width: 100%;
    height: auto;
    display: block;
    background: var(--surface-2);
    border-radius: var(--radius-sm);
  }
  .rc__grid {
    stroke: var(--border);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .rc__grid--dash {
    stroke-dasharray: 3 3;
  }
  .rc__cutoff {
    stroke: var(--accent);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .rc__curve {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
  }
  .rc__dot {
    fill: var(--surface-2);
    stroke: var(--signal);
    stroke-width: 1.5;
  }
  .rc__label {
    font: 600 8px var(--font-sans);
    fill: var(--muted);
  }
  .rc__label--end {
    text-anchor: end;
  }
  .rc__line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .rc__scope {
    width: 100%;
    height: 72px;
  }
  .rc__square {
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 1;
    stroke-dasharray: 3 3;
    vector-effect: non-scaling-stroke;
  }
  .rc__wave {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
</style>
