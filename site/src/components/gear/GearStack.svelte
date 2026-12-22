<script lang="ts">
  // Tête d'ampli posée sur son baffle 8x10 (huit haut-parleurs sur quatre rangées), en silhouette.
  interface Props {
    on: boolean;
  }
  let { on }: Props = $props();
  const CONES = Array.from({ length: 8 }, (_, index) => ({ x: 15 + (index % 2) * 22, y: 42 + Math.floor(index / 2) * 20 }));
</script>

<svg viewBox="0 0 52 118" aria-hidden="true">
  <rect class="head" x="5" y="4" width="42" height="17" rx="1.5" />
  <rect class="strip" x="9" y="13.5" width="34" height="4.5" />
  <circle class="led" class:led--on={on} cx="40" cy="8.5" r="1.8" />
  <rect class="cab" x="1" y="23" width="50" height="93" rx="2" />
  <rect class="grille" x="4" y="28" width="44" height="85" />
  {#each CONES as cone, index (index)}
    <circle class="cone" cx={cone.x} cy={cone.y} r="9" />
    <circle class="dust" cx={cone.x} cy={cone.y} r="3.2" />
  {/each}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .head {
    fill: var(--gear-steel);
    stroke: var(--gear-edge);
  }
  .strip {
    fill: var(--gear-black);
  }
  .led {
    fill: var(--led-red);
    transition: fill var(--dur-fast) var(--ease-out);
  }
  .led--on {
    fill: var(--led-green);
  }
  .cab {
    fill: var(--gear-black);
    stroke: var(--gear-edge);
  }
  .grille {
    fill: var(--gear-grille);
  }
  .cone {
    fill: var(--gear-cone);
    stroke: var(--gear-steel-dark);
  }
  .dust {
    fill: var(--gear-steel-dark);
  }
</style>
