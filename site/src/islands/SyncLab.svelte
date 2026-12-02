<script lang="ts">
  // Labo synchro d'oscillateurs : un riff original joué par l'oscillateur esclave (scie). Le tracé montre
  // deux cycles du maître (traits verticaux) et la forme de l'esclave : synchro coupée, l'esclave
  // tourne à sa propre fréquence ; synchro en marche, il repart à zéro à chaque cycle du maître.
  // Synchro, écart de l'esclave et balayage par note agissent en direct.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import Knob from '../components/Knob.svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { exclusive } from '../lib/audio';
  import { playSync, syncedSaw, type SyncLead, type SyncSettings } from '../lib/hard-sync';
  import { linePath } from '../lib/plot';
  import { t, type Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    title: string;
  }
  let { lang, title }: Props = $props();

  const WIDTH = 320;
  const HEIGHT = 96;
  const uid = $props.id();
  const id = `sync-${uid}`;

  let sync = $state(true);
  let slave = $state(10);
  let sweep = $state(false);
  let playing = $state(false);
  let voice: SyncLead | null = null;

  const settings = $derived<SyncSettings>({ sync, slave, sweep });
  const ratio = $derived(Math.pow(2, slave / 12));
  const wave = $derived(
    linePath(
      Array.from({ length: 801 }, (_, step) => {
        const phase = (step / 800) * 2;
        return [(phase / 2) * WIDTH, 44 - 32 * syncedSaw(phase, ratio, sync)] as [number, number];
      }),
    ),
  );

  const ui = {
    sync: { fr: 'Synchro', en: 'Sync' },
    sweep: { fr: 'Balayage par note', en: 'Sweep per note' },
    slave: { fr: 'Écart esclave', en: 'Slave interval' },
    semis: { fr: 'demi-tons', en: 'semitones' },
    master: { fr: 'cycle du maître', en: 'master cycle' },
  };
  const note = $derived(
    !sync
      ? slave === 0
        ? { fr: 'Synchro coupée, écart nul : une simple scie.', en: 'Sync off, no interval: a plain saw.' }
        : { fr: 'Synchro coupée : l’esclave joue sa propre note. Tourne l’écart : c’est la mélodie qui change, pas le timbre.', en: 'Sync off: the slave plays its own note. Turn the interval: the melody changes, not the tone.' }
      : sweep
        ? { fr: 'Balayage : l’écart part deux octaves plus haut et redescend à chaque note. Le timbre « parle » : c’est le lead sync.', en: 'Sweep: the interval starts two octaves higher and falls back on each note. The tone “talks”: that is the sync lead.' }
        : { fr: 'Synchro en marche : la note ne bouge plus, quel que soit l’écart. Tourne-le : seul le timbre change, avec un pic qui se déplace.', en: 'Sync on: the note no longer moves, whatever the interval. Turn it: only the tone changes, with a moving peak.' },
  );

  function halt(): void {
    if (voice) voice.onEnd = null;
    voice?.stop();
    voice = null;
    playing = false;
  }

  function toggle(): void {
    if (playing) {
      halt();
      return;
    }
    solo.claim();
    voice = playSync(settings);
    if (!voice) return;
    voice.onEnd = () => {
      voice = null;
      playing = false;
    };
    playing = true;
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
    <span class="chip-icon"><Icon name="saw" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{title}</span>
    <button class="play play--small" aria-label={playing ? t(lang, 'stop') : t(lang, 'listen')} onclick={toggle}>
      <PlayIcon {playing} size={15} />
    </button>
  </header>
  <svg class="plot" viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
    {#each [0, 1, 2] as cycle (cycle)}
      <line x1={Math.min(WIDTH - 1, Math.max(1, (cycle * WIDTH) / 2))} x2={Math.min(WIDTH - 1, Math.max(1, (cycle * WIDTH) / 2))} y1="4" y2={HEIGHT - 16} stroke="var(--border)" stroke-dasharray="3 3" />
    {/each}
    <line x1="0" x2={WIDTH} y1="44" y2="44" stroke="var(--border)" />
    <path d={wave} fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round" />
    <text x={WIDTH / 4} y={HEIGHT - 1} text-anchor="middle" class="plot__label">{ui.master[lang]}</text>
    <text x={(3 * WIDTH) / 4} y={HEIGHT - 1} text-anchor="middle" class="plot__label">{ui.master[lang]}</text>
  </svg>
  <div class="knobs">
    <Knob id="{id}-slave" label={ui.slave[lang]} text="+{slave} {ui.semis[lang]}" max={24} bind:value={slave} />
  </div>
  <div class="toggle-row">
    <button class="seg__item toggle-pill" aria-pressed={sync} onclick={() => (sync = !sync)}>{ui.sync[lang]}</button>
    <button class="seg__item toggle-pill" aria-pressed={sweep} onclick={() => (sweep = !sweep)}>{ui.sweep[lang]}</button>
  </div>
  <p class="data-card__note" aria-live="polite">{note[lang]}</p>
</section>
