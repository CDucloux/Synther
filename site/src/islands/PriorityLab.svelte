<script lang="ts">
  // Labo priorités de clavier (Synth Secrets n° 18) : les touches d'une phrase jouée en chevauchant (gris),
  // la note que le synthé monophonique joue vraiment (vert) et les instants où ses enveloppes repartent
  // (triangles). Règle de priorité, déclenchement, tenue en trop et glide changent le tracé et le son.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { BEAT, play, playPriority, type PhraseName, type Priority, type PrioritySettings, type Triggering } from '../lib/priority';
  import { t, type Lang } from '../lib/i18n';

  type Preset = 'minimoog' | 'arp' | 'ms20' | 'sh2000';
  interface Props {
    lang: Lang;
    title: string;
    phrase?: PhraseName;
  }
  let { lang, title, phrase: startPhrase = 'up' }: Props = $props();

  /** Claviers cités par Reid : règle de priorité et déclenchement. */
  const PRESETS: Record<Preset, { priority: Priority; triggering: Triggering }> = {
    minimoog: { priority: 'low', triggering: 'single' },
    arp: { priority: 'low', triggering: 'multi' },
    ms20: { priority: 'high', triggering: 'single' },
    sh2000: { priority: 'high', triggering: 'both' },
  };
  const PHRASES: PhraseName[] = ['up', 'down', 'turn', 'pedal'];
  const PRIORITIES: Priority[] = ['low', 'high', 'last', 'first'];
  const TRIGGERINGS: Triggering[] = ['single', 'multi', 'both'];
  /** Tenue en trop : position 0 à 100 → -0,4 temps (jeu détaché) à 3 temps (exemples de Reid). */
  const toOverlap = (position: number): number => -0.4 + (position / 100) * 3.4;
  const toPosition = (overlap: number): number => ((overlap + 0.4) / 3.4) * 100;
  const MAX_GLIDE = 0.2;
  const WIDTH = 320;
  const HEIGHT = 120;
  const TOP = 6;
  const BOTTOM = HEIGHT - 16;
  const uid = $props.id();
  const id = `prio-${uid}`;

  let preset = $state<Preset | null>('minimoog');
  let phrase = $state<PhraseName>(startPhrase);
  let priority = $state<Priority>('low');
  let triggering = $state<Triggering>('single');
  let overlapPosition = $state(100);
  let glidePosition = $state(0);
  let playing = $state(false);
  let playhead = $state<number | null>(null);
  let voice: { stop(): void } | null = null;
  let frame = 0;

  const settings = $derived<PrioritySettings>({ phrase, priority, triggering, overlap: toOverlap(overlapPosition), glide: (glidePosition / 100) * MAX_GLIDE });
  const result = $derived(play(settings));
  const span = $derived(result.length + 0.3);
  const pitches = $derived(result.keys.map((key) => key.midi));
  const low = $derived(Math.min(...pitches));
  const high = $derived(Math.max(...pitches));
  const x = (beat: number): number => (beat / span) * WIDTH;
  const y = (midi: number): number => (high === low ? (TOP + BOTTOM) / 2 : TOP + ((high - midi) / (high - low)) * (BOTTOM - TOP - 8) + 4);

  /** Chaque touche : jouée à l'heure, en retard, ou jamais. */
  const verdicts = $derived(
    result.keys.map((key) => {
      const covering = result.segments.find(([start, end]) => start <= key.start && end > key.start);
      if (covering?.[2] === key.midi) return 'onTime';
      return result.segments.some(([start, , midi]) => midi === key.midi && start > key.start && start < key.end) ? 'late' : 'never';
    }),
  );
  const count = (verdict: string): number => verdicts.filter((value) => value === verdict).length;

  const ui = {
    phrases: { up: { fr: 'Montée', en: 'Up' }, down: { fr: 'Descente', en: 'Down' }, turn: { fr: 'Aller-retour', en: 'Turn' }, pedal: { fr: 'Pédale', en: 'Pedal' } },
    priorities: { low: { fr: 'Basse', en: 'Lowest' }, high: { fr: 'Haute', en: 'Highest' }, last: { fr: 'Dernière', en: 'Last' }, first: { fr: 'Première', en: 'First' } },
    triggerings: { single: { fr: 'Simple', en: 'Single' }, multi: { fr: 'À l’appui', en: 'On press' }, both: { fr: 'Appui, relâché', en: 'Press, release' } },
    presets: { minimoog: 'Minimoog', arp: 'ARP Axxe', ms20: 'Korg MS20', sh2000: 'Roland SH2000' },
    priority: { fr: 'Priorité', en: 'Priority' },
    triggering: { fr: 'Déclenchement', en: 'Triggering' },
    overlap: { fr: 'Tenue en trop', en: 'Held too long' },
    glide: { fr: 'Glide', en: 'Glide' },
    beats: { fr: 'temps', en: 'beats' },
    keys: { fr: 'touches', en: 'keys' },
    played: { fr: 'note jouée', en: 'note played' },
    onTime: { fr: 'à l’heure', en: 'on time' },
    late: { fr: 'en retard', en: 'late' },
    never: { fr: 'jamais jouées', en: 'never played' },
    trigger: { fr: 'déclenchement', en: 'trigger' },
  };
  const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const overlapText = $derived(`${settings.overlap > 0 ? '+' : ''}${decimal(settings.overlap, 1)} ${ui.beats[lang]}`);
  const glideText = $derived(`${Math.round(settings.glide * 1000)} ms`);

  function choose(name: Preset): void {
    preset = name;
    priority = PRESETS[name].priority;
    triggering = PRESETS[name].triggering;
  }

  function animate(started: number, duration: number): void {
    const elapsed = (performance.now() - started) / 1000;
    if (elapsed > duration) {
      halt();
      return;
    }
    playhead = elapsed / BEAT;
    frame = requestAnimationFrame(() => animate(started, duration));
  }

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
    playhead = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    const ctx = audioContext();
    if (!ctx) return;
    const started = playPriority(ctx, settings);
    voice = started;
    playing = true;
    const now = performance.now() + 50;
    frame = requestAnimationFrame(() => animate(now, started.duration));
  }

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="keys" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    {#each Array.from({ length: Math.floor(span) + 1 }, (_, beat) => beat) as beat (beat)}
      <line x1={x(beat)} x2={x(beat)} y1={TOP} y2={BOTTOM} stroke="var(--border)" stroke-dasharray="2 3" />
    {/each}
    {#each result.keys as key, index (index)}
      <rect x={x(key.start)} y={y(key.midi) - 4} width={x(key.end) - x(key.start)} height="8" rx="4" fill="var(--surface-2)" stroke="var(--muted)" stroke-width="1" />
    {/each}
    {#each result.segments as [start, end, midi], index (index)}
      {#if midi !== null}
        <rect x={x(start)} y={y(midi) - 2.5} width={Math.max(1, x(end) - x(start))} height="5" rx="2.5" fill="var(--signal)" />
      {/if}
    {/each}
    {#each result.triggers as trigger, index (index)}
      <path d="M{x(trigger) - 4} {BOTTOM + 8} L{x(trigger)} {BOTTOM + 1} L{x(trigger) + 4} {BOTTOM + 8} Z" fill="var(--accent)" />
    {/each}
    {#if playhead !== null}
      <line x1={x(playhead)} x2={x(playhead)} y1={TOP} y2={BOTTOM} stroke="var(--accent)" stroke-width="1.5" />
    {/if}
    <text x="4" y={HEIGHT + 13} class="plot__label">{ui.keys[lang]} · {ui.played[lang]}</text>
    <text x={WIDTH - 4} y={HEIGHT + 13} text-anchor="end" class="plot__label">▲ {ui.trigger[lang]}</text>
  </svg>
  <div class="stats stats--inset" style="--stats-count: 3">
    <div class="stats__item"><span class="stats__value">{count('onTime')}</span><span class="stats__label">{ui.onTime[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{count('late')}</span><span class="stats__label">{ui.late[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{count('never')}</span><span class="stats__label">{ui.never[lang]}</span></div>
  </div>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 4; --seg-index: {PHRASES.indexOf(phrase)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PHRASES as value (value)}
      <button class="seg__item" aria-pressed={phrase === value} onclick={() => (phrase = value)}>{ui.phrases[value][lang]}</button>
    {/each}
  </div>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name]}</button>
    {/each}
  </div>
  <p class="card__label">{ui.priority[lang]}</p>
  <div class="seg" role="group" aria-label={ui.priority[lang]} style="--seg-count: 4; --seg-index: {PRIORITIES.indexOf(priority)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PRIORITIES as value (value)}
      <button class="seg__item" aria-pressed={priority === value} onclick={() => ((priority = value), (preset = null))}>{ui.priorities[value][lang]}</button>
    {/each}
  </div>
  <p class="card__label">{ui.triggering[lang]}</p>
  <div class="seg" role="group" aria-label={ui.triggering[lang]} style="--seg-count: 3; --seg-index: {TRIGGERINGS.indexOf(triggering)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each TRIGGERINGS as value (value)}
      <button class="seg__item" aria-pressed={triggering === value} onclick={() => ((triggering = value), (preset = null))}>{ui.triggerings[value][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-overlap" label={ui.overlap[lang]} text={overlapText} bind:value={overlapPosition} disabled={phrase === 'pedal'} />
    <Knob id="{id}-glide" label={ui.glide[lang]} text={glideText} bind:value={glidePosition} />
  </div>
</section>
