<script lang="ts">
  // Potard du site (maquette C validée le 2026-12-02), pour les cartes qui imitent une façade de synthé :
  // arc de valeur violet sur 270°, index blanc, nom et valeur dessous. On le tourne en glissant vers le
  // haut ou vers la droite (vers le bas ou la gauche pour baisser) ; le vrai curseur du navigateur,
  // invisible, garde le clavier et les lecteurs d'écran.
  interface Props {
    id: string;
    value: number;
    label: string;
    /** Valeur affichée sous le potard (« 951 Hz »). */
    text: string;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    /** Appelé à chaque changement (glisser ou clavier), avec la nouvelle valeur. */
    oninput?: (value: number) => void;
  }
  let { id, value = $bindable(0), label, text, min = 0, max = 100, step = 1, disabled = false, oninput }: Props = $props();

  /** Course du doigt (px) pour aller d'un bout à l'autre. */
  const TRAVEL = 180;
  const SIZE = 84;
  const CENTER = SIZE / 2;
  const RADIUS = 36;

  const fraction = $derived(max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0);
  const angle = $derived(-135 + 270 * fraction);

  function point(degrees: number, radius: number): [number, number] {
    const radians = (degrees * Math.PI) / 180;
    return [CENTER + radius * Math.sin(radians), CENTER - radius * Math.cos(radians)];
  }

  function arc(from: number, to: number): string {
    const [startX, startY] = point(from, RADIUS);
    const [endX, endY] = point(to, RADIUS);
    return `M${startX.toFixed(2)} ${startY.toFixed(2)} A${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
  }

  const track = arc(-135, 135);
  const fill = $derived(arc(-135, Math.max(-134.5, angle)));
  const tip = $derived(point(angle, 19));

  function set(next: number): void {
    const snapped = Math.min(max, Math.max(min, Math.round((next - min) / step) * step + min));
    if (snapped === value) return;
    value = snapped;
    oninput?.(snapped);
  }

  let drag: { pointer: number; x: number; y: number; from: number } | null = null;

  function down(event: PointerEvent): void {
    if (disabled) return;
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: value };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function move(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointer) return;
    const travel = event.clientX - drag.x - (event.clientY - drag.y);
    set(drag.from + (travel / TRAVEL) * (max - min));
  }

  function up(event: PointerEvent): void {
    if (drag?.pointer === event.pointerId) drag = null;
  }
</script>

<div class="knob" class:knob--off={disabled}>
  <input {id} class="knob__input" type="range" {min} {max} {step} {disabled} {value} oninput={(event) => set(Number(event.currentTarget.value))} />
  <!-- Le potard se manipule au doigt ; le curseur invisible juste avant le rend utilisable au clavier. -->
  <div class="knob__dial" aria-hidden="true" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
    <svg viewBox="0 0 {SIZE} {SIZE}">
      <path class="knob__track" d={track} />
      <path class="knob__fill" d={fill} />
      <circle class="knob__body" cx={CENTER} cy={CENTER} r="25" />
      <line class="knob__index" x1={CENTER} y1={CENTER} x2={tip[0]} y2={tip[1]} />
    </svg>
  </div>
  <label class="knob__label" for={id}>{label}</label>
  <span class="knob__value mono">{text}</span>
</div>
