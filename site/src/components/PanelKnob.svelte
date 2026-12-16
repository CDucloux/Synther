<script lang="ts">
  // Potard de la façade réaliste (`PanelFace`) : jupe noire à graduations, chapeau gris, index blanc,
  // comme sur le Messenger et le minilogue xd. On le tourne en glissant vers le haut ou la droite ; le
  // vrai curseur du navigateur, invisible, garde le clavier. Potard changé par rapport à la fiche :
  // anneau violet. Sans `oninput` : dessiné pour la ressemblance, fixe.
  interface Props {
    id: string;
    value: number;
    label: string;
    text?: string;
    min?: number;
    max?: number;
    step?: number;
    big?: boolean;
    touched?: boolean;
    oninput?: (value: number) => void;
  }
  let { id, value, label, text = '', min = 0, max = 100, step = 1, big = false, touched = false, oninput }: Props = $props();

  const TRAVEL = 160;
  const fraction = $derived(max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0);
  const angle = $derived(-150 + 300 * fraction);
  const ticks = Array.from({ length: 11 }, (_, index) => -150 + index * 30);

  function point(degrees: number, radius: number): [number, number] {
    const radians = (degrees * Math.PI) / 180;
    return [50 + radius * Math.sin(radians), 50 - radius * Math.cos(radians)];
  }

  function set(next: number): void {
    const snapped = Math.min(max, Math.max(min, Math.round((next - min) / step) * step + min));
    if (snapped !== value) oninput?.(snapped);
  }

  let drag: { pointer: number; x: number; y: number; from: number } | null = null;
  function down(event: PointerEvent): void {
    if (!oninput) return;
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: value };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  function move(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointer) return;
    set(drag.from + ((event.clientX - drag.x - (event.clientY - drag.y)) / TRAVEL) * (max - min));
  }
  function up(event: PointerEvent): void {
    if (drag?.pointer === event.pointerId) drag = null;
  }
</script>

<div class="pknob" class:pknob--big={big} class:pknob--fixed={!oninput}>
  <span class="pknob__label">{label}</span>
  <input {id} class="pknob__input" type="range" {min} {max} {step} {value} disabled={!oninput} aria-label={label} oninput={(event) => set(Number(event.currentTarget.value))} />
  <div class="pknob__dial" aria-hidden="true" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
    <svg viewBox="0 0 100 100">
      {#each ticks as tick (tick)}
        {@const [x1, y1] = point(tick, 44)}
        {@const [x2, y2] = point(tick, 49)}
        <line class="pknob__tick" {x1} {y1} {x2} {y2} />
      {/each}
      {#if touched}<circle class="pknob__ring" cx="50" cy="50" r="41" />{/if}
      <circle class="pknob__skirt" cx="50" cy="50" r="38" />
      <circle class="pknob__cap" cx="50" cy="50" r="27" />
      <g transform="rotate({angle} 50 50)">
        <line class="pknob__index" x1="50" y1="14" x2="50" y2="34" />
      </g>
    </svg>
  </div>
  {#if text}<span class="pknob__value">{text}</span>{/if}
</div>

<style>
  .pknob {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 2px;
    width: 64px;
  }
  .pknob--big {
    width: 104px;
  }
  .pknob__label {
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-align: center;
    line-height: 1.1;
    color: var(--panel-legend);
    min-height: 2.2em;
    display: flex;
    align-items: flex-end;
  }
  .pknob__input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
  .pknob__dial {
    width: 52px;
    height: 52px;
    touch-action: none;
    cursor: grab;
  }
  .pknob--big .pknob__dial {
    width: 92px;
    height: 92px;
  }
  .pknob--fixed .pknob__dial {
    cursor: default;
  }
  .pknob__input:focus-visible + .pknob__dial {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: 50%;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .pknob__tick {
    stroke: var(--panel-legend);
    stroke-width: 2;
  }
  .pknob__ring {
    fill: none;
    stroke: var(--accent);
    stroke-width: 4;
  }
  .pknob__skirt {
    fill: var(--knob-skirt);
    stroke: var(--panel-edge);
    stroke-width: 1.5;
  }
  .pknob__cap {
    fill: var(--knob-cap);
    stroke: var(--knob-cap-light);
    stroke-width: 2;
  }
  .pknob__index {
    stroke: var(--knob-index);
    stroke-width: 4;
    stroke-linecap: round;
  }
  .pknob__value {
    font: 600 9px var(--font-mono);
    color: var(--panel-dim);
    white-space: nowrap;
  }
</style>
