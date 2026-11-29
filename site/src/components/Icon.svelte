<script lang="ts" module>
  /** Icônes au trait (Console nuit) : 24 × 24, couleur héritée du texte. */
  export const icons = {
    map: ['M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z', 'M9 4v14M15 6v14'],
    back: ['M19 12H5M11 6l-6 6 6 6'],
    close: ['M6 6l12 12M18 6 6 18'],
    arrow: ['M5 12h14M13 6l6 6-6 6'],
    chevron: ['m9 6 6 6-6 6'],
    chevronDown: ['m6 9 6 6 6-6'],
    check: ['M20 6 9 17l-5-5'],
    home: ['M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
    labs: ['M3 10v4M7 6v12M11 3v18M15 8v8M19 11v2'],
    wave: ['M2 12c2.5-6 5-6 7.5 0s5 6 7.5 0 3.5-4 5-2'],
    note: ['M9 18V5l12-2v13', 'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
    bass: ['M14 4l6 6M17 7l-9 9M8 16l-3 3M10 14l-4-1-2 2 3 3 2-2-1-4'],
    clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  } as const;

  export type IconName = keyof typeof icons;
</script>

<script lang="ts">
  interface Props {
    name: IconName;
    size?: number;
    stroke?: number;
  }
  let { name, size = 22, stroke = 1.8 }: Props = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each icons[name] as path (path)}
    <path d={path} />
  {/each}
</svg>
