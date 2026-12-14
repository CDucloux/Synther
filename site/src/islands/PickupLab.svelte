<script lang="ts">
  // Carte « micro et attaque » : Mi, Mi, La, Mi à vide, en boucle, sur une corde calculée. On déplace le
  // micro et le point d'attaque (millimètres depuis le chevalet, basse de 864 mm) ; le peigne des harmoniques
  // de la corde de Mi est tracé (DAFx 2017, éq. 1), avec le premier creux du micro. Réglage à la note suivante.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import Slider from '../components/Slider.svelte';
  import { exclusive } from '../lib/audio';
  import { combLevels, firstNull, LOW_E, startToneLoop, type ToneLoop } from '../lib/bass-tone';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Ce qu'on fait varier d'abord : la place du micro ou celle de l'attaque. */
    focus?: 'pickup' | 'pluck';
  }
  let { lang, title, focus = 'pickup' }: Props = $props();

  const uid = $props.id();
  const id = `pickup-${uid}`;
  const BARS = 24;
  const WIDTH = 320;
  const HEIGHT = 100;
  const step = WIDTH / BARS;

  // Places de Tillman pour une Jazz Bass (6,00 et 2,25 pouces du chevalet) ; attaques choisies par nous.
  const PICKUPS = [{ mm: 152, fr: 'Micro manche', en: 'Neck pickup' }, { mm: 57, fr: 'Micro chevalet', en: 'Bridge pickup' }];
  const PLUCKS = [{ mm: 250, fr: 'Bout de la touche', en: 'End of the neck' }, { mm: 120, fr: 'Entre les micros', en: 'Between pickups' }, { mm: 40, fr: 'Contre le chevalet', en: 'Against the bridge' }];

  let pickup = $state(152);
  let pluck = $state(focus === 'pluck' ? 250 : 120);
  let playing = $state(false);
  let loop: ToneLoop | null = null;

  const levels = $derived(combLevels({ pickup, pluck }, BARS));
  const hole = $derived(Math.round(firstNull(LOW_E, pickup)));
  const pluckHole = $derived(Math.round(firstNull(LOW_E, pluck)));

  const ui = {
    pickup: { fr: 'Micro', en: 'Pickup' },
    pluck: { fr: 'Attaque', en: 'Pluck' },
    fromBridge: { fr: 'mm du chevalet', en: 'mm from bridge' },
    readout: {
      fr: (a: number, b: number) => `Corde de Mi : premier creux du micro vers ${a} Hz, de l’attaque vers ${b} Hz.`,
      en: (a: number, b: number) => `E string: first pickup notch near ${a} Hz, pluck notch near ${b} Hz.`,
    },
    harmonic: { fr: 'harmoniques de la corde de Mi', en: 'harmonics of the E string' },
  };

  function halt(): void {
    loop?.stop();
    loop = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    loop = startToneLoop(() => ({ pickup, pluck }), false);
    playing = loop !== null;
  }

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
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-label={ui.harmonic[lang]}>
    <line x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="var(--border)" />
    {#each levels as level, index (index)}
      <rect x={index * step + 2} width={step - 4} y={HEIGHT - Math.max(1.5, level * (HEIGHT - 6))} height={Math.max(1.5, level * (HEIGHT - 6))} rx="1.5" fill="var(--signal)" opacity={level < 0.04 ? 0.35 : 0.85} />
    {/each}
    {#each [1, 4, 8, 12, 16, 20, 24] as n (n)}
      <text x={(n - 1) * step + step / 2} y={HEIGHT + 13} text-anchor="middle" class="plot__label">{n}</text>
    {/each}
  </svg>
  <div class="presets" role="group">
    {#each focus === 'pickup' ? PICKUPS : PLUCKS as preset (preset.mm)}
      <button class="preset-chip" data-ripple aria-pressed={(focus === 'pickup' ? pickup : pluck) === preset.mm} onclick={() => (focus === 'pickup' ? (pickup = preset.mm) : (pluck = preset.mm))}>{preset[lang]}</button>
    {/each}
  </div>
  <div class="control">
    <label for="{id}-pickup" class="card__label">{ui.pickup[lang]}</label>
    <Slider id="{id}-pickup" min={30} max={260} step={1} bind:value={pickup} />
    <span class="mono control__value" aria-live="polite">{pickup} {ui.fromBridge[lang]}</span>
  </div>
  <div class="control">
    <label for="{id}-pluck" class="card__label">{ui.pluck[lang]}</label>
    <Slider id="{id}-pluck" min={30} max={300} step={1} bind:value={pluck} />
    <span class="mono control__value" aria-live="polite">{pluck} {ui.fromBridge[lang]}</span>
  </div>
  <p class="data-card__note">{ui.readout[lang](hole, pluckHole)}</p>
</section>
