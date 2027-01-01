#!/usr/bin/env python3
"""Build the full soundtrack for a video and mux it in.

Usage: python3 plans/engine/soundtrack.py <folder>

Reads <folder>/sound.json:
  voice     voiceover file (e.g. an ElevenLabs mp3), placed at `voiceAt` seconds
  video     silent video rendered by render.js (default video.mp4)
  out       output file (default video-final.mp4)
  duration  length in seconds
  bpm, grid tempo and the time of the first downbeat of the groove (drops land on bars)
  progression  chords per bar as lists of MIDI notes, first note = bass root
  intro     chords for the intro as [[start, end, chord], ...]
  sections  [[kind, start, end], ...] with kind in intro | groove | break | full | outro
  sfx       [[time, kind, gain, extra?], ...]  (kinds: see SFX below)

All music and sound effects are synthesised here (no samples), so they are free to use.
The music is ducked under the voice (sidechain on the voice envelope) and the mix is
loudness-normalised to -14 LUFS (YouTube / Instagram / Facebook level).
Needs numpy, scipy and ffmpeg.
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
from scipy import signal

SR = 44100
rng = np.random.default_rng(7)


def tt(d):
    return np.arange(int(d * SR)) / SR


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def butter(x, kind, f, order=2):
    if kind == "band":
        b, a = signal.butter(order, [f[0] / (SR / 2), f[1] / (SR / 2)], "band")
    else:
        b, a = signal.butter(order, f / (SR / 2), kind)
    return signal.lfilter(b, a, x)


def noise(d):
    return rng.standard_normal(int(d * SR))


def sweep_noise(d, f0, f1, width=0.6, env=None):
    """noise through a band-pass whose centre glides from f0 to f1 (log), via STFT masking"""
    x = noise(d + 0.1)
    f, _, Z = signal.stft(x, SR, nperseg=1024)
    n = Z.shape[1]
    fc = np.geomspace(max(f0, 20), max(f1, 20), n)
    lf = np.log(np.maximum(f, 1))[:, None]
    mask = np.exp(-((lf - np.log(fc)[None, :]) ** 2) / (2 * width ** 2))
    _, y = signal.istft(Z * mask, SR, nperseg=1024)
    y = y[: int(d * SR)]
    y /= np.max(np.abs(y)) + 1e-9
    if env is not None:
        y *= env(np.linspace(0, 1, len(y)))
    return y


# ---------------- instruments ----------------
def kick():
    t = tt(0.5)
    f = 46 + 100 * np.exp(-t * 26)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.0)
    click = butter(noise(0.5), "low", 3000) * np.exp(-t * 260) * 0.25
    return np.tanh(1.6 * (s + click)) * 0.9


def clap():
    t = tt(0.4)
    n = butter(noise(0.4), "band", (900, 2600))
    env = sum(np.where(t >= o, np.exp(-(t - o) * 160), 0) for o in (0, 0.011, 0.023)) + np.where(t >= 0.03, np.exp(-(t - 0.03) * 18), 0) * 0.8
    return n * env * 0.5


def hat(open_=False):
    d = 0.28 if open_ else 0.07
    t = tt(d)
    return butter(noise(d), "high", 7000) * np.exp(-t * (16 if open_ else 85)) * 0.35


def crash():
    t = tt(2.6)
    n = butter(noise(2.6), "high", 4500) * np.exp(-t * 1.9)
    ring = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) for f in (3150, 4270, 5340, 6920)) * np.exp(-t * 3) * 0.05
    return (n + ring) * 0.35


def pluck(f, d=0.7, bright=1.0):
    t = tt(d)
    s = sum((1 / k ** 1.25) * np.sin(2 * np.pi * k * f * t + rng.random()) * np.exp(-t * (3.5 + k * 2.6 / bright)) for k in range(1, 9))
    return s * np.minimum(t / 0.003, 1) * 0.32


def bass_note(f, d):
    t = tt(d)
    s = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) + 0.18 * np.sin(6 * np.pi * f * t)
    env = np.minimum(t / 0.006, 1) * (0.75 + 0.25 * np.exp(-t * 8)) * np.minimum((d - t) / 0.03, 1)
    return np.tanh(1.3 * s * env) * 0.5


def pad(chord, d, cutoff):
    t = tt(d)
    s = np.zeros_like(t)
    for n in chord[1:]:
        for cents in (-9, 0, 9):
            f = midi(n) * 2 ** (cents / 1200)
            s += 2 * ((t * f + rng.random()) % 1) - 1
    s = butter(s, "low", cutoff)
    env = np.minimum(t / 0.25, 1) * np.minimum(np.maximum(d - t, 0) / 0.35, 1)
    return s * env * 0.06


# ---------------- sound effects ----------------
def fx_whoosh(d=0.6, f0=300, f1=3000, rising=False):
    env = (lambda u: np.sin(np.pi * u) ** 2) if not rising else (lambda u: u ** 2.2 * (1 - np.clip((u - 0.97) / 0.03, 0, 1)))
    return sweep_noise(d, f0, f1, 0.5, env) * 0.5


def fx_impact():
    t = tt(1.8)
    f = 32 + 48 * np.exp(-t * 5)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2)
    hit = butter(noise(1.8), "low", 1800) * np.exp(-t * 14) * 0.5
    return np.tanh(1.4 * (sub + hit)) * 0.8


def fx_riser(d=0.75):
    t = tt(d)
    tone = np.sin(2 * np.pi * np.cumsum(np.geomspace(260, 1400, len(t))) / SR) * (t / d) ** 2 * 0.12
    return fx_whoosh(d, 200, 7000, rising=True) * 0.9 + tone


def fx_knock(pitch=1.0):
    t = tt(0.25)
    s = sum(a * np.sin(2 * np.pi * f * pitch * t) * np.exp(-t * dec) for f, a, dec in ((170, 1, 28), (410, 0.6, 45), (980, 0.3, 70)))
    s += butter(noise(0.25), "band", (800, 4000)) * np.exp(-t * 400) * 0.6
    return s * 0.5


def fx_clack():
    return fx_knock(1.9) * 0.6


def fx_tick():
    t = tt(0.09)
    s = butter(noise(0.09), "band", (600, 3500)) * np.exp(-t * 140) * 0.6 + np.sin(2 * np.pi * (260 + rng.random() * 160) * t) * np.exp(-t * 70) * 0.5
    return s * 0.35


def fx_pop(f0=300, f1=900):
    t = tt(0.16)
    f = f0 + (f1 - f0) * (1 - np.exp(-t * 60))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 32) * np.minimum(t / 0.002, 1) * 0.45


def fx_blip():
    return fx_pop(900, 1600) * 0.45


def fx_sparkle(d=0.9, n=9):
    out = np.zeros(int((d + 0.6) * SR))
    for _ in range(n):
        f, o = 2300 + rng.random() * 3800, rng.random() * d
        t = tt(0.6)
        s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t * 7) * 0.12
        i = int(o * SR)
        out[i : i + len(s)] += s[: len(out) - i]
    return out


def fx_ding(f=1318.5):
    t = tt(1.8)
    return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * dec) for m, a, dec in ((1, 1, 2.2), (2.76, 0.35, 4), (5.4, 0.15, 7))) * 0.22


def fx_switch():
    out = np.zeros(int(0.15 * SR))
    for o, g in ((0, 1.0), (0.045, 0.7)):
        t = tt(0.03)
        s = butter(noise(0.03), "high", 2500) * np.exp(-t * 900) * g + np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 300) * 0.3 * g
        i = int(o * SR)
        out[i : i + len(s)] += s
    return out * 0.7


def fx_thud():
    t = tt(0.4)
    f = 48 + 60 * np.exp(-t * 30)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11) + butter(noise(0.4), "low", 600) * np.exp(-t * 30) * 0.5
    return s * 0.6


def fx_poof():
    return sweep_noise(0.45, 1500, 300, 0.7, lambda u: np.sin(np.pi * u) ** 1.5) * 0.35


def fx_swish():
    return sweep_noise(0.7, 700, 1800, 0.5, lambda u: np.sin(np.pi * u) ** 2) * 0.22


def fx_airbed(d=3.5):
    t = tt(d)
    x = butter(noise(d), "band", (120, 900)) * 0.12 + butter(noise(d), "high", 3000) * 0.02
    return x * np.minimum(t / 0.4, 1) * np.minimum((d - t) / 0.6, 1)


def fx_clink(pitch=1.0):
    t = tt(0.8)
    return sum(a * np.sin(2 * np.pi * f * pitch * t + rng.random()) * np.exp(-t * dec) for f, a, dec in ((1870, 1, 9), (2930, 0.6, 12), (4410, 0.4, 16), (6020, 0.25, 22))) * 0.18


def fx_chain(d=0.8):
    out = np.zeros(int((d + 0.8) * SR))
    for k in range(9):
        o = (k / 9) ** 1.4 * d
        c = fx_clink(0.8 + rng.random() * 0.7) * (1 - k / 10) * 0.6
        i = int(o * SR); out[i : i + len(c)] += c[: len(out) - i]
    return out


def fx_rustle(d=0.6):
    return sweep_noise(d, 2500, 5000, 0.4, lambda u: np.sin(np.pi * u) ** 2 * (0.6 + 0.4 * np.sin(u * 60) ** 2)) * 0.25


def fx_beads():
    out = np.zeros(int(0.9 * SR))
    for k in range(14):
        t = tt(0.05); f = 2600 + rng.random() * 2400
        c = (np.sin(2 * np.pi * f * t) * np.exp(-t * 120) + butter(noise(0.05), "high", 4000) * np.exp(-t * 300) * 0.4) * 0.25
        i = int((k * 0.035 + rng.random() * 0.02) * SR); out[i : i + len(c)] += c
    return out


def fx_pour(d=1.6):
    """tea being poured: bubbling band-passed noise with a gurgle"""
    t = tt(d)
    x = butter(noise(d), "band", (500, 3200)) * (0.55 + 0.45 * np.sin(2 * np.pi * (7 + 3 * np.sin(t * 5)) * t) ** 2)
    for k in range(int(d * 14)):
        a = int(rng.random() * (d - 0.06) * SR); b = tt(0.04); f = 500 + rng.random() * 900
        x[a:a + len(b)] += np.sin(2 * np.pi * f * (1 + b * 8) * b) * np.exp(-b * 90) * 0.5
    return x * np.minimum(t / 0.12, 1) * np.minimum((d - t) / 0.35, 1) * 0.3


def fx_roll(d=1.0):
    """castor wheels rolling on a wooden floor"""
    t = tt(d)
    x = butter(noise(d), "band", (60, 400)) * 0.5 * (0.7 + 0.3 * np.sin(2 * np.pi * 11 * t))
    for k in range(int(d * 9)):
        a = int((k / 9 + rng.random() * 0.02) * SR); b = tt(0.02)
        if a + len(b) < len(x): x[a:a + len(b)] += butter(noise(0.02), "band", (800, 2500)) * np.exp(-b * 200) * 0.25
    return x * np.minimum(t / 0.1, 1) * np.minimum((d - t) / 0.25, 1) * 0.6


SFX = {
    "airbed": lambda e: fx_airbed(*(e or [])), "pour": lambda e: fx_pour(*(e or [])), "roll": lambda e: fx_roll(*(e or [])), "clink": lambda e: fx_clink(*(e or [])), "chain": lambda e: fx_chain(*(e or [])),
    "rustle": lambda e: fx_rustle(*(e or [])), "beads": lambda e: fx_beads(),
    "whoosh": lambda e: fx_whoosh(*(e or [])),
    "revwhoosh": lambda e: fx_whoosh((e or [0.55])[0], 400, 5000, rising=True),
    "impact": lambda e: fx_impact(), "riser": lambda e: fx_riser(*(e or [])), "knock": lambda e: fx_knock(*(e or [])),
    "clack": lambda e: fx_clack(), "tick": lambda e: fx_tick(), "pop": lambda e: fx_pop(*(e or [])), "blip": lambda e: fx_blip(),
    "sparkle": lambda e: fx_sparkle(*(e or [])), "ding": lambda e: fx_ding(*(e or [])), "switch": lambda e: fx_switch(),
    "thud": lambda e: fx_thud(), "poof": lambda e: fx_poof(), "swish": lambda e: fx_swish(), "crash": lambda e: crash() * 0.8,
}


# ---------------- helpers ----------------
def place(buf, sig, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= buf.shape[1] or i + len(sig) <= 0:
        return
    s = sig[max(0, -i) :]
    i = max(i, 0)
    n = min(len(s), buf.shape[1] - i)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[0, i : i + n] += s[:n] * gain * l * 1.414
    buf[1, i : i + n] += s[:n] * gain * r * 1.414


def reverb(buf, length=1.4, wet=0.18, decay=3.5):
    t = tt(length)
    out = buf.copy()
    for c in range(2):
        ir = rng.standard_normal(len(t)) * np.exp(-t * decay)
        ir = butter(ir, "low", 5000)
        ir /= np.sqrt(np.sum(ir ** 2))
        out[c] += signal.fftconvolve(buf[c], ir)[: buf.shape[1]] * wet
    return out


def read_audio(path):
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), tmp], check=True)
    with wave.open(tmp) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    os.remove(tmp)
    return x


def write_wav(path, buf):
    y = np.clip(buf.T, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((y * 32767).astype(np.int16).tobytes())


# ---------------- music ----------------
def build_music(cfg, N):
    music = np.zeros((2, N))
    beat = 60.0 / cfg["bpm"]
    grid = cfg["grid"]
    prog = cfg["progression"]
    secs = cfg["sections"]
    kick_s, clap_s, hat_c, hat_o = kick(), clap(), hat(), hat(True)
    kicks = []

    def kind_at(t):
        for k, a, b in secs:
            if a <= t < b:
                return k
        return None

    # intro: soft, a little sad (it's the "before")
    for a, b, ch in cfg.get("intro", []):
        place(music, pad(ch, b - a + 0.4, 700), a, 2.0)
        n = 0
        tq = a
        while tq < b - 0.05:
            note = ch[1 + (n % (len(ch) - 1))] + (12 if n % 4 == 3 else 0)
            place(music, butter(pluck(midi(note), 1.0, 0.6), "low", 1800), tq, 1.3, -0.3 + 0.6 * (n % 2))
            n += 1
            tq += beat
    # beat grid from the first downbeat to the end
    nb = int((cfg["duration"] - grid) / beat) + 2
    for i in range(nb):
        tb = grid + i * beat
        k = kind_at(tb)
        if k in (None, "intro", "break"):
            continue
        bar, pos = divmod(i, 4)
        ch = prog[bar % len(prog)]
        outro = k == "outro"
        fade = 1.0
        if outro:
            a = [s for s in secs if s[0] == "outro"][0]
            fade = max(0.0, 1 - (tb - a[1]) / (a[2] - a[1]))
        # drums
        if not outro or tb < [s for s in secs if s[0] == "outro"][0][1] + 4 * beat:
            place(music, kick_s, tb, 0.9 * fade); kicks.append(tb)
        if k == "full" or (k == "groove" and i >= 8):
            if pos in (1, 3):
                place(music, clap_s, tb, 0.55 * fade, 0.05)
        if k in ("groove", "full"):
            place(music, hat_o if k == "full" else hat_c, tb + beat / 2, 0.5, 0.25)
            if k == "full":
                place(music, hat_c, tb + beat / 4, 0.3, -0.25); place(music, hat_c, tb + 3 * beat / 4, 0.3, -0.25)
        # bass (off-beat in groove, rolling 8ths in full)
        root = midi(ch[0])
        if k == "groove":
            place(music, bass_note(root, beat * 0.42), tb + beat / 2, 0.55)
        elif k == "full":
            place(music, bass_note(root, beat * 0.4), tb, 0.5); place(music, bass_note(root * 2, beat * 0.4), tb + beat / 2, 0.45)
        elif outro and fade > 0.3 and pos == 0:
            place(music, bass_note(root, beat * 3.6), tb, 0.45 * fade)
        # pad once per bar
        if pos == 0:
            cut = {"groove": 1500, "full": 2600, "outro": 1200}[k]
            place(music, pad(ch, beat * 4 + 0.35, cut), tb, 1.25 * max(fade, 0.35))
        # arpeggio plucks on 8ths
        tones = ch[1:]
        arp = [tones[0], tones[1], tones[2], tones[0] + 12, tones[2], tones[1], tones[0] + 12, tones[2]]
        for h in range(2):
            idx = pos * 2 + h
            note = arp[idx] + (12 if k == "full" else 0)
            place(music, pluck(midi(note), 0.5, 1.2 if k == "full" else 0.9), tb + h * beat / 2, (0.34 if k == "full" else 0.28) * fade, -0.35 + 0.7 * (idx % 2))
    # final chord ringing out
    last = cfg.get("final_chord")
    if last:
        a, ch = last
        place(music, pad(ch, cfg["duration"] - a, 1800), a, 2.2)
        for j, n in enumerate(ch[1:] + [ch[1] + 12]):
            place(music, pluck(midi(n), 2.5, 0.8), a + j * 0.06, 0.8)
    # crash on the drops
    for k, a, b in secs:
        if k == "full":
            place(music, crash(), a, 0.7)

    # sidechain pump from the kick on everything
    pump = np.ones(N)
    for tk in kicks:
        i = int(tk * SR)
        seg = tt(0.35)
        g = 1 - 0.35 * np.exp(-seg / 0.09)
        n = min(len(g), N - i)
        if n > 0:
            pump[i : i + n] = np.minimum(pump[i : i + n], g[:n])
    music *= pump
    # break: short tail only
    for k, a, b in secs:
        if k == "break":
            i0, i1 = int(a * SR), int(b * SR)
            ramp = np.exp(-np.arange(i1 - i0) / (0.08 * SR))
            music[:, i0:i1] *= ramp
    return reverb(music, 1.6, 0.16, 3.0)


# ---------------- cinematic / eastern style (daf, oud-like pluck, strings, soft choir) ----------------
def dum():
    t = tt(0.5)
    f = 62 + 40 * np.exp(-t * 18)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + butter(noise(0.5), "low", 380) * np.exp(-t * 25) * 0.5) * 0.8


def tak(jingle=False):
    t = tt(0.3)
    s = butter(noise(0.3), "band", (1800, 5200)) * np.exp(-t * 60) * 0.5 + np.sin(2 * np.pi * 610 * t) * np.exp(-t * 45) * 0.25
    if jingle:
        s += butter(noise(0.3), "high", 6500) * np.exp(-t * 14) * 0.22
    return s * 0.7


def oud(f, d=0.9, bright=1.0):
    t = tt(d)
    bend = 1 + 0.012 * np.exp(-t * 45)
    ph = 2 * np.pi * np.cumsum(f * bend) / SR
    s = sum((1 / k ** 1.05) * np.sin(k * ph + rng.random()) * np.exp(-t * (5 + k * 3.2 / bright)) for k in range(1, 11))
    s += butter(noise(d), "band", (1500, 4000)) * np.exp(-t * 200) * 0.15
    return s * np.minimum(t / 0.002, 1) * 0.3


def strings(chord, d, cutoff, octave=0):
    t = tt(d)
    s = np.zeros_like(t)
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5.2 * t)
    for n in chord[1:]:
        for cents in (-7, 0, 7):
            f = midi(n + octave) * 2 ** (cents / 1200)
            s += 2 * ((np.cumsum(f * vib) / SR + rng.random()) % 1) - 1
    s = butter(s, "low", cutoff)
    env = np.minimum(t / 0.7, 1) * np.minimum(np.maximum(d - t, 0) / 0.6, 1)
    return s * env * 0.05


def choir(chord, d):
    t = tt(d)
    s = np.zeros_like(t)
    for n in chord[1:]:
        for cents in (-10, 0, 10):
            s += 2 * ((t * midi(n) * 2 ** (cents / 1200) + rng.random()) % 1) - 1
    s = butter(s, "band", (550, 900)) * 0.8 + butter(s, "band", (1050, 1400)) * 0.5
    env = np.minimum(t / 1.0, 1) * np.minimum(np.maximum(d - t, 0) / 0.8, 1)
    return s * env * 0.05


def build_cinematic(cfg, N):
    music = np.zeros((2, N))
    beat = 60.0 / cfg["bpm"]
    grid, prog, secs = cfg["grid"], cfg["progression"], cfg["sections"]
    mel = cfg.get("melody", [])
    D_, T_, TJ = dum(), tak(), tak(True)
    kind_at = lambda t: next((k for k, a, b in secs if a <= t < b), None)
    # intro drone
    for k, a, b in secs:
        if k == "intro":
            ch = prog[0]
            d = b - a + 0.5
            tq = tt(d)
            drone = (np.sin(2 * np.pi * midi(ch[0]) * tq) + 0.5 * np.sin(2 * np.pi * midi(ch[0] + 7) * tq)) * 0.12
            place(music, drone * np.minimum(tq / 1.0, 1) * np.minimum((d - tq) / 0.5, 1), a, 1.0)
            place(music, strings(ch, d, 600, -12), a, 1.4)
            for j, n in enumerate([74, 75, 78, 74]):
                place(music, butter(oud(midi(n - 12), 1.4, 0.7), "low", 2500), a + 0.4 + j * 0.75, 0.7, -0.2)
    nb = int((cfg["duration"] - grid) / beat) + 2
    outro = next((s for s in secs if s[0] == "outro"), None)
    for i in range(nb):
        tb = grid + i * beat
        k = kind_at(tb)
        if k in (None, "intro", "break"):
            continue
        bar, pos = divmod(i, 4)
        ch = prog[bar % len(prog)]
        fade = 1.0 if k != "outro" else max(0.0, 1 - (tb - outro[1]) / (outro[2] - outro[1]))
        big = k == "full"
        # percussion: dum . tak dum | tak tak
        if k in ("groove", "full") or (k == "build" and pos == 0):
            if pos in (0, 2):
                place(music, D_, tb, (1.0 if big else 0.85) * fade)
                place(music, bass_note(midi(ch[0]), beat * 0.9), tb, 0.5 * fade)
            if k != "build":
                if pos == 1: place(music, TJ if big else T_, tb + beat / 2, 0.6, 0.2)
                if pos == 3: place(music, T_, tb, 0.55, -0.2); place(music, TJ if big else T_, tb + beat / 2, 0.5, 0.2)
                if big: place(music, hat(), tb + beat / 4, 0.25, 0.4); place(music, hat(), tb + 3 * beat / 4, 0.25, -0.4)
        if k == "outro" and pos == 0 and fade > 0.4:
            place(music, D_, tb, 0.5 * fade)
        # strings (+ choir in the big section) once per bar
        if pos == 0:
            place(music, strings(ch, beat * 4 + 0.6, 3200 if big else 1900), tb, 1.5 * max(fade, 0.4))
            if big or k == "outro":
                place(music, choir(ch, beat * 4 + 0.8), tb, 1.3 * max(fade, 0.4))
        # oud melody on 8ths
        if mel and k in ("build", "groove", "full", "outro"):
            line = mel[bar % len(mel)]
            for h in range(2):
                n = line[pos * 2 + h]
                if n is None:
                    continue
                n = n + (0 if big else -12)
                place(music, oud(midi(n), 0.9, 1.3 if big else 1.0), tb + h * beat / 2, (0.55 if big else 0.5) * fade, -0.25 + 0.5 * ((pos * 2 + h) % 2))
                if big:
                    place(music, oud(midi(n - 12), 0.9, 0.9), tb + h * beat / 2, 0.3, 0.3)
    last = cfg.get("final_chord")
    if last:
        a, ch = last
        place(music, strings(ch, cfg["duration"] - a, 2000), a, 2.0)
        place(music, choir(ch, cfg["duration"] - a), a, 1.6)
        for j, n in enumerate(ch[1:]):
            place(music, oud(midi(n), 2.5, 0.8), a + j * 0.08, 0.6)
        place(music, dum(), a, 0.8)
    for k, a, b in secs:
        if k in ("full", "build"):
            place(music, crash(), a, 0.45)
        if k == "break":
            i0, i1 = int(a * SR), int(b * SR)
            music[:, i0:i1] *= np.exp(-np.arange(i1 - i0) / (0.1 * SR))
    return reverb(music, 2.4, 0.26, 2.2)


def main():
    folder = sys.argv[1]
    cfg = json.load(open(os.path.join(folder, "sound.json")))
    N = int(cfg["duration"] * SR)

    voice = np.zeros(N)
    v = read_audio(os.path.join(folder, cfg["voice"]))
    v = butter(v, "high", 70)
    i0 = int(cfg.get("voiceAt", 0) * SR)
    voice[i0 : i0 + len(v)] = v[: N - i0]
    vrms = np.sqrt(np.mean(v[np.abs(v) > 0.02] ** 2))

    music = build_cinematic(cfg, N) if cfg.get("style") == "cinematic" else build_music(cfg, N)
    mrms = np.sqrt(np.mean(music ** 2)) + 1e-9
    music *= vrms / mrms * 10 ** (cfg.get("musicDb", -13) / 20)

    # duck the music under the voice
    env = np.abs(voice)
    win = int(0.03 * SR)
    env = np.sqrt(np.convolve(env ** 2, np.ones(win) / win, "same"))
    act = np.clip(env / (vrms * 0.35), 0, 1)
    sm = np.zeros(N)
    a_up, a_dn = np.exp(-1 / (0.02 * SR)), np.exp(-1 / (0.35 * SR))
    # one-pole follower (fast attack, slow release) using lfilter on the two regimes
    sm = signal.lfilter([1 - a_dn], [1, -a_dn], act)
    sm = np.maximum(sm, signal.lfilter([1 - a_up], [1, -a_up], act))
    duck = 10 ** (cfg.get("duckDb", -6) * np.clip(sm, 0, 1) / 20)
    music *= duck

    sfx = np.zeros((2, N))
    for ev in cfg["sfx"]:
        t, kind, gain = ev[0], ev[1], ev[2]
        extra = ev[3] if len(ev) > 3 else None
        pan = (rng.random() - 0.5) * 0.4
        place(sfx, SFX[kind](extra), t, gain, pan)
    sfx = reverb(sfx, 0.9, 0.12, 5)
    srms = vrms * 10 ** (cfg.get("sfxDb", -4) / 20)
    sfx *= srms / 0.25

    mix = music + sfx + np.vstack([voice, voice])
    if os.environ.get("STEMS"):
        for name, b in (("music", music), ("sfx", sfx), ("voice", np.vstack([voice, voice]))):
            write_wav(os.path.join(folder, f"_stem-{name}.wav"), b * 0.5)
    fade = int(0.6 * SR)
    mix[:, -fade:] *= np.linspace(1, 0, fade)
    peak = np.max(np.abs(mix))
    mix = np.tanh(mix / peak * 1.2) / np.tanh(1.2) * 0.89

    raw = os.path.join(folder, "_mix.wav")
    write_wav(raw, mix)
    # loudness normalise (two pass) and mux with the video
    meas = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                          capture_output=True, text=True).stderr
    j = json.loads(meas[meas.rindex("{") : meas.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}"
          f":measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
    video = os.path.join(folder, cfg.get("video", "video.mp4"))
    out = os.path.join(folder, cfg.get("out", "video-final.mp4"))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-i", raw, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-af", ln + ",aresample=48000", "-c:a", "aac", "-b:a", "256k", "-t", str(cfg["duration"]), "-movflags", "+faststart", out], check=True)
    if cfg.get("keepMix"):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", ln, os.path.join(folder, "soundtrack.wav")], check=True)
    os.remove(raw)
    print("final video:", out)


if __name__ == "__main__":
    main()
