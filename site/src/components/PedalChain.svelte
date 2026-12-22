<script lang="ts">
  // Chaîne du son d'un morceau, sous sa tablature : basse, pédales en série, amplis en parallèle, prise de son.
  // Câble vert = le signal passe. Toucher un appareil l'ouvre en grand ; son interrupteur agit tout de suite.
  import Icon from './Icon.svelte';
  import Knob from './Knob.svelte';
  import GearFace from './gear/GearFace.svelte';
  import GearStack from './gear/GearStack.svelte';
  import type { Lang } from '../lib/i18n';
  import { GEAR, type GearControl } from '../lib/rig-gear';
  import { rigDefaults, type Rig, type RigSettings } from '../lib/rigs';

  interface Props {
    lang: Lang;
    rig: Rig;
    settings: RigSettings;
    onchange: (settings: RigSettings) => void;
  }
  let { lang, rig, settings, onchange }: Props = $props();

  const uid = $props.id();
  let open = $state<string | null>(null);
  const device = $derived([...rig.pedals, ...rig.amps].find((item) => item.id === open));
  const changed = $derived(JSON.stringify(settings) !== JSON.stringify(rigDefaults(rig)));

  const ui = {
    title: { fr: 'Chaîne du son', en: 'Signal chain' },
    hint: { fr: 'Touche un appareil pour l’ouvrir et le régler.', en: 'Tap a unit to open it and set it.' },
    reset: { fr: 'Revenir au son du morceau', en: 'Back to the song’s sound' },
    always: { fr: 'Toujours allumé', en: 'Always on' },
    documented: { fr: 'Documenté', en: 'Documented' },
    likely: { fr: 'Probable', en: 'Likely' },
    ours: { fr: 'Potards réglés par nous', en: 'Knobs set by us' },
    bass: { fr: 'Basse', en: 'Bass' },
    on: { fr: 'Allumé', en: 'On' },
    off: { fr: 'Éteint', en: 'Off' },
  };

  function press(id: string): void {
    onchange({ ...settings, [id]: { ...settings[id], on: !settings[id].on } });
  }
  function turn(id: string, knob: string, value: number): void {
    onchange({ ...settings, [id]: { ...settings[id], knobs: { ...settings[id].knobs, [knob]: value } } });
  }
  function show(id: string): void {
    open = open === id ? null : id;
  }
  function reading(control: GearControl, value: number): string {
    const text = control.steps ? control.steps[value] : value.toFixed(1);
    return lang === 'fr' ? text.replace('.', ',') : text;
  }
</script>

{#snippet power(id: string, name: string)}
  <button class="toggle-pill seg__item chain__power" aria-pressed={settings[id].on} aria-label={name} onclick={() => press(id)}>
    {(settings[id].on ? ui.on : ui.off)[lang]}
  </button>
{/snippet}

<div class="chain">
  <div class="chain__head">
    <span>{ui.title[lang]}</span>
    {#if changed}<button class="chain__reset" data-ripple onclick={() => onchange(rigDefaults(rig))}>{ui.reset[lang]}</button>{/if}
  </div>

  <div class="chain__scroll">
    <div class="chain__row">
      <button class="unit unit--end" data-ripple aria-expanded={open === 'source'} onclick={() => show('source')}>
        <Icon name="bass" size={26} stroke={1.6} />
        <span>{ui.bass[lang]}</span>
      </button>
      {#each rig.pedals as pedal (pedal.id)}
        {@const lit = settings[pedal.id].on}
        <span class="wire"></span>
        <div class="pedal">
          <svg class="bypass" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={lit ? 'M0 50 H100' : 'M0 50 V3 H100 V50'} />
          </svg>
          <button class="unit" class:unit--off={!lit} class:unit--likely={pedal.proof === 'likely'} data-ripple aria-expanded={open === pedal.id} aria-label={GEAR[pedal.gear].name} onclick={() => show(pedal.id)}>
            <GearFace gear={pedal.gear} on={lit} knobs={settings[pedal.id].knobs} />
          </button>
          {@render power(pedal.id, pedal.title[lang])}
        </div>
      {/each}
      <span class="wire"></span>
      <div class="lanes">
        {#each rig.amps as amp (amp.id)}
          {@const lit = settings[amp.id].on}
          <div class="lane" class:lane--off={!lit}>
            <button class="unit unit--amp" class:unit--off={!lit} data-ripple aria-expanded={open === amp.id} aria-label={`${amp.title[lang]}, ${GEAR[amp.gear].name}`} onclick={() => show(amp.id)}>
              <span class="stack"><GearStack on={lit} /></span>
            </button>
            <span class="lane__text">
              <strong>{amp.title[lang]}</strong>
              {#if amp.always}<small>{ui.always[lang]}</small>{:else}{@render power(amp.id, amp.title[lang])}{/if}
            </span>
          </div>
        {/each}
      </div>
      <span class="wire"></span>
      <button class="unit unit--end" data-ripple aria-expanded={open === 'capture'} onclick={() => show('capture')}>
        <Icon name="headphones" size={26} stroke={1.6} />
        <span>{rig.capture.title[lang]}</span>
      </button>
    </div>
  </div>

  {#if device}
    {@const state = settings[device.id]}
    <div class="detail">
      <div class="detail__head">
        <strong>{device.title[lang]} · {GEAR[device.gear].name}</strong>
        <span class="proof" class:proof--likely={device.proof === 'likely'}>{ui[device.proof][lang]}</span>
      </div>
      <div class="detail__face" class:detail__face--pedal={device.gear === 'guvnor'}>
        <GearFace gear={device.gear} on={state.on} knobs={state.knobs} onknob={(knob, value) => turn(device.id, knob, value)} />
      </div>
      <div class="knobs">
        {#each GEAR[device.gear].controls as control (`${device.id}-${control.id}`)}
          <Knob
            id={`${uid}-${device.id}-${control.id}`}
            label={control.label}
            value={state.knobs[control.id]}
            text={reading(control, state.knobs[control.id])}
            max={control.steps ? control.steps.length - 1 : 10}
            step={control.steps ? 1 : 0.1}
            oninput={(value) => turn(device.id, control.id, Math.round(value * 10) / 10)}
          />
        {/each}
      </div>
      <p>{device.note[lang]} <span class="ours">{ui.ours[lang]}.</span></p>
    </div>
  {:else if open === 'source' || open === 'capture'}
    <div class="detail">
      <strong>{open === 'source' ? rig.source.title : rig.capture.title[lang]}</strong>
      <p>{(open === 'source' ? rig.source.note : rig.capture.note)[lang]}</p>
    </div>
  {:else}
    <p class="chain__hint">{ui.hint[lang]}</p>
  {/if}
</div>

<style>
  .chain {
    margin-top: var(--space-3);
    padding-top: var(--space-3);
    border-top: 1px solid var(--border);
  }
  .chain__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--tap-min);
    font-weight: 600;
  }
  .chain__reset {
    position: relative;
    overflow: hidden;
    min-height: var(--tap-min);
    padding: 0 var(--space-2);
    border-radius: var(--radius-sm);
    color: var(--accent);
    font-size: 13px;
    font-weight: 600;
  }
  .chain__scroll {
    margin: 0 -14px;
    padding: 0 14px;
    overflow-x: auto;
  }
  .chain__row {
    display: flex;
    align-items: center;
    width: max-content;
    min-width: 100%;
    padding: var(--space-2) 0;
  }
  .wire {
    flex: 1 0 8px;
    height: 3px;
    background: var(--signal);
  }
  .unit {
    position: relative;
    display: block;
    overflow: hidden;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: var(--surface-1);
    color: var(--ink-2);
  }
  .unit[aria-expanded='true'] {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .unit--off :global(svg) {
    opacity: 0.55;
  }
  .unit--likely {
    border: 1.5px dashed var(--muted);
    padding: 3px;
  }
  .unit--end {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-1);
    width: 48px;
    min-height: 72px;
    padding: var(--space-1);
    border: 1px solid var(--border);
    background: var(--surface-2);
    font-size: 11px;
    line-height: 1.2;
    text-align: center;
  }
  .pedal {
    position: relative;
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    width: 92px;
    padding: 0 6px;
  }
  .pedal .unit {
    width: 80px;
  }
  .pedal::before {
    content: '';
    height: 44px;
  }
  /* Pédale éteinte : le câble passe au-dessus d'elle ; allumée : il y entre et en ressort. */
  .bypass {
    position: absolute;
    inset: 24px 0 24px 0;
    width: 100%;
    height: calc(100% - 48px);
  }
  .bypass path {
    fill: none;
    stroke: var(--signal);
    stroke-width: 3;
    vector-effect: non-scaling-stroke;
  }
  .chain__power {
    padding: 0 var(--space-2);
    justify-content: center;
    font-size: 12px;
  }
  .lanes {
    display: grid;
  }
  /* Chaque voie porte sa moitié de fourche : le câble se partage à gauche et se rejoint à droite. */
  .lane {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: var(--space-1) 14px;
  }
  .lane::before,
  .lane::after {
    content: '';
    position: absolute;
    width: 12px;
    border: 3px solid var(--signal);
    transition: border-color var(--dur-fast) var(--ease-out);
  }
  .lane::before {
    left: 0;
    border-right: 0;
  }
  .lane::after {
    right: 0;
    border-left: 0;
  }
  .lane:first-child::before,
  .lane:first-child::after {
    top: 50%;
    bottom: -1.5px;
    border-bottom: 0;
  }
  .lane:last-child::before,
  .lane:last-child::after {
    top: -1.5px;
    bottom: 50%;
    border-top: 0;
  }
  .lane--off::before,
  .lane--off::after {
    border-color: var(--surface-2);
  }
  .unit--amp {
    padding: 2px;
  }
  .stack {
    display: block;
    width: 46px;
  }
  .lane__text {
    display: grid;
    gap: var(--space-1);
    width: 68px;
    font-size: 13px;
    line-height: 1.25;
  }
  .lane__text small {
    color: var(--muted);
    font-size: 11px;
  }
  .detail {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }
  .detail__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .proof {
    flex: none;
    padding: 3px 9px;
    border: 1px solid var(--accent-line);
    border-radius: var(--radius-pill);
    background: var(--hint-bg);
    color: var(--hint-ink);
    font-size: 12px;
    font-weight: 600;
  }
  .proof--likely {
    border: 1px dashed var(--muted);
    background: none;
    color: var(--muted);
  }
  .detail__face--pedal {
    width: 230px;
    margin: 0 auto;
  }
  .detail p,
  .chain__hint {
    margin: 0;
    color: var(--muted);
    font-size: 14px;
  }
</style>
