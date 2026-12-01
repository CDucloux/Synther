<script lang="ts" module>
  /** Icônes au trait (Console nuit) : 24 × 24, couleur héritée du texte. */
  export const icons = {
    drum: ['M4 8c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z', 'M4 8v8c0 1.7 3.6 3 8 3s8-1.3 8-3V8'],
    noise: ['M3 12h2l1-5 2 10 2-12 2 14 2-9 2 6 1-4h4'],
    map: ['M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z', 'M9 4v14M15 6v14'],
    back: ['M19 12H5M11 6l-6 6 6 6'],
    close: ['M6 6l12 12M18 6 6 18'],
    arrow: ['M5 12h14M13 6l6 6-6 6'],
    chevron: ['m9 6 6 6-6 6'],
    chevronDown: ['m6 9 6 6 6-6'],
    check: ['M20 6 9 17l-5-5'],
    home: ['M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
    wave: ['M2 12c2.5-6 5-6 7.5 0s5 6 7.5 0 3.5-4 5-2'],
    note: ['M9 18V5l12-2v13', 'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
    // Basse électrique inclinée : corps à deux cornes, manche, tête, chevalet.
    bass: [
      'M8.87 13.64 C9.35 12.53 8.55 11.42 7.49 11.63 C6.64 11.84 6.43 12.90 5.37 13.33 C4.15 13.80 2.83 15.02 2.61 16.72 C2.45 18.36 5.64 21.55 7.28 21.39 C8.98 21.17 10.14 19.80 10.62 18.58 C10.99 17.67 12.27 17.46 13.11 16.40 C13.75 15.55 13.01 14.39 11.95 14.81 C11.26 15.08 10.67 15.24 10.36 15.13',
      'M9.61 14.39L17.83 6.17',
      'M17.83 6.17L19.37 3.78L20.96 4.73L18.79 7.12',
      'M4.52 17.36L6.64 19.48',
    ],
    clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
    octave: ['M4 20h4v-5h4v-5h4V5h4'],
    harmonics: ['M5 20V4M10 20V9M15 20v-7M20 20v-4'],
    saw: ['M3 17 9 7v10l6-10v10l6-10'],
    square: ['M3 17V7h6v10h6V7h6'],
    pulse: ['M3 17V7h3v10h12V7h3'],
    detune: ['M2 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0', 'M4 12c2.2-3 4.4-3 6.6 0s4.4 3 6.6 0'],
    headphones: ['M3 18v-6a9 9 0 0 1 18 0v6', 'M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z'],
    book: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z', 'M4 21a2 2 0 0 1 2-2h13'],
    bookOpen: [
      'M12 7v13',
      'M3 5.5A1.5 1.5 0 0 1 4.5 4H9a3 3 0 0 1 3 3 3 3 0 0 1 3-3h4.5A1.5 1.5 0 0 1 21 5.5v11a1.5 1.5 0 0 1-1.5 1.5H15a3 3 0 0 0-3 3 3 3 0 0 0-3-3H4.5A1.5 1.5 0 0 1 3 16.5z',
    ],
    article: ['M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z', 'M14 3v6h6M8 13h8M8 17h5'],
    paper: ['M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z', 'M14 3v6h6', 'M12 12l1.2 2.5 2.8.4-2 2 .5 2.7-2.5-1.3-2.5 1.3.5-2.7-2-2 2.8-.4z'],
    manual: ['M5 7h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z', 'M7 11v3M12 11v3M17 11v3'],
    score: ['M4 6h16M4 10h16M4 14h16M4 18h16', 'M9 18V8l7-2v10'],
    globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z'],
    outbound: ['M7 17 17 7M8 7h9v9'],
    bulb: ['M9 18h6M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'],
    alert: ['M12 3 2 20h20z', 'M12 10v4M12 17h.01'],
    knob: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 12 8 7'],
    bookmark: ['M6 3h12v18l-6-4-6 4z'],
    list: ['M9 6h11M9 12h11M9 18h11', 'M4 6h.01M4 12h.01M4 18h.01'],
    table: ['M3 5h18v14H3z', 'M3 10h18M9 10v9'],
    question: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01'],
    keys: ['M3 5h18v14H3z', 'M8 5v9M13 5v9M18 5v9M6 14h4M11 14h4M16 14h4'],
    sharp: ['M10 4 8 20M16 4l-2 16M5 9h15M4 15h15'],
    tuning: ['M9 3v8a3 3 0 0 0 6 0V3', 'M12 14v7'],
    mute: ['M11 5 6 9H3v6h3l5 4V5z', 'M22 9l-6 6M16 9l6 6'],
    filter: ['M3 9h8c3 0 4 1.5 5 4.5S18 20 21 20', 'M3 4v16h18'],
    envelope: ['M3 20 7 5l4 7h6l4 8', 'M3 20h18'],
    stack: ['M12 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
    stairs: ['M3 20h4v-3h4v-3h4v-3h4V8h2', 'M3 20h18'],
    mixer: ['M6 4v16M12 4v16M18 4v16', 'M4 9h4M10 15h4M16 7h4'],
    loop: ['M17 2l4 4-4 4', 'M3 11V9a3 3 0 0 1 3-3h15', 'M7 22l-4-4 4-4', 'M21 13v2a3 3 0 0 1-3 3H3'],
    metronome: ['M7 21h10L14 4h-4z', 'M12 15l6-9', 'M9 17h6'],
    minus: ['M5 12h14'],
    plus: ['M12 5v14', 'M5 12h14'],
    lock: ['M6 11h12v10H6z', 'M8 11V8a4 4 0 0 1 8 0v3'],
    external: ['M14 4h6v6M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  } as const;

  export type IconName = keyof typeof icons;
</script>

<script lang="ts">
  interface Props {
    name: IconName;
    size?: number;
    stroke?: number;
  }
  let { name, size = 22, stroke = 1.8 }: Props = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each icons[name] as path (path)}
    <path d={path} />
  {/each}
</svg>
