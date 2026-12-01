<script lang="ts">
  import { exclusive } from '../lib/audio';
  // Échauffement d'oreille de l'accueil : une question tirée au hasard des tests des leçons déjà
  // terminées. On écoute, on répond sur place, on voit l'explication, on peut en tirer une autre.
  import { onDestroy } from 'svelte';
  import { fade } from 'svelte/transition';
  import Icon from './Icon.svelte';
  import PlayIcon from './PlayIcon.svelte';
  import { course, type EarQuestion, type Lesson } from '../lib/course';
  import { answerIndex, answerOptions, instrumentOf, playQuestion, type Instrument } from '../lib/ear';
  import type { Lang } from '../lib/i18n';

  let { lang, done }: { lang: Lang; done: string[] } = $props();

  interface Draw {
    lesson: Lesson;
    question: EarQuestion;
    instrument: Instrument;
  }

  const ui = {
    title: { fr: 'Échauffement d’oreille', en: 'Ear warm-up' },
    from: { fr: 'tiré de', en: 'from' },
    question: { fr: 'Quelle onde entends-tu ?', en: 'Which wave do you hear?' },
    listen: { fr: 'Écouter', en: 'Listen' },
    stop: { fr: 'Arrêter', en: 'Stop' },
    another: { fr: 'Une autre', en: 'Another one' },
    right: { fr: 'Oui.', en: 'Yes.' },
    wrong: { fr: 'Pas tout à fait.', en: 'Not quite.' },
  };

  const pool = $derived(
    course.flatMap((module) =>
      module.lessons
        .filter((lesson) => lesson.available && done.includes(lesson.slug) && lesson.test?.length)
        .flatMap((lesson) => (lesson.test ?? []).map((question) => ({ lesson, question, instrument: instrumentOf(module.id) }))),
    ),
  );

  let draw = $state<Draw | null>(null);
  let picked = $state<number | null>(null);
  let playing = $state(false);
  let stop: (() => void) | null = null;

  function reroll(): void {
    stop?.();
    stop = null;
    playing = false;
    picked = null;
    const others = pool.length > 1 ? pool.filter((item) => item.question !== draw?.question) : pool;
    draw = others[Math.floor(Math.random() * others.length)] ?? null;
  }

  $effect(() => {
    if (!draw && pool.length) reroll();
  });

  function play(): void {
    if (!draw) return;
    if (playing) {
      stop?.();
      stop = null;
      playing = false;
      return;
    }
    solo.claim();
    stop = playQuestion(draw.question, draw.instrument, () => (playing = false));
    playing = stop !== null;
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    stop?.(); stop = null; playing = false;
  });
  onDestroy(() => stop?.());

  const options = $derived(draw ? answerOptions(draw.question, lang) : []);
  const answer = $derived(draw ? answerIndex(draw.question) : -1);
</script>

{#if draw}
  <section class="warmup">
    <header class="warmup__head">
      <span class="warmup__icon"><Icon name="headphones" size={16} stroke={2} /></span>
      <span class="warmup__title">{ui.title[lang]}</span>
      <span class="warmup__from">{ui.from[lang]} « {draw.lesson.title[lang]} »</span>
    </header>

    <div class="warmup__ask">
      <button class="play" aria-label={playing ? ui.stop[lang] : ui.listen[lang]} onclick={play}>
        <PlayIcon {playing} size={20} />
      </button>
      <p>{draw.question.prompt?.[lang] ?? ui.question[lang]}</p>
    </div>

    <div class="warmup__choices" role="group" aria-label={draw.question.prompt?.[lang] ?? ui.question[lang]}>
      {#each options as option, index (option)}
        <button
          class="chip"
          data-ripple
          class:chip--right={picked !== null && index === answer}
          class:chip--wrong={picked === index && index !== answer}
          disabled={picked !== null}
          onclick={() => (picked = index)}>{option}</button
        >
      {/each}
    </div>

    {#if picked !== null}
      <div class="warmup__result" in:fade={{ duration: 200 }}>
        <p><b>{picked === answer ? ui.right[lang] : ui.wrong[lang]}</b> {draw.question.explain[lang]}</p>
        <button class="warmup__again" data-ripple onclick={reroll}>
          <Icon name="loop" size={16} stroke={2} />
          {ui.another[lang]}
        </button>
      </div>
    {/if}
  </section>
{/if}

<style>
  .warmup {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: var(--space-4);
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    background: var(--surface-1);
  }
  .warmup__head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 700;
  }
  .warmup__icon {
    display: flex;
    color: var(--accent);
  }
  .warmup__title {
    white-space: nowrap;
  }
  .warmup__from {
    margin-left: auto;
    min-width: 0;
    overflow: hidden;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .warmup__ask {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .warmup__ask p {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }
  .warmup__choices {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .chip {
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid transparent;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    color: var(--ink-2);
    font: 600 14px var(--font-sans);
    cursor: pointer;
    transition:
      background var(--dur-fast) var(--ease-out),
      border-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .chip:disabled {
    cursor: default;
  }
  .chip:disabled:not(.chip--right):not(.chip--wrong) {
    opacity: 0.55;
  }
  .chip--right {
    border-color: var(--accent);
    background: var(--hint-bg);
    color: var(--ink);
  }
  .chip--wrong {
    border-color: var(--warning-line);
    color: var(--muted);
    text-decoration: line-through;
  }
  .warmup__result {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
  }
  .warmup__result p {
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
    line-height: 20px;
  }
  .warmup__again {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    padding: 0 14px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink);
    font: 600 14px var(--font-sans);
    cursor: pointer;
  }
</style>
