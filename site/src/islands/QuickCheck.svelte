<script lang="ts">
  // Question éclair dans le texte d'une leçon : deux à quatre réponses, explication après le choix.
  import { fly } from 'svelte/transition';
  import Icon from '../components/Icon.svelte';
  import { t, type Lang } from '../lib/i18n';
  import { rise } from '../lib/motion';

  interface Props {
    lang: Lang;
    question: string;
    options: string[];
    /** Index de la bonne réponse dans `options`. */
    answer: number;
    explain: string;
    /** Réponses en police à chasse fixe (valeurs, fréquences). */
    mono?: boolean;
  }
  let { lang, question, options, answer, explain, mono = false }: Props = $props();
  let picked = $state<number | null>(null);
  const answered = $derived(picked !== null);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="question" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{question}</span>
  </header>
  <div class="quick" role="group" aria-label={question} style="--quick-count: {options.length}">
    {#each options as option, index (index)}
      {@const right = answered && index === answer}
      {@const wrong = answered && index === picked && index !== answer}
      <button
        class="quick__option"
        class:quick__option--mono={mono}
        class:quick__option--right={right}
        class:quick__option--wrong={wrong}
        data-ripple
        aria-pressed={picked === index}
        disabled={answered && !right && !wrong}
        onclick={() => (picked = index)}
      >
        {#if right}<Icon name="check" size={15} stroke={2.6} />{/if}
        {#if wrong}<Icon name="close" size={15} stroke={2.6} />{/if}
        <span>{option}</span>
      </button>
    {/each}
  </div>
  {#if answered}
    <p class="data-card__note quick__explain" role="status" in:fly={rise()}>
      <strong>{t(lang, picked === answer ? 'right' : 'notQuite')}</strong>
      {explain}
    </p>
  {/if}
</section>

<style>
  .quick {
    display: grid;
    grid-template-columns: repeat(min(var(--quick-count), 3), minmax(0, 1fr));
    gap: var(--space-2);
  }
  .quick__option {
    min-height: 48px;
    padding: 0 var(--space-2);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font: 600 14px/18px var(--font-sans);
    cursor: pointer;
  }
  .quick__option--mono {
    font-family: var(--font-mono);
    font-weight: 500;
  }
  .quick__option--right {
    border-color: var(--accent);
    background: var(--hint-bg);
    color: var(--ink);
  }
  .quick__option--right :global(svg) {
    color: var(--accent);
  }
  .quick__option--wrong {
    color: var(--muted);
  }
  .quick__option:disabled {
    color: var(--muted);
    cursor: default;
  }
  .quick__explain {
    color: var(--hint-ink);
  }
  .quick__explain strong {
    color: var(--ink);
  }
</style>
