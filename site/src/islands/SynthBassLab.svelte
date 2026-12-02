<script lang="ts">
  // Labo basses de synthé : une même ligne en croches jouée en boucle par trois familles (ronde, pincée,
  // sub). Le tracé montre le volume (violet) et l'ouverture du filtre (pointillé) d'une note ; la bande
  // de pas suit la ligne. Famille, coupure, enveloppe, sub-octave et résonance agissent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import StepStrip from '../components/StepStrip.svelte';
  import { exclusive } from '../lib/audio';
  import { linePath } from '../lib/plot';
  import { BASS_LINE, BASS_SHAPES, BASS_STEP, playSynthBass, type BassKind, type SynthBass, type SynthBassSettings } from '../lib/synth-bass';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const KINDS: BassKind[] = ['round', 'plucked', 'sub'];
  const WIDTH = 320;
  const HEIGHT = 90;
  /** Deux croches. */
  const SPAN = 2 * BASS_STEP;
  const uid = $props.id();
  const id = `bass-${uid}`;

  let kind = $state<BassKind>('round');
  let cutoff = $state(30);
  let envelope = $state(50);
  let sub = $state(false);
  let resonance = $state(false);
  let playing = $state(false);
  let current = $state(-1);
  let voice: SynthBass | null = null;
  let frame = 0;

  const settings = $derived<SynthBassSettings>({ kind, cutoff: cutoff / 100, envelope: envelope / 100, sub, resonance });
  const x = (time: number): number => (time / SPAN) * WIDTH;

  /** Volume et filtre d'une note : attaque, chute vers le maintien, relâchement à la fermeture de la porte. */
  function shape([attack, decay, sustain, release]: [number, number, number, number], gate: number) {
    return (time: number): number => {
      const held = (at: number): number => (at < attack ? at / attack : sustain + (1 - sustain) * Math.exp(-(at - attack) / (decay / 3)));
      if (time < gate) return held(time);
      return held(gate) * Math.exp(-(time - gate) / (release / 3));
    };
  }

  const curves = $derived.by(() => {
    const form = BASS_SHAPES[kind];
    const gate = BASS_STEP * form.gate;
    const points = Array.from({ length: 201 }, (_, step) => (step / 200) * SPAN);
    const level = shape(form.amp, gate);
    const filter = shape(form.filter, gate);
    const open = kind === 'sub' ? 0 : envelope / 100;
    return {
      level: linePath(points.map((time) => [x(time), 82 - 62 * level(time % BASS_STEP)] as [number, number])),
      filter: linePath(points.map((time) => [x(time), 82 - 62 * (0.15 + 0.85 * cutoff / 100 * 0.6 + open * 0.4 * filter(time % BASS_STEP)) ] as [number, number])),
    };
  });

  const low = Math.min(...BASS_LINE.map((step) => step.freq ?? Infinity));
  const high = Math.max(...BASS_LINE.map((step) => step.freq ?? 0));
  const cells = BASS_LINE.map((step) => ({ pitch: step.freq === null ? null : Math.log2(step.freq / low) / Math.log2(high / low) }));

  const ui = {
    kinds: {
      round: { fr: 'Ronde', en: 'Round' },
      plucked: { fr: 'Pincée', en: 'Plucked' },
      sub: { fr: 'Sub', en: 'Sub' },
    },
    cutoff: { fr: 'Coupure', en: 'Cutoff' },
    envelope: { fr: 'Enveloppe', en: 'Envelope' },
    sub: { fr: 'Octave en dessous', en: 'Octave below' },
    resonance: { fr: 'Résonance', en: 'Resonance' },
    level: { fr: 'volume', en: 'level' },
    filter: { fr: 'filtre', en: 'filter' },
    line: { fr: 'La ligne, pas à pas', en: 'The line, step by step' },
  };
  const note = $derived(
    resonance && kind !== 'sub'
      ? { fr: 'Résonance poussée : un sifflement apparaît et le bas maigrit. Sur une échelle Moog classique, plus de résonance = moins de grave.', en: 'Resonance pushed: a whistle appears and the low end thins. On a classic Moog ladder, more resonance means less bass.' }
      : kind === 'round'
        ? { fr: 'Ronde : le volume tient toute la note, le filtre s’ouvre un peu puis se referme. Un tapis sous le morceau.', en: 'Round: the level holds for the whole note, the filter opens a little then closes. A carpet under the track.' }
        : kind === 'plucked'
          ? { fr: 'Pincée : volume et filtre retombent tout de suite, sans maintien. Chaque note claque comme une corde.', en: 'Plucked: level and filter fall at once, no sustain. Each note snaps like a string.' }
          : { fr: 'Sub : un triangle presque nu. On le sent plus qu’on ne l’entend ; sur de petits haut-parleurs, il disparaît.', en: 'Sub: an almost bare triangle. You feel it more than hear it; on small speakers it vanishes.' },
  );

  function animate(): void {
    current = voice?.step ?? -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    current = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playSynthBass(settings);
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
    <span class="chip-icon"><Icon name="bass" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1={x(BASS_STEP)} x2={x(BASS_STEP)} y1="4" y2={HEIGHT - 4} stroke="var(--border)" stroke-dasharray="3 3" />
    <line x1="0" x2={WIDTH} y1="82" y2="82" stroke="var(--border)" />
    {#if kind !== 'sub'}
      <path d={curves.filter} fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3" stroke-linejoin="round" opacity="0.85" />
    {/if}
    <path d={curves.level} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    <text x={WIDTH - 2} y="12" text-anchor="end" class="plot__label">{ui.level[lang]}{kind !== 'sub' ? ` · ${ui.filter[lang]} - - -` : ''}</text>
  </svg>
  <StepStrip {cells} {current} label={ui.line[lang]} />
  <div class="presets" role="group">
    {#each KINDS as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={kind === name} onclick={() => (kind = name)}>{ui.kinds[name][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-cutoff" label={ui.cutoff[lang]} text="{cutoff} %" bind:value={cutoff} disabled={kind === 'sub'} />
    <Knob id="{id}-envelope" label={ui.envelope[lang]} text="{envelope} %" bind:value={envelope} disabled={kind === 'sub'} />
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={sub} onclick={() => (sub = !sub)}>{ui.sub[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={resonance} onclick={() => (resonance = !resonance)}>{ui.resonance[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
