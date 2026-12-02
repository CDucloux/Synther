<script lang="ts">
  // Labo résonance (Synth Secrets n° 6) : dent de scie à 110 Hz (La1 / A2) dans l'échelle de Moog du
  // moteur, en passe-bas 4 pôles, passe-haut 2 pôles ou passe-bande 4 pôles (sorties des étages mêlées,
  // comme sur le Messenger). Résonance jusqu'à l'auto-oscillation, balayage de la coupure, entrée coupée
  // pour entendre le filtre siffler seul. La courbe est celle du circuit qu'on entend (`lib/filter.ts`).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive, startVoice, type Voice } from '../lib/audio';
  import { filterResponse, toDb, type FilterMode } from '../lib/filter';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Valeurs de départ. */
    cutoff?: number;
    resonance?: number;
    mode?: FilterMode;
  }
  let { lang, title, cutoff: startCutoff = 800, resonance: startResonance = 0, mode: startMode = 'lowpass' }: Props = $props();

  const ROOT = 110;
  const LOW = 60;
  const HIGH = 10000;
  const WIDTH = 320;
  const HEIGHT = 150;
  const TOP_DB = 30;
  const BOTTOM_DB = -60;
  /** Balayage : de 150 Hz à 4 kHz et retour, en 6 secondes. */
  const SWEEP_LOW = 150;
  const SWEEP_HIGH = 4000;
  const SWEEP_SECONDS = 6;
  const MODES: FilterMode[] = ['lowpass', 'highpass', 'bandpass'];
  const uid = $props.id();
  const id = `filter-${uid}`;

  const toPosition = (freq: number): number => (Math.log(freq / LOW) / Math.log(HIGH / LOW)) * 100;
  /** Curseur de coupure, 0 à 100, réparti en octaves égales de 60 Hz à 10 kHz. */
  let position = $state(Math.round(toPosition(startCutoff)));
  /** Résonance en % : 100 = début de l'auto-oscillation, jusqu'à 110. */
  let resonance = $state(Math.round(startResonance * 100));
  let mode = $state<FilterMode>(startMode);
  let input = $state(true);
  let sweeping = $state(false);
  let playing = $state(false);
  let voice: Voice | null = null;
  let frame = 0;

  const cutoff = $derived(Math.round(LOW * Math.pow(HIGH / LOW, position / 100)));
  const oscillating = $derived(resonance >= 100);
  const settings = $derived({ cutoff, resonance: resonance / 100, poles: 4 as const, mode });
  /** La formule linéaire diverge à 100 % : on dessine la courbe juste avant. */
  const drawn = $derived({ ...settings, resonance: Math.min(settings.resonance, 0.985) });

  const x = (freq: number): number => (Math.log10(freq / 20) / Math.log10(20000 / 20)) * WIDTH;
  const y = (db: number): number => ((TOP_DB - Math.max(BOTTOM_DB, Math.min(TOP_DB, db))) / (TOP_DB - BOTTOM_DB)) * HEIGHT;

  const curveFreqs = Array.from({ length: 161 }, (_, index) => 20 * Math.pow(1000, index / 160));
  const harmonics = Array.from({ length: Math.floor(20000 / ROOT) }, (_, index) => index + 1);

  const curve = $derived(filterResponse(curveFreqs, drawn));
  const gains = $derived(filterResponse(harmonics.map((n) => n * ROOT), drawn));
  const curvePath = $derived(curve.map((gain, index) => `${index ? 'L' : 'M'}${x(curveFreqs[index]).toFixed(1)} ${y(toDb(gain)).toFixed(1)}`).join(' '));
  const peak = $derived(toDb(Math.max(...curve)));
  /** Grave (20 Hz) en passe-bas : 1 / (1 + 4 × résonance). */
  const bass = $derived(toDb(filterResponse([20], drawn)[0]));

  const ui = {
    type: { fr: 'Type', en: 'Type' },
    modes: {
      lowpass: { fr: 'Passe-bas', en: 'Low-pass' },
      highpass: { fr: 'Passe-haut', en: 'High-pass' },
      bandpass: { fr: 'Passe-bande', en: 'Band-pass' },
    },
    cutoff: { fr: 'Coupure', en: 'Cutoff' },
    resonance: { fr: 'Résonance', en: 'Resonance' },
    sweep: { fr: 'Balayer', en: 'Sweep' },
    source: { fr: 'Entrée', en: 'Input' },
    saw: { fr: 'Scie', en: 'Saw' },
    none: { fr: 'Rien', en: 'Nothing' },
    flat: {
      fr: 'Sans résonance, le filtre ne fait qu’enlever : aucune harmonique ne sort plus forte qu’elle n’est entrée.',
      en: 'With no resonance the filter only removes: no harmonic comes out louder than it went in.',
    },
    peak: {
      fr: (db: string) => `Pic de +${db} dB à la coupure : les harmoniques qui y tombent ressortent.`,
      en: (db: string) => `A +${db} dB peak at the cutoff: the harmonics that land there stand out.`,
    },
    bass: {
      fr: (db: string) => ` Le grave, lui, a perdu ${db} dB.`,
      en: (db: string) => ` The bass has lost ${db} dB.`,
    },
    oscillates: {
      fr: (freq: number) => `Auto-oscillation : le filtre produit seul un sinus à ${freq} Hz. Coupe l’entrée pour ne garder que lui.`,
      en: (freq: number) => `Self-oscillation: the filter makes a sine of its own at ${freq} Hz. Cut the input to hear it alone.`,
    },
    alone: {
      fr: (freq: number) => `Le filtre chante seul : un sinus à ${freq} Hz, sans rien à l’entrée. La coupure règle sa hauteur.`,
      en: (freq: number) => `The filter sings on its own: a sine at ${freq} Hz, with nothing at its input. The cutoff sets its pitch.`,
    },
    silent: {
      fr: 'Rien n’entre dans le filtre : il reste muet tant qu’il n’oscille pas. Monte la résonance au bout.',
      en: 'Nothing goes into the filter: it stays silent until it oscillates. Turn the resonance all the way up.',
    },
  };
  const format = (db: number): string => (Math.round(Math.abs(db) * 10) / 10).toString().replace('.', lang === 'fr' ? ',' : '.');
  const note = $derived(
    oscillating
      ? (input ? ui.oscillates : ui.alone)[lang](cutoff)
      : !input
        ? ui.silent[lang]
        : peak > 1
          ? ui.peak[lang](format(peak)) + (mode === 'lowpass' && bass < -1 ? ui.bass[lang](format(bass)) : '')
          : ui.flat[lang],
  );

  $effect(() => {
    voice?.setCutoff(settings.cutoff);
    voice?.setResonance(settings.resonance);
    voice?.setMode(settings.mode);
  });
  $effect(() => {
    voice?.setInput(input ? 1 : 0);
  });

  function tick(time: number): void {
    // Aller-retour en octaves égales, en triangle.
    const phase = (time / 1000 / SWEEP_SECONDS) % 1;
    const ramp = phase < 0.5 ? phase * 2 : 2 - phase * 2;
    position = toPosition(SWEEP_LOW * Math.pow(SWEEP_HIGH / SWEEP_LOW, ramp));
    frame = requestAnimationFrame(tick);
  }

  function toggleSweep(): void {
    sweeping = !sweeping;
    cancelAnimationFrame(frame);
    if (sweeping) frame = requestAnimationFrame(tick);
    else position = Math.round(position);
  }

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
      return;
    }
    solo.claim();
    voice = startVoice({ wave: 'sawtooth', freq: ROOT, level: 0.1, ...settings });
    voice?.setInput(input ? 1 : 0);
    playing = voice !== null;
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop();
    voice = null;
    playing = false;
  });
  onDestroy(() => {
    if (frame) cancelAnimationFrame(frame);
    voice?.stop();
  });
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
    <text x="2" y={y(0) - 3} class="plot__label">0 dB</text>
    {#each [100, 1000, 10000] as mark (mark)}
      <line x1={x(mark)} x2={x(mark)} y1="0" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="2 4" />
      <text x={x(mark)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{mark >= 1000 ? `${mark / 1000} k` : mark}</text>
    {/each}
    {#if input}
      {#each harmonics as n, index (n)}
        {@const level = toDb(gains[index] / n)}
        {#if level > BOTTOM_DB}
          <line x1={x(n * ROOT)} x2={x(n * ROOT)} y1={HEIGHT} y2={y(level)} stroke="var(--signal)" stroke-width="1.6" />
        {/if}
      {/each}
    {/if}
    {#if oscillating}
      <line x1={x(cutoff)} x2={x(cutoff)} y1={HEIGHT} y2={y(TOP_DB)} stroke="var(--signal)" stroke-width="3" />
    {/if}
    <path d={curvePath} fill="none" stroke="var(--ink-2)" stroke-width="1.6" vector-effect="non-scaling-stroke" />
    <line x1={x(cutoff)} x2={x(cutoff)} y1="0" y2={HEIGHT} stroke="var(--accent)" stroke-width="1.4" />
  </svg>
  <div class="seg" role="group" aria-label={ui.type[lang]} style="--seg-count: 3; --seg-index: {MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MODES as value (value)}
      <button class="seg__item" aria-pressed={mode === value} onclick={() => (mode = value)}>{ui.modes[value][lang]}</button>
    {/each}
  </div>
  <div class="control">
    <label for="{id}-cutoff" class="card__label">{ui.cutoff[lang]}</label>
    <input id="{id}-cutoff" class="range" type="range" min="0" max="100" step="0.1" bind:value={position} disabled={sweeping} />
    <span class="mono control__value">{cutoff} Hz</span>
  </div>
  <div class="control">
    <label for="{id}-res" class="card__label">{ui.resonance[lang]}</label>
    <input id="{id}-res" class="range" type="range" min="0" max="110" step="1" bind:value={resonance} />
    <span class="mono control__value">{resonance} %</span>
  </div>
  <div class="row-controls">
    <div class="seg" role="group" aria-label={ui.source[lang]} style="--seg-count: 2; --seg-index: {input ? 0 : 1}">
      <span class="seg__thumb" aria-hidden="true"></span>
      <button class="seg__item" aria-pressed={input} onclick={() => (input = true)}>{ui.source[lang]}{lang === 'fr' ? ' : ' : ': '}{ui.saw[lang].toLowerCase()}</button>
      <button class="seg__item" aria-pressed={!input} onclick={() => (input = false)}>{ui.none[lang]}</button>
    </div>
    <button class="seg__item sweep" aria-pressed={sweeping} onclick={toggleSweep}>
      <Icon name="wave" size={15} />
      {ui.sweep[lang]}
    </button>
  </div>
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
  .row-controls {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-2);
    align-items: center;
  }
  .sweep {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 var(--space-3);
    min-height: 44px;
    border: 1px solid var(--border);
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    transition:
      background var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out),
      border-color var(--dur-fast) var(--ease-out);
  }
  .sweep[aria-pressed='true'] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }
</style>
