<script lang="ts">
  // Labo sample and hold (Synth Secrets n° 16) : bruit ou sinus lent à l'entrée, horloge, quantificateur,
  // lissage, vers la hauteur ou le cutoff d'une scie tenue. Le tracé montre l'entrée (gris) et la sortie
  // tenue (vert) sur les derniers coups d'horloge ; pendant la lecture, il défile avec le son.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { NOISE_RATE, inputAt, outputAt, startSampleHold, steadyTicks, type HoldQuantize, type HoldSource, type HoldTarget, type SampleHoldSettings, type SampleHoldVoice } from '../lib/sample-hold';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'karn' | 'notes' | 'arpeggio' | 'shark' | 'drift' | 'sine';
  interface Props {
    lang: Lang;
    title: string;
    preset?: Preset;
  }
  let { lang, title, preset: startPreset = 'karn' }: Props = $props();

  const PRESETS: Record<Preset, SampleHoldSettings> = {
    karn: { source: 'noise', target: 'cutoff', quantize: 'off', rate: 8, slew: 0, depth: 0.9 },
    notes: { source: 'noise', target: 'pitch', quantize: 'semitones', rate: 6, slew: 0, depth: 1 },
    arpeggio: { source: 'noise', target: 'pitch', quantize: 'arpeggio', rate: 8, slew: 0, depth: 1 },
    shark: { source: 'noise', target: 'cutoff', quantize: 'off', rate: 4, slew: 0.09, depth: 0.9 },
    drift: { source: 'noise', target: 'pitch', quantize: 'off', rate: 6, slew: 0.12, depth: 0.03 },
    sine: { source: 'sine', target: 'pitch', quantize: 'semitones', rate: 5, slew: 0, depth: 1 },
  };
  const TARGETS: HoldTarget[] = ['cutoff', 'pitch'];
  const QUANTIZE: HoldQuantize[] = ['off', 'semitones', 'arpeggio'];
  const SOURCES: HoldSource[] = ['noise', 'sine'];
  /** Horloge : position 0 à 100 → 1 à 20 coups par seconde, en progression géométrique. */
  const toRate = (position: number): number => Math.pow(20, position / 100);
  const toPosition = (rate: number): number => (Math.log(rate) / Math.log(20)) * 100;
  /** Lissage : 0 à 100 → 0 à 250 ms. */
  const MAX_SLEW = 0.25;
  /** Coups d'horloge visibles sur le tracé. */
  const SHOWN = 8;
  const WIDTH = 320;
  const HEIGHT = 110;
  const MID = HEIGHT / 2;
  const SWING = MID - 8;
  const uid = $props.id();
  const id = `sh-${uid}`;

  const first = PRESETS[startPreset];
  let preset = $state<Preset | null>(startPreset);
  let source = $state<HoldSource>(first.source);
  let target = $state<HoldTarget>(first.target);
  let quantize = $state<HoldQuantize>(first.quantize);
  let ratePosition = $state(toPosition(first.rate));
  let slewPosition = $state(Math.round((first.slew / MAX_SLEW) * 100));
  let depth = $state(Math.round(first.depth * 100));
  let playing = $state(false);
  let clock = $state(0);
  let voice: SampleHoldVoice | null = null;
  let frame = 0;

  const rate = $derived(toRate(ratePosition));
  const settings = $derived<SampleHoldSettings>({ source, target, quantize, rate, slew: (slewPosition / 100) * MAX_SLEW, depth: depth / 100 });

  /** Fenêtre tracée : les `SHOWN` derniers coups jusqu'à maintenant (ou les premiers, à l'arrêt). */
  const span = $derived(SHOWN / rate);
  const windowEnd = $derived(playing ? clock : span);
  const windowStart = $derived(windowEnd - span);
  const x = (time: number): number => ((time - windowStart) / span) * WIDTH;
  const y = (value: number): number => MID - value * SWING;

  const inputPath = $derived.by(() => {
    const points: [number, number][] = [];
    const step = source === 'noise' ? 1 / NOISE_RATE : span / 160;
    for (let time = Math.floor(windowStart / step) * step; time <= windowEnd + step; time += step) {
      const clamped = Math.min(Math.max(time, windowStart), windowEnd);
      points.push([x(clamped), y(inputAt(source, clamped) * settings.depth)]);
    }
    return linePath(points);
  });
  const ticks = $derived(playing && voice ? voice.ticks.filter((tick) => tick.time >= windowStart - 2 / rate && tick.time <= windowEnd) : steadyTicks(settings, windowStart, windowEnd));
  const outputPath = $derived.by(() => {
    const points: [number, number][] = [];
    for (let index = 0; index <= 200; index++) {
      const time = windowStart + (span * index) / 200;
      const value = outputAt(ticks, settings.slew, time);
      if (value !== null) points.push([x(time), y(value)]);
    }
    return linePath(points);
  });
  const marks = $derived(ticks.filter((tick) => tick.time >= windowStart && tick.time <= windowEnd));

  const ui = {
    sources: { noise: { fr: 'Bruit', en: 'Noise' }, sine: { fr: 'Sinus lent', en: 'Slow sine' } },
    targets: { cutoff: { fr: 'Vers le cutoff', en: 'To the cutoff' }, pitch: { fr: 'Vers la hauteur', en: 'To the pitch' } },
    quantize: { off: { fr: 'Libre', en: 'Free' }, semitones: { fr: 'Demi-tons', en: 'Semitones' }, arpeggio: { fr: 'Accord', en: 'Chord' } },
    presets: {
      karn: { fr: 'Filtre au hasard', en: 'Random filter' },
      notes: { fr: 'Notes au hasard', en: 'Random notes' },
      arpeggio: { fr: 'Arpège au hasard', en: 'Random arpeggio' },
      shark: { fr: 'Dent de requin', en: 'Shark’s tooth' },
      drift: { fr: 'Dérive humaine', en: 'Human drift' },
      sine: { fr: 'Sinus échantillonné', en: 'Sampled sine' },
    },
    rate: { fr: 'Horloge', en: 'Clock' },
    slew: { fr: 'Lissage', en: 'Slew' },
    depth: { fr: 'Profondeur', en: 'Depth' },
    input: { fr: 'entrée', en: 'input' },
    output: { fr: 'sortie tenue', en: 'held output' },
    quantizer: { fr: 'Quantificateur', en: 'Quantiser' },
    notes: {
      cutoff: { fr: 'Le cutoff saute à chaque coup d’horloge : le timbre change au hasard, la note reste la même.', en: 'The cutoff jumps on every clock tick: the tone changes at random, the note stays put.' },
      off: { fr: 'Hauteurs au hasard, entre les notes du clavier : ça sonne faux.', en: 'Random pitches, between the notes of the keyboard: it sounds out of tune.' },
      semitones: { fr: 'Le quantificateur arrondit chaque valeur au demi-ton : de vraies notes, au hasard.', en: 'The quantiser rounds each value to the semitone: real notes, at random.' },
      arpeggio: { fr: 'Seules les notes d’un accord majeur passent : un arpège au hasard, l’effet préféré de Reid.', en: 'Only the notes of a major chord get through: a random arpeggio, Reid’s favourite effect.' },
      drift: { fr: 'À très faible profondeur et lissé, le hasard ne s’entend plus comme des notes : la hauteur vit, comme jouée par un humain.', en: 'At a very low depth and slewed, the randomness no longer sounds like notes: the pitch breathes, as if played by a human.' },
    },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const rateText = $derived(`${decimal(rate, rate < 10 ? 1 : 0)} Hz`);
  const slewText = $derived(`${Math.round(settings.slew * 1000)} ms`);
  const note = $derived(target === 'cutoff' ? ui.notes.cutoff[lang] : settings.depth < 0.1 && quantize === 'off' ? ui.notes.drift[lang] : ui.notes[quantize][lang]);

  function choose(name: Preset): void {
    preset = name;
    const next = PRESETS[name];
    source = next.source;
    target = next.target;
    quantize = next.quantize;
    ratePosition = toPosition(next.rate);
    slewPosition = Math.round((next.slew / MAX_SLEW) * 100);
    depth = Math.round(next.depth * 100);
  }

  function tick(): void {
    clock = voice?.elapsed() ?? 0;
    frame = requestAnimationFrame(tick);
  }

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = startSampleHold(settings);
    playing = voice !== null;
    if (playing) frame = requestAnimationFrame(tick);
  }

  // Réglage changé pendant que le son joue : appliqué au coup d'horloge suivant (lire avant de tester la voix).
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
    <span class="chip-icon"><Icon name="stairs" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={MID} y2={MID} stroke="var(--border)" stroke-dasharray="2 3" />
    {#each marks as mark (mark.time)}
      <line x1={x(mark.time)} x2={x(mark.time)} y1="0" y2={HEIGHT} stroke="var(--border)" />
    {/each}
    <path d={inputPath} fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-linejoin="round" opacity="0.7" />
    <path d={outputPath} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    <text x="4" y={HEIGHT + 13} class="plot__label">{ui.input[lang]}</text>
    <text x={WIDTH - 4} y={HEIGHT + 13} text-anchor="end" class="plot__label">{ui.output[lang]}</text>
  </svg>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SOURCES as value (value)}
      <button class="seg__item" aria-pressed={source === value} onclick={() => ((source = value), (preset = null))}>{ui.sources[value][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {TARGETS.indexOf(target)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each TARGETS as value (value)}
      <button class="seg__item" aria-pressed={target === value} onclick={() => ((target = value), (preset = null))}>{ui.targets[value][lang]}</button>
    {/each}
  </div>
  {#if target === 'pitch'}
    <div class="seg" role="group" aria-label={ui.quantizer[lang]} style="--seg-count: 3; --seg-index: {QUANTIZE.indexOf(quantize)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each QUANTIZE as value (value)}
        <button class="seg__item" aria-pressed={quantize === value} onclick={() => ((quantize = value), (preset = null))}>{ui.quantize[value][lang]}</button>
      {/each}
    </div>
  {/if}
  <div class="knobs">
    <Knob id="{id}-rate" label={ui.rate[lang]} text={rateText} bind:value={ratePosition} step={0.1} oninput={() => (preset = null)} />
    <Knob id="{id}-slew" label={ui.slew[lang]} text={slewText} bind:value={slewPosition} oninput={() => (preset = null)} />
    <Knob id="{id}-depth" label={ui.depth[lang]} text="{depth} %" bind:value={depth} oninput={() => (preset = null)} />
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>
