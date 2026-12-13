<script lang="ts">
  // Labo « penser un patch » : une source, un modificateur, un contrôleur, et la phrase qui en sort.
  // Le schéma montre la chaîne et où agit le contrôleur ; la note dit à quelle famille le patch ressemble.
  // Filtre choisi comme source : il ne peut plus être le modificateur (le choix du modificateur se grise).
  // Tout changement s'entend à la note suivante.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import {
    PATCH_CONTROLLERS,
    PATCH_MODIFIERS,
    PATCH_SOURCES,
    effectiveModifier,
    patchFamily,
    playPatch,
    type PatchController,
    type PatchModifier,
    type PatchPlayer,
    type PatchSettings,
    type PatchSource,
  } from '../lib/patch-builder';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 112;
  const BOX_W = 88;
  const BOX_H = 34;
  const ROW = 14;
  const COLUMNS = [6, 116, 226];

  let source = $state<PatchSource>('saw');
  let modifier = $state<PatchModifier>('lowpass');
  let controller = $state<PatchController>('pluck');
  let playing = $state(false);
  let voice: PatchPlayer | null = null;

  const settings = $derived<PatchSettings>({ source, modifier, controller });
  const shownModifier = $derived(effectiveModifier(settings));
  const family = $derived(patchFamily(settings));

  const ui = {
    source: { fr: 'Source', en: 'Source' },
    modifier: { fr: 'Modificateur', en: 'Modifier' },
    controller: { fr: 'Contrôleur', en: 'Controller' },
    vca: { fr: 'VCA', en: 'VCA' },
  };
  const sourceNames: Record<PatchSource, { fr: string; en: string }> = {
    saw: { fr: 'Scie', en: 'Saw' },
    pulse: { fr: 'Carré', en: 'Square' },
    noise: { fr: 'Bruit', en: 'Noise' },
    filter: { fr: 'Filtre', en: 'Filter' },
  };
  const modifierNames: Record<PatchModifier, { fr: string; en: string }> = {
    lowpass: { fr: 'Passe-bas', en: 'Low-pass' },
    bandpass: { fr: 'Passe-bande', en: 'Band-pass' },
    open: { fr: 'Aucun', en: 'None' },
  };
  const controllerNames: Record<PatchController, { fr: string; en: string }> = {
    pluck: { fr: 'Env. courte', en: 'Short env.' },
    swell: { fr: 'Env. lente', en: 'Slow env.' },
    lfo: { fr: 'LFO', en: 'LFO' },
  };

  /** Boîtes de la chaîne audio : source, modificateur, VCA. */
  const chain = $derived([
    { label: sourceNames[source], role: ui.source, off: false },
    {
      label: source === 'filter' ? { fr: '(source)', en: '(source)' } : modifierNames[shownModifier],
      role: ui.modifier,
      off: source === 'filter' || shownModifier === 'open',
    },
    { label: ui.vca, role: { fr: 'Volume', en: 'Volume' }, off: false },
  ]);

  /** Où agit le contrôleur : colonnes visées (1 = filtre, 2 = VCA). */
  const targets = $derived.by<number[]>(() => {
    const filtered = shownModifier !== 'open';
    if (controller === 'lfo') return [filtered ? (source === 'filter' ? 0 : 1) : 2];
    return filtered ? [source === 'filter' ? 0 : 1, 2] : [2];
  });
  const controlX = COLUMNS[1] + BOX_W / 2;
  const controlY = HEIGHT - BOX_H - 4;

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
    voice = playPatch(settings);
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
    <span class="chip-icon"><Icon name="mixer" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <defs>
      <marker id="patch-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
        <path d="M0 0 L8 4 L0 8 Z" fill="var(--muted)" />
      </marker>
    </defs>
    {#each chain as box, index (index)}
      <rect x={COLUMNS[index]} y={ROW} width={BOX_W} height={BOX_H} rx="6" fill="var(--surface-2)" stroke={box.off ? 'var(--border)' : 'var(--signal)'} stroke-dasharray={box.off ? '4 3' : 'none'} />
      <text x={COLUMNS[index] + BOX_W / 2} y={ROW - 4} text-anchor="middle" class="plot__label">{box.role[lang]}</text>
      <text x={COLUMNS[index] + BOX_W / 2} y={ROW + BOX_H / 2 + 4} text-anchor="middle" class="plot__label" opacity={box.off ? 0.6 : 1}>{box.label[lang]}</text>
      {#if index < chain.length - 1}
        <line x1={COLUMNS[index] + BOX_W + 2} x2={COLUMNS[index + 1] - 3} y1={ROW + BOX_H / 2} y2={ROW + BOX_H / 2} stroke="var(--muted)" marker-end="url(#patch-arrow)" />
      {/if}
    {/each}
    <rect x={controlX - BOX_W / 2} y={controlY} width={BOX_W} height={BOX_H} rx="6" fill="var(--surface-2)" stroke="var(--accent)" />
    <text x={controlX} y={controlY + BOX_H / 2 + 4} text-anchor="middle" class="plot__label">{controllerNames[controller][lang]}</text>
    {#each targets as target (target)}
      <line
        x1={controlX + (target - 1) * 14}
        y1={controlY - 1}
        x2={COLUMNS[target] + BOX_W / 2}
        y2={ROW + BOX_H + 3}
        stroke="var(--accent)"
        stroke-dasharray="3 3"
        marker-end="url(#patch-arrow)"
      />
    {/each}
  </svg>
  <div class="seg" role="group" aria-label={ui.source[lang]} style="--seg-count: {PATCH_SOURCES.length}; --seg-index: {PATCH_SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PATCH_SOURCES as option (option)}
      <button class="seg__item" aria-pressed={source === option} onclick={() => (source = option)}>{sourceNames[option][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.modifier[lang]} style="--seg-count: {PATCH_MODIFIERS.length}; --seg-index: {PATCH_MODIFIERS.indexOf(shownModifier)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PATCH_MODIFIERS as option (option)}
      <button class="seg__item" aria-pressed={shownModifier === option} disabled={source === 'filter'} onclick={() => (modifier = option)}>{modifierNames[option][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.controller[lang]} style="--seg-count: {PATCH_CONTROLLERS.length}; --seg-index: {PATCH_CONTROLLERS.indexOf(controller)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PATCH_CONTROLLERS as option (option)}
      <button class="seg__item" aria-pressed={controller === option} onclick={() => (controller = option)}>{controllerNames[option][lang]}</button>
    {/each}
  </div>
  <p class="data-card__note" aria-live="polite">{family[lang]}</p>
</section>
