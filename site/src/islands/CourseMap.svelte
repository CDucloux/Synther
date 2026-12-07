<script lang="ts">
  // Carte du parcours : choix du module, leçons reliées par une ligne. Pas de leçon « en cours » ni de leçon
  // cochée (demande de l'utilisateur, 2026-12-07 : l'accès est libre, il n'y a pas de progression à suivre).
  import Icon from '../components/Icon.svelte';
  import { course, prerequisiteLabel, type CourseModule } from '../lib/course';
  import { t, type Lang } from '../lib/i18n';
  import { langHref } from '../lib/paths';

  let { lang, initial = course[0].id }: { lang: Lang; initial?: CourseModule['id'] } = $props();
  let selected = $state<CourseModule['id']>(initial);

  const module = $derived(course.find((item) => item.id === selected) ?? course[0]);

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
        <span class="node">{index + 1}</span>
        {#if index < module.lessons.length - 1}
          <span class="line"></span>
        {/if}
      </div>
      <div class="box">
        <div class="box__text">
          <span class="box__title" class:box__title--dim={!lesson.available}>{lesson.title[lang]}</span>
          <span class="box__sub">
            {#if !lesson.available}
              {lesson.extension ? `${t(lang, 'extension')} · ` : ''}{t(lang, 'soon')}
            {:else}
              {lesson.subtitle?.[lang] ?? prerequisiteLabel(lesson.slug, lang)}
            {/if}
          </span>
        </div>
        {#if lesson.available}
          {#if lesson.minutes}<span class="minutes mono">{lesson.minutes} min</span>{/if}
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
  .minutes {
    flex: none;
    font-size: 12px;
    color: var(--muted);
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
  .line {
    flex: 1;
    width: 2px;
    margin: 4px 0;
    background: var(--border);
  }
  .box {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
    padding-top: 2px;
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
</style>
