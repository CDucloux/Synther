<script lang="ts">
  // Labo cordes frottées (Synth Secrets n° 48 à 51). Deux façons de jouer le même violon de synthé :
  // au clavier (phrase de six notes : attaque d'archet, vibrato retardé, caisse, en direct) et à la main,
  // sur un pavé façon Ondes Martenot (gauche à droite = hauteur sans paliers, bas en haut = pression :
  // volume et brillance). Le tracé montre une note au clavier : volume et hauteur dans le temps.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { BOW_VIBRATO, playBow, startHandBow, type BowPhrase, type BowSettings, type HandBow } from '../lib/bow';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 100;
  const SPAN = 1.5;

  let bow = $state(true);
  let vibrato = $state(true);
  let body = $state(true);
  let playing = $state(false);
  let touching = $state(false);
  let finger = $state<[number, number] | null>(null);
  let phrase: BowPhrase | null = null;
  let hand: HandBow | null = null;

  const settings = $derived<BowSettings>({ bow, vibrato, body });
  const x = (time: number): number => (time / SPAN) * WIDTH;

  /** Volume d'une note tenue (en haut du tracé) et hauteur (au milieu), sur 1,5 s. */
  const curves = $derived.by(() => {
    const attack = bow ? 0.16 : 0.003;
    const points = Array.from({ length: 301 }, (_, step) => (step / 300) * SPAN);
    const rise = (time: number): number => (vibrato && time > BOW_VIBRATO.delay ? Math.min(1, (time - BOW_VIBRATO.delay) / BOW_VIBRATO.rise) : 0);
    const wobble = (time: number): number => Math.sin(2 * Math.PI * BOW_VIBRATO.rate * time) * rise(time);
    const level = (time: number): number => (1 - Math.exp(-time / (attack / 3))) * (1 - BOW_VIBRATO.tremolo * 0.5 * (1 - wobble(time)) * (rise(time) > 0 ? 1 : 0));
    return {
      level: linePath(points.map((time) => [x(time), 44 - 36 * level(time)] as [number, number])),
      pitch: linePath(points.map((time) => [x(time), 76 - 14 * wobble(time)] as [number, number])),
    };
  });

  const ui = {
    bow: { fr: 'Archet', en: 'Bow' },
    vibrato: { fr: 'Vibrato retardé', en: 'Delayed vibrato' },
    body: { fr: 'Caisse', en: 'Body' },
    level: { fr: 'volume', en: 'level' },
    pitch: { fr: 'hauteur', en: 'pitch' },
    pad: { fr: 'À la main : glisse le doigt', en: 'By hand: slide your finger' },
    padX: { fr: 'hauteur', en: 'pitch' },
    padY: { fr: 'pression', en: 'pressure' },
  };
  const note = $derived(
    !bow
      ? { fr: 'Sans archet : la note part d’un coup et s’arrête net, comme un orgue. Plus rien du violon.', en: 'Without the bow: the note starts at once and stops dead, like an organ. Nothing of the violin left.' }
      : !vibrato
        ? { fr: 'Attaque d’archet sans vibrato : propre, mais figé. Un violoniste ne tient jamais une note aussi droite.', en: 'Bowed attack without vibrato: clean, but frozen. A violinist never holds a note that straight.' }
        : !body
          ? { fr: 'Sans les résonances de la caisse : une scie filtrée qui vibre, plus proche du cuivre que du bois.', en: 'Without the body resonances: a vibrating filtered saw, closer to brass than to wood.' }
          : { fr: 'Archet, vibrato qui arrive après l’attaque, caisse : le violon de synthé de Reid. Puis joue-le à la main, sans clavier.', en: 'Bow, vibrato that arrives after the attack, body: Reid’s synth violin. Then play it by hand, without a keyboard.' },
  );

  /** Coupe la phrase au clavier. */
  function stopPhrase(): void {
    if (phrase) phrase.onEnd = null;
    phrase?.stop();
    phrase = null;
    playing = false;
  }

  function halt(): void {
    stopPhrase();
    hand?.stop();
    hand = null;
    touching = false;
    finger = null;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    halt();
    solo.claim();
    phrase = playBow(settings);
    if (!phrase) return;
    phrase.onEnd = () => {
      phrase = null;
      playing = false;
    };
    playing = true;
  }

  function place(event: PointerEvent): [number, number] {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return [Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), Math.max(0, Math.min(1, 1 - (event.clientY - box.top) / box.height))];
  }

  function press(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    stopPhrase();
    if (!hand) {
      solo.claim();
      hand = startHandBow(body);
    }
    touching = true;
    move(event);
  }

  function move(event: PointerEvent): void {
    if (!touching) return;
    finger = place(event);
    hand?.play(finger[0], finger[1]);
  }

  function lift(): void {
    touching = false;
    finger = null;
    hand?.lift();
  }

  $effect(() => {
    const next = settings;
    phrase?.set(next);
    hand?.setBody(next.body);
  });

  const solo = exclusive(halt);
  onDestroy(halt);
</script>

<section class="data-card">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="wave" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    <line x1="0" x2={WIDTH} y1="76" y2="76" stroke="var(--border)" />
    <line x1={x(BOW_VIBRATO.delay)} x2={x(BOW_VIBRATO.delay)} y1="4" y2={HEIGHT - 4} stroke="var(--border)" stroke-dasharray="3 3" />
    <path d={curves.level} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" />
    <path d={curves.pitch} fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round" opacity="0.85" />
    <text x={WIDTH - 2} y="26" text-anchor="end" class="plot__label">{ui.level[lang]}</text>
    <text x={WIDTH - 2} y={HEIGHT - 4} text-anchor="end" class="plot__label">{ui.pitch[lang]}</text>
  </svg>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={bow} onclick={() => (bow = !bow)}>{ui.bow[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={vibrato} onclick={() => (vibrato = !vibrato)}>{ui.vibrato[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={body} onclick={() => (body = !body)}>{ui.body[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
  <span class="bow__label">{ui.pad[lang]}</span>
  <div
    class="bow__pad"
    class:bow__pad--on={touching}
    role="application"
    aria-label={ui.pad[lang]}
    onpointerdown={press}
    onpointermove={move}
    onpointerup={lift}
    onpointercancel={lift}
  >
    <span class="bow__axis bow__axis--x">{ui.padX[lang]} →</span>
    <span class="bow__axis bow__axis--y">{ui.padY[lang]} ↑</span>
    {#if finger}
      <span class="bow__finger" style="left: {finger[0] * 100}%; top: {(1 - finger[1]) * 100}%"></span>
    {/if}
  </div>
</section>

<style>
  .bow__label {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .bow__pad {
    position: relative;
    height: 140px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: linear-gradient(to top, var(--surface-2), var(--surface-1));
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    cursor: crosshair;
    overflow: hidden;
    transition: border-color var(--dur-fast) var(--ease-out);
  }
  .bow__pad--on {
    border-color: var(--accent);
  }
  .bow__axis {
    position: absolute;
    font-size: 11px;
    color: var(--muted);
    pointer-events: none;
  }
  .bow__axis--x {
    right: var(--space-2);
    bottom: var(--space-1);
  }
  .bow__axis--y {
    left: var(--space-2);
    top: var(--space-1);
  }
  .bow__finger {
    position: absolute;
    width: 28px;
    height: 28px;
    margin: -14px 0 0 -14px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--accent) 30%, transparent);
    pointer-events: none;
  }
</style>
