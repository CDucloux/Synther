<script lang="ts">
  // Labo polyphonie (Synth Secrets n° 19 à 21) : les mêmes touches jouées par quatre architectures. Chaque
  // rangée est une note ; la surface verte suit son volume (enveloppe propre, partagée, volée…), les barres
  // grises montrent les touches tenues. En mode quatre voix, le numéro de la voix attribuée s'affiche.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { BEAT, STEP, levels, playPolyphony, tally, voice, type PolyMode, type PolyPhrase } from '../lib/polyphony';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    phrase?: PolyPhrase;
    mode?: PolyMode;
  }
  let { lang, title, phrase: startPhrase = 'chord', mode: startMode = 'para' }: Props = $props();

  const PHRASES: PolyPhrase[] = ['chord', 'drone'];
  const MODES: PolyMode[] = ['duo', 'para', 'voices', 'poly'];
  const WIDTH = 320;
  const HEIGHT = 156;
  const TOP = 4;
  const BOTTOM = HEIGHT - 4;

  let phrase = $state<PolyPhrase>(startPhrase);
  let mode = $state<PolyMode>(startMode);
  let playing = $state(false);
  let playhead = $state<number | null>(null);
  let player: { stop(): void } | null = null;
  let frame = 0;

  const voicing = $derived(voice({ phrase, mode }));
  const curves = $derived(levels(voicing));
  const counts = $derived(tally(voicing, curves));
  const span = $derived(curves[0].length * STEP);
  /** Une rangée par hauteur, la plus aiguë en haut. */
  const rows = $derived([...new Set(voicing.keys.map((key) => key.midi))].sort((first, second) => second - first));
  const rowHeight = $derived((BOTTOM - TOP) / rows.length);
  const x = (beat: number): number => (beat / span) * WIDTH;
  const base = (midi: number): number => TOP + (rows.indexOf(midi) + 1) * rowHeight - 3;

  /** Surface d'une rangée : somme des touches de cette hauteur (elles ne se chevauchent pas). */
  function area(midi: number): string {
    const indices = voicing.keys.flatMap((key, index) => (key.midi === midi ? [index] : []));
    const bottom = base(midi);
    const points = curves[0].map((_, step) => {
      const level = Math.min(1, indices.reduce((sum, index) => sum + curves[index][step], 0));
      return `L${x(step * STEP).toFixed(1)} ${(bottom - level * (rowHeight - 8)).toFixed(1)}`;
    });
    return `M0 ${bottom} ${points.join(' ')} L${WIDTH} ${bottom} Z`;
  }

  const ui = {
    phrases: { chord: { fr: 'Accord égrené', en: 'Broken chord' }, drone: { fr: 'Bourdon et mélodie', en: 'Drone and melody' } },
    modes: { duo: { fr: 'Duo', en: 'Duo' }, para: { fr: 'Para', en: 'Para' }, voices: { fr: '4 voix', en: '4 voices' }, poly: { fr: 'Poly', en: 'Poly' } },
    notes: {
      duo: { fr: 'Duophonique (ARP Odyssey) : la note la plus haute et la plus basse, un filtre et un VCA, redéclenchés à chaque appui.', en: 'Duophonic (ARP Odyssey): the highest and lowest notes, one filter and one VCA, retriggered on every press.' },
      para: { fr: 'Paraphonique : une porte par note, puis un seul filtre et un seul VCA, lancés par la première note.', en: 'Paraphonic: one gate per note, then a single filter and VCA, started by the first note.' },
      voices: { fr: 'Quatre voix complètes attribuées en rotation ; une cinquième note vole une voix.', en: 'Four complete voices assigned in rotation; a fifth note steals a voice.' },
      poly: { fr: 'Polyphonie complète : un filtre, un VCA et des enveloppes pour chaque note.', en: 'Full polyphony: a filter, a VCA and envelopes for every note.' },
    },
    mode: { fr: 'Architecture', en: 'Architecture' },
    legend: { fr: 'touches · volume de chaque note', en: 'keys · level of each note' },
    attacks: { fr: 'attaques propres', en: 'own attacks' },
    cut: { fr: 'notes coupées ou muettes', en: 'notes cut or silent' },
    chains: { fr: 'filtres + VCA', en: 'filters + VCAs' },
  };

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
    player?.stop();
    player = null;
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
    const started = playPolyphony(ctx, { phrase, mode });
    player = started;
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
    <span class="chip-icon"><Icon name="stack" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    {#each rows as midi (midi)}
      <line x1="0" x2={WIDTH} y1={base(midi)} y2={base(midi)} stroke="var(--border)" />
    {/each}
    {#each voicing.keys as key, index (index)}
      <rect x={x(key.start)} y={base(key.midi) + 0.5} width={x(key.end) - x(key.start)} height="2.5" fill="var(--muted)" />
    {/each}
    {#each rows as midi (midi)}
      <path d={area(midi)} fill="var(--signal)" fill-opacity="0.85" />
    {/each}
    {#each voicing.voiceOf as [index, slot, start], position (position)}
      <text x={x(start) + 2} y={base(voicing.keys[index].midi) - rowHeight + 12} class="plot__label">{slot + 1}</text>
    {/each}
    {#if playhead !== null}
      <line x1={x(playhead)} x2={x(playhead)} y1={TOP} y2={BOTTOM} stroke="var(--accent)" stroke-width="1.5" />
    {/if}
    <text x="4" y={HEIGHT + 13} class="plot__label">{ui.legend[lang]}</text>
  </svg>
  <div class="stats stats--inset" style="--stats-count: 3">
    <div class="stats__item"><span class="stats__value">{counts.attacks}</span><span class="stats__label">{ui.attacks[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{counts.cut}</span><span class="stats__label">{ui.cut[lang]}</span></div>
    <div class="stats__item"><span class="stats__value">{counts.chains}</span><span class="stats__label">{ui.chains[lang]}</span></div>
  </div>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {PHRASES.indexOf(phrase)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each PHRASES as value (value)}
      <button class="seg__item" aria-pressed={phrase === value} onclick={() => (phrase = value)}>{ui.phrases[value][lang]}</button>
    {/each}
  </div>
  <p class="card__label">{ui.mode[lang]}</p>
  <div class="seg" role="group" aria-label={ui.mode[lang]} style="--seg-count: 4; --seg-index: {MODES.indexOf(mode)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each MODES as value (value)}
      <button class="seg__item" aria-pressed={mode === value} onclick={() => (mode = value)}>{ui.modes[value][lang]}</button>
    {/each}
  </div>
  <p class="data-card__note">{ui.notes[mode][lang]}</p>
</section>
