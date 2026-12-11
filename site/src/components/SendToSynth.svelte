<script lang="ts">
  // « Envoyer au Messenger » : règle le synthé branché en USB comme la façade de la carte (réglages de la
  // fiche, ou ceux modifiés avec « Modifier le son »), par messages MIDI (CC du manuel, p. 35-37).
  // Ne joue aucun son : la règle « un seul son à la fois » ne le concerne pas.
  import Icon from './Icon.svelte';
  import { fullParams, messengerMessages } from '../lib/messenger-midi';
  import { midiOutputs, midiSupported, preferredOutput, sendControlChanges } from '../lib/midi-out';
  import type { Params } from '../lib/sheet-sound';
  import type { Lang } from '../lib/i18n';

  interface Props {
    lang: Lang;
    /** Réglages à envoyer (ceux de la fiche, ou modifiés). */
    params: Params;
    /** Valeurs neutres de toute la façade (schéma du Messenger). */
    neutral: Params;
    /** Tempo de la grille de la fiche, envoyé s'il existe. */
    tempo?: number;
  }
  let { lang, params, neutral, tempo }: Props = $props();

  const CHANNEL_KEY = 'synther:midi-channel';
  const readChannel = (): number => {
    try {
      const saved = Number(localStorage.getItem(CHANNEL_KEY));
      return saved >= 1 && saved <= 16 ? saved : 1;
    } catch {
      return 1;
    }
  };

  let open = $state(false);
  let channel = $state(1);
  let outputs = $state<MIDIOutput[]>([]);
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
    how: {
      fr: 'Le Messenger doit écouter le MIDI par l’USB (CONFIG, MIDI In : USB, manuel p. 31) sur le canal choisi (SETTINGS 15, p. 29). Non transmis : les réglages SETTINGS de la fiche (Glide Config…), les notes de la grille et les modulations ; à faire à la main.',
      en: 'The Messenger must listen to MIDI over USB (CONFIG, MIDI In: USB, manual p. 31) on the chosen channel (SETTINGS 15, p. 29). Not sent: the sheet’s SETTINGS (Glide Config…), the grid’s notes and the modulations; set them by hand.',
    },
  };

  /** Ouvre le volet et cherche les sorties MIDI (le navigateur demande l'autorisation la première fois). */
  async function toggle(): Promise<void> {
    open = !open;
    if (!open) return;
    channel = readChannel();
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
    try {
      localStorage.setItem(CHANNEL_KEY, String(channel));
    } catch {
      // Stockage indisponible : le canal vaut pour cette page seulement.
    }
  }

  async function send(): Promise<void> {
    if (!outputs.length) await scan();
    const output = outputs.find((item) => item.id === chosen) ?? outputs[0];
    if (!output) return;
    busy = true;
    const messages = messengerMessages(fullParams(neutral, $state.snapshot(params) as Params), tempo);
    const duration = sendControlChanges(output, messages, channel);
    status = ui.sent(messages.length, output.name ?? 'MIDI', lang);
    setTimeout(() => (busy = false), duration);
  }
</script>

<button class="toggle-pill" aria-pressed={open} aria-expanded={open} onclick={toggle}>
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
    {#if status}<p class="send-synth__status" role="status">{status}</p>{/if}
    <p class="hint"><Icon name="alert" size={16} stroke={2} /><span>{ui.how[lang]}</span></p>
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
  .send-synth__status {
    margin: 0;
    color: var(--ink);
  }
</style>
