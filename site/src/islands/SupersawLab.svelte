<script lang="ts">
  // Labo supersaw : une suite d'accords en 1, 3, 5 ou 7 scies par note. Le tracé montre où tombent les scies
  // d'une note autour de sa hauteur (en cents) et leur volume, d'après les mesures de Szabo sur le JP-8000.
  // Nombre de scies : à l'accord suivant ; DETUNE et MIX : en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { SAW_COUNTS, detuneAmount, mixLevels, playSupersaw, sawLayout, type Supersaw, type SupersawSettings } from '../lib/supersaw';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 110;
  /** Étendue du tracé : ±250 cents autour de la note. */
  const RANGE = 250;
  const uid = $props.id();
  const id = `supersaw-${uid}`;

  let saws = $state(7);
  let detune = $state(50);
  let mix = $state(60);
  let playing = $state(false);
  let voice: Supersaw | null = null;

  const settings = $derived<SupersawSettings>({ saws, detune: detune / 100, mix: mix / 100 });
  const layout = $derived(sawLayout(settings));
  const peak = $derived(Math.max(...layout.map((saw) => saw.level), 0.01));
  const lines = $derived(
    layout.map((saw) => ({
      x: WIDTH / 2 + (saw.cents / RANGE) * (WIDTH / 2 - 10),
      top: HEIGHT - 8 - (saw.level / peak) * (HEIGHT - 26),
      center: saw.cents === 0,
    })),
  );
  const spread = $derived(Math.round(Math.max(...layout.map((saw) => Math.abs(saw.cents)))));

  const ui = {
    saw: { fr: 'scie', en: 'saw' },
    saws: { fr: 'scies', en: 'saws' },
    detune: { fr: 'Detune', en: 'Detune' },
    mix: { fr: 'Mix', en: 'Mix' },
    note: { fr: 'la note', en: 'the note' },
  };
  const note = $derived(
    saws === 1
      ? { fr: 'Une seule scie : un son net, mais étroit. Ajoute des scies pour entendre l’accord s’élargir.', en: 'A single saw: a clean sound, but narrow. Add saws to hear the chord widen.' }
      : { fr: `${saws} scies par note, jusqu’à ${spread} cents de la note. La courbe du DETUNE reste très fine sur les deux premiers tiers, puis s’écarte d’un coup : c’est ce que Szabo a mesuré sur le JP-8000.`, en: `${saws} saws per note, up to ${spread} cents from the note. The DETUNE curve stays very fine over the first two thirds, then spreads at once: that is what Szabo measured on the JP-8000.` },
  );

  function halt(): void {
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
    voice = playSupersaw(settings);
    if (voice) playing = true;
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
    <span class="chip-icon"><Icon name="saw" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={HEIGHT - 8} y2={HEIGHT - 8} stroke="var(--border)" />
    {#each lines as line, index (index)}
      <line x1={line.x} x2={line.x} y1={HEIGHT - 8} y2={line.top} stroke="var(--signal)" stroke-width={line.center ? 3 : 2} stroke-linecap="round" opacity={line.center ? 1 : 0.8} />
    {/each}
    <text x={WIDTH / 2} y="10" text-anchor="middle" class="plot__label">{ui.note[lang]}</text>
    <text x="4" y="10" class="plot__label">−{RANGE}</text>
    <text x={WIDTH - 4} y="10" text-anchor="end" class="plot__label">+{RANGE} cents</text>
  </svg>
  <div class="seg" role="group" aria-label={ui.saws[lang]} style="--seg-count: 4; --seg-index: {SAW_COUNTS.indexOf(saws)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SAW_COUNTS as option (option)}
      <button class="seg__item" aria-pressed={saws === option} onclick={() => (saws = option)}>{option} {option === 1 ? ui.saw[lang] : ui.saws[lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-detune" label={ui.detune[lang]} text="{Math.round(detuneAmount(settings.detune) * 100)} %" bind:value={detune} />
    <Knob id="{id}-mix" label={ui.mix[lang]} text="{Math.round((mixLevels(settings.mix).side / (mixLevels(settings.mix).side + mixLevels(settings.mix).center)) * 100)} %" bind:value={mix} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
