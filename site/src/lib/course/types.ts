// Types du plan du parcours : questions d'oreille, leçons, modules.

import type { Hit } from '../percussion';
import type { Localized } from '../i18n';
import type { WaveType } from '../waves';
import type { PhraseOptions } from '../trigger';
import type { Stages } from '../stages';
import type { VcaSettings } from '../vca';
import type { LfoSettings } from '../lfo';
import type { AmSettings } from '../am';
import type { FmSettings } from '../fm';
import type { AdditiveSettings } from '../additive';
import type { BrassSettings } from '../brass';
import type { PluckSettings } from '../guitar';
import type { PianoSettings } from '../synth-piano';
import type { EnsembleSettings } from '../ensemble';
import type { BowSettings } from '../bow';
import type { ThereminSettings } from '../theremin';
import type { SynthBassSettings } from '../synth-bass';
import type { AcidSettings } from '../acid';
import type { LeadSettings } from '../lead';
import type { SyncSettings } from '../hard-sync';
import type { SampleHoldSettings } from '../sample-hold';
import type { AliasListen } from '../aliasing';
import type { PrioritySettings } from '../priority';
import type { PolySettings } from '../polyphony';
import type { EffectSettings } from '../effects';
import type { ModFxSettings } from '../modfx';
import type { EchoSettings } from '../echo';
import type { ReverbSettings } from '../reverb';
import type { CableSettings } from '../cable';
import type { CompressorSettings } from '../compressor';
import type { DistortionSettings } from '../distortion';
import type { WahSettings } from '../wah';
import type { OctaveSettings } from '../octaver';
import type { SlapSettings } from '../slap';
import type { ArpSettings } from '../arpeggio';
import type { SweepSettings } from '../filter-sweep';
import type { RiserSettings } from '../riser';
import type { WobbleSettings } from '../wobble';
import type { SynthBrassSettings } from '../synth-brass';
import type { PluckStabSettings } from '../pluck';
import type { SupersawSettings } from '../supersaw';
import type { PatchSettings } from '../patch-builder';
import type { KitSettings } from '../drum-kit';
import type { FluteSettings } from '../flute';
import type { EPianoSettings } from '../epiano';
import type { HammondSettings } from '../hammond';
import type { DriveSettings } from '../drive';
import type { WavetableSettings } from '../wavetable';
import type { GranularSettings } from '../granular';
import type { PadSettings } from '../pad';
import type { ChoirSettings } from '../choir';

export interface EarQuestion {
  /** Onde jouée ; sans `options`, c'est aussi la bonne réponse (choix parmi les quatre ondes). */
  wave: WaveType;
  /** Fréquence jouée, en hertz. */
  freq: number;
  /** Impulsion de ce rapport cyclique (0,01 à 0,5) au lieu de `wave`. */
  pulse?: number;
  /** Second oscillateur à `freq + detuneHz` hertz. */
  detuneHz?: number;
  /** Notes jouées l'une après l'autre (fréquences en hertz, à intervalles égaux ; 0 = silence d'un pas), au lieu de `freq` seule. */
  sequence?: number[];
  /** Deuxième voix jouée en même temps que `sequence`, note pour note (0 = silence). */
  lower?: number[];
  /** Part de chaque note de `sequence` tenue (0,9 = lié, 0,3 = piqué). */
  gate?: number;
  /** Clics de métronome répartis sur l'extrait (un par temps). */
  beats?: number;
  /** Coupure du filtre passe-bas, en hertz. */
  cutoff?: number;
  /** Résonance du filtre, de 0 à 1. */
  resonance?: number;
  /** Pente du filtre (nombre de pôles, 6 dB/octave chacun) ; 4 par défaut quand `cutoff` est donné. */
  poles?: 1 | 2 | 3 | 4;
  /** Type de filtre (passe-bas par défaut). */
  mode?: 'lowpass' | 'highpass' | 'bandpass';
  /** Coupure balayée par un LFO : vitesse (Hz) et profondeur (octaves de part et d'autre). */
  sweep?: { rate: number; octaves: number };
  /**
   * Avant / après : la même note deux fois de suite, filtrée par `[premier, second]` nombre de pôles
   * (0 = sans filtre), au cutoff `cutoff`.
   */
  slopes?: [0 | 1 | 2 | 3 | 4, 0 | 1 | 2 | 3 | 4];
  /** Note façonnée par cette enveloppe ADSR, touche lâchée aux deux tiers de l'extrait. */
  envelope?: { attack: number; decay: number; sustain: number; release: number; target: 'amp' | 'cutoff' };
  /** Phrase rapide au clavier mono (`trigger.ts`) : contour, single ou multi-trigger, jeu lié ou non. */
  phrase?: PhraseOptions;
  /** Note de cuivre façonnée par une enveloppe à cinq étapes `[T1, L1, T2, L2, T3, L3, T4]` (`stages.ts`). */
  stages?: Stages;
  /** Scie passée dans un VCA (`vca.ts`) : gain initial (V) et quantité d'enveloppe ; touche lâchée à mi-extrait. */
  vca?: VcaSettings;
  /** Note additive (`additive.ts`) : six sinus, chacun son contour (orgue, corde pincée, aigus qui enflent), souffle. */
  additive?: AdditiveSettings;
  /** Cuivre (`brass.ts`) : la phrase de la carte, ou les notes `notes` (Hz, détachées), avec ces réglages. */
  brass?: BrassSettings & { notes?: number[] };
  /** Corde pincée (`guitar.ts`) : un coup par réglage, l'un après l'autre, sur la corde de sol. */
  pluck?: PluckSettings[];
  /** Piano de synthé (`synth-piano.ts`) : un Do du registre par réglage, l'un après l'autre. */
  synthPiano?: PianoSettings[];
  /** Ensemble de cordes (`ensemble.ts`) : l'accord tenu avec chaque réglage, l'un après l'autre. */
  ensemble?: EnsembleSettings[];
  /** Cordes frottées (`bow.ts`) : trois notes de la phrase avec chaque réglage, l'un après l'autre. */
  bow?: BowSettings[];
  /** Thérémine (`theremin.ts`) : quatre notes de la phrase avec chaque réglage, l'un après l'autre. */
  theremin?: ThereminSettings[];
  /** Basse de synthé (`synth-bass.ts`) : huit notes de la ligne avec chaque réglage, l'un après l'autre. */
  synthBass?: SynthBassSettings[];
  /** Basse acid (`acid.ts`) : le motif de 16 pas avec chaque réglage, l'un après l'autre. */
  acid?: AcidSettings[];
  /** Lead (`lead.ts`) : six notes de la mélodie avec chaque réglage, l'un après l'autre. */
  lead?: LeadSettings[];
  /** Lead sync (`hard-sync.ts`) : quatre notes du riff avec chaque réglage, l'un après l'autre. */
  sync?: SyncSettings[];
  /** Clavier monophonique (`priority.ts`) : la phrase jouée avec chaque réglage, l'un après l'autre. */
  priority?: PrioritySettings[];
  /** Polyphonie (`polyphony.ts`) : la phrase jouée par chaque architecture, l'une après l'autre. */
  polyphony?: PolySettings[];
  /** Effets à retard (`effects.ts`) : la source passée par chaque réglage, l'un après l'autre. */
  effects?: EffectSettings[];
  /** Effets de modulation (`modfx.ts`) : chorus, flanger, phaser, trémolo, l'un après l'autre. */
  modfx?: ModFxSettings[];
  /** Delay et looper (`echo.ts`), l'un après l'autre. */
  echo?: EchoSettings[];
  /** Réverbérations (`reverb.ts`), l'une après l'autre. */
  reverb?: ReverbSettings[];
  /** Pédales du module Effets (`cable.ts`, `compressor.ts`, `distortion.ts`, `wah.ts`, `octaver.ts`). */
  cable?: CableSettings[];
  compressor?: CompressorSettings[];
  distortion?: DistortionSettings[];
  wah?: WahSettings[];
  octave?: OctaveSettings[];
  /** Groove de basse aux doigts ou en slap (`slap.ts`), joués l'un après l'autre. */
  slap?: SlapSettings[];
  /** Chœur (`choir.ts`) : un accord chanté avec chaque réglage, l'un après l'autre. */
  choir?: ChoirSettings[];
  /** Nappe (`pad.ts`) : deux accords de la suite avec chaque réglage, l'un après l'autre. */
  pad?: PadSettings[];
  /** Balayage de filtre (`filter-sweep.ts`) : la note grave avec chaque réglage, l'un après l'autre. */
  filterSweep?: SweepSettings[];
  /** Riser (`riser.ts`) : chaque montée l'une après l'autre. */
  riser?: RiserSettings[];
  /** Wobble, sirène, laser (`wobble.ts`) : chaque réglage l'un après l'autre. */
  wobble?: WobbleSettings[];
  /** Cuivres de synthé (`synth-brass.ts`) : deux mesures avec chaque réglage, l'un après l'autre. */
  synthBrass?: SynthBrassSettings[];
  /** Plucks et stabs (`pluck.ts`) : deux mesures avec chaque réglage, l'un après l'autre. */
  pluckStab?: PluckStabSettings[];
  /** Supersaw (`supersaw.ts`) : deux accords avec chaque réglage, l'un après l'autre. */
  supersaw?: SupersawSettings[];
  /** Penser un patch (`patch-builder.ts`) : la phrase avec chaque assemblage, l'un après l'autre. */
  patch?: PatchSettings[];
  /** Percussions (`drum-kit.ts`) : chaque réglage frappé quelques fois, l'un après l'autre. */
  kit?: KitSettings[];
  /** Flûtes (`flute.ts`) : la phrase avec chaque réglage, l'un après l'autre. */
  flute?: FluteSettings[];
  /** Pianos électriques (`epiano.ts`) : une mesure avec chaque réglage, l'une après l'autre. */
  epiano?: EPianoSettings[];
  /** Orgue Hammond (`hammond.ts`) : deux accords avec chaque réglage, l'un après l'autre. */
  hammond?: HammondSettings[];
  /** Saturation (`drive.ts`) : la phrase ou l'accord avec chaque réglage, l'un après l'autre. */
  drive?: DriveSettings[];
  /** Table d'onde (`wavetable.ts`) : la phrase avec chaque réglage, l'un après l'autre. */
  wavetable?: WavetableSettings[];
  /** Synthèse granulaire (`granular.ts`) : chaque réglage pendant sa part du temps. */
  granular?: GranularSettings[];
  /** Arpège (`arpeggio.ts`) : l'accord égrené avec chaque réglage, l'un après l'autre. */
  arp?: ArpSettings[];
  /** Sample and hold (`sample-hold.ts`) : chaque réglage pendant une part égale de l'extrait, l'un après l'autre. */
  sampleHold?: SampleHoldSettings[];
  /** Sinus de 1 kHz échantillonné (`aliasing.ts`) : chaque écoute l'une après l'autre. */
  alias?: { listen: AliasListen; rate: number }[];
  /** Porteuse sinus modulée en fréquence (`fm.ts`) : fréquence, rapport C:M, indice β. */
  fm?: FmSettings;
  /**
   * Porteuse sinus modulée en amplitude (ou en anneau) par une modulante audio (`am.ts`) ; `notes` = porteuses
   * jouées l'une après l'autre, modulante fixe ou qui suit dans le même rapport (`tracking`).
   */
  am?: AmSettings & { notes?: number[]; tracking?: boolean };
  /** Scie modulée par un LFO (`lfo.ts`) : destination, vitesse (Hz), profondeur (0 à 1). */
  lfo?: LfoSettings;
  /** Volume balancé par un LFO à cette vitesse (Hz) : un trémolo. */
  tremolo?: number;
  /** Impulsion dont un LFO triangle module la largeur (PWM, `pwm.ts`) : vitesse (Hz), profondeur (0 à 0,45). */
  pwm?: { rate: number; depth: number };
  /** Le signal seul pendant la première moitié, puis mêlé à sa copie retardée de `delayMs` (`phase.ts`). */
  mix?: { source: 'sine' | 'sawtooth' | 'noise'; delayMs: number };
  /** Coup de percussion (modes et bruit filtré, `percussion.ts`) au lieu d'une note. */
  hit?: Hit;
  /** Durée de l'extrait, en secondes (1,5 par défaut). */
  seconds?: number;
  /** Question posée ; par défaut « Quelle onde entends-tu ? ». */
  prompt?: Localized;
  /** Réponses proposées ; par défaut les quatre ondes. */
  options?: Localized[];
  /** Index de la bonne réponse dans `options`. */
  answer?: number;
  /** Explication montrée après la réponse. */
  explain: Localized;
}

export interface Lesson {
  slug: string;
  title: Localized;
  subtitle?: Localized;
  minutes?: number;
  available: boolean;
  /** Leçon d'extension facultative (jazz), signalée sur la carte du parcours. */
  extension?: boolean;
  /** Cette leçon ouvre une partie du module : titre affiché sur la carte du parcours. */
  part?: Localized;
  /**
   * Prérequis conseillés (slugs, tous modules). Par défaut : la leçon précédente de la même partie.
   * Indicatifs seulement : toute leçon rédigée s'ouvre à tout moment.
   */
  requires?: string[];
  test?: EarQuestion[];
}

export interface CourseModule {
  id: 'synth' | 'theory' | 'bass' | 'effects';
  title: Localized;
  short: Localized;
  icon: 'wave' | 'note' | 'bass' | 'stack';
  lessons: Lesson[];
}
