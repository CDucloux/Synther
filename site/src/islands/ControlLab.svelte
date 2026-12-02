<script lang="ts">
  // Source → modificateur (VCA) → haut-parleur, et un contrôleur au choix sur le gain du VCA
  // (Synth Secrets, parties 3 et 63) : aucun (son statique), ta main (comme le volume d'un ampli),
  // une enveloppe (orgue, trombone, coup de tonnerre : les trois contours de Reid), ou un LFO
  // (trémolo ; poussé dans l'audible, il change le timbre : le contrôleur devient une source).
  // Le tracé montre le volume réellement entendu (analyseur sur la sortie).
  import { onDestroy, onMount } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { audioContext, exclusive } from '../lib/audio';
  import { CURVE, envelopePath, heldLevel, type Adsr } from '../lib/envelope';
  import { roomOutput } from '../lib/room';
  import { VaNode } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  type SourceKind = 'osc' | 'noise';
  type ControlKind = 'none' | 'hand' | 'env' | 'lfo';
  type Shape = 'organ' | 'trombone' | 'thunder';

  // Identifiant stable (même valeur à la compilation et dans le navigateur, page inchangée d'une compilation à l'autre).
  const uid = $props.id();
  const id = `ctl-${uid}`;
  const SOURCES: SourceKind[] = ['osc', 'noise'];
  const CONTROLS: ControlKind[] = ['none', 'hand', 'env', 'lfo'];
  const SHAPES: Shape[] = ['organ', 'trombone', 'thunder'];
  /** Contours décrits par Reid ; durées choisies pour l'écoute (l'article ne donne que les formes). */
  const ENVELOPES: Record<Shape, Adsr> = {
    organ: { attack: 0.005, decay: 0.05, sustain: 1, release: 0.03 },
    trombone: { attack: 0.09, decay: 0.3, sustain: 0.6, release: 0.15 },
    thunder: { attack: 0.5, decay: 3, sustain: 0, release: 3 },
  };
  const LEVEL = 0.16;
  const HISTORY = 150;
  const RATE_LOW = 0.5;
  const RATE_HIGH = 400;

  const ui = {
    source: { fr: 'Source', en: 'Source' },
    modifier: { fr: 'Modificateur', en: 'Modifier' },
    controller: { fr: 'Contrôleur', en: 'Controller' },
    sources: { osc: { fr: 'Oscillateur', en: 'Oscillator' }, noise: { fr: 'Bruit', en: 'Noise' } },
    controls: {
      none: { fr: 'Aucun', en: 'None' },
      hand: { fr: 'Ta main', en: 'Your hand' },
      env: { fr: 'Enveloppe', en: 'Envelope' },
      lfo: { fr: 'LFO', en: 'LFO' },
    },
    shapes: {
      organ: { fr: 'Orgue', en: 'Organ' },
      trombone: { fr: 'Trombone', en: 'Trombone' },
      thunder: { fr: 'Tonnerre', en: 'Thunder' },
    },
    hold: { fr: 'Tenir la touche', en: 'Hold the key' },
    volume: { fr: 'Volume', en: 'Volume' },
    rate: { fr: 'Vitesse', en: 'Rate' },
    heard: { fr: 'volume entendu', en: 'loudness heard' },
  };
  const notes = {
    none: { fr: 'Son statique : rien ne bouge, l’oreille s’en lasse vite.', en: 'A static sound: nothing moves, the ear soon tires of it.' },
    hand: { fr: 'Le contrôleur, c’est toi : comme tourner le volume d’un ampli pendant que le son joue.', en: 'You are the controller: like turning an amp’s volume while the sound plays.' },
    env: { fr: 'L’enveloppe redessine le même contour à chaque appui : reproductible, sans la main.', en: 'The envelope draws the same contour at every press: repeatable, hands-free.' },
    slow: { fr: 'Le LFO balance le volume tout seul : un trémolo.', en: 'The LFO swings the volume by itself: a tremolo.' },
    fast: { fr: 'Trop vite pour un trémolo : le timbre change, de nouvelles fréquences apparaissent. Le contrôleur est devenu une source.', en: 'Too fast for a tremolo: the timbre changes, new frequencies appear. The controller has become a source.' },
  };

  let source = $state<SourceKind>('osc');
  let control = $state<ControlKind>('hand');
  let shape = $state<Shape>('trombone');
  let hand = $state(60);
  let ratePosition = $state(35);
  let playing = $state(false);
  let holding = $state(false);
  let history = $state<number[]>(Array(HISTORY).fill(0));

  const rate = $derived(RATE_LOW * Math.pow(RATE_HIGH / RATE_LOW, ratePosition / 100));
  const rateLabel = $derived(rate < 10 ? rate.toLocaleString(lang, { maximumFractionDigits: 1 }) : Math.round(rate).toString());
  const note = $derived(control === 'lfo' ? (rate > 25 ? notes.fast : notes.slow) : notes[control]);
  const envPath = $derived(envelopePath(ENVELOPES[shape], shape === 'thunder' ? 0.5 : 1, shape === 'thunder' ? 4 : 1.6, 120, 36));

  interface Graph {
    ctx: AudioContext;
    source: { stop(at: number): void };
    vca: GainNode;
    out: GainNode;
    analyser: AnalyserNode;
    lfo: OscillatorNode;
    depth: GainNode;
    offset: ConstantSourceNode;
  }
  let graph: Graph | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let frame = 0;
  let pressedAt = 0;

  function makeSource(ctx: AudioContext, kind: SourceKind): { node: { stop(at: number): void }; head: AudioNode } {
    if (kind === 'osc') {
      // Oscillateur du moteur analogique virtuel, toujours ouvert : le VCA de la carte fait tout le travail.
      const head = ctx.createGain();
      const osc = new VaNode(ctx, { wave1: 'saw', cutoff: 2400, poles: 2, amp: [0.002, 0.1, 1, 0.01], level: 1 }, head);
      osc.note(110, ctx.currentTime);
      return { node: { stop: (at: number) => osc.release(Math.max(0, at - ctx.currentTime) + 0.05) }, head };
    }
    if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 3000;
    noise.connect(tone);
    noise.start();
    return { node: noise, head: tone };
  }

  /** Branche le contrôleur choisi sur le gain du VCA. */
  function route(): void {
    if (!graph) return;
    const { ctx, vca, depth, offset } = graph;
    const now = ctx.currentTime;
    vca.gain.cancelScheduledValues(now);
    depth.gain.setTargetAtTime(control === 'lfo' ? 0.5 : 0, now, 0.01);
    offset.offset.setTargetAtTime(control === 'lfo' ? 0.5 : 0, now, 0.01);
    vca.gain.setTargetAtTime(control === 'none' ? 1 : control === 'hand' ? hand / 100 : 0, now, 0.02);
  }

  function begin(): void {
    solo.claim();
    const ctx = audioContext();
    if (!ctx || graph) return;
    const made = makeSource(ctx, source);
    const vca = ctx.createGain();
    vca.gain.value = 0;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(LEVEL, ctx.currentTime, 0.01);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const depth = ctx.createGain();
    depth.gain.value = 0;
    const offset = ctx.createConstantSource();
    offset.offset.value = 0;
    lfo.connect(depth).connect(vca.gain);
    offset.connect(vca.gain);
    made.head.connect(vca).connect(out);
    out.connect(roomOutput(ctx));
    out.connect(analyser);
    lfo.start();
    offset.start();
    graph = { ctx, source: made.node, vca, out, analyser, lfo, depth, offset };
    playing = true;
    route();
  }

  function end(): void {
    if (!graph) return;
    const { ctx, source: node, out, lfo, offset } = graph;
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setTargetAtTime(0, now, 0.015);
    for (const item of [node, lfo, offset]) item.stop(now + 0.1);
    window.setTimeout(() => out.disconnect(), 300);
    graph = null;
    playing = false;
    holding = false;
  }

  function toggle(): void {
    if (playing) end();
    else begin();
  }

  function press(): void {
    if (!graph) begin();
    if (!graph) return;
    const env = ENVELOPES[shape];
    const { ctx, vca } = graph;
    const now = ctx.currentTime;
    pressedAt = now;
    holding = true;
    vca.gain.cancelScheduledValues(now);
    vca.gain.setValueAtTime(vca.gain.value, now);
    vca.gain.linearRampToValueAtTime(1, now + Math.max(env.attack, 0.002));
    vca.gain.setTargetAtTime(env.sustain, now + Math.max(env.attack, 0.002), Math.max(env.decay, 0.001) / CURVE);
  }

  function lift(): void {
    if (!graph || !holding) return;
    holding = false;
    const env = ENVELOPES[shape];
    const { ctx, vca } = graph;
    const now = ctx.currentTime;
    const from = heldLevel(env, now - pressedAt);
    vca.gain.cancelScheduledValues(now);
    vca.gain.setValueAtTime(from, now);
    vca.gain.setTargetAtTime(0, now, Math.max(env.release, 0.002) / CURVE);
  }

  // Changement de source en jouant : on reconstruit la chaîne.
  let lastSource: SourceKind = 'osc';
  $effect(() => {
    if (source !== lastSource) {
      lastSource = source;
      if (graph) {
        end();
        begin();
      }
    }
  });
  $effect(() => {
    void control;
    void hand;
    route();
  });
  $effect(() => {
    const value = rate;
    graph?.lfo.frequency.setTargetAtTime(value, graph.ctx.currentTime, 0.02);
  });

  onMount(() => {
    const buffer = new Float32Array(2048);
    const tick = (): void => {
      let peak = 0;
      if (graph) {
        graph.analyser.getFloatTimeDomainData(buffer);
        for (const value of buffer) peak = Math.max(peak, Math.abs(value));
      }
      history = [...history.slice(1), Math.min(1, peak / LEVEL)];
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(() => {
    end();
  });
  onDestroy(() => {
    if (frame) cancelAnimationFrame(frame);
    end();
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="mixer" size={16} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>

  <svg class="ctl__map" viewBox="0 0 320 112" aria-hidden="true">
    <rect x="96" y="4" width="128" height="30" rx="8" class="ctl__box ctl__box--control" />
    <text x="160" y="17" class="ctl__kind">{ui.controller[lang]}</text>
    <text x="160" y="28" class="ctl__name">{ui.controls[control][lang]}</text>
    <line x1="160" y1="34" x2="160" y2="64" class="ctl__cv" class:ctl__cv--off={control === 'none'} />
    <path d="M155 58 L160 66 L165 58" class="ctl__cv ctl__cv--head" class:ctl__cv--off={control === 'none'} />
    <rect x="4" y="68" width="100" height="40" rx="8" class="ctl__box" />
    <text x="54" y="84" class="ctl__kind">{ui.source[lang]}</text>
    <text x="54" y="98" class="ctl__name">{ui.sources[source][lang]}</text>
    <line x1="104" y1="88" x2="118" y2="88" class="ctl__audio" />
    <rect x="120" y="68" width="80" height="40" rx="8" class="ctl__box" />
    <text x="160" y="84" class="ctl__kind">{ui.modifier[lang]}</text>
    <text x="160" y="98" class="ctl__name">VCA</text>
    <line x1="200" y1="88" x2="236" y2="88" class="ctl__audio" />
    <path d="M240 80 h10 l12 -10 v36 l-12 -10 h-10 z" class="ctl__speaker" />
    <path d="M270 78 q8 10 0 20 M278 72 q14 16 0 32" class="ctl__waves" class:ctl__waves--on={playing} />
  </svg>

  <div class="seg" role="group" aria-label={ui.source[lang]} style="--seg-count: {SOURCES.length}; --seg-index: {SOURCES.indexOf(source)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each SOURCES as kind (kind)}
      <button class="seg__item" aria-pressed={kind === source} onclick={() => (source = kind)}>{ui.sources[kind][lang]}</button>
    {/each}
  </div>
  <div class="seg" role="group" aria-label={ui.controller[lang]} style="--seg-count: {CONTROLS.length}; --seg-index: {CONTROLS.indexOf(control)}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each CONTROLS as kind (kind)}
      <button class="seg__item" aria-pressed={kind === control} onclick={() => (control = kind)}>{ui.controls[kind][lang]}</button>
    {/each}
  </div>

  {#if control === 'hand'}
    <div class="ctl__control">
      <label class="card__label" for="{id}-hand">{ui.volume[lang]}</label>
      <input id="{id}-hand" class="range" type="range" min="0" max="100" step="1" bind:value={hand} />
    </div>
  {:else if control === 'env'}
    <div class="seg" role="group" style="--seg-count: {SHAPES.length}; --seg-index: {SHAPES.indexOf(shape)}">
      <span class="seg__thumb" aria-hidden="true"></span>
      {#each SHAPES as item (item)}
        <button class="seg__item" aria-pressed={item === shape} onclick={() => (shape = item)}>{ui.shapes[item][lang]}</button>
      {/each}
    </div>
    <div class="ctl__env">
      <svg viewBox="0 0 120 36" class="ctl__envshape" aria-hidden="true"><path d={envPath} /></svg>
      <button
        class="toggle-row ctl__hold"
        class:ctl__hold--on={holding}
        data-ripple
        onpointerdown={press}
        onpointerup={lift}
        onpointerleave={lift}
        onpointercancel={lift}
        onkeydown={(event) => (event.key === ' ' || event.key === 'Enter') && !event.repeat && (event.preventDefault(), press())}
        onkeyup={(event) => (event.key === ' ' || event.key === 'Enter') && lift()}
      >
        <Icon name="keys" size={18} stroke={2} />{ui.hold[lang]}
      </button>
    </div>
  {:else if control === 'lfo'}
    <div class="ctl__control ctl__control--rate">
      <label class="card__label" for="{id}-rate">{ui.rate[lang]}</label>
      <input id="{id}-rate" class="range" type="range" min="0" max="100" step="1" bind:value={ratePosition} />
      <span class="mono ctl__value">{rateLabel} Hz</span>
    </div>
  {/if}

  <div class="ctl__scope" aria-hidden="true">
    {#each history as value, index (index)}
      <span class="ctl__bar" style="transform: scaleY({Math.max(0.01, value)})"></span>
    {/each}
  </div>
  <span class="ctl__legend">{ui.heard[lang]}</span>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>

<style>
  .ctl__map {
    width: 100%;
    height: auto;
    display: block;
  }
  .ctl__box {
    fill: var(--surface-2);
    stroke: var(--border);
    stroke-width: 1;
  }
  .ctl__box--control {
    stroke: var(--ink-2);
    stroke-dasharray: 3 3;
  }
  .ctl__kind {
    font: 600 8px var(--font-sans);
    fill: var(--muted);
    text-anchor: middle;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .ctl__name {
    font: 700 11px var(--font-sans);
    fill: var(--ink);
    text-anchor: middle;
  }
  .ctl__audio {
    stroke: var(--signal);
    stroke-width: 3;
    stroke-linecap: round;
  }
  .ctl__cv {
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 2;
    stroke-dasharray: 4 3;
    transition: opacity var(--dur-fast) var(--ease-out);
  }
  .ctl__cv--head {
    stroke-dasharray: none;
  }
  .ctl__cv--off {
    opacity: 0.2;
  }
  .ctl__speaker {
    fill: var(--ink-2);
  }
  .ctl__waves {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
    stroke-linecap: round;
    opacity: 0.2;
    transition: opacity var(--dur-base) var(--ease-out);
  }
  .ctl__waves--on {
    opacity: 1;
  }
  .ctl__control {
    display: grid;
    grid-template-columns: 5.5em 1fr;
    align-items: center;
    gap: var(--space-3);
  }
  .ctl__control--rate {
    grid-template-columns: 5.5em 1fr 4.5em;
  }
  .ctl__value {
    text-align: right;
    font-size: 12px;
  }
  .ctl__env {
    display: grid;
    grid-template-columns: 120px 1fr;
    align-items: center;
    gap: var(--space-3);
  }
  .ctl__envshape {
    width: 120px;
    height: 36px;
  }
  .ctl__envshape path {
    fill: none;
    stroke: var(--signal);
    stroke-width: 2;
  }
  .ctl__scope {
    display: flex;
    align-items: center;
    gap: 1px;
    height: 56px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    padding: 0 var(--space-2);
  }
  .ctl__bar {
    flex: 1;
    height: 100%;
    background: var(--signal);
    border-radius: 1px;
  }
  .ctl__legend {
    font-size: 11px;
    color: var(--muted);
    margin-top: calc(-1 * var(--space-2));
  }
  .toggle-row {
    min-height: var(--tap-min);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-2);
    color: var(--ink-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    transition:
      background-color var(--dur-fast) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .ctl__hold--on {
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
