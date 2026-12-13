<script lang="ts">
  // Labo de la saturation : une source (sinus, scie ou accord) poussée par le drive dans une courbe
  // (douce, dure, asymétrique, repli). On voit deux périodes de sinus avant et après la courbe.
  // Drive et courbe changent tout de suite ; la source change à la note suivante.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import {
    DRIVE_SHAPES,
    DRIVE_SOURCES,
    driveGain,
    driveTransfer,
    playDrive,
    type DrivePlayer,
    type DriveSettings,
    type DriveShape,
    type DriveSource,
  } from '../lib/drive';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 110;
  const MID = HEIGHT / 2;
  const AMP = 44;

  let shape = $state<DriveShape>('soft');
  let source = $state<DriveSource>('sine');
  let drive = $state(30);
  let playing = $state(false);
  let voice: DrivePlayer | null = null;

  const settings = $derived<DriveSettings>({ shape, source, drive: drive / 100 });
  const gain = $derived(driveGain(drive / 100));

  /** Deux périodes de sinus : en pointillé ce qui entre (ramené à la même échelle), en plein ce qui sort. */
  const traces = $derived.by(() => {
    const input: [number, number][] = [];
    const output: [number, number][] = [];
    for (let index = 0; index <= 160; index++) {
      const x = (index / 160) * WIDTH;
      const value = Math.sin((index / 160) * 4 * Math.PI);
      input.push([x, MID - value * AMP * Math.min(1, gain)]);
      output.push([x, MID - driveTransfer(shape, value * gain) * AMP]);
    }
    return { input: linePath(input), output: linePath(output) };
  });

  const shapeNames: Record<DriveShape, { fr: string; en: string }> = {
    soft: { fr: 'Douce', en: 'Soft' },
    hard: { fr: 'Dure', en: 'Hard' },
    asym: { fr: 'Asymétrique', en: 'Asymmetric' },
    fold: { fr: 'Repli', en: 'Fold' },
  };
  const sourceNames: Record<DriveSource, { fr: string; en: string }> = {
    sine: { fr: 'Sinus', en: 'Sine' },
    saw: { fr: 'Scie', en: 'Saw' },
    chord: { fr: 'Accord', en: 'Chord' },
  };
  const notes: Record<DriveShape, { fr: string; en: string }> = {
    soft: { fr: 'Courbe impaire : le sinus s’arrondit en carré, seules des harmoniques impaires apparaissent.', en: 'Odd curve: the sine rounds into a square, only odd harmonics appear.' },
    hard: { fr: 'Les crêtes sont coupées net : plus d’harmoniques aiguës, un son plus agressif.', en: 'The peaks are cut flat: more high harmonics, a harsher sound.' },
    asym: { fr: 'Le haut et le bas ne saturent pas pareil : des harmoniques paires s’ajoutent, l’octave d’abord.', en: 'Top and bottom do not saturate alike: even harmonics join in, the octave first.' },
    fold: { fr: 'Au lieu de plafonner, l’onde se replie : de nouvelles crêtes, un timbre qui change sans cesse avec le drive.', en: 'Instead of levelling off, the wave folds back: new peaks, a tone that keeps changing with the drive.' },
  };
  const ui = {
    shape: { fr: 'Courbe', en: 'Curve' },
    source: { fr: 'Source', en: 'Source' },
    drive: { fr: 'Drive', en: 'Drive' },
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
    voice = playDrive(settings);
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
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={MID} y2={MID} stroke="var(--border)" />
    <path d={traces.input} fill="none" stroke="var(--muted)" stroke-dasharray="3 3" />
    <path d={traces.output} fill="none" stroke="var(--signal)" stroke-width="2" />
  </svg>
  <div class="seg" role="group" aria-label={ui.shape[lang]} style="--seg-count: {DRIVE_SHAPES.length}; --seg-index: {DRIVE_SHAPES.indexOf(shape)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each DRIVE_SHAPES as option (option)}
      <button class="seg__item" aria-pressed={shape === option} onclick={() => (shape = option)}>{shapeNames[option][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.source[lang]} style="--seg-count: {DRIVE_SOURCES.length}; --seg-index: {DRIVE_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each DRIVE_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{sourceNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-drive" label={ui.drive[lang]} text="× {gain.toFixed(1).replace('.', lang === 'fr' ? ',' : '.')}" step={2} bind:value={drive} />
  </div>
  <p class="data-card__note" aria-live="polite">{notes[shape][lang]}</p>
</section>
