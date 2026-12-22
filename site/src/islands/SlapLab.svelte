<script lang="ts">
  // Labo « Slap » : le groove de « Higher Ground » (bonedo) aux doigts ou en slap, pouce (T) sur Mi et La,
  // pop (P) sur Ré et Sol. Claquement sur les frettes et tempo en potards, lus à chaque note.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { parseTab } from '../lib/music';
  import { HIGHER_GROUND, SLAP_TECHNIQUES, startSlap, strokeOf, type SlapSettings, type SlapTechnique } from '../lib/slap';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  let technique = $state<SlapTechnique>('slap');
  let click = $state(60);
  let bpm = $state(60);
  let playing = $state(false);
  let loop: ReturnType<typeof startSlap> = null;

  // Lu par la boucle à chaque note : tout réglage s'entend à la note suivante.
  const settings = $derived<SlapSettings>({ technique, click: click / 100, bpm });
  let current: SlapSettings = { technique: 'slap', click: 0.6, bpm: 60 };
  $effect(() => {
    const next = settings;
    current = next;
  });

  const cells = parseTab(HIGHER_GROUND).map((step) => ({
    fret: step.fret,
    string: step.string,
    ghost: step.ghost,
    stroke: strokeOf(step),
  }));

  const names: Record<SlapTechnique, { fr: string; en: string }> = {
    fingers: { fr: 'Aux doigts', en: 'Fingerstyle' },
    slap: { fr: 'Slap', en: 'Slap' },
  };
  const notes: Record<SlapTechnique, { fr: string; en: string }> = {
    fingers: { fr: 'Mêmes notes, pincées aux doigts près du micro : rond, sans claquement.', en: 'Same notes, plucked with the fingers near the pickup: round, no snap.' },
    slap: { fr: 'Pouce en bout de manche sur Mi et La, pop sur Ré et Sol : plus fort, plus clair, la corde claque sur les frettes.', en: 'Thumb at the end of the neck on E and A, pop on D and G: louder, brighter, the string snaps on the frets.' },
  };
  const ui = {
    click: { fr: 'Claquement', en: 'Snap' },
    tempo: { fr: 'Tempo', en: 'Tempo' },
    legend: { fr: 'T = pouce · P = pop', en: 'T = thumb · P = pop' },
  };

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
    loop = startSlap(() => current);
    if (loop) playing = true;
  }

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="bass" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="slap" aria-label={ui.legend[lang]}>
    {#each cells as cell, index (index)}
      <span class="slap__cell" class:slap__cell--beat={index % 3 === 0}>
        <span class="slap__fret">{cell.fret === null ? '' : cell.ghost ? 'x' : `${cell.string}${cell.fret}`}</span>
        <span class="slap__stroke" class:slap__stroke--pop={cell.stroke === 'pop'}>{cell.stroke === 'thumb' ? 'T' : cell.stroke === 'pop' ? 'P' : ''}</span>
      </span>
    {/each}
  </div>
  <div class="seg" role="group" aria-label="Technique" style="--seg-count: {SLAP_TECHNIQUES.length}; --seg-index: {SLAP_TECHNIQUES.indexOf(technique)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SLAP_TECHNIQUES as option (option)}
      <button class="seg__item" aria-pressed={technique === option} onclick={() => (technique = option)}>{names[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-click" label={ui.click[lang]} text="{click} %" step={2} bind:value={click} />
    <Knob id="{uid}-tempo" label={ui.tempo[lang]} text="{bpm} BPM" min={40} max={90} step={2} bind:value={bpm} />
  </div>
  <p class="data-card__note" aria-live="polite">{notes[technique][lang]} <span class="slap__legend">{ui.legend[lang]}</span></p>
</section>

<style>
  .slap {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: var(--space-1) 0;
    font-family: var(--font-mono);
    font-size: 0.72em;
    text-align: center;
  }
  .slap__cell {
    display: grid;
    gap: 2px;
    padding-block: var(--space-1);
    color: var(--muted);
  }
  .slap__cell--beat {
    border-left: 1px solid var(--border);
  }
  .slap__fret {
    color: var(--ink);
  }
  .slap__stroke {
    color: var(--accent);
    font-weight: 700;
  }
  .slap__stroke--pop {
    color: var(--ink);
  }
  .slap__legend {
    color: var(--muted);
  }
</style>
