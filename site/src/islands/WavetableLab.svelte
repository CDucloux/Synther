<script lang="ts">
  // Labo de la table d'onde : une période rangée dans N points, lue sans interpolation (marches)
  // ou en ligne droite, et une position qui fond les tables voisines (sinus, triangle, scie, carré).
  // On voit les points de la table, la lecture, et l'onde idéale en pointillé. Réglages à la note suivante.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import {
    WAVE_POINTS,
    WAVE_READS,
    morphTable,
    playWavetable,
    readTable,
    type WavePoints,
    type WaveRead,
    type WavetablePlayer,
    type WavetableSettings,
  } from '../lib/wavetable';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 120;
  const MID = HEIGHT / 2;
  const AMP = 50;
  const SAMPLES = 320;

  let position = $state(0);
  let points = $state<WavePoints>(16);
  let read = $state<WaveRead>('none');
  let playing = $state(false);
  let voice: WavetablePlayer | null = null;

  const settings = $derived<WavetableSettings>({ position: position / 100, points, read });

  /** Une période : l'onde idéale (table de 2048 points), la lecture de la petite table, ses points. */
  const drawing = $derived.by(() => {
    const ideal = morphTable(position / 100, 2048);
    const table = morphTable(position / 100, points);
    const idealPath: [number, number][] = [];
    const readPath: [number, number][] = [];
    for (let index = 0; index <= SAMPLES; index++) {
      const x = (index / SAMPLES) * WIDTH;
      const phase = (index / SAMPLES) * 0.9999;
      idealPath.push([x, MID - readTable(ideal, phase * 2048, 'linear') * AMP]);
      readPath.push([x, MID - readTable(table, phase * points, read) * AMP]);
    }
    const dots = points <= 64 ? Array.from(table, (value, index) => ({ x: (index / points) * WIDTH, y: MID - value * AMP })) : [];
    return { ideal: linePath(idealPath), read: linePath(readPath), dots };
  });

  const tableNames = [
    { fr: 'sinus', en: 'sine' },
    { fr: 'triangle', en: 'triangle' },
    { fr: 'scie', en: 'saw' },
    { fr: 'carré', en: 'square' },
  ];
  const positionText = $derived.by(() => {
    const value = position / 100;
    const low = Math.min(2, Math.floor(value));
    const mix = Math.round((value - low) * 100);
    if (mix === 0) return tableNames[low][lang];
    if (mix === 100) return tableNames[low + 1][lang];
    return `${tableNames[low][lang]} ${100 - mix} · ${mix}`;
  });
  const readNames: Record<WaveRead, { fr: string; en: string }> = {
    none: { fr: 'Sans interpolation', en: 'No interpolation' },
    linear: { fr: 'Linéaire', en: 'Linear' },
  };
  const note = $derived.by(() => {
    if (points === 2048) return { fr: '2048 points : la lecture colle à l’onde idéale, avec ou sans interpolation.', en: '2048 points: the reading matches the ideal wave, with or without interpolation.' };
    if (read === 'none') return { fr: 'Chaque point est tenu jusqu’au suivant : des marches, donc un grain aigu qui n’est pas dans l’onde.', en: 'Each point is held until the next: steps, so a high-pitched grit that is not in the wave.' };
    return { fr: 'Des segments droits entre les points : l’erreur baisse nettement, mais une petite table garde peu d’harmoniques.', en: 'Straight segments between points: the error drops a lot, but a small table holds few harmonics.' };
  });
  const ui = {
    position: { fr: 'Position', en: 'Position' },
    points: { fr: 'Points de la table', en: 'Table points' },
    read: { fr: 'Lecture', en: 'Reading' },
  };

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
    voice = playWavetable(settings);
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
    <span class="chip-icon"><Icon name="table" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={MID} y2={MID} stroke="var(--border)" />
    <path d={drawing.ideal} fill="none" stroke="var(--muted)" stroke-dasharray="3 3" />
    <path d={drawing.read} fill="none" stroke="var(--signal)" stroke-width="2" />
    {#each drawing.dots as dot, index (index)}
      <circle cx={dot.x} cy={dot.y} r="2.6" fill="var(--accent)" />
    {/each}
  </svg>
  <div class="seg" role="group" aria-label={ui.points[lang]} style="--seg-count: {WAVE_POINTS.length}; --seg-index: {WAVE_POINTS.indexOf(points)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each WAVE_POINTS as option (option)}
      <button class="seg__item" aria-pressed={points === option} onclick={() => (points = option)}>{option}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.read[lang]} style="--seg-count: {WAVE_READS.length}; --seg-index: {WAVE_READS.indexOf(read)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each WAVE_READS as option (option)}
      <button class="seg__item" aria-pressed={read === option} onclick={() => (read = option)}>{readNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-position" label={ui.position[lang]} text={positionText} min={0} max={300} step={5} bind:value={position} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
