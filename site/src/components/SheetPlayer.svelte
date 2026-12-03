<script lang="ts">
  // Une fiche son jouée par le moteur du site : bouton de lecture, grille de pas de la fiche (le pas qui
  // sonne en violet). Les réglages à recopier et le lien vers la fiche sont autour, dans `SheetSound.astro`.
  import { onDestroy, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import PlayIcon from './PlayIcon.svelte';
  import PianoRoll from './PianoRoll.svelte';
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

  const ui = {
    grid: { fr: 'Les notes de la fiche, clavier à gauche', en: 'The sheet’s notes, keyboard on the left' },
    step: {
      fr: { 1: 'un pas = une ronde', 2: 'un pas = une blanche', 4: 'un pas = une noire', 8: 'un pas = une croche', 16: 'un pas = une double croche', 32: 'un pas = une triple croche' },
      en: { 1: 'one step = a whole note', 2: 'one step = a half note', 4: 'one step = a quarter note', 8: 'one step = an eighth note', 16: 'one step = a sixteenth note', 32: 'one step = a 32nd note' },
    } as Record<Lang, Record<number, string>>,
    echo: { fr: 'écho à droite', en: 'echo on the right' },
  };
  const meta = $derived(
    [`${sound.tempo} BPM`, ui.step[lang][sound.stepsPerBeat * 4] ?? '', sound.fx.split ? ui.echo[lang] : '']
      .filter(Boolean)
      .join(' · '),
  );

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
  {#if !sound.demo}<p class="sheet-player__meta">{meta}</p>{/if}
  <PianoRoll steps={sound.steps} {current} stepsPerBeat={sound.stepsPerBeat} {lang} label={ui.grid[lang]} />
  {@render children?.()}
</section>

<style>
  .sheet-player__meta {
    margin: var(--space-2) 0 0;
    font: 500 12px var(--font-mono);
    color: var(--muted);
  }
</style>
