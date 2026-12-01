<script lang="ts">
  // Accueil (maquette validée le 2026-12-01) : carte de la prochaine leçon avec un petit dessin du
  // module, parcours en trois étapes (théorie, synthèse, basse) avec anneaux de progression, puis
  // échauffement d'oreille tiré des leçons terminées. Tout découle de la progression enregistrée.
  import { onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import HomeArt from '../components/HomeArt.svelte';
  import HomeWarmup from '../components/HomeWarmup.svelte';
  import { course, type CourseModule, type Lesson } from '../lib/course';
  import { t, type Lang } from '../lib/i18n';
  import { langHref } from '../lib/paths';
  import { doneLessons, onProgress } from '../lib/progress';

  let { lang, listens }: { lang: Lang; listens: Record<string, number> } = $props();
  let done = $state<string[]>([]);
  let ready = $state(false);

  onMount(() => {
    done = doneLessons();
    ready = true;
    return onProgress(() => (done = doneLessons()));
  });

  const ui = {
    begin: { fr: 'Commencer par les bases', en: 'Start with the basics' },
    resume: { fr: 'Reprendre', en: 'Pick up' },
    path: { fr: 'Ton parcours', en: 'Your path' },
    next: { fr: 'Prochaine', en: 'Next' },
    first: { fr: 'Commence par', en: 'Start with' },
    finished: { fr: 'Module terminé', en: 'Module finished' },
    soon: { fr: 'Prochaine leçon bientôt', en: 'Next lesson coming soon' },
    local: { fr: 'Pas de compte : ta progression reste sur cet appareil.', en: 'No account: your progress stays on this device.' },
  };

  interface Step {
    module: CourseModule;
    count: number;
    /** Première leçon pas encore faite. */
    next?: Lesson;
    nextIndex: number;
  }

  const steps = $derived<Step[]>(
    course.map((module) => {
      const nextIndex = module.lessons.findIndex((lesson) => !done.includes(lesson.slug));
      return {
        module,
        count: module.lessons.filter((lesson) => done.includes(lesson.slug)).length,
        next: nextIndex >= 0 ? module.lessons[nextIndex] : undefined,
        nextIndex,
      };
    }),
  );
  const started = $derived(done.length > 0);
  /** Carte du haut : la première étape du parcours dont la prochaine leçon est rédigée. */
  const focus = $derived(steps.find((step) => step.next?.available));

  const separator = lang === 'fr' ? ' : ' : ': ';
  function stepLine(step: Step): string {
    if (!step.next) return ui.finished[lang];
    if (!step.next.available) return ui.soon[lang];
    return `${step.count > 0 ? ui.next[lang] : ui.first[lang]}${separator}${step.next.title[lang]}`;
  }

  const RADIUS = 17;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
</script>

<div class="home" class:home--ready={ready}>
  {#if focus?.next}
    {@const lesson = focus.next}
    {@const count = listens[lesson.slug] ?? 0}
    <section class="hero">
      <div class="hero__art">
        <HomeArt module={focus.module.id} />
        <span class="hero__tag">
          <Icon name={focus.module.icon} size={14} stroke={2} />
          {focus.module.short[lang]} · {focus.nextIndex + 1} / {focus.module.lessons.length}
        </span>
      </div>
      <div class="hero__body">
        <p class="hero__kicker">{started ? ui.resume[lang] : ui.begin[lang]}</p>
        <h1 class="hero__title">{lesson.title[lang]}</h1>
        {#if lesson.subtitle}<p class="hero__sub">{lesson.subtitle[lang]}</p>{/if}
        <p class="hero__meta">
          {#if lesson.minutes}
            <Icon name="clock" size={15} />
            {lesson.minutes} min
          {/if}
          {#if count > 0}
            <span class="hero__dot" aria-hidden="true"></span>
            <Icon name="headphones" size={15} />
            {count} {t(lang, count > 1 ? 'listenings' : 'listening')}
          {/if}
        </p>
        <a class="cta cta--inverse" href={langHref(lang, `lesson/${lesson.slug}`)}>
          {started ? t(lang, 'continue') : t(lang, 'start')}
          <Icon name="arrow" size={20} stroke={2.2} />
        </a>
      </div>
    </section>
  {:else}
    <section class="card"><p class="eyebrow">{t(lang, 'allDone')}</p></section>
  {/if}

  <div class="home__path">
  <div class="path-head">
    <h2>{ui.path[lang]}</h2>
    <span>{course.map((module) => module.short[lang]).join(' → ')}</span>
  </div>
  <div class="path">
    {#each steps as step, index (step.module.id)}
      {@const ratio = step.module.lessons.length ? step.count / step.module.lessons.length : 0}
      <a class="step" class:step--on={step === focus} data-ripple href={langHref(lang, `course/${step.module.id}`)}>
        <span class="ring">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r={RADIUS} class="ring__track"></circle>
            {#if ratio > 0}
              <circle
                cx="20"
                cy="20"
                r={RADIUS}
                class="ring__fill"
                stroke-dasharray="{Math.max(ratio * CIRCUMFERENCE, 3)} {CIRCUMFERENCE}"
                transform="rotate(-90 20 20)"
              ></circle>
            {/if}
          </svg>
          <b>{index + 1}</b>
        </span>
        <span class="step__body">
          <span class="step__title">{step.module.title[lang]}</span>
          <span class="step__sub">{stepLine(step)}</span>
        </span>
        <span class="step__count mono">{step.count}/{step.module.lessons.length}</span>
        <span class="step__chevron"><Icon name="chevron" size={18} stroke={2} /></span>
      </a>
    {/each}
  </div>
  </div>

  {#if started}
    <HomeWarmup {lang} {done} />
  {:else}
    <p class="local">{ui.local[lang]}</p>
  {/if}
</div>

<style>
  .home {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  /* Visiteur qui a déjà une progression : l'accueil attend d'avoir lu la progression pour
     s'afficher (classe posée avant le rendu dans index.astro), sinon il changerait sous les yeux.
     Il apparaît d'un coup, sans fondu (retour de l'utilisateur : le fondu ajoutait du lag). */
  :global(.returning) .home:not(.home--ready) {
    opacity: 0;
  }
  /* Grand écran : la prochaine leçon et l'échauffement à gauche, le parcours à droite. */
  @media (min-width: 1024px) {
    .home {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      grid-template-rows: auto 1fr;
      column-gap: 40px;
      row-gap: var(--space-4);
      align-items: start;
    }
    .home > :global(*) {
      grid-column: 1;
    }
    .home > .home__path {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
    .home__path .path-head {
      margin-top: 0;
    }
    .hero__art {
      height: 132px;
    }
    .hero__title {
      font-size: 36px;
      line-height: 40px;
    }
  }
  .hero {
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    background: var(--surface-1);
  }
  .hero__art {
    position: relative;
    display: flex;
    align-items: flex-end;
    height: 92px;
    padding: 0 var(--space-5);
    background: radial-gradient(120% 140% at 80% 0%, var(--accent-line) 0%, var(--surface-2) 60%);
  }
  .hero__tag {
    position: absolute;
    top: var(--space-3);
    left: 14px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: var(--radius-pill);
    background: var(--glass);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 600;
  }
  .hero__body {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 18px var(--space-5) var(--space-5);
  }
  .hero__kicker {
    margin: 0;
    color: var(--accent);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .hero__title {
    margin: 0;
    font-size: 30px;
    line-height: 34px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .hero__sub {
    margin: 0;
    color: var(--muted);
    font-size: 15px;
  }
  .hero__meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 6px 0 var(--space-2);
    color: var(--ink-2);
    font-size: 13px;
    font-weight: 600;
  }
  .hero__meta :global(svg) {
    color: var(--muted);
  }
  .hero__dot {
    width: 3px;
    height: 3px;
    margin: 0 4px;
    border-radius: 50%;
    background: var(--muted);
  }
  .path-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: 6px;
  }
  .path-head h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
  }
  .path-head span {
    color: var(--muted);
    font-size: 13px;
  }
  .path {
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .path::before {
    content: '';
    position: absolute;
    top: 30px;
    bottom: 30px;
    left: 21px;
    width: 2px;
    background: var(--border);
  }
  .step {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 4px 10px 0;
    border-radius: var(--radius-lg);
    color: var(--ink);
    text-decoration: none;
  }
  .ring {
    position: relative;
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--bg-0);
  }
  .ring svg {
    display: block;
    width: 44px;
    height: 44px;
  }
  .ring__track {
    fill: var(--surface-1);
    stroke: var(--surface-2);
    stroke-width: 3;
  }
  .ring__fill {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
    transition: stroke-dasharray var(--dur-slow) var(--ease-out);
  }
  .ring b {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--muted);
    font: 500 15px var(--font-mono);
  }
  .step--on .ring b {
    color: var(--ink);
  }
  .step--on .ring__track {
    fill: var(--hint-bg);
  }
  .step__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .step__title {
    font-size: 16px;
    font-weight: 700;
  }
  .step__sub {
    overflow: hidden;
    color: var(--muted);
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .step__count {
    color: var(--muted);
    font-size: 13px;
  }
  .step__chevron {
    display: flex;
    color: var(--muted);
  }
  .local {
    margin: 4px 0 0;
    color: var(--muted);
    font-size: 13px;
    text-align: center;
  }
</style>
