<script lang="ts">
  // Test d'oreille de fin de leçon : écouter, reconnaître l'onde, voir l'explication.
  // La leçon est marquée terminée à partir de 2 bonnes réponses sur 3.
  import { onDestroy } from 'svelte';
  import { fly, scale } from 'svelte/transition';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { strike } from '../lib/percussion';
  import { startPwm } from '../lib/pwm';
  import { playBeforeAfter } from '../lib/phase';
  import { BASS_PLUCK, PIANO, CLICK, CLICK_HZ, playNote, playTremolo, playSequence, startEnvelopedNote, type Playing } from '../lib/audio';
  import type { EarQuestion } from '../lib/course';
  import { t, type Lang } from '../lib/i18n';
  import { duration, easeOut, rise } from '../lib/motion';
  import { langHref } from '../lib/paths';
  import { markDone } from '../lib/progress';
  import { noteName, waveTypes, type WaveType } from '../lib/waves';

  interface Props {
    lang: Lang;
    slug: string;
    lessonLabel: string;
    questions: EarQuestion[];
    /** Module basse : les notes sonnent comme une corde de basse, pas comme un oscillateur. */
    bass?: boolean;
    /** Module théorie : les notes sonnent au piano. */
    piano?: boolean;
  }
  let { lang, slug, lessonLabel, questions, bass = false, piano = false }: Props = $props();

  const labels: Record<WaveType, Record<Lang, string>> = {
    sine: { fr: 'Sinus', en: 'Sine' },
    triangle: { fr: 'Triangle', en: 'Triangle' },
    square: { fr: 'Carré', en: 'Square' },
    sawtooth: { fr: 'Dent de scie', en: 'Sawtooth' },
  };
  const ui = {
    test: { fr: 'Test d’oreille', en: 'Ear test' },
    question: { fr: 'Quelle onde entends-tu ?', en: 'Which wave do you hear?' },
    listenClip: { fr: 'Écoute l’extrait', en: 'Listen to the clip' },
    replay: { fr: 'Rejoue-le autant que tu veux.', en: 'Replay it as often as you like.' },
    right: { fr: 'Bonne réponse.', en: 'Correct.' },
    wrong: { fr: 'Pas tout à fait.', en: 'Not quite.' },
    choose: { fr: 'Choisis une réponse', en: 'Pick an answer' },
    next: { fr: 'Question suivante', en: 'Next question' },
    finish: { fr: 'Voir le résultat', en: 'See the result' },
    passed: { fr: 'Leçon terminée', en: 'Lesson complete' },
    failed: { fr: 'Encore un essai', en: 'One more try' },
    score: { fr: 'bonnes réponses', en: 'correct answers' },
    passedText: {
      fr: 'Ton oreille a validé la leçon. Elle est cochée sur ton parcours.',
      en: 'Your ear passed the lesson. It is ticked on your course map.',
    },
    failedText: {
      fr: 'Réécoute les exemples de la leçon ou passe par le labo, puis retente le test.',
      en: 'Listen to the lesson’s examples again or try the lab, then retake the test.',
    },
    retry: { fr: 'Refaire le test', en: 'Retake the test' },
    review: { fr: 'Revoir la leçon', en: 'Review the lesson' },
    toCourse: { fr: 'Retour au parcours', en: 'Back to the course' },
    leave: { fr: 'Quitter le test', en: 'Leave the test' },
    clip: { fr: 's', en: 's' },
  };

  const DURATION = 1.5;
  let step = $state(0);
  let picked = $state<number | null>(null);
  let score = $state(0);
  let finished = $state(false);
  let playing = $state(false);
  let voice: Playing | null = null;

  const question = $derived(questions[step]);
  // Réponses de la question : celles qu'elle donne, sinon les quatre ondes.
  const options = $derived(question.options?.map((option) => option[lang]) ?? waveTypes.map((type) => labels[type][lang]));
  const answer = $derived(question.answer ?? waveTypes.indexOf(question.wave));
  const seconds = $derived(question.seconds ?? DURATION);
  const answered = $derived(picked !== null);
  const last = $derived(step === questions.length - 1);
  const passed = $derived(score >= Math.ceil((questions.length * 2) / 3));

  let stopSequence: (() => void) | null = null;
  let stopClicks: (() => void) | null = null;

  function play(): void {
    voice?.stop();
    stopSequence?.();
    stopClicks?.();
    const { wave, freq, pulse, detuneHz, sequence, gate, beats } = question;
    if (sequence) {
      // Notes l'une après l'autre, sur toute la durée de l'extrait ; clics sur les temps si demandé.
      stopSequence = playSequence(
        sequence.map((note) => ({ freq: note, gate })),
        seconds / sequence.length,
        bass ? BASS_PLUCK : piano ? PIANO : { wave, decay: 1.2, level: 0.14, cutoff: wave === 'sawtooth' ? 1200 : undefined },
        undefined,
        () => (playing = false),
      );
      stopClicks = beats
        ? playSequence(
            Array.from({ length: beats }, (_, index) => ({ freq: index === 0 ? CLICK_HZ.bar : CLICK_HZ.beat })),
            seconds / beats,
            CLICK,
          )
        : null;
      playing = stopSequence !== null;
      return;
    }
    if (question.tremolo) {
      voice = playTremolo(freq, question.tremolo, seconds);
      playing = voice !== null;
      window.setTimeout(() => (playing = false), seconds * 1000);
      return;
    }
    if (question.mix) {
      voice = playBeforeAfter({ source: question.mix.source, freq, delay: question.mix.delayMs / 1000 }, seconds);
      playing = voice !== null;
      window.setTimeout(() => (playing = false), seconds * 1000);
      return;
    }
    if (question.pwm) {
      voice = startPwm({ mode: 'pulse', freq, ...question.pwm }, seconds);
      playing = voice !== null;
      window.setTimeout(() => (playing = false), seconds * 1000);
      return;
    }
    if (question.hit) {
      voice = strike(question.hit);
      playing = voice !== null;
      window.setTimeout(() => (playing = false), seconds * 1000);
      return;
    }
    if (question.envelope) {
      const { target, ...env } = question.envelope;
      const note = startEnvelopedNote(env, target, freq);
      playing = note !== null;
      window.setTimeout(() => note?.release(), seconds * 0.66 * 1000);
      window.setTimeout(() => (playing = false), seconds * 1000);
      return;
    }
    voice = bass
      ? playNote({ ...BASS_PLUCK, freq }, seconds, () => (playing = false))
      : piano
        ? playNote({ ...PIANO, freq }, seconds, () => (playing = false))
        : playNote({ wave, freq, pulse, detuneHz, cutoff: question.cutoff, resonance: question.resonance, poles: question.cutoff ? 4 : undefined }, seconds, () => (playing = false));
    playing = voice !== null;
  }

  function pick(index: number): void {
    if (answered) return;
    picked = index;
    if (index === answer) score += 1;
  }

  function advance(): void {
    if (!answered) return;
    voice?.stop();
    stopSequence?.();
    stopClicks?.();
    playing = false;
    if (last) {
      finished = true;
      if (passed) markDone(slug);
    } else {
      step += 1;
      picked = null;
    }
  }

  function restart(): void {
    step = 0;
    picked = null;
    score = 0;
    finished = false;
  }

  onDestroy(() => {
    voice?.stop();
    stopSequence?.();
    stopClicks?.();
  });

  /** Apparition des marques juste / faux : léger zoom. */
  function pop(): { start: number; duration: number; easing: (p: number) => number } {
    return { start: 0.6, duration: duration('--dur-base'), easing: easeOut };
  }
</script>

<header class="topbar">
  <a class="icon-btn" href={langHref(lang, 'course')} aria-label={ui.leave[lang]}><Icon name="close" size={20} stroke={2} /></a>
  <span class="topbar__center">{lessonLabel} · {ui.test[lang]}</span>
  <span class="topbar__count">{finished ? questions.length : step + 1} / {questions.length}</span>
</header>
<div class="dots" aria-hidden="true">
  {#each questions as _, index (index)}
    <span class:dot--on={finished || index <= step}></span>
  {/each}
</div>

{#if !finished}
  <h1 class="title" style="margin-top: 12px">{question.prompt?.[lang] ?? ui.question[lang]}</h1>
  <div class="clip">
    <button class="play play--big" onclick={play} aria-label={ui.listenClip[lang]}><PlayIcon {playing} size={24} /></button>
    <div class="clip__text">
      <span class="clip__title">{ui.listenClip[lang]}</span>
      <span class="mono" style="color: var(--muted)">{question.hit || question.mix?.source === 'noise' ? '' : `${noteName(question.freq, lang)} · ${question.freq} Hz · `}{seconds.toLocaleString(lang)} {ui.clip[lang]}</span>
      <span class="clip__sub">{ui.replay[lang]}</span>
    </div>
  </div>

  <div class="choices" role="group" aria-label={question.prompt?.[lang] ?? ui.question[lang]}>
    {#each options as option, index (index)}
      {@const isRight = answered && index === answer}
      {@const isWrong = answered && index === picked && index !== answer}
      <button
        class="choice"
        class:choice--right={isRight}
        class:choice--wrong={isWrong}
        class:choice--dim={answered && !isRight && !isWrong}
        aria-pressed={picked === index}
        onclick={() => pick(index)}
      >
        <span>{option}</span>
        {#if isRight}<span class="mark mark--right" in:scale={pop()}><Icon name="check" size={20} stroke={2.4} /><span class="visually-hidden">{ui.right[lang]}</span></span>{/if}
        {#if isWrong}<span class="mark" in:scale={pop()}><Icon name="close" size={20} stroke={2.4} /><span class="visually-hidden">{ui.wrong[lang]}</span></span>{/if}
      </button>
    {/each}
  </div>

  {#if answered}
    <div class="hint" role="status" in:fly={rise()}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4M7 6v12M11 3v18M15 8v8M19 11v2" /></svg>
      <span><strong class="verdict">{picked === answer ? ui.right[lang] : ui.wrong[lang]}</strong> {question.explain[lang]}</span>
    </div>
  {/if}

  {#if answered}
    <button class="cta cta--inverse push-bottom" onclick={advance}>
      {last ? ui.finish[lang] : ui.next[lang]}
      <Icon name="arrow" size={20} stroke={2.2} />
    </button>
  {:else}
    <button class="cta cta--disabled push-bottom" disabled>{ui.choose[lang]}</button>
  {/if}
{:else}
  <h1 class="title" style="margin-top: 12px" in:fly={rise()}>{passed ? ui.passed[lang] : ui.failed[lang]}</h1>
  <p class="result mono">{score} / {questions.length} {ui.score[lang]}</p>
  <p class="result__text">{passed ? ui.passedText[lang] : ui.failedText[lang]}</p>
  {#if passed}
    <a class="cta cta--inverse push-bottom" href={langHref(lang, 'course')}>{ui.toCourse[lang]}<Icon name="arrow" size={20} stroke={2.2} /></a>
  {:else}
    <button class="cta cta--inverse push-bottom" onclick={restart}>{ui.retry[lang]}<Icon name="arrow" size={20} stroke={2.2} /></button>
    <a class="cta cta--quiet" href={langHref(lang, `lesson/${slug}`)}>{ui.review[lang]}<Icon name="arrow" size={20} stroke={2.2} /></a>
  {/if}
{/if}

<style>
  .dots {
    display: flex;
    gap: 4px;
  }
  .dots span {
    flex: 1;
    height: 4px;
    border-radius: 2px;
    background: var(--border);
  }
  .dots span {
    transition: background-color var(--dur-slow) var(--ease-out);
  }
  .dots .dot--on {
    background: var(--accent);
  }
  .clip {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--surface-1);
  }
  .play--big {
    width: 64px;
    height: 64px;
  }
  .clip__text {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .clip__title {
    font-size: 16px;
    line-height: 20px;
    font-weight: 600;
  }
  .clip__sub {
    font-size: 13px;
    line-height: 18px;
    color: var(--muted);
  }
  .choices {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .choice {
    min-height: 56px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-lg);
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--ink);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font: 600 16px/20px var(--font-sans);
    text-align: left;
    cursor: pointer;
  }
  .choice--right {
    border: 2px solid var(--accent);
    background: var(--hint-bg);
  }
  .choice--wrong {
    border-color: var(--muted);
    color: var(--muted);
  }
  .choice--dim {
    color: var(--muted);
  }
  .mark {
    display: inline-flex;
    color: var(--muted);
  }
  .mark--right {
    color: var(--accent);
  }
  .verdict {
    color: var(--ink);
  }
  .result {
    margin: 0;
    color: var(--accent);
    font-size: 14px;
  }
  .result__text {
    margin: 0;
    color: var(--ink-2);
  }
</style>
