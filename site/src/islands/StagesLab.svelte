<script lang="ts">
  // Au-delà de l'ADSR (Synth Secrets n° 8) : enveloppe à cinq étapes, quatre durées et trois niveaux
  // (comme le Roland Alpha Juno), appliquée au volume et à la brillance d'une note de cuivre.
  // Préréglages : ADSR, trapèze, AD, retard (Korg MS20), point de rupture (Korg Poly 800), cuivre qui
  // crache. La carte dit si un ADSR saurait faire le contour, et pourquoi pas.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { HOLD, STAGES_SECONDS, STAGE_PRESETS, adsrLimit, playStages, stageCurve, type StagePreset, type Stages } from '../lib/stages';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    preset?: StagePreset;
  }
  let { lang, title, preset: startPreset = 'spit' }: Props = $props();

  const WIDTH = 320;
  const TOP = 14;
  const HEIGHT = 110;
  const GATE_Y = HEIGHT + 17;
  const RATE = 200;
  const PRESETS: StagePreset[] = ['adsr', 'trapezoid', 'ad', 'delay', 'breakpoint', 'spit'];
  const uid = $props.id();
  const id = `stages-${uid}`;

  let preset = $state<StagePreset | null>(startPreset);
  let stages = $state<Stages>([...STAGE_PRESETS[startPreset]]);
  let playing = $state(false);
  let playhead = $state(-1);
  let stopSound: (() => void) | null = null;
  let frame = 0;

  const x = (time: number): number => (time / STAGES_SECONDS) * WIDTH;
  const y = (level: number): number => TOP + (1 - level) * (HEIGHT - TOP);
  const levels = $derived(stageCurve(stages, RATE));
  const curvePath = $derived(linePath(levels.map((level, index) => [x(index / RATE), y(level)])));
  /** Fins des segments : T1, T2, T3 (bornées à la touche tenue), puis relâchement. */
  const marks = $derived.by(() => {
    const [t1, l1, t2, l2, t3, l3, t4] = stages;
    const ends = [t1, t1 + t2, t1 + t2 + t3].map((time) => Math.min(time, HOLD));
    return {
      points: [
        { time: ends[0], level: l1, name: 'L1' },
        { time: ends[1], level: l2, name: 'L2' },
        { time: Math.max(ends[2], ends[1]), level: l3, name: 'L3' },
      ].map((point, index, all) => {
        // Deux points au même endroit (T3 nul, L3 = L2) : un seul repère, nommé pour les deux.
        const twin = index === 2 && Math.abs(point.time - all[1].time) < 0.03 && Math.abs(point.level - all[1].level) < 0.03;
        return { ...point, hidden: twin, name: point.name };
      }),
      spans: [
        { from: 0, to: ends[0], name: 'T1' },
        { from: ends[0], to: ends[1], name: 'T2' },
        { from: ends[1], to: ends[2], name: 'T3' },
        { from: HOLD, to: Math.min(HOLD + t4, STAGES_SECONDS), name: 'T4' },
      ].filter((span) => span.to - span.from > 0.06),
    };
  });
  const limit = $derived(adsrLimit(stages));

  const ui = {
    presets: {
      adsr: { fr: 'ADSR', en: 'ADSR' },
      trapezoid: { fr: 'Trapèze', en: 'Trapezoid' },
      ad: { fr: 'AD', en: 'AD' },
      delay: { fr: 'Retard', en: 'Delay' },
      breakpoint: { fr: 'Rupture', en: 'Break point' },
      spit: { fr: 'Cuivre', en: 'Brass' },
    },
    about: {
      adsr: { fr: 'Un ADSR ordinaire : T3 nul, le niveau tenu est celui de la fin du déclin.', en: 'An ordinary ADSR: T3 at zero, the held level is the one at the end of the decay.' },
      trapezoid: { fr: 'Un ADSR dont le maintien est au maximum : c’est un trapèze.', en: 'An ADSR with sustain at maximum: that is a trapezoid.' },
      ad: { fr: 'Maintien à zéro : une AD. Plus d’étapes permettent toujours les formes plus simples.', en: 'Sustain at zero: an AD. More stages can always make the simpler shapes.' },
      delay: { fr: 'Un retard avant l’attaque, comme l’enveloppe DAR du Korg MS20 : utile pour un vibrato qui arrive après coup.', en: 'A delay before the attack, like the Korg MS20 DAR envelope: useful for vibrato that comes in late.' },
      breakpoint: { fr: 'Un point de rupture, comme le Korg Poly 800 : le déclin s’arrête sur un point, puis une pente mène au maintien.', en: 'A break point, like the Korg Poly 800: the decay stops at a point, then a slope leads to the sustain.' },
      spit: { fr: 'Le cuivre qui crache : un éclat, une retombée, puis le son enfle jusqu’à son plein. L1 est sous L3.', en: 'Spitting brass: a burst, a drop, then the sound swells to full. L1 is below L3.' },
    },
    verdict: {
      ok: { fr: 'Un ADSR sait faire ce contour.', en: 'An ADSR can make this contour.' },
      start: { fr: 'Impossible avec un ADSR : son attaque commence toujours dès l’appui.', en: 'Impossible with an ADSR: its attack always starts on the key press.' },
      top: { fr: 'Impossible avec un ADSR : son maximum arrive toujours à la fin de l’attaque.', en: 'Impossible with an ADSR: its maximum always comes at the end of the attack.' },
      sustain: { fr: 'Impossible avec un ADSR : son niveau tenu est toujours celui de la fin du déclin.', en: 'Impossible with an ADSR: its held level is always the one at the end of the decay.' },
    },
    level: { fr: 'Niveau', en: 'Level' },
    swell: { fr: 'T3', en: 'T3' },
    held: { fr: 'touche tenue', en: 'key held' },
  };
  const note = $derived(
    (preset ? `${ui.about[preset][lang]} ` : '') + (limit ? ui.verdict[limit][lang] : ui.verdict.ok[lang]),
  );
  const seconds = (value: number): string => `${value.toFixed(2).replace('.', lang === 'fr' ? ',' : '.')} s`;

  function choose(name: StagePreset): void {
    preset = name;
    stages = [...STAGE_PRESETS[name]];
    if (playing) restart();
  }

  function setStage(index: number, value: number): void {
    const next = [...stages] as Stages;
    next[index] = value;
    stages = next;
    preset = null;
  }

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
    stopSound = playStages(ctx, $state.snapshot(stages) as Stages, 196, start).stop;
    playing = true;
    const step = (): void => {
      const time = ctx.currentTime - start;
      if (time > STAGES_SECONDS) {
        halt();
        return;
      }
      playhead = Math.max(0, time);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function restart(): void {
    halt();
    toggle();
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
  <svg class="plot" viewBox="0 0 {WIDTH} {GATE_Y + 14}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--border)" />
    {#each marks.spans as span (span.name)}
      <line x1={x(span.to)} x2={x(span.to)} y1={TOP} y2={y(0)} stroke="var(--border)" stroke-dasharray="2 3" />
      <text x={(x(span.from) + x(span.to)) / 2} y={y(0) + 10} text-anchor="middle" class="plot__label">{span.name}</text>
    {/each}
    <path d={curvePath} fill="none" stroke="var(--signal)" stroke-width="1.8" vector-effect="non-scaling-stroke" />
    {#each marks.points as point, index (point.name)}
      {@const shared = index === 1 && marks.points[2].hidden}
      {#if !point.hidden}
      <circle cx={x(point.time)} cy={y(point.level)} r="2.6" fill="var(--accent)" />
      <text x={x(point.time) + 4} y={y(point.level) - 4} class="plot__label">{shared ? 'L2 = L3' : point.name}</text>
      {/if}
    {/each}
    <rect x="0" y={GATE_Y} width={x(HOLD)} height="5" rx="2" fill="var(--accent)" opacity="0.6" />
    <text x={x(HOLD) + 4} y={GATE_Y + 6} class="plot__label">{ui.held[lang]}</text>
    {#if playhead >= 0}
      <line x1={x(playhead)} x2={x(playhead)} y1="0" y2={GATE_Y + 6} stroke="var(--ink)" stroke-width="1" opacity="0.6" />
    {/if}
  </svg>
  <div class="presets" role="group">
    {#each PRESETS as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  {#each [1, 3, 5] as index (index)}
    <div class="control">
      <label for="{id}-l{index}" class="card__label">{ui.level[lang]} L{(index + 1) / 2}</label>
      <input id="{id}-l{index}" class="range" type="range" min="0" max="100" step="1" value={Math.round(stages[index] * 100)} oninput={(event) => setStage(index, Number(event.currentTarget.value) / 100)} />
      <span class="mono control__value">{Math.round(stages[index] * 100)} %</span>
    </div>
  {/each}
  <div class="control">
    <label for="{id}-t3" class="card__label">{ui.swell[lang]}</label>
    <input id="{id}-t3" class="range" type="range" min="0" max="120" step="1" value={Math.round(stages[4] * 100)} oninput={(event) => setStage(4, Number(event.currentTarget.value) / 100)} />
    <span class="mono control__value">{seconds(stages[4])}</span>
  </div>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>
