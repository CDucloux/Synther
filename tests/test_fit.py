"""Calage automatique : mesure de l'écart et recherche par motif."""

from typing import Any

import numpy as np
import pytest

pytest.importorskip("librosa")

from synther.audio.fit import (  # noqa: E402
    RATE,
    compass_search,
    distance,
    note_print,
    usable_onsets,
    value_of,
)


def plucks(decay: float) -> np.ndarray[Any, np.dtype[np.float64]]:
    """Quatre notes en dent de scie à 55 Hz, filtrées par une descente
    exponentielle des aigus (constante `decay` secondes)."""
    time = np.arange(int(0.5 * RATE)) / RATE
    note = np.zeros_like(time)
    for harmonic in range(1, 60):
        cutoff = 55 + 3000 * np.exp(-time / decay)
        gain = 1 / (1 + (harmonic * 55 / cutoff) ** 4)
        note += gain * np.sin(2 * np.pi * 55 * harmonic * time) / harmonic
    return np.tile(note, 4)


def test_print_ignores_level_and_sees_the_filter() -> None:
    onsets = [0.0, 0.5, 1.0, 1.5]
    slow = note_print(plucks(0.15), onsets, 0.25)
    assert distance(slow, note_print(0.2 * plucks(0.15), onsets, 0.25)) < 0.01
    assert distance(slow, note_print(plucks(0.03), onsets, 0.25)) > 2


def test_usable_onsets_need_room() -> None:
    assert usable_onsets([0.0, 0.1, 0.5], 1.0, 0.25) == [0.1, 0.5]


def test_compass_search_reaches_grid_minimum() -> None:
    def score(params: dict[str, dict[str, Any]]) -> float:
        cutoff = float(value_of(params, "filter.cutoff", 17))
        decay = float(value_of(params, "fenv.d", 12))
        return (cutoff - 10.25) ** 2 + (decay - 9.5) ** 2

    best, best_score, _ = compass_search(
        score,
        {},
        ["filter.cutoff", "fenv.d"],
        {"filter.cutoff": 17, "fenv.d": 12},
    )
    assert best == {"filter": {"cutoff": 10.25}, "fenv": {"d": 9.5}}
    assert best_score == 0
