<script lang="ts">
  // Labo plucks et stabs : une mesure en boucle, notes seules (pluck) ou accords mineurs de septième joués
  // d'une seule touche (stab). Le tracé montre le cutoff de la mesure : il s'ouvre à chaque note et
  // retombe aussitôt. Decay, enveloppe et cutoff valent à la note suivante ; « Sustain à fond » montre le
  // contre-exemple ; la reverb vaut à la prochaine écoute.
  import { onDestroy, untrack } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { BAR, PLUCK_KINDS, playPluckStab, pluckAmount, pluckCutoff, pluckCutoffAt, pluckDecay, pluckStarts, type Pluck, type PluckKind, type PluckStabSettings } from '../lib/pluck';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    kind?: PluckKind;
  }
  let { lang, title, kind: initial = 'pluck' }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 110;
  const LOW = Math.log2(100);
  const HIGH = Math.log2(14000);
  const uid = $props.id();
  const id = `pluck-${uid}`;

  let kind = $state<PluckKind>(initial);
  let decay = $state(40);
  let amount = $state(65);
  let cutoff = $state(30);
  let sustain = $state(false);
  let reverb = $state(false);
  let playing = $state(false);
  let moment = $state(-1);
  let voice: Pluck | null = null;
  let frame = 0;

  const settings = $derived<PluckStabSettings>({ kind, decay: decay / 100, amount: amount / 100, cutoff: cutoff / 100, sustain, reverb });
  const plotY = (hz: number): number => HEIGHT - 6 - ((Math.min(HIGH, Math.max(LOW, Math.log2(hz))) - LOW) / (HIGH - LOW)) * (HEIGHT - 16);
  const path = $derived(linePath(Array.from({ length: 481 }, (_, step) => [(step / 480) * WIDTH, plotY(pluckCutoffAt(settings, (step / 480) * BAR))] as [number, number])));
  const starts = $derived(pluckStarts(kind).map((start) => (start / BAR) * WIDTH));
  const dot = $derived.by(() => {
    if (moment < 0) return null;
    const time = moment % BAR;
    return { x: (time / BAR) * WIDTH, y: plotY(pluckCutoffAt(settings, time)) };
  });

  const num = (value: number, digits = 1): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const ms = (seconds: number): string => (seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${num(seconds)} s`);
  const ui = {
    pluck: { fr: 'Pluck', en: 'Pluck' },
    stab: { fr: 'Stab', en: 'Stab' },
    decay: { fr: 'Decay', en: 'Decay' },
    amount: { fr: 'Enveloppe', en: 'Envelope' },
    cutoff: { fr: 'Cutoff', en: 'Cutoff' },
    sustain: { fr: 'Sustain à fond', en: 'Full sustain' },
    reverb: { fr: 'Reverb', en: 'Reverb' },
    bar: { fr: 'une mesure', en: 'one bar' },
  };
  const note = $derived(
    sustain
      ? { fr: 'Sustain à fond : la note tient tant que la touche est enfoncée, le filtre reste ouvert. Ce n’est plus un pluck, juste une note courte.', en: 'Full sustain: the note holds while the key is down and the filter stays open. No longer a pluck, just a short note.' }
      : kind === 'pluck'
        ? { fr: 'Attaque nulle, decay, pas de sustain, sur le filtre et sur le volume : chaque note claque, brillante, puis s’éteint en s’assombrissant.', en: 'No attack, a decay, no sustain, on filter and volume: each note snaps, bright, then dies away darker.' }
        : { fr: 'Une seule touche joue tout l’accord mineur de septième, transposé tel quel : c’est la mémoire d’accord. Filtre fermé, ouvert d’un coup bref.', en: 'A single key plays the whole minor seventh chord, transposed as is: that’s chord memory. Closed filter, opened by a brief snap.' },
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
    voice = playPluckStab(settings);
    if (!voice) return;
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  // La reverb se monte au départ : la changer relance l'écoute avec la nouvelle ; le reste vaut à la note suivante.
  $effect(() => {
    void reverb;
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
    <span class="chip-icon"><Icon name="envelope" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each starts as x (x)}
      <line x1={x} x2={x} y1="14" y2={HEIGHT} stroke="var(--border)" stroke-dasharray="3 3" />
    {/each}
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    {#if dot}
      <circle cx={dot.x} cy={dot.y} r="4" fill="var(--signal)" />
    {/if}
    <text x="4" y="10" class="plot__label">cutoff</text>
    <text x={WIDTH - 4} y="10" text-anchor="end" class="plot__label">{ui.bar[lang]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {PLUCK_KINDS.indexOf(kind)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PLUCK_KINDS as option (option)}
      <button class="seg__item" aria-pressed={kind === option} onclick={() => (kind = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-decay" label={ui.decay[lang]} text={ms(pluckDecay(settings.decay))} bind:value={decay} />
    <Knob id="{id}-amount" label={ui.amount[lang]} text="{num(pluckAmount(settings.amount))} oct" bind:value={amount} />
    <Knob id="{id}-cutoff" label={ui.cutoff[lang]} text="{Math.round(pluckCutoff(settings.cutoff))} Hz" bind:value={cutoff} />
  </div>
  <div class="row-controls">
    <button class="toggle-pill" aria-pressed={sustain} onclick={() => (sustain = !sustain)}>{ui.sustain[lang]}</button>
    <button class="toggle-pill" aria-pressed={reverb} onclick={() => (reverb = !reverb)}>{ui.reverb[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
