<script lang="ts" module>
  export interface StepCell {
    pitch: number | null;
    length?: number;
    accent?: boolean;
    slide?: boolean;
  }
</script>

<script lang="ts">
  // Bande de pas des cartes « grands sons du synthé » : une case par note (largeur = durée, hauteur du
  // trait = hauteur de la note), le pas qui sonne en violet. Accent = case pleine ; liaison = trait qui
  // rejoint la case suivante ; silence = case vide.
  //   cells   : les pas (`pitch` de 0 à 1, ou null pour un silence)
  //   current : index du pas qui sonne, -1 sinon
  //   label   : texte lu par les lecteurs d'écran
  interface Props {
    cells: StepCell[];
    current: number;
    label: string;
  }
  let { cells, current, label }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 56;
  const GAP = 2;

  const boxes = $derived.by(() => {
    const total = cells.reduce((sum, cell) => sum + (cell.length ?? 1), 0);
    let left = 0;
    return cells.map((cell) => {
      const width = ((cell.length ?? 1) / total) * WIDTH;
      const box = { x: left, width, y: cell.pitch === null ? null : 6 + (1 - cell.pitch) * (HEIGHT - 16) };
      left += width;
      return box;
    });
  });
</script>

<svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label={label}>
  {#each cells as cell, index (index)}
    {@const box = boxes[index]}
    <rect
      x={box.x + GAP / 2}
      y="1"
      width={Math.max(1, box.width - GAP)}
      height={HEIGHT - 2}
      rx="3"
      fill={index === current ? 'var(--accent)' : cell.accent ? 'var(--surface-2)' : 'none'}
      fill-opacity={index === current ? 0.25 : 1}
      stroke={index === current ? 'var(--accent)' : 'var(--border)'}
    />
    {#if box.y !== null}
      <rect x={box.x + GAP + 1} y={box.y} width={Math.max(1, box.width - 2 * GAP - 2 + (cell.slide ? 2 * GAP + 2 : 0))} height="4" rx="1" fill={index === current ? 'var(--accent)' : 'var(--signal)'} />
    {/if}
  {/each}
</svg>
