<script lang="ts">
  // Façade modifiable d'une fiche son (carte `SheetPlayer`) : une section du panneau à la fois (onglets),
  // potards, sélecteurs et interrupteurs comme sur la machine ; chaque geste s'entend tout de suite.
  // Les commandes changées par rapport à la fiche sont marquées, et la liste des changements se copie
  // (pour corriger la fiche ensuite).
  import Knob from './Knob.svelte';
  import Icon from './Icon.svelte';
  import PanelFace from './PanelFace.svelte';
  import PlayIcon from './PlayIcon.svelte';
  import type { Machine } from '../lib/sheet-sound';
  import { changes, valueOf, valueText, type EditSection } from '../lib/sheet-edit';
  import type { Params } from '../lib/sheet-sound';
  import type { Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    sections: EditSection[];
    /** Façade complète (toutes les commandes du schéma) et machine, pour le panneau réaliste. */
    machine: Machine;
    panel: EditSection[];
    /** Lecture de la carte (bouton du plein écran). */
    playing: boolean;
    ontoggle: () => void;
    /** Réglages de la fiche, et réglages modifiés en cours. */
    original: Params;
    edited: Params;
    onchange: (path: string, value: unknown) => void;
    onreset: () => void;
  }
  let { lang, sections, machine, panel, playing, ontoggle, original, edited, onchange, onreset }: Props = $props();

  // Façade en grand : s'ouvre quand on tourne le téléphone (paysage de faible hauteur), ou au bouton.
  let big = $state(false);
  $effect(() => {
    const query = window.matchMedia('(orientation: landscape) and (max-height: 600px)');
    big = query.matches;
    const follow = (event: MediaQueryListEvent): void => {
      big = event.matches;
    };
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  });
  function open(): void {
    big = true;
    // Plein écran et paysage quand le navigateur le permet (Android) ; sinon, tourner le téléphone.
    document.documentElement
      .requestFullscreen?.()
      .then(() => (screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> }).lock?.('landscape'))
      .catch(() => undefined);
  }
  function close(): void {
    big = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
  }

  const uid = $props.id();
  let tab = $state(0);
  let copied = $state(false);
  const section = $derived(sections[Math.min(tab, sections.length - 1)]);
  const lines = $derived(changes(sections, original, edited));
  const touched = (path: string): boolean => {
    const control = sections.flatMap((item) => item.controls).find((item) => item.path === path);
    return !!control && JSON.stringify(valueOf(original, control)) !== JSON.stringify(valueOf(edited, control));
  };
  const sectionTouched = (item: EditSection): boolean => item.controls.some((control) => touched(control.path));

  const ui = {
    sections: { fr: 'Sections de la façade', en: 'Panel sections' },
    changes: { fr: 'Tes changements', en: 'Your changes' },
    none: { fr: 'Rien de changé : la façade est réglée comme la fiche.', en: 'Nothing changed: the panel is set as on the sheet.' },
    reset: { fr: 'Revenir à la fiche', en: 'Back to the sheet' },
    copy: { fr: 'Copier', en: 'Copy' },
    copied: { fr: 'Copié', en: 'Copied' },
    open: { fr: 'Façade en grand', en: 'Full panel' },
    rotate: { fr: 'Tourne ton téléphone pour voir tout le synthé.', en: 'Turn your phone sideways to see the whole synth.' },
    close: { fr: 'Fermer la façade', en: 'Close the panel' },
    listen: { fr: 'Écouter', en: 'Listen' },
    stop: { fr: 'Arrêter', en: 'Stop' },
  };

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      copied = true;
      window.setTimeout(() => (copied = false), 1500);
    } catch {
      copied = false;
    }
  }
</script>

<div class="sheet-editor">
  <!-- Aperçu du panneau : ouvre la façade en grand (n'agit pas sur le son). -->
  <div class="sheet-editor__preview">
    <div inert><PanelFace {machine} {panel} {original} {edited} {onchange} preview /></div>
    <button class="sheet-editor__zoom" data-live="off" aria-label={ui.open[lang]} onclick={open}></button>
  </div>
  <div class="sheet-editor__open">
    <p class="sheet-editor__none">{ui.rotate[lang]}</p>
    <!-- Ouvre la façade en grand, ne change pas le son. -->
    <button class="toggle-pill" data-live="off" onclick={open}><Icon name="knob" size={15} stroke={2} />{ui.open[lang]}</button>
  </div>
  {#if big}
    <div class="sheet-editor__full" role="dialog" aria-modal="true" aria-label={ui.open[lang]}>
      <div class="sheet-editor__bar">
        <button class="play play--small" aria-label={playing ? ui.stop[lang] : ui.listen[lang]} onclick={ontoggle}><PlayIcon {playing} /></button>
        <button class="toggle-pill" data-live="off" onclick={close}><Icon name="back" size={15} stroke={2} />{ui.close[lang]}</button>
      </div>
      <div class="sheet-editor__stage">
        <PanelFace {machine} {panel} {original} {edited} {onchange} fit />
      </div>
    </div>
  {/if}
  <div class="sheet-editor__tabs" role="group" aria-label={ui.sections[lang]}>
    {#each sections as item, index (item.title)}
      <button class="preset-chip sheet-editor__tab" class:sheet-editor__tab--touched={sectionTouched(item)} aria-pressed={tab === index} onclick={() => (tab = index)}>
        {item.title}
      </button>
    {/each}
  </div>

  {#key section.title}
    <div class="knobs sheet-editor__knobs">
      {#each section.controls.filter((control) => control.kind === 'knob') as control (control.path)}
        <div class="sheet-editor__knob" class:sheet-editor__knob--touched={touched(control.path)}>
          <Knob
            id="{uid}-{control.path}"
            value={Number(valueOf(edited, control))}
            label={control.label}
            text={valueText(control, valueOf(edited, control))}
            min={control.min}
            max={control.max}
            step={control.step}
            oninput={(value) => onchange(control.path, value)}
          />
        </div>
      {/each}
    </div>
    {#each section.controls.filter((control) => control.kind === 'choice') as control (control.path)}
      <p class="sheet-editor__name" class:sheet-editor__name--touched={touched(control.path)}>{control.label}</p>
      <div class="presets sheet-editor__choices">
        {#each control.options as [id, name] (id)}
          <button class="preset-chip" aria-pressed={String(valueOf(edited, control)) === String(id)} onclick={() => onchange(control.path, id)}>{name}</button>
        {/each}
      </div>
    {/each}
    {#if section.controls.some((control) => control.kind === 'toggle')}
      <div class="toggle-row sheet-editor__toggles">
        {#each section.controls.filter((control) => control.kind === 'toggle') as control (control.path)}
          <button class="toggle-pill" aria-pressed={valueOf(edited, control) === true} onclick={() => onchange(control.path, valueOf(edited, control) !== true)}>
            {control.label}
          </button>
        {/each}
      </div>
    {/if}
  {/key}

  <div class="sheet-editor__changes">
    <p class="sheet-editor__name">{ui.changes[lang]}</p>
    {#if lines.length}
      <ul class="sheet-editor__list mono" aria-live="polite">
        {#each lines as line (line)}<li>{line}</li>{/each}
      </ul>
      <div class="sheet-editor__actions">
        <button class="toggle-pill" onclick={copy}><Icon name={copied ? 'check' : 'list'} size={15} stroke={2} />{copied ? ui.copied[lang] : ui.copy[lang]}</button>
        <button class="toggle-pill" onclick={onreset}><Icon name="back" size={15} stroke={2} />{ui.reset[lang]}</button>
      </div>
    {:else}
      <p class="sheet-editor__none">{ui.none[lang]}</p>
    {/if}
  </div>
</div>

<style>
  .sheet-editor {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-3);
  }
  .sheet-editor__preview {
    position: relative;
  }
  .sheet-editor__zoom {
    position: absolute;
    inset: 0;
    border: 0;
    background: none;
    cursor: zoom-in;
  }
  .sheet-editor__open {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .sheet-editor__full {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3) var(--space-3);
    padding-left: max(var(--space-3), env(safe-area-inset-left));
    padding-right: max(var(--space-3), env(safe-area-inset-right));
    background: var(--bg-0);
  }
  .sheet-editor__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .sheet-editor__stage {
    min-height: 0;
    overflow: hidden;
  }
  .sheet-editor__tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .sheet-editor__tab {
    position: relative;
    min-height: 36px;
    padding: 0 var(--space-3);
    font-size: 12px;
    letter-spacing: 0.04em;
  }
  /* Section où quelque chose a changé : petit point violet. */
  .sheet-editor__tab--touched::after,
  .sheet-editor__name--touched::after {
    content: '';
    display: inline-block;
    width: 6px;
    height: 6px;
    margin-left: 6px;
    border-radius: 50%;
    background: var(--accent);
    vertical-align: middle;
  }
  /* Potard changé par rapport à la fiche : fond violet sombre, comme un préréglage choisi. */
  .sheet-editor__knob :global(.knob) {
    transition: background-color var(--dur-base) var(--ease-out);
  }
  .sheet-editor__knob--touched :global(.knob) {
    background: var(--accent-line);
  }
  .sheet-editor__name {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  .sheet-editor__choices {
    margin-top: calc(-1 * var(--space-2));
  }
  .sheet-editor__changes {
    display: grid;
    gap: var(--space-2);
    padding-top: var(--space-3);
    border-top: 1px solid var(--border);
  }
  .sheet-editor__list {
    margin: 0;
    padding-left: var(--space-4);
    font-size: 12px;
    color: var(--ink);
  }
  .sheet-editor__none {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
  }
  .sheet-editor__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
