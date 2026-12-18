<script lang="ts">
  // Labo des pianos électriques : une mesure d'accords en boucle, Rhodes, Wurlitzer ou piano FM,
  // force de frappe et place du micro (ou niveau de la lame 13:1 en FM).
  // Chaque note lit les réglages du moment : tout changement s'entend à la note suivante.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { EPIANO_KINDS, playEPiano, type EPianoKind, type EPianoPlayer, type EPianoSettings } from '../lib/epiano';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();
  const uid = $props.id();

  let kind = $state<EPianoKind>('rhodes');
  let velocity = $state(60);
  let pickup = $state(40);
  let playing = $state(false);
  let voice: EPianoPlayer | null = null;

  const settings = $derived<EPianoSettings>({ kind, velocity: velocity / 100, pickup: pickup / 100 });

  const kindNames: Record<EPianoKind, { fr: string; en: string }> = {
    rhodes: { fr: 'Rhodes', en: 'Rhodes' },
    wurlitzer: { fr: 'Wurlitzer', en: 'Wurlitzer' },
    fm: { fr: 'Piano FM', en: 'FM piano' },
  };
  const pickupNames: Record<EPianoKind, { fr: string; en: string }> = {
    rhodes: { fr: 'Lame vers l’axe', en: 'Tine to axis' },
    wurlitzer: { fr: 'Lame vers plaque', en: 'Reed to plate' },
    fm: { fr: 'Lame 13:1', en: 'Tine 13:1' },
  };
  const ui = {
    kind: { fr: 'Instrument', en: 'Instrument' },
    velocity: { fr: 'Frappe', en: 'Strike' },
  };
  const note = $derived(
    kind === 'fm'
      ? { fr: 'Une paire 1:1 pour le corps, une modulante en rapport 13 pour le « tink » de la lame, qui s’éteint très vite.', en: 'A 1:1 pair for the body, a modulator at ratio 13 for the tine’s “tink”, which dies away very fast.' }
      : kind === 'wurlitzer'
        ? { fr: 'Condensateur : la tension suit l’inverse de la distance lame-plaque. Frappe forte = forme tordue, deuxième harmonique, ça grogne.', en: 'Capacitor: the voltage follows the inverse of the reed-plate distance. Strike hard = twisted shape, second harmonic, it growls.' }
        : pickup > 70
          ? { fr: 'Lame presque sur l’axe du micro : la fondamentale s’efface, la deuxième harmonique domine.', en: 'Tine almost on the pickup axis: the fundamental fades, the second harmonic takes over.' }
          : { fr: 'Lame décalée de l’axe : fondamentale nette et ronde. Frappe plus fort pour entendre le micro saturer.', en: 'Tine off the axis: clear, round fundamental. Strike harder to hear the pickup distort.' },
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
    voice = playEPiano(settings);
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
    <span class="chip-icon"><Icon name="keys" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <div class="seg" role="group" aria-label={ui.kind[lang]} style="--seg-count: {EPIANO_KINDS.length}; --seg-index: {EPIANO_KINDS.indexOf(kind)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each EPIANO_KINDS as option (option)}
      <button class="seg__item" aria-pressed={kind === option} onclick={() => (kind = option)}>{kindNames[option][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{uid}-velocity" label={ui.velocity[lang]} text="{velocity} %" step={5} bind:value={velocity} />
    <Knob id="{uid}-pickup" label={pickupNames[kind][lang]} text="{pickup} %" step={5} bind:value={pickup} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
