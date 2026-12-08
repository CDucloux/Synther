<script lang="ts">
  // Labo nappe : quatre accords tenus (la mineur, fa, do, sol). Le tracé montre le volume de chaque accord :
  // l'attaque qui monte, le release qui déborde sur l'accord suivant. Désaccord, chorus et coupe-bas agissent
  // en direct ; attaque et release, à l'accord suivant.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { PAD_CHORD, PAD_CHORDS, PAD_LOW_CUT, padAttack, padDetune, padLevel, padRelease, playPad, type Pad, type PadSettings } from '../lib/pad';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 100;
  const SPAN = PAD_CHORD * PAD_CHORDS.length;
  const uid = $props.id();
  const id = `pad-${uid}`;

  let attack = $state(55);
  let release = $state(55);
  let detune = $state(35);
  let chorus = $state(50);
  let lowCut = $state(false);
  let playing = $state(false);
  let moment = $state(-1);
  let voice: Pad | null = null;
  let frame = 0;

  const settings = $derived<PadSettings>({ attack: attack / 100, release: release / 100, detune: detune / 100, chorus: chorus / 100, lowCut });
  const NAMES = { fr: ['Lam', 'Fa', 'Do', 'Sol'], en: ['Am', 'F', 'C', 'G'] };

  /** Volume de chaque accord sur la boucle (le dernier déborde sur le premier). */
  const curves = $derived(
    PAD_CHORDS.map((_, chord) =>
      linePath(
        Array.from({ length: 241 }, (_, step) => {
          const time = (step / 240) * SPAN;
          const since = (time - chord * PAD_CHORD + SPAN) % SPAN;
          return [(time / SPAN) * WIDTH, HEIGHT - 6 - padLevel(settings, since) * (HEIGHT - 40)] as [number, number];
        }),
      ),
    ),
  );
  const cursor = $derived(moment < 0 ? null : ((moment % SPAN) / SPAN) * WIDTH);

  const ui = {
    full: { fr: 'Grave plein', en: 'Full low end' },
    cut: { fr: `Coupe-bas ${PAD_LOW_CUT} Hz`, en: `Low cut ${PAD_LOW_CUT} Hz` },
    attack: { fr: 'Attaque', en: 'Attack' },
    release: { fr: 'Release', en: 'Release' },
    detune: { fr: 'Désaccord', en: 'Detune' },
    chorus: { fr: 'Chorus', en: 'Chorus' },
    plot: { fr: 'volume de chaque accord', en: 'level of each chord' },
  };
  const seconds = (value: number): string => (value < 1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(1)} s`);
  const note = $derived(
    attack < 15
      ? { fr: 'Attaque courte : chaque accord frappe. C’est un stab, pas encore une nappe.', en: 'Short attack: each chord hits. That is a stab, not a pad yet.' }
      : release > 80
        ? { fr: 'Release très long : les accords se mélangent, les changements deviennent pâteux.', en: 'Very long release: the chords blur together, the changes turn mushy.' }
        : detune === 0 && chorus === 0
          ? { fr: 'Sans désaccord ni chorus, l’accord est juste mais immobile. Monte DÉSACCORD ou CHORUS.', en: 'With no detune or chorus, the chord is in tune but static. Raise DETUNE or CHORUS.' }
          : !lowCut
            ? { fr: 'Une nappe qui respire et bouge. Essaie le coupe-bas : elle perd du corps seule, mais laisse le grave à la basse.', en: 'A pad that breathes and moves. Try the low cut: on its own it loses body, but it leaves the low end to the bass.' }
            : { fr: 'Coupe-bas en place : moins épaisse seule, plus claire dans un morceau.', en: 'Low cut on: thinner on its own, clearer in a track.' },
  );

  function animate(): void {
    moment = voice ? voice.elapsed : -1;
    if (voice) frame = requestAnimationFrame(animate);
  }

  function halt(): void {
    if (frame) cancelAnimationFrame(frame);
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
    moment = -1;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playPad(settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
    };
    playing = true;
    frame = requestAnimationFrame(animate);
  }

  $effect(() => {
    const next = settings;
    voice?.set(next);
  });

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
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each PAD_CHORDS as _, chord (chord)}
      <line x1={(chord / PAD_CHORDS.length) * WIDTH} x2={(chord / PAD_CHORDS.length) * WIDTH} y1="18" y2={HEIGHT} stroke="var(--border)" stroke-width="1" />
      <text x={(chord / PAD_CHORDS.length) * WIDTH + 4} y="28" class="plot__label">{NAMES[lang][chord]}</text>
    {/each}
    {#each curves as curve, chord (chord)}
      <path d={curve} fill="none" stroke={chord % 2 === 0 ? 'var(--signal)' : 'var(--accent)'} stroke-width="2" stroke-linejoin="round" />
    {/each}
    {#if cursor !== null}
      <line x1={cursor} x2={cursor} y1="18" y2={HEIGHT} stroke="var(--ink-2)" stroke-width="1.4" />
    {/if}
    <text x={WIDTH - 2} y="10" text-anchor="end" class="plot__label">{ui.plot[lang]}</text>
  </svg>
  <div class="seg" role="group" aria-label={title} style="--seg-count: 2; --seg-index: {lowCut ? 1 : 0}">
    <span class="seg__thumb" aria-hidden="true"></span>
    <button class="seg__item" aria-pressed={!lowCut} onclick={() => (lowCut = false)}>{ui.full[lang]}</button>
    <button class="seg__item" aria-pressed={lowCut} onclick={() => (lowCut = true)}>{ui.cut[lang]}</button>
  </div>
  <div class="knobs">
    <Knob id="{id}-attack" label={ui.attack[lang]} text={seconds(padAttack(attack / 100))} bind:value={attack} />
    <Knob id="{id}-release" label={ui.release[lang]} text={seconds(padRelease(release / 100))} bind:value={release} />
    <Knob id="{id}-detune" label={ui.detune[lang]} text="{Math.round(padDetune(detune / 100))} cents" bind:value={detune} />
    <Knob id="{id}-chorus" label={ui.chorus[lang]} text="{chorus} %" bind:value={chorus} />
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
