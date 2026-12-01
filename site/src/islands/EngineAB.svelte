<script lang="ts">
  // Écoute à l'aveugle : ancien moteur de synthé contre nouveau (moteur analogique virtuel, `lib/va`).
  // Pour chaque patch, A et B sont tirés au hasard ; on choisit, puis la réponse s'affiche.
  import { onDestroy, onMount } from 'svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext } from '../lib/audio';
  import { roomOutput } from '../lib/room';
  import { BLIND, DEMOS, duration, playPatch, type Engine, type Patch, type Playback } from '../lib/va/ab';
  import type { Lang } from '../lib/i18n';

  let { lang }: { lang: Lang } = $props();

  type Choice = 'A' | 'B' | 'same';
  /** Moteur derrière A, pour chaque patch (tiré au hasard une fois la page ouverte). */
  let order = $state<Record<string, Engine>>({});
  let choices = $state<Record<string, Choice>>({});
  /** Ce qui joue : identifiant du patch et lettre (ou « demo »). */
  let current = $state<string | null>(null);
  let playback: Playback | null = null;
  let timer = 0;

  const ui = {
    intro: {
      fr: 'Même patch, deux moteurs, au même volume. Écoute A et B (au casque de préférence), choisis, puis la réponse s’affiche.',
      en: 'Same patch, two engines, matched in level. Listen to A and B (headphones preferred), pick one, then the answer shows.',
    },
    prefer: { fr: 'Je préfère', en: 'I prefer' },
    same: { fr: 'Pareil', en: 'Same' },
    isNew: { fr: (letter: string) => `${letter} = nouveau moteur`, en: (letter: string) => `${letter} = new engine` },
    score: {
      fr: (count: number, total: number) => `Nouveau moteur préféré : ${count} sur ${total}`,
      en: (count: number, total: number) => `New engine preferred: ${count} of ${total}`,
    },
    demos: { fr: 'Seul le nouveau moteur sait le faire', en: 'Only the new engine can do this' },
  };

  onMount(() => {
    // Mesure des volumes (tests, en développement seulement).
    if (import.meta.env.DEV) Object.assign(window, { __va: { BLIND, DEMOS, playPatch, duration } });
    order = Object.fromEntries(BLIND.map((patch) => [patch.id, Math.random() < 0.5 ? 'new' : 'old']));
  });

  function engineOf(patch: Patch, letter: 'A' | 'B'): Engine {
    const first = order[patch.id] ?? 'new';
    return letter === 'A' ? first : first === 'new' ? 'old' : 'new';
  }

  function halt(): void {
    window.clearTimeout(timer);
    playback?.stop();
    playback = null;
    current = null;
  }

  async function toggle(patch: Patch, key: string, engine: Engine): Promise<void> {
    const id = `${patch.id}:${key}`;
    const again = current === id;
    halt();
    if (again) return;
    const ctx = audioContext();
    if (!ctx) return;
    current = id;
    const started = await playPatch(ctx, patch, engine, roomOutput(ctx));
    if (current !== id) {
      started.stop();
      return;
    }
    playback = started;
    timer = window.setTimeout(halt, duration(patch) * 1000 + 100);
  }

  const answered = $derived(BLIND.filter((patch) => choices[patch.id]));
  const preferred = $derived(
    answered.filter((patch) => {
      const choice = choices[patch.id];
      return choice !== 'same' && engineOf(patch, choice) === 'new';
    }).length,
  );

  onDestroy(() => {
    if (typeof window !== 'undefined') halt();
  });
</script>

<p class="ab__intro">{ui.intro[lang]}</p>

{#each BLIND as patch (patch.id)}
  <section class="card ab">
    <h2 class="ab__name">{patch.name[lang]}</h2>
    <p class="ab__about">{patch.about[lang]}</p>
    <div class="ab__pair">
      {#each ['A', 'B'] as const as letter (letter)}
        <button
          class="ab__play"
          type="button"
          data-ripple
          aria-pressed={current === `${patch.id}:${letter}`}
          onclick={() => toggle(patch, letter, engineOf(patch, letter))}
        >
          <PlayIcon playing={current === `${patch.id}:${letter}`} size={18} />
          <span>{letter}</span>
        </button>
      {/each}
    </div>
    <span class="card__label">{ui.prefer[lang]}</span>
    <div class="seg" style={`--seg-count:3;--seg-index:${['A', 'B', 'same'].indexOf(choices[patch.id] ?? 'A')}`}>
      {#if choices[patch.id]}<span class="seg__thumb"></span>{/if}
      {#each ['A', 'B', 'same'] as const as choice (choice)}
        <button class="seg__item" type="button" aria-pressed={choices[patch.id] === choice} onclick={() => (choices[patch.id] = choice)}>
          {choice === 'same' ? ui.same[lang] : choice}
        </button>
      {/each}
    </div>
    {#if choices[patch.id]}
      <p class="ab__reveal">{ui.isNew[lang](engineOf(patch, 'A') === 'new' ? 'A' : 'B')}</p>
    {/if}
  </section>
{/each}

{#if answered.length === BLIND.length}
  <p class="ab__score">{ui.score[lang](preferred, BLIND.length)}</p>
{/if}

<h2 class="ab__section">{ui.demos[lang]}</h2>
{#each DEMOS as patch (patch.id)}
  <section class="card ab ab--demo">
    <button class="play play--small" type="button" aria-label={patch.name[lang]} onclick={() => toggle(patch, 'demo', 'new')}>
      <PlayIcon playing={current === `${patch.id}:demo`} size={18} />
    </button>
    <div>
      <h2 class="ab__name">{patch.name[lang]}</h2>
      <p class="ab__about">{patch.about[lang]}</p>
    </div>
  </section>
{/each}

<style>
  .ab__intro {
    margin: 0;
    color: var(--muted);
    font-size: 15px;
    line-height: 22px;
  }
  .ab__name {
    margin: 0;
    font-size: 17px;
    line-height: 22px;
  }
  .ab__about {
    margin: 0;
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .ab__pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin: var(--space-1) 0 var(--space-2);
  }
  .ab__play {
    min-height: var(--tap-min);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink);
    font: 700 16px/1 var(--font-sans);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    cursor: pointer;
    transition:
      background-color var(--dur-base) var(--ease-out),
      color var(--dur-base) var(--ease-out);
  }
  .ab__play[aria-pressed='true'] {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .ab__reveal {
    margin: 0;
    color: var(--accent);
    font-weight: 600;
    font-size: 14px;
    animation: ab-in var(--dur-base) var(--ease-out) both;
  }
  .ab__score {
    margin: 0;
    font-weight: 700;
    font-size: 16px;
  }
  .ab__section {
    margin: var(--space-3) 0 0;
    font-size: 15px;
    color: var(--muted);
  }
  .ab--demo {
    flex-direction: row;
    align-items: center;
    gap: var(--space-3);
  }
  @keyframes ab-in {
    from {
      opacity: 0;
    }
  }
</style>
