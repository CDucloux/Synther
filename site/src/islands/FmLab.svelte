<script lang="ts">
  // Labo FM (Synth Secrets n° 12 et 13) : porteuse sinus à 220 Hz, modulante sinus au rapport C:M choisi,
  // indice β réglable. Le spectre (calculé par les fonctions de Bessel) montre les bandes à C ± n·M,
  // repliées sous 0 Hz ; la carte dit si le son est harmonique et à quoi il ressemble.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { bandwidth, fmPartials, startFm, type FmSettings, type FmVoice } from '../lib/fm';
  import { logAxis } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'one' | 'two' | 'three' | 'bell';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'one' }: Props = $props();

  const CARRIER = 220;
  const PRESETS: Record<Preset, { ratio: number; index: number; name: string }> = {
    one: { ratio: 1, index: 1.5, name: '1:1' },
    two: { ratio: 2, index: 1.5, name: '1:2' },
    three: { ratio: 3, index: 1.5, name: '1:3' },
    bell: { ratio: 1.41, index: 3, name: '1:1,41' },
  };
  /** Rapport : position 0 à 100 → 0,25 à 4, géométrique ; indice : position 0 à 100 → 0 à 10. */
  const toRatio = (position: number): number => 0.25 * Math.pow(16, position / 100);
  const fromRatio = (ratio: number): number => (Math.log(ratio / 0.25) / Math.log(16)) * 100;

  const WIDTH = 320;
  const HEIGHT = 110;
  const BASE = HEIGHT - 4;
  const LOW = 50;
  const HIGH = 8000;
  const x = logAxis(LOW, HIGH, WIDTH);
  const TICKS = [100, 220, 500, 1000, 2000, 5000];
  const uid = $props.id();
  const id = `fm-${uid}`;

  let preset = $state<Preset | null>(startPreset);
  let ratioPosition = $state(fromRatio(PRESETS[startPreset].ratio));
  let indexPosition = $state(PRESETS[startPreset].index * 10);
  let playing = $state(false);
  let voice: FmVoice | null = null;

  /** Rapport arrondi au centième : les rapports entiers tombent juste. */
  const ratio = $derived(Math.round(toRatio(ratioPosition) * 100) / 100);
  const index = $derived(indexPosition / 10);
  const settings = $derived<FmSettings>({ carrier: CARRIER, ratio, index });
  const partials = $derived(fmPartials(settings));
  const visible = $derived(partials.filter((partial) => partial.freq >= LOW && partial.freq <= HIGH));
  const loudest = $derived(Math.max(...partials.map((partial) => Math.abs(partial.amp)), 0.01));
  const bar = (amp: number): number => BASE - (Math.abs(amp) / loudest) * (BASE - 8);
  const root = $derived.by(() => {
    const freqs = partials.map((partial) => partial.freq).filter((freq) => freq > 1);
    const lowest = Math.min(...freqs);
    for (let divisor = 1; divisor <= 4; divisor += 1) {
      const candidate = lowest / divisor;
      if (candidate < 20) break;
      if (freqs.every((freq) => Math.abs(freq / candidate - Math.round(freq / candidate)) < 0.01)) return candidate;
    }
    return null;
  });

  const ui = {
    ratio: { fr: 'Rapport C:M', en: 'C:M ratio' },
    index: { fr: 'Indice β', en: 'Index β' },
    carrier: { fr: 'porteuse 220 Hz', en: 'carrier 220 Hz' },
    band: { fr: (hz: string, count: number) => `bande utile ≈ ${hz} Hz · ${count} composantes`, en: (hz: string, count: number) => `useful bandwidth ≈ ${hz} Hz · ${count} components` },
    sine: { fr: 'Indice nul : la porteuse seule, un sinus pur.', en: 'Zero index: the carrier alone, a pure sine.' },
    saw: { fr: 'Rapport 1:1 : toutes les harmoniques, comme une scie filtrée. Monte l’indice, le son s’éclaircit.', en: '1:1 ratio: every harmonic, like a filtered saw. Raise the index and the sound brightens.' },
    square: { fr: 'Rapport 1:2 : harmoniques impaires seulement, un son creux comme un carré filtré.', en: '1:2 ratio: odd harmonics only, a hollow sound like a filtered square.' },
    harmonic: {
      fr: (hz: string) => `Harmonique : toutes les composantes sont multiples de ${hz} Hz.`,
      en: (hz: string) => `Harmonic: every component is a multiple of ${hz} Hz.`,
    },
    clang: { fr: 'Rapport non entier : composantes sans fondamentale commune, un son de cloche ou de métal.', en: 'Non-integer ratio: components with no common fundamental, a bell or metal sound.' },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const ratioText = $derived(`1:${decimal(ratio, ratio % 1 ? 2 : 0)}`);
  const note = $derived(
    index === 0
      ? ui.sine[lang]
      : ratio === 1
        ? ui.saw[lang]
        : ratio === 2
          ? ui.square[lang]
          : root !== null
            ? ui.harmonic[lang](Math.round(root).toString())
            : ui.clang[lang],
  );

  function choose(name: Preset): void {
    preset = name;
    ratioPosition = fromRatio(PRESETS[name].ratio);
    indexPosition = PRESETS[name].index * 10;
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
    voice = startFm(settings);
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
    {#each visible as partial (partial.freq)}
      <line
        x1={x(partial.freq)}
        x2={x(partial.freq)}
        y1={BASE}
        y2={bar(partial.amp)}
        stroke="var(--signal)"
        stroke-width={partial.order === 0 ? 4.5 : 2.5}
        stroke-linecap="round"
        opacity={partial.amp < 0 ? 0.55 : 1}
      />
    {/each}
    <text x="4" y="10" class="plot__label">{ui.carrier[lang]}</text>
    <text x="4" y={HEIGHT + 25} class="plot__label">{ui.band[lang](Math.round(bandwidth(settings)).toString(), partials.length)}</text>
  </svg>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{PRESETS[name].name}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-ratio" label={ui.ratio[lang]} text={ratioText} step={0.1} bind:value={ratioPosition} oninput={() => (preset = null)} />
    <Knob id="{id}-index" label={ui.index[lang]} text={decimal(index, 1)} bind:value={indexPosition} oninput={() => (preset = null)} />
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>
