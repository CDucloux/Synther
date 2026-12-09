#!/usr/bin/env python3
"""Synther : cale les réglages d'une fiche Messenger sur un enregistrement.

    scripts/fit.py <fiche.yaml> <audio> [--debut S] [--duree S]
        [--fenetre 0.25] [--potards filter.cutoff,fenv.d,…]
        [--modes lp4,lp2]

L'extrait doit faire entendre la partie seule (sinon : scripts/analyze.py
--piste bass d'abord, puis la piste isolée). Méthode et limites :
scripts/synther/audio/fit.py et knowledge/analyse-audio.md.
Écrit fit.md, fit.json et empreintes.png (enregistrement | départ |
calage) dans --sortie (défaut : original-sources/analyses/<fiche>/).
Affiche un résumé court. Ne modifie pas la fiche.
"""

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import yaml

from synther import ROOT, SCHEMA_DIR
from synther.audio.fit import (
    DEFAULT_KNOBS,
    IDENTIFIABLE_DB,
    RATE,
    comparison_image,
    engine_hash,
    fit,
    note_print,
    renderer,
    usable_onsets,
    value_of,
)
from synther.audio.pitch import onsets as detect_onsets
from synther.audio.signal import load


def clock_text(value: float) -> str:
    """Position d'horloge : 10.5 → « 10:30 »."""
    hours = int(value)
    return f"{hours}:{int(round((value - hours) * 60)):02d}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sheet", type=Path)
    parser.add_argument("audio", type=Path)
    parser.add_argument("--debut", type=float, default=0.0)
    parser.add_argument("--duree", type=float, default=None)
    parser.add_argument("--fenetre", type=float, default=0.25)
    parser.add_argument("--potards", default=",".join(DEFAULT_KNOBS))
    parser.add_argument("--modes", default="lp4,lp2")
    parser.add_argument("--sortie", type=Path, default=None)
    args = parser.parse_args()

    sheet = yaml.safe_load(args.sheet.read_text(encoding="utf-8"))
    if sheet["synth"] != "messenger" or not sheet.get("sequence"):
        print("✗ fiche Messenger avec grille `sequence` seulement")
        return 1
    schema = yaml.safe_load(
        (ROOT / SCHEMA_DIR / "messenger.yaml").read_text(encoding="utf-8")
    )
    knobs = args.potards.split(",")
    neutrals = {
        knob: float(
            schema["params"][knob.split(".")[0]][knob.split(".")[1]]["default"]
        )
        for knob in knobs
    }
    reference = load(args.audio, args.debut, args.duree).mono
    out_dir = args.sortie or (
        ROOT / "original-sources" / "analyses" / args.sheet.stem
    )
    out_dir.mkdir(parents=True, exist_ok=True)
    params = sheet["params"]
    began = time.time()
    result = fit(
        "messenger",
        params,
        sheet["sequence"],
        reference,
        args.fenetre,
        knobs,
        neutrals,
        args.modes.split(","),
    )

    # Empreintes pour l'image : enregistrement, départ, calage.
    ref_onsets = usable_onsets(
        [float(item) for item in detect_onsets(reference, RATE)],
        len(reference) / RATE,
        args.fenetre,
    )
    prints = [note_print(reference, ref_onsets, args.fenetre)]
    with renderer() as engine:
        for candidate in (params, result.params):
            samples, onsets = engine.render(
                "messenger", candidate, sheet["sequence"]
            )
            kept = usable_onsets(onsets, len(samples) / RATE, args.fenetre)
            prints.append(note_print(samples, kept, args.fenetre))
    comparison_image(prints, out_dir / "empreintes.png")

    changes = []
    defaults: dict[str, Any] = {"filter.mode": "lp4", **neutrals}
    for knob in ["filter.mode", *knobs]:
        before = value_of(params, knob, defaults[knob])
        after = value_of(result.params, knob, defaults[knob])
        if before != after:
            label = knob.split(".")[1].upper()
            if isinstance(after, float | int):
                changes.append(
                    f"{knob} ({label}) : {clock_text(float(before))} → "
                    f"{clock_text(float(after))}"
                )
            else:
                changes.append(f"{knob} : {before} → {after}")
    lines = [
        f"# Calage : {args.sheet.name} sur {args.audio.name}",
        "",
        f"- Extrait : {args.debut} s, {len(reference) / RATE:.1f} s ; "
        f"{len(ref_onsets)} notes de plus de {args.fenetre} s",
        f"- Moteur : {engine_hash()} ; graine 1 ; pas 1, 0,5, 0,25 h",
        f"- Écart d'empreinte : {result.start_score:.2f} dB → "
        f"{result.score:.2f} dB ({result.evaluations} rendus, "
        f"{time.time() - began:.0f} s), mode {result.mode}",
        "",
        "## Changements",
        "",
        *[f"- {line}" for line in changes or ["aucun"]],
        "",
        "## Sensibilité (écart ajouté par ±0,5 h)",
        "",
        *[
            f"- {knob} : +{gain:.2f} dB"
            + (" (peu sensible)" if gain < IDENTIFIABLE_DB else "")
            for knob, gain in result.sensitivity
        ],
        "",
        "Calé sur le moteur du site, pas sur le Messenger réel.",
    ]
    report = "\n".join(lines) + "\n"
    (out_dir / "fit.md").write_text(report, encoding="utf-8")
    (out_dir / "fit.json").write_text(
        json.dumps(
            {
                "sheet": str(args.sheet),
                "audio": str(args.audio),
                "debut": args.debut,
                "duree": args.duree,
                "fenetre": args.fenetre,
                "engine": engine_hash(),
                "start_score": result.start_score,
                "score": result.score,
                "mode": result.mode,
                "params": result.params,
                "history": result.history,
                "sensitivity": result.sensitivity,
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(report + f"→ {out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
