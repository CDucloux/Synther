<script lang="ts">
  // Labo piano de synthé (Synth Secrets n° 42 à 45) : le « H1: Acoustic Piano » du Roland JX10, d'après
  // Reid. Le tracé montre une note : volume (impact puis longue chute, plus courte dans l'aigu) et
  // brillance (plus forte au toucher fort), avec l'éclair de synchro au début. Registre, toucher, coup de
  // synchro et deuxième couche agissent à la note suivante de la phrase.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { pianoShape, playPiano, type PianoRegister, type PianoSettings, type PianoVoice } from '../lib/synth-piano';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const REGISTERS: PianoRegister[] = ['low', 'middle', 'high'];
  const WIDTH = 320;
  const HEIGHT = 110;
  const TOP = 14;
  /** Durée tracée, en secondes. */
  const SPAN = 3;
  const MAX_BRIGHT = pianoShape({ register: 'high', velocity: 1, sweep: false, layer: false }).brightness;
  const uid = $props.id();
  const id = `piano-${uid}`;

  let register = $state<PianoRegister>('middle');
  let velocity = $state(70);
  let sweep = $state(true);
  let layer = $state(true);
  let playing = $state(false);
  let playhead = $state(-1);
  let voice: PianoVoice | null = null;
  let frame = 0;

  const settings = $derived<PianoSettings>({ register, velocity: velocity / 100, sweep, layer });
  const shape = $derived(pianoShape(settings));
  const x = (time: number): number => (time / SPAN) * WIDTH;
  const y = (level: number): number => HEIGHT - level * (HEIGHT - TOP);
  const curve = (peak: number, decay: number): string =>
    linePath(Array.from({ length: 121 }, (_, step) => {
      const time = (step / 120) * SPAN;
      return [x(time), y(peak * Math.exp(-time / (decay / 3)))] as [number, number];
    }));
  /** Volume : chute exponentielle, plus courte dans l'aigu ; hauteur selon le toucher. */
  const volume = $derived(curve(0.3 + 0.62 * (shape.level / 0.25), shape.decay));
  /** Brillance : filtre qui se referme un peu plus vite que le volume. */
  const brightness = $derived(curve((0.92 * shape.brightness) / MAX_BRIGHT, shape.decay * 0.6));

  const ui = {
    registers: {
      low: { fr: 'Grave', en: 'Low' },
      middle: { fr: 'Médium', en: 'Middle' },
      high: { fr: 'Aigu', en: 'High' },
    },
    velocity: { fr: 'Toucher', en: 'Touch' },
    sweep: { fr: 'Coup de synchro', en: 'Sync blip' },
    layer: { fr: 'Deux couches', en: 'Two layers' },
    volume: { fr: 'volume', en: 'loudness' },
    brightness: { fr: 'brillance', en: 'brightness' },
    soft: { fr: 'doux', en: 'soft' },
    hard: { fr: 'fort', en: 'hard' },
    blip: { fr: 'synchro', en: 'sync' },
  };
  const text = $derived.by(() => {
    if (!sweep && !layer) return lang === 'fr' ? 'Un seul patch, sans éclair d’attaque : un orgue qui s’éteint plus qu’un piano.' : 'A single patch with no attack blip: more a dying organ than a piano.';
    if (!sweep) return lang === 'fr' ? 'Sans le balayage de synchro, l’attaque perd son « clunk » : la note commence mollement.' : 'Without the sync sweep, the attack loses its “clunk”: the note starts limply.';
    if (!layer) return lang === 'fr' ? 'Le Piano 1B seul : l’attaque est là, mais le corps du son reste maigre et figé.' : 'Piano 1B alone: the attack is there, but the body of the sound stays thin and static.';
    return lang === 'fr' ? 'Les deux patchs superposés et un peu désaccordés : le 1B donne le coup, le 1A le corps, et leurs harmoniques battent entre elles.' : 'Both patches layered and slightly detuned: 1B gives the strike, 1A the body, and their harmonics beat against each other.';
  });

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
    voice = playPiano(() => settings);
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

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="keys" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 18}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="var(--border)" />
    {#if sweep}
      <path d="M{x(0)} {y(0.98)} l3 -6 l3 10 l3 -8 l3 6" fill="none" stroke="var(--ink)" stroke-width="1.2" />
      <text x="2" y={HEIGHT + 14} class="plot__label">{ui.blip[lang]}</text>
    {/if}
    <path d={brightness} fill="none" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.8" />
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
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={sweep} onclick={() => (sweep = !sweep)}>{ui.sweep[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={layer} onclick={() => (layer = !layer)}>{ui.layer[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-velocity" label={ui.velocity[lang]} text={velocity < 25 ? ui.soft[lang] : velocity > 85 ? ui.hard[lang] : `${velocity} %`} bind:value={velocity} />
  </div>
  <p class="data-card__note" aria-live="polite">{text}</p>
</section>
