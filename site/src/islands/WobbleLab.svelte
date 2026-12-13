<script lang="ts">
  // Labo wobble : un LFO (ou une chute très rapide) qui fait bouger le son en rythme. Wobble = basse dont le
  // cutoff suit un LFO calé sur le tempo ; sirène = hauteur qui suit le LFO ; laser = filtre qui siffle seul
  // et dont la coupure tombe à chaque tir. Le tracé montre le mouvement (cutoff ou hauteur) sur une fenêtre,
  // avec le point qui avance pendant l'écoute. Les réglages s'entendent en direct.
  import { onDestroy, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { DIVISIONS, LFO_SHAPES, LINE_BEATS, TEMPO, WOBBLE_KINDS, laserCutoff, laserPeriod, playWobble, sirenPitch, sirenRate, wobbleCutoff, type LfoShape, type Wobble, type WobbleKind, type WobbleSettings } from '../lib/wobble';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    kind?: WobbleKind;
  }
  let { lang, title, kind: initial = 'wobble' }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 110;
  const LOW = Math.log2(100);
  const HIGH = Math.log2(10000);
  const uid = $props.id();
  const id = `wobble-${uid}`;

  let kind = $state<WobbleKind>(initial);
  let division = $state(2);
  let shape = $state<LfoShape>('triangle');
  let speed = $state(30);
  let depth = $state(70);
  let resonance = $state(60);
  let retrigger = $state(true);
  let playing = $state(false);
  let moment = $state(-1);
  let voice: Wobble | null = null;
  let frame = 0;

  const settings = $derived<WobbleSettings>({ kind, speed: kind === 'wobble' ? division : speed / 100, depth: depth / 100, resonance: resonance / 100, shape, retrigger });
  /** Fenêtre tracée : la ligne de basse entière, 4 s de sirène, trois tirs de laser. */
  const windowLength = $derived(kind === 'wobble' ? (LINE_BEATS * 60) / TEMPO : kind === 'siren' ? 4 : 3 * laserPeriod(settings.speed));

  const plotY = (hz: number): number => HEIGHT - 6 - ((Math.min(HIGH, Math.max(LOW, Math.log2(hz))) - LOW) / (HIGH - LOW)) * (HEIGHT - 16);
  // Hauteur de la sirène : de 0 à +12 demi-tons sur la hauteur du tracé.
  const pitchY = (semitones: number): number => HEIGHT - 8 - (semitones / 12) * (HEIGHT - 20);
  const valueY = (time: number): number => (kind === 'siren' ? pitchY(sirenPitch(settings, time)) : plotY(kind === 'wobble' ? wobbleCutoff(settings, time) : laserCutoff(settings, time)));
  const path = $derived(linePath(Array.from({ length: 481 }, (_, step) => [(step / 480) * WIDTH, valueY((step / 480) * windowLength)] as [number, number])));
  const dot = $derived.by(() => {
    if (moment < 0) return null;
    const time = moment % windowLength;
    return { x: (time / windowLength) * WIDTH, y: valueY(moment) };
  });
  /** Débuts des notes de la ligne (wobble), en traits fins. */
  const noteStarts = [0, 3, 4, 6.5].map((beat) => beat / LINE_BEATS);

  const num = (value: number, digits = 1): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');

  const ui = {
    wobble: { fr: 'Wobble', en: 'Wobble' },
    siren: { fr: 'Sirène', en: 'Siren' },
    laser: { fr: 'Laser', en: 'Laser' },
    triangle: { fr: 'Triangle', en: 'Triangle' },
    down: { fr: 'Descente', en: 'Down' },
    up: { fr: 'Montée', en: 'Up' },
    square: { fr: 'Carré', en: 'Square' },
    depth: { fr: 'Profondeur', en: 'Depth' },
    resonance: { fr: 'Résonance', en: 'Resonance' },
    speed: { fr: 'Vitesse', en: 'Speed' },
    rate: { fr: 'Cadence', en: 'Rate' },
    drop: { fr: 'Chute', en: 'Drop' },
    retrigger: { fr: 'LFO relancé à chaque note', en: 'LFO restarts on each note' },
    cutoff: { fr: 'cutoff', en: 'cutoff' },
    pitch: { fr: 'hauteur', en: 'pitch' },
  };
  const note = $derived(
    kind === 'wobble'
      ? retrigger
        ? { fr: `Basse à ${TEMPO} BPM : un LFO sinus ouvre et ferme le cutoff à la ${DIVISIONS[division].name}. Il repart du creux à chaque note : chaque note commence fermée.`, en: `Bass at ${TEMPO} BPM: a sine LFO opens and closes the cutoff every ${DIVISIONS[division].name}. It restarts from the trough on each note: every note starts closed.` }
        : { fr: `LFO libre : il tourne sans tenir compte des notes, qui tombent n’importe où dans son cycle. Le mouvement reste calé sur le tempo, mais plus sur la ligne.`, en: `Free LFO: it runs regardless of the notes, which land anywhere in its cycle. The motion stays on the tempo, but no longer on the line.` }
      : kind === 'siren'
        ? { fr: `Une note tenue dont la hauteur suit le LFO, à ${num(sirenRate(settings.speed))} Hz. La forme du LFO fait la sirène : va-et-vient, chute, montée ou deux tons.`, en: `A held note whose pitch follows the LFO, at ${sirenRate(settings.speed).toFixed(1)} Hz. The LFO shape makes the siren: back and forth, fall, rise or two tones.` }
        : { fr: 'Oscillateurs coupés, résonance au bout : le filtre siffle seul. À chaque tir, le cutoff tombe très vite, et le sifflement avec lui.', en: 'Oscillators off, resonance at maximum: the filter whistles on its own. On each shot the cutoff falls very fast, and the whistle with it.' },
  );

  function animate(): void {
    moment = voice ? voice.elapsed : -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    voice?.stop();
    voice = null;
    playing = false;
    moment = -1;
  }

  function restart(): void {
    halt();
    toggle();
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playWobble(settings);
    if (!voice) return;
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  // Un autre geste relance l'écoute avec lui (ses courbes ne se mêlent pas à celles déjà programmées).
  $effect(() => {
    void kind;
    if (voice) untrack(restart);
  });
  // Lire les réglages d'abord : sinon, tant que rien ne joue, l'effet ne s'abonne à rien et ne repart jamais.
  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="loop" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#if kind === 'wobble'}
      {#each noteStarts as start (start)}
        <line x1={start * WIDTH} x2={start * WIDTH} y1="12" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="3 3" />
      {/each}
    {/if}
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    {#if dot}
      <circle cx={dot.x} cy={dot.y} r="4" fill="var(--signal)" />
    {/if}
    <text x="4" y="10" class="plot__label">{kind === 'siren' ? ui.pitch[lang] : ui.cutoff[lang]}</text>
    <text x={WIDTH - 4} y="10" text-anchor="end" class="plot__label">{num(windowLength)} s</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {WOBBLE_KINDS.indexOf(kind)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each WOBBLE_KINDS as option (option)}
      <button class="seg__item" aria-pressed={kind === option} onclick={() => (kind = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  {#if kind === 'wobble'}
    <div class="seg" role="group" aria-label="LFO" style="--seg-count: {DIVISIONS.length}; --seg-index: {division}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each DIVISIONS as option, index (option.name)}
        <button class="seg__item" aria-pressed={division === index} onclick={() => (division = index)}>{option.name}</button>
      {/each}
    </div>
    <div class="knobs">
      <Knob id="{id}-depth" label={ui.depth[lang]} text="{depth} %" bind:value={depth} />
      <Knob id="{id}-resonance" label={ui.resonance[lang]} text="{resonance} %" bind:value={resonance} />
    </div>
    <div class="row-controls">
      <button class="toggle-pill" aria-pressed={retrigger} onclick={() => (retrigger = !retrigger)}>{ui.retrigger[lang]}</button>
    </div>
  {:else if kind === 'siren'}
    <div class="seg" role="group" aria-label="LFO" style="--seg-count: {LFO_SHAPES.length}; --seg-index: {LFO_SHAPES.indexOf(shape)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each LFO_SHAPES as option (option)}
        <button class="seg__item" aria-pressed={shape === option} onclick={() => (shape = option)}>{ui[option as 'triangle' | 'down' | 'up' | 'square'][lang]}</button>
      {/each}
    </div>
    <div class="knobs">
      <Knob id="{id}-speed" label={ui.speed[lang]} text="{num(sirenRate(settings.speed))} Hz" bind:value={speed} />
      <Knob id="{id}-depth" label={ui.depth[lang]} text="{Math.round(12 * settings.depth)} {lang === 'fr' ? 'dt' : 'st'}" bind:value={depth} />
    </div>
  {:else}
    <div class="knobs">
      <Knob id="{id}-rate" label={ui.rate[lang]} text="{num(1 / laserPeriod(settings.speed))} /s" bind:value={speed} />
      <Knob id="{id}-drop" label={ui.drop[lang]} text="{Math.round(40 * Math.pow(10, settings.depth))} ms" bind:value={depth} />
    </div>
  {/if}
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
