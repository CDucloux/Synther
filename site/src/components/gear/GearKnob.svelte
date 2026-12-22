<script lang="ts">
  // Potard dessiné dans un appareil (`GearFace`) : tourne avec le réglage, et sous le doigt si `oninput`.
  // Le vrai curseur accessible est le `Knob` de même nom, sous le dessin.
  interface Props {
    cx: number;
    cy: number;
    radius: number;
    /** Position de 0 à 1. */
    turn: number;
    color?: string;
    oninput?: (turn: number) => void;
  }
  let { cx, cy, radius, turn, color = 'var(--knob-index)', oninput }: Props = $props();

  const TRAVEL = 160;
  let drag: { pointer: number; x: number; y: number; from: number } | null = null;

  function down(event: PointerEvent): void {
    if (!oninput) return;
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: turn };
    (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  function move(event: PointerEvent): void {
    if (!drag || drag.pointer !== event.pointerId) return;
    oninput?.(Math.min(1, Math.max(0, drag.from + (event.clientX - drag.x - (event.clientY - drag.y)) / TRAVEL)));
  }
  function up(): void {
    drag = null;
  }
</script>

<g class:live={oninput} role="presentation" transform="translate({cx} {cy})" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
  <circle r={radius * 1.5} fill="transparent" />
  <g transform="rotate({-150 + 300 * turn})">
    <circle class="skirt" r={radius} />
    <circle class="cap" r={radius * 0.72} />
    <line y1={-radius * 0.95} y2={-radius * 0.3} stroke={color} stroke-width={radius * 0.24} stroke-linecap="round" />
  </g>
</g>

<style>
  .live {
    cursor: grab;
    touch-action: none;
  }
  .skirt {
    fill: var(--knob-skirt);
    stroke: var(--gear-edge);
  }
  .cap {
    fill: var(--knob-cap);
    stroke: var(--knob-cap-light);
  }
</style>
