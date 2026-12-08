<script lang="ts">
  // Labo balayage : une scie grave (La1) dans un passe-bas résonant. Le tracé montre la coupure sur quatre
  // secondes, devant les harmoniques de la note (lignes fines) : quand la coupure passe sur une harmonique,
  // la résonance la fait chanter. Source du mouvement : la main (CUTOFF), le LFO ou l'enveloppe.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { SWEEP_NOTE, SWEEP_SOURCES, playFilterSweep, sweepCutoff, sweepCutoffAt, sweepDecay, sweepRate, type FilterSweep, type SweepSettings, type SweepSource } from '../lib/filter-sweep';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 110;
  const WINDOW = 4;
  const LOW = Math.log2(40);
  const HIGH = Math.log2(12000);
  const uid = $props.id();
  const id = `sweep-${uid}`;

  let source = $state<SweepSource>('hand');
  let cutoff = $state(35);
  let resonance = $state(70);
  let amount = $state(50);
  let speed = $state(30);
  let playing = $state(false);
  let moment = $state(-1);
  let voice: FilterSweep | null = null;
  let frame = 0;

  const settings = $derived<SweepSettings>({ source, cutoff: cutoff / 100, resonance: resonance / 100, amount: amount / 100, speed: speed / 100 });

  function plotY(hz: number): number {
    const clamped = Math.min(HIGH, Math.max(LOW, Math.log2(hz)));
    return HEIGHT - 6 - ((clamped - LOW) / (HIGH - LOW)) * (HEIGHT - 12);
  }
  const harmonics = Array.from({ length: 24 }, (_, index) => plotY(SWEEP_NOTE * (index + 1)));
  /** Début de la fenêtre de quatre secondes affichée (elle avance avec la lecture). */
  const offset = $derived(moment < 0 ? 0 : Math.floor(moment / WINDOW) * WINDOW);
  const curve = $derived(linePath(Array.from({ length: 401 }, (_, step) => [(step / 400) * WIDTH, plotY(sweepCutoffAt(settings, offset + (step / 400) * WINDOW))] as [number, number])));
  const dot = $derived(moment < 0 ? null : { x: ((moment - offset) / WINDOW) * WIDTH, y: plotY(sweepCutoffAt(settings, moment)) });

  const ui = {
    hand: { fr: 'À la main', en: 'By hand' },
    lfo: { fr: 'LFO', en: 'LFO' },
    envelope: { fr: 'Enveloppe', en: 'Envelope' },
    cutoff: { fr: 'Cutoff', en: 'Cutoff' },
    resonance: { fr: 'Résonance', en: 'Resonance' },
    amount: { fr: 'Quantité', en: 'Amount' },
    speed: { fr: 'Vitesse', en: 'Speed' },
    plot: { fr: 'cutoff et harmoniques, 4 s', en: 'cutoff and harmonics, 4 s' },
  };
  const speedText = $derived(source === 'envelope' ? `${Math.round(sweepDecay(speed / 100) * 1000)} ms` : `${sweepRate(speed / 100).toFixed(2)} Hz`);
  const note = $derived(
    source === 'hand'
      ? { fr: 'Tourne CUTOFF lentement, sur une grande partie de la course : chaque harmonique s’allume au passage. Un petit geste s’entend à peine.', en: 'Turn CUTOFF slowly, over a large part of its travel: each harmonic lights up as it passes. A small move is barely audible.' }
      : source === 'lfo'
        ? amount === 0
          ? { fr: 'Quantité à zéro : le LFO tourne, mais n’atteint pas le filtre.', en: 'Amount at zero: the LFO runs, but does not reach the filter.' }
          : { fr: 'Le LFO balaie sans s’occuper des notes : lent, le son respire ; plus vite, le timbre se met à trembler.', en: 'The LFO sweeps without caring about the notes: slow, the sound breathes; faster, the tone starts to wobble.' }
        : amount < 0
          ? cutoff < 60
            ? { fr: 'Quantité négative : l’enveloppe ferme le filtre. Avec un cutoff bas, il n’y a presque rien à fermer : monte CUTOFF.', en: 'Negative amount: the envelope closes the filter. With a low cutoff there is almost nothing to close: raise CUTOFF.' }
            : { fr: 'Quantité négative, cutoff haut : chaque note part sourde et s’ouvre. Un geste à l’envers.', en: 'Negative amount, high cutoff: each note starts dull and opens up. A gesture in reverse.' }
          : { fr: 'L’enveloppe redonne la même courbe à chaque note. Rapide, la note est pincée ; lente, elle s’ouvre doucement.', en: 'The envelope gives the same curve on every note. Fast, the note is plucked; slow, it opens gently.' },
  );

  function animate(): void {
    moment = voice ? voice.elapsed : -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    moment = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playFilterSweep(settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
    };
    playing = true;
    frame = requestAnimationFrame(animate);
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
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each harmonics as y, index (index)}
      <line x1="0" x2={WIDTH} y1={y} y2={y} stroke="var(--border)" stroke-width={index === 0 ? 1.4 : 0.8} />
    {/each}
    <path d={curve} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    {#if dot}
      <circle cx={dot.x} cy={dot.y} r="4" fill="var(--signal)" />
    {/if}
    <text x={WIDTH - 2} y="10" text-anchor="end" class="plot__label">{ui.plot[lang]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {SWEEP_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SWEEP_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-cutoff" label={ui.cutoff[lang]} text="{Math.round(sweepCutoff(cutoff / 100))} Hz" bind:value={cutoff} />
    <Knob id="{id}-resonance" label={ui.resonance[lang]} text="{resonance} %" bind:value={resonance} />
    <Knob id="{id}-amount" label={ui.amount[lang]} text="{amount > 0 ? '+' : ''}{amount} %" bind:value={amount} min={-100} max={100} disabled={source === 'hand'} />
    <Knob id="{id}-speed" label={ui.speed[lang]} text={speedText} bind:value={speed} disabled={source === 'hand'} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
