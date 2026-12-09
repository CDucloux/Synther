"""Calage d'une fiche sur un enregistrement : rendu, mesure, recherche.

Méthode (reproductible, déterministe) :
1. Rendu de la grille de la fiche par le moteur du site (même calcul que
   la carte jouable), hasard du moteur à graine fixe (`site/tools/
   render-sheet.ts`).
2. Empreinte d'une note : spectrogramme de chaque note, de l'attaque à
   `window` secondes, en bandes logarithmiques (40 Hz à 8 kHz), moyenné
   sur toutes les notes assez longues. Deux parties : la forme du spectre
   (chaque trame en dB sous son propre maximum, plancher -60 dB : la
   traîne d'aigus d'une note qui s'éteint compte autant que l'attaque) et
   la courbe de volume (dB sous le maximum). Le niveau absolu ne compte
   pas.
3. Écart = racine de (moyenne des carrés des écarts de forme + moyenne
   des carrés des écarts de volume), en dB.
4. Recherche par motif (compass search) sur la grille des positions
   d'horloge : chaque potard essaie ±pas, garde ce qui réduit l'écart ;
   pas de 1 h, puis 0,5 h, puis 0,25 h. Une passe par mode de filtre.
5. Test de retour : chaque changement est remis à la valeur de la fiche
   s'il ne gagne pas au moins IDENTIFIABLE_DB (sinon on publierait du
   bruit : un potard auquel l'écart ne réagit pas prend n'importe quelle
   valeur). Puis sensibilité : écart ajouté par ±0,5 h sur chaque potard.

Limite : on cale le moteur du site, pas le Messenger réel (pas de
calibration des potards, knowledge/calibration/).
"""

import hashlib
import json
import shutil
import subprocess
import tempfile
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
import numpy.typing as npt

from .. import ROOT

Samples = npt.NDArray[np.float64]
Params = dict[str, dict[str, Any]]

RATE = 44100
HOP_SECONDS = 0.01
FRAME = 2048
BANDS = np.geomspace(40.0, 8000.0, 41)
FLOOR_DB = -60.0
STEPS = (1.0, 0.5, 0.25)
CLOCK_MIN, CLOCK_MAX = 7.0, 17.0
# Gain minimal (dB) pour garder un changement de la fiche.
IDENTIFIABLE_DB = 0.3
ENGINE_FILES = (
    "site/src/lib/sheet-sound.ts",
    "site/src/lib/sheet-render.ts",
    "site/src/lib/va",
)

# Potards cherchés par défaut (Messenger) : timbre, filtre, enveloppes.
DEFAULT_KNOBS = (
    "osc.wave1",
    "osc.wave2",
    "mixer.osc2",
    "filter.cutoff",
    "filter.eg_amount",
    "filter.resonance",
    "filter.fb_ext",
    "fenv.a",
    "fenv.d",
    "fenv.s",
    "aenv.a",
    "aenv.d",
    "aenv.s",
)


def engine_hash() -> str:
    """Empreinte (sha256, 12 caractères) des fichiers du moteur : un
    calage n'est reproductible qu'avec le même moteur."""
    digest = hashlib.sha256()
    for name in ENGINE_FILES:
        path = ROOT / name
        files = sorted(path.glob("*.ts")) if path.is_dir() else [path]
        for item in files:
            digest.update(item.read_bytes())
    return digest.hexdigest()[:12]


class Renderer:
    """Processus Node qui rend une fiche par le moteur du site."""

    def __init__(self, process: subprocess.Popen[str], work: Path) -> None:
        self._process = process
        self._work = work
        self.count = 0

    def render(
        self,
        machine: str,
        params: Params,
        sequence: dict[str, Any],
        loops: int = 2,
    ) -> tuple[Samples, list[float]]:
        """Son mono (RATE) et instants d'attaque des notes rendues."""
        out = self._work / "render.f32"
        job = {
            "machine": machine,
            "params": params,
            "sequence": sequence,
            "out": str(out),
            "loops": loops,
            "rate": RATE,
            "seed": 1,
        }
        assert self._process.stdin and self._process.stdout
        self._process.stdin.write(json.dumps(job) + "\n")
        self._process.stdin.flush()
        reply = json.loads(self._process.stdout.readline())
        self.count += 1
        samples = np.fromfile(out, dtype="<f4").astype(np.float64)
        return samples, [float(time) for time in reply["onsets"]]


@contextmanager
def renderer() -> Iterator[Renderer]:
    """Regroupe `site/tools/render-sheet.ts` avec esbuild (dépendance
    du site) et lance Node."""
    site = ROOT / "site"
    esbuild = site / "node_modules" / ".bin" / "esbuild"
    if not esbuild.exists():
        raise RuntimeError("esbuild absent : lancer `npm ci` dans site/")
    work = Path(tempfile.mkdtemp(prefix="synther-fit-"))
    bundle = work / "render.cjs"
    subprocess.run(
        [
            str(esbuild),
            str(site / "tools" / "render-sheet.ts"),
            "--bundle",
            "--platform=node",
            "--format=cjs",
            "--log-level=warning",
            f"--outfile={bundle}",
        ],
        check=True,
    )
    process = subprocess.Popen(
        ["node", str(bundle)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        yield Renderer(process, work)
    finally:
        process.kill()
        process.wait()
        shutil.rmtree(work, ignore_errors=True)


def usable_onsets(
    onsets: list[float], duration: float, window: float
) -> list[float]:
    """Attaques suivies d'au moins `window` secondes sans autre note."""
    kept = []
    for index, time in enumerate(onsets):
        following = onsets[index + 1] if index + 1 < len(onsets) else duration
        if following - time >= window and time + window <= duration:
            kept.append(time)
    return kept


def note_print(
    samples: Samples, onsets: list[float], window: float
) -> Samples:
    """Empreinte moyenne d'une note (trames × bandes), en dB sous le
    maximum, bornée à FLOOR_DB."""
    hop = int(HOP_SECONDS * RATE)
    frames = int(round(window / HOP_SECONDS))
    freqs = np.fft.rfftfreq(FRAME, 1 / RATE)
    band_of = np.digitize(freqs, BANDS) - 1
    valid = (band_of >= 0) & (band_of < len(BANDS) - 1)
    hann = np.hanning(FRAME)
    total = np.zeros((frames, len(BANDS) - 1))
    padded = np.pad(samples, (0, FRAME))
    for onset in onsets:
        start = int(onset * RATE)
        for frame in range(frames):
            begin = start + frame * hop
            power = np.abs(np.fft.rfft(padded[begin : begin + FRAME] * hann))
            total[frame] += np.bincount(
                band_of[valid],
                weights=power[valid] ** 2,
                minlength=len(BANDS) - 1,
            )
    decibels = 10 * np.log10(total / max(len(onsets), 1) + 1e-20)
    # Forme du spectre : chaque trame sous son propre maximum (une traîne
    # d'aigus pèse autant au moment où la note s'éteint qu'à l'attaque).
    shape = np.maximum(
        decibels - decibels.max(axis=1, keepdims=True), FLOOR_DB
    )
    # Courbe de volume de la note, sous son maximum.
    level = 10 * np.log10(total.sum(axis=1) / max(len(onsets), 1) + 1e-20)
    level = np.maximum(level - level.max(), FLOOR_DB)
    result: Samples = np.column_stack([shape, level])
    return result


def distance(first: Samples, second: Samples) -> float:
    """Écart entre deux empreintes, en dB : moyenne quadratique de
    l'écart de forme du spectre, et de l'écart de courbe de volume (dernière
    colonne), à poids égal."""
    shape = np.mean((first[:, :-1] - second[:, :-1]) ** 2)
    level = np.mean((first[:, -1] - second[:, -1]) ** 2)
    return float(np.sqrt(shape + level))


def with_value(params: Params, knob: str, value: Any) -> Params:
    """Copie de `params` avec `section.réglage` = `value`."""
    section, key = knob.split(".")
    copy = {name: dict(values) for name, values in params.items()}
    copy.setdefault(section, {})[key] = value
    return copy


def without_change(best: Params, start: Params, knob: str) -> Params:
    """`best` avec `knob` remis comme dans `start` (absent = neutre)."""
    section, key = knob.split(".")
    copy = {name: dict(values) for name, values in best.items()}
    if key in start.get(section, {}):
        copy.setdefault(section, {})[key] = start[section][key]
    else:
        copy.get(section, {}).pop(key, None)
    return copy


def value_of(params: Params, knob: str, neutral: Any) -> Any:
    """Valeur de `section.réglage` dans `params`, sinon `neutral`."""
    section, key = knob.split(".")
    return params.get(section, {}).get(key, neutral)


@dataclass
class FitResult:
    """Résultat d'un calage."""

    start_score: float
    score: float
    params: Params
    mode: str
    evaluations: int
    history: list[tuple[str, float]] = field(default_factory=list)
    sensitivity: list[tuple[str, float]] = field(default_factory=list)


def compass_search(
    score: Callable[[Params], float],
    params: Params,
    knobs: list[str],
    neutrals: dict[str, float],
) -> tuple[Params, float, list[tuple[str, float]]]:
    """Recherche par motif sur la grille d'horloge (pas STEPS)."""
    best = params
    best_score = score(best)
    history: list[tuple[str, float]] = []
    for step in STEPS:
        improved = True
        while improved:
            improved = False
            for knob in knobs:
                current = float(value_of(best, knob, neutrals[knob]))
                for sign in (1, -1):
                    value = min(
                        CLOCK_MAX, max(CLOCK_MIN, current + sign * step)
                    )
                    if value == current:
                        continue
                    candidate = with_value(best, knob, value)
                    candidate_score = score(candidate)
                    if candidate_score < best_score - 1e-4:
                        best, best_score = candidate, candidate_score
                        history.append((f"{knob}={value:g}", best_score))
                        improved = True
                        break
    return best, best_score, history


def fit(
    machine: str,
    params: Params,
    sequence: dict[str, Any],
    reference: Samples,
    window: float,
    knobs: list[str],
    neutrals: dict[str, float],
    modes: list[str],
) -> FitResult:
    """Cale `params` sur l'empreinte de `reference` (un mode de filtre
    après l'autre, on garde le meilleur)."""
    from .pitch import onsets as detect_onsets

    ref_onsets = usable_onsets(
        [float(time) for time in detect_onsets(reference, RATE)],
        len(reference) / RATE,
        window,
    )
    if len(ref_onsets) < 3:
        raise RuntimeError(
            f"{len(ref_onsets)} note(s) de plus de {window} s dans "
            "l'extrait : réduire --fenetre ou allonger l'extrait"
        )
    target = note_print(reference, ref_onsets, window)
    with renderer() as engine:

        def score(candidate: Params) -> float:
            samples, onsets = engine.render(machine, candidate, sequence)
            kept = usable_onsets(onsets, len(samples) / RATE, window)
            if not kept:
                return 99.0
            return distance(note_print(samples, kept, window), target)

        start_score = score(params)
        results = []
        for mode in modes:
            start = with_value(params, "filter.mode", mode)
            best, best_score, history = compass_search(
                score, start, knobs, neutrals
            )
            results.append((best_score, mode, best, history))
        best_score, mode, best, history = min(
            results, key=lambda item: item[0]
        )
        # Test de retour : un changement n'est gardé que s'il gagne au
        # moins IDENTIFIABLE_DB sur la valeur de la fiche (sinon la mesure
        # ne le justifie pas). Le moins utile d'abord, un à la fois.
        while True:
            costs = []
            for knob in ["filter.mode", *knobs]:
                if value_of(best, knob, None) == value_of(params, knob, None):
                    continue
                reverted = without_change(best, params, knob)
                costs.append((score(reverted) - best_score, knob, reverted))
            if not costs:
                break
            cost, knob, reverted = min(costs, key=lambda item: item[0])
            if cost >= IDENTIFIABLE_DB:
                break
            best, best_score = reverted, best_score + cost
            history.append((f"{knob} rendu à la fiche", best_score))
        sensitivity = []
        for knob in knobs:
            current = float(value_of(best, knob, neutrals[knob]))
            worst = 0.0
            for sign in (1, -1):
                value = min(CLOCK_MAX, max(CLOCK_MIN, current + sign * 0.5))
                if value != current:
                    worst = max(
                        worst,
                        score(with_value(best, knob, value)) - best_score,
                    )
            sensitivity.append((knob, worst))
        sensitivity.sort(key=lambda item: -item[1])
        return FitResult(
            start_score,
            best_score,
            best,
            mode,
            engine.count,
            history,
            sensitivity,
        )


def grey_png(rows: Samples, path: Path) -> None:
    """Image PNG en niveaux de gris (0 dB blanc, FLOOR_DB noir)."""
    import struct
    import zlib

    pixels = np.clip(255 * (1 - rows / FLOOR_DB), 0, 255).astype(np.uint8)
    height, width = pixels.shape
    raw = b"".join(b"\x00" + bytes(row) for row in pixels)

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return (
            struct.pack(">I", len(data))
            + body
            + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
        )

    header = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw))
        + chunk(b"IEND", b"")
    )


def comparison_image(prints: list[Samples], path: Path) -> None:
    """Empreintes côte à côte (aigu en haut, temps vers la droite),
    agrandies 6 fois, séparées d'une colonne noire."""
    scaled: list[Samples] = [
        np.asarray(np.kron(np.flipud(item.T), np.ones((6, 6))), np.float64)
        for item in prints
    ]
    gap = np.full((scaled[0].shape[0], 6), FLOOR_DB)
    parts: list[Samples] = []
    for item in scaled:
        parts += [item, gap]
    grey_png(np.hstack(parts[:-1]), path)
