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


SFX = {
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

    music = build_music(cfg, N)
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
