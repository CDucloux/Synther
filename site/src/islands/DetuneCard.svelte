<script lang="ts">
  // Deux oscillateurs presque accordés : curseur de l'écart en hertz, battements par seconde,
  // courbe du volume qui monte et descend (Sethares, ch. 3 : rythme des battements = écart des fréquences).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice, exclusive } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { centsBetween, waveLabels, type WaveType } from '../lib/waves';

  interface Props {
    lang: Lang;
    title: string;
    freq?: number;
  }
  let { lang, title, freq = 220 }: Props = $props();

  const waves: WaveType[] = ['sine', 'sawtooth'];
  let wave = $state<WaveType>('sine');
  let offset = $state(1);
  let voice: Voice | null = null;
  let playing = $state(false);
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `detune-${uid}`;

  const cents = $derived(centsBetween(freq, offset));
  const format = (value: number, digits = 1): string =>
    value.toLocaleString(lang, { maximumFractionDigits: digits });

  // Volume de la somme sur 2 secondes : enveloppe |cos(π × écart × t)|.
  const envelope = $derived.by(() => {
    const points: string[] = [];
    const samples = 240;
    for (let index = 0; index <= samples; index++) {
      const time = (index / samples) * 2;
      const value = offset === 0 ? 1 : Math.abs(Math.cos(Math.PI * offset * time));
      const x = (index / samples) * 300;
      points.push(`${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${(32 - value * 28).toFixed(1)}`);
    }
    const top = points.join(' ');
    const bottom = points
      .slice()
      .reverse()
      .map((point) => point.replace(/^[ML]/, 'L').replace(/ ([\d.]+)$/, (_, y: string) => ` ${(64 - Number(y)).toFixed(1)}`))
      .join(' ');
    return `${top} ${bottom} Z`;
  });

  const ui = {
    gap: { fr: 'Écart entre les deux oscillateurs', en: 'Gap between the two oscillators' },
    beats: { fr: 'battements / s', en: 'beats / s' },
    seconds: { fr: '2 secondes', en: '2 seconds' },
    unison: {
      fr: 'Aucun battement : les deux oscillateurs sont à l’unisson.',
      en: 'No beats: the two oscillators are in unison.',
    },
    slow: {
      fr: 'Le volume ondule au rythme de l’écart : une pulsation lente, plutôt agréable.',
      en: 'The volume swells at the rate of the gap: a slow, rather pleasant pulsing.',
    },
    rough: {
      fr: 'Vers 20 à 30 battements par seconde, on n’entend plus une pulsation : le son devient rugueux.',
      en: 'Around 20 to 30 beats per second, you no longer hear a pulse: the sound turns rough.',
    },
    saw: {
      fr: 'En dent de scie, chaque harmonique bat à son propre rythme (2, 3, 4 fois l’écart) : le son « bouge » davantage.',
      en: 'With a sawtooth, each harmonic beats at its own rate (2, 3, 4 times the gap): the sound “moves” more.',
    },
  };
  const note = $derived(
    offset === 0 ? ui.unison[lang] : offset >= 20 ? ui.rough[lang] : wave === 'sawtooth' ? ui.saw[lang] : ui.slow[lang],
  );

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startVoice({ wave, freq, detuneHz: offset });
      playing = voice !== null;
    }
  }

  function choose(next: WaveType): void {
    wave = next;
    voice?.setWave(next);
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="detune" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label={t(lang, 'wave')} style="--seg-count: 2; --seg-index: {waves.indexOf(wave)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each waves as type (type)}
      <button class="seg__item" aria-pressed={type === wave} onclick={() => choose(type)}>{waveLabels[type][lang]}</button>
    {/each}
  </div>
  <figure class="detune__figure">
    <svg class="detune__env" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1="32" x2="300" y2="32" stroke="var(--border)" stroke-width="1"></line>
      <path d={envelope} fill="var(--signal)" opacity="0.85"></path>
    </svg>
    <figcaption class="mono">{ui.seconds[lang]}</figcaption>
  </figure>
  <div class="detune__line">
    <label for={id} class="card__label">{ui.gap[lang]}</label>
    <span class="mono" aria-live="polite">+{format(offset)} Hz · {format(cents)} cents</span>
  </div>
  <Slider
    id={id}
    min={0}
    max={30}
    step={0.5}
    bind:value={offset}
    oninput={() => voice?.setDetune(offset)}
  />
  <div class="stats" style="--stats-count: 2">
    <div class="stats__item">
      <span class="stats__value">{freq} + {format(freq + offset)}</span>
      <span class="stats__label">Hz</span>
    </div>
    <div class="stats__item">
      <span class="stats__value">{format(offset)}</span>
      <span class="stats__label">{ui.beats[lang]}</span>
    </div>
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .detune__figure {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .detune__env {
    width: 100%;
    height: 64px;
  }
  .detune__figure figcaption {
    color: var(--muted);
    text-align: right;
  }
  .detune__line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2);
  }
  .stats__value {
    font-size: 17px;
    line-height: 24px;
  }
</style>
