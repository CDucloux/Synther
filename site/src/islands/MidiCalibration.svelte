<script lang="ts">
  // Calibration du Messenger par MIDI : le site règle le synthé mesure après mesure et joue les notes de
  // test (plan de `lib/calibration.ts`) ; l'utilisateur enregistre AUDIO OUT avec sa carte son, d'une traite,
  // et envoie le fichier pour l'analyse. Aucun son joué par le navigateur : seulement des messages MIDI.
  import Icon from '../components/Icon.svelte';
  import { calibrationPlan, type Pass } from '../lib/calibration';
  import { LABELS } from '../lib/sheet-panel';
  import { midiOutputs, midiSupported, preferredOutput, saveChannel, savedChannel, sendTimeline } from '../lib/midi-out';
  import type { Params } from '../lib/sheet-sound';
  import type { Lang } from '../lib/i18n';

  let { lang, neutral }: { lang: Lang; neutral: Params } = $props();

  let pass = $state<Pass>(1);
  const plan = $derived(calibrationPlan(neutral, pass));
  let outputs = $state.raw<MIDIOutput[]>([]);
  let chosen = $state('');
  let channel = $state(1);
  let status = $state('');
  let elapsed = $state(-1);
  let stop: (() => void) | null = null;

  const EXTRA: Record<string, { fr: string; en: string }> = {
    'ext.reference': { fr: 'EXT IN, filtre ouvert', en: 'EXT IN, filter open' },
    'ext.silence': { fr: 'Silence (FB/EXT IN fermé)', en: 'Silence (FB/EXT IN closed)' },
    'resonance:self': { fr: 'filtre seul', en: 'filter alone' },
  };
  /** Nom du panneau d'une mesure : « filter.cutoff:lp2 » → CUTOFF · lp2. */
  const nameOf = (param: string): string => {
    if (EXTRA[param]) return EXTRA[param][lang];
    const [path, variant] = param.split(':');
    const [section, key] = path.split('.');
    const [title, names] = LABELS.messenger[section] ?? ['', {}];
    const name = names[key] ?? path;
    const full = ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'].includes(name) ? `${title} ${name}` : name;
    return variant ? `${full} · ${EXTRA[`${key}:${variant}`]?.[lang] ?? variant}` : full;
  };
  const ui = {
    title: { fr: 'Calibrer ton Messenger', en: 'Calibrate your Messenger' },
    passes: { fr: ['Passe 1 · seul', 'Passe 2 · EXT IN'], en: ['Pass 1 · alone', 'Pass 2 · EXT IN'] },
    steps: {
      1: {
        fr: [
          'Laisse chauffer le Messenger 15 minutes.',
          'AUDIO OUT (jack 6,35) vers l’entrée 1 de ta carte son ; VOLUME du Messenger vers midi, gain de la carte sans saturer.',
          'USB-C du Messenger vers l’ordinateur qui ouvre cette page dans Chrome, réglé comme dans « Brancher le Messenger » ci-dessus.',
          'Lance l’enregistrement (WAV, 48 kHz, mono), puis « Lancer ». Ne touche à rien jusqu’à la fin.',
          'Envoie-moi le fichier : je le découpe et je mesure chaque position.',
        ],
        en: [
          'Let the Messenger warm up for 15 minutes.',
          'AUDIO OUT (¼″ jack) into input 1 of your audio interface; Messenger VOLUME around noon, interface gain without clipping.',
          'Messenger USB-C to the computer that opens this page in Chrome, set up as in “Connect the Messenger” above.',
          'Start recording (WAV, 48 kHz, mono), then “Start”. Touch nothing until the end.',
          'Send me the file: I cut it up and measure each position.',
        ],
      },
      2: {
        fr: [
          'Branchements de la passe 1, plus : sortie de la carte son vers EXT IN du Messenger. Monitoring direct de la carte coupé (sinon larsen).',
          'Dans Audacity : une piste de bruit blanc de 10 minutes (Générer › Bruit, amplitude 0,5), lue vers la carte son pendant que tu enregistres AUDIO OUT.',
          'Lance l’enregistrement (le bruit part en même temps), puis « Lancer » ici. Ne touche à rien jusqu’à la fin.',
          'Envoie-moi le fichier.',
        ],
        en: [
          'Pass 1 connections, plus: audio interface output into the Messenger EXT IN. Interface direct monitoring off (or it feeds back).',
          'In Audacity: a 10-minute white noise track (Generate › Noise, amplitude 0.5), played to the interface while you record AUDIO OUT.',
          'Start recording (the noise starts with it), then “Start” here. Touch nothing until the end.',
          'Send me the file.',
        ],
      },
    },
    channel: { fr: 'Canal MIDI', en: 'MIDI channel' },
    start: { fr: 'Lancer', en: 'Start' },
    stop: { fr: 'Arrêter', en: 'Stop' },
    done: { fr: 'Terminé : arrête l’enregistrement.', en: 'Done: stop the recording.' },
    beeps: { fr: 'Trois bips de repère', en: 'Three marker beeps' },
    unsupported: {
      fr: 'Ce navigateur ne parle pas aux appareils MIDI : ouvre la page dans Chrome.',
      en: 'This browser cannot talk to MIDI devices: open the page in Chrome.',
    },
    none: { fr: 'Aucun synthé trouvé en USB.', en: 'No synth found over USB.' },
    denied: { fr: 'Accès MIDI refusé par le navigateur.', en: 'MIDI access refused by the browser.' },
    patch: {
      fr: 'Le Messenger reçoit un patch complet avant chaque mesure : ton son en cours sera remplacé (sauve-le avant).',
      en: 'The Messenger receives a full patch before each measure: your current sound will be replaced (save it first).',
    },
  };
  const minutes = $derived(Math.ceil(plan.duration / 60));
  // Les temps des mesures partent du premier bip, envoyé 1 s après le début.
  const current = $derived(plan.measures.find((measure) => elapsed - 1 < measure.end));
  const running = $derived(elapsed >= 0 && elapsed < plan.duration);

  async function scan(): Promise<boolean> {
    status = '';
    if (!midiSupported()) {
      status = ui.unsupported[lang];
      return false;
    }
    try {
      outputs = await midiOutputs();
    } catch {
      status = ui.denied[lang];
      return false;
    }
    chosen = chosen || (preferredOutput(outputs, 'messenger')?.id ?? '');
    if (!outputs.length) status = ui.none[lang];
    return outputs.length > 0;
  }

  async function toggle(): Promise<void> {
    if (stop) {
      stop();
      stop = null;
      elapsed = -1;
      return;
    }
    if (!(await scan())) return;
    const output = outputs.find((item) => item.id === chosen) ?? outputs[0];
    stop = sendTimeline(output, plan.events, channel, (seconds) => {
      elapsed = seconds;
      if (seconds >= plan.duration) {
        stop = null;
        status = ui.done[lang];
      }
    });
  }

  function step(delta: number): void {
    channel = Math.min(16, Math.max(1, channel + delta));
    saveChannel(channel);
  }

  $effect(() => {
    channel = savedChannel();
    return () => stop?.();
  });
  const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
</script>

<section class="data-card calibration">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="tuning" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{ui.title[lang]}</span>
    <span class="mono calibration__length">{minutes} min</span>
  </header>
  <div class="seg" role="group" aria-label={ui.title[lang]} style="--seg-count: 2; --seg-index: {pass - 1}">
    <span class="seg__thumb" aria-hidden="true"></span>
    {#each [1, 2] as const as value (value)}
      <button class="seg__item" aria-pressed={pass === value} disabled={running} onclick={() => (pass = value)}>{ui.passes[lang][value - 1]}</button>
    {/each}
  </div>
  <ol class="calibration__steps">
    {#each ui.steps[pass][lang] as text, index (index)}<li>{text}</li>{/each}
  </ol>
  {#if outputs.length > 1}
    <div class="calibration__row">
      {#each outputs as output (output.id)}
        <button class="toggle-pill" aria-pressed={chosen === output.id} disabled={running} onclick={() => (chosen = output.id)}>{output.name}</button>
      {/each}
    </div>
  {/if}
  <div class="calibration__row">
    <span class="calibration__label">{ui.channel[lang]}</span>
    <button class="toggle-pill" aria-label="−1" disabled={running || channel <= 1} onclick={() => step(-1)}><Icon name="minus" size={16} stroke={2} /></button>
    <span class="mono calibration__value">{channel}</span>
    <button class="toggle-pill" aria-label="+1" disabled={running || channel >= 16} onclick={() => step(1)}><Icon name="plus" size={16} stroke={2} /></button>
  </div>
  <button class="cta cta--accent" onclick={toggle}>
    <Icon name={running ? 'close' : 'outbound'} size={18} stroke={2} />{running ? ui.stop[lang] : ui.start[lang]}
  </button>
  {#if running}
    <div class="calibration__progress" role="status">
      <span class="calibration__bar"><span class="calibration__fill" style="transform: scaleX({elapsed / plan.duration})"></span></span>
      <span class="mono">
        {elapsed < 1.5 ? ui.beeps[lang] : current ? `${nameOf(current.param)} · ${current.position}` : ''} · {clock(elapsed)} / {clock(plan.duration)}
      </span>
    </div>
  {/if}
  {#if status}<p class="calibration__status" role="status">{status}</p>{/if}
  <p class="hint"><Icon name="alert" size={16} stroke={2} /><span>{ui.patch[lang]}</span></p>
</section>

<style>
  .calibration {
    display: grid;
    gap: var(--space-3);
  }
  .calibration__length {
    margin-left: auto;
    color: var(--muted);
  }
  .calibration__steps {
    margin: 0;
    padding-left: var(--space-5);
    display: grid;
    gap: var(--space-2);
    color: var(--ink);
  }
  .calibration__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .calibration__label {
    color: var(--muted);
    margin-right: auto;
  }
  .calibration__value {
    min-width: 2ch;
    text-align: center;
  }
  .calibration__progress {
    display: grid;
    gap: var(--space-2);
    color: var(--muted);
  }
  .calibration__bar {
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    overflow: hidden;
  }
  .calibration__fill {
    display: block;
    height: 100%;
    background: var(--accent);
    transform-origin: left;
    transition: transform var(--dur-fast) linear;
  }
  .calibration__status {
    margin: 0;
  }
</style>
