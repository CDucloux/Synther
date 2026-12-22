<script lang="ts">
  // Appareil d'une chaîne de son, dessiné d'après le vrai : Marshall Guv'nor vue de dessus (photos Marshall) et
  // façade de l'Ampeg SVT-2 PRO (manuel, p. 4). Noms en lettres ordinaires, jamais les logos.
  import GearKnob from './GearKnob.svelte';
  import { GEAR, type GearKind, type KnobValues } from '../../lib/rig-gear';

  interface Props {
    gear: GearKind;
    on: boolean;
    knobs: KnobValues;
    /** Potards mobiles au doigt (appareil ouvert en grand). */
    onknob?: (id: string, value: number) => void;
  }
  let { gear, on, knobs, onknob }: Props = $props();

  const CAPS = ['var(--cap-red)', 'var(--cap-blue)', 'var(--cap-blue)', 'var(--cap-blue)', 'var(--cap-yellow)'];
  /** Filets rouges de la Guv'nor, de plus en plus serrés vers le bas. */
  const STRIPES = [92, 112, 129, 143, 155, 165, 173, 180, 186, 191];
  /** Centre de chaque potard de la façade du SVT-2 PRO, relevé sur le schéma du manuel. */
  const DIALS: Record<string, number> = { gain: 199, drive: 287, bass: 326, midrange: 365, frequency: 405, treble: 445, master: 484 };
  const BANDS = Array.from({ length: 9 }, (_, index) => 289 + index * 15.8);

  const controls = $derived(GEAR[gear].controls);
  const top = (steps?: string[]): number => (steps ? steps.length - 1 : 10);

  function turner(id: string, steps?: string[]): ((turn: number) => void) | undefined {
    if (!onknob) return undefined;
    return (turn) => onknob(id, steps ? Math.round(turn * top(steps)) : Math.round(turn * 100) / 10);
  }
</script>

{#if gear === 'guvnor'}
  <svg viewBox="0 0 170 206" aria-hidden="true">
    <rect class="box" x="4" y="26" width="162" height="176" rx="5" />
    <rect class="plate" x="10" y="44" width="150" height="152" rx="2" />
    {#each STRIPES as y (y)}<line class="stripe" x1="10" x2="160" y1={y} y2={y} />{/each}
    {#each controls as control, index (control.id)}
      <GearKnob cx={23 + index * 31} cy={22} radius={12} turn={knobs[control.id] / 10} color={CAPS[index]} oninput={turner(control.id)} />
      <text class="legend" x={23 + index * 31} y="54">{control.label}</text>
    {/each}
    <text class="script script--maker" x="85" y="82">Marshall</text>
    <circle class="led" class:led--red={on} cx="85" cy="101" r="3.4" />
    <circle class="nut" cx="85" cy="131" r="13" />
    <circle class="stud" cx="85" cy="131" r="8" />
    <text class="script" x="85" y="178">The Guv’nor</text>
  </svg>
{:else}
  <svg viewBox="0 0 752 276" aria-hidden="true">
    <rect class="rack" x="1" y="1" width="750" height="274" rx="3" />
    <rect class="rack-edge" x="1" y="1" width="750" height="12" />
    <rect class="rack-edge" x="1" y="263" width="750" height="12" />
    {#each [14, 738] as x (x)}
      {#each [34, 240] as y (y)}<rect class="slot" x={x - 9} y={y - 6} width="18" height="12" rx="6" />{/each}
    {/each}
    {#each [44, 686] as x (x)}<rect class="handle" {x} y="32" width="22" height="212" rx="2" />{/each}
    <text class="brand" x="593" y="104">Ampeg</text>
    <text class="model" x="593" y="126">SVT-2 PRO</text>
    <rect class="well" x="246" y="66" width="262" height="78" rx="4" />
    {#each BANDS as x (x)}
      <line class="track" x1={x} x2={x} y1="76" y2="132" />
      <rect class="fader" x={x - 4} y="101" width="8" height="6" />
    {/each}
    <line class="track" x1="447" x2="447" y1="76" y2="132" />
    <rect class="fader" x="443" y="101" width="8" height="6" />
    <rect class="well" x="75" y="192" width="602" height="68" rx="4" />
    <circle class="nut" cx="120" cy="231" r="10" />
    <circle class="slot" cx="120" cy="231" r="5" />
    <text class="mark" x="120" y="254">INPUT</text>
    {#each [160, 247, 528] as x (x)}
      <rect class="fader" x={x - 8} y="214" width="16" height="10" />
      <rect class="fader" x={x - 8} y="233" width="16" height="10" />
    {/each}
    {#each controls as control (control.id)}
      <line class="mark-line" x1={DIALS[control.id]} x2={DIALS[control.id]} y1="199" y2="206" />
      <GearKnob cx={DIALS[control.id]} cy={222} radius={14} turn={knobs[control.id] / top(control.steps)} oninput={turner(control.id, control.steps)} />
      <text class="mark" x={DIALS[control.id]} y="254">{control.label}</text>
    {/each}
    <circle class="led" class:led--green={on} class:led--red={!on} cx="564" cy="241" r="4.5" />
    {#each [{ x: 584, name: 'STANDBY' }, { x: 628, name: 'POWER' }] as rocker (rocker.name)}
      <rect class="rocker" x={rocker.x} y="199" width="38" height="46" rx="3" />
      <line class="mark-line" x1={rocker.x + 19} x2={rocker.x + 19} y1="207" y2="217" />
      <text class="mark" x={rocker.x + 19} y="256">{rocker.name}</text>
    {/each}
  </svg>
{/if}

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
    user-select: none;
  }
  text {
    text-anchor: middle;
    fill: var(--panel-legend);
    font-family: var(--font-sans);
  }
  .box,
  .rocker {
    fill: var(--gear-black);
    stroke: var(--gear-edge);
  }
  .plate {
    fill: var(--gear-cone);
  }
  .stripe {
    stroke: var(--gear-stripe);
    stroke-width: 1.2;
  }
  .legend {
    font-size: 6.6px;
    font-weight: 700;
  }
  .script {
    font-size: 19px;
    font-weight: 800;
    font-style: italic;
    paint-order: stroke;
    stroke: var(--gear-cone);
    stroke-width: 4;
  }
  .script--maker {
    font-size: 22px;
  }
  .nut {
    fill: var(--gear-chrome-dark);
    stroke: var(--gear-chrome);
  }
  .stud {
    fill: var(--gear-chrome);
  }
  .led {
    fill: var(--led-off);
    transition: fill var(--dur-fast) var(--ease-out);
  }
  .led--red {
    fill: var(--led-red);
  }
  .led--green {
    fill: var(--led-green);
  }
  .rack {
    fill: var(--gear-steel);
    stroke: var(--gear-edge);
  }
  .rack-edge {
    fill: var(--gear-chrome-dark);
  }
  .slot {
    fill: var(--gear-cone);
  }
  .handle {
    fill: var(--gear-steel-dark);
    stroke: var(--gear-edge);
  }
  .well {
    fill: var(--gear-black);
    stroke: var(--gear-chrome-dark);
    stroke-width: 2;
  }
  .track {
    stroke: var(--gear-steel);
    stroke-width: 3;
  }
  .fader {
    fill: var(--gear-chrome-dark);
  }
  .brand {
    font-size: 27px;
    font-weight: 800;
    font-style: italic;
  }
  .model {
    font-size: 16px;
    letter-spacing: 0.08em;
  }
  .mark {
    font-size: 7px;
    font-weight: 700;
  }
  .mark-line {
    stroke: var(--panel-legend);
  }
</style>
