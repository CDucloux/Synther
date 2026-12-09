<script lang="ts">
  // Carte du parcours : choix du module, leçons reliées par une ligne. Pas de leçon « en cours » ni de leçon
  // cochée (demande de l'utilisateur, 2026-12-07 : l'accès est libre, il n'y a pas de progression à suivre).
  import { course, prerequisiteLabel, type CourseModule } from '../lib/course';
  import { t, type Lang } from '../lib/i18n';
  import { langHref } from '../lib/paths';

  let { lang, initial = course[0].id }: { lang: Lang; initial?: CourseModule['id'] } = $props();
  let selected = $state<CourseModule['id']>(initial);

  const module = $derived(course.find((item) => item.id === selected) ?? course[0]);

  /** Numéro de la partie qui commence à la leçon `index` (1 pour la première). */
  function partNumber(index: number): number {
    return module.lessons.slice(0, index + 1).filter((lesson) => lesson.part).length;
  }

  // Retour d'une leçon (lien « #lesson-<slug> ») : la carte s'ouvre sur cette leçon, au milieu de l'écran, pas en haut.
  $effect(() => {
    const target = location.hash.startsWith('#lesson-') ? document.getElementById(location.hash.slice(1)) : null;
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    target.classList.add('is-here');
  });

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
      <li class="part">{t(lang, 'part')} {partNumber(index)} · {lesson.part[lang]}</li>
    {/if}
    <li id="lesson-{lesson.slug}">
      <svelte:element
        this={lesson.available ? 'a' : 'div'}
        class="step"
        href={lesson.available ? langHref(lang, `lesson/${lesson.slug}`) : undefined}
        data-ripple={lesson.available ? '' : undefined}
      >
        <span class="node">{index + 1}</span>
        <span class="text">
          <span class="title" class:title--dim={!lesson.available}>{lesson.title[lang]}</span>
          <span class="sub">
            {#if !lesson.available}
              {lesson.extension ? `${t(lang, 'extension')} · ` : ''}{t(lang, 'soon')}
            {:else}
              {lesson.subtitle?.[lang] ?? prerequisiteLabel(lesson.slug, lang)}
            {/if}
          </span>
        </span>
        {#if lesson.available && lesson.minutes}<span class="minutes mono">{lesson.minutes} min</span>{/if}
      </svelte:element>
    </li>
  {/each}
</ol>

<style>
  /* Maquette A choisie par l'utilisateur le 2026-12-07 : liste numérotée par partie, pastille centrée sur le titre et
     son sujet, durée à droite. */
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
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .part {
    margin: var(--space-5) 0 var(--space-1);
    font-size: 12px;
    line-height: 16px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .part:first-child {
    margin-top: var(--space-1);
  }
  .step {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: var(--tap-min);
    margin: 0 calc(-1 * var(--space-2));
    padding: 10px var(--space-2);
    border-radius: var(--radius-lg);
    color: inherit;
    text-decoration: none;
  }
  /* Leçon d'où l'on revient : repérée d'un fond violet qui s'efface (aucune marque de progression ne reste). */
  :global(li.is-here) > .step {
    animation: here calc(4 * var(--dur-slow)) var(--ease-out) both;
  }
  @keyframes here {
    from {
      background: var(--accent-line);
    }
    to {
      background: transparent;
    }
  }
  a.step:hover .title {
    color: var(--accent);
  }
  .node {
    flex: none;
    width: 30px;
    height: 30px;
    border-radius: var(--radius-pill);
    box-shadow: inset 0 0 0 1px var(--warning-line);
    color: var(--muted);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 12px;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .title {
    font-size: 16px;
    line-height: 21px;
    font-weight: 700;
    transition: color var(--dur-base) var(--ease-out);
  }
  .title--dim {
    color: var(--muted);
  }
  .sub {
    font-size: 13px;
    line-height: 18px;
    color: var(--muted);
  }
  .minutes {
    flex: none;
    font-size: 12px;
    color: var(--muted);
  }
</style>
