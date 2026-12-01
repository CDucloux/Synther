<script lang="ts">
  // Spectre comparé : barres des harmoniques (vert, ce que l'on entend) de l'onde choisie,
  // bascule entre deux à quatre ondes, écoute de l'onde choisie.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { harmonicAmplitudes, waveLabels, type WaveType } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    waves?: WaveType[];
    /** Nombre d'harmoniques dessinées. */
    count?: number;
    freq?: number;
  }
  let { lang, title, waves = ['square', 'sawtooth'], count = 8, freq = 110 }: Props = $props();

  let wave = $state<WaveType>(waves[waves.length - 1]);
  let voice: Voice | null = null;
  let playing = $state(false);
  const bars = $derived(harmonicAmplitudes(wave, count));

  const rule: Record<WaveType, Record<Lang, string>> = {
    sine: { fr: 'Une seule composante : la fondamentale.', en: 'A single component: the fundamental.' },
    triangle: {
      fr: 'Harmoniques impaires seulement, amplitude 1/n² : elles s’éteignent vite.',
      en: 'Odd harmonics only, amplitude 1/n²: they fade fast.',
    },
    square: {
      fr: 'Harmoniques impaires seulement, amplitude 1/n.',
      en: 'Odd harmonics only, amplitude 1/n.',
    },
    sawtooth: {
      fr: 'Toutes les harmoniques, amplitude 1/n : d’où le son brillant.',
      en: 'Every harmonic, amplitude 1/n: hence the bright sound.',
    },
  };

  function choose(next: WaveType): void {
    wave = next;
    voice?.setWave(next);
  }

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startVoice({ wave, freq });
      playing = voice !== null;
    }
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="harmonics" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div
    class="seg"
    role="group"
    aria-label={t(lang, 'wave')}
    style="--seg-count: {waves.length}; --seg-index: {waves.indexOf(wave)}"
  >
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each waves as type (type)}
      <button class="seg__item" aria-pressed={type === wave} onclick={() => choose(type)}>{waveLabels[type][lang]}</button>
    {/each}
  </div>
  <div class="spectrum" aria-hidden="true">
    {#each bars as amplitude, index (index)}
      <span class="spectrum__bar" style="transform: scaleY({Math.max(amplitude, 0.015)})"></span>
    {/each}
  </div>
  <div class="spectrum__ranks mono" aria-hidden="true">
    {#each bars as _, index (index)}<span>{index + 1}</span>{/each}
  </div>
  <p class="data-card__note" aria-live="polite">{rule[wave][lang]}</p>
</section>

<style>
  .spectrum {
    display: flex;
    align-items: flex-end;
    gap: var(--space-2);
    height: 96px;
  }
  .spectrum__bar {
    flex: 1;
    height: 100%;
    border-radius: 4px 4px 0 0;
    background: var(--signal);
    transform-origin: bottom;
    transition: transform var(--dur-slow) var(--ease-out);
  }
  .spectrum__ranks {
    display: flex;
    gap: var(--space-2);
    color: var(--muted);
    text-align: center;
  }
  .spectrum__ranks span {
    flex: 1;
  }
</style>
