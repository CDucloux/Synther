<script lang="ts">
  /** Icône pleine lecture / pause. */
  interface Props {
    playing: boolean;
    size?: number;
  }
  let { playing, size = 20 }: Props = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  {#if playing}
    <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
  {:else}
    <path d="M7 4v16l13-8z" />
  {/if}
</svg>
