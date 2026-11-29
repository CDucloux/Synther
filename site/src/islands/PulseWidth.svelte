<script lang="ts">
  // Largeur d'impulsion : curseur du rapport cyclique, tracé de l'onde, harmoniques, écoute.
  // Le texte dit quelles harmoniques disparaissent (k × rapport entier, d'après Puckette, ch. 10).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { pulseAmplitudes, pulsePath } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    freq?: number;
  }
  let { lang, title, freq = 110 }: Props = $props();

  const COUNT = 12;
  let percent = $state(50);
  let voice: Voice | null = null;
  let playing = $state(false);
  const id = `pulse-${Math.random().toString(36).slice(2, 8)}`;

  const duty = $derived(percent / 100);
  const bars = $derived(pulseAmplitudes(duty, COUNT));
  const path = $derived(pulsePath(duty, 3, 300, 64));
  const step = $derived(Number.isInteger(100 / percent) ? 100 / percent : null);

  const ui = {
    duty: { fr: 'Rapport cyclique', en: 'Duty cycle' },
    square: {
      fr: 'À 50 %, c’est un carré : les harmoniques paires (2, 4, 6…) disparaissent.',
      en: 'At 50%, it is a square: the even harmonics (2, 4, 6…) vanish.',
    },
    missing: {
      fr: (n: number) => `Les harmoniques ${n}, ${2 * n}, ${3 * n}… disparaissent : chaque ${n}e manque.`,
      en: (n: number) => `Harmonics ${n}, ${2 * n}, ${3 * n}… vanish: every ${n}th is missing.`,
    },
    between: {
      fr: 'Aucune harmonique ne disparaît tout à fait. Plus l’impulsion est étroite, plus les aiguës restent fortes : le son s’amincit.',
      en: 'No harmonic fully vanishes. The narrower the pulse, the stronger the high harmonics stay: the sound gets thinner.',
    },
  };
  const note = $derived(
    percent === 50 ? ui.square[lang] : step && step <= COUNT ? ui.missing[lang](step) : ui.between[lang],
  );

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      voice = startVoice({ wave: 'square', freq, pulse: duty });
      playing = voice !== null;
    }
  }

  function change(): void {
    voice?.setPulse(duty);
  }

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
    <span class="mono" aria-live="polite">{percent} %</span>
  </div>
  <input id={id} class="range" type="range" min="5" max="50" step="1" bind:value={percent} oninput={change} />
  <div class="pulse__bars" aria-hidden="true">
    {#each bars as amplitude, index (index)}
      <span class="pulse__bar" class:pulse__bar--off={amplitude === 0} style="transform: scaleY({Math.max(amplitude, 0.02)})"></span>
    {/each}
  </div>
  <div class="pulse__ranks mono" aria-hidden="true">
    {#each bars as _, index (index)}<span>{index + 1}</span>{/each}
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
  .pulse__bars {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    height: 72px;
  }
  .pulse__bar {
    flex: 1;
    height: 100%;
    border-radius: 3px 3px 0 0;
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
    gap: 6px;
    color: var(--muted);
    text-align: center;
  }
  .pulse__ranks span {
    flex: 1;
  }
</style>
