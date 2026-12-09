<script lang="ts">
  // Labo chœur (Synth Secrets n° 23 et 15) : quatre accords chantés (la mineur, fa, do, sol) par des voix de
  // synthé. Une source en impulsion passe par trois formants fixes ; on choisit la voyelle, on coupe les
  // formants, on passe d'une voix par note à un chœur (voix désaccordées et ensemble). Le tracé montre le
  // banc de formants et, dessous, les harmoniques de la note du haut : elles défilent à chaque accord, les
  // formants restent en place. Tout agit en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { CHOIR_CHORDS, VOWELS, VOWEL_ORDER, formantResponse, hz, playChoir, type Choir, type ChoirSettings, type Vowel } from '../lib/choir';
  import { dbAxis, linePath, logAxis } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 120;
  const TOP = 16;
  const LOW = 100;
  const HIGH = 4000;
  const FLOOR = -36;

  let vowel = $state<Vowel>('a');
  let formants = $state(true);
  let choir = $state(true);
  let playing = $state(false);
  let chord = $state(0);
  let voice: Choir | null = null;
  let frame = 0;

  const settings = $derived<ChoirSettings>({ vowel, formants, choir });
  const x = logAxis(LOW, HIGH, WIDTH);
  const y = (db: number): number => TOP + dbAxis(0, FLOOR, HEIGHT - TOP - 14)(db);

  /** Gain du banc en dB (0 au plus haut) ; sans formants, la source passe telle quelle. */
  const peak = $derived(Math.max(...VOWELS[vowel].formants.map((freq) => formantResponse(vowel, freq))));
  const level = (freq: number): number => (formants ? 20 * Math.log10(formantResponse(vowel, freq) / peak) : 0);
  const curve = $derived.by(() => {
    return linePath(
      Array.from({ length: 241 }, (_, step) => {
        const freq = LOW * Math.pow(HIGH / LOW, step / 240);
        return [x(freq), y(level(freq))] as [number, number];
      }),
    );
  });
  /** Harmoniques de la note du haut de l'accord en cours, jusqu'à 4 kHz. */
  const top = $derived(hz(Math.max(...CHOIR_CHORDS[chord])));
  const harmonics = $derived(Array.from({ length: Math.floor(HIGH / top) }, (_, index) => top * (index + 1)).filter((freq) => freq >= LOW));
  const labels = $derived(VOWELS[vowel].formants.map((freq, index) => ({ x: x(freq), name: `F${index + 1}` })));

  const ui = {
    formants: { fr: 'Formants', en: 'Formants' },
    choir: { fr: 'Chœur', en: 'Choir' },
  };
  const VOWEL_NAMES: Record<Vowel, Record<Lang, string>> = {
    u: { fr: 'ou', en: 'oo' },
    a: { fr: 'a', en: 'a' },
    e: { fr: 'è', en: 'e' },
    i: { fr: 'i', en: 'ee' },
  };
  const CHORD_NAMES = { fr: ['Lam', 'Fa', 'Do', 'Sol'], en: ['Am', 'F', 'C', 'G'] };
  const note = $derived(
    !formants
      ? { fr: 'Sans formants : la source seule, un bourdonnement d’anche. Aucune voyelle, rien d’humain.', en: 'Without formants: the source alone, a reedy buzz. No vowel, nothing human.' }
      : !choir
        ? { fr: 'Une voix par note : la voyelle est là, mais quatre chanteurs trop parfaits. Ajoute le chœur.', en: 'One voice per note: the vowel is there, but four singers who are too perfect. Add the choir.' }
        : vowel === 'u'
          ? { fr: '« ou » : F1 et F2 bas et serrés (300 et 870 Hz), le son le plus sombre.', en: '“oo”: F1 and F2 low and close (300 and 870 Hz), the darkest sound.' }
          : vowel === 'i'
            ? { fr: '« i » : F1 tout en bas, F2 et F3 très haut. Un creux au milieu, un son pincé.', en: '“ee”: F1 right at the bottom, F2 and F3 very high. A hole in the middle, a pinched sound.' }
            : { fr: 'Change d’accord : les harmoniques bougent, les formants non. La voyelle reste la même.', en: 'As the chord changes, the harmonics move, the formants do not. The vowel stays the same.' },
  );

  function animate(): void {
    if (voice) {
      chord = voice.chord;
      frame = requestAnimationFrame(animate);
    }
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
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
    voice = playChoir(settings);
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
    {#each harmonics as freq (freq)}
      <line x1={x(freq)} x2={x(freq)} y1={HEIGHT - 14} y2={y(level(freq))} stroke="var(--ink-2)" stroke-width="1.2" opacity="0.7" />
    {/each}
    <path d={curve} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    {#if formants}
      {#each labels as label (label.name)}
        <text x={label.x} y={TOP - 4} text-anchor="middle" class="plot__label">{label.name}</text>
      {/each}
    {/if}
    <text x="2" y={HEIGHT - 2} class="plot__label">100 Hz</text>
    <text x={x(1000)} y={HEIGHT - 2} text-anchor="middle" class="plot__label">1 kHz</text>
    <text x={WIDTH - 2} y={HEIGHT - 2} text-anchor="end" class="plot__label">4 kHz</text>
    <text x="2" y={TOP - 4} class="plot__label">{CHORD_NAMES[lang][chord]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: {VOWEL_ORDER.length}; --seg-index: {VOWEL_ORDER.indexOf(vowel)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each VOWEL_ORDER as item (item)}
      <button class="seg__item" aria-pressed={vowel === item} onclick={() => (vowel = item)}>{VOWEL_NAMES[item][lang]}</button>
    {/each}
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={formants} onclick={() => (formants = !formants)}>{ui.formants[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={choir} onclick={() => (choir = !choir)}>{ui.choir[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
