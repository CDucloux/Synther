<script lang="ts">
  // Une fiche son jouée par le moteur du site : bouton de lecture, grille de pas de la fiche (le pas qui
  // sonne en violet). Les réglages à recopier et le lien vers la fiche sont autour, dans `SheetSound.astro`.
  import { onDestroy, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import PlayIcon from './PlayIcon.svelte';
  import StepStrip from './StepStrip.svelte';
  import { exclusive } from '../lib/audio';
  import { playSheet, type SheetPlayback } from '../lib/sheet-player';
  import type { SheetSound } from '../lib/sheet-sound';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    sound: SheetSound;
    children?: Snippet;
  }
  let { lang, title, sound, children }: Props = $props();

  let playing = $state(false);
  let current = $state(-1);
  let voice: SheetPlayback | null = null;
  let frame = 0;

  const cells = $derived.by(() => {
    const all = sound.steps.flatMap((step) => step.notes);
    const low = Math.min(...all);
    const high = Math.max(...all);
    return sound.steps.map((step) => ({
      pitch: step.notes.length ? (high > low ? (Math.max(...step.notes) - low) / (high - low) : 0.5) : null,
      length: step.length,
    }));
  });

  const ui = {
    grid: { fr: 'La grille de la fiche', en: 'The sheet’s step grid' },
  };

  function animate(): void {
    current = voice?.step ?? -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    current = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playSheet($state.snapshot(sound) as SheetSound);
    if (!voice) return;
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="sheet" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <StepStrip {cells} {current} label={ui.grid[lang]} />
  {@render children?.()}
</section>
