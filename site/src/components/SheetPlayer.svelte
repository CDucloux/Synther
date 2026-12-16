<script lang="ts">
  // Une fiche son jouée par le moteur du site : bouton de lecture, grille de pas de la fiche (le pas qui
  // sonne en violet). Les réglages à recopier et le lien vers la fiche sont autour, dans `SheetSound.astro`.
  // Fiche en plusieurs couches (deux programmes superposés) : elles jouent ensemble, et un contrôle
  // segmenté permet d'en écouter une seule. « Modifier le son » ouvre la façade (`SheetEditor`) : chaque
  // réglage changé s'entend tout de suite, et reste gardé dans ce navigateur pour cette fiche.
  import { onDestroy, onMount, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import PlayIcon from './PlayIcon.svelte';
  import PianoRoll from './PianoRoll.svelte';
  import SheetEditor from './SheetEditor.svelte';
  import SendToSynth from './SendToSynth.svelte';
  import { exclusive } from '../lib/audio';
  import { playSheet, playSheetKey, type SheetKey, type SheetPlayback } from '../lib/sheet-player';
  import { sheetSound, type Machine, type Params, type SheetSetting, type SheetSound } from '../lib/sheet-sound';
  import { withValue, type EditSection } from '../lib/sheet-edit';
  import { t, type Lang } from '../lib/i18n';

  /** De quoi refaire le son d'une fiche avec d'autres réglages (façade modifiable). */
  interface SheetEdit {
    id: string;
    machine: Machine;
    params: Params;
    sequence?: Record<string, unknown>;
    settings?: SheetSetting[];
    sections: EditSection[];
    /** Toute la façade (panneau réaliste). */
    panel: EditSection[];
    /** Valeurs neutres de toute la façade (envoi au synthé par MIDI). */
    neutral: Params;
    /** Facteur de volume commun appliqué au niveau de la voix (lib/sheet-render.ts). */
    gain: number;
  }

  interface Props {
    lang: Lang;
    title: string;
    /** Couches de la fiche (une seule le plus souvent), avec leur nom (rôle de la fiche). */
    layers: { name: string; sound: SheetSound; edit: SheetEdit }[];
    children?: Snippet;
  }
  let { lang, title, layers, children }: Props = $props();

  const sound = $derived(layers[0].sound);
  // Réglages modifiés de chaque couche et son qui en découle (au départ : la fiche).
  const clone = (params: Params): Params => JSON.parse(JSON.stringify(params)) as Params;
  let edits = $state(layers.map((item) => clone(item.edit.params)));
  let sounds = $state(layers.map((item) => item.sound));
  let editing = $state(false);
  // Couche dont on règle la façade.
  let target = $state(0);
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  const storeKey = (index: number): string => `synther:sheet-edit:${layers[index].edit.id}`;
  let playing = $state(false);
  // Partie jouée (intro, refrain…) quand la fiche en a plusieurs.
  let part = $state(0);
  // Couche écoutée : -1 = toutes ensemble.
  let layer = $state(-1);
  const gridOf = (item: SheetSound): SheetSound['steps'] => (item.parts.length ? item.parts[Math.min(part, item.parts.length - 1)].steps : item.steps);
  const steps = $derived(gridOf(sound));
  let current = $state(-1);
  // Couche du Messenger envoyée au synthé : celle qu'on règle si c'en est une, sinon la première.
  const midiLayer = $derived(layers[target]?.edit.machine === 'messenger' ? target : layers.findIndex((item) => item.edit.machine === 'messenger'));
  let voice: SheetPlayback | null = null;
  let frame = 0;

  const ui = {
    grid: { fr: 'Les notes de la fiche, clavier à gauche', en: 'The sheet’s notes, keyboard on the left' },
    step: {
      fr: { 1: 'un pas = une ronde', 2: 'un pas = une blanche', 4: 'un pas = une noire', 8: 'un pas = une croche', 16: 'un pas = une double croche', 32: 'un pas = une triple croche' },
      en: { 1: 'one step = a whole note', 2: 'one step = a half note', 4: 'one step = a quarter note', 8: 'one step = an eighth note', 16: 'one step = a sixteenth note', 32: 'one step = a 32nd note' },
    } as Record<Lang, Record<number, string>>,
    echo: { fr: 'écho à droite', en: 'echo on the right' },
    flanger: { fr: 'flanger, de gauche à droite', en: 'flanger, left to right' },
    reverb: { fr: 'reverb', en: 'reverb' },
    parts: { fr: 'Partie du morceau', en: 'Part of the song' },
    layers: { fr: 'Couches écoutées', en: 'Layers heard' },
    edit: { fr: 'Modifier le son', en: 'Tweak the sound' },
    target: { fr: 'Couche réglée', en: 'Layer being set' },
    both: { fr: 'Ensemble', en: 'Together' },
    // Titres des parties écrits en français dans la fiche.
    part: (title: string, lang: Lang): string =>
      lang === 'en' ? ({ Intro: 'Intro', Refrain: 'Chorus', Couplet: 'Verse', Pont: 'Bridge' }[title] ?? title) : title,
  };
  const meta = $derived(
    [`${sound.tempo} BPM`, ui.step[lang][sound.stepsPerBeat * 4] ?? '', sound.fx.split ? ui.echo[lang] : '', layers.some((item) => item.sound.fx.flanger) ? ui.flanger[lang] : '', sound.machine === 'messenger' && layers.some((item) => item.sound.fx.reverb > 0) ? ui.reverb[lang] : '']
      .filter(Boolean)
      .join(' · '),
  );

  function animate(): void {
    current = voice?.step ?? -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  /** Notes tenues sur le clavier du piano roll (une par couche écoutée). */
  let keys: SheetKey[] = [];

  /** Touche du piano roll : la note jouée avec le son de la fiche (par-dessus la boucle si elle tourne). */
  function keyDown(note: number): void {
    keyUp();
    solo.claim();
    const chosen = layer < 0 ? sounds : [sounds[layer]];
    keys = chosen.map((item) => playSheetKey($state.snapshot(item) as SheetSound, note)).filter((key): key is SheetKey => key !== null);
  }

  function keyUp(): void {
    for (const key of keys) key.stop();
    keys = [];
  }

  function halt(): void {
    keyUp();
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    current = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    const chosen = layer < 0 ? sounds : [sounds[layer]];
    voice = playSheet(chosen.map((item) => ({ ...($state.snapshot(item) as SheetSound), steps: $state.snapshot(gridOf(item)) })));
    if (!voice) return;
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  /** Changer de partie : la lecture repart sur la nouvelle grille. */
  function choose(index: number): void {
    const wasPlaying = playing;
    halt();
    part = index;
    if (wasPlaying) toggle();
  }

  /** Changer de couche écoutée (-1 = toutes) : la lecture repart avec elle. */
  function listen(index: number): void {
    const wasPlaying = playing;
    halt();
    layer = index;
    if (wasPlaying) toggle();
  }

  /** Son de la couche refait avec ses réglages modifiés, gardé, et envoyé aux voix qui jouent. */
  function apply(index: number): void {
    const { machine, sequence, settings } = layers[index].edit;
    const params = $state.snapshot(edits[index]) as Params;
    const computed = sheetSound(machine, params, sequence, settings);
    const level = (computed.voice.level ?? 0.32) * layers[index].edit.gain;
    const next = { ...computed, voice: { ...computed.voice, level } };
    sounds[index] = next;
    try {
      localStorage.setItem(storeKey(index), JSON.stringify(params));
    } catch {
      // Stockage refusé (navigation privée) : les réglages valent pour cette visite seulement.
    }
    const position = layer < 0 ? index : layer === index ? 0 : -1;
    if (!voice || position < 0) return;
    if (voice.update(position, { ...next, steps: gridOf(next) })) return;
    // Octave, accord ou effet : la lecture repart, une fois le geste fini.
    clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
      if (!playing) return;
      halt();
      toggle();
    }, 250);
  }

  function change(path: string, value: unknown): void {
    edits[target] = withValue($state.snapshot(edits[target]) as Params, path, value);
    apply(target);
  }

  function reset(): void {
    edits[target] = clone(layers[target].edit.params);
    apply(target);
    try {
      localStorage.removeItem(storeKey(target));
    } catch {
      // Rien à effacer.
    }
  }

  // Réglages modifiés lors d'une visite précédente : repris (côté navigateur seulement).
  onMount(() => {
    layers.forEach((item, index) => {
      try {
        const saved = localStorage.getItem(storeKey(index));
        if (!saved) return;
        edits[index] = JSON.parse(saved) as Params;
        apply(index);
      } catch {
        // Stockage illisible : on garde la fiche.
      }
    });
  });

  const solo = exclusive(halt);
  onDestroy(() => {
    clearTimeout(restartTimer);
    halt();
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="sheet" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  {#if !sound.demo}<p class="sheet-player__meta">{meta}</p>{/if}
  {#if sound.parts.length}
    <div class="seg sheet-player__parts" role="group" aria-label={ui.parts[lang]} style="--seg-count: {sound.parts.length}; --seg-index: {part}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each sound.parts as item, index (index)}
        <button class="seg__item" aria-pressed={part === index} onclick={() => choose(index)}>{ui.part(item.title, lang)}</button>
      {/each}
    </div>
  {/if}
  {#if layers.length > 1}
    <div class="seg sheet-player__parts" role="group" aria-label={ui.layers[lang]} style="--seg-count: {layers.length + 1}; --seg-index: {layer + 1}">
      <span class="seg__thumb" aria-hidden="true"></span>
      <button class="seg__item" aria-pressed={layer === -1} onclick={() => listen(-1)}>{ui.both[lang]}</button>
      {#each layers as item, index (index)}
        <button class="seg__item" aria-pressed={layer === index} onclick={() => listen(index)}>{item.name}</button>
      {/each}
    </div>
  {/if}
  <PianoRoll {steps} {current} stepsPerBeat={sound.stepsPerBeat} {lang} label={ui.grid[lang]} onkey={(note) => (note === null ? keyUp() : keyDown(note))} />
  <div class="sheet-player__actions">
    <!-- data-live="off" : ouvre la façade (ses potards, eux, s'entendent en direct) ; ne change pas le son. -->
    <button class="toggle-pill" data-live="off" aria-pressed={editing} aria-expanded={editing} onclick={() => (editing = !editing)}>
      <Icon name="knob" size={16} stroke={2} />{ui.edit[lang]}
    </button>
    {#if midiLayer >= 0}
      <SendToSynth
        {lang}
        params={edits[midiLayer]}
        neutral={layers[midiLayer].edit.neutral}
        tempo={layers[midiLayer].sound.demo ? undefined : layers[midiLayer].sound.tempo}
        grid={layers[midiLayer].sound.demo
          ? undefined
          : {
              steps: gridOf(layers[midiLayer].sound),
              stepSeconds: layers[midiLayer].sound.stepSeconds,
              gate: layers[midiLayer].sound.gate,
              rides: layers[midiLayer].sound.rides.map((ride) => ({ control: ride.control, path: ride.path })),
            }}
        onplay={halt}
      />
    {/if}
  </div>
  {#if editing}
    {#if layers.length > 1}
      <div class="seg sheet-player__parts" role="group" aria-label={ui.target[lang]} style="--seg-count: {layers.length}; --seg-index: {target}">
        <span class="seg__thumb" aria-hidden="true"></span>
        {#each layers as item, index (index)}
          <button class="seg__item" aria-pressed={target === index} onclick={() => (target = index)}>{item.name}</button>
        {/each}
      </div>
    {/if}
    {#key target}
      <SheetEditor {lang} sections={layers[target].edit.sections} machine={layers[target].edit.machine} panel={layers[target].edit.panel} {playing} ontoggle={toggle} original={layers[target].edit.params} edited={edits[target]} onchange={change} onreset={reset} />
    {/key}
  {/if}
  {@render children?.()}
</section>

<style>
  .sheet-player__parts {
    margin-top: var(--space-2);
  }
  .sheet-player__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .sheet-player__actions > :global(.send-synth) {
    flex-basis: 100%;
    margin-top: 0;
  }
  .sheet-player__meta {
    margin: var(--space-2) 0 0;
    font: 500 12px var(--font-mono);
    color: var(--muted);
  }
</style>
