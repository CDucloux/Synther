<script lang="ts">
  // Labo des flûtes : une phrase en boucle, flûte (triangle) ou flûte de Pan (carré), pression du souffle
  // sur le passe-bas, souffle continu, chiff d'attaque, et ce que module le LFO à 5,5 Hz.
  // Chaque note lit les réglages du moment : tout changement s'entend à la note suivante.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { FLUTE_KINDS, FLUTE_MODS, playFlute, type FluteKind, type FluteMod, type FlutePlayer, type FluteSettings } from '../lib/flute';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  let kind = $state<FluteKind>('flute');
  let mod = $state<FluteMod>('brightness');
  let pressure = $state(50);
  let breath = $state(20);
  let chiff = $state(true);
  let playing = $state(false);
  let voice: FlutePlayer | null = null;

  const settings = $derived<FluteSettings>({ kind, mod, pressure: pressure / 100, breath: breath / 100, chiff });

  const kindNames: Record<FluteKind, { fr: string; en: string }> = {
    flute: { fr: 'Flûte', en: 'Flute' },
    panpipe: { fr: 'Flûte de Pan', en: 'Pan pipes' },
  };
  const modNames: Record<FluteMod, { fr: string; en: string }> = {
    brightness: { fr: 'Brillance', en: 'Brightness' },
    pitch: { fr: 'Hauteur', en: 'Pitch' },
    none: { fr: 'Aucune', en: 'None' },
  };
  const ui = {
    kind: { fr: 'Instrument', en: 'Instrument' },
    mod: { fr: 'LFO à 5,5 Hz vers', en: '5.5 Hz LFO to' },
    pressure: { fr: 'Pression', en: 'Pressure' },
    breath: { fr: 'Souffle', en: 'Breath' },
    chiff: { fr: 'Chiff', en: 'Chiff' },
  };
  const note = $derived(
    mod === 'pitch'
      ? { fr: 'Un vibrato de hauteur : Reid le trouve faux sur une flûte, dont le souffle module la brillance.', en: 'A pitch vibrato: Reid finds it wrong on a flute, whose breath modulates the brightness.' }
      : kind === 'panpipe'
        ? { fr: 'Tuyau fermé : harmoniques impaires (carré), et beaucoup de souffle.', en: 'Closed pipe: odd harmonics (square), and plenty of breath.' }
        : { fr: 'Tuyau ouvert : toutes les harmoniques, coupées vers 2 kHz quelle que soit la note.', en: 'Open pipe: all the harmonics, cut off near 2 kHz whatever the note.' },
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
    voice = playFlute(settings);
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
  <div class="seg" role="group" aria-label={ui.kind[lang]} style="--seg-count: {FLUTE_KINDS.length}; --seg-index: {FLUTE_KINDS.indexOf(kind)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each FLUTE_KINDS as option (option)}
      <button class="seg__item" aria-pressed={kind === option} onclick={() => (kind = option)}>{kindNames[option][lang]}</button>
    {/each}
  </div>
  <p class="data-card__note">{ui.mod[lang]}</p>
  <div class="seg" role="group" aria-label={ui.mod[lang]} style="--seg-count: {FLUTE_MODS.length}; --seg-index: {FLUTE_MODS.indexOf(mod)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each FLUTE_MODS as option (option)}
      <button class="seg__item" aria-pressed={mod === option} onclick={() => (mod = option)}>{modNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-pressure" label={ui.pressure[lang]} text="{pressure} %" step={5} bind:value={pressure} />
    <Knob id="{uid}-breath" label={ui.breath[lang]} text="{breath} %" step={5} bind:value={breath} />
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={chiff} onclick={() => (chiff = !chiff)}>{ui.chiff[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
