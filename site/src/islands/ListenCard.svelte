<script lang="ts">
  // Carte d'écoute insérée dans une leçon : une ou plusieurs notes à jouer.
  import { onDestroy } from 'svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { noteName, wavePath, type WaveType } from '../lib/waves';

  interface Props {
    lang: Lang;
    label: string;
    wave?: WaveType;
    /** Fréquences proposées, en hertz ; la première est choisie au départ. */
    freqs?: number[];
  }
  let { lang, label, wave = 'sine', freqs = [440] }: Props = $props();

  let freq = $state(freqs[0]);
  let voice: Voice | null = null;
  let playing = $state(false);

  const waveName: Record<WaveType, Record<Lang, string>> = {
    sine: { fr: 'sinus', en: 'sine' },
    triangle: { fr: 'triangle', en: 'triangle' },
    square: { fr: 'carré', en: 'square' },
    sawtooth: { fr: 'dent de scie', en: 'sawtooth' },
  };

  const path = $derived(wavePath(wave, Math.max(1, freq / 110), 96, 40, 160));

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

  function choose(value: number): void {
    freq = value;
    voice?.setFreq(value);
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<div class="listen">
  <div class="listen__main">
    <button class="play" onclick={toggle} aria-label={playing ? t(lang, 'stop') : label}>
      <PlayIcon {playing} />
    </button>
    <div class="listen__text">
      <span class="listen__label">{label}</span>
      <span class="mono" style="color: var(--muted)">{noteName(freq, lang)} · {freq} Hz · {waveName[wave][lang]}</span>
    </div>
    <svg width="96" height="40" viewBox="0 0 96 40" aria-hidden="true">
      <path d={path} fill="none" stroke="var(--signal)" stroke-width="2.2" />
    </svg>
  </div>
  {#if freqs.length > 1}
    <div
      class="seg"
      role="group"
      aria-label={label}
      style="--seg-count: {freqs.length}; --seg-index: {freqs.indexOf(freq)}"
    >
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each freqs as value (value)}
        <button class="seg__item" aria-pressed={value === freq} onclick={() => choose(value)}>
          {noteName(value, lang)} · {value} Hz
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .listen {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: 14px;
    border-radius: var(--radius-lg);
    background: var(--surface-1);
  }
  .listen__main {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .listen__text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .listen__label {
    font-size: 15px;
    line-height: 20px;
    font-weight: 600;
    color: var(--ink);
  }
  .seg__item {
    font-size: 12px;
  }
</style>
