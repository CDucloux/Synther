<script lang="ts">
  // Labo lead : une mélodie originale à grands sauts, jouée en boucle par une voix mono. Le tracé montre
  // la hauteur sur les six premières notes : marches nettes en jeu détaché, glissés en jeu lié (glide),
  // ondulation de la molette (vibrato). Jeu, glide, molette et saturation agissent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import StepStrip from '../components/StepStrip.svelte';
  import { exclusive } from '../lib/audio';
  import { LEAD_EIGHTH, LEAD_LENGTHS, LEAD_NOTES, leadGlide, playLead, type Lead, type LeadSettings } from '../lib/lead';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 90;
  const SHOWN = 6;
  const uid = $props.id();
  const id = `lead-${uid}`;

  let legato = $state(true);
  let glide = $state(40);
  let wheel = $state(0);
  let drive = $state(30);
  let playing = $state(false);
  let current = $state(-1);
  let voice: Lead | null = null;
  let frame = 0;

  const settings = $derived<LeadSettings>({ legato, glide: glide / 100, wheel: wheel / 100, drive: drive / 100 });
  const low = Math.min(...LEAD_NOTES);
  const high = Math.max(...LEAD_NOTES);
  const cells = $derived(LEAD_NOTES.map((midi, index) => ({ pitch: (midi - low) / (high - low), length: LEAD_LENGTHS[index], slide: legato && index < LEAD_NOTES.length - 1 })));

  /** Hauteur (demi-tons) dans le temps, sur les premières notes. */
  const pitch = $derived.by(() => {
    const starts: number[] = [];
    let at = 0;
    for (const length of LEAD_LENGTHS.slice(0, SHOWN)) {
      starts.push(at);
      at += length * LEAD_EIGHTH;
    }
    const span = at;
    const time = legato ? leadGlide(glide / 100) : 0;
    const depth = 0.6 * (wheel / 100);
    const points = Array.from({ length: 401 }, (_, step) => (step / 400) * span);
    let value = LEAD_NOTES[0];
    let last = 0;
    const y = (semitones: number): number => 82 - ((semitones - low + 1) / (high - low + 2)) * 74;
    return linePath(
      points.map((moment) => {
        const index = Math.max(0, starts.findLastIndex((start) => start <= moment));
        const target = LEAD_NOTES[index];
        const delta = moment - last;
        last = moment;
        value = time > 0 ? value + (target - value) * (1 - Math.exp((-4 * delta) / time)) : target;
        const vibrato = depth * Math.sin(2 * Math.PI * 5.5 * moment);
        return [(moment / span) * WIDTH, y(value + vibrato)] as [number, number];
      }),
    );
  });

  const ui = {
    detached: { fr: 'Détaché', en: 'Detached' },
    legato: { fr: 'Lié', en: 'Legato' },
    glide: { fr: 'Glide', en: 'Glide' },
    wheel: { fr: 'Molette', en: 'Mod wheel' },
    drive: { fr: 'Saturation', en: 'Drive' },
    pitch: { fr: 'hauteur', en: 'pitch' },
    melody: { fr: 'La mélodie', en: 'The melody' },
  };
  const note = $derived(
    !legato
      ? { fr: 'Détaché : chaque note repart de zéro, la hauteur saute d’un coup. Net, mais ça ne chante pas.', en: 'Detached: each note restarts from zero, the pitch jumps at once. Clean, but it does not sing.' }
      : glide === 0
        ? { fr: 'Lié sans glide : plus de nouvelle attaque, mais la hauteur saute encore. Monte GLIDE pour relier les notes.', en: 'Legato with no glide: no new attack, but the pitch still jumps. Raise GLIDE to join the notes.' }
        : wheel === 0
          ? { fr: 'Lié avec glide : les sauts glissent comme une voix. Pousse la molette pour ajouter le vibrato.', en: 'Legato with glide: the leaps slide like a voice. Push the wheel to add vibrato.' }
          : { fr: 'Glissé, vibrato, un peu de saturation : le lead chante. Trop de glide et la mélodie devient pâteuse.', en: 'Glide, vibrato, a little drive: the lead sings. Too much glide and the tune turns mushy.' },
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
    voice = playLead(settings);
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
    <span class="chip-icon"><Icon name="note" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <path d={pitch} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    <text x={WIDTH - 2} y={HEIGHT - 2} text-anchor="end" class="plot__label">{ui.pitch[lang]}</text>
  </svg>
  <StepStrip {cells} {current} label={ui.melody[lang]} />
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {legato ? 1 : 0}">
    <span class="seg__thumb" aria-hidden="true"></span>
    <button class="seg__item" aria-pressed={!legato} onclick={() => (legato = false)}>{ui.detached[lang]}</button>
    <button class="seg__item" aria-pressed={legato} onclick={() => (legato = true)}>{ui.legato[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-glide" label={ui.glide[lang]} text="{Math.round(leadGlide(glide / 100) * 1000)} ms" bind:value={glide} disabled={!legato} />
    <Knob id="{id}-wheel" label={ui.wheel[lang]} text="{wheel} %" bind:value={wheel} />
    <Knob id="{id}-drive" label={ui.drive[lang]} text="{drive} %" bind:value={drive} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
