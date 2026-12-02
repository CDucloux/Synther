<script lang="ts">
  import { exclusive } from '../lib/audio';
  // Deux copies d'une même onde, la seconde décalée de 0 à 360° : tracés des deux ondes et de leur somme,
  // écoute de la somme. Sinus : addition à 0°, silence à 180°. Dent de scie : à 180°, les harmoniques
  // impaires s'annulent, les paires s'ajoutent : une scie une octave plus haut (Synth Secrets 4).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Slider from '../components/Slider.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { t, type Lang } from '../lib/i18n';
  import { startMix, type MixVoice } from '../lib/phase';

  interface Props {
    lang: Lang;
    title: string;
    freq?: number;
  }
  let { lang, title, freq = 110 }: Props = $props();

  type Shape = 'sine' | 'sawtooth';
  const SHAPES: Shape[] = ['sine', 'sawtooth'];
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `phase-${uid}`;

  let shape = $state<Shape>('sine');
  let degrees = $state(0);
  let playing = $state(false);
  let voice: MixVoice | null = null;

  const delay = $derived(degrees / 360 / freq);

  const ui = {
    shapes: { sine: { fr: 'Sinus', en: 'Sine' }, sawtooth: { fr: 'Dent de scie', en: 'Sawtooth' } },
    phase: { fr: 'Décalage de la copie', en: 'Offset of the copy' },
    delay: { fr: 'soit un retard de', en: 'that is a delay of' },
    sum: { fr: 'somme', en: 'sum' },
    notes: {
      add: {
        fr: 'En phase : les deux ondes s’additionnent, le son est deux fois plus ample.',
        en: 'In phase: the two waves add up, the sound is twice as large.',
      },
      cancel: {
        fr: 'Décalage d’une demi-période (180°) : chaque creux tombe sur une bosse. Les sinus s’annulent, silence.',
        en: 'Half a period offset (180°): every trough meets a peak. The sines cancel, silence.',
      },
      octave: {
        fr: 'À 180°, la fondamentale et les harmoniques impaires s’annulent, les paires s’ajoutent : il reste une dent de scie une octave plus haut.',
        en: 'At 180°, the fundamental and odd harmonics cancel, the even ones add up: a sawtooth an octave higher is left.',
      },
      between: {
        fr: 'Entre les deux : chaque harmonique est plus ou moins renforcée ou affaiblie, selon son propre décalage.',
        en: 'In between: each harmonic is more or less reinforced or weakened, depending on its own offset.',
      },
      sineBetween: {
        fr: 'Entre les deux : l’amplitude de la somme se situe entre le double et le silence.',
        en: 'In between: the sum’s amplitude lies between double and silence.',
      },
    },
  };

  const note = $derived(
    degrees % 360 === 0
      ? ui.notes.add[lang]
      : degrees === 180
        ? (shape === 'sine' ? ui.notes.cancel : ui.notes.octave)[lang]
        : (shape === 'sine' ? ui.notes.sineBetween : ui.notes.between)[lang],
  );

  const wave = (phase: number) => {
    const cycle = ((phase % 1) + 1) % 1;
    return shape === 'sine' ? Math.sin(2 * Math.PI * cycle) : 2 * cycle - 1;
  };

  function trace(kind: 'a' | 'b' | 'sum'): string {
    const periods = 2;
    const steps = 300;
    const offset = degrees / 360;
    const points: string[] = [];
    for (let index = 0; index <= steps; index++) {
      const x = (index / steps) * periods;
      const a = wave(x);
      const b = wave(x - offset);
      const value = kind === 'a' ? a : kind === 'b' ? b : a + b;
      const scale = kind === 'sum' ? 14 : 14;
      points.push(`${index ? 'L' : 'M'}${((index / steps) * 300).toFixed(1)} ${(32 - value * scale).toFixed(1)}`);
    }
    return points.join(' ');
  }
  const paths = $derived({ a: trace('a'), b: trace('b'), sum: trace('sum') });

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      solo.claim();
      voice = startMix({ source: shape, freq, delay, copy: true });
      playing = voice !== null;
    }
  }

  function choose(next: Shape): void {
    if (next === shape) return;
    shape = next;
    if (playing) {
      voice?.stop();
      solo.claim();
      voice = startMix({ source: shape, freq, delay, copy: true });
    }
  }

  // Lire le réglage avant de tester la voix : sinon Svelte ne le suit pas tant que rien ne joue.
  $effect(() => {
    const next = delay;
    voice?.setDelay(next);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    voice?.stop(); voice = null; playing = false;
  });
  onDestroy(() => voice?.stop());
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>

  <div class="seg" role="group" style="--seg-count: {SHAPES.length}; --seg-index: {SHAPES.indexOf(shape)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SHAPES as kind (kind)}
      <button class="seg__item" aria-pressed={kind === shape} onclick={() => choose(kind)}>{ui.shapes[kind][lang]}</button>
    {/each}
  </div>

  <svg class="phase__scope" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="32" x2="300" y2="32" class="phase__axis"></line>
    <path d={paths.a} class="phase__copy"></path>
    <path d={paths.b} class="phase__copy phase__copy--b"></path>
  </svg>
  <svg class="phase__scope" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="32" x2="300" y2="32" class="phase__axis"></line>
    <path d={paths.sum} class="phase__sum"></path>
    <text x="296" y="10" class="phase__tag">{ui.sum[lang]}</text>
  </svg>

  <div class="phase__line">
    <label class="card__label" for={id}>{ui.phase[lang]}</label>
    <span class="mono">{degrees}°</span>
  </div>
  <Slider id={id} min={0} max={360} step={15} bind:value={degrees} />
  <span class="mono phase__delay">{ui.delay[lang]} {(delay * 1000).toLocaleString(lang, { maximumFractionDigits: 2 })} ms · {freq} Hz</span>
  <p class="data-card__note" aria-live="polite">{note}</p>
</section>

<style>
  .phase__scope {
    width: 100%;
    height: 64px;
  }
  .phase__axis {
    stroke: var(--border);
    stroke-width: 1;
  }
  .phase__copy {
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }
  .phase__copy--b {
    stroke-dasharray: 4 3;
  }
  .phase__sum {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .phase__tag {
    font: 600 9px var(--font-sans);
    fill: var(--muted);
    text-anchor: end;
  }
  .phase__line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .phase__delay {
    color: var(--muted);
    font-size: 12px;
  }
</style>
