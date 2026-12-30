"""Record every spoken line of Stillwell with ElevenLabs voices.

Like record_voices.py (Kokoro), the result is plain MP3 files in voice/<id>/
plus voice/manifest.json, so the app plays them with no internet. The only
treatment is longer pauses between sentences and even loudness: no reverb,
no tone shaping.

The API key is read from ELEVENLABS_API_KEY or from
~/.cache/stillwell-voice/elevenlabs.key. Never put it inside the app folder:
the app folder is served to the browser.

Run from the app folder (Python 3, numpy and soundfile; ffmpeg):
    PY=~/.cache/stillwell-voice/.venv/bin/python
    $PY -I tools/record_elevenlabs.py --list                  # voices you can use, and credits left
    $PY -I tools/record_elevenlabs.py --samples samples       # short clip per SAMPLE_VOICES entry
    $PY -I tools/record_elevenlabs.py                         # cost estimate only
    $PY -I tools/record_elevenlabs.py --yes                   # record what is missing
Options: --only <id>   one voice   --force   re-record everything
Each character sent costs one credit. Lines that already have a recording are
skipped, so a re-run after editing js/content.js only pays for changed lines.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'
KEY_FILE = os.path.expanduser('~/.cache/stillwell-voice/elevenlabs.key')
API = 'https://api.elevenlabs.io'

MODEL = 'eleven_multilingual_v2'   # steady narration, and it honours `speed`
SETTINGS = {'stability': 0.7, 'similarity_boost': 0.75, 'style': 0.0, 'use_speaker_boost': True, 'speed': 0.85}
SENTENCE_GAP = 1.1                 # pauses longer than PAUSE_MIN are stretched to this
PAUSE_MIN = 0.28
SAMPLE_RATE = 44100
REV = 'el1'                        # bump when settings change, so devices refetch

# id: folder and settings value; name: ElevenLabs voice name (or put its voice_id in 'voice_id')
VOICES = [
    # filled in once you have picked from the samples
]

# Candidates for --samples: (sample file name, voice name, model)
SAMPLE_VOICES = [
    ('f1-sarah', 'Sarah', MODEL), ('f2-lily', 'Lily', MODEL),
    ('f3-alice', 'Alice', MODEL), ('f4-matilda', 'Matilda', MODEL),
    ('m1-george', 'George', MODEL), ('m2-brian', 'Brian', MODEL),
    ('m3-daniel', 'Daniel', MODEL), ('m4-bill', 'Bill', MODEL),
]
SAMPLE_TEXT = ('Find a comfortable position, and let your eyes gently close. Take a slow breath in. And let it go. '
               'Now bring your attention to your shoulders. Let them soften, and drop. '
               'There is nothing you need to do right now. Just rest here, breathing.')


# --------------------------------------------------------------------------- API
def api_key():
    k = os.environ.get('ELEVENLABS_API_KEY')
    if not k and os.path.exists(KEY_FILE):
        k = open(KEY_FILE).read().strip()
    if not k:
        sys.exit(f'No API key. Save it to {KEY_FILE} (see the README).')
    return k


def call(path, body=None, query=None, raw=False, tries=4):
    url = API + path + ('?' + urllib.parse.urlencode(query) if query else '')
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method='POST' if data else 'GET',
                                 headers={'xi-api-key': api_key(), 'Content-Type': 'application/json',
                                          'User-Agent': 'stillwell-recorder'})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                out = r.read()
                return out if raw else json.loads(out)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:400]
            if e.code in (429, 500, 502, 503) and attempt < tries - 1:
                time.sleep(3 * (attempt + 1))
                continue
            sys.exit(f'ElevenLabs said {e.code}: {msg}')
        except urllib.error.URLError as e:
            if attempt < tries - 1:
                time.sleep(3)
                continue
            sys.exit(f'Could not reach ElevenLabs: {e.reason}')


def credits_left():
    s = call('/v1/user/subscription')
    return s.get('character_limit', 0) - s.get('character_count', 0), s.get('tier')


_voices = None
def voice_id(name_or_id):
    global _voices
    if _voices is None:
        _voices = call('/v2/voices', query={'page_size': 100}).get('voices', [])
    for v in _voices:
        if v['voice_id'] == name_or_id or v['name'].split(' ')[0].lower() == name_or_id.lower():
            return v['voice_id']
    sys.exit(f'No voice called {name_or_id} in your account. Run --list to see them.')


def tts(vid, text):
    return call(f'/v1/text-to-speech/{vid}', {'text': text, 'model_id': MODEL, 'voice_settings': SETTINGS},
                query={'output_format': 'mp3_44100_128'}, raw=True)


# ------------------------------------------------------------------ audio shaping
def decode(mp3):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as t:
        t.write(mp3)
    out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', t.name, '-f', 'f32le', '-ac', '1',
                          '-ar', str(SAMPLE_RATE), '-'], capture_output=True, check=True).stdout
    os.unlink(t.name)
    return np.frombuffer(out, dtype=np.float32).copy()


def stretch_pauses(x):
    """Lengthen the pauses between sentences to SENTENCE_GAP; keep short ones."""
    win = int(0.02 * SAMPLE_RATE)
    env = np.sqrt(np.convolve(x ** 2, np.ones(win) / win, mode='same'))
    quiet = env < max(0.004, 0.03 * float(np.percentile(env, 95)))
    out, i, n = [], 0, len(x)
    gap = np.zeros(int(SENTENCE_GAP * SAMPLE_RATE), dtype=np.float32)
    # find quiet runs
    edges = np.flatnonzero(np.diff(quiet.astype(np.int8)))
    runs, start = [], 0 if quiet[0] else None
    for e in edges:
        if quiet[e + 1]:
            start = e + 1
        elif start is not None:
            runs.append((start, e + 1)); start = None
    if start is not None:
        runs.append((start, n))
    first_sound = int(np.argmax(~quiet)) if (~quiet).any() else 0
    last_sound = n - int(np.argmax(~quiet[::-1])) if (~quiet).any() else n
    for a, b in runs:
        if a <= first_sound or b >= last_sound:
            continue
        if (b - a) / SAMPLE_RATE >= PAUSE_MIN:
            keep = int(0.06 * SAMPLE_RATE)              # keep breath tails natural
            out.append(x[i:a + keep]); out.append(gap); i = b - keep
    out.append(x[i:])
    y = np.concatenate(out)
    pad = int(0.04 * SAMPLE_RATE)
    return y[max(0, first_sound - pad): min(len(y), len(y) - (n - last_sound) + pad)]


def finish(x):
    x = stretch_pauses(x)
    rms = float(np.sqrt(np.mean(x ** 2))) or 1e-9
    x = x * (10 ** (-20 / 20) / rms)
    peak = float(np.max(np.abs(x))) or 1e-9
    x = x * min(1.0, 10 ** (-1.5 / 20) / peak)
    f = int(0.02 * SAMPLE_RATE)
    x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    return np.concatenate([np.zeros(int(0.05 * SAMPLE_RATE), np.float32), x.astype(np.float32),
                           np.zeros(int(0.15 * SAMPLE_RATE), np.float32)])


def to_mp3(x, path):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t:
        sf.write(t.name, x, SAMPLE_RATE)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', t.name, '-ac', '1', '-ar', '32000',
                    '-codec:a', 'libmp3lame', '-b:a', '64k', path], check=True)
    os.unlink(t.name)


# ------------------------------------------------------------------------ lines
def line_id(text):
    """FNV-1a over UTF-8; must match lineId() in js/engine.js."""
    h = 0x811C9DC5
    for b in re.sub(r'\s+', ' ', text.strip()).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return format(h, '08x')


def spoken_lines():
    out = subprocess.run([JSC, '-m', 'tools/export-lines.mjs'], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--list', action='store_true')
    ap.add_argument('--samples')
    ap.add_argument('--only')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--yes', action='store_true', help='spend the credits')
    args = ap.parse_args()

    if args.list:
        left, tier = credits_left()
        print(f'plan: {tier}, credits left: {left}')
        for v in call('/v2/voices', query={'page_size': 100}).get('voices', []):
            lab = v.get('labels') or {}
            print(f"  {v['name'][:28]:28} {v['voice_id']}  {lab.get('gender', '')} {lab.get('accent', '')} {lab.get('description', '') or lab.get('descriptive', '')}")
        return

    if args.samples:
        need = len(SAMPLE_TEXT) * len(SAMPLE_VOICES)
        left, _ = credits_left()
        print(f'samples cost {need} credits; {left} left')
        if need > left:
            sys.exit('Not enough credits.')
        os.makedirs(args.samples, exist_ok=True)
        for name, voice, model in SAMPLE_VOICES:
            x = finish(decode(tts(voice_id(voice), SAMPLE_TEXT)))
            to_mp3(x, os.path.join(args.samples, f'el-{name}.mp3'))
            print(name, round(len(x) / SAMPLE_RATE, 1), 's', flush=True)
        return

    if not VOICES:
        sys.exit('Fill in VOICES first (pick from the samples).')
    lines = spoken_lines()
    ids = {line_id(t): t for t in lines}
    man_path = os.path.join(ROOT, 'voice', 'manifest.json')
    old = json.load(open(man_path)) if os.path.exists(man_path) else {'voices': [], 'clips': {}}
    clips = {i: dict(old['clips'].get(i, {})) for i in ids}

    plan = []
    for v in VOICES:
        if args.only and v['id'] != args.only:
            continue
        folder = os.path.join(ROOT, 'voice', v['id'])
        todo = [i for i in ids if args.force or v['id'] not in clips[i] or not os.path.exists(os.path.join(folder, i + '.mp3'))]
        plan.append((v, todo))
    cost = sum(len(ids[i]) for _, todo in plan for i in todo)
    left, tier = credits_left()
    print(f'{sum(len(t) for _, t in plan)} lines, {cost} credits needed; {left} left on {tier}')
    if not args.yes:
        print('Nothing sent. Add --yes to record.')
        return
    if cost > left:
        sys.exit('Not enough credits.')

    for v, todo in plan:
        folder = os.path.join(ROOT, 'voice', v['id'])
        os.makedirs(folder, exist_ok=True)
        vid = v.get('voice_id') or voice_id(v['name'])
        t0 = time.time()
        for n, i in enumerate(todo, 1):
            x = finish(decode(tts(vid, ids[i])))
            to_mp3(x, os.path.join(folder, i + '.mp3'))
            clips[i][v['id']] = round(len(x) / SAMPLE_RATE, 2)
            if n % 20 == 0 or n == len(todo):
                print(f"  {v['id']} {n}/{len(todo)}  {time.time() - t0:.0f}s", flush=True)
        for f in os.listdir(folder):
            if f.endswith('.mp3') and f[:-4] not in ids:
                os.remove(os.path.join(folder, f))

    # keep other voices (e.g. Kokoro) whose folders still exist; ours come first
    mine = [{'id': v['id'], 'label': v['label'], 'rev': f"el:{v['name']}@{MODEL}-{REV}"} for v in VOICES]
    others = [o for o in old.get('voices', []) if o['id'] not in {m['id'] for m in mine}
              and os.path.isdir(os.path.join(ROOT, 'voice', o['id']))]
    keep = {m['id'] for m in mine + others}
    manifest = {'voices': mine + others,
                'clips': {i: {k: s for k, s in c.items() if k in keep} for i, c in sorted(clips.items()) if c}}
    with open(man_path, 'w') as fh:
        json.dump(manifest, fh, separators=(',', ':'))
    print('manifest:', [m['id'] for m in manifest['voices']])


if __name__ == '__main__':
    main()
