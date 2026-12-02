<script lang="ts">
  // Soustraire des harmoniques : on garde les N premières harmoniques d'une dent de scie (ou d'un carré)
  // et on voit, et entend, la nouvelle forme d'onde. C'est l'exemple de Synth Secrets, partie 1
  // (scie réduite à ses cinq premières harmoniques), en continu : le principe de la synthèse soustractive.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { harmonicAmplitudes, type WaveType } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    freq?: number;
  }
  let { lang, title, freq = 110 }: Props = $props();

  const TOTAL = 32;
  const WAVES: WaveType[] = ['sawtooth', 'square'];
  const WIDTH = 320;
  const HEIGHT = 84;
  const labels: Record<string, Record<Lang, string>> = {
    sawtooth: { fr: 'Dent de scie', en: 'Sawtooth' },
    square: { fr: 'Carré', en: 'Square' },
  };
  const ui = {
    kept: { fr: 'Harmoniques gardées', en: 'Harmonics kept' },
    all: { fr: 'Toutes les harmoniques jusqu’à la 32e : l’onde complète, angles vifs.', en: 'Every harmonic up to the 32nd: the full wave, sharp corners.' },
    five: { fr: 'Les cinq premières : l’exemple de Synth Secrets. Les angles s’arrondissent, le son s’assombrit.', en: 'The first five: the Synth Secrets example. The corners round off, the sound darkens.' },
    one: { fr: 'Plus que la fondamentale : un sinus.', en: 'Only the fundamental left: a sine.' },
    some: { fr: 'Moins d’harmoniques : une autre forme d’onde, un autre son.', en: 'Fewer harmonics: another waveform, another sound.' },
  };

  let wave = $state<WaveType>('sawtooth');
  let kept = $state(TOTAL);
  let playing = $state(false);
  let voice: Voice | null = null;

  const full = $derived(harmonicAmplitudes(wave, TOTAL));
  const amplitudes = $derived(full.map((value, index) => (index < kept ? value : 0)));
  /** Échelle fixe (celle de l'onde complète) : on voit l'onde perdre ses détails sans changer de taille. */
  const scale = $derived(peak(full));
  const path = $derived(waveform(amplitudes, scale));
  const note = $derived(kept >= TOTAL ? ui.all : kept === 5 && wave === 'sawtooth' ? ui.five : kept === 1 ? ui.one : ui.some);

  function sample(values: number[], position: number): number {
    let sum = 0;
    values.forEach((value, index) => {
      if (value) sum += value * Math.sin(2 * Math.PI * (index + 1) * position);
    });
    return sum;
  }

  function peak(values: number[]): number {
    let max = 0;
    for (let step = 0; step < 400; step += 1) max = Math.max(max, Math.abs(sample(values, step / 400)));
    return max || 1;
  }

  /** Deux périodes de la somme des harmoniques. */
  function waveform(values: number[], max: number): string {
    const points: string[] = [];
    for (let step = 0; step <= 240; step += 1) {
      const position = (step / 240) * 2;
      const x = (WIDTH * step) / 240;
      const y = HEIGHT / 2 - ((HEIGHT / 2 - 6) * sample(values, position)) / max;
      points.push(`${step === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return points.join(' ');
  }

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startVoice({ wave, freq, harmonics: amplitudes, level: 0.12 });
      playing = voice !== null;
    }
  }

  $effect(() => {
    const values = amplitudes;
    voice?.setHarmonics(values);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="filter" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label={t(lang, 'wave')} style="--seg-count: {WAVES.length}; --seg-index: {WAVES.indexOf(wave)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each WAVES as type (type)}
      <button class="seg__item" aria-pressed={type === wave} onclick={() => (wave = type)}>{labels[type][lang]}</button>
    {/each}
  </div>
  <svg class="builder__wave" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1="0" y1={HEIGHT / 2} x2={WIDTH} y2={HEIGHT / 2} class="builder__axis" />
    <path d={path} class="builder__line" />
  </svg>
  <div class="builder__bars" aria-hidden="true">
    {#each full as amplitude, index (index)}
      <span
        class="builder__bar"
        class:builder__bar--off={index >= kept}
        style="transform: scaleY({Math.max(amplitude, amplitude ? 0.03 : 0.01)})"
      ></span>
    {/each}
  </div>
  <div class="builder__control">
    <label class="card__label" for="kept-{wave}">{ui.kept[lang]}</label>
    <Slider id="kept-{wave}" min={1} max={TOTAL} step={1} bind:value={kept} />
    <span class="mono builder__count">{kept}</span>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>

<style>
  .builder__wave {
    width: 100%;
    height: auto;
    display: block;
  }
  .builder__axis {
    stroke: var(--border);
    stroke-width: 1;
  }
  .builder__line {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2.2;
    stroke-linejoin: round;
  }
  .builder__bars {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    height: 56px;
  }
  .builder__bar {
    flex: 1;
    height: 100%;
    border-radius: 2px 2px 0 0;
    background: var(--signal);
    transform-origin: bottom;
    transition:
      transform var(--dur-slow) var(--ease-out),
      background-color var(--dur-fast) var(--ease-out),
      opacity var(--dur-fast) var(--ease-out);
  }
  .builder__bar--off {
    background: var(--border);
    opacity: 0.7;
  }
  .builder__control {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-3);
  }
  .builder__count {
    min-width: 24px;
    text-align: right;
  }
</style>
