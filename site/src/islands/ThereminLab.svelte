<script lang="ts">
  // Labo thérémine. Deux façons de jouer le même son presque pur : au clavier (phrase de sept notes,
  // glide et vibrato en direct : l'imitation au synthé) et à la main, sur un pavé qui reprend les deux
  // antennes (gauche à droite = hauteur sans paliers, bas en haut = volume). Le tracé montre la hauteur
  // de la phrase dans le temps : marches d'escalier sans glide, courbes liées avec.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import {
    THEREMIN_GLIDE,
    THEREMIN_PHRASE,
    THEREMIN_STEP,
    THEREMIN_VIBRATO,
    playTheremin,
    startHandTheremin,
    type HandTheremin,
    type ThereminPhrase,
    type ThereminSettings,
  } from '../lib/theremin';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 100;
  const SPAN = THEREMIN_PHRASE.length * THEREMIN_STEP;

  let glide = $state(true);
  let vibrato = $state(true);
  let playing = $state(false);
  let touching = $state(false);
  let finger = $state<[number, number] | null>(null);
  let phrase: ThereminPhrase | null = null;
  let hand: HandTheremin | null = null;

  const settings = $derived<ThereminSettings>({ glide, vibrato });

  /** Hauteur de la phrase (demi-tons) dans le temps : glide exponentiel, vibrato sinusoïdal. */
  const pitchPath = $derived.by(() => {
    const semis = THEREMIN_PHRASE.map((freq) => 12 * Math.log2(freq / THEREMIN_PHRASE[0]));
    const low = Math.min(...semis);
    const high = Math.max(...semis);
    const points = Array.from({ length: 421 }, (_, step) => (step / 420) * SPAN);
    let current = semis[0];
    let last = 0;
    return linePath(
      points.map((time) => {
        const target = semis[Math.min(semis.length - 1, Math.floor(time / THEREMIN_STEP))];
        const elapsed = time - last;
        last = time;
        current = glide ? target + (current - target) * Math.exp(-elapsed / (THEREMIN_GLIDE / 3)) : target;
        const wobble = vibrato ? THEREMIN_VIBRATO.depth * Math.sin(2 * Math.PI * THEREMIN_VIBRATO.rate * time) : 0;
        const y = HEIGHT - 10 - ((current + wobble - low) / (high - low)) * (HEIGHT - 20);
        return [(time / SPAN) * WIDTH, y] as [number, number];
      }),
    );
  });

  const ui = {
    glide: { fr: 'Glide', en: 'Glide' },
    vibrato: { fr: 'Vibrato', en: 'Vibrato' },
    pitch: { fr: 'hauteur', en: 'pitch' },
    pad: { fr: 'À la main : la main droite et la main gauche', en: 'By hand: right hand and left hand' },
    padX: { fr: 'hauteur', en: 'pitch' },
    padY: { fr: 'volume', en: 'volume' },
  };
  const note = $derived(
    !glide && !vibrato
      ? { fr: 'Ni glide ni vibrato : des marches d’escalier. C’est un orgue à sinus, plus un thérémine.', en: 'No glide, no vibrato: a staircase. It is a sine organ, not a theremin any more.' }
      : !glide
        ? { fr: 'Vibrato sans glide : la voix tremble, mais la hauteur saute de touche en touche.', en: 'Vibrato without glide: the voice trembles, but the pitch jumps from key to key.' }
        : !vibrato
          ? { fr: 'Glide sans vibrato : les notes se lient, mais la voix reste droite, presque une sirène.', en: 'Glide without vibrato: the notes connect, but the voice stays straight, almost a siren.' }
          : { fr: 'Glide et vibrato : la hauteur glisse d’une note à l’autre et tremble. Puis joue-le à la main, sans clavier.', en: 'Glide and vibrato: the pitch slides from note to note and trembles. Then play it by hand, without a keyboard.' },
  );

  function stopPhrase(): void {
    if (phrase) phrase.onEnd = null;
    phrase?.stop();
    phrase = null;
    playing = false;
  }

  function halt(): void {
    stopPhrase();
    hand?.stop();
    hand = null;
    touching = false;
    finger = null;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    halt();
    solo.claim();
    phrase = playTheremin(settings);
    if (!phrase) return;
    phrase.onEnd = () => {
      phrase = null;
      playing = false;
    };
    playing = true;
  }

  function place(event: PointerEvent): [number, number] {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return [Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), Math.max(0, Math.min(1, 1 - (event.clientY - box.top) / box.height))];
  }

  function press(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    stopPhrase();
    if (!hand) {
      solo.claim();
      hand = startHandTheremin(vibrato);
    }
    touching = true;
    move(event);
  }

  function move(event: PointerEvent): void {
    if (!touching) return;
    finger = place(event);
    hand?.play(finger[0], finger[1]);
  }

  function lift(): void {
    touching = false;
    finger = null;
    hand?.lift();
  }

  $effect(() => {
    const next = settings;
    phrase?.set(next);
    hand?.setVibrato(next.vibrato);
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each THEREMIN_PHRASE as _, index}
      <line x1={(index * THEREMIN_STEP * WIDTH) / SPAN} x2={(index * THEREMIN_STEP * WIDTH) / SPAN} y1="4" y2={HEIGHT - 4} stroke="var(--border)" stroke-dasharray="3 3" />
    {/each}
    <path d={pitchPath} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    <text x={WIDTH - 2} y={HEIGHT - 2} text-anchor="end" class="plot__label">{ui.pitch[lang]}</text>
  </svg>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={glide} onclick={() => (glide = !glide)}>{ui.glide[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={vibrato} onclick={() => (vibrato = !vibrato)}>{ui.vibrato[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
  <span class="hand-pad__label">{ui.pad[lang]}</span>
  <div
    class="hand-pad"
    class:hand-pad--on={touching}
    role="application"
    aria-label={ui.pad[lang]}
    onpointerdown={press}
    onpointermove={move}
    onpointerup={lift}
    onpointercancel={lift}
  >
    <span class="hand-pad__axis hand-pad__axis--x">{ui.padX[lang]} →</span>
    <span class="hand-pad__axis hand-pad__axis--y">{ui.padY[lang]} ↑</span>
    {#if finger}
      <span class="hand-pad__finger" style="left: {finger[0] * 100}%; top: {(1 - finger[1]) * 100}%"></span>
    {/if}
  </div>
</section>
