<script lang="ts">
  // Labo granulaire : un enregistrement de quatre notes, découpé en grains. On règle la taille, la densité,
  // la position, la dispersion et la transposition des grains, on voit où ils sont pris. Réglages en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { GRAIN_MODES, SOURCE_SECONDS, playGranular, sourcePeaks, type GrainMode, type GranularPlayer, type GranularSettings } from '../lib/granular';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 90;
  const MID = HEIGHT / 2;
  const BINS = 160;
  const peaks = sourcePeaks(BINS);

  let mode = $state<GrainMode>('frozen');
  let size = $state(60);
  let density = $state(30);
  let position = $state(35);
  let spray = $state(0);
  let pitch = $state(0);
  let speed = $state(25);
  let playing = $state(false);
  let read = $state(0.35);
  let voice: GranularPlayer | null = null;
  let frame = 0;

  const settings = $derived<GranularSettings>({ mode, size, density, position: position / 100, spray: spray / 100, pitch, speed: speed / 100 });

  const bars = peaks.map((peak, index) => ({ x: (index / BINS) * WIDTH, h: Math.max(1, peak * MID * 0.9) }));
  const point = $derived(playing ? read : position / 100);
  const grainWidth = $derived(Math.max(2, (size / 1000 / SOURCE_SECONDS) * WIDTH * 2 ** (pitch / 12)));
  const sprayWidth = $derived((spray / 100) * WIDTH * 0.5);

  const modeNames: Record<GrainMode, { fr: string; en: string }> = {
    source: { fr: 'Original', en: 'Original' },
    frozen: { fr: 'Figé', en: 'Frozen' },
    scan: { fr: 'Avance', en: 'Moving' },
  };
  const ui = {
    size: { fr: 'Taille', en: 'Size' },
    density: { fr: 'Densité', en: 'Density' },
    position: { fr: 'Position', en: 'Position' },
    spray: { fr: 'Dispersion', en: 'Spray' },
    pitch: { fr: 'Hauteur', en: 'Pitch' },
    speed: { fr: 'Vitesse', en: 'Speed' },
    mode: { fr: 'Lecture', en: 'Playback' },
  };
  const note = $derived.by(() => {
    if (mode === 'source') return { fr: 'L’enregistrement tel quel : quatre notes, une demi-seconde chacune.', en: 'The recording as is: four notes, half a second each.' };
    if (size * density < 1000 * 0.6) return { fr: 'Grains courts et espacés : on entend des clics séparés, une pluie de points.', en: 'Short, spaced grains: you hear separate clicks, a rain of dots.' };
    if (spray > 40) return { fr: 'Grains dispersés au hasard : plusieurs notes à la fois, un nuage.', en: 'Grains scattered at random: several notes at once, a cloud.' };
    if (mode === 'frozen') return { fr: 'Les grains se chevauchent au même endroit : le son est figé, il ne s’éteint plus.', en: 'Grains overlap at the same spot: the sound is frozen, it no longer dies away.' };
    return { fr: 'La lecture avance à sa propre vitesse : le temps s’étire, la hauteur ne bouge pas.', en: 'The reading moves at its own speed: time stretches, the pitch stays put.' };
  });

  function animate(): void {
    if (!voice) return;
    read = voice.readPoint;
    frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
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
    voice = playGranular(settings);
    if (!voice) return;
    playing = true;
    animate();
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
    <span class="chip-icon"><Icon name="noise" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each bars as bar, index (index)}
      <line x1={bar.x} x2={bar.x} y1={MID - bar.h} y2={MID + bar.h} stroke="var(--muted)" stroke-width="1.4" />
    {/each}
    {#if mode !== 'source'}
      <rect x={point * WIDTH - sprayWidth / 2} y="2" width={sprayWidth} height={HEIGHT - 4} fill="var(--accent)" opacity="0.15" />
      <rect x={point * WIDTH - grainWidth / 2} y="2" width={grainWidth} height={HEIGHT - 4} fill="none" stroke="var(--signal)" stroke-width="2" />
    {:else}
      <line x1={point * WIDTH} x2={point * WIDTH} y1="2" y2={HEIGHT - 2} stroke="var(--signal)" stroke-width="2" />
    {/if}
  </svg>
  <div class="seg" role="group" aria-label={ui.mode[lang]} style="--seg-count: {GRAIN_MODES.length}; --seg-index: {GRAIN_MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each GRAIN_MODES as option (option)}
      <button class="seg__item" aria-pressed={mode === option} onclick={() => (mode = option)}>{modeNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-size" label={ui.size[lang]} text="{size} ms" min={5} max={250} step={5} bind:value={size} />
    <Knob id="{uid}-density" label={ui.density[lang]} text="{density} /s" min={2} max={120} step={1} bind:value={density} />
    <Knob id="{uid}-position" label={ui.position[lang]} text="{position} %" min={0} max={100} step={1} bind:value={position} />
    <Knob id="{uid}-spray" label={ui.spray[lang]} text="{spray} %" min={0} max={100} step={5} bind:value={spray} />
    <Knob id="{uid}-pitch" label={ui.pitch[lang]} text="{pitch > 0 ? '+' : ''}{pitch} dt" min={-12} max={12} step={1} bind:value={pitch} />
    <Knob id="{uid}-speed" label={ui.speed[lang]} text="{speed} %" min={0} max={100} step={5} disabled={mode !== 'scan'} bind:value={speed} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
