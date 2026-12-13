<script lang="ts">
  // « Envoyer au Messenger » : règle le synthé branché en USB comme la façade de la carte (réglages de la
  // fiche, ou ceux modifiés avec « Modifier le son »), par messages MIDI (CC du manuel, p. 35-37).
  // Ne joue aucun son : la règle « un seul son à la fois » ne le concerne pas.
  import Icon from './Icon.svelte';
  import { onDestroy } from 'svelte';
  import { fullParams, gridEvents, messengerMessages, type RidePath } from '../lib/messenger-midi';
  import { midiOutputs, midiSupported, preferredOutput, saveChannel, savedChannel, sendControlChanges, sendTimeline } from '../lib/midi-out';
  import type { Params, SheetStep } from '../lib/sheet-sound';
  import type { Lang } from '../lib/i18n';
  import { langHref } from '../lib/paths';

  interface Props {
    lang: Lang;
    /** Réglages à envoyer (ceux de la fiche, ou modifiés). */
    params: Params;
    /** Valeurs neutres de toute la façade (schéma du Messenger). */
    neutral: Params;
    /** Tempo de la grille de la fiche, envoyé s'il existe. */
    tempo?: number;
    /** Grille de la fiche (partie choisie), jouée par le Messenger : absente pour une fiche sans grille. */
    grid?: { steps: SheetStep[]; stepSeconds: number; gate: number; rides: RidePath[] };
    /** Appelé quand le Messenger se met à jouer : la carte coupe son propre son (un seul son à la fois). */
    onplay?: () => void;
  }
  let { lang, params, neutral, tempo, grid, onplay }: Props = $props();
  let stopGrid: (() => void) | null = null;
  let looping = $state(false);

  let open = $state(false);
  let channel = $state(1);
  let outputs = $state.raw<MIDIOutput[]>([]);
  let chosen = $state('');
  let status = $state('');
  let busy = $state(false);

  const ui = {
    send: { fr: 'Envoyer au Messenger', en: 'Send to the Messenger' },
    go: { fr: 'Envoyer les réglages', en: 'Send the settings' },
    channel: { fr: 'Canal MIDI', en: 'MIDI channel' },
    device: { fr: 'Appareil', en: 'Device' },
    unsupported: {
      fr: 'Ce navigateur ne parle pas aux appareils MIDI. Ouvre la page dans Chrome (Android ou ordinateur) ; Safari et l’iPhone ne le permettent pas.',
      en: 'This browser cannot talk to MIDI devices. Open the page in Chrome (Android or desktop); Safari and the iPhone do not allow it.',
    },
    denied: { fr: 'Accès MIDI refusé par le navigateur.', en: 'MIDI access refused by the browser.' },
    none: {
      fr: 'Aucun synthé trouvé. Branche le Messenger en USB (câble USB-C qui transmet les données), allume-le, puis réessaie.',
      en: 'No synth found. Plug the Messenger in over USB (a USB-C data cable), switch it on, then try again.',
    },
    sent: (count: number, name: string, lang: Lang): string =>
      lang === 'fr' ? `${count} messages envoyés à ${name}.` : `${count} messages sent to ${name}.`,
    play: { fr: 'Jouer la grille sur le Messenger', en: 'Play the grid on the Messenger' },
    stop: { fr: 'Arrêter le Messenger', en: 'Stop the Messenger' },
    playing: {
      fr: 'Le Messenger joue la grille en boucle, avec son propre son. Tourne ses potards pendant ce temps.',
      en: 'The Messenger loops the grid with its own sound. Turn its knobs meanwhile.',
    },
    guide: { fr: 'Branchement pas à pas et test.', en: 'Step-by-step connection and test.' },
    how: {
      fr: 'Le Messenger doit écouter le MIDI par l’USB, sur le canal choisi. Non transmis : les réglages SETTINGS de la fiche (Glide Config…) et les modulations ; à faire à la main. La grille, elle, se joue avec le bouton du dessous.',
      en: 'The Messenger must listen to MIDI over USB, on the chosen channel. Not sent: the sheet’s SETTINGS (Glide Config…) and the modulations; set them by hand. The grid plays with the button below.',
    },
  };

  /** Ouvre le volet et cherche les sorties MIDI (le navigateur demande l'autorisation la première fois). */
  async function toggle(): Promise<void> {
    open = !open;
    if (!open) return;
    channel = savedChannel();
    await scan();
  }

  async function scan(): Promise<void> {
    status = '';
    if (!midiSupported()) {
      status = ui.unsupported[lang];
      return;
    }
    try {
      outputs = await midiOutputs();
    } catch {
      status = ui.denied[lang];
      return;
    }
    chosen = preferredOutput(outputs, 'messenger')?.id ?? '';
    if (!outputs.length) status = ui.none[lang];
  }

  function step(delta: number): void {
    channel = Math.min(16, Math.max(1, channel + delta));
    saveChannel(channel);
  }

  async function send(): Promise<MIDIOutput | undefined> {
    if (!outputs.length) await scan();
    const output = outputs.find((item) => item.id === chosen) ?? outputs[0];
    if (!output) return undefined;
    busy = true;
    const messages = messengerMessages(fullParams(neutral, $state.snapshot(params) as Params), tempo);
    const duration = sendControlChanges(output, messages, channel);
    status = ui.sent(messages.length, output.name ?? 'MIDI', lang);
    setTimeout(() => (busy = false), duration);
    return output;
  }

  /** Règle le Messenger, puis lui fait jouer la grille en boucle (notes et potards « à la main »). */
  async function playGrid(): Promise<void> {
    if (stopGrid) {
      stopGrid();
      stopGrid = null;
      looping = false;
      return;
    }
    if (!grid) return;
    const output = await send();
    if (!output) return;
    onplay?.();
    const { events, loop } = gridEvents(grid.steps, grid.stepSeconds, grid.gate, grid.rides);
    // Départ après la façade (2 ms par message) : la première note sonne avec le bon réglage.
    const delay = 0.3;
    stopGrid = sendTimeline(output, events.map((event) => ({ ...event, at: event.at + delay })), channel, () => {}, loop);
    looping = true;
    status = ui.playing[lang];
  }

  onDestroy(() => stopGrid?.());
</script>

<!-- data-live="off" : ouvre le volet MIDI, ne change pas le son du site. -->
<button class="toggle-pill" data-live="off" aria-pressed={open} aria-expanded={open} onclick={toggle}>
  <Icon name="outbound" size={16} stroke={2} />{ui.send[lang]}
</button>
{#if open}
  <div class="send-synth">
    {#if outputs.length > 1}
      <div class="send-synth__row" role="group" aria-label={ui.device[lang]}>
        {#each outputs as output (output.id)}
          <button class="toggle-pill" aria-pressed={chosen === output.id} onclick={() => (chosen = output.id)}>{output.name}</button>
        {/each}
      </div>
    {/if}
    <div class="send-synth__row">
      <span class="send-synth__label">{ui.channel[lang]}</span>
      <button class="toggle-pill send-synth__step" aria-label="−1" disabled={channel <= 1} onclick={() => step(-1)}><Icon name="minus" size={16} stroke={2} /></button>
      <span class="send-synth__value">{channel}</span>
      <button class="toggle-pill send-synth__step" aria-label="+1" disabled={channel >= 16} onclick={() => step(1)}><Icon name="plus" size={16} stroke={2} /></button>
    </div>
    <button class="cta cta--accent" disabled={busy || !midiSupported()} onclick={send}>
      <Icon name="outbound" size={18} stroke={2} />{ui.go[lang]}
    </button>
    {#if grid}
      <button class="toggle-pill send-synth__play" aria-pressed={looping} disabled={!midiSupported()} onclick={playGrid}>
        <Icon name={looping ? 'close' : 'play'} size={16} stroke={2} />{looping ? ui.stop[lang] : ui.play[lang]}
      </button>
    {/if}
    {#if status}<p class="send-synth__status" role="status">{status}</p>{/if}
    <p class="hint"><Icon name="alert" size={16} stroke={2} /><span>{ui.how[lang]} <a href={langHref(lang, 'connect/')}>{ui.guide[lang]}</a></span></p>
  </div>
{/if}

<style>
  .send-synth {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-3);
  }
  .send-synth__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .send-synth__label {
    color: var(--muted);
    margin-right: auto;
  }
  .send-synth__step {
    padding: 0 var(--space-3);
  }
  .send-synth__value {
    min-width: 2ch;
    text-align: center;
    font-family: var(--font-mono);
  }
  .send-synth__play {
    justify-content: center;
  }
  .send-synth__status {
    margin: 0;
    color: var(--ink);
  }
</style>
