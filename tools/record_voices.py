"""Record every spoken line of Stillwell with natural Kokoro voices.

The recordings are plain MP3 files inside voice/, so the app plays them with
no internet. Re-run after editing any script text in js/content.js: lines
that already have a recording are skipped, removed lines are deleted.

Setup (once, outside the app folder):
    uv venv --python 3.12 ~/.cache/stillwell-voice/.venv
    uv pip install --python ~/.cache/stillwell-voice/.venv/bin/python kokoro-onnx soundfile
    # model files from github.com/thewh1teagle/kokoro-onnx releases (model-files-v1.0):
    #   kokoro-v1.0.onnx and voices-v1.0.bin  ->  ~/.cache/stillwell-voice/model/

Run from the app folder:
    ~/.cache/stillwell-voice/.venv/bin/python -I tools/record_voices.py
Options: --only heart   record one voice   --force   re-record everything
Needs ffmpeg (brew install ffmpeg).
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.path.expanduser('~/.cache/stillwell-voice/model')
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'

# id: folder name and settings value; model: Kokoro voice; label: shown in Settings
VOICES = [
    {'id': 'heart', 'model': 'af_heart', 'lang': 'en-us', 'label': 'Warm female voice'},
    {'id': 'bella', 'model': 'af_bella', 'lang': 'en-us', 'label': 'Clear female voice'},
    {'id': 'michael', 'model': 'am_michael', 'lang': 'en-us', 'label': 'Deep male voice'},
]
FX_VERSION = 'dry1'  # bump when the sound treatment changes, so devices refetch
SPEED = 0.8           # unhurried, below conversational pace
SENTENCE_GAP = 1.3    # seconds of quiet between sentences
SAMPLE_RATE = 24000
REVERB_WET = 0.0      # no room: it sounded like an echo (set to ~0.1 to bring it back)

# Voices to compare with --samples (4 female, 4 male).
SAMPLE_VOICES = [
    ('f1-heart', 'af_heart', 'en-us'), ('f2-nicole', 'af_nicole', 'en-us'),
    ('f3-emma', 'bf_emma', 'en-gb'), ('f4-bella', 'af_bella', 'en-us'),
    ('m1-michael', 'am_michael', 'en-us'), ('m2-george', 'bm_george', 'en-gb'),
    ('m3-fable', 'bm_fable', 'en-gb'), ('m4-fenrir', 'am_fenrir', 'en-us'),
]
SAMPLE_TEXT = ('Find a comfortable position, and let your eyes gently close. Take a slow breath in. And let it go. '
               'Now bring your attention to your shoulders. Let them soften, and drop. '
               'There is nothing you need to do right now. Just rest here, breathing.')


def line_id(text):
    """FNV-1a over UTF-8; must match lineId() in js/engine.js."""
    h = 0x811C9DC5
    for b in re.sub(r'\s+', ' ', text.strip()).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return format(h, '08x')


def spoken_lines():
    out = subprocess.run([JSC, '-m', 'tools/export-lines.mjs'], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def sentences(text):
    parts = [p.strip() for p in re.findall(r'[^.!?]+[.!?]*', text)]
    return [p for p in parts if p] or [text]


def trim(x, thresh=0.006, pad=0.04):
    idx = np.where(np.abs(x) > thresh)[0]
    if not len(idx):
        return x[:0]
    p = int(pad * SAMPLE_RATE)
    return x[max(0, idx[0] - p): idx[-1] + p]


_IR = None
def room_ir():
    # decaying, darkened noise: a soft room about 1.6 s long
    global _IR
    if _IR is None:
        rng = np.random.default_rng(7)
        n = int(1.6 * SAMPLE_RATE)
        t = np.arange(n) / SAMPLE_RATE
        ir = rng.standard_normal(n) * np.exp(-t * 4.2)
        ir = np.convolve(ir, np.ones(6) / 6, mode='same')  # take the fizz off
        ir[: int(0.018 * SAMPLE_RATE)] = 0                   # small pre-delay
        _IR = (ir / np.sqrt(np.sum(ir ** 2))).astype(np.float32)
    return _IR


def calm_fx(x):
    # warmer: roll off harsh highs; then blend in the room
    from numpy.fft import rfft, irfft
    n = len(x)
    X = rfft(x)
    f = np.fft.rfftfreq(n, 1 / SAMPLE_RATE)
    shelf = 1 / np.sqrt(1 + (f / 6500) ** 4)                    # gentle high cut
    shelf *= 1 + 0.25 * np.exp(-((f - 180) / 140) ** 2)          # a touch of body
    shelf *= 1 - 1 / np.sqrt(1 + (f / 70) ** 4)                  # remove rumble
    x = irfft(X * shelf, n).astype(np.float32)
    if REVERB_WET <= 0:
        return x
    ir = room_ir()
    m = n + len(ir) - 1
    wet = irfft(rfft(x, m) * rfft(ir, m), m)[:m].astype(np.float32)
    dry = np.concatenate([x, np.zeros(len(ir) - 1, dtype=np.float32)])
    return dry * (1 - REVERB_WET) + wet * REVERB_WET * 1.6


def render(k, voice, text):
    chunks = []
    gap = np.zeros(int(SENTENCE_GAP * SAMPLE_RATE), dtype=np.float32)
    for i, s in enumerate(sentences(text)):
        audio, sr = k.create(s, voice=voice['model'], speed=SPEED, lang=voice['lang'])
        assert sr == SAMPLE_RATE, sr
        if i:
            chunks.append(gap)
        chunks.append(trim(audio.astype(np.float32)))
    x = calm_fx(np.concatenate(chunks))
    # trim any tail where it falls silent
    loud = np.where(np.abs(x) > 0.002)[0]
    x = x[: max(1, loud[-1] + 1)] if len(loud) else x
    # even loudness across clips: RMS to about -20 dBFS, peaks below -1.5 dBFS
    rms = float(np.sqrt(np.mean(x ** 2))) or 1e-9
    x = x * (10 ** (-20 / 20) / rms)
    peak = float(np.max(np.abs(x))) or 1e-9
    x = x * min(1.0, 10 ** (-1.5 / 20) / peak)
    f = int(0.03 * SAMPLE_RATE)
    x[:f] *= np.linspace(0, 1, f)
    x[-f:] *= np.linspace(1, 0, f)
    lead = np.zeros(int(0.05 * SAMPLE_RATE), dtype=np.float32)
    tail = np.zeros(int(0.15 * SAMPLE_RATE), dtype=np.float32)
    return np.concatenate([lead, x, tail])


def to_mp3(x, path):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t:
        sf.write(t.name, x, SAMPLE_RATE)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', t.name, '-ac', '1', '-ar', str(SAMPLE_RATE),
                    '-codec:a', 'libmp3lame', '-b:a', '48k', path], check=True)
    os.unlink(t.name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--samples', help='write comparison clips of SAMPLE_VOICES to this folder')
    args = ap.parse_args()

    if args.samples:
        k = Kokoro(os.path.join(MODEL, 'kokoro-v1.0.onnx'), os.path.join(MODEL, 'voices-v1.0.bin'))
        os.makedirs(args.samples, exist_ok=True)
        for name, model, lang in SAMPLE_VOICES:
            x = render(k, {'model': model, 'lang': lang}, SAMPLE_TEXT)
            to_mp3(x, os.path.join(args.samples, f'voice-{name}.mp3'))
            print(name, round(len(x) / SAMPLE_RATE, 1), 's', flush=True)
        return

    lines = spoken_lines()
    ids = {line_id(t): t for t in lines}
    if len(ids) != len(lines):
        sys.exit('Two lines share an id; reword one of them.')

    man_path = os.path.join(ROOT, 'voice', 'manifest.json')
    old = json.load(open(man_path)) if os.path.exists(man_path) else {'clips': {}}
    clips = {i: dict(old['clips'].get(i, {})) for i in ids}

    k = Kokoro(os.path.join(MODEL, 'kokoro-v1.0.onnx'), os.path.join(MODEL, 'voices-v1.0.bin'))
    for v in VOICES:
        folder = os.path.join(ROOT, 'voice', v['id'])
        os.makedirs(folder, exist_ok=True)
        if args.only and v['id'] != args.only:
            continue
        todo = [i for i in ids if args.force or v['id'] not in clips[i] or not os.path.exists(os.path.join(folder, i + '.mp3'))]
        print(f"{v['id']}: {len(todo)} of {len(ids)} lines to record", flush=True)
        t0 = time.time()
        for n, i in enumerate(todo, 1):
            x = render(k, v, ids[i])
            to_mp3(x, os.path.join(folder, i + '.mp3'))
            clips[i][v['id']] = round(len(x) / SAMPLE_RATE, 2)
            if n % 20 == 0 or n == len(todo):
                print(f"  {n}/{len(todo)}  {time.time() - t0:.0f}s", flush=True)
        # delete recordings of lines that no longer exist
        for f in os.listdir(folder):
            if f.endswith('.mp3') and f[:-4] not in ids:
                os.remove(os.path.join(folder, f))

    # rev changes when a voice is re-recorded differently, so devices refetch it
    mine = [{'id': v['id'], 'label': v['label'], 'rev': f"{v['model']}@{SPEED}-{FX_VERSION}"} for v in VOICES]
    # keep voices made by other scripts (record_elevenlabs.py) whose folders exist
    others = [o for o in old.get('voices', []) if o['id'] not in {m['id'] for m in mine}
              and os.path.isdir(os.path.join(ROOT, 'voice', o['id']))]
    keep = {m['id'] for m in mine + others}
    manifest = {
        'voices': others + mine,
        'clips': {i: {k: d for k, d in c.items() if k in keep} for i, c in sorted(clips.items()) if c},
    }
    with open(man_path, 'w') as fh:
        json.dump(manifest, fh, separators=(',', ':'))
    print('manifest:', len(manifest['clips']), 'lines')


if __name__ == '__main__':
    main()
