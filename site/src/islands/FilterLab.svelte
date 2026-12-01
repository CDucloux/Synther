<script lang="ts">
  // Labo filtre : dent de scie à 110 Hz (La1 / A2) dans un passe-bas résonant, 2 ou 4 pôles.
  // On voit la réponse du filtre (calculée par le navigateur, celle qu'on entend) et ce qu'elle
  // fait à chaque harmonique ; on entend le même réglage en direct.
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { filterResponse, toDb } from '../lib/filter';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Valeurs de départ. */
    cutoff?: number;
    resonance?: number;
    poles?: 2 | 4;
  }
  let { lang, title, cutoff: startCutoff = 800, resonance: startResonance = 0, poles: startPoles = 4 }: Props = $props();

  const ROOT = 110;
  const LOW = 60;
  const HIGH = 10000;
  const WIDTH = 320;
  const HEIGHT = 150;
  const TOP_DB = 24;
  const BOTTOM_DB = -60;
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `filter-${uid}`;

  /** Curseur de coupure, 0 à 100, réparti en octaves égales de 60 Hz à 10 kHz. */
  let position = $state(Math.round((Math.log(startCutoff / LOW) / Math.log(HIGH / LOW)) * 100));
  let resonance = $state(Math.round(startResonance * 100));
  let poles = $state<2 | 4>(startPoles);
  let ready = $state(false);
  let playing = $state(false);
  let voice: Voice | null = null;

  const cutoff = $derived(Math.round(LOW * Math.pow(HIGH / LOW, position / 100)));
  const settings = $derived({ cutoff, resonance: resonance / 100, poles });

  const x = (freq: number): number => (Math.log10(freq / 20) / Math.log10(20000 / 20)) * WIDTH;
  const y = (db: number): number => ((TOP_DB - Math.max(BOTTOM_DB, Math.min(TOP_DB, db))) / (TOP_DB - BOTTOM_DB)) * HEIGHT;

  const curveFreqs = Array.from({ length: 121 }, (_, index) => 20 * Math.pow(1000, index / 120));
  const harmonics = Array.from({ length: Math.floor(20000 / ROOT) }, (_, index) => index + 1);

  const curve = $derived(ready ? filterResponse(curveFreqs, settings) : null);
  const gains = $derived(ready ? filterResponse(harmonics.map((n) => n * ROOT), settings) : null);
  const curvePath = $derived(
    curve ? curve.map((gain, index) => `${index ? 'L' : 'M'}${x(curveFreqs[index]).toFixed(1)} ${y(toDb(gain)).toFixed(1)}`).join(' ') : '',
  );
  const peak = $derived(curve ? Math.max(...curve.map(toDb)) : 0);
  const below = $derived(harmonics.filter((n) => n * ROOT < cutoff).length);

  const ui = {
    slope: { fr: 'Pente', en: 'Slope' },
    cutoff: { fr: 'Coupure', en: 'Cutoff' },
    resonance: { fr: 'Résonance', en: 'Resonance' },
    poles: {
      2: { fr: '2 pôles · 12 dB', en: '2-pole · 12 dB' },
      4: { fr: '4 pôles · 24 dB', en: '4-pole · 24 dB' },
    },
    pass: {
      fr: (count: number) => `${count} harmonique${count > 1 ? 's' : ''} sous la coupure`,
      en: (count: number) => `${count} harmonic${count > 1 ? 's' : ''} below the cutoff`,
    },
    flat: {
      fr: 'Sans résonance, le filtre ne fait qu’enlever : tout ce qui dépasse la coupure baisse, de plus en plus vite.',
      en: 'With no resonance the filter only removes: everything past the cutoff drops, faster and faster.',
    },
    peak: {
      fr: (db: number) => `Pic de +${db} dB à la coupure : les harmoniques qui y tombent ressortent nettement.`,
      en: (db: number) => `A +${db} dB peak at the cutoff: harmonics that land there clearly stand out.`,
    },
  };
  const note = $derived(peak > 3 ? ui.peak[lang](Math.round(peak)) : ui.flat[lang]);

  $effect(() => {
    voice?.setCutoff(settings.cutoff);
    voice?.setResonance(settings.resonance);
    voice?.setPoles(settings.poles);
  });

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
      return;
    }
    solo.claim();
    voice = startVoice({ wave: 'sawtooth', freq: ROOT, level: 0.1, ...settings });
    playing = voice !== null;
  }

  onMount(() => (ready = true));
  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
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
    {#each [100, 1000, 10000] as mark (mark)}
      <line x1={x(mark)} x2={x(mark)} y1="0" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="2 4" />
      <text x={x(mark)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{mark >= 1000 ? `${mark / 1000} k` : mark}</text>
    {/each}
    {#if gains}
      {#each harmonics as n, index (n)}
        {@const level = toDb(gains[index] / n)}
        {#if level > BOTTOM_DB}
          <line x1={x(n * ROOT)} x2={x(n * ROOT)} y1={HEIGHT} y2={y(level)} stroke="var(--signal)" stroke-width="1.6" />
        {/if}
      {/each}
    {/if}
    <path d={curvePath} fill="none" stroke="var(--ink-2)" stroke-width="1.6" vector-effect="non-scaling-stroke" />
    <line x1={x(cutoff)} x2={x(cutoff)} y1="0" y2={HEIGHT} stroke="var(--accent)" stroke-width="1.4" />
  </svg>
  <div class="seg" role="group" aria-label={ui.slope[lang]} style="--seg-count: 2; --seg-index: {poles === 2 ? 0 : 1}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each [2, 4] as const as value (value)}
      <button class="seg__item" aria-pressed={poles === value} onclick={() => (poles = value)}>{ui.poles[value][lang]}</button>
    {/each}
  </div>
  <div class="control">
    <label for="{id}-cutoff" class="card__label">{ui.cutoff[lang]}</label>
    <input id="{id}-cutoff" class="range" type="range" min="0" max="100" step="1" bind:value={position} />
    <span class="mono control__value" aria-live="polite">{cutoff} Hz</span>
  </div>
  <div class="control">
    <label for="{id}-res" class="card__label">{ui.resonance[lang]}</label>
    <input id="{id}-res" class="range" type="range" min="0" max="100" step="1" bind:value={resonance} />
    <span class="mono control__value">{resonance} %</span>
  </div>
  <p class="data-card__note mono">{ui.pass[lang](below)}</p>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .plot {
    width: 100%;
    height: auto;
    display: block;
  }
  .plot__label {
    font: 500 10px var(--font-mono);
    fill: var(--muted);
  }
  .control {
    display: grid;
    grid-template-columns: 84px 1fr 72px;
    align-items: center;
    gap: var(--space-3);
  }
  .control__value {
    text-align: right;
  }
</style>
