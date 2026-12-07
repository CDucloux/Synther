<script lang="ts">
  // Labo échantillonnage (Synth Secrets n° 17) : un sinus de 1 kHz lu par un sample and hold rapide. Le tracé
  // montre le sinus (gris), les échantillons (points) et le sinus que rend un filtre de reconstruction idéal
  // (vert) : le même sous la moitié de la fréquence d'échantillonnage, un alias plus grave au-dessus.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { INPUT_HZ, aliasHz, signalAt, startAlias, type AliasListen, type AliasVoice } from '../lib/aliasing';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  /** Exemples de Reid (10 kHz lus à 50 ; 25 ; 13,33 et 11,11 kHz), divisés par 10. */
  const PRESETS = [5000, 2500, 1333, 1111];
  const LISTENS: AliasListen[] = ['original', 'held', 'rebuilt'];
  /** Fréquence d'échantillonnage : position 0 à 100 → 1 050 à 6 000 Hz, en progression géométrique. */
  const LOW = 1050;
  const HIGH = 6000;
  const toRate = (position: number): number => Math.round(LOW * Math.pow(HIGH / LOW, position / 100));
  const toPosition = (rate: number): number => (Math.log(rate / LOW) / Math.log(HIGH / LOW)) * 100;
  const WIDTH = 320;
  const HEIGHT = 100;
  const MID = HEIGHT / 2;
  const SWING = MID - 8;
  const uid = $props.id();
  const id = `alias-${uid}`;

  let position = $state(toPosition(1333));
  let listen = $state<AliasListen>('rebuilt');
  let playing = $state(false);
  let voice: AliasVoice | null = null;

  const rate = $derived(toRate(position));
  const heard = $derived(aliasHz(rate));
  const folded = $derived(rate < 2 * INPUT_HZ);
  /** Fenêtre tracée : au moins trois cycles du sinus, et au moins un cycle de l'alias (10 ms au plus). */
  const span = $derived(Math.min(0.01, Math.max(0.003, heard > 0 ? 1 / heard : 0.01)));
  const x = (time: number): number => (time / span) * WIDTH;
  const y = (value: number): number => MID - value * SWING;
  const curve = (which: AliasListen): string =>
    linePath(Array.from({ length: 401 }, (_, index) => [x((span * index) / 400), y(signalAt(which, rate, (span * index) / 400))] as [number, number]));
  const inputPath = $derived(curve('original'));
  const rebuiltPath = $derived(curve('rebuilt'));
  const samples = $derived(Array.from({ length: Math.floor(span * rate) + 1 }, (_, index) => index / rate).map((time) => ({ cx: x(time), cy: y(signalAt('original', rate, time)) })));

  const ui = {
    listens: { original: { fr: 'Origine', en: 'Original' }, held: { fr: 'Échantillons', en: 'Samples' }, rebuilt: { fr: 'Reconstruit', en: 'Rebuilt' } },
    rate: { fr: 'Échantillonnage', en: 'Sample rate' },
    nyquist: { fr: 'Moitié (Nyquist)', en: 'Half (Nyquist)' },
    heard: { fr: 'Reconstruit', en: 'Rebuilt' },
    input: { fr: 'sinus de 1 kHz', en: '1 kHz sine' },
    preset: (rate: number) => `${(rate / 1000).toFixed(rate % 1000 === 0 ? 0 : rate % 100 === 0 ? 1 : 2)} kHz`,
    window: (ms: string) => ({ fr: `${ms} ms`, en: `${ms} ms` }),
    ok: { fr: 'Plus de deux échantillons par cycle : le filtre de reconstruction rend le sinus d’origine, sans erreur.', en: 'More than two samples per cycle: the reconstruction filter gives back the original sine, without error.' },
    alias: { fr: 'Moins de deux échantillons par cycle : le 1 kHz se replie sous la moitié de l’échantillonnage. Les points dessinent un sinus plus grave, l’alias, et plus rien ne permet de retrouver l’original.', en: 'Fewer than two samples per cycle: the 1 kHz folds back below half the sample rate. The dots trace a lower sine, the alias, and nothing can bring the original back.' },
  };
  const hz = (value: number): string => `${Math.round(value).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB')} Hz`;
  const spanText = $derived((span * 1000).toFixed(1).replace('.', lang === 'fr' ? ',' : '.'));

  function restart(): void {
    voice?.stop();
    solo.claim();
    voice = startAlias(listen, rate);
    playing = voice !== null;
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
    restart();
  }

  function pick(next: AliasListen): void {
    listen = next;
    if (playing) restart();
  }

  // Fréquence d'échantillonnage changée pendant l'écoute : le signal est recalculé (lire avant de tester).
  let pending: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void rate;
    if (!playing) return;
    clearTimeout(pending);
    pending = setTimeout(restart, 60);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(() => {
    clearTimeout(pending);
    halt();
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="pulse" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={MID} y2={MID} stroke="var(--border)" stroke-dasharray="2 3" />
    <path d={inputPath} fill="none" stroke="var(--muted)" stroke-width="1" opacity="0.6" />
    <path d={rebuiltPath} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    {#each samples as sample, index (index)}
      <circle cx={sample.cx} cy={sample.cy} r="3.2" fill="var(--ink)" />
    {/each}
    <text x="4" y={HEIGHT + 13} class="plot__label">{ui.input[lang]}</text>
    <text x={WIDTH - 4} y={HEIGHT + 13} text-anchor="end" class="plot__label">{ui.window(spanText)[lang]}</text>
  </svg>
  <div class="stats stats--inset" style="--stats-count: 2">
    <div class="stats__item"><span class="stats__value">{hz(rate / 2)}</span><span class="stats__label">{ui.nyquist[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{hz(heard)}</span><span class="stats__label">{ui.heard[lang]}</span></div>
  </div>
  <div class="presets" role="group">
    {#each PRESETS as value (value)}
      <button class="preset-chip" data-ripple aria-pressed={rate === value} onclick={() => (position = toPosition(value))}>{ui.preset(value).replace('.', lang === 'fr' ? ',' : '.')}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {LISTENS.indexOf(listen)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each LISTENS as value (value)}
      <button class="seg__item" aria-pressed={listen === value} onclick={() => pick(value)}>{ui.listens[value][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-rate" label={ui.rate[lang]} text={hz(rate)} bind:value={position} step={0.1} />
  </div>
  <p class="data-card__note" aria-live="polite">{folded ? ui.alias[lang] : ui.ok[lang]}</p>
</section>
