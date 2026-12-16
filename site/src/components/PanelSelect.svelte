<script lang="ts">
  // Sélecteur à LED de la façade réaliste (`PanelFace`) : colonne de LED, une par position, et sa commande
  // (Messenger : bouton à bascule ▲ / ▼ ; minilogue xd : levier à rappel). Sans `onchange` : fixe.
  import type { EditControl } from '../lib/sheet-edit';
  import type { Machine } from '../lib/sheet-sound';

  interface Props {
    control: EditControl;
    label: string;
    value: unknown;
    touched: boolean;
    machine: Machine;
    onchange?: (value: unknown) => void;
  }
  let { control, label, value, touched, machine, onchange }: Props = $props();
  const at = $derived(control.options.findIndex(([id]) => String(id) === String(value)));
</script>

<div class="pface-select" class:pface-select--xd={machine === 'minilogue-xd'}>
  <!-- Messenger : bouton à bascule ▲ / ▼ à gauche de la colonne de LED ; minilogue xd : levier à rappel
       (pousser vers le haut ou le bas) devant la colonne de LED (manuels p. 6 et p. 5). -->
  <div class="pface__select" class:pface__off={!control.played} class:pface__touched={touched}>
    <div class="pface__select-body">
      <div class="pface__rocker">
        <button class="pface__half" disabled={!onchange || at <= 0} aria-label="{label} ▲" onclick={() => onchange?.(control.options[at - 1][0])}>
          <svg viewBox="0 0 20 14" aria-hidden="true"><path d="M10 3 L16 11 L4 11 Z" /></svg>
        </button>
        <button class="pface__half" disabled={!onchange || at >= control.options.length - 1} aria-label="{label} ▼" onclick={() => onchange?.(control.options[at + 1][0])}>
          <svg viewBox="0 0 20 14" aria-hidden="true"><path d="M4 3 L16 3 L10 11 Z" /></svg>
        </button>
      </div>
      <ul class="pface__leds">
        {#each control.options as [id, name] (id)}
          <li>
            <button class="pface__led-row" disabled={!onchange} onclick={() => onchange?.(id)}>
              <span class="pface__led" class:pface__led--on={String(id) === String(value)}></span>{name}
            </button>
          </li>
        {/each}
      </ul>
    </div>
    <span class="pface__label">{label}</span>
  </div>
</div>

<style>
  .pface-select .pface__select-body {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .pface-select .pface__rocker {
    display: grid;
    grid-template-rows: 1fr 1fr;
    width: 26px;
    height: 46px;
    border: 1.5px solid var(--panel-legend);
    border-radius: 7px;
    overflow: hidden;
    background: var(--knob-cap);
  }

  .pface-select .pface__half {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }

  .pface-select .pface__half + .pface-select .pface__half {
    border-top: 1px solid var(--panel-line);
  }

  .pface-select .pface__half svg {
    width: 13px;
    height: 10px;
    fill: none;
    stroke: var(--panel-legend);
    stroke-width: 1.6;
    stroke-linejoin: round;
  }

  .pface-select .pface__half:active:not(:disabled) {
    background: var(--knob-cap-light);
  }

  .pface-select--xd .pface__rocker {
    position: relative;
    width: 14px;
    height: 44px;
    border: 1px solid var(--panel-edge);
    border-radius: 7px;
    background: var(--lever-slot);
  }

  .pface-select--xd .pface__rocker::after {
    content: '';
    position: absolute;
    left: -2px;
    right: -2px;
    top: 50%;
    height: 12px;
    margin-top: -6px;
    border-radius: 4px;
    background: var(--lever-cap);
    pointer-events: none;
  }

  .pface-select--xd .pface__half svg {
    display: none;
  }

  .pface-select--xd .pface__half + .pface-select .pface__half {
    border-top: 0;
  }
</style>
