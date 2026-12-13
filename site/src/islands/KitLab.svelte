<script lang="ts">
  // Labo des percussions : une pièce frappée en boucle (peaux ou métaux selon `pieces`), accord, extinction,
  // part de bruit et, pour la timbale, le point de frappe. Les partiels de la recette sont tracés.
  // Chaque coup lit les réglages du moment : tout changement s'entend au coup suivant.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { playKit, type KitPiece, type KitPlayer, type KitSettings } from '../lib/drum-kit';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    pieces: KitPiece[];
  }
  let { lang, title, pieces }: Props = $props();
  const uid = $props.id();

  let piece = $state<KitPiece>(pieces[0]);
  let tune = $state(0);
  let decay = $state(100);
  let noise = $state(100);
  let center = $state(false);
  let playing = $state(false);
  let voice: KitPlayer | null = null;

  const settings = $derived<KitSettings>({ piece, tune, decay: decay / 100, noise: noise / 100, center: piece === 'timpani' && center });

  const names: Record<KitPiece, { fr: string; en: string }> = {
    timpani: { fr: 'Timbale', en: 'Timpani' },
    kick: { fr: 'Grosse caisse', en: 'Kick' },
    snare: { fr: 'Caisse claire', en: 'Snare' },
    bell: { fr: 'Cloche', en: 'Bell' },
    cowbell: { fr: 'Cowbell', en: 'Cowbell' },
    cymbal: { fr: 'Cymbale', en: 'Cymbal' },
  };
  const notes: Record<KitPiece, { fr: string; en: string }> = {
    timpani: { fr: 'Quatre sinus presque harmoniques (1 ; 1,5 ; 1,98 ; 2,44) et un bref souffle : on entend une hauteur.', en: 'Four almost harmonic sines (1, 1.5, 1.98, 2.44) and a short burst of noise: you hear a pitch.' },
    kick: { fr: 'Des sinus graves dont la hauteur tombe d’environ 10 % à l’impact, et un claquement de bruit.', en: 'Low sines whose pitch falls by about 10% at the impact, and a click of noise.' },
    snare: { fr: 'Deux modes vers 180 et 330 Hz, noyés dans le bruit du timbre : c’est le bruit qui fait la caisse claire.', en: 'Two modes near 180 and 330 Hz, buried in the noise of the snares: the noise makes the snare.' },
    bell: { fr: 'Partiels en 2:3:4 : l’oreille entend la hauteur 1, qui n’est pas jouée. Les aigus métalliques s’éteignent vite.', en: 'Partials at 2:3:4: the ear hears pitch 1, which is not played. The metallic highs die away fast.' },
    cowbell: { fr: 'Deux carrés à 587 et 845 Hz dans un passe-bande : un impact bref, puis une queue plus douce.', en: 'Two squares at 587 and 845 Hz through a band-pass: a short impact, then a softer tail.' },
    cymbal: { fr: 'Six carrés sans rapport simple, plus du bruit, dont on ne garde que l’aigu : un spectre dense et plat.', en: 'Six squares with no simple ratio, plus noise, keeping only the highs: a dense, flat spectrum.' },
  };
  const ui = {
    tune: { fr: 'Accord', en: 'Tune' },
    decay: { fr: 'Extinction', en: 'Decay' },
    noise: { fr: 'Bruit', en: 'Noise' },
    center: { fr: 'Frappe au centre', en: 'Hit the centre' },
  };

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
    voice = playKit(settings);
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
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label={title} style="--seg-count: {pieces.length}; --seg-index: {pieces.indexOf(piece)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each pieces as option (option)}
      <button class="seg__item" aria-pressed={piece === option} onclick={() => (piece = option)}>{names[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-tune" label={ui.tune[lang]} text="{tune > 0 ? '+' : ''}{tune} st" min={-7} max={7} bind:value={tune} />
    <Knob id="{uid}-decay" label={ui.decay[lang]} text="{decay} %" min={40} max={250} step={5} bind:value={decay} />
    <Knob id="{uid}-noise" label={ui.noise[lang]} text="{noise} %" min={0} max={200} step={5} bind:value={noise} />
  </div>
  {#if pieces.includes('timpani')}
    <div class="toggle-row">
      <button class="seg__item toggle-pill" aria-pressed={center} disabled={piece !== 'timpani'} onclick={() => (center = !center)}>{ui.center[lang]}</button>
    </div>
  {/if}
  <p class="data-card__note" aria-live="polite">{piece === 'timpani' && center ? (lang === 'fr' ? 'Au centre, les modes circulaires, sans rapport simple et brefs, dominent : un « boum » sans note.' : 'At the centre, the circular modes, inharmonic and short-lived, dominate: a toneless thump.') : notes[piece][lang]}</p>
</section>
