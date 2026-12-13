<script lang="ts">
  // Labo risers : quatre gestes de transition joués une fois sur toute une montée (bruit, hauteur, wind-up,
  // chute). Le tracé montre la coupure (et la hauteur pour les scies) pendant la montée, avec le point qui
  // avance pendant l'écoute. Durée, résonance, forme de la courbe et queue de reverb se règlent.
  import { onDestroy, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { RISER_KINDS, playRiser, riserAt, riserCutoff, riserTail, type Riser, type RiserKind, type RiserSettings } from '../lib/riser';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    kind?: RiserKind;
  }
  let { lang, title, kind: initial = 'noise' }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 110;
  const LOW = Math.log2(80);
  const HIGH = Math.log2(14000);
  const uid = $props.id();
  const id = `riser-${uid}`;

  let kind = $state<RiserKind>(initial);
  let length = $state(40);
  let resonance = $state(55);
  let curve = $state(0);
  let reverb = $state(false);
  let playing = $state(false);
  let moment = $state(-1);
  let voice: Riser | null = null;
  let frame = 0;

  /** Durée : de 2 à 10 s. */
  const seconds = $derived(2 + (length / 100) * 8);
  const settings = $derived<RiserSettings>({ kind, length: seconds, resonance: resonance / 100, curve: curve / 100, reverb });
  const total = $derived(seconds + riserTail(settings));

  const plotY = (hz: number): number => HEIGHT - 6 - ((Math.min(HIGH, Math.max(LOW, Math.log2(hz))) - LOW) / (HIGH - LOW)) * (HEIGHT - 12);
  // Hauteur : de -24 à +24 demi-tons sur toute la hauteur du tracé.
  const pitchY = (semitones: number): number => HEIGHT / 2 - (semitones / 24) * (HEIGHT / 2 - 8);
  const sample = (read: (time: number) => number): string =>
    linePath(Array.from({ length: 321 }, (_, step) => [(step / 320) * WIDTH, read((step / 320) * total)] as [number, number]));
  const cutoffPath = $derived(sample((time) => plotY(riserCutoff(settings, time))));
  const pitched = $derived(kind === 'pitch' || kind === 'down');
  const pitchPath = $derived(pitched ? sample((time) => pitchY(riserAt(settings, time).pitch)) : '');
  const endX = $derived((seconds / total) * WIDTH);
  const dot = $derived(moment < 0 || moment > total ? null : { x: (moment / total) * WIDTH, y: plotY(riserCutoff(settings, moment)) });

  const ui = {
    noise: { fr: 'Bruit', en: 'Noise' },
    pitch: { fr: 'Hauteur', en: 'Pitch' },
    windup: { fr: 'Wind-up', en: 'Wind-up' },
    down: { fr: 'Chute', en: 'Drop' },
    length: { fr: 'Durée', en: 'Length' },
    resonance: { fr: 'Résonance', en: 'Resonance' },
    curve: { fr: 'Courbe', en: 'Curve' },
    reverb: { fr: 'Queue de reverb', en: 'Reverb tail' },
    cutoff: { fr: 'cutoff', en: 'cutoff' },
    pitchLabel: { fr: 'hauteur', en: 'pitch' },
    end: { fr: 'fin', en: 'end' },
  };
  const curveText = $derived(curve === 0 ? (lang === 'fr' ? 'droite' : 'straight') : `${curve} %`);
  const note = $derived(
    kind === 'noise'
      ? { fr: 'Bruit blanc dans un passe-bas : le cutoff monte, le souffle s’éclaircit. La résonance ajoute un sifflement qui monte avec lui.', en: 'White noise through a low-pass: the cutoff rises and the hiss brightens. Resonance adds a whistle that rises with it.' }
      : kind === 'pitch'
        ? { fr: 'Deux scies à la quinte montent de deux octaves : c’est la hauteur qui fait monter la tension, comme une enveloppe à très longue attaque.', en: 'Two saws a fifth apart rise two octaves: pitch builds the tension, like an envelope with a very long attack.' }
        : kind === 'windup'
          ? { fr: 'Le LFO fait onduler le cutoff de plus en plus vite pendant qu’il monte : on remonte un ressort.', en: 'The LFO wobbles the cutoff faster and faster as it rises: winding up a spring.' }
          : { fr: 'Après le sommet, tout retombe : hauteur et cutoff descendent ensemble, pour vider la place avant la suite.', en: 'After the peak, everything falls: pitch and cutoff go down together, clearing space for what comes next.' },
  );
  const shape = $derived(
    curve === 0
      ? { fr: 'Ligne droite : le geste est régulier du début à la fin.', en: 'Straight line: the move is even from start to end.' }
      : { fr: 'Courbe : la montée traîne, puis s’emballe sur la fin, là où la tension doit culminer.', en: 'Curve: the rise lingers, then rushes at the end, where the tension must peak.' },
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
    voice = playRiser(settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
      moment = -1;
    };
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  // Un réglage changé pendant l'écoute vaut pour la prochaine montée : on arrête celle en cours.
  // Le son se joue une fois : un réglage changé pendant l'écoute la relance avec le nouveau réglage.
  $effect(() => {
    void settings;
    if (voice) untrack(restart);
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
    <line x1={endX} x2={endX} y1="0" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="3 3" />
    {#if pitched}
      <path d={pitchPath} fill="none" stroke="var(--signal)" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.7" />
    {/if}
    <path d={cutoffPath} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    {#if dot}
      <circle cx={dot.x} cy={dot.y} r="4" fill="var(--signal)" />
    {/if}
    <text x="4" y="10" class="plot__label">{ui.cutoff[lang]}{pitched ? ` · - - ${ui.pitchLabel[lang]}` : ''}</text>
    <text x={endX - 3} y={HEIGHT - 4} text-anchor="end" class="plot__label">{ui.end[lang]} · {seconds.toFixed(1)} s</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 4; --seg-index: {RISER_KINDS.indexOf(kind)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each RISER_KINDS as option (option)}
      <button class="seg__item" aria-pressed={kind === option} onclick={() => (kind = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-length" label={ui.length[lang]} text="{seconds.toFixed(1)} s" bind:value={length} />
    <Knob id="{id}-resonance" label={ui.resonance[lang]} text="{resonance} %" bind:value={resonance} />
    <Knob id="{id}-curve" label={ui.curve[lang]} text={curveText} bind:value={curve} />
  </div>
  <div class="row-controls">
    <button class="toggle-pill" aria-pressed={reverb} onclick={() => (reverb = !reverb)}>{ui.reverb[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]} {shape[lang]}</p>
</section>
