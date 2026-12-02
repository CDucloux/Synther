<script lang="ts">
  // Labo cuivre (Synth Secrets n° 24 à 27) : le patch de Reid sur une scie. Le tracé montre, pour une note,
  // le volume (monte vite, sans être instantané) et la brillance (le filtre s'ouvre plus lentement, pic
  // puis maintien) ; growl au début, vibrato retardé ensuite. La carte joue une petite phrase détachée.
  // Trois réglages qui cassent le cuivre, d'après Reid. Souffle, growl et vibrato agissent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { GROWL, VIBRATO, contour, playBrass, type BrassFault, type BrassRegister, type BrassSettings, type BrassVoice } from '../lib/brass';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const REGISTERS: BrassRegister[] = ['trumpet', 'trombone', 'tuba'];
  const FAULTS: BrassFault[] = ['none', 'square', 'instant', 'resonance'];
  const WIDTH = 320;
  const HEIGHT = 110;
  const TOP = 14;
  /** Durée tracée : une note tenue, en secondes. */
  const SPAN = 1.6;
  /** Profondeur d'enveloppe de filtre la plus forte (souffle au maximum), pour l'échelle. */
  const MAX_AMOUNT = contour({ register: 'trumpet', breath: 1, growl: false, vibrato: false, fault: 'none' }).amount;
  const uid = $props.id();
  const id = `brass-${uid}`;

  let register = $state<BrassRegister>('trumpet');
  let fault = $state<BrassFault>('none');
  let breath = $state(50);
  let growl = $state(true);
  let vibrato = $state(true);
  let playing = $state(false);
  let playhead = $state(-1);
  let voice: BrassVoice | null = null;
  let frame = 0;

  const settings = $derived<BrassSettings>({ register, breath: breath / 100, growl, vibrato, fault });
  const shape = $derived(contour(settings));
  const x = (time: number): number => (time / SPAN) * WIDTH;
  const y = (level: number): number => HEIGHT - level * (HEIGHT - TOP);

  /** Volume : montée en `attack`, puis maintien. */
  const volume = $derived(
    linePath(Array.from({ length: 81 }, (_, step) => {
      const time = (step / 80) * SPAN;
      return [x(time), y(Math.min(1, time / shape.attack) * 0.92)] as [number, number];
    })),
  );
  /** Brillance : l'enveloppe de filtre (attaque, chute vers le maintien), à l'échelle du souffle le plus fort. */
  const brightness = $derived(
    linePath(Array.from({ length: 161 }, (_, step) => {
      const time = (step / 160) * SPAN;
      const [attack, decay, sustain] = shape.filter;
      const level = time < attack ? time / attack : sustain + (1 - sustain) * Math.exp(-(time - attack) / (decay / 3));
      // Le growl secoue la coupure au début : dessiné en zigzag (symbole, pas la vraie fréquence).
      const shake = growl && time < GROWL.length ? 0.09 * (1 - time / GROWL.length) * (step % 2 ? 1 : -1) : 0;
      return [x(time), y(Math.max(0, (level * shape.amount) / MAX_AMOUNT + shake) * 0.92)] as [number, number];
    })),
  );

  const ui = {
    registers: {
      trumpet: { fr: 'Trompette', en: 'Trumpet' },
      trombone: { fr: 'Trombone', en: 'Trombone' },
      tuba: { fr: 'Tuba', en: 'Tuba' },
    },
    faults: {
      none: { fr: 'Patch de Reid', en: 'Reid’s patch' },
      square: { fr: 'Onde carrée', en: 'Square wave' },
      instant: { fr: 'Attaque sèche', en: 'Instant attack' },
      resonance: { fr: 'Trop de résonance', en: 'Too much resonance' },
    },
    breath: { fr: 'Souffle', en: 'Breath' },
    growl: { fr: 'Growl', en: 'Growl' },
    vibrato: { fr: 'Vibrato', en: 'Vibrato' },
    volume: { fr: 'volume', en: 'loudness' },
    brightness: { fr: 'brillance', en: 'brightness' },
    note: {
      none: { fr: 'Le volume monte vite, le filtre s’ouvre plus lentement : les aigus arrivent après le grave, avec un petit éclat avant de se poser.', en: 'Loudness rises fast, the filter opens more slowly: the highs arrive after the low end, with a small burst before settling.' },
      square: { fr: 'Sans harmoniques paires, le son devient creux : plutôt une clarinette qu’un cuivre.', en: 'Without even harmonics the sound turns hollow: more clarinet than brass.' },
      instant: { fr: 'Tout le spectre arrive d’un coup : plus de « parp », le cuivre devient un orgue ou un synthé.', en: 'The whole spectrum arrives at once: no more “parp”, the brass turns into an organ or a synth.' },
      resonance: { fr: 'Le filtre siffle en s’ouvrant : on entend le synthé, plus l’instrument.', en: 'The filter whistles as it opens: you hear the synth, not the instrument.' },
    },
  };
  const text = $derived(ui.note[fault][lang]);

  function halt(): void {
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    playhead = -1;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function animate(): void {
    if (!voice) return;
    playhead = voice.sinceNote();
    frame = requestAnimationFrame(animate);
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playBrass(settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
      playhead = -1;
      cancelAnimationFrame(frame);
    };
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  // Réglage changé pendant la phrase : appliqué tout de suite (lire avant de tester la voix).
  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  // Changer de registre change les notes : la phrase repart.
  let lastRegister: BrassRegister = 'trumpet';
  $effect(() => {
    const next = register;
    if (next === lastRegister) return;
    lastRegister = next;
    if (playing) {
      halt();
      toggle();
    }
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="saw" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 18}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="var(--border)" />
    {#if vibrato}
      <text x={x(VIBRATO.delay)} y={HEIGHT + 14} class="plot__label">{ui.vibrato[lang]} ≈ {VIBRATO.rate} Hz →</text>
    {/if}
    {#if growl}
      <text x="2" y={HEIGHT + 14} class="plot__label">{ui.growl[lang]}</text>
    {/if}
    <path d={brightness} fill="none" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="4 3" stroke-linejoin="round" opacity="0.8" />
    <path d={volume} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    {#if playhead >= 0 && playhead <= SPAN}
      <line x1={x(playhead)} x2={x(playhead)} y1={TOP - 4} y2={HEIGHT} stroke="var(--ink)" opacity="0.6" />
    {/if}
    <line x1={WIDTH - 150} x2={WIDTH - 136} y1="6" y2="6" stroke="var(--signal)" stroke-width="2.2" />
    <text x={WIDTH - 132} y="10" class="plot__label">{ui.volume[lang]}</text>
    <line x1={WIDTH - 76} x2={WIDTH - 62} y1="6" y2="6" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="4 3" />
    <text x={WIDTH - 58} y="10" class="plot__label">{ui.brightness[lang]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {REGISTERS.indexOf(register)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each REGISTERS as value (value)}
      <button class="seg__item" aria-pressed={register === value} onclick={() => (register = value)}>{ui.registers[value][lang]}</button>
    {/each}
  </div>
  <div class="presets presets--two" role="group">
    {#each FAULTS as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={fault === name} onclick={() => (fault = name)}>{ui.faults[name][lang]}</button>
    {/each}
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={growl} onclick={() => (growl = !growl)}>{ui.growl[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={vibrato} onclick={() => (vibrato = !vibrato)}>{ui.vibrato[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-breath" label={ui.breath[lang]} text="{breath} %" bind:value={breath} />
  </div>
  <p class="data-card__note" aria-live="polite">{text}</p>
</section>
