<script lang="ts">
  // Labo enveloppe : ADSR réglable, appliquée au volume ou à la coupure du filtre.
  // On joue en maintenant le bouton (la touche) : le relâcher lance le relâchement, comme un clavier.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { startEnvelopedNote, type EnvelopedNote, type EnvelopeTarget, exclusive } from '../lib/audio';
  import { envelopePath, levelAt, type Adsr } from '../lib/envelope';
  import type { Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Cible de départ. */
    target?: EnvelopeTarget;
    /** Préréglage de départ (index dans `presets`). */
    preset?: number;
  }
  let { lang, title, target: startTarget = 'amp', preset: startPreset = 0 }: Props = $props();

  const presets: { name: Record<Lang, string>; env: Adsr }[] = [
    { name: { fr: 'Orgue', en: 'Organ' }, env: { attack: 0.005, decay: 0.1, sustain: 1, release: 0.05 } },
    { name: { fr: 'Pincé', en: 'Plucked' }, env: { attack: 0.005, decay: 0.6, sustain: 0, release: 0.4 } },
    { name: { fr: 'Nappe', en: 'Pad' }, env: { attack: 1.2, decay: 0.8, sustain: 0.7, release: 1.6 } },
  ];

  /** Curseur de durée (0 à 100) : 2 ms à 3 s, en progression géométrique. */
  const toSeconds = (position: number): number => 0.002 * Math.pow(1500, position / 100);
  const toPosition = (seconds: number): number => Math.round((Math.log(seconds / 0.002) / Math.log(1500)) * 100);

  let target = $state<EnvelopeTarget>(startTarget);
  let attack = $state(toPosition(presets[startPreset].env.attack));
  let decay = $state(toPosition(presets[startPreset].env.decay));
  let sustain = $state(Math.round(presets[startPreset].env.sustain * 100));
  let release = $state(toPosition(presets[startPreset].env.release));
  let held = $state(false);
  let cursor = $state(-1);
  let heldFor = 0;
  /** Durée réellement tenue à la dernière note, pour redessiner la courbe jouée. */
  let playedHold = $state<number | null>(null);
  let note: EnvelopedNote | null = null;
  let frame = 0;
  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `env-${uid}`;

  const env = $derived<Adsr>({ attack: toSeconds(attack), decay: toSeconds(decay), sustain: sustain / 100, release: toSeconds(release) });
  const WIDTH = 320;
  const HEIGHT = 120;
  /** Note dessinée tenue 1,2 s (ou plus si attaque et déclin sont longs). */
  const drawnHold = $derived(playedHold ?? Math.max(1.2, env.attack + env.decay * 0.6));
  const span = $derived(drawnHold + Math.max(env.release, 0.3) * 1.1);
  const path = $derived(envelopePath(env, drawnHold, span, WIDTH, HEIGHT));
  const holdX = $derived((drawnHold / span) * WIDTH);

  const ui = {
    targets: {
      amp: { fr: 'Volume', en: 'Volume' },
      cutoff: { fr: 'Filtre', en: 'Filter' },
    },
    attack: { fr: 'Attaque', en: 'Attack' },
    decay: { fr: 'Déclin', en: 'Decay' },
    sustain: { fr: 'Maintien', en: 'Sustain' },
    release: { fr: 'Relâchement', en: 'Release' },
    hold: { fr: 'Maintiens pour jouer', en: 'Hold to play' },
    holding: { fr: 'Relâche pour finir', en: 'Let go to end' },
    key: { fr: 'touche tenue', en: 'key held' },
    note: {
      amp: {
        fr: 'L’enveloppe pilote l’amplificateur : c’est la courbe du volume de la note.',
        en: 'The envelope drives the amplifier: it is the note’s loudness curve.',
      },
      cutoff: {
        fr: 'La même courbe pilote la coupure du filtre : le son s’ouvre puis se referme, le volume reste plein.',
        en: 'The same curve drives the filter cutoff: the sound opens then closes, loudness stays full.',
      },
    },
  };

  const format = (seconds: number): string =>
    seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${(Math.round(seconds * 10) / 10).toString().replace('.', lang === 'fr' ? ',' : '.')} s`;

  function animate(): void {
    if (!note) return;
    const t = note.elapsed();
    const shown = held ? Math.min(t, drawnHold) : drawnHold + (t - heldFor);
    cursor = shown > span ? -1 : shown;
    if (!held && t - heldFor > env.release * 1.2 + 0.1) {
      note = null;
      cursor = -1;
      return;
    }
    frame = requestAnimationFrame(animate);
  }

  function press(event: PointerEvent | KeyboardEvent): void {
    if (event instanceof KeyboardEvent && event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (held) return;
    note?.release();
    cancelAnimationFrame(frame);
    playedHold = null;
    solo.claim();
    note = startEnvelopedNote(env, target, 110);
    held = note !== null;
    frame = requestAnimationFrame(animate);
  }

  function lift(): void {
    if (!held || !note) return;
    heldFor = note.release();
    playedHold = Math.max(heldFor, 0.02);
    held = false;
  }

  function choosePreset(index: number): void {
    const chosen = presets[index].env;
    playedHold = null;
    attack = toPosition(chosen.attack);
    decay = toPosition(chosen.decay);
    sustain = Math.round(chosen.sustain * 100);
    release = toPosition(chosen.release);
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    lift();
  });
  onDestroy(() => {
    if (typeof window === 'undefined') return;
    cancelAnimationFrame(frame);
    note?.release();
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="envelope" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 18}" aria-hidden="true">
    <rect x="0" y="0" width={holdX} height={HEIGHT} fill="var(--hint-bg)" />
    <text x="6" y={HEIGHT + 14} class="plot__label">{ui.key[lang]}</text>
    <line x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="var(--border)" />
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    {#if cursor >= 0}
      <circle
        cx={(cursor / span) * WIDTH}
        cy={HEIGHT - levelAt(env, drawnHold, cursor) * HEIGHT}
        r="5"
        fill="var(--accent)"
      />
    {/if}
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {target === 'amp' ? 0 : 1}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each ['amp', 'cutoff'] as const as value (value)}
      <button class="seg__item" aria-pressed={target === value} onclick={() => (target = value)}>{ui.targets[value][lang]}</button>
    {/each}
  </div>
  <div class="presets" role="group">
    {#each presets as item, index (index)}
      <button class="chip" data-ripple onclick={() => choosePreset(index)}>{item.name[lang]}</button>
    {/each}
  </div>
  <div class="control">
    <label for="{id}-a" class="card__label">{ui.attack[lang]}</label>
    <input id="{id}-a" class="range" type="range" min="0" max="100" bind:value={attack} />
    <span class="mono control__value">{format(env.attack)}</span>
  </div>
  <div class="control">
    <label for="{id}-d" class="card__label">{ui.decay[lang]}</label>
    <input id="{id}-d" class="range" type="range" min="0" max="100" bind:value={decay} />
    <span class="mono control__value">{format(env.decay)}</span>
  </div>
  <div class="control">
    <label for="{id}-s" class="card__label">{ui.sustain[lang]}</label>
    <input id="{id}-s" class="range" type="range" min="0" max="100" bind:value={sustain} />
    <span class="mono control__value">{sustain} %</span>
  </div>
  <div class="control">
    <label for="{id}-r" class="card__label">{ui.release[lang]}</label>
    <input id="{id}-r" class="range" type="range" min="0" max="100" bind:value={release} />
    <span class="mono control__value">{format(env.release)}</span>
  </div>
  <button
    class="cta cta--accent hold"
    onpointerdown={press}
    onpointerup={lift}
    onpointercancel={lift}
    onpointerleave={lift}
    onkeydown={press}
    onkeyup={lift}
    oncontextmenu={(event) => event.preventDefault()}
  >
    <Icon name="keys" size={18} />
    {held ? ui.holding[lang] : ui.hold[lang]}
  </button>
  <p class="data-card__note" aria-live="polite">{ui.note[target][lang]}</p>
</section>

<style>
  .plot {
    width: 100%;
    height: auto;
    display: block;
  }
  .plot__label {
    font: 500 10px var(--font-mono);
    fill: var(--muted);
  }
  .presets {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .chip {
    min-height: var(--tap-min);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    font-size: 14px;
    cursor: pointer;
  }
  .control {
    display: grid;
    grid-template-columns: 96px 1fr 64px;
    align-items: center;
    gap: var(--space-3);
  }
  .control__value {
    text-align: right;
  }
  .hold {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    justify-content: center;
    gap: var(--space-2);
  }
</style>
