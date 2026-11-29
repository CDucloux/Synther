"""Échantillons Black And Blue Basses (basse « darkblack », aux doigts, CC0) -> mp3 mono pour le site.

Usage : python3 -I tools/convert_bass.py <dossier Samples/darkblack de l'archive v1.002> public/audio/bass

Fichiers produits, « <midi><couche><prise>.mp3 », MIDI 28 (Mi1) à 62 (Ré4), deux prises :
  a, b, c, d : notes pincées, nuances p, mp, mf, f (3,2 s) ;
  y, x : notes étouffées, nuances p et f (0,5 s) ;
  r : bruit de relâcher (la main étouffe la corde, 0,9 s).
Les notes gardent 20 ms du bruit du doigt qui se pose avant l'attaque (le lecteur part 20 ms plus tôt).
"""
import pathlib
import subprocess
import sys

import numpy as np

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
RATE = 44100
PREROLL = 0.020
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']


def name(midi: int) -> str:
    """MIDI 28 (Mi1, 41,2 Hz) s'appelle « e2 » dans la banque (octave décalée de 1)."""
    return f'{NAMES[midi % 12]}{midi // 12}'


def load(path: pathlib.Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def cut(x: np.ndarray, seconds: float, fade: float, preroll: float | None) -> np.ndarray:
    if preroll is None:
        start = 0
    else:
        peak = np.abs(x).max()
        onset = int(np.argmax(np.abs(x) > 0.02 * peak))
        start = max(0, onset - int(preroll * RATE))
    y = x[start:start + int(seconds * RATE)].copy()
    y[: int(0.002 * RATE)] *= np.linspace(0, 1, int(0.002 * RATE))
    n = int(fade * RATE)
    y[-n:] *= np.linspace(1, 0, n) ** 2
    return y


def save(y: np.ndarray, path: pathlib.Path) -> None:
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', '80k', str(path)], input=y.astype(np.float32).tobytes(), check=True)


count = 0
for old in OUT.glob('*.mp3'):
    old.unlink()
for midi in range(28, 63):
    n = name(midi)
    for code, layer in zip('abcd', ('p', 'mp', 'mf', 'f')):
        for take in (1, 2):
            save(cut(load(SRC / 'reg' / f'darkblack_{n}_{layer}_rr{take}.wav'), 3.2, 0.45, PREROLL), OUT / f'{midi}{code}{take}.mp3')
            count += 1
    for code, layer in (('y', 'p'), ('x', 'f')):
        for take in (1, 2):
            save(cut(load(SRC / 'ghost' / f'darkblack_{n}_ghost_{layer}_rr{take}.wav'), 0.5, 0.12, PREROLL), OUT / f'{midi}{code}{take}.mp3')
            count += 1
    for take in (1, 2):
        save(cut(load(SRC / 'rel' / f'darkblack_{n}_rel_rr{take}.wav'), 0.9, 0.3, None), OUT / f'{midi}r{take}.mp3')
        count += 1
print(count, 'fichiers')
