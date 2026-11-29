<script lang="ts">
  // Accueil : carte « Reprendre » et liste des modules, d'après la progression enregistrée.
  import { onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { course } from '../lib/course';
  import { t, type Lang } from '../lib/i18n';
  import { langHref } from '../lib/paths';
  import { doneLessons, onProgress } from '../lib/progress';

  let { lang }: { lang: Lang } = $props();
  let done = $state<string[]>([]);

  onMount(() => {
    done = doneLessons();
    return onProgress(() => (done = doneLessons()));
  });

  const synth = course[0];
  const total = synth.lessons.length;
  const nextIndex = $derived(synth.lessons.findIndex((lesson) => !done.includes(lesson.slug)));
  const next = $derived(nextIndex >= 0 ? synth.lessons[nextIndex] : undefined);
  const doneCount = $derived(synth.lessons.filter((lesson) => done.includes(lesson.slug)).length);
  const started = $derived(doneCount > 0);

  function moduleDone(lessons: { slug: string }[]): number {
    return lessons.filter((lesson) => done.includes(lesson.slug)).length;
  }
</script>

<h1 class="title" style="margin-top: 8px">{started ? t(lang, 'homeTitle') : t(lang, 'startTitle')}</h1>

{#if next}
  <section class="card">
    <p class="eyebrow">{synth.short[lang]} · {t(lang, 'lesson')} {nextIndex + 1} / {total}</p>
    <h2 class="resume-title">{next.title[lang]}</h2>
    {#if next.available}
      <p class="eyebrow" style="font-weight: 500">
        ≈ {next.minutes} {t(lang, 'minutes')} ·
        {nextIndex === 0
          ? t(lang, 'noPrereq')
          : `${t(lang, 'prereq')} : ${synth.lessons[nextIndex - 1].title[lang]}`}
      </p>
      <div class="progress" style="margin-top: 4px">
        <div class="progress__fill" style="width: {(doneCount / total) * 100}%"></div>
      </div>
      <a class="cta cta--inverse" style="margin-top: 8px" href={langHref(lang, `lecon/${next.slug}`)}>
        {started ? t(lang, 'continue') : t(lang, 'start')}
        <Icon name="arrow" size={20} stroke={2.2} />
      </a>
    {:else}
      <p class="eyebrow" style="font-weight: 500">{t(lang, 'nextSoon')}</p>
      <div class="progress" style="margin-top: 4px">
        <div class="progress__fill" style="width: {(doneCount / total) * 100}%"></div>
      </div>
    {/if}
  </section>
{:else}
  <section class="card"><p class="eyebrow">{t(lang, 'allDone')}</p></section>
{/if}

<h2 class="eyebrow" style="margin-top: 12px">{t(lang, 'modules')}</h2>
<div class="list">
  {#each course as module (module.id)}
    {#if module.lessons.length > 0}
      <a class="row" href={langHref(lang, `parcours/${module.id}`)}>
        <span class="row__icon"><Icon name={module.icon} /></span>
        <span class="row__body">
          <span class="row__title">{module.title[lang]}</span>
          <span class="row__sub mono">
            <span class="progress row__bar">
              <span
                class="progress__fill"
                style="display: block; width: {(moduleDone(module.lessons) / module.lessons.length) * 100}%"
              ></span>
            </span>
            {moduleDone(module.lessons)} / {module.lessons.length}
          </span>
        </span>
        <span style="color: var(--muted)"><Icon name="chevron" size={18} stroke={2} /></span>
      </a>
    {:else}
      <div class="row row--soon">
        <span class="row__icon"><Icon name={module.icon} /></span>
        <span class="row__body">
          <span class="row__title">{module.title[lang]}</span>
          <span class="row__sub">{t(lang, 'soon')}</span>
        </span>
      </div>
    {/if}
  {/each}
</div>

<style>
  .resume-title {
    margin: 0;
    font-size: 22px;
    line-height: 28px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
</style>
