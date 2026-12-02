<script lang="ts">
  // Labo basse acid : un motif original de 16 pas tourne en boucle, on joue des potards de la TB-303
  // (CUTOFF, RESONANCE, ENV MOD, DECAY) pendant qu'il tourne, comme on le fait avec la vraie machine.
  // La bande de pas montre accents (case pleine) et liaisons (trait prolongé). Le tracé montre
  // l'ouverture du filtre sur deux pas : une note normale puis une note accentuée.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import StepStrip from '../components/StepStrip.svelte';
  import { exclusive } from '../lib/audio';
  import { ACID_STEP, acidPattern, playAcid, type Acid, type AcidSettings } from '../lib/acid';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 80;
  const uid = $props.id();
  const id = `acid-${uid}`;

  let wave = $state<'saw' | 'square'>('saw');
  let cutoff = $state(25);
  let resonance = $state(70);
  let envMod = $state(55);
  let decay = $state(35);
  let accent = $state(true);
  let slide = $state(true);
  let drive = $state(false);
  let playing = $state(false);
  let current = $state(-1);
  let voice: Acid | null = null;
  let frame = 0;

  const settings = $derived<AcidSettings>({ wave, cutoff: cutoff / 100, resonance: resonance / 100, envMod: envMod / 100, decay: decay / 100, accent, slide, drive });
  const cells = $derived(acidPattern({ accent, slide }).map((cell) => ({ pitch: cell.midi === null ? null : (cell.midi - 36) / 12, accent: cell.accent, slide: cell.slide })));

  /** Ouverture du filtre (0 à 1) sur deux pas : normal puis accentué. */
  const sweep = $derived.by(() => {
    const span = 2 * ACID_STEP;
    const length = 0.08 + 1.4 * (decay / 100) ** 2;
    const points = Array.from({ length: 201 }, (_, step) => (step / 200) * span);
    return linePath(
      points.map((time) => {
        const accented = accent && time >= ACID_STEP;
        const local = time % ACID_STEP;
        const fall = Math.exp(-local / ((accented ? Math.min(length, 0.25) : length) / 3));
        const depth = (envMod / 100) * 0.6 + (accented ? 0.25 : 0);
        const open = Math.min(1, 0.1 + 0.5 * (cutoff / 100) + depth * fall);
        return [(time / span) * WIDTH, 74 - 66 * open] as [number, number];
      }),
    );
  });

  const ui = {
    saw: { fr: 'Scie', en: 'Saw' },
    square: { fr: 'Carré', en: 'Square' },
    cutoff: { fr: 'Cutoff', en: 'Cutoff' },
    resonance: { fr: 'Resonance', en: 'Resonance' },
    envMod: { fr: 'Env Mod', en: 'Env Mod' },
    decay: { fr: 'Decay', en: 'Decay' },
    accent: { fr: 'Accents', en: 'Accents' },
    slide: { fr: 'Liaisons', en: 'Slides' },
    drive: { fr: 'Saturation', en: 'Drive' },
    normal: { fr: 'normal', en: 'normal' },
    accented: { fr: 'accent', en: 'accent' },
    filter: { fr: 'filtre', en: 'filter' },
    pattern: { fr: 'Le motif, 16 pas', en: 'The pattern, 16 steps' },
  };
  const note = $derived(
    !accent && !slide
      ? { fr: 'Sans accents ni liaisons : les seize notes se ressemblent, le motif devient une mitraillette. C’est le séquenceur qui fait l’acid.', en: 'Without accents or slides: all sixteen notes sound alike, the pattern turns into a machine gun. The sequencer is what makes acid.' }
      : resonance > 80 && envMod > 60
        ? { fr: 'Résonance et enveloppe hautes : chaque note « couine ». Tourne lentement CUTOFF : c’est le geste acid.', en: 'High resonance and envelope: every note squelches. Turn CUTOFF slowly: that is the acid gesture.' }
        : drive
          ? { fr: 'Saturé : le son grogne et se tasse, comme une 303 passée dans une pédale de distorsion.', en: 'Driven: the sound growls and thickens, like a 303 through a distortion pedal.' }
          : { fr: 'Tourne CUTOFF, RESONANCE, ENV MOD et DECAY pendant que le motif tourne. Les accents claquent, les liaisons glissent.', en: 'Turn CUTOFF, RESONANCE, ENV MOD and DECAY while the pattern loops. Accents snap, slides glide.' },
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
    voice = playAcid(settings);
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
    <span class="chip-icon"><Icon name="filter" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1={WIDTH / 2} x2={WIDTH / 2} y1="4" y2={HEIGHT - 4} stroke="var(--border)" stroke-dasharray="3 3" />
    <line x1="0" x2={WIDTH} y1="74" y2="74" stroke="var(--border)" />
    <path d={sweep} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    <text x="4" y="12" class="plot__label">{ui.filter[lang]} · {ui.normal[lang]}</text>
    {#if accent}
      <text x={WIDTH / 2 + 4} y="12" class="plot__label">{ui.accented[lang]}</text>
    {/if}
  </svg>
  <StepStrip {cells} {current} label={ui.pattern[lang]} />
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {wave === 'saw' ? 0 : 1}">
    <span class="seg__thumb" aria-hidden="true"></span>
    <button class="seg__item" aria-pressed={wave === 'saw'} onclick={() => (wave = 'saw')}>{ui.saw[lang]}</button>
    <button class="seg__item" aria-pressed={wave === 'square'} onclick={() => (wave = 'square')}>{ui.square[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-cutoff" label={ui.cutoff[lang]} text="{cutoff} %" bind:value={cutoff} />
    <Knob id="{id}-resonance" label={ui.resonance[lang]} text="{resonance} %" bind:value={resonance} />
    <Knob id="{id}-env" label={ui.envMod[lang]} text="{envMod} %" bind:value={envMod} />
    <Knob id="{id}-decay" label={ui.decay[lang]} text="{decay} %" bind:value={decay} />
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={accent} onclick={() => (accent = !accent)}>{ui.accent[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={slide} onclick={() => (slide = !slide)}>{ui.slide[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={drive} onclick={() => (drive = !drive)}>{ui.drive[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
