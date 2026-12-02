<script lang="ts">
  // Labo ensemble de cordes (Synth Secrets n° 46 et 47) : la construction de Reid étape par étape, sur un
  // accord tenu. Le tracé montre la hauteur de chaque composante (en cents autour de la note) sur deux
  // secondes, comme les figures de Reid : une scie seule est une ligne plate ; la PWM porte deux hauteurs
  // par oscillateur, l'une fixe, l'autre qui passe au-dessus puis au-dessous (dessin symbolique).
  // Étape, désaccord et profondeur agissent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { motion, playEnsemble, secondOffset, type EnsembleMode, type EnsembleSettings, type EnsembleVoice } from '../lib/ensemble';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const MODES: EnsembleMode[] = ['one', 'two', 'vibrato', 'random', 'pwm', 'saws'];
  const WIDTH = 320;
  const HEIGHT = 110;
  const SPAN = 2.4;
  /** Échelle verticale : de −30 à +50 cents. */
  const LOW = -30;
  const HIGH = 50;
  const uid = $props.id();
  const id = `ensemble-${uid}`;

  let mode = $state<EnsembleMode>('two');
  let detune = $state(8);
  let depth = $state(60);
  let playing = $state(false);
  let voice: EnsembleVoice | null = null;

  const settings = $derived<EnsembleSettings>({ mode, detune, depth: depth / 100 });
  const x = (time: number): number => (time / SPAN) * WIDTH;
  const y = (cents: number): number => HEIGHT - ((cents - LOW) / (HIGH - LOW)) * (HEIGHT - 8);
  const trace = (at: (time: number) => number): string =>
    linePath(Array.from({ length: 241 }, (_, step) => {
      const time = (step / 240) * SPAN;
      return [x(time), y(at(time))] as [number, number];
    }));

  /** Composantes : [tracé, est-ce le second oscillateur]. */
  const lines = $derived.by((): [string, boolean][] => {
    if (mode === 'one') return [[trace(() => 0), false]];
    if (mode === 'pwm') {
      // Hauteur « mobile » de la PWM : au-dessus quand la largeur s'élargit, au-dessous quand elle se resserre.
      const swing = (time: number): number => 9 * settings.depth * Math.sign(motion('pwm', time + 0.001) - motion('pwm', time));
      return [
        [trace(() => 0), false],
        [trace((time) => swing(time)), false],
        [trace(() => detune), true],
        [trace((time) => detune + swing(time + 0.25)), true],
      ];
    }
    return [
      [trace(() => 0), false],
      [trace((time) => secondOffset(settings, time)), true],
    ];
  });

  const ui = {
    modes: {
      one: { fr: 'Une scie', en: 'One saw' },
      two: { fr: 'Deux scies', en: 'Two saws' },
      vibrato: { fr: 'Vibrato', en: 'Vibrato' },
      random: { fr: 'Hasard', en: 'Random' },
      pwm: { fr: 'PWM', en: 'PWM' },
      saws: { fr: 'Sans PWM', en: 'No PWM' },
    },
    detune: { fr: 'Désaccord', en: 'Detune' },
    depth: { fr: 'Modulation', en: 'Modulation' },
    cents: { fr: 'cents', en: 'cents' },
    note: {
      one: { fr: 'Une scie seule, filtre ouvert à mi-course : un bourdonnement d’orgue bon marché.', en: 'A single saw, filter half open: a cheap organ buzz.' },
      two: { fr: 'Deux scies à quelques cents d’écart : elles battent, le son s’épaissit. Trop d’écart, et il sonne faux.', en: 'Two saws a few cents apart: they beat, the sound thickens. Too far apart, and it sounds out of tune.' },
      vibrato: { fr: 'Un triangle fait varier l’écart entre les deux scies : plus riche, mais la modulation reste régulière.', en: 'A triangle varies the gap between the two saws: richer, but the modulation stays regular.' },
      random: { fr: 'Des paliers au hasard à la place du triangle : plus de motif qui revient, le son devient instable, « humain ».', en: 'Random steps instead of the triangle: no repeating pattern, the sound turns unstable, “human”.' },
      pwm: { fr: 'Deux impulsions dont la largeur bouge : chacune porte deux hauteurs, soit quatre en tout. L’effet de chœur vient de là.', en: 'Two pulses whose width moves: each carries two pitches, four in all. That is where the chorus comes from.' },
      saws: { fr: 'Deux scies, l’une poussée un peu au-dessus puis au-dessous par un carré lent : presque le son de la PWM, sans PWM.', en: 'Two saws, one nudged slightly above then below by a slow square: almost the sound of PWM, without PWM.' },
    },
  };
  const text = $derived(ui.note[mode][lang]);

  function halt(): void {
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playEnsemble(settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
    };
    playing = true;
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
    <span class="chip-icon"><Icon name="stack" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 4}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--border)" />
    <text x="2" y={y(0) + 11} class="plot__label">0 {ui.cents[lang]}</text>
    {#each lines as [path, second], index (index)}
      <path d={path} fill="none" stroke={second ? 'var(--ink)' : 'var(--signal)'} stroke-width={second ? 1.5 : 2.2} stroke-dasharray={second ? '4 3' : undefined} stroke-linejoin="round" opacity={second ? 0.85 : 1} />
    {/each}
  </svg>
  <div class="presets presets--two" role="group">
    {#each MODES as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={mode === name} onclick={() => (mode = name)}>{ui.modes[name][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-detune" label={ui.detune[lang]} text="{detune} {ui.cents[lang]}" max={40} bind:value={detune} disabled={mode === 'one'} />
    <Knob id="{id}-depth" label={ui.depth[lang]} text="{depth} %" bind:value={depth} disabled={mode === 'one' || mode === 'two'} />
  </div>
  <p class="data-card__note" aria-live="polite">{text}</p>
</section>
