<script lang="ts">
  // Façade réaliste d'une fiche son (éditeur de `SheetPlayer`) : le panneau du Messenger ou du minilogue xd
  // dessiné en entier, sections dans l'ordre du manuel (`lib/panel-layout.ts`), potards, sélecteurs à LED,
  // leviers, boutons et écrans. Les commandes que le moteur du site joue se règlent et s'entendent tout de
  // suite ; les autres restent dessinées, fixes et estompées. Le panneau garde sa taille de dessin et se
  // met à l'échelle de la place disponible (largeur, et hauteur en plein écran).
  import PanelKnob from './PanelKnob.svelte';
  import { PANEL_LAYOUTS, XD_EFFECTS, type PanelCell } from '../lib/panel-layout';
  import { valueOf, valueText, type EditControl, type EditSection } from '../lib/sheet-edit';
  import type { Machine, Params } from '../lib/sheet-sound';

  interface Props {
    machine: Machine;
    panel: EditSection[];
    original: Params;
    edited: Params;
    onchange: (path: string, value: unknown) => void;
    /** Plein écran : le panneau tient aussi en hauteur. */
    fit?: boolean;
    /** Aperçu : rien ne se touche. */
    preview?: boolean;
  }
  let { machine, panel, original, edited, onchange, fit = false, preview = false }: Props = $props();

  const uid = $props.id();
  const layout = $derived(PANEL_LAYOUTS[machine]);
  const controls = $derived(new Map(panel.flatMap((section) => section.controls).map((control) => [control.path, control])));
  // Effet que règlent TIME et DEPTH (levier DEL / REV / MOD du minilogue xd).
  let effect = $state(0);
  const fx = $derived(XD_EFFECTS[effect].section);

  const touched = (control: EditControl): boolean => JSON.stringify(valueOf(original, control)) !== JSON.stringify(valueOf(edited, control));
  const live = (control: EditControl | undefined): control is EditControl => !!control && control.played && !preview;
  const index = (control: EditControl): number => control.options.findIndex(([id]) => String(id) === String(valueOf(edited, control)));
  function cycle(control: EditControl): void {
    if (!live(control)) return;
    if (control.kind === 'toggle') onchange(control.path, valueOf(edited, control) !== true);
    else onchange(control.path, control.options[(index(control) + 1) % control.options.length][0]);
  }

  // Mise à l'échelle : taille naturelle du panneau, place disponible.
  let box = $state<HTMLDivElement>();
  let face = $state<HTMLDivElement>();
  let scale = $state(1);
  let natural = $state({ width: 0, height: 0 });
  $effect(() => {
    if (!box || !face) return;
    const measure = (): void => {
      natural = { width: face!.offsetWidth, height: face!.offsetHeight };
      const byWidth = box!.clientWidth / natural.width;
      scale = fit ? Math.min(byWidth, box!.clientHeight / natural.height) : byWidth;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(face);
    return () => observer.disconnect();
  });
</script>

{#snippet knob(control: EditControl | undefined, label: string, big = false)}
  {#if control && control.kind === 'knob'}
    <div class:pface__off={!control.played}>
      <PanelKnob
        id="{uid}-{control.path}"
        {label}
        {big}
        value={Number(valueOf(edited, control))}
        text={valueText(control, valueOf(edited, control))}
        min={control.min}
        max={control.max}
        step={control.step}
        touched={touched(control)}
        oninput={live(control) ? (value) => onchange(control.path, value) : undefined}
      />
    </div>
  {:else}
    <PanelKnob id="{uid}-{label}" {label} {big} value={50} />
  {/if}
{/snippet}

{#snippet select(control: EditControl, label: string)}
  <div class="pface__select" class:pface__off={!control.played} class:pface__touched={touched(control)}>
    <span class="pface__label">{label}</span>
    <ul class="pface__leds">
      {#each control.options as [id, name] (id)}
        <li>
          <button class="pface__led-row" disabled={!live(control)} onclick={() => onchange(control.path, id)}>
            <span class="pface__led" class:pface__led--on={String(id) === String(valueOf(edited, control))}></span>{name}
          </button>
        </li>
      {/each}
    </ul>
    <button class="pface__updown" disabled={!live(control)} aria-label={label} onclick={() => cycle(control)}>▲<br />▼</button>
  </div>
{/snippet}

{#snippet lever(control: EditControl, label: string)}
  {@const positions = control.kind === 'toggle' ? ([[true, 'ON'], [false, 'OFF']] as [unknown, string][]) : control.options}
  {@const at = positions.findIndex(([id]) => String(id) === String(valueOf(edited, control)))}
  <div class="pface__lever" class:pface__off={!control.played} class:pface__touched={touched(control)}>
    <span class="pface__label">{label}</span>
    <div class="pface__lever-body">
      <div class="pface__slot" style="--positions: {positions.length}; --at: {Math.max(0, at)}"><span class="pface__handle"></span></div>
      <ul class="pface__marks">
        {#each positions as [id, name] (String(id))}
          <li><button class="pface__mark" class:pface__mark--on={String(id) === String(valueOf(edited, control))} disabled={!live(control)} onclick={() => onchange(control.path, id)}>{name}</button></li>
        {/each}
      </ul>
    </div>
  </div>
{/snippet}

{#snippet button(control: EditControl | undefined, label: string, note?: string)}
  <div class="pface__button" class:pface__off={!control?.played} class:pface__touched={control && touched(control)}>
    <span class="pface__note">{note ? `[${note}]` : ''}</span>
    <button class="pface__key" disabled={!live(control)} aria-pressed={control ? valueOf(edited, control) === true : false} aria-label={label} onclick={() => control && cycle(control)}>
      <span class="pface__led" class:pface__led--on={control && valueOf(edited, control) === true}></span>
    </button>
    <span class="pface__label">{label}</span>
  </div>
{/snippet}

{#snippet screen(text: string, label: string, wide = false)}
  <div class="pface__screen-cell">
    <div class="pface__screen" class:pface__screen--wide={wide}>{text}</div>
    <span class="pface__label">{label}</span>
  </div>
{/snippet}

{#snippet cell(item: PanelCell)}
  {#if item.kind === 'knob'}
    {@render knob(item.path ? controls.get(item.path) : undefined, item.label, item.big)}
  {:else if item.kind === 'select' || item.kind === 'lever'}
    {@const control = controls.get(item.path)}
    {#if control && (control.kind === 'toggle' || (control.options.length && control.options.length <= 3))}
      {@render lever(control, item.label)}
    {:else if control && control.options.length}
      {@render select(control, item.label)}
    {:else}
      {@render knob(control, item.label)}
    {/if}
  {:else if item.kind === 'button'}
    {@render button(item.path ? controls.get(item.path) : undefined, item.label, item.note)}
  {:else if item.kind === 'screen'}
    {@const control = item.path ? controls.get(item.path) : undefined}
    {@render screen(control ? String(valueOf(edited, control)) : layout.brand.toUpperCase(), item.label, item.wide)}
  {:else if item.kind === 'row'}
    <span class="pface__row">{item.label}</span>
  {:else if item.kind === 'fx-select'}
    <div class="pface__lever">
      <span class="pface__label">EFFECT</span>
      <div class="pface__lever-body">
        <div class="pface__slot" style="--positions: 3; --at: {effect}"><span class="pface__handle"></span></div>
        <ul class="pface__marks">
          {#each XD_EFFECTS as item, position (item.section)}
            <!-- Choisit l'effet affiché, ne change pas le son. -->
            <li><button class="pface__mark" class:pface__mark--on={position === effect} disabled={preview} data-live="off" onclick={() => (effect = position)}>{item.label}</button></li>
          {/each}
        </ul>
      </div>
    </div>
  {:else if item.kind === 'fx-on'}
    {@const control = controls.get(`${fx}.on`)}
    {#if control}{@render lever(control, 'ON/OFF')}{/if}
    {@const kind = controls.get(`${fx}.type`)}
    {#if kind}{@render screen(String(valueOf(edited, kind)), '')}{/if}
  {:else if item.kind === 'fx-knob'}
    {@render knob(controls.get(`${fx}.${item.key}`), item.label)}
  {/if}
{/snippet}

<div class="pface-box" class:pface-box--fit={fit} bind:this={box} style="height: {fit ? '100%' : `${natural.height * scale}px`}">
  <div class="pface pface--{machine}" class:pface--preview={preview} bind:this={face} style="transform: scale({scale})">
    <div class="pface__band">
      {#each layout.top as section (section.title)}
        <section class="pface__section">
          <h4 class="pface__title">{section.title}</h4>
          <div class="pface__grid" style="--cols: {section.cols}">
            {#each section.cells as item, position (position)}
              <div class="pface__cell" style="grid-column: span {item.span ?? 1}; grid-row: span {item.rows ?? 1}">
                {#if item.kind !== 'gap'}{@render cell(item)}{/if}
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>
    <div class="pface__band pface__band--bottom">
      <span class="pface__brand">{layout.brand}</span>
      {#each layout.bottom as section, position (position)}
        <section class="pface__section">
          {#if section.title}<h4 class="pface__title">{section.title}</h4>{/if}
          <div class="pface__grid" style="--cols: {section.cols}">
            {#each section.cells as item, cellIndex (cellIndex)}
              <div class="pface__cell">{@render cell(item)}</div>
            {/each}
          </div>
        </section>
      {/each}
      <div class="pface__pads" aria-hidden="true">
        {#each Array.from({ length: layout.pads }, (_, pad) => pad + 1) as pad (pad)}
          <span class="pface__pad"><span class="pface__label">{pad}</span></span>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .pface-box {
    position: relative;
    width: 100%;
    overflow: hidden;
  }
  .pface-box--fit {
    display: flex;
    justify-content: center;
    align-items: flex-start;
  }
  .pface {
    position: absolute;
    top: 0;
    left: 0;
    width: max-content;
    transform-origin: top left;
    padding: 14px 18px 12px;
    border: 3px solid var(--panel-edge);
    border-radius: var(--radius-sm);
    background: var(--panel-messenger);
    color: var(--panel-legend);
    font-family: var(--font-sans);
  }
  .pface-box--fit .pface {
    position: relative;
    transform-origin: top center;
    flex: none;
  }
  .pface--minilogue-xd {
    background: var(--panel-xd);
  }
  .pface--preview {
    pointer-events: none;
  }
  .pface__band {
    display: flex;
    align-items: stretch;
  }
  .pface__band--bottom {
    align-items: center;
    gap: 24px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--panel-line);
  }
  .pface__section {
    padding: 0 14px;
    border-left: 1px solid var(--panel-line);
  }
  .pface__section:first-child,
  .pface__brand + .pface__section {
    border-left: 0;
  }
  .pface__title {
    margin: 0 0 8px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.12em;
    text-align: center;
    color: var(--panel-legend);
  }
  .pface__grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), auto);
    align-items: center;
    justify-items: center;
    gap: 6px 8px;
  }
  .pface__brand {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: var(--panel-legend);
  }
  .pface__off {
    opacity: 0.4;
  }
  .pface__label,
  .pface__note,
  .pface__row {
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-align: center;
    white-space: nowrap;
    color: var(--panel-legend);
  }
  .pface__note {
    min-height: 1.2em;
    color: var(--panel-dim);
  }
  .pface__row {
    max-width: 70px;
    white-space: normal;
    line-height: 1.15;
  }
  .pface__touched .pface__label {
    color: var(--accent);
  }
  .pface__select,
  .pface__button,
  .pface__lever,
  .pface__screen-cell {
    display: grid;
    justify-items: center;
    gap: 4px;
  }
  .pface__leds {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .pface__led-row,
  .pface__mark {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 1px 2px;
    border: 0;
    background: none;
    font: 700 8px var(--font-sans);
    letter-spacing: 0.04em;
    color: var(--panel-dim);
    cursor: pointer;
  }
  .pface__led {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--led-off);
    flex: none;
    transition: background-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
  }
  .pface__led--on {
    background: var(--led-on);
    box-shadow: 0 0 6px var(--led-on);
  }
  .pface__updown,
  .pface__key {
    border: 1px solid var(--panel-edge);
    border-radius: 6px;
    background: var(--knob-cap);
    color: var(--panel-legend);
    cursor: pointer;
  }
  .pface__updown {
    width: 30px;
    padding: 2px 0;
    font-size: 8px;
    line-height: 1.3;
  }
  .pface__key {
    display: grid;
    place-items: center;
    width: 34px;
    height: 22px;
  }
  .pface__lever-body {
    display: flex;
    gap: 5px;
    align-items: stretch;
  }
  .pface__slot {
    position: relative;
    width: 12px;
    height: calc(var(--positions) * 16px);
    border-radius: 6px;
    background: var(--lever-slot);
    border: 1px solid var(--panel-edge);
  }
  .pface__handle {
    position: absolute;
    left: -3px;
    width: 16px;
    height: 12px;
    top: calc(var(--at) * 16px + 1px);
    border-radius: 4px;
    background: var(--lever-cap);
    transition: top var(--dur-fast) var(--ease-out);
  }
  .pface__marks {
    display: grid;
    grid-auto-rows: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .pface__mark--on,
  .pface__led-row:has(.pface__led--on) {
    color: var(--panel-legend);
  }
  .pface__screen {
    min-width: 92px;
    padding: 6px 8px;
    border: 3px solid var(--panel-edge);
    border-radius: 4px;
    background: var(--screen-bg);
    font: 600 10px var(--font-mono);
    color: var(--screen-ink);
    text-align: center;
  }
  .pface__screen--wide {
    min-width: 150px;
  }
  .pface__pads {
    display: flex;
    gap: 6px;
    margin-left: auto;
  }
  .pface__pad {
    display: grid;
    place-items: end center;
    width: 26px;
    height: 30px;
    border-radius: 4px;
    background: var(--knob-cap);
    border: 1px solid var(--panel-edge);
  }
  button:disabled {
    cursor: default;
  }
  button:focus-visible {
    outline: 2px solid var(--accent);
  }
</style>
