<script lang="ts">
  // Curseur du site (maquette A validée le 2026-12-02 : « piste remplie ») : piste épaisse, part remplie
  // en violet lumineux, gros bouton blanc auréolé, repères facultatifs sous la piste. Le vrai curseur du
  // navigateur reste dessous, transparent : toucher, clavier et lecteurs d'écran marchent comme avant.
  interface Props {
    id?: string;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    /** Nom lu par les lecteurs d'écran quand aucun <label for> ne le donne. */
    label?: string;
    /** Repères sous la piste : position (dans les unités du curseur) et texte. */
    marks?: { at: number; label: string }[];
    oninput?: (event: Event & { currentTarget: HTMLInputElement }) => void;
    onchange?: (event: Event & { currentTarget: HTMLInputElement }) => void;
  }
  let { id, value = $bindable(0), min = 0, max = 100, step = 1, disabled = false, label, marks = [], oninput, onchange }: Props = $props();

  const fraction = (at: number): number => (max > min ? Math.min(1, Math.max(0, (at - min) / (max - min))) : 0);
</script>

<div class="slider" class:slider--marks={marks.length > 0} class:slider--off={disabled} style="--fill: {fraction(value)}">
  <input {id} class="slider__input" type="range" {min} {max} {step} {disabled} aria-label={label} bind:value {oninput} {onchange} />
  <span class="slider__track" aria-hidden="true"><span class="slider__fill"></span></span>
  <span class="slider__thumb" aria-hidden="true"></span>
  {#if marks.length}
    <span class="slider__marks mono" aria-hidden="true">
      {#each marks as mark (mark.label)}
        <span class="slider__mark" style="--at: {fraction(mark.at)}">{mark.label}</span>
      {/each}
    </span>
  {/if}
</div>
