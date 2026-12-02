<script lang="ts">
  // Labo additif (Synth Secrets n° 14) : six sinus aux harmoniques 1 à 6, chacun avec son contour de
  // volume, et un souffle. Une rangée par harmonique montre son contour ; trois façons de les faire
  // évoluer (orgue figé, corde pincée, harmoniques qui enflent). Durée et souffle agissent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { HARMONICS, partialLevel, playAdditive, type AdditiveNote, type AdditiveSettings, type Contour } from '../lib/additive';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    contour?: Contour;
  }
  let { lang, title, contour: startContour = 'pluck' }: Props = $props();

  const CONTOURS: Contour[] = ['organ', 'pluck', 'swell'];
  /** Durée : position 0 à 100 → 0,4 à 4 s, géométrique. */
  const toLength = (position: number): number => 0.4 * Math.pow(10, position / 100);
  const WIDTH = 320;
  const ROW = 22;
  const LABEL = 18;
  const HEIGHT = ROW * HARMONICS;
  const uid = $props.id();
  const id = `additive-${uid}`;

  let contour = $state<Contour>(startContour);
  let lengthPosition = $state(60);
  let noise = $state(0);
  let playing = $state(false);
  let playhead = $state(-1);
  let note: AdditiveNote | null = null;
  let frame = 0;

  const length = $derived(toLength(lengthPosition));
  const settings = $derived<AdditiveSettings>({ contour, length, noise: noise / 100 });
  /** Contour de chaque harmonique, tracé dans sa rangée (la plus haute en haut). */
  const rows = $derived(
    Array.from({ length: HARMONICS }, (_, index) => {
      const n = index + 1;
      const bottom = HEIGHT - index * ROW - 3;
      const levels = Array.from({ length: 81 }, (_, step) => partialLevel(contour, n, (step / 80) * length, length));
      // Chaque rangée à sa propre échelle : on lit la forme du contour, pas le niveau relatif.
      const top = Math.max(...levels, 0.001);
      const points = levels.map((level, step) => [LABEL + (step / 80) * (WIDTH - LABEL), bottom - (level / top) * (ROW - 5)] as [number, number]);
      return { n, bottom, path: linePath(points) };
    }),
  );

  const ui = {
    contours: {
      organ: { fr: 'Orgue', en: 'Organ' },
      pluck: { fr: 'Corde pincée', en: 'Plucked string' },
      swell: { fr: 'Aigus qui enflent', en: 'Swelling highs' },
    },
    length: { fr: 'Durée', en: 'Length' },
    noise: { fr: 'Souffle', en: 'Breath' },
    harmonic: { fr: 'harmonique', en: 'harmonic' },
    note: {
      organ: { fr: 'Chaque harmonique garde son niveau, comme les tirettes d’un orgue : le timbre est riche mais figé.', en: 'Each harmonic keeps its level, like an organ’s drawbars: a rich timbre, but frozen.' },
      pluck: { fr: 'L’harmonique n s’éteint en T / n : brillant à l’attaque, le son s’assombrit en mourant, comme une corde pincée.', en: 'Harmonic n dies away in T / n: bright at the attack, the sound darkens as it dies, like a plucked string.' },
      swell: { fr: 'Les harmoniques 1 et 2 s’éteignent pendant que les suivantes enflent : les aigus dominent en fin de note. Impossible avec un seul filtre.', en: 'Harmonics 1 and 2 die away while the higher ones swell: the highs take over late in the note. Impossible with a single filter.' },
    },
    breath: { fr: ' Le souffle ajoute le bruit qu’on trouve dans les instruments réels.', en: ' The breath adds the noise found in real instruments.' },
  };
  const seconds = (value: number): string => `${value.toFixed(1).replace('.', lang === 'fr' ? ',' : '.')} s`;
  const text = $derived(ui.note[contour][lang] + (noise > 0 ? ui.breath[lang] : ''));

  function halt(): void {
    if (note) note.onEnd = null;
    note?.stop();
    note = null;
    playing = false;
    playhead = -1;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function animate(): void {
    if (!note) return;
    playhead = Math.max(0, note.elapsed());
    frame = requestAnimationFrame(animate);
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    note = playAdditive(settings);
    if (!note) return;
    note.onEnd = () => {
      note = null;
      playing = false;
      playhead = -1;
      cancelAnimationFrame(frame);
    };
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  // Réglage changé pendant que la note sonne : appliqué tout de suite (lire avant de tester la note).
  $effect(() => {
    const next = settings;
    note?.set(next);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="harmonics" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    {#each rows as row (row.n)}
      <line x1={LABEL} x2={WIDTH} y1={row.bottom} y2={row.bottom} stroke="var(--border)" />
      <text x="2" y={row.bottom - 3} class="plot__label">{row.n}</text>
      <path d={row.path} fill="none" stroke="var(--signal)" stroke-width="1.6" stroke-linejoin="round" />
    {/each}
    {#if playhead >= 0 && playhead <= length}
      <line x1={LABEL + (playhead / length) * (WIDTH - LABEL)} x2={LABEL + (playhead / length) * (WIDTH - LABEL)} y1="0" y2={HEIGHT} stroke="var(--ink)" opacity="0.6" />
    {/if}
    <text x={LABEL} y={HEIGHT + 13} class="plot__label">{ui.harmonic[lang]} 1 → 6 · T = {seconds(length)}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {CONTOURS.indexOf(contour)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each CONTOURS as value (value)}
      <button class="seg__item" aria-pressed={contour === value} onclick={() => (contour = value)}>{ui.contours[value][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-length" label={ui.length[lang]} text={seconds(length)} bind:value={lengthPosition} />
    <Knob id="{id}-noise" label={ui.noise[lang]} text="{noise} %" bind:value={noise} />
  </div>
  <p class="data-card__note" aria-live="polite">{text}</p>
</section>
