<script lang="ts">
  // Carte « égaliseur d'ampli » : Mi, Mi, La, Mi à vide en boucle, à travers les bandes du SVT-7PRO (manuel
  // Ampeg) : BASS à 40 Hz, MIDRANGE à 220, 450, 800, 1 600 ou 3 000 Hz, TREBLE à 4 kHz, ULTRA LO et ULTRA HI.
  // La courbe est calculée par les filtres du navigateur ; tout réglage s'entend tout de suite.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { EQ_RANGE, eqCurve, MID_FREQS, startToneLoop, type EqSettings, type ToneLoop } from '../lib/bass-tone';
  import { t, type Lang } from '../lib/i18n';
  import { dbAxis, linePath, logAxis } from '../lib/plot';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const uid = $props.id();
  const id = `eq-${uid}`;
  const WIDTH = 320;
  const HEIGHT = 110;
  const x = logAxis(25, 10000, WIDTH);
  const y = dbAxis(18, -24, HEIGHT);
  const FREQS = Array.from({ length: 80 }, (_, index) => 25 * Math.pow(400, index / 79));

  let bass = $state(0);
  let mid = $state(0);
  let midIndex = $state(2);
  let treble = $state(0);
  let ultraLo = $state(false);
  let ultraHi = $state(false);
  let playing = $state(false);
  let curve = $state<number[]>(FREQS.map(() => 0));
  let loop: ToneLoop | null = null;

  const settings = $derived<EqSettings>({ bass, mid, midFreq: MID_FREQS[midIndex], treble, ultraLo, ultraHi });
  const path = $derived(linePath(FREQS.map((freq, index) => [x(freq), y(Math.max(-24, Math.min(18, curve[index])))])));

  $effect(() => {
    const next = settings;
    curve = eqCurve(next, FREQS);
    loop?.setEq(next);
  });

  const PRESETS: { key: string; fr: string; en: string; set: EqSettings }[] = [
    { key: 'flat', fr: 'À plat', en: 'Flat', set: { bass: 0, mid: 0, midFreq: 800, treble: 0, ultraLo: false, ultraHi: false } },
    { key: 'scoop', fr: 'Médiums creusés', en: 'Scooped mids', set: { bass: 0, mid: 0, midFreq: 800, treble: 0, ultraLo: true, ultraHi: false } },
    { key: 'cut', fr: 'Qui perce', en: 'Cuts through', set: { bass: 0, mid: 8, midFreq: 800, treble: 0, ultraLo: false, ultraHi: false } },
    { key: 'boom', fr: 'Trop de grave', en: 'Too much low end', set: { bass: 12, mid: -6, midFreq: 450, treble: -10, ultraLo: false, ultraHi: false } },
  ];

  function apply(set: EqSettings): void {
    bass = set.bass;
    mid = set.mid;
    midIndex = MID_FREQS.indexOf(set.midFreq);
    treble = set.treble;
    ultraLo = set.ultraLo;
    ultraHi = set.ultraHi;
  }

  const same = (set: EqSettings): boolean =>
    set.bass === bass && set.mid === mid && set.midFreq === MID_FREQS[midIndex] && set.treble === treble && set.ultraLo === ultraLo && set.ultraHi === ultraHi;

  const db = (value: number): string => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)} dB`;
  const hz = (value: number): string => (value >= 1000 ? `${(value / 1000).toLocaleString(lang)} kHz` : `${value} Hz`);

  function halt(): void {
    loop?.stop();
    loop = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    loop = startToneLoop(() => ({ pickup: 152, pluck: 120 }), true);
    loop?.setEq(settings);
    playing = loop !== null;
  }

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="filter" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--border)" />
    {#each [40, 100, 250, 500, 1000, 4000, 8000] as freq (freq)}
      <line x1={x(freq)} x2={x(freq)} y1="0" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="2 3" />
      <text x={x(freq)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{freq >= 1000 ? `${freq / 1000}k` : freq}</text>
    {/each}
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2" />
  </svg>
  <div class="presets" role="group">
    {#each PRESETS as preset (preset.key)}
      <button class="preset-chip" data-ripple aria-pressed={same(preset.set)} onclick={() => apply(preset.set)}>{preset[lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-bass" label="BASS" text={db(bass)} min={EQ_RANGE.bass[0]} max={EQ_RANGE.bass[1]} bind:value={bass} />
    <Knob id="{id}-mid" label="MIDRANGE" text={db(mid)} min={EQ_RANGE.mid[0]} max={EQ_RANGE.mid[1]} bind:value={mid} />
    <Knob id="{id}-freq" label="FREQUENCY" text={hz(MID_FREQS[midIndex])} min={0} max={4} bind:value={midIndex} />
    <Knob id="{id}-treble" label="TREBLE" text={db(treble)} min={EQ_RANGE.treble[0]} max={EQ_RANGE.treble[1]} bind:value={treble} />
  </div>
  <div class="presets" role="group">
    <button class="preset-chip" data-ripple aria-pressed={ultraLo} onclick={() => (ultraLo = !ultraLo)}>ULTRA LO</button>
    <button class="preset-chip" data-ripple aria-pressed={ultraHi} onclick={() => (ultraHi = !ultraHi)}>ULTRA HI</button>
  </div>
</section>
