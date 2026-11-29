"""Échantillons Black And Blue Basses (darkblack, aux doigts) -> mp3 mono pour le site.

Usage : python3 -I convert_bass.py <dossier Samples/darkblack> <dossier de sortie>
"""
import subprocess, sys, pathlib
import numpy as np

SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
RATE = 44100
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']

def name(midi):  # MIDI 28 (Mi1, 41,2 Hz) = "e2" dans la banque (octave décalée de 1)
    return f"{NAMES[midi % 12]}{midi // 12}"

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

def cut(x, seconds, fade):
    peak = np.abs(x).max()
    onset = int(np.argmax(np.abs(x) > 0.02 * peak))
    start = max(0, onset - int(0.003 * RATE))
    y = x[start:start + int(seconds * RATE)].copy()
    n = int(fade * RATE)
    y[-n:] *= np.linspace(1, 0, n) ** 2
    return y

def save(y, path):
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', '96k', str(path)], input=y.astype(np.float32).tobytes(), check=True)

count = 0
for midi in range(28, 63):
    for layer, short in (('mp', 'p'), ('f', 'f')):
        for rr in (1, 2):
            src = SRC / 'reg' / f'darkblack_{name(midi)}_{layer}_rr{rr}.wav'
            save(cut(load(src), 3.2, 0.45), OUT / f'{midi}{short}{rr}.mp3'); count += 1
    for rr in (1, 2):
        src = SRC / 'ghost' / f'darkblack_{name(midi)}_ghost_f_rr{rr}.wav'
        if src.exists():
            save(cut(load(src), 0.45, 0.12), OUT / f'{midi}x{rr}.mp3'); count += 1
print(count, 'fichiers')
