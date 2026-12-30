"""Compose Stillwell's background music and nature sounds as seamless loops.

Everything is synthesised here (no samples, no downloads), so the tracks are
free to use and ship inside the app for offline play.

    ~/.cache/stillwell-voice/.venv/bin/python -I tools/make_music.py samples   # 45 s previews of everything
    ~/.cache/stillwell-voice/.venv/bin/python -I tools/make_music.py build     # full loops into audio/music and audio/nature

Needs numpy, soundfile and ffmpeg.
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf
from numpy.fft import irfft, rfft, rfftfreq

SR = 32000
LOOP = 144.0  # seconds; every pattern below repeats evenly within it


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, attack, release):
    e = np.ones(n, dtype=np.float32)
    a, r = int(attack * SR), int(release * SR)
    if a:
        e[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    if r:
        e[-r:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, r))
    return e


class Track:
    def __init__(self, seed, loop=LOOP):
        self.n = int(loop * SR)
        self.buf = np.zeros((2, self.n + int(30 * SR)), dtype=np.float32)
        self.rng = np.random.default_rng(seed)

    def add(self, start, sig, pan=0.0):
        i = int(start * SR) % self.n
        left, right = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
        if sig.ndim == 1:
            sig = np.vstack([sig * left, sig * right])
        end = min(i + sig.shape[1], self.buf.shape[1])
        self.buf[:, i:end] += sig[:, : end - i]

    def pad(self, start, midi, dur, level=1.0, harm=(1, 0.35, 0.15, 0.06), attack=4, release=5, trem=0.0):
        n = int((dur + release) * SR)
        t = np.arange(n) / SR
        out = np.zeros((2, n), dtype=np.float32)
        f0 = hz(midi)
        for ch, cents in enumerate((-4, 4)):
            f = f0 * 2 ** (cents / 1200)
            vib = 1 + 0.0015 * np.sin(2 * np.pi * 0.21 * t + self.rng.uniform(0, 6))
            for k, a in enumerate(harm, 1):
                if f * k > 9000:
                    break
                ph = self.rng.uniform(0, 2 * np.pi)
                out[ch] += a * np.sin(2 * np.pi * f * k * np.cumsum(vib) / SR + ph)
        e = env(n, attack, release)
        if trem:
            e = e * (1 - trem * (0.5 + 0.5 * np.sin(2 * np.pi * 0.17 * t)))
        self.add(start, out * e * level / 3)

    def strike(self, start, midi, level=1.0, partials=((1, 1, 6), (2.0, 0.25, 2.5), (3.0, 0.08, 1.2), (4.0, 0.04, 0.6)),
               pan=0.0, length=9):
        n = int(length * SR)
        t = np.arange(n) / SR
        sig = np.zeros(n, dtype=np.float32)
        f0 = hz(midi)
        for ratio, amp, decay in partials:
            f = f0 * ratio
            if f > 12000:
                continue
            sig += amp * np.sin(2 * np.pi * f * t) * np.exp(-t * (4.6 / decay))
            sig += 0.3 * amp * np.sin(2 * np.pi * (f + 0.8) * t) * np.exp(-t * (4.6 / decay))  # slow beating
        sig *= np.minimum(1, t / 0.006)
        self.add(start, sig * level / 2, pan)

    def noise(self, kind, level, shape=None):
        n = self.buf.shape[1]
        out = np.zeros((2, n), dtype=np.float32)
        f = rfftfreq(n, 1 / SR)
        f[0] = 1
        tilt = 1 / np.sqrt(f) if kind == 'pink' else 1 / f
        tilt *= 1 / np.sqrt(1 + (f / (5000 if kind == 'pink' else 900)) ** 4)
        for ch in range(2):
            x = irfft(rfft(self.rng.standard_normal(n)) * tilt, n)
            out[ch] = x / np.sqrt(np.mean(x ** 2))
        if shape is not None:
            out *= shape(np.arange(n) / SR)
        self.buf += out * level

    def chirp(self, start, f0, f1, dur, level, pan=0.0, fm=0.0, fm_rate=0.0, harm=0.15):
        """A short pitch glide (birdsong, bubbles). f0 -> f1 over dur seconds."""
        n = max(2, int(dur * SR))
        t = np.arange(n) / SR
        f = f0 * (f1 / f0) ** (t / dur)
        if fm:
            f = f * (1 + fm * np.sin(2 * np.pi * fm_rate * t))
        ph = 2 * np.pi * np.cumsum(f) / SR
        sig = np.sin(ph) + harm * np.sin(2 * ph)
        e = np.sin(np.pi * np.minimum(1, t / dur)) ** 1.5
        self.add(start, (sig * e * level).astype(np.float32), pan)

    def finish(self, reverb=0.35, decay=3.5, target=-24):
        x = self.buf
        if reverb:
            m = x.shape[1]
            ln = int(decay * SR)
            t = np.arange(ln) / SR
            f = rfftfreq(m, 1 / SR)
            dark = 1 / np.sqrt(1 + (f / 4500) ** 2)
            wet = np.zeros_like(x)
            for ch in range(2):
                ir = self.rng.standard_normal(ln) * np.exp(-t * (6.9 / decay))
                ir[: int(0.03 * SR)] = 0
                ir /= np.sqrt(np.sum(ir ** 2))
                wet[ch] = irfft(rfft(x[ch], m) * rfft(ir, m) * dark, m)[:m]
            x = x * (1 - reverb) + wet * reverb * 2.2
        # fold everything past the loop end back onto the start: a seamless loop
        loop = x[:, : self.n].copy()
        tail = x[:, self.n:]
        k = 0
        while k < tail.shape[1]:
            seg = tail[:, k: k + self.n]
            loop[:, : seg.shape[1]] += seg
            k += self.n
        loop -= loop.mean(axis=1, keepdims=True)
        rms = np.sqrt(np.mean(loop ** 2))
        loop *= 10 ** (target / 20) / rms
        peak = np.max(np.abs(loop))
        loop *= min(1.0, 10 ** (-3 / 20) / peak)
        return loop


# -------------------------------------------------------------------------
# The eight tracks
# -------------------------------------------------------------------------
FMAJ9 = [41, 48, 57, 64, 67]
CMAJ9_E = [40, 48, 55, 62, 71]
AM9 = [45, 52, 60, 67, 71]
GSUS = [43, 50, 57, 60, 62]


def pads():
    tr = Track(1)
    for rep in range(3):
        for i, ch in enumerate([FMAJ9, CMAJ9_E, AM9, GSUS]):
            for m in ch:
                tr.pad(rep * 48 + i * 12, m, 13, level=0.55)
    return tr.finish(0.4)


def drone():
    tr = Track(2)
    for m, lv in [(38, 1.0), (45, 0.7), (50, 0.5), (57, 0.18)]:
        tr.pad(0, m, LOOP, level=lv, harm=(1, 0.5, 0.2, 0.1, 0.05), attack=8, release=8, trem=0.25)
    for k in range(6):
        tr.pad(k * 24 + 6, [54, 57, 62, 52, 57, 59][k], 14, level=0.22, attack=6, release=7)
    return tr.finish(0.35, 4.5)


def bowls():
    tr = Track(3)
    for m, lv in [(38, 0.35), (45, 0.2)]:
        tr.pad(0, m, LOOP, level=lv, harm=(1, 0.2), attack=10, release=10)
    bowl = ((1, 1, 9), (2.71, 0.42, 6), (5.15, 0.2, 3.5), (8.4, 0.08, 2))
    notes = [50, 57, 62, 54, 59, 50, 64, 57, 62, 52, 57, 50]
    for i, m in enumerate(notes):
        tr.strike(i * 12 + tr.rng.uniform(0, 2), m, level=0.6, partials=bowl, pan=tr.rng.uniform(-0.5, 0.5), length=14)
    return tr.finish(0.3, 4)


def piano():
    tr = Track(4)
    for rep in range(6):
        for m in ([41, 48, 57, 64] if rep % 2 == 0 else [36, 43, 52, 59]):
            tr.pad(rep * 24, m, 25, level=0.22, harm=(1, 0.2), attack=5, release=6)
    scale = [60, 62, 64, 67, 69, 72, 74, 76, 79]
    t = 0.5
    prev = 4
    while t < LOOP - 1:
        prev = int(np.clip(prev + tr.rng.integers(-2, 3), 0, len(scale) - 1))
        tr.strike(t, scale[prev], level=tr.rng.uniform(0.35, 0.6), pan=tr.rng.uniform(-0.4, 0.4), length=6)
        if tr.rng.random() < 0.2:
            tr.strike(t + 0.02, scale[max(0, prev - 2)] - 12, level=0.3, length=6)
        t += tr.rng.choice([2.0, 2.5, 3.0, 4.0])
    return tr.finish(0.38)


def night():
    tr = Track(5)
    for m, lv in [(72, 0.5), (79, 0.4), (88, 0.25), (60, 0.35)]:
        tr.pad(0, m, LOOP, level=lv, harm=(1, 0.1), attack=10, release=10, trem=0.4)
    arp = [84, 79, 88, 86, 79, 84, 91, 88]
    glass = ((1, 1, 4), (2.0, 0.15, 1.5), (3.0, 0.05, 0.8))
    for i in range(int(LOOP / 1.5)):
        if tr.rng.random() < 0.7:
            tr.strike(i * 1.5, arp[i % len(arp)], level=0.18, partials=glass, pan=np.sin(i * 0.7) * 0.6, length=5)
    return tr.finish(0.5, 5)


def ocean():
    tr = Track(6)
    tr.noise('brown', 0.6, lambda t: 0.35 + 0.65 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 9.6 - 1.2)) ** 2)
    for rep in range(6):
        for m in ([41, 48, 57, 64] if rep % 2 == 0 else [45, 52, 60, 64]):
            tr.pad(rep * 24, m, 25, level=0.3, attack=6, release=6)
    return tr.finish(0.25)


def rain():
    tr = Track(7)
    tr.noise('pink', 0.5)
    for rep in range(6):
        for m in (AM9 if rep % 2 == 0 else FMAJ9):
            tr.pad(rep * 24, m, 25, level=0.3, attack=6, release=6)
    return tr.finish(0.25)


def choir():
    tr = Track(8)
    # 'ah' vowel: weight each harmonic by three formant peaks
    def harm_for(midi):
        f0 = hz(midi)
        out = []
        for k in range(1, 22):
            f = f0 * k
            a = (np.exp(-((f - 650) / 180) ** 2) + 0.6 * np.exp(-((f - 1080) / 200) ** 2)
                 + 0.15 * np.exp(-((f - 2650) / 300) ** 2) + 0.02 / k)
            out.append(a)
        return tuple(out)
    chords = [[38, 50, 57, 60, 64], [34, 46, 53, 57, 62], [41, 48, 57, 60, 65], [36, 48, 55, 60, 64]]
    for rep in range(2):
        for i, ch in enumerate(chords):
            for m in ch:
                tr.pad(rep * 72 + i * 18, m, 19, level=0.4, harm=harm_for(m), attack=6, release=7)
    return tr.finish(0.45, 4.5)


TRACKS = {
    'pads': ('Warm pads', pads),
    'drone': ('Deep drone', drone),
    'bowls': ('Singing bowls', bowls),
    'piano': ('Soft piano', piano),
    'night': ('Night sky', night),
    'ocean': ('Ocean and pads', ocean),
    'rain': ('Rain and pads', rain),
    'choir': ('Soft choir', choir),
}



# -------------------------------------------------------------------------
# Nature sounds (60–96 s loops)
# -------------------------------------------------------------------------
def stream():
    tr = Track(11, 96)
    tr.noise('pink', 0.25, lambda t: 0.8 + 0.2 * np.sin(2 * np.pi * t / 12))
    tr.noise('brown', 0.35)
    # many tiny rising bubbles make the water sound like it is moving
    for _ in range(int(96 * 26)):
        f0 = tr.rng.uniform(450, 2200)
        tr.chirp(tr.rng.uniform(0, 96), f0, f0 * tr.rng.uniform(1.25, 1.8), tr.rng.uniform(0.012, 0.045),
                 tr.rng.uniform(0.02, 0.09), pan=tr.rng.uniform(-0.8, 0.8), harm=0)
    return tr.finish(0.2, 1.2, target=-26)


def birds():
    tr = Track(12, 96)
    tr.noise('pink', 0.05, lambda t: 0.6 + 0.4 * np.sin(2 * np.pi * t / 16) ** 2)  # leaves in a breeze
    t = 1.0
    while t < 95:
        kind = tr.rng.integers(0, 4)
        pan = tr.rng.uniform(-0.8, 0.8)
        far = tr.rng.uniform(0.35, 1.0)  # distance
        lv = 0.22 * far
        if kind == 0:  # two-note whistle
            tr.chirp(t, 2900, 2500, 0.28, lv, pan)
            tr.chirp(t + 0.38, 3300, 3150, 0.22, lv * 0.9, pan)
        elif kind == 1:  # quick trill
            base = tr.rng.uniform(3600, 4600)
            for k in range(tr.rng.integers(8, 15)):
                tr.chirp(t + k * 0.055, base * 1.05, base * 0.92, 0.04, lv * 0.7, pan)
        elif kind == 2:  # falling chirps
            for k in range(tr.rng.integers(3, 6)):
                tr.chirp(t + k * 0.16, 5200, 3100, 0.09, lv * 0.8, pan)
        else:  # warble
            tr.chirp(t, 3000, 3300, 0.7, lv * 0.7, pan, fm=0.12, fm_rate=24)
        t += tr.rng.uniform(1.5, 5.0)
    return tr.finish(0.35, 2.5, target=-28)


def rain_drops():
    tr = Track(13, 96)
    tr.noise('pink', 0.5, lambda t: 0.85 + 0.15 * np.sin(2 * np.pi * t / 24) ** 2)
    for _ in range(int(96 * 14)):  # nearby drops
        f = tr.rng.uniform(1800, 5000)
        tr.chirp(tr.rng.uniform(0, 96), f, f * 0.7, 0.012, tr.rng.uniform(0.03, 0.12), pan=tr.rng.uniform(-0.9, 0.9), harm=0)
    return tr.finish(0.25, 1.5, target=-27)


def waves():
    tr = Track(14, 96)
    swell = lambda t: 0.25 + 0.75 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 9.6 - 1.2)) ** 3
    tr.noise('brown', 0.7, swell)
    # foam: brighter hiss just after each crest
    tr.noise('pink', 0.18, lambda t: (0.5 + 0.5 * np.sin(2 * np.pi * t / 9.6 - 2.0)) ** 6)
    return tr.finish(0.2, 2.0, target=-26)


def crickets():
    tr = Track(15, 96)
    tr.noise('brown', 0.06)
    for c in range(4):
        f = tr.rng.uniform(4200, 5200)
        pan = tr.rng.uniform(-0.8, 0.8)
        lv = tr.rng.uniform(0.04, 0.09)
        period = tr.rng.uniform(0.7, 1.1)
        t = tr.rng.uniform(0, 1)
        while t < 96:
            if tr.rng.random() < 0.85:
                for k in range(3):
                    tr.chirp(t + k * 0.034, f, f * 0.98, 0.022, lv, pan, harm=0.05)
            t += period * tr.rng.uniform(0.9, 1.1)
    return tr.finish(0.3, 2.0, target=-30)


def wind():
    tr = Track(16, 96)
    tr.noise('pink', 0.3, lambda t: 0.4 + 0.6 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 19.2)) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 7.4 + 1)))
    tr.noise('brown', 0.5, lambda t: 0.6 + 0.4 * np.sin(2 * np.pi * t / 32 + 2))
    return tr.finish(0.3, 2.5, target=-27)


NATURE = {
    'stream': ('Flowing stream', stream),
    'birds': ('Forest birds', birds),
    'rain': ('Rain', rain_drops),
    'waves': ('Ocean waves', waves),
    'crickets': ('Night crickets', crickets),
    'wind': ('Wind in the trees', wind),
}

def write_mp3(x, path, seconds=None):
    if seconds:
        n = int(seconds * SR)
        x = x[:, :n].copy()
        f = int(3 * SR)
        x[:, :f] *= np.linspace(0, 1, f)
        x[:, -f:] *= np.linspace(1, 0, f)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t:
        sf.write(t.name, x.T, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', t.name, '-codec:a', 'libmp3lame', '-b:a', '96k', path], check=True)
    os.unlink(t.name)


def main():
    import json
    mode = sys.argv[1]
    if mode == 'samples':
        os.makedirs('samples', exist_ok=True)
        for prefix, table in (('music', TRACKS), ('nature', NATURE)):
            for i, (name, (label, fn)) in enumerate(table.items(), 1):
                write_mp3(fn(), os.path.join('samples', f'{prefix}-{i}-{name}.mp3'), seconds=45)
                print(prefix, name, flush=True)
        return
    # build: full loops plus a manifest for the app
    for folder, table in (('audio/music', TRACKS), ('audio/nature', NATURE)):
        os.makedirs(folder, exist_ok=True)
        for name, (label, fn) in table.items():
            write_mp3(fn(), os.path.join(folder, f'{name}.mp3'))
            print(folder, name, flush=True)
        with open(os.path.join(folder, 'manifest.json'), 'w') as fh:
            json.dump({'tracks': [{'id': k, 'label': v[0]} for k, v in table.items()]}, fh)


if __name__ == '__main__':
    main()
