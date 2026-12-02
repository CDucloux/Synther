<script lang="ts">
  // Labo corde pincée (Synth Secrets n° 28 à 30) : six coups de médiator sur la corde de sol. Le spectre
  // montre les 24 premières harmoniques ; il s'éteint pendant la note (les aigus d'abord). Le point de
  // pincement creuse des trous (harmoniques qui ont un nœud là), le médiator coupe les aigus. Trois modèles :
  // corde acoustique, corde électrique (le micro ajoute son peigne), patch de synthé (impulsion de même
  // largeur, filtre et volume en AD). Chaque réglage agit au coup suivant.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { levelsAt, missing, playPluck, PICKUP, type PluckModel, type PluckSettings, type PluckVoice } from '../lib/guitar';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const MODELS: PluckModel[] = ['acoustic', 'electric', 'synth'];
  const BARS = 24;
  const WIDTH = 320;
  const HEIGHT = 110;
  const TOP = 8;
  const uid = $props.id();
  const id = `guitar-${uid}`;

  let model = $state<PluckModel>('acoustic');
  let position = $state(50);
  let hardness = $state(60);
  let playing = $state(false);
  let since = $state(0);
  let voice: PluckVoice | null = null;
  let frame = 0;

  const settings = $derived<PluckSettings>({ model, position: position / 100, hardness: hardness / 100 });
  const levels = $derived(levelsAt(settings, Math.max(0, since), BARS));
  /** Harmoniques absentes au départ : un nœud au point pincé (ou au micro). */
  const holes = $derived(Array.from({ length: BARS }, (_, index) => missing(settings, index + 1)));
  const step = WIDTH / BARS;

  const ui = {
    models: {
      acoustic: { fr: 'Acoustique', en: 'Acoustic' },
      electric: { fr: 'Électrique', en: 'Electric' },
      synth: { fr: 'Synthé', en: 'Synth' },
    },
    position: { fr: 'Pincement', en: 'Pluck point' },
    width: { fr: 'Impulsion', en: 'Pulse width' },
    hardness: { fr: 'Médiator', en: 'Pick' },
    filter: { fr: 'Filtre', en: 'Filter' },
    soft: { fr: 'doux', en: 'soft' },
    hard: { fr: 'dur', en: 'hard' },
    harmonic: { fr: 'harmonique', en: 'harmonic' },
    note: {
      acoustic: { fr: 'Pincée au milieu, la corde n’a que des harmoniques impaires ; vers le chevalet, les trous s’espacent et le son s’éclaircit. Les aigus meurent d’abord.', en: 'Plucked in the middle, the string has only odd harmonics; towards the bridge, the gaps spread out and the sound brightens. The highs die first.' },
      electric: { fr: `Le micro, placé à ${Math.round(PICKUP * 100)} % de la corde, ajoute ses propres trous, et ne voit que la vitesse de la corde : le grave est plus plat.`, en: `The pickup, at ${Math.round(PICKUP * 100)} % of the string, adds its own gaps and only sees the string’s speed: the low end is flatter.` },
      synth: { fr: 'Une impulsion de même largeur a les mêmes trous, mais ils suivent le clavier, et toutes les harmoniques meurent ensemble sous le filtre.', en: 'A pulse of the same width has the same gaps, but they follow the keyboard, and all harmonics die together under the filter.' },
    },
  };
  const synth = $derived(model === 'synth');
  const text = $derived(ui.note[model][lang]);

  function halt(): void {
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    since = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function animate(): void {
    if (!voice) return;
    since = voice.sinceNote();
    frame = requestAnimationFrame(animate);
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playPluck(() => settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
      since = 0;
      cancelAnimationFrame(frame);
    };
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="harmonics" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="var(--border)" />
    {#each levels as level, index (index)}
      {#if holes[index]}
        <circle cx={index * step + step / 2} cy={HEIGHT - 4} r="1.8" fill="var(--muted)" />
      {:else}
        <rect x={index * step + 2} width={step - 4} y={HEIGHT - Math.sqrt(level) * (HEIGHT - TOP)} height={Math.sqrt(level) * (HEIGHT - TOP)} rx="1.5" fill="var(--signal)" opacity={index === 0 ? 1 : 0.8} />
      {/if}
    {/each}
    {#each [1, 4, 8, 12, 16, 20, 24] as n (n)}
      <text x={(n - 1) * step + step / 2} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{n}</text>
    {/each}
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 3; --seg-index: {MODELS.indexOf(model)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MODELS as value (value)}
      <button class="seg__item" aria-pressed={model === value} onclick={() => (model = value)}>{ui.models[value][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-position" label={synth ? ui.width[lang] : ui.position[lang]} text="{position} %" min={5} max={50} bind:value={position} />
    <Knob id="{id}-hardness" label={synth ? ui.filter[lang] : ui.hardness[lang]} text={synth ? `${hardness} %` : hardness < 34 ? ui.soft[lang] : hardness > 66 ? ui.hard[lang] : `${hardness} %`} bind:value={hardness} />
  </div>
  <p class="data-card__note" aria-live="polite">{text}</p>
</section>
