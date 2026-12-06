<script lang="ts">
  // Carte du parcours : choix du module, leçons reliées par une ligne, état de chacune.
  import { onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { course, prerequisiteLabel, type CourseModule } from '../lib/course';
  import { t, type Lang } from '../lib/i18n';
  import { langHref } from '../lib/paths';
  import { doneLessons, onProgress } from '../lib/progress';

  let { lang, initial = course[0].id }: { lang: Lang; initial?: CourseModule['id'] } = $props();
  let selected = $state<CourseModule['id']>(initial);
  let done = $state<string[]>([]);

  onMount(() => {
    done = doneLessons();
    return onProgress(() => (done = doneLessons()));
  });

  const module = $derived(course.find((item) => item.id === selected) ?? course[0]);
  /** Prochaine leçon conseillée : la première rédigée et pas encore réussie (toutes restent ouvertes). */
  const currentIndex = $derived(module.lessons.findIndex((lesson) => lesson.available && !done.includes(lesson.slug)));

  function choose(id: CourseModule['id']): void {
    selected = id;
    history.replaceState(null, '', langHref(lang, `course/${id}`));
  }
</script>

<div
  class="seg seg--large"
  role="group"
  aria-label={t(lang, 'module')}
  style="--seg-count: {course.length}; --seg-index: {course.findIndex((item) => item.id === selected)}"
>
  <span class="seg__thumb" aria-hidden="true"></span>
  {#each course as item (item.id)}
    <button class="seg__item" aria-pressed={item.id === selected} onclick={() => choose(item.id)}>
      {item.short[lang]}
    </button>
  {/each}
</div>

<h2 class="module-title">{module.title[lang]}</h2>
{#if !module.lessons.length}<p class="soon">{t(lang, 'soon')}</p>{/if}

<ol class="timeline">
  {#each module.lessons as lesson, index (lesson.slug)}
    {@const isDone = done.includes(lesson.slug)}
    {@const isCurrent = index === currentIndex}
    {#if lesson.part}
      <li class="eyebrow part">{lesson.part[lang]}</li>
    {/if}
    <li>
      <svelte:element
        this={lesson.available ? 'a' : 'div'}
        class="step"
        href={lesson.available ? langHref(lang, `lesson/${lesson.slug}`) : undefined}
        data-ripple={lesson.available ? '' : undefined}
      >
      <div class="rail">
        <span class="node" class:node--done={isDone} class:node--current={isCurrent && !isDone}>
          {#if isDone}<Icon name="check" size={14} stroke={3} />{:else}{index + 1}{/if}
        </span>
        {#if index < module.lessons.length - 1}
          <span class="line" class:line--done={isDone}></span>
        {/if}
      </div>
      <div class="box" class:box--current={isCurrent}>
        <div class="box__text">
          <span class="box__title" class:box__title--dim={!lesson.available}>{lesson.title[lang]}</span>
          <span class="box__sub">
            {#if isDone}
              {t(lang, 'doneSub')}
            {:else if !lesson.available}
              {lesson.extension ? `${t(lang, 'extension')} · ` : ''}{t(lang, 'soon')}
            {:else}
              {isCurrent ? `${t(lang, 'current')} · ` : ''}{prerequisiteLabel(lesson.slug, lang)}
            {/if}
          </span>
        </div>
        {#if isCurrent && lesson.available}
          <span class="resume">{t(lang, 'resume')}</span>
        {:else if lesson.available}
          <span class="chevron" aria-hidden="true"><Icon name="chevron" size={18} stroke={2} /></span>
        {/if}
      </div>
      </svelte:element>
    </li>
  {/each}
</ol>

<style>
  .module-title {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
  }
  .soon {
    margin: 0;
    color: var(--muted);
  }
  .timeline {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
  }
  .part {
    margin: 12px 0 10px;
  }
  .part:first-child {
    margin-top: 0;
  }
  .step {
    display: flex;
    gap: 14px;
    min-height: 60px;
    margin: 0 calc(-1 * var(--space-2));
    padding: 0 var(--space-2);
    border-radius: var(--radius-lg);
    color: inherit;
    text-decoration: none;
  }
  a.step:hover .box__title {
    color: var(--accent);
  }
  .chevron {
    flex: none;
    display: inline-flex;
    color: var(--muted);
  }
  .rail {
    flex: none;
    width: 28px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .node {
    width: 28px;
    height: 28px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border);
    color: var(--muted);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 12px;
  }
  .node,
  .line,
  .box {
    transition:
      background-color var(--dur-base) var(--ease-out),
      border-color var(--dur-base) var(--ease-out),
      color var(--dur-base) var(--ease-out);
  }
  .node--done {
    border: 0;
    background: var(--accent);
    color: var(--accent-ink);
  }
  .node--current {
    border: 2px solid var(--accent);
    color: var(--accent);
  }
  .line {
    flex: 1;
    width: 2px;
    margin: 4px 0;
    background: var(--border);
  }
  .line--done {
    background: var(--accent);
  }
  .box {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
    padding-top: 2px;
  }
  .box--current {
    padding: 12px 12px 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--surface-1);
  }
  .box__text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .box__title {
    font-size: 16px;
    line-height: 20px;
    font-weight: 600;
  }
  .box__title--dim {
    color: var(--muted);
  }
  .box__sub {
    font-size: 13px;
    line-height: 18px;
    color: var(--muted);
  }
  .resume {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 14px;
    border-radius: var(--radius-md);
    background: var(--accent);
    color: var(--accent-ink);
    display: inline-flex;
    align-items: center;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
  }
</style>
