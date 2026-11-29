<script lang="ts">
  // Labo oscillateur : forme d'onde, hauteur, oscilloscope, harmoniques, écoute.
  import { onDestroy } from 'svelte';
  import PlayIcon from '../components/PlayIcon.svelte';
  import { startVoice, type Voice } from '../lib/audio';
  import { t, type Lang } from '../lib/i18n';
  import { harmonicAmplitudes, noteName, wavePath, waveTypes, type WaveType } from '../lib/waves';

  let { lang }: { lang: Lang } = $props();

  const labels: Record<WaveType, Record<Lang, string>> = {
    sine: { fr: 'Sinus', en: 'Sine' },
    triangle: { fr: 'Triangle', en: 'Triangle' },
    square: { fr: 'Carré', en: 'Square' },
    sawtooth: { fr: 'Scie', en: 'Saw' },
  };
  const hints: Record<WaveType, Record<Lang, string>> = {
    sine: {
      fr: 'Le sinus n’a qu’une composante : la fondamentale. Son doux, sans harmoniques.',
      en: 'The sine has a single component: the fundamental. A soft sound with no harmonics.',
    },
    triangle: {
      fr: 'Le triangle ne garde que les harmoniques impaires, et elles s’éteignent vite : son doux, un peu creux.',
      en: 'The triangle only keeps the odd harmonics, and they fade fast: soft, slightly hollow.',
    },
    square: {
      fr: 'Le carré ne garde que les harmoniques impaires (1, 3, 5…) : son creux, nasillard.',
      en: 'The square only keeps the odd harmonics (1, 3, 5…): hollow and nasal.',
    },
    sawtooth: {
      fr: 'La dent de scie contient toutes les harmoniques : son riche et brillant, idéal à filtrer.',
      en: 'The sawtooth has every harmonic: rich and bright, perfect for filtering.',
    },
  };
  const ui = {
    shape: { fr: 'Forme d’onde', en: 'Waveform' },
    harmonics: { fr: 'Harmoniques', en: 'Harmonics' },
    pitch: { fr: 'Hauteur', en: 'Pitch' },
  };

  let wave = $state<WaveType>('sawtooth');
  /** Position du curseur, 0 à 100 : 55 Hz à 880 Hz, 25 crans par octave. */
  let position = $state(25);
  let playing = $state(false);
  let voice: Voice | null = null;

  const freq = $derived(55 * Math.pow(2, position / 25));
  const hz = $derived(Math.round(freq));
  const path = $derived(wavePath(wave, freq / 55, 318, 110));
  const bars = $derived(harmonicAmplitudes(wave, 12));

  function setWave(next: WaveType): void {
    wave = next;
    voice?.setWave(next);
  }

  function setPosition(event: Event): void {
    position = Number((event.currentTarget as HTMLInputElement).value);
    voice?.setFreq(55 * Math.pow(2, position / 25));
  }

  function toggle(): void {
    if (playing) {
      voice?.stop();
      voice = null;
      playing = false;
    } else {
      voice = startVoice({ wave, freq });
      playing = voice !== null;
    }
  }

  onDestroy(() => voice?.stop());
</script>

<section class="card">
  <div class="card__head">
    <span class="card__label">{ui.shape[lang]}</span>
    <span class="readout mono" aria-live="polite">{noteName(freq, lang)} · {hz} Hz</span>
  </div>
  <svg class="scope" viewBox="0 0 318 110" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="55" x2="318" y2="55" stroke="var(--border)" />
    <path d={path} fill="none" stroke="var(--signal)" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
  </svg>
</section>

<section class="card">
  <span class="card__label">{ui.harmonics[lang]}</span>
  <div class="bars" aria-hidden="true">
    {#each bars as amplitude, index (index)}
      <span class="bar" class:bar--on={amplitude > 0} style="height: {Math.max(3, Math.round(amplitude * 78))}px"></span>
    {/each}
  </div>
  <div class="bars__labels" aria-hidden="true">
    {#each bars as _, index (index)}
      <span>{index + 1}</span>
    {/each}
  </div>
</section>

<div
  class="seg seg--large"
  role="group"
  aria-label={ui.shape[lang]}
  style="--seg-count: {waveTypes.length}; --seg-index: {waveTypes.indexOf(wave)}"
>
  <span class="seg__thumb" aria-hidden="true"></span>
  {#each waveTypes as type (type)}
    <button class="seg__item" aria-pressed={type === wave} onclick={() => setWave(type)}>{labels[type][lang]}</button>
  {/each}
</div>

<div class="pitch">
  <div class="pitch__line">
    <label for="pitch" class="card__label">{ui.pitch[lang]}</label>
    <span class="mono">{hz} Hz</span>
  </div>
  <input id="pitch" type="range" min="0" max="100" step="1" value={position} oninput={setPosition} />
</div>

<p class="hint">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4M7 6v12M11 3v18M15 8v8M19 11v2" /></svg>
  <span>{hints[wave][lang]}</span>
</p>

<button class="cta cta--accent push-bottom" onclick={toggle}>
  <PlayIcon {playing} size={18} />
  {playing ? t(lang, 'stop') : t(lang, 'listen')}
</button>
<p class="note">{t(lang, 'soundNote')}</p>

<style>
  .card__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .readout {
    padding: 4px 8px;
    border-radius: 8px;
    background: var(--surface-2);
  }
  .scope {
    width: 100%;
    height: 110px;
    display: block;
  }
  .bars {
    height: 80px;
    display: flex;
    align-items: flex-end;
    gap: 6px;
  }
  .bar {
    flex: 1;
    border-radius: 4px;
    background: var(--border);
    transition:
      height var(--dur-slow) var(--ease-out),
      background-color var(--dur-base) var(--ease-out);
  }
  .bar--on {
    background: var(--signal);
  }
  .bars__labels {
    display: flex;
    gap: 6px;
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 12px;
    color: var(--muted);
  }
  .bars__labels span {
    flex: 1;
    text-align: center;
  }
  .pitch {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pitch__line {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  input[type='range'] {
    width: 100%;
    height: 28px;
    margin: 0;
    accent-color: var(--accent);
  }
  .hint {
    margin: 0;
  }
  .note {
    margin: 0;
    font-size: 12px;
    line-height: 16px;
    color: var(--muted);
    text-align: center;
  }
</style>
