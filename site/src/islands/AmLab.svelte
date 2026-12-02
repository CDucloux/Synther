<script lang="ts">
  // Labo AM et modulateur en anneau (Synth Secrets n° 11) : une porteuse sinus dans un VCA, une
  // modulante sinus à fréquence audio sur son gain. Le spectre montre ce qui sort : la porteuse (en AM),
  // la somme et la différence ; la modulante, elle, disparaît. La carte dit si le son reste harmonique.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { amPartials, commonRoot, startAm, type AmSettings, type AmVoice } from '../lib/am';
  import { logAxis } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'octave' | 'fifth' | 'clang';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'fifth' }: Props = $props();

  // Les trois cas de Reid, modulante fixe à 100 Hz.
  const PRESETS: Record<Preset, number> = { octave: 100, fifth: 200, clang: 371 };
  const MODULATOR = 100;
  /** Porteuse : position 0 à 100 → 50 à 800 Hz ; modulante : 20 à 800 Hz (échelles géométriques). */
  const toCarrier = (position: number): number => 50 * Math.pow(16, position / 100);
  const fromCarrier = (hz: number): number => (Math.log(hz / 50) / Math.log(16)) * 100;
  const toModulator = (position: number): number => 20 * Math.pow(40, position / 100);
  const fromModulator = (hz: number): number => (Math.log(hz / 20) / Math.log(40)) * 100;

  const WIDTH = 320;
  const HEIGHT = 110;
  const BASE = HEIGHT - 4;
  const LOW = 20;
  const HIGH = 2000;
  const x = logAxis(LOW, HIGH, WIDTH);
  const TICKS = [50, 100, 200, 500, 1000];
  const uid = $props.id();
  const id = `am-${uid}`;

  let preset = $state<Preset | null>(startPreset);
  let carrierPosition = $state(fromCarrier(PRESETS[startPreset]));
  let modulatorPosition = $state(fromModulator(MODULATOR));
  let depth = $state(100);
  let ring = $state(false);
  let tracking = $state(false);
  let ratio = 1;
  let playing = $state(false);
  let voice: AmVoice | null = null;

  const carrier = $derived(toCarrier(carrierPosition));
  const modulator = $derived(toModulator(modulatorPosition));
  const settings = $derived<AmSettings>({ carrier, modulator, depth: depth / 100, ring });
  const partials = $derived(amPartials(settings));
  const root = $derived(commonRoot(partials));
  const offset = $derived(partials.some((partial) => partial.freq < 1));
  const bar = (amp: number): number => BASE - amp * (BASE - 16);

  const ui = {
    modes: { am: { fr: 'AM', en: 'AM' }, ring: { fr: 'Anneau', en: 'Ring' } },
    tracking: { fr: 'Suit la porteuse', en: 'Tracks the carrier' },
    presets: {
      octave: { fr: '100 Hz', en: '100 Hz' },
      fifth: { fr: '200 Hz', en: '200 Hz' },
      clang: { fr: '371 Hz', en: '371 Hz' },
    },
    carrier: { fr: 'Porteuse', en: 'Carrier' },
    modulator: { fr: 'Modulante', en: 'Modulator' },
    depth: { fr: 'Profondeur', en: 'Depth' },
    absent: { fr: 'modulante (absente)', en: 'modulator (absent)' },
    offset: { fr: '+ décalage continu à 0 Hz', en: '+ DC offset at 0 Hz' },
    harmonic: {
      fr: (hz: string) => `Harmonique : tout est multiple de ${hz} Hz, le son reste « musical ».`,
      en: (hz: string) => `Harmonic: everything is a multiple of ${hz} Hz, the sound stays “musical”.`,
    },
    clang: {
      fr: 'Inharmonique : aucune fondamentale commune, le son devient métallique, discordant.',
      en: 'Inharmonic: no common fundamental, the sound turns metallic and clangorous.',
    },
    shares: {
      fr: (diff: string, sum: string) => `différence ${diff} % · somme ${sum} % de la porteuse`,
      en: (diff: string, sum: string) => `difference ${diff} % · sum ${sum} % of the carrier`,
    },
  };
  const hz = (value: number): string => Math.round(value).toString();
  const shares = $derived(ui.shares[lang](hz((Math.abs(carrier - modulator) / carrier) * 100), hz(((carrier + modulator) / carrier) * 100)));
  const verdict = $derived(root !== null ? ui.harmonic[lang](hz(root)) : ui.clang[lang]);

  function choose(name: Preset): void {
    preset = name;
    tracking = false;
    carrierPosition = fromCarrier(PRESETS[name]);
    modulatorPosition = fromModulator(MODULATOR);
  }

  function moveCarrier(): void {
    preset = null;
    if (tracking) modulatorPosition = fromModulator(Math.min(800, Math.max(20, carrier * ratio)));
  }

  function moveModulator(): void {
    preset = null;
    ratio = modulator / carrier;
  }

  function track(): void {
    tracking = !tracking;
    ratio = modulator / carrier;
  }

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
    voice = startAm(settings);
    playing = voice !== null;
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
    <span class="chip-icon"><Icon name="harmonics" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 28}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={BASE} y2={BASE} stroke="var(--border)" />
    {#each TICKS as tick (tick)}
      <text x={x(tick)} y={HEIGHT + 12} text-anchor="middle" class="plot__label">{tick >= 1000 ? `${tick / 1000} k` : tick}</text>
    {/each}
    <line x1={x(modulator)} x2={x(modulator)} y1={BASE} y2={bar(depth / 100)} stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="3 3" />
    {#each partials.filter((partial) => partial.freq >= LOW) as partial (partial.kind)}
      <line x1={x(partial.freq)} x2={x(partial.freq)} y1={BASE} y2={bar(partial.amp)} stroke="var(--signal)" stroke-width="3" stroke-linecap="round" />
      <text x={x(partial.freq)} y={bar(partial.amp) - 5} text-anchor="middle" class="plot__label">{hz(partial.freq)}</text>
    {/each}
    <text x="4" y={HEIGHT + 25} class="plot__label">{offset ? ui.offset[lang] : shares}</text>
    <text x="4" y="10" class="plot__label">- - {ui.absent[lang]}</text>
  </svg>
  <div class="row-controls">
    <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {ring ? 1 : 0}">
      <span class="seg__thumb" aria-hidden="true"></span>
      <button class="seg__item" aria-pressed={!ring} onclick={() => (ring = false)}>{ui.modes.am[lang]}</button>
      <button class="seg__item" aria-pressed={ring} onclick={() => (ring = true)}>{ui.modes.ring[lang]}</button>
    </div>
    <button class="seg__item toggle-pill" aria-pressed={tracking} onclick={track}>{ui.tracking[lang]}</button>
  </div>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-carrier" label={ui.carrier[lang]} text="{hz(carrier)} Hz" step={0.1} bind:value={carrierPosition} oninput={moveCarrier} />
    <Knob id="{id}-modulator" label={ui.modulator[lang]} text="{hz(modulator)} Hz" step={0.1} bind:value={modulatorPosition} oninput={moveModulator} />
    <Knob id="{id}-depth" label={ui.depth[lang]} text="{depth} %" bind:value={depth} />
  </div>
  <p class="data-card__note" aria-live="polite">{verdict}</p>
</section>
