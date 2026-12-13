<script lang="ts">
  // Labo de l'orgue Hammond : registration (neuf tirettes dessinées), percussion et vitesse de la Leslie.
  // Deux accords plaqués en boucle : la registration et la percussion changent à l'accord suivant,
  // la Leslie accélère ou ralentit tout de suite.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import {
    DRAWBAR_NAMES,
    LESLIE_SPEEDS,
    REGISTRATIONS,
    formatRegistration,
    playHammond,
    type HammondPlayer,
    type HammondSettings,
    type LeslieSpeed,
  } from '../lib/hammond';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 120;
  const SLOT = WIDTH / 9;
  const TOP = 8;
  const UNIT = 11;

  let registration = $state<string>('888000000');
  let percussion = $state(false);
  let leslie = $state<LeslieSpeed>('slow');
  let playing = $state(false);
  let voice: HammondPlayer | null = null;

  const settings = $derived<HammondSettings>({ registration, percussion, leslie });

  const speedNames: Record<LeslieSpeed, { fr: string; en: string }> = {
    off: { fr: 'Arrêtée', en: 'Stopped' },
    slow: { fr: 'Chorale (lent)', en: 'Chorale (slow)' },
    fast: { fr: 'Tremolo (vite)', en: 'Tremolo (fast)' },
  };
  const ui = {
    leslie: { fr: 'Leslie', en: 'Leslie' },
    percussion: { fr: 'Percussion', en: 'Percussion' },
  };
  const note = $derived(
    registration === '008000000'
      ? { fr: 'Le 8\' seul : un sinus, presque une flûte.', en: 'The 8\' alone: a sine, almost a flute.' }
      : registration === '800000000'
        ? { fr: 'Le 16\' seul : un sinus une octave plus bas.', en: 'The 16\' alone: a sine an octave lower.' }
        : { fr: 'Chaque tirette ajoute un sinus : l\'orgue est un synthé additif à neuf harmoniques.', en: 'Each drawbar adds a sine: the organ is an additive synth with nine harmonics.' },
  );

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playHammond(settings);
    if (voice) playing = true;
  }

  // Lire les réglages d'abord : sinon, tant que rien ne joue, l'effet ne s'abonne à rien et ne repart jamais.
  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="stack" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each DRAWBAR_NAMES as name, index (name)}
      {@const level = Number(registration[index])}
      <rect x={index * SLOT + SLOT * 0.25} y={TOP} width={SLOT * 0.5} height={8 * UNIT} rx="3" fill="var(--surface-2)" stroke="var(--border)" />
      <rect x={index * SLOT + SLOT * 0.25} y={TOP} width={SLOT * 0.5} height={Math.max(level * UNIT, 0.01)} rx="3" fill="var(--accent)" />
      <text x={index * SLOT + SLOT / 2} y={HEIGHT - 4} text-anchor="middle" class="plot__label">{name}</text>
    {/each}
  </svg>
  <div class="presets" role="group">
    {#each REGISTRATIONS as option (option)}
      <button class="preset-chip" data-ripple aria-pressed={registration === option} onclick={() => (registration = option)}>{formatRegistration(option)}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.leslie[lang]} style="--seg-count: {LESLIE_SPEEDS.length}; --seg-index: {LESLIE_SPEEDS.indexOf(leslie)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each LESLIE_SPEEDS as option (option)}
      <button class="seg__item" aria-pressed={leslie === option} onclick={() => (leslie = option)}>{speedNames[option][lang]}</button>
    {/each}
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={percussion} onclick={() => (percussion = !percussion)}>{ui.percussion[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
