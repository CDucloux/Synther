<script lang="ts">
  // Largeur d'impulsion : curseur du rapport cyclique, tracé de l'onde, 24 harmoniques et leur
  // enveloppe en « sinc » (arches qui touchent zéro tous les 1 / largeur), écoute.
  // Comparaison de Gordon Reid (Synth Secrets 47) : une scie dont on retire une harmonique sur N
  // n'est pas une impulsion de largeur 1/N, c'est un escalier à N marches (amplitudes en 1/n gardées).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { pulseAmplitudes, pulsePath } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    freq?: number;
  }
  let { lang, title, freq = 110 }: Props = $props();

  const COUNT = 24;
  /** Harmoniques de la scie trouée (son et tracé). */
  const HOLES_COUNT = 64;
  let percent = $state(50);
  let holes = $state(false);
  let voice: Voice | null = null;
  let playing = $state(false);
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `pulse-${uid}`;

  /** Rang N si la largeur tombe (à 0,5 % près) sur 1/N : 50 → 2, 33 → 3, 17 → 6… */
  const step = $derived.by(() => {
    const ratio = Math.round(100 / percent);
    return Math.abs(percent - 100 / ratio) <= 0.5 ? ratio : null;
  });
  const duty = $derived(step ? 1 / step : percent / 100);
  const holeAmplitudes = $derived(
    Array.from({ length: HOLES_COUNT }, (_, index) => (step && (index + 1) % step === 0 ? 0 : 1 / (index + 1))),
  );
  const bars = $derived(holes ? holeAmplitudes.slice(0, COUNT) : pulseAmplitudes(duty, COUNT));

  /** Enveloppe en sinc des barres : |sin(π x d)| / x, à la même échelle que `pulseAmplitudes`. */
  const envelope = $derived.by(() => {
    let top = 0;
    for (let rank = 1; rank <= COUNT; rank++) top = Math.max(top, Math.abs(Math.sin(Math.PI * rank * duty)) / rank);
    const points: string[] = [];
    for (let index = 0; index <= 240; index++) {
      const x = 0.5 + (index / 240) * COUNT;
      const value = Math.abs(Math.sin(Math.PI * x * duty)) / x / top;
      points.push(`${index ? 'L' : 'M'}${((index / 240) * 300).toFixed(1)} ${(72 - Math.min(1.1, value) * 72).toFixed(1)}`);
    }
    return points.join(' ');
  });

  /** Tracé de la scie trouée : somme des harmoniques, lissée (facteur sigma de Lanczos). */
  const stairsPath = $derived.by(() => {
    const steps = 360;
    const values: number[] = [];
    for (let index = 0; index <= steps; index++) {
      const phase = (index / steps) * 3 * 2 * Math.PI;
      let sum = 0;
      holeAmplitudes.forEach((amplitude, rank) => {
        const n = rank + 1;
        const sigma = Math.sin((Math.PI * n) / (HOLES_COUNT + 1)) / ((Math.PI * n) / (HOLES_COUNT + 1));
        sum += amplitude * sigma * Math.sin(n * phase);
      });
      values.push(sum);
    }
    const top = Math.max(...values.map(Math.abs));
    return values
      .map((value, index) => `${index ? 'L' : 'M'}${((index / steps) * 300).toFixed(1)} ${(32 - (value / top) * 24).toFixed(1)}`)
      .join(' ');
  });
  const path = $derived(holes ? stairsPath : pulsePath(duty, 3, 300, 64));

  const ui = {
    duty: { fr: 'Rapport cyclique', en: 'Duty cycle' },
    compare: { fr: 'Scie trouée', en: 'Saw with holes' },
    square: {
      fr: 'À 50 %, c’est un carré : les harmoniques paires (2, 4, 6…) disparaissent.',
      en: 'At 50%, it is a square: the even harmonics (2, 4, 6…) vanish.',
    },
    missing: {
      fr: (n: number) => `Les harmoniques ${n}, ${2 * n}, ${3 * n}… disparaissent : là où l’arche pointillée touche zéro.`,
      en: (n: number) => `Harmonics ${n}, ${2 * n}, ${3 * n}… vanish: where the dotted arch touches zero.`,
    },
    between: {
      fr: 'Aucune harmonique ne disparaît tout à fait. Plus l’impulsion est étroite, plus l’arche s’étire : les aiguës restent fortes, le son s’amincit.',
      en: 'No harmonic fully vanishes. The narrower the pulse, the wider the arch: high harmonics stay strong, the sound gets thinner.',
    },
    stairs: {
      fr: (n: number) =>
        n === 2
          ? 'Une scie sans ses harmoniques paires : c’est bien un carré. Ici, les deux idées coïncident.'
          : `Une scie privée d’une harmonique sur ${n} : l’onde devient un escalier à ${n} marches, pas une impulsion. Compare à l’oreille avec l’impulsion à ${Math.round(100 / n)} %.`,
      en: (n: number) =>
        n === 2
          ? 'A saw without its even harmonics: that really is a square. Here, the two ideas match.'
          : `A saw missing one harmonic in ${n}: the wave becomes a ${n}-step staircase, not a pulse. Compare by ear with the ${Math.round(100 / n)}% pulse.`,
    },
  };
  const note = $derived(
    holes && step
      ? ui.stairs[lang](step)
      : percent === 50
        ? ui.square[lang]
        : step && step <= COUNT
          ? ui.missing[lang](step)
          : ui.between[lang],
  );

  function sound(): void {
    if (!voice) return;
    if (holes) voice.setHarmonics(holeAmplitudes);
    else voice.setPulse(duty);
  }

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startVoice({ wave: 'square', freq, pulse: duty });
      playing = voice !== null;
      sound();
    }
  }

  function change(): void {
    if (!step) holes = false;
    sound();
  }

  function compare(): void {
    holes = !holes;
    sound();
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="pulse" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="pulse__scope" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="32" x2="300" y2="32" stroke="var(--border)" stroke-width="1"></line>
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"></path>
  </svg>
  <div class="pulse__line">
    <label for={id} class="card__label">{ui.duty[lang]}</label>
    <span class="mono" aria-live="polite">{step ? Math.round(100 / step) : percent} %</span>
  </div>
  <Slider id={id} min={4} max={50} step={1} bind:value={percent} oninput={change} />
  <button class="pulse__compare" class:pulse__compare--on={holes} aria-pressed={holes} disabled={!step} data-ripple onclick={compare}>
    <Icon name="stairs" size={18} stroke={2} />{ui.compare[lang]}
  </button>
  <div class="pulse__chart">
    <div class="pulse__bars" aria-hidden="true">
      {#each bars as amplitude, index (index)}
        <span class="pulse__bar" class:pulse__bar--off={amplitude === 0} style="transform: scaleY({Math.max(amplitude, 0.02)})"></span>
      {/each}
    </div>
    {#if !holes}
      <svg class="pulse__envelope" viewBox="0 0 300 72" preserveAspectRatio="none" aria-hidden="true">
        <path d={envelope} vector-effect="non-scaling-stroke"></path>
      </svg>
    {/if}
  </div>
  <div class="pulse__ranks mono" aria-hidden="true">
    {#each bars as _, index (index)}<span>{(index + 1) % 4 === 0 || index === 0 ? index + 1 : ''}</span>{/each}
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .pulse__scope {
    width: 100%;
    height: 64px;
  }
  .pulse__line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .pulse__compare {
    align-self: flex-start;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background-color var(--dur-base) var(--ease-out),
      color var(--dur-base) var(--ease-out),
      opacity var(--dur-base) var(--ease-out);
  }
  .pulse__compare--on {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .pulse__compare:disabled {
    opacity: 0.4;
  }
  .pulse__chart {
    position: relative;
    height: 72px;
  }
  .pulse__bars {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 100%;
  }
  .pulse__envelope {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .pulse__envelope path {
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 1.5;
    stroke-dasharray: 3 3;
  }
  .pulse__bar {
    flex: 1;
    height: 100%;
    border-radius: 2px 2px 0 0;
    background: var(--signal);
    transform-origin: bottom;
    transition:
      transform var(--dur-base) var(--ease-out),
      background-color var(--dur-base) var(--ease-out);
  }
  .pulse__bar--off {
    background: var(--border);
  }
  .pulse__ranks {
    display: flex;
    gap: 3px;
    color: var(--muted);
    text-align: center;
    font-size: 11px;
  }
  .pulse__ranks span {
    flex: 1;
  }
</style>
