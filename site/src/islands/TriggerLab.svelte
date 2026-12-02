<script lang="ts">
  // Triggers et gates (Synth Secrets n° 7) : une phrase rapide jouée liée ou détachée, sur un clavier
  // monophonique à déclenchement simple (Minimoog) ou multiple (ARP Odyssey), avec une enveloppe AD,
  // trapèze ou ADSR. On voit les touches, la porte, les déclenchements et le contour calculé par la
  // même enveloppe que le moteur ; on entend la même chose (`lib/trigger.ts`).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { contourCurve, PHRASE_SECONDS, playPhrase, timeline, type Contour } from '../lib/trigger';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    contour?: Contour;
    multi?: boolean;
  }
  let { lang, title, contour: startContour = 'adsr', multi: startMulti = false }: Props = $props();

  const WIDTH = 320;
  const RATE = 200;
  const KEYS_TOP = 4;
  const GATE_TOP = 40;
  const CURVE_TOP = 70;
  const CURVE_HEIGHT = 80;
  const HEIGHT = CURVE_TOP + CURVE_HEIGHT;
  const CONTOURS: Contour[] = ['ad', 'trapezoid', 'adsr'];

  let contour = $state<Contour>(startContour);
  let multi = $state(startMulti);
  let legato = $state(true);
  let reset = $state(false);
  let playing = $state(false);
  let playhead = $state(-1);
  let stopSound: (() => void) | null = null;
  let frame = 0;

  const options = $derived({ contour, multi, legato, reset: multi && reset });
  const line = $derived(timeline(options));
  const levels = $derived(contourCurve(options, RATE));
  const x = (time: number): number => (time / PHRASE_SECONDS) * WIDTH;
  const curvePath = $derived(
    levels.map((level, index) => `${index ? 'L' : 'M'}${x(index / RATE).toFixed(1)} ${(CURVE_TOP + (1 - level) * CURVE_HEIGHT).toFixed(1)}`).join(' '),
  );
  const gatePath = $derived.by(() => {
    const low = GATE_TOP + 16;
    let path = `M0 ${low}`;
    for (const [start, end] of line.gates) path += ` L${x(start)} ${low} L${x(start)} ${GATE_TOP} L${x(end)} ${GATE_TOP} L${x(end)} ${low}`;
    return `${path} L${WIDTH} ${low}`;
  });

  const ui = {
    contour: { fr: 'Contour', en: 'Contour' },
    contours: {
      ad: { fr: 'AD', en: 'AD' },
      trapezoid: { fr: 'Trapèze', en: 'Trapezoid' },
      adsr: { fr: 'ADSR', en: 'ADSR' },
    },
    trigger: { fr: 'Déclenchement', en: 'Triggering' },
    single: { fr: 'Simple', en: 'Single' },
    multi: { fr: 'Multiple', en: 'Multiple' },
    play: { fr: 'Jeu', en: 'Playing' },
    legato: { fr: 'Lié', en: 'Legato' },
    detached: { fr: 'Détaché', en: 'Detached' },
    reset: { fr: 'Remise à zéro', en: 'Reset to zero' },
    lanes: { keys: { fr: 'touches', en: 'keys' }, gate: { fr: 'gate', en: 'gate' }, contour: { fr: 'contour', en: 'contour' } },
    notes: {
      detached: {
        fr: 'Jeu détaché : la porte se ferme entre deux notes, chaque appui relance l’enveloppe, quel que soit le mode.',
        en: 'Detached playing: the gate closes between notes, each press restarts the envelope, whatever the mode.',
      },
      reset: {
        fr: 'Remise à zéro : l’enveloppe retombe à 0 à chaque note avant de remonter. La phrase se hache.',
        en: 'Reset to zero: the envelope drops to 0 on every note before rising again. The phrase sounds chopped.',
      },
      trapezoid: {
        fr: 'Trapèze : le sommet est tenu tant qu’une touche est enfoncée. Simple ou multiple, la phrase sonne pareil.',
        en: 'Trapezoid: the top is held while any key is down. Single or multiple, the phrase sounds the same.',
      },
      adSingle: {
        fr: 'Une seule attaque, puis l’AD retombe à zéro : sans nouveau déclenchement, la suite de la phrase disparaît.',
        en: 'One attack, then the AD falls to zero: with no new trigger, the rest of the phrase disappears.',
      },
      adsrSingle: {
        fr: 'Une seule attaque : les notes suivantes restent au niveau de maintien. La phrase perd son mordant.',
        en: 'One attack only: the following notes stay at the sustain level. The phrase loses its punch.',
      },
      multi: {
        fr: 'Chaque appui relance l’enveloppe : chaque note a son attaque, même jouée liée.',
        en: 'Each press restarts the envelope: every note gets its attack, even played legato.',
      },
    },
  };
  const note = $derived(
    !legato
      ? ui.notes.detached[lang]
      : multi && reset
        ? ui.notes.reset[lang]
        : contour === 'trapezoid'
          ? ui.notes.trapezoid[lang]
          : multi
            ? ui.notes.multi[lang]
            : contour === 'ad'
              ? ui.notes.adSingle[lang]
              : ui.notes.adsrSingle[lang],
  );

  function halt(): void {
    stopSound?.();
    stopSound = null;
    cancelAnimationFrame(frame);
    playing = false;
    playhead = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    const ctx = audioContext();
    if (!ctx) return;
    const start = ctx.currentTime + 0.05;
    stopSound = playPhrase(ctx, options, start).stop;
    playing = true;
    const step = (): void => {
      const time = ctx.currentTime - start;
      if (time > PHRASE_SECONDS) {
        halt();
        return;
      }
      playhead = Math.max(0, time);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  /** Un réglage change pendant la lecture : la phrase repart avec lui. */
  function choose(change: () => void): void {
    const again = playing;
    if (again) halt();
    change();
    if (again) toggle();
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(() => {
    stopSound?.();
    if (frame) cancelAnimationFrame(frame);
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="envelope" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 4}" aria-hidden="true">
    <text x="2" y={KEYS_TOP + 7} class="plot__label">{ui.lanes.keys[lang]}</text>
    {#each line.keys as key, index (index)}
      <rect x={x(key.start)} y={KEYS_TOP + 11 + (index % 2) * 9} width={x(key.end) - x(key.start)} height="6" rx="2" fill="var(--accent)" opacity="0.75" />
    {/each}
    <text x="2" y={GATE_TOP - 3} class="plot__label">{ui.lanes.gate[lang]}</text>
    <path d={gatePath} fill="none" stroke="var(--ink-2)" stroke-width="1.4" vector-effect="non-scaling-stroke" />
    {#each line.triggers as time (time)}
      <path d="M{x(time)} {GATE_TOP + 22} l-3 5 h6 z" fill="var(--accent)" />
    {/each}
    <line x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="var(--border)" />
    <text x={WIDTH - 2} y={CURVE_TOP + 9} text-anchor="end" class="plot__label">{ui.lanes.contour[lang]}</text>
    <path d={curvePath} fill="none" stroke="var(--signal)" stroke-width="1.8" vector-effect="non-scaling-stroke" />
    {#if playhead >= 0}
      <line x1={x(playhead)} x2={x(playhead)} y1="0" y2={HEIGHT} stroke="var(--ink)" stroke-width="1" opacity="0.6" />
    {/if}
  </svg>
  <div class="seg" role="group" aria-label={ui.contour[lang]} style="--seg-count: 3; --seg-index: {CONTOURS.indexOf(contour)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each CONTOURS as value (value)}
      <button class="seg__item" aria-pressed={contour === value} onclick={() => choose(() => (contour = value))}>{ui.contours[value][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.trigger[lang]} style="--seg-count: 2; --seg-index: {multi ? 1 : 0}">
    <span class="seg__thumb" aria-hidden="true"></span>
    <button class="seg__item" aria-pressed={!multi} onclick={() => choose(() => (multi = false))}>{ui.single[lang]} · Minimoog</button>
    <button class="seg__item" aria-pressed={multi} onclick={() => choose(() => (multi = true))}>{ui.multi[lang]} · Odyssey</button>
  </div>
  <div class="row-controls">
    <div class="seg" role="group" aria-label={ui.play[lang]} style="--seg-count: 2; --seg-index: {legato ? 0 : 1}">
      <span class="seg__thumb" aria-hidden="true"></span>
      <button class="seg__item" aria-pressed={legato} onclick={() => choose(() => (legato = true))}>{ui.legato[lang]}</button>
      <button class="seg__item" aria-pressed={!legato} onclick={() => choose(() => (legato = false))}>{ui.detached[lang]}</button>
    </div>
    <button class="seg__item toggle" aria-pressed={multi && reset} disabled={!multi} onclick={() => choose(() => (reset = !reset))}>
      {ui.reset[lang]}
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
    font: 500 9px var(--font-mono);
    fill: var(--muted);
  }
  .row-controls {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-2);
    align-items: center;
  }
  .toggle {
    min-height: 44px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    transition:
      background var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out),
      opacity var(--dur-fast) var(--ease-out);
  }
  .toggle[aria-pressed='true'] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }
  .toggle:disabled {
    opacity: 0.4;
  }
</style>
