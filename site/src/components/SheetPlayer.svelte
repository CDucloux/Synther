<script lang="ts">
  // Une fiche son jouée par le moteur du site : bouton de lecture, grille de pas de la fiche (le pas qui
  // sonne en violet). Les réglages à recopier et le lien vers la fiche sont autour, dans `SheetSound.astro`.
  // Fiche en plusieurs couches (deux programmes superposés) : elles jouent ensemble, et un contrôle
  // segmenté permet d'en écouter une seule.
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
    /** Couches de la fiche (une seule le plus souvent), avec leur nom (rôle de la fiche). */
    layers: { name: string; sound: SheetSound }[];
    children?: Snippet;
  }
  let { lang, title, layers, children }: Props = $props();

  const sound = $derived(layers[0].sound);
  let playing = $state(false);
  // Partie jouée (intro, refrain…) quand la fiche en a plusieurs.
  let part = $state(0);
  // Couche écoutée : -1 = toutes ensemble.
  let layer = $state(-1);
  const gridOf = (item: SheetSound): SheetSound['steps'] => (item.parts.length ? item.parts[Math.min(part, item.parts.length - 1)].steps : item.steps);
  const steps = $derived(gridOf(sound));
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
    parts: { fr: 'Partie du morceau', en: 'Part of the song' },
    layers: { fr: 'Couches écoutées', en: 'Layers heard' },
    both: { fr: 'Ensemble', en: 'Together' },
    // Titres des parties écrits en français dans la fiche.
    part: (title: string, lang: Lang): string =>
      lang === 'en' ? ({ Intro: 'Intro', Refrain: 'Chorus', Couplet: 'Verse', Pont: 'Bridge' }[title] ?? title) : title,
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
    const chosen = layer < 0 ? layers : [layers[layer]];
    voice = playSheet(chosen.map((item) => ({ ...($state.snapshot(item.sound) as SheetSound), steps: $state.snapshot(gridOf(item.sound)) })));
    if (!voice) return;
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  /** Changer de partie : la lecture repart sur la nouvelle grille. */
  function choose(index: number): void {
    const wasPlaying = playing;
    halt();
    part = index;
    if (wasPlaying) toggle();
  }

  /** Changer de couche écoutée (-1 = toutes) : la lecture repart avec elle. */
  function listen(index: number): void {
    const wasPlaying = playing;
    halt();
    layer = index;
    if (wasPlaying) toggle();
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
  {#if sound.parts.length}
    <div class="seg sheet-player__parts" role="group" aria-label={ui.parts[lang]} style="--seg-count: {sound.parts.length}; --seg-index: {part}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each sound.parts as item, index (index)}
        <button class="seg__item" aria-pressed={part === index} onclick={() => choose(index)}>{ui.part(item.title, lang)}</button>
      {/each}
    </div>
  {/if}
  {#if layers.length > 1}
    <div class="seg sheet-player__parts" role="group" aria-label={ui.layers[lang]} style="--seg-count: {layers.length + 1}; --seg-index: {layer + 1}">
      <span class="seg__thumb" aria-hidden="true"></span>
      <button class="seg__item" aria-pressed={layer === -1} onclick={() => listen(-1)}>{ui.both[lang]}</button>
      {#each layers as item, index (index)}
        <button class="seg__item" aria-pressed={layer === index} onclick={() => listen(index)}>{item.name}</button>
      {/each}
    </div>
  {/if}
  <PianoRoll {steps} {current} stepsPerBeat={sound.stepsPerBeat} {lang} label={ui.grid[lang]} />
  {@render children?.()}
</section>

<style>
  .sheet-player__parts {
    margin-top: var(--space-2);
  }
  .sheet-player__meta {
    margin: var(--space-2) 0 0;
    font: 500 12px var(--font-mono);
    color: var(--muted);
  }
</style>
