<script lang="ts">
  // Labo VCA (Synth Secrets n° 9) : une scie de ±2 V passe dans un VCA commandé par
  // gain initial + quantité × ADSR. En haut, la tension de commande et la limite de 5 V ; en bas, la
  // sortie à l'instant (demandée en pointillé, réelle en vert : écrêtée au-delà de ±10 V).
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { CONTROL_LIMIT, OUTPUT_LIMIT, VCA_ENVELOPE, controlAt, demandedVolts, startVca, type VcaSettings, type VcaVoice } from '../lib/vca';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
    /** Préréglage de départ. */
    preset?: Preset;
  }
  type Preset = 'plain' | 'drone' | 'clip';
  let { lang, title, preset: startPreset = 'plain' }: Props = $props();

  const PRESETS: Record<Preset, { initial: number; amount: number }> = {
    plain: { initial: 0, amount: 100 },
    drone: { initial: 15, amount: 60 },
    clip: { initial: 0, amount: 160 },
  };
  const WIDTH = 320;
  const TOP = 10;
  const HEIGHT = 110;
  /** Note dessinée tenue HELD secondes, sur SPAN secondes. */
  const HELD = 1.2;
  const SPAN = 2;
  const VOLTS_MAX = 15;
  const WAVE_HEIGHT = 84;
  const WAVE_VOLTS = 20;
  const uid = $props.id();
  const id = `vca-${uid}`;

  let preset = $state<Preset | null>(startPreset);
  /** Gain initial en dixièmes de volt (0 à 50), quantité en % (0 à 200). */
  let initial = $state(PRESETS[startPreset].initial);
  let amount = $state(PRESETS[startPreset].amount);
  let playing = $state(false);
  let held = $state(false);
  /** Instant dessiné pendant la note (s depuis l'appui), -1 au repos. */
  let cursor = $state(-1);
  let liftedFor = 0;
  let voice: VcaVoice | null = null;
  let frame = 0;

  const settings = $derived<VcaSettings>({ initial: initial / 10, amount: amount / 100 });
  const x = (time: number): number => (time / SPAN) * WIDTH;
  const y = (volts: number): number => TOP + (1 - Math.min(volts, VOLTS_MAX) / VOLTS_MAX) * (HEIGHT - TOP);
  const control = $derived(
    Array.from({ length: 161 }, (_, index) => {
      const time = (index / 160) * SPAN;
      return [x(time), y(controlAt(settings, HELD, time))] as [number, number];
    }),
  );
  const controlPath = $derived(linePath(control));
  /** Instant montré en bas : la note en cours, sinon le sommet de l'enveloppe. */
  const shown = $derived(cursor >= 0 ? cursor : VCA_ENVELOPE.attack);
  const now = $derived(controlAt(settings, HELD, shown));
  const demanded = $derived(demandedVolts(now));
  const clipped = $derived(demanded > OUTPUT_LIMIT + 0.05);
  const peak = $derived(controlAt(settings, HELD, VCA_ENVELOPE.attack));

  const waveY = (volts: number): number => WAVE_HEIGHT / 2 - (Math.max(-WAVE_VOLTS, Math.min(WAVE_VOLTS, volts)) / WAVE_VOLTS) * (WAVE_HEIGHT / 2 - 4);
  /** Trois périodes de scie, amplitude `peak` volts, bornées à `limit`. */
  function sawPath(peakVolts: number, limit: number): string {
    const points: [number, number][] = [];
    for (let period = 0; period < 3; period += 1) {
      const start = (period * WIDTH) / 3;
      for (let step = 0; step <= 24; step += 1) {
        const value = Math.max(-limit, Math.min(limit, peakVolts * (-1 + (2 * step) / 24)));
        points.push([start + (step / 24) * (WIDTH / 3), waveY(value)]);
      }
    }
    return linePath(points);
  }
  const wantedPath = $derived(sawPath(demanded, Infinity));
  const realPath = $derived(sawPath(demanded, OUTPUT_LIMIT));

  const ui = {
    presets: {
      plain: { fr: 'Enveloppe seule', en: 'Envelope only' },
      drone: { fr: 'Gain initial', en: 'Initial gain' },
      clip: { fr: 'Trop de gain', en: 'Too much gain' },
    },
    initial: { fr: 'Gain initial', en: 'Initial gain' },
    amount: { fr: 'Quantité', en: 'Amount' },
    hold: { fr: 'Maintiens pour jouer', en: 'Hold to play' },
    holding: { fr: 'Relâche pour finir', en: 'Let go to end' },
    limit: { fr: 'limite 5 V', en: '5 V limit' },
    control: { fr: 'commande (V)', en: 'control (V)' },
    output: { fr: 'sortie', en: 'output' },
    clip: { fr: 'écrêtée', en: 'clipped' },
    note: {
      plain: { fr: 'L’enveloppe seule ouvre le VCA : au relâchement, la commande retombe à 0 V et le son s’éteint.', en: 'The envelope alone opens the VCA: on release the control falls to 0 V and the sound dies away.' },
      drone: { fr: 'Le gain initial s’ajoute à l’enveloppe : la commande ne retombe jamais à zéro, le son ne s’arrête plus.', en: 'The initial gain adds to the envelope: the control never falls back to zero, the sound never stops.' },
      clip: { fr: 'Au-dessus de 5 V, le VCA voudrait sortir plus de ±10 V : le haut de la scie est rasé, le son devient dur.', en: 'Above 5 V the VCA would need more than ±10 V: the top of the saw is shaved off and the sound turns harsh.' },
    },
  };
  const situation = $derived<Preset>(peak > CONTROL_LIMIT + 0.05 ? 'clip' : initial > 0 ? 'drone' : 'plain');
  const decimal = (value: number, digits = 1): string => value.toFixed(digits).replace('.', lang === 'fr' ? ',' : '.');
  const readout = $derived(`${ui.output[lang]} ±${decimal(Math.min(demanded, OUTPUT_LIMIT))} V · gain ${decimal(now)}${clipped ? ` · ${ui.clip[lang]}` : ''}`);

  function choose(name: Preset): void {
    preset = name;
    initial = PRESETS[name].initial;
    amount = PRESETS[name].amount;
  }

  function halt(): void {
    voice?.stop();
    voice = null;
    playing = false;
    held = false;
    cursor = -1;
    cancelAnimationFrame(frame);
  }

  function animate(): void {
    if (!voice) return;
    const time = voice.elapsed();
    const drawn = held ? Math.min(time, HELD) : HELD + (time - liftedFor);
    cursor = drawn <= SPAN ? drawn : -1;
    // Rien ne tient le VCA ouvert : on arrête la voix une fois le relâchement fini.
    if (!held && settings.initial === 0 && time - liftedFor > VCA_ENVELOPE.release * 1.2 + 0.1) {
      halt();
      return;
    }
    frame = requestAnimationFrame(animate);
  }

  /** Allume la voix (sans appui) : seul le gain initial ouvre alors le VCA. */
  function power(): void {
    solo.claim();
    voice = startVca(settings);
    playing = voice !== null;
  }

  function toggle(): void {
    if (playing) halt();
    else power();
  }

  function press(event: PointerEvent | KeyboardEvent): void {
    if (event instanceof KeyboardEvent && event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (held) return;
    if (!voice) power();
    if (!voice) return;
    voice.press();
    held = true;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(animate);
  }

  function lift(): void {
    if (!held || !voice) return;
    liftedFor = voice.elapsed();
    voice.release();
    held = false;
  }

  // Réglage changé pendant que le son joue : appliqué tout de suite (lire avant de tester la voix).
  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

  // Un seul son à la fois sur le site : un autre bouton de lecture coupe celui-ci.
  const solo = exclusive(halt);
  onDestroy(() => {
    voice?.stop();
    if (frame) cancelAnimationFrame(frame);
  });
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="knob" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT + 16}" aria-hidden="true">
    <rect x="0" y={TOP} width={WIDTH} height={y(CONTROL_LIMIT) - TOP} fill="var(--warning-line)" opacity="0.12" />
    <line x1="0" x2={WIDTH} y1={y(CONTROL_LIMIT)} y2={y(CONTROL_LIMIT)} stroke="var(--warning-line)" stroke-dasharray="4 3" />
    <text x={WIDTH - 4} y={y(CONTROL_LIMIT) - 4} text-anchor="end" class="plot__label">{ui.limit[lang]}</text>
    <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--border)" />
    <line x1={x(HELD)} x2={x(HELD)} y1={TOP} y2={y(0)} stroke="var(--border)" stroke-dasharray="2 3" />
    <text x="4" y={HEIGHT + 13} class="plot__label">{ui.control[lang]}</text>
    <path d={controlPath} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    <circle cx={x(shown)} cy={y(now)} r="4.5" fill="var(--accent)" />
  </svg>
  <svg class="plot" viewBox="0 0 {WIDTH} {WAVE_HEIGHT + 16}" aria-hidden="true">
    {#each [OUTPUT_LIMIT, -OUTPUT_LIMIT] as limit (limit)}
      <line x1="0" x2={WIDTH} y1={waveY(limit)} y2={waveY(limit)} stroke="var(--warning-line)" stroke-dasharray="4 3" />
    {/each}
    <line x1="0" x2={WIDTH} y1={waveY(0)} y2={waveY(0)} stroke="var(--border)" />
    {#if clipped}
      <path d={wantedPath} fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" />
    {/if}
    <path d={realPath} fill="none" stroke="var(--signal)" stroke-width="1.8" stroke-linejoin="round" />
    <text x="4" y={WAVE_HEIGHT + 13} class="plot__label">{readout}</text>
  </svg>
  <div class="presets" role="group">
    {#each Object.keys(PRESETS) as Preset[] as name (name)}
      <button class="preset-chip" data-ripple aria-pressed={preset === name} onclick={() => choose(name)}>{ui.presets[name][lang]}</button>
    {/each}
  </div>
  <div class="knobs">
    <Knob id="{id}-initial" label={ui.initial[lang]} text="{decimal(initial / 10)} V" max={50} bind:value={initial} oninput={() => (preset = null)} />
    <Knob id="{id}-amount" label={ui.amount[lang]} text="{amount} %" max={200} step={5} bind:value={amount} oninput={() => (preset = null)} />
  </div>
  <button
    class="cta cta--accent hold"
    onpointerdown={press}
    onpointerup={lift}
    onpointercancel={lift}
    onpointerleave={lift}
    onkeydown={press}
    onkeyup={lift}
    oncontextmenu={(event) => event.preventDefault()}
  >
    <Icon name="keys" size={18} />
    {held ? ui.holding[lang] : ui.hold[lang]}
  </button>
  <p class="data-card__note" aria-live="polite">{ui.note[situation][lang]}</p>
</section>

<style>
  .hold {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    justify-content: center;
    gap: var(--space-2);
  }
</style>
