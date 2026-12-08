<script lang="ts">
  // Labo arpège : un accord de la mineur tenu, égrené en doubles croches. Le tracé montre le cutoff sur deux
  // mesures (le mouvement) et les accents de chaque temps ; la bande de pas, les notes du cycle. Mode,
  // étendue, gate, accents et mouvement agissent en direct (au pas suivant, ou au cycle suivant pour les notes).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import StepStrip from '../components/StepStrip.svelte';
  import { exclusive } from '../lib/audio';
  import { ARP_BEAT, ARP_MODES, ARP_MOTION_STEPS, arpAccented, arpCutoff, arpNotes, playArpeggio, type Arpeggio, type ArpMode, type ArpSettings } from '../lib/arpeggio';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 90;
  const uid = $props.id();
  const id = `arp-${uid}`;

  let mode = $state<ArpMode>('up');
  let range = $state(0);
  let gate = $state(50);
  let accent = $state(60);
  let motion = $state(0);
  let playing = $state(false);
  let current = $state(-1);
  let count = $state(-1);
  let played = $state<number[] | null>(null);
  let voice: Arpeggio | null = null;
  let frame = 0;

  const octaves = $derived(1 + Math.round(range / 50));
  const settings = $derived<ArpSettings>({ mode, octaves, gate: 0.1 + 0.9 * (gate / 100), accent: accent / 100, motion: motion / 100 });
  const notes = $derived(played ?? arpNotes({ mode, octaves }));
  const cells = $derived.by(() => {
    const low = Math.min(...notes);
    const span = Math.max(1, Math.max(...notes) - low);
    return notes.map((midi) => ({ pitch: (midi - low) / span }));
  });

  /** Ordonnée d'un cutoff (Hz), en échelle logarithmique. */
  const LOW = Math.log2(arpCutoff(0, 0));
  const SPAN = Math.log2(arpCutoff(1, ARP_MOTION_STEPS / 2)) - LOW;
  function plotY(hz: number): number {
    return HEIGHT - 22 - ((Math.log2(hz) - LOW) / SPAN) * (HEIGHT - 38);
  }
  /** Cutoff sur deux mesures. */
  const cutoff = $derived(linePath(Array.from({ length: ARP_MOTION_STEPS + 1 }, (_, step) => [(step / ARP_MOTION_STEPS) * WIDTH, plotY(arpCutoff(motion / 100, step))] as [number, number])));
  const beats = Array.from({ length: ARP_MOTION_STEPS }, (_, step) => step).filter(arpAccented);

  const ui = {
    up: { fr: 'Montant', en: 'Up' },
    down: { fr: 'Descendant', en: 'Down' },
    updown: { fr: 'Aller-retour', en: 'Up/down' },
    random: { fr: 'Hasard', en: 'Random' },
    range: { fr: 'Étendue', en: 'Range' },
    gate: { fr: 'Gate', en: 'Gate' },
    accent: { fr: 'Accents', en: 'Accents' },
    motion: { fr: 'Mouvement', en: 'Motion' },
    octave: { fr: 'oct.', en: 'oct.' },
    cutoff: { fr: 'cutoff, deux mesures', en: 'cutoff, two bars' },
    cycle: { fr: 'Le cycle de notes', en: 'The note cycle' },
  };
  const note = $derived(
    motion === 0
      ? mode === 'random'
        ? { fr: 'Au hasard : une note de l’accord tirée à chaque pas. Ça tourne sans jamais se répéter, mais le timbre reste figé. Monte MOUVEMENT.', en: 'Random: a chord note drawn on every step. It never repeats, but the tone stays frozen. Raise MOTION.' }
        : { fr: `Cycle de ${notes.length} notes contre 4 doubles croches par temps : les accents tombent chaque fois sur une autre note. Le timbre reste figé : monte MOUVEMENT.`, en: `A ${notes.length}-note cycle against 4 sixteenths per beat: the accents land on a different note each time. The tone stays frozen: raise MOTION.` }
      : gate < 30
        ? { fr: 'Gate courte : chaque note est piquée, il reste du silence entre elles. Le cutoff qui bouge fait respirer la séquence.', en: 'Short gate: each note is staccato, with silence in between. The moving cutoff makes the sequence breathe.' }
        : { fr: 'Le cutoff monte et redescend sur deux mesures : les mêmes notes changent de couleur. C’est ce qui évite le « disque rayé ».', en: 'The cutoff rises and falls over two bars: the same notes change colour. That is what avoids the “broken record”.' },
  );

  function animate(): void {
    current = voice?.step ?? -1;
    count = voice ? voice.count % ARP_MOTION_STEPS : -1;
    played = voice ? [...voice.notes] : null;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    current = -1;
    count = -1;
    played = null;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playArpeggio(settings);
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
    {#each beats as beat (beat)}
      <line x1={(beat / ARP_MOTION_STEPS) * WIDTH} x2={(beat / ARP_MOTION_STEPS) * WIDTH} y1={HEIGHT - 2} y2={HEIGHT - 2 - 8 * (0.25 + accent / 100)} stroke="var(--muted)" stroke-width="2" />
    {/each}
    <path d={cutoff} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    {#if count >= 0}
      <circle cx={(count / ARP_MOTION_STEPS) * WIDTH} cy={plotY(arpCutoff(motion / 100, count))} r="4" fill="var(--signal)" />
    {/if}
    <text x={WIDTH - 2} y="10" text-anchor="end" class="plot__label">{ui.cutoff[lang]}</text>
  </svg>
  <StepStrip {cells} {current} label={ui.cycle[lang]} />
  <div class="seg" role="group" aria-label={title} style="--seg-count: 4; --seg-index: {ARP_MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each ARP_MODES as option (option)}
      <button class="seg__item" aria-pressed={mode === option} onclick={() => (mode = option)}>{ui[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-range" label={ui.range[lang]} text="{octaves} {ui.octave[lang]}" bind:value={range} step={50} />
    <Knob id="{id}-gate" label={ui.gate[lang]} text="{Math.round(100 * settings.gate)} %" bind:value={gate} />
    <Knob id="{id}-accent" label={ui.accent[lang]} text="{accent} %" bind:value={accent} />
    <Knob id="{id}-motion" label={ui.motion[lang]} text="{motion} %" bind:value={motion} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
