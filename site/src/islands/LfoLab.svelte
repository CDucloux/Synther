<script lang="ts">
  // Labo LFO (Synth Secrets n° 10) : une scie tenue, un LFO sinusoïdal dosé par la molette (un VCA),
  // envoyé vers la hauteur, le volume ou la coupure. Le tracé montre le réglage modulé sur deux cycles ;
  // la carte nomme l'effet entendu (vibrato, trémolo, balayage, wah-wah, grognement).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { FULL_DEPTH, filterEffect, startLfo, type LfoSettings, type LfoTarget, type LfoVoice } from '../lib/lfo';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'vibrato' | 'tremolo' | 'sweep' | 'wah' | 'growl';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'vibrato' }: Props = $props();

  /** Vitesse : position 0 à 100 → 0,05 à 20 Hz, en progression géométrique. */
  const LOW = 0.05;
  const HIGH = 20;
  const toRate = (position: number): number => LOW * Math.pow(HIGH / LOW, position / 100);
  const toPosition = (rate: number): number => Math.round((Math.log(rate / LOW) / Math.log(HIGH / LOW)) * 100);

  const PRESETS: Record<Preset, { target: LfoTarget; rate: number; depth: number }> = {
    vibrato: { target: 'pitch', rate: 5, depth: 35 },
    tremolo: { target: 'amp', rate: 5, depth: 70 },
    sweep: { target: 'cutoff', rate: 0.1, depth: 90 },
    wah: { target: 'cutoff', rate: 1.5, depth: 70 },
    growl: { target: 'cutoff', rate: 14, depth: 55 },
  };
  const TARGETS: LfoTarget[] = ['pitch', 'amp', 'cutoff'];
  const WIDTH = 320;
  const HEIGHT = 100;
  const MID = HEIGHT / 2;
  const SWING = MID - 10;
  const uid = $props.id();
  const id = `lfo-${uid}`;

  let preset = $state<Preset | null>(startPreset);
  let target = $state<LfoTarget>(PRESETS[startPreset].target);
  let position = $state(toPosition(PRESETS[startPreset].rate));
  let depth = $state(PRESETS[startPreset].depth);
  let playing = $state(false);
  let phase = $state(0);
  let voice: LfoVoice | null = null;
  let frame = 0;
  let last = 0;

  const rate = $derived(toRate(position));
  const settings = $derived<LfoSettings>({ target, rate, depth: depth / 100 });

  /** Réglage modulé sur deux cycles : -1 à 1 autour du repos (le volume ne fait que descendre). */
  const curve = $derived(
    linePath(
      Array.from({ length: 161 }, (_, index) => {
        const lfo = Math.sin(2 * Math.PI * (index / 80));
        const value = target === 'amp' ? 1 - (depth / 100) * (1 - lfo) : (depth / 100) * lfo;
        return [(index / 160) * WIDTH, MID - value * SWING] as [number, number];
      }),
    ),
  );
  const dot = $derived.by(() => {
    const lfo = Math.sin(2 * Math.PI * phase);
    const value = target === 'amp' ? 1 - (depth / 100) * (1 - lfo) : (depth / 100) * lfo;
    return { x: (phase / 2) * WIDTH, y: MID - value * SWING };
  });

  const ui = {
    targets: {
      pitch: { fr: 'Hauteur', en: 'Pitch' },
      amp: { fr: 'Volume', en: 'Loudness' },
      cutoff: { fr: 'Filtre', en: 'Filter' },
    },
    presets: {
      vibrato: { fr: 'Vibrato', en: 'Vibrato' },
      tremolo: { fr: 'Trémolo', en: 'Tremolo' },
      sweep: { fr: 'Balayage', en: 'Sweep' },
      wah: { fr: 'Wah-wah', en: 'Wah-wah' },
      growl: { fr: 'Grognement', en: 'Growl' },
    },
    rate: { fr: 'Vitesse', en: 'Rate' },
    depth: { fr: 'Molette', en: 'Mod wheel' },
    cycles: { fr: 'deux cycles', en: 'two cycles' },
    scale: {
      pitch: { fr: (value: string) => `hauteur, ±${value} demi-ton`, en: (value: string) => `pitch, ±${value} semitone` },
      amp: { fr: () => 'volume', en: () => 'loudness' },
      cutoff: { fr: (value: string) => `coupure, ±${value} octave`, en: (value: string) => `cutoff, ±${value} octave` },
    },
    effect: {
      pitch: { fr: 'Vibrato : la hauteur monte et descend, le volume ne bouge pas.', en: 'Vibrato: the pitch rises and falls, the loudness stays put.' },
      amp: { fr: 'Trémolo : le volume monte et descend, la hauteur ne bouge pas.', en: 'Tremolo: the loudness rises and falls, the pitch stays put.' },
      sweep: { fr: 'Balayage lent : le timbre s’ouvre et se ferme en plusieurs secondes, idéal pour une ambiance. Reid le situe vers 0,1 Hz.', en: 'Slow sweep: the tone opens and closes over several seconds, ideal for ambient sounds. Reid places it around 0.1 Hz.' },
      wah: { fr: 'Wah-wah : le filtre « parle ». Reid le situe vers 1 à 2 Hz.', en: 'Wah-wah: the filter “talks”. Reid places it around 1 to 2 Hz.' },
      growl: { fr: 'Grognement : le filtre gronde, utile pour un cuivre. Reid le situe vers 10 à 20 Hz.', en: 'Growl: the filter snarls, useful for brass. Reid places it around 10 to 20 Hz.' },
    },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const rateText = $derived(`${decimal(rate, rate < 1 ? 2 : rate < 10 ? 1 : 0)} Hz`);
  const scale = $derived(
    target === 'pitch'
      ? ui.scale.pitch[lang](decimal((depth / 100) * FULL_DEPTH.pitch, 2))
      : target === 'cutoff'
        ? ui.scale.cutoff[lang](decimal((depth / 100) * FULL_DEPTH.cutoff, 1))
        : ui.scale.amp[lang](''),
  );
  const note = $derived(target === 'cutoff' ? ui.effect[filterEffect(rate)][lang] : ui.effect[target][lang]);

  function choose(name: Preset): void {
    preset = name;
    target = PRESETS[name].target;
    position = toPosition(PRESETS[name].rate);
    depth = PRESETS[name].depth;
  }

  function aim(next: LfoTarget): void {
    target = next;
    preset = null;
  }

  function tick(now: number): void {
    // Le point suit le LFO à sa vitesse (deux cycles affichés), même quand on change la vitesse.
    phase = (phase + ((now - last) / 1000) * rate) % 2;
    last = now;
    frame = requestAnimationFrame(tick);
  }

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    phase = 0;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = startLfo(settings);
    playing = voice !== null;
    if (playing) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  // Réglage changé pendant que le son joue : appliqué tout de suite (lire avant de tester la voix).
  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="loop" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={target === 'amp' ? MID - SWING : MID} y2={target === 'amp' ? MID - SWING : MID} stroke="var(--border)" stroke-dasharray="2 3" />
    <line x1={WIDTH / 2} x2={WIDTH / 2} y1="0" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="2 3" />
    <path d={curve} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    {#if playing}
      <circle cx={dot.x} cy={dot.y} r="4.5" fill="var(--accent)" />
    {/if}
    <text x="4" y={HEIGHT + 13} class="plot__label">{scale}</text>
    <text x={WIDTH - 4} y={HEIGHT + 13} text-anchor="end" class="plot__label">{ui.cycles[lang]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {TARGETS.indexOf(target)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each TARGETS as value (value)}
      <button class="seg__item" aria-pressed={target === value} onclick={() => aim(value)}>{ui.targets[value][lang]}</button>
    {/each}
  </div>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-rate" label={ui.rate[lang]} text={rateText} bind:value={position} oninput={() => (preset = null)} />
    <Knob id="{id}-depth" label={ui.depth[lang]} text="{depth} %" bind:value={depth} oninput={() => (preset = null)} />
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>
