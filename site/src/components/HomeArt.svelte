<script lang="ts">
  // Petit dessin en tête de la carte « prochaine leçon » de l'accueil, selon le module :
  // théorie = clavier (accord de Do allumé), synthèse = forme d'onde, basse = quatre cordes et une case.
  import type { CourseModule } from '../lib/course';

  let { module }: { module: CourseModule['id'] } = $props();

  const KEY = 24;
  const WHITE = 14;
  /** Touches blanches allumées : Do, Mi, Sol de la seconde octave. */
  const LIT = [7, 9, 11];
  const blacks = Array.from({ length: WHITE - 1 }, (_, index) => index).filter((index) => [0, 1, 3, 4, 5].includes(index % 7));

  /** Dent de scie adoucie par un filtre : la somme de ses premiers harmoniques. */
  const wave = (() => {
    const points: string[] = [];
    for (let index = 0; index <= 240; index++) {
      const phase = (index / 240) * Math.PI * 2 * 3;
      let value = 0;
      for (let rank = 1; rank <= 7; rank++) value += Math.sin(rank * phase) / rank / (1 + (rank / 4) ** 2);
      points.push(`${index ? 'L' : 'M'}${((index / 240) * 336).toFixed(1)} ${(35 - value * 17).toFixed(1)}`);
    }
    return points.join(' ');
  })();
</script>

<svg class="art" viewBox="0 0 336 70" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  {#if module === 'theory'}
    {#each Array.from({ length: WHITE }, (_, index) => index) as index (index)}
      <rect x={index * KEY + 1} y="0" width={KEY - 2} height="70" rx="4" class:lit={LIT.includes(index)} class="white"></rect>
    {/each}
    {#each blacks as index (index)}
      <rect x={index * KEY + KEY * 0.66} y="0" width={KEY * 0.68} height="42" rx="3" class="black"></rect>
    {/each}
  {:else if module === 'synth'}
    <line x1="0" y1="35" x2="336" y2="35" class="axis"></line>
    <path d={wave} class="trace"></path>
  {:else}
    {#each [0, 1, 2, 3] as string (string)}
      <line x1="0" y1={14 + string * 14} x2="336" y2={14 + string * 14} class="string" style="stroke-width: {2.6 - string * 0.4}"></line>
    {/each}
    {#each [48, 120, 186, 246, 300] as fret (fret)}
      <line x1={fret} y1="6" x2={fret} y2="64" class="fret"></line>
    {/each}
    <circle cx="153" cy="28" r="7" class="dot"></circle>
    <circle cx="216" cy="42" r="7" class="dot dot--soft"></circle>
  {/if}
</svg>

<style>
  .art {
    display: block;
    width: 100%;
    height: 48px;
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 25%, #000 80%, transparent);
    mask-image: linear-gradient(90deg, transparent, #000 25%, #000 80%, transparent);
  }
  .white {
    fill: var(--ink-2);
  }
  .white.lit {
    fill: var(--accent);
  }
  .black {
    fill: var(--surface-1);
  }
  .axis {
    stroke: var(--border);
    stroke-width: 1;
  }
  .trace {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2.4;
    stroke-linejoin: round;
  }
  .string {
    stroke: var(--ink-2);
    opacity: 0.8;
  }
  .fret {
    stroke: var(--muted);
    stroke-width: 2;
    opacity: 0.6;
  }
  .dot {
    fill: var(--accent);
  }
  .dot--soft {
    opacity: 0.5;
  }
</style>
