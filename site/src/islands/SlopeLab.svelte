<script lang="ts">
  // Pentes et pôles (Synth Secrets n° 5) : dent de scie à 100 Hz (l'exemple de Reid) dans un passe-bas
  // de 1 à 4 pôles. Spectre en échelles logarithmiques : la scie y est une droite, chaque pôle ajoute
  // 6 dB par octave à la pente au-delà de la coupure. Étages identiques ou décalés (pôles qui ne sont pas
  // au même endroit, comme dans un filtre passif en cascade). Ce qu'on voit est ce qu'on entend.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive, startVoice, type Voice } from '../lib/audio';
  import { filterResponse, stageCutoff, toDb, type Poles } from '../lib/filter';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    cutoff?: number;
    poles?: Poles;
  }
  let { lang, title, cutoff: startCutoff = 3000, poles: startPoles = 1 }: Props = $props();

  const ROOT = 100;
  const LOW = 100;
  const HIGH = 10000;
  const WIDTH = 320;
  const HEIGHT = 170;
  const TOP_DB = 6;
  const BOTTOM_DB = -72;
  /** Écart des étages en mode « décalés » (coupures de 0,3 à 3,5 fois la coupure). */
  const SPREAD = 0.6;
  const uid = $props.id();
  const id = `slope-${uid}`;

  let position = $state(Math.round((Math.log(startCutoff / LOW) / Math.log(HIGH / LOW)) * 100));
  let poles = $state<Poles>(startPoles);
  let spread = $state(0);
  let playing = $state(false);
  let voice: Voice | null = null;

  const cutoff = $derived(Math.round(LOW * Math.pow(HIGH / LOW, position / 100)));
  const settings = $derived({ cutoff, resonance: 0, poles, spread });

  // Axes logarithmiques : fréquence de 50 Hz à 20 kHz, niveau en décibels.
  const x = (freq: number): number => (Math.log10(freq / 50) / Math.log10(20000 / 50)) * WIDTH;
  const y = (db: number): number => ((TOP_DB - Math.max(BOTTOM_DB, Math.min(TOP_DB, db))) / (TOP_DB - BOTTOM_DB)) * HEIGHT;

  const curveFreqs = Array.from({ length: 121 }, (_, index) => 50 * Math.pow(400, index / 120));
  const harmonics = Array.from({ length: 200 }, (_, index) => index + 1);

  const curve = $derived(filterResponse(curveFreqs, settings));
  const gains = $derived(filterResponse(harmonics.map((n) => n * ROOT), settings));
  const curvePath = $derived(curve.map((gain, index) => `${index ? 'L' : 'M'}${x(curveFreqs[index]).toFixed(1)} ${y(toDb(gain)).toFixed(1)}`).join(' '));
  /** Droite de la scie non filtrée : harmonique n à 1/n, soit −20 log10(n) dB. */
  const sawLine = `M${x(ROOT)} ${y(0)} L${x(20000)} ${y(toDb(ROOT / 20000))}`;
  const [atCutoff, octaveUp] = $derived(filterResponse([cutoff, cutoff * 2], settings).map(toDb));
  const untouched = $derived(gains.filter((gain) => toDb(gain) > -1).length);
  const stages = $derived(spread ? [0, 1, 2, 3].map((index) => stageCutoff(cutoff, index, spread)) : []);

  const ui = {
    slope: { fr: 'Pente', en: 'Slope' },
    legend: {
      filter: { fr: 'filtre', en: 'filter' },
      harmonics: { fr: 'harmoniques', en: 'harmonics' },
      saw: { fr: 'scie sans filtre', en: 'unfiltered saw' },
    },
    stages: { fr: 'Étages', en: 'Stages' },
    same: { fr: 'Identiques', en: 'Identical' },
    spread: { fr: 'Décalés', en: 'Spread out' },
    cutoff: { fr: 'Coupure', en: 'Cutoff' },
    readout: {
      fr: (here: number, up: number) => `À la coupure : ${here} dB · une octave au-dessus : ${up} dB`,
      en: (here: number, up: number) => `At the cutoff: ${here} dB · one octave above: ${up} dB`,
    },
    untouched: {
      fr: (count: number) => `${count} harmonique${count > 1 ? 's' : ''} sur 200 passent presque intactes (moins de 1 dB de perte)`,
      en: (count: number) => `${count} of 200 harmonics get through almost untouched (less than 1 dB lost)`,
    },
  };
  const format = (db: number): string => (Math.round(db * 10) / 10).toString().replace('.', lang === 'fr' ? ',' : '.').replace('-', '−');

  $effect(() => {
    voice?.setCutoff(settings.cutoff);
    voice?.setPoles(settings.poles);
    voice?.setSpread(settings.spread);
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

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop();
    voice = null;
    playing = false;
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
    {#each [0, -24, -48] as level (level)}
      <line x1="0" x2={WIDTH} y1={y(level)} y2={y(level)} stroke="var(--border)" stroke-dasharray={level ? '2 4' : undefined} />
      <text x="2" y={y(level) - 3} class="plot__label">{level ? `${level} dB`.replace('-', '−') : '0 dB'}</text>
    {/each}
    {#each [100, 1000, 10000] as mark (mark)}
      <line x1={x(mark)} x2={x(mark)} y1="0" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="2 4" />
      <text x={x(mark)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{mark >= 1000 ? `${mark / 1000} k` : mark}</text>
    {/each}
    <path d={sawLine} fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" />
    {#each harmonics as n, index (n)}
      {@const level = toDb(gains[index] / n)}
      {#if level > BOTTOM_DB}
        <circle cx={x(n * ROOT)} cy={y(level)} r="1.6" fill="var(--signal)" />
      {/if}
    {/each}
    <path d={curvePath} fill="none" stroke="var(--ink-2)" stroke-width="1.6" vector-effect="non-scaling-stroke" />
    {#each stages as stage, index (index)}
      <line x1={x(stage)} x2={x(stage)} y1={y(TOP_DB)} y2={y(-10)} stroke="var(--accent)" stroke-width="1" stroke-dasharray="2 2" />
    {/each}
    <line x1={x(cutoff)} x2={x(cutoff)} y1="0" y2={HEIGHT} stroke="var(--accent)" stroke-width="1.4" />
  </svg>
  <p class="legend">
    <span><i class="legend__curve"></i>{ui.legend.filter[lang]}</span>
    <span><i class="legend__dot"></i>{ui.legend.harmonics[lang]}</span>
    <span><i class="legend__saw"></i>{ui.legend.saw[lang]}</span>
  </p>
  <div class="seg" role="group" aria-label={ui.slope[lang]} style="--seg-count: 4; --seg-index: {poles - 1}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each [1, 2, 3, 4] as const as value (value)}
      <button class="seg__item" aria-pressed={poles === value} onclick={() => (poles = value)}>{value} · {value * 6} dB</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.stages[lang]} style="--seg-count: 2; --seg-index: {spread ? 1 : 0}">
    <span class="seg__thumb" aria-hidden="true"></span>
    <button class="seg__item" aria-pressed={!spread} onclick={() => (spread = 0)}>{ui.stages[lang]} {ui.same[lang].toLowerCase()}</button>
    <button class="seg__item" aria-pressed={!!spread} onclick={() => (spread = SPREAD)}>{ui.stages[lang]} {ui.spread[lang].toLowerCase()}</button>
  </div>
  <div class="control">
    <label for="{id}-cutoff" class="card__label">{ui.cutoff[lang]}</label>
    <input id="{id}-cutoff" class="range" type="range" min="0" max="100" step="1" bind:value={position} />
    <span class="mono control__value" aria-live="polite">{cutoff} Hz</span>
  </div>
  <p class="data-card__note mono">{ui.readout[lang](format(atCutoff), format(octaveUp))}</p>
  <p class="data-card__note">{ui.untouched[lang](untouched)}</p>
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
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    font-size: 12px;
    color: var(--muted);
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .legend i {
    display: inline-block;
    width: 14px;
  }
  .legend__curve {
    border-top: 2px solid var(--ink-2);
  }
  .legend__dot {
    height: 6px;
    width: 6px !important;
    border-radius: 50%;
    background: var(--signal);
  }
  .legend__saw {
    border-top: 1px dashed var(--muted);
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
