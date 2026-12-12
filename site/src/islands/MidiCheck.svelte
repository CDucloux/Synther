<script lang="ts">
  // Test de la liaison MIDI avec le Messenger, dans les deux sens : le site voit-il le synthé (entrée et
  // sortie), le synthé joue-t-il la note envoyée, et que dit le synthé quand on joue ou tourne un potard
  // (messages décodés avec le nom du panneau, canal détecté). Aucun son joué par le navigateur.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { incomingDecoder, type Incoming } from '../lib/messenger-midi';
  import { midiAccess, midiInputs, midiOutputs, midiSupported, preferredOutput, saveChannel, savedChannel, sendTestNote } from '../lib/midi-out';
  import { LABELS } from '../lib/sheet-panel';
  import { fullName } from '../lib/music';
  import type { Lang } from '../lib/i18n';

  let { lang }: { lang: Lang } = $props();

  let started = $state(false);
  let error = $state('');
  let output = $state.raw<MIDIOutput | null>(null);
  let input = $state.raw<MIDIInput | null>(null);
  let channel = $state(1);
  let log = $state<(Incoming & { id: number })[]>([]);
  let heard = $state<number | null>(null);
  let sent = $state(false);
  let counter = 0;

  const ui = {
    start: { fr: 'Tester la liaison', en: 'Test the connection' },
    out: { fr: 'Site → Messenger', en: 'Site → Messenger' },
    in: { fr: 'Messenger → site', en: 'Messenger → site' },
    missing: { fr: 'non trouvé', en: 'not found' },
    channel: { fr: 'Canal MIDI', en: 'MIDI channel' },
    note: { fr: 'Jouer une note de test', en: 'Play a test note' },
    noteDone: {
      fr: 'Un Do3 (do du milieu) vient de partir : tu dois l’entendre sur le Messenger. Rien ? Vérifie MIDI In (étape 4) et le canal (étape 6).',
      en: 'A C4 (middle C) was just sent: you should hear it on the Messenger. Nothing? Check MIDI In (step 4) and the channel (step 6).',
    },
    listen: {
      fr: 'Joue une touche ou tourne un potard du Messenger : chaque message reçu s’affiche ici.',
      en: 'Play a key or turn a knob on the Messenger: each message received shows up here.',
    },
    silent: {
      fr: 'Rien reçu pour l’instant. Si rien n’arrive, vérifie MIDI Out (étape 4) et, pour les potards, l’étape 7.',
      en: 'Nothing received yet. If nothing comes, check MIDI Out (step 4) and, for the knobs, step 7.',
    },
    mismatch: (other: number, lang: Lang): string =>
      lang === 'fr'
        ? `Le Messenger parle sur le canal ${other} : mets le site sur ${other}, ou le Messenger sur ${channel} (étape 6).`
        : `The Messenger talks on channel ${other}: set the site to ${other}, or the Messenger to ${channel} (step 6).`,
    match: { fr: 'Même canal des deux côtés : tout est bon.', en: 'Same channel on both sides: all good.' },
    unsupported: {
      fr: 'Ce navigateur ne parle pas aux appareils MIDI : ouvre la page dans Chrome (Android ou ordinateur).',
      en: 'This browser cannot talk to MIDI devices: open the page in Chrome (Android or desktop).',
    },
    denied: { fr: 'Accès MIDI refusé : autorise-le dans les réglages du site (cadenas à gauche de l’adresse).', en: 'MIDI access refused: allow it in the site settings (padlock left of the address).' },
  };

  /** Nom du panneau d'un réglage : « filter.cutoff » → CUTOFF, « aenv.a » → AMP ENVELOPE ATTACK. */
  const labelOf = (path: string): string => {
    const [section, key] = path.split('.');
    const [title, names] = LABELS.messenger[section] ?? ['', {}];
    const name = names[key] ?? path;
    return ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'].includes(name) ? `${title} ${name}` : name;
  };
  const decode = incomingDecoder(labelOf, (midi) => fullName(midi, lang));

  function receive(event: MIDIMessageEvent): void {
    if (!event.data) return;
    // Horloge et messages système (0xF0 et plus) : ignorés.
    if (event.data[0] >= 0xf0) return;
    const message = decode(event.data);
    if (!message) return;
    heard = message.channel;
    counter += 1;
    // Un potard tourné envoie MSB puis LSB : on remplace la ligne du même réglage qui vient d'arriver.
    const rest = log[0]?.label === message.label ? log.slice(1) : log;
    log = [{ ...message, id: counter }, ...rest].slice(0, 8);
  }

  async function scan(): Promise<void> {
    const [outputs, inputs] = await Promise.all([midiOutputs(), midiInputs()]);
    output = preferredOutput(outputs, 'messenger') ?? null;
    const next = preferredOutput(inputs, 'messenger') ?? null;
    if (next !== input) {
      if (input) input.onmidimessage = null;
      input = next;
      if (input) input.onmidimessage = receive;
    }
  }

  async function start(): Promise<void> {
    error = '';
    if (!midiSupported()) {
      error = ui.unsupported[lang];
      return;
    }
    channel = savedChannel();
    try {
      const access = await midiAccess();
      // Synthé branché ou débranché pendant le test : on refait la liste.
      access.onstatechange = () => void scan();
      await scan();
      started = true;
    } catch {
      error = ui.denied[lang];
    }
  }

  function step(delta: number): void {
    channel = Math.min(16, Math.max(1, channel + delta));
    saveChannel(channel);
  }

  function testNote(): void {
    if (!output) return;
    sendTestNote(output, channel);
    sent = true;
  }

  onDestroy(() => {
    if (input) input.onmidimessage = null;
  });
</script>

<section class="data-card check">
  <header class="data-card__head">
    <span class="chip-icon"><Icon name="loop" size={17} stroke={1.9} /></span>
    <span class="data-card__title">{ui.start[lang]}</span>
  </header>
  {#if !started}
    <button class="cta cta--accent" onclick={start}><Icon name="outbound" size={18} stroke={2} />{ui.start[lang]}</button>
    {#if error}<p class="check__warn" role="status">{error}</p>{/if}
  {:else}
    <ul class="check__ports">
      <li class:check__ok={output}>
        <Icon name={output ? 'check' : 'close'} size={16} stroke={2.2} /><span>{ui.out[lang]}</span><span class="mono">{output?.name ?? ui.missing[lang]}</span>
      </li>
      <li class:check__ok={input}>
        <Icon name={input ? 'check' : 'close'} size={16} stroke={2.2} /><span>{ui.in[lang]}</span><span class="mono">{input?.name ?? ui.missing[lang]}</span>
      </li>
    </ul>
    <div class="check__row">
      <span class="check__label">{ui.channel[lang]}</span>
      <button class="toggle-pill" aria-label="−1" disabled={channel <= 1} onclick={() => step(-1)}><Icon name="minus" size={16} stroke={2} /></button>
      <span class="mono check__value">{channel}</span>
      <button class="toggle-pill" aria-label="+1" disabled={channel >= 16} onclick={() => step(1)}><Icon name="plus" size={16} stroke={2} /></button>
    </div>
    <button class="cta cta--accent" disabled={!output} onclick={testNote}><Icon name="note" size={18} stroke={2} />{ui.note[lang]}</button>
    {#if sent}<p class="check__text">{ui.noteDone[lang]}</p>{/if}
    <p class="check__text">{ui.listen[lang]}</p>
    {#if heard !== null}
      <p class:check__warn={heard !== channel} class:check__good={heard === channel} role="status">
        {heard === channel ? ui.match[lang] : ui.mismatch(heard, lang)}
      </p>
    {/if}
    {#if log.length}
      <ol class="check__log" aria-live="polite">
        {#each log as item (item.id)}
          <li><span class="mono check__ch">{item.channel}</span><span>{item.label}</span><span class="mono">{item.value}</span></li>
        {/each}
      </ol>
    {:else}
      <p class="check__muted">{ui.silent[lang]}</p>
    {/if}
  {/if}
</section>

<style>
  .check {
    display: grid;
    gap: var(--space-3);
  }
  .check__ports,
  .check__log {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-2);
  }
  .check__ports li,
  .check__log li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-2);
    color: var(--muted);
    transition: color var(--dur-base) var(--ease-out);
  }
  .check__ports .check__ok {
    color: var(--ink);
  }
  .check__log li {
    color: var(--ink);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    animation: check-in var(--dur-base) var(--ease-out);
  }
  .check__ch {
    color: var(--muted);
  }
  .check__row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .check__label {
    color: var(--muted);
    margin-right: auto;
  }
  .check__value {
    min-width: 2ch;
    text-align: center;
  }
  .check__text,
  .check__muted,
  .check__warn,
  .check__good {
    margin: 0;
  }
  .check__muted {
    color: var(--muted);
  }
  .check__warn {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--warning-line);
    border-radius: var(--radius-md);
  }
  .check__good {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--accent-line);
    border-radius: var(--radius-md);
  }
  @keyframes check-in {
    from {
      opacity: 0;
    }
  }
</style>
