"""Procedural cheerful vlog BGM (ukulele-ish Karplus-Strong plucks, e-piano stabs, bass, light drums).
Pure numpy: free, local, no licence questions. Usage: bgm.py out.wav seconds [bpm] [seed] [bright|cozy|dreamy|hype]"""
import sys, numpy as np, soundfile as sf
SR = 44100
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)
def pluck(f, dur, bright=0.5, rng=None):
    n = int(dur * SR); p = max(2, int(SR / f))
    buf = (rng.random(p) * 2 - 1)
    out = np.zeros(n)
    for i in range(n):  # Karplus-Strong
        j = i % p
        out[i] = buf[j]
        buf[j] = 0.996 * (bright * buf[j] + (1 - bright) * 0.5 * (buf[j] + buf[(j + 1) % p]))
    return out * env(n, 0.002, dur * 0.6)
def epiano(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*2*f*t) + 0.08*np.sin(2*np.pi*3*f*t)*np.exp(-t*8)
    return s * env(n, 0.01, 0.45)
def kick(): 
    n = int(0.25*SR); t = np.arange(n)/SR
    f = 50 + 90*np.exp(-t*30); return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t*14)
def snap(rng):
    n = int(0.15*SR); x = rng.standard_normal(n); x = np.diff(np.concatenate([[0], x]))  # crude highpass
    return x * env(n, 0.001, 0.045) * 0.5
def hat(rng):
    n = int(0.05*SR); x = rng.standard_normal(n); x = np.diff(np.concatenate([[0], np.diff(np.concatenate([[0], x]))]))
    return x * env(n, 0.0005, 0.012) * 0.12
def add(buf, x, at, g):
    i = int(at * SR); j = min(len(buf), i + len(x))
    if i < len(buf): buf[i:j] += x[:j - i] * g
MOODS = {  # progression (root, chord tones) in MIDI, melody scale, drums on?, stab rhythm
    "bright": ([(53, [65, 69, 72]), (50, [62, 65, 69]), (46, [58, 62, 65, 69]), (48, [60, 64, 67, 72])],
               [65, 67, 69, 72, 74, 77, 79, 81], True, (0, 1.5, 2.5)),
    "cozy": ([(48, [60, 64, 67, 71]), (45, [57, 60, 64, 67]), (41, [53, 57, 60, 64]), (43, [55, 59, 62, 65])],
             [60, 62, 64, 67, 69, 72, 74, 76], True, (0, 2)),
    "dreamy": ([(50, [62, 65, 69, 72]), (46, [58, 62, 65, 69]), (43, [55, 58, 62, 65]), (45, [57, 61, 64, 67])],
               [62, 64, 65, 69, 72, 74, 77], False, (0,)),
    "hype": ([(45, [57, 60, 64]), (41, [53, 57, 60]), (48, [60, 64, 67]), (43, [55, 59, 62])],
             [57, 60, 62, 64, 67, 69, 72], True, (0, 0.75, 1.5, 2.5, 3.25)),
}


def make(seconds, bpm=100, seed=7, mood="bright"):
    rng = np.random.default_rng(seed)
    beat = 60 / bpm; total = int((seconds + 2) * SR)
    L = np.zeros(total); R = np.zeros(total)
    # F major: F  Dm  Bb  C   (roots as MIDI)
    prog, scale, drums, stabs = MOODS.get(mood, MOODS["bright"])
    bar = 4 * beat; nbars = int(seconds / bar) + 2
    for b in range(nbars):
        root, chord = prog[b % 4]; t0 = b * bar
        for st in stabs:  # chord stabs
            for k, n in enumerate(chord):
                x = epiano(midi(n), beat * 1.2) * 0.07
                add(L, x, t0 + st * beat + k * 0.006, 1.0); add(R, x, t0 + st * beat + k * 0.009, 0.9)
        for st, n in ((0, root), (2, root), (3.5, root + 7)):
            x = pluck(midi(n - 12), beat * 0.9, 0.2, rng) * 0.5
            add(L, x, t0 + st * beat, 1); add(R, x, t0 + st * beat, 1)
        # ukulele melody: 8ths, chord-tone biased, rests for air
        for e in range(8):
            if rng.random() < (0.35 if e % 2 else 0.2): continue
            pool = [n for n in scale if (n - chord[0]) % 12 in [(c - chord[0]) % 12 for c in chord]] if e % 2 == 0 else scale
            n = int(rng.choice(pool)); x = pluck(midi(n), beat * 0.8, 0.55, rng) * 0.22
            pan = 0.35 + 0.3 * rng.random()
            add(L, x, t0 + e * beat / 2 + 0.012 * (e % 2), 1 - pan); add(R, x, t0 + e * beat / 2 + 0.012 * (e % 2), pan)
        if b == 0 or not drums: continue  # drums enter on bar 2
        for st in range(4):
            add(L, kick(), t0 + st * beat, 0.55 if st in (0, 2) else 0.0); add(R, kick(), t0 + st * beat, 0.55 if st in (0, 2) else 0.0)
            if st in (1, 3):
                s = snap(rng); add(L, s, t0 + st * beat, 0.8); add(R, s, t0 + st * beat, 0.8)
        for e in range(8):
            h = hat(rng); sw = 0.03 if e % 2 else 0
            add(L, h, t0 + e * beat / 2 + sw, 0.7); add(R, h, t0 + e * beat / 2 + sw, 1.0)
    out = np.stack([L, R], 1)[: int(seconds * SR)]
    fade = int(1.5 * SR); out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return out / (np.abs(out).max() + 1e-9) * 0.8
if __name__ == "__main__":
    secs = float(sys.argv[2]); bpm = float(sys.argv[3]) if len(sys.argv) > 3 else 100
    seed = int(sys.argv[4]) if len(sys.argv) > 4 else 7
    mood = sys.argv[5] if len(sys.argv) > 5 else "bright"
    sf.write(sys.argv[1], make(secs, bpm, seed, mood), SR)
