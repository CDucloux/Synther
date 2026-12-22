<script lang="ts">
  // Labo « La chaîne de signal » : micro passif + câble = passe-bas résonant. Longueur de câble, buffer,
  // source (basse à micro passif ou synthé à sortie basse impédance). Courbe de réponse calculée, en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { BUFFER_AT, cableResonance, cableResponse, startCable, type CableSettings } from '../lib/cable';
  import { dbAxis, linePath, logAxis } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 110;
  const x = logAxis(100, 12000, WIDTH);
  const y = dbAxis(6, -24, HEIGHT);
  const SOURCES = ['bass', 'synth'] as const;

  let source = $state<'bass' | 'synth'>('bass');
  let lengthPosition = $state(60);
  let buffer = $state(false);
  let playing = $state(false);
  let voice: ReturnType<typeof startCable> = null;

  /** Potard de 0 à 100 → 1 à 30 m, plus fin dans les petites longueurs. */
  const length = $derived(Math.round(1 + 29 * Math.pow(lengthPosition / 100, 1.6)));
  const settings = $derived<CableSettings>({ source, length, buffer });
  const resonance = $derived(cableResonance(settings));
  const curve = $derived.by(() => {
    const points: [number, number][] = [];
    for (let index = 0; index <= 120; index++) {
      const freq = 100 * Math.pow(120, index / 120);
      points.push([x(freq), y(cableResponse(resonance, freq))]);
    }
    return linePath(points);
  });
  const format = (value: number): string => (lang === 'fr' ? value.toFixed(1).replace('.', ',') : value.toFixed(1));

  const ui = {
    source: { fr: 'Source', en: 'Source' },
    bass: { fr: 'Basse (micro passif)', en: 'Bass (passive pickup)' },
    synth: { fr: 'Synthé', en: 'Synth' },
    length: { fr: 'Câble', en: 'Cable' },
    buffer: { fr: `Buffer à ${BUFFER_AT} m`, en: `Buffer at ${BUFFER_AT} m` },
  };
  const note = $derived(
    resonance === null
      ? { fr: 'Sortie basse impédance : le câble ne forme plus de filtre audible, quelle que soit sa longueur.', en: 'Low-impedance output: the cable no longer forms an audible filter, whatever its length.' }[lang]
      : lang === 'fr'
        ? `Résonance à ${format(resonance / 1000)} kHz : au-dessus, les aigus tombent. ${buffer && length > BUFFER_AT ? `Le buffer ne laisse compter que ${BUFFER_AT} m sur ${length}.` : ''}`
        : `Resonance at ${format(resonance / 1000)} kHz: above it, the highs fall away. ${buffer && length > BUFFER_AT ? `The buffer leaves only ${BUFFER_AT} m of ${length} in play.` : ''}`,
  );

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
    voice = startCable(settings);
    if (voice) playing = true;
  }

  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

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
  <svg class="plot" viewBox="0 -4 {WIDTH} {HEIGHT + 20}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--border)" />
    {#each [200, 1000, 5000, 10000] as tick (tick)}
      <text x={x(tick)} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{tick >= 1000 ? `${tick / 1000} k` : tick}</text>
    {/each}
    <path d={curve} fill="none" stroke="var(--signal)" stroke-width="2" />
  </svg>
  <div class="seg" role="group" aria-label={ui.source[lang]} style="--seg-count: 2; --seg-index: {SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  <div class="row-controls">
    <button class="seg__item toggle-pill" aria-pressed={buffer} onclick={() => (buffer = !buffer)}>{ui.buffer[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{uid}-length" label={ui.length[lang]} text="{length} m" step={1} bind:value={lengthPosition} />
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>
