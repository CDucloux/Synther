// Notation rythmique d'une tablature, à la manière des tablatures imprimées (Guitar Pro, Hal Leonard) :
// sous chaque note une hampe, des ligatures par temps (croches, doubles croches), des points, des silences.
// Une note qui franchit un temps est découpée en valeurs liées ; la case liée s'écrit entre parenthèses.
import type { TabStep } from './music';

/** Valeurs de note ou de silence, en noires (1 = noire). */
export type Value = 4 | 3 | 2 | 1.5 | 1 | 0.75 | 0.5 | 0.25;

/** Ligature d'un niveau dans une case : trait du centre vers la gauche et/ou vers la droite. */
export interface Beam {
  left: boolean;
  right: boolean;
}

/** Ce qu'on dessine sous un pas de la tablature. */
export interface RhythmCell {
  /** Valeur de la note qui commence ici (null : pas de note). */
  note: Value | null;
  /** Valeur du silence qui commence ici. */
  rest: Value | null;
  /** Note liée à la précédente : la tablature répète la case entre parenthèses. */
  held: TabStep | null;
  /** Croche (niveau 1) et double croche (niveau 2). */
  beams: [Beam, Beam];
  /** Crochets d'une croche ou double croche isolée. */
  flags: 0 | 1 | 2;
}

interface Piece {
  start: number;
  length: number;
  value: Value;
  rest: boolean;
  /** Pas d'origine de la note (première pièce : elle-même ; pièces suivantes : note liée). */
  origin: number;
}

const DOTTED: Value[] = [3, 1.5, 0.75];

/** Vrai si la valeur est pointée (noire pointée, blanche pointée, croche pointée). */
export function dotted(value: Value): boolean {
  return DOTTED.includes(value);
}

/** Événements : une note avec ses liaisons, ou une suite de silences. */
function events(steps: TabStep[]): { start: number; length: number; rest: boolean }[] {
  const list: { start: number; length: number; rest: boolean }[] = [];
  steps.forEach((step, index) => {
    const isNote = step.string !== null && step.fret !== null;
    const last = list[list.length - 1];
    if (isNote) list.push({ start: index, length: 1, rest: false });
    // Liaison : prolonge ce qui précède ; silence après silence : un seul silence plus long.
    else if (last && (step.tie || last.rest)) last.length += 1;
    else list.push({ start: index, length: 1, rest: true });
  });
  return list;
}

/**
 * Découpe un événement en valeurs écrivables : valeurs longues seulement à partir d'un temps,
 * jamais à cheval sur une barre de mesure, sinon jusqu'au temps suivant.
 */
function split(start: number, length: number, perBeat: number, bar: number, unit: number): { start: number; length: number }[] {
  const pieces: { start: number; length: number }[] = [];
  let at = start;
  let left = length;
  while (left > 0) {
    const inBar = bar - (at % bar);
    let take: number;
    if (at % perBeat === 0 && left >= perBeat) {
      const candidates = [4, 3, 2, 1.5, 1].map((value) => value * unit).filter((steps) => Number.isInteger(steps) && (unit === perBeat || steps % perBeat === 0));
      take = candidates.find((steps) => steps <= left && steps <= inBar) ?? perBeat;
    } else take = Math.min(left, perBeat - (at % perBeat));
    pieces.push({ start: at, length: take });
    at += take;
    left -= take;
  }
  return pieces;
}

/**
 * Notation rythmique de la tablature : une case par pas. Mesure composée (`compound`, 6/8, 12/8) : le temps
 * est une noire pointée, partagé en `perBeat` pas (3 = croches) ; une noire vaut alors 2/3 de temps.
 */
export function rhythmCells(steps: TabStep[], perBeat: number, beatsPerBar = 4, compound = false): RhythmCell[] {
  const bar = perBeat * beatsPerBar;
  const unit = compound ? (perBeat * 2) / 3 : perBeat;
  const pieces: Piece[] = [];
  for (const event of events(steps)) {
    for (const piece of split(event.start, event.length, perBeat, bar, unit)) {
      pieces.push({ ...piece, value: (piece.length / unit) as Value, rest: event.rest, origin: event.start });
    }
  }
  const cells: RhythmCell[] = steps.map(() => ({
    note: null,
    rest: null,
    held: null,
    beams: [
      { left: false, right: false },
      { left: false, right: false },
    ],
    flags: 0,
  }));
  for (const piece of pieces) {
    const cell = cells[piece.start];
    if (piece.rest) cell.rest = piece.value;
    else {
      cell.note = piece.value;
      if (piece.start !== piece.origin) cell.held = steps[piece.origin];
    }
  }
  // Ligatures : notes brèves qui se suivent sans silence dans un même temps.
  const runs: Piece[][] = [];
  pieces.forEach((piece, index) => {
    const previous = pieces[index - 1];
    const short = !piece.rest && piece.value < 1;
    if (!short) return;
    const joins =
      previous && !previous.rest && previous.value < 1 && Math.floor(previous.start / perBeat) === Math.floor(piece.start / perBeat);
    if (joins) runs[runs.length - 1].push(piece);
    else runs.push([piece]);
  });
  for (const run of runs) {
    if (run.length === 1) {
      cells[run[0].start].flags = run[0].value === 0.25 ? 2 : 1;
      continue;
    }
    run.forEach((piece, index) => {
      const next = run[index + 1];
      if (next) {
        link(cells, piece.start, next.start, 0);
        if (piece.value === 0.25 && next.value === 0.25) link(cells, piece.start, next.start, 1);
      }
      // Double croche sans voisine en double croche : demi-ligature tournée vers l'intérieur du groupe.
      const before = run[index - 1];
      const paired = (before && before.value === 0.25) || (next && next.value === 0.25);
      if (piece.value === 0.25 && !paired) cells[piece.start].beams[1][next ? 'right' : 'left'] = true;
    });
  }
  return cells;
}

/** Trace la ligature de niveau `level` entre les hampes des pas `from` et `to`. */
function link(cells: RhythmCell[], from: number, to: number, level: 0 | 1): void {
  cells[from].beams[level].right = true;
  for (let index = from + 1; index < to; index += 1) cells[index].beams[level] = { left: true, right: true };
  cells[to].beams[level].left = true;
}
