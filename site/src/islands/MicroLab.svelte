<script lang="ts">
  // Labo microtonal : une octave de Do à Do en 24 quarts de ton (règle de 0 à 1200 cents). En « Accord »,
  // Do, une tierce réglable au cent près et Sol tenus ensemble ; en « Échelle », Do à Do par demi-tons ou
  // par quarts de ton. Réglages en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { MICRO_MODES, playMicro, type MicroMode, type MicroPlayer, type MicroSettings } from '../lib/microtones';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  const WIDTH = 320;
  const HEIGHT = 74;
  const LEFT = 12;
  const SPAN = WIDTH - 2 * LEFT;
  const x = (cents: number): number => LEFT + (cents / 1200) * SPAN;

  let mode = $state<MicroMode>('third');
  let third = $state(350);
  let step = $state<50 | 100>(50);
  let playing = $state(false);
  let current = $state(-1);
  let voice: MicroPlayer | null = null;
  let frame = 0;

  const settings = $derived<MicroSettings>({ mode, third, step });

  const NAMES = {
    fr: ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'],
    en: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'],
  };
  const NATURALS = [0, 200, 400, 500, 700, 900, 1100, 1200];
  const ticks = Array.from({ length: 25 }, (_, index) => index * 50);
  const marks = $derived(mode === 'third' ? [0, third, 700] : current >= 0 ? [current] : []);

  const PRESETS = [
    { cents: 300, fr: 'mineure', en: 'minor' },
    { cents: 350, fr: 'neutre', en: 'neutral' },
    { cents: 386, fr: 'juste 5:4', en: 'just 5:4' },
    { cents: 400, fr: 'majeure', en: 'major' },
  ];
  const modeNames: Record<MicroMode, { fr: string; en: string }> = {
    third: { fr: 'Accord', en: 'Chord' },
    ladder: { fr: 'Échelle', en: 'Scale' },
  };
  const STEPS = [100, 50] as const;
  const stepNames = { 100: { fr: 'Demi-tons', en: 'Semitones' }, 50: { fr: 'Quarts de ton', en: 'Quarter tones' } };
  const note = $derived.by(() => {
    if (mode === 'ladder')
      return step === 50
        ? { fr: '24 pas de 50 cents : deux fois plus de notes que sur un piano, chaque pas sonne « entre deux touches ».', en: '24 steps of 50 cents: twice as many notes as a piano, each step sounds "between two keys".' }
        : { fr: '12 pas de 100 cents : la gamme chromatique du piano.', en: '12 steps of 100 cents: the piano’s chromatic scale.' };
    if (third < 325) return { fr: `${third} cents : tierce mineure, couleur sombre.`, en: `${third} cents: minor third, dark colour.` };
    if (third < 375) return { fr: `${third} cents : tierce neutre, ni mineure ni majeure. Elle n’existe pas sur un piano.`, en: `${third} cents: neutral third, neither minor nor major. It does not exist on a piano.` };
    return { fr: `${third} cents : tierce majeure (la tierce « juste » 5:4 vaut 386 cents, le piano 400).`, en: `${third} cents: major third (the "just" 5:4 third is 386 cents, the piano 400).` };
  });
  const ui = { third: { fr: 'Tierce', en: 'Third' }, mode: { fr: 'Écoute', en: 'Listen' }, step: { fr: 'Pas', en: 'Step' } };

  function animate(): void {
    if (!voice) return;
    current = voice.current;
    frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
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
    voice = playMicro(settings);
    if (!voice) return;
    playing = true;
    animate();
  }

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
    <span class="chip-icon"><Icon name="tuning" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1={LEFT} x2={WIDTH - LEFT} y1="30" y2="30" stroke="var(--border)" />
    {#each ticks as cents (cents)}
      <line x1={x(cents)} x2={x(cents)} y1={cents % 100 ? 24 : 16} y2={cents % 100 ? 36 : 44} stroke={cents % 100 ? 'var(--muted)' : 'var(--ink)'} stroke-width={cents % 100 ? 1 : 1.5} />
    {/each}
    {#each NATURALS as cents, index (index)}
      <text class="plot__label" x={x(cents)} y="60" text-anchor="middle">{NAMES[lang][index]}</text>
    {/each}
    {#each marks as cents, index (index)}
      <circle cx={x(cents)} cy="30" r="5.5" fill="var(--signal)" />
    {/each}
  </svg>
  <div class="seg" role="group" aria-label={ui.mode[lang]} style="--seg-count: {MICRO_MODES.length}; --seg-index: {MICRO_MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MICRO_MODES as option (option)}
      <button class="seg__item" aria-pressed={mode === option} onclick={() => (mode = option)}>{modeNames[option][lang]}</button>
    {/each}
  </div>
  {#if mode === 'third'}
    <div class="presets" role="group" aria-label={ui.third[lang]}>
      {#each PRESETS as preset (preset.cents)}
        <button class="preset-chip" aria-pressed={third === preset.cents} onclick={() => (third = preset.cents)}>{preset[lang]}</button>
      {/each}
    </div>
    <div class="knobs">
      <Knob id="{uid}-third" label={ui.third[lang]} text="{third} ¢" min={250} max={450} step={1} bind:value={third} />
    </div>
  {:else}
    <div class="seg" role="group" aria-label={ui.step[lang]} style="--seg-count: {STEPS.length}; --seg-index: {STEPS.indexOf(step)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each STEPS as option (option)}
        <button class="seg__item" aria-pressed={step === option} onclick={() => (step = option)}>{stepNames[option][lang]}</button>
      {/each}
    </div>
  {/if}
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
