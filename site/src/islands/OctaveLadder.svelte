<script lang="ts">
  // Échelle d'octaves : une marche par fréquence, barre proportionnelle, écoute de chaque marche.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { noteName, type WaveType } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    /** Fréquences des marches, de la plus grave à la plus aiguë, en hertz. */
    freqs?: number[];
    wave?: WaveType;
    /** Mention à droite du titre (ex. « ×2 à chaque marche »). */
    badge?: string;
  }
  let { lang, title, freqs = [110, 220, 440], wave = 'sine', badge }: Props = $props();

  let playing = $state<number | null>(null);
  let voice: Voice | null = null;
  const top = $derived(Math.max(...freqs));

  function toggle(freq: number): void {
    const wasPlaying = playing === freq;
    voice?.stop();
    voice = null;
    playing = null;
    if (wasPlaying) return;
    solo.claim();
    voice = startVoice({ wave, freq });
    playing = voice ? freq : null;
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = null;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="octave" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    {#if badge}<span class="data-card__badge mono">{badge}</span>{/if}
  </header>
  <ol class="ladder">
    {#each freqs as freq (freq)}
      {@const label = `${noteName(freq, lang)} · ${freq} Hz`}
      <li class="ladder__step">
        <button
          class="play play--small"
          class:play--idle={playing !== freq}
          aria-label={playing === freq ? t(lang, 'stop') : `${t(lang, 'listen')} ${label}`}
          aria-pressed={playing === freq}
          onclick={() => toggle(freq)}
        >
          <PlayIcon playing={playing === freq} size={15} />
        </button>
        <div class="ladder__body">
          <span class="mono" class:ladder__label--on={playing === freq}>{label}</span>
          <div class="ladder__track"><div class="ladder__fill" style="transform: scaleX({freq / top})"></div></div>
        </div>
      </li>
    {/each}
  </ol>
</section>

<style>
  .ladder {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .ladder__step {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .ladder__body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--ink-2);
  }
  .ladder__label--on {
    color: var(--ink);
  }
  .ladder__track {
    height: 8px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    overflow: hidden;
  }
  .ladder__fill {
    height: 100%;
    border-radius: var(--radius-pill);
    background: var(--accent);
    transform-origin: left;
  }
</style>
