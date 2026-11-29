"""Synthesizes Jinglera's free sound-effects pack (original works, released under CC0).

Writes assets/sfx/<id>.mp3 (44.1 kHz mono, 160 kbps) and assets/sfx/pack.json.
Usage:  python3 tools/sfx/make_sfx.py      (needs numpy, scipy and ffmpeg)
"""
import json, os, subprocess, tempfile, wave
import numpy as np
from scipy import signal

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assets", "sfx")
rng = np.random.default_rng(7)

def t_(dur): return np.arange(int(dur * SR)) / SR
def noise(dur): return rng.standard_normal(int(dur * SR))
def bp(x, lo, hi, order=4): return signal.sosfilt(signal.butter(order, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f, order=4): return signal.sosfilt(signal.butter(order, f, "low", fs=SR, output="sos"), x)
def hp(x, f, order=4): return signal.sosfilt(signal.butter(order, f, "high", fs=SR, output="sos"), x)
def env(n, a=0.005, r=0.05):
    e = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def decay(dur, tau): return np.exp(-t_(dur) / tau)
def phase(freq): return 2 * np.pi * np.cumsum(freq) / SR
def place(buf, x, at):
    i = int(at * SR); j = min(len(buf), i + len(x)); buf[i:j] += x[:j - i]; return buf
def reverb(x, tail=1.2, mix=0.25):
    ir = noise(tail) * decay(tail, tail / 5); ir = lp(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2))
    wet = signal.fftconvolve(x, ir)[:len(x) + int(tail * SR)]
    dry = np.concatenate([x, np.zeros(len(wet) - len(x))]); return dry * (1 - mix) + wet * mix
def norm(x, peak=0.89): x = x - np.mean(x); return x / (np.max(np.abs(x)) + 1e-9) * peak

# ---------------------------------------------------------------- effects
def slide_whistle(f0, f1, dur=0.95):
    t = t_(dur); k = t / dur
    f = f0 * (f1 / f0) ** (k ** 1.15) * (1 + 0.012 * np.sin(2 * np.pi * 6.5 * t))
    ph = phase(f)
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)
    breath = bp(noise(dur), 1500, 7000) * 0.012
    x = (tone + breath) * env(len(t), 0.03, 0.09)
    return reverb(x, 0.6, 0.15)

def tom(freq, dur=0.45):
    t = t_(dur); f = freq * (1 + 0.6 * np.exp(-t / 0.03))
    return np.sin(phase(f)) * decay(dur, 0.12) + bp(noise(dur), 200, 2000) * decay(dur, 0.02) * 0.3

def snare(dur=0.25, amp=1.0):
    t = t_(dur)
    return amp * (0.5 * np.sin(phase(np.full(len(t), 190.0))) * decay(dur, 0.04) + bp(noise(dur), 1200, 9000) * decay(dur, 0.06))

def cymbal(dur=1.6):
    t = t_(dur); base = 410.0
    metal = sum(signal.square(2 * np.pi * base * r * t) for r in (2, 3, 4.16, 5.43, 6.79, 8.21))
    x = hp(metal * 0.3 + noise(dur), 5500) * decay(dur, 0.32) * 0.35
    x[:int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR)); return x

def kick(dur=0.4):
    t = t_(dur); f = 50 + 90 * np.exp(-t / 0.04)
    return np.sin(phase(f)) * decay(dur, 0.15)

def rimshot():
    b = np.zeros(int(2.2 * SR))
    place(b, tom(210), 0.0); place(b, tom(150), 0.2)
    place(b, kick() * 0.9, 0.48); place(b, snare(0.2) * 0.5, 0.48); place(b, cymbal(1.6) * 0.8, 0.48)
    return reverb(b, 0.8, 0.12)

def drumroll():
    b = np.zeros(int(3.6 * SR)); at, i = 0.0, 0
    while at < 2.3:
        rate = 12 + 10 * (at / 2.3); amp = 0.35 + 0.65 * (at / 2.3) * (0.85 + 0.3 * rng.random())
        place(b, snare(0.15, amp), at); at += 1 / rate; i += 1
    place(b, kick() * 1.2, 2.35); place(b, cymbal(1.3) * 1.0, 2.35)
    return reverb(b, 1.0, 0.18)

def applause(dur=4.2):
    b = np.zeros(int(dur * SR))
    for person in range(38):
        rate = 3.6 + 2.4 * rng.random(); at = rng.random() * 0.35; centre = 900 + 2200 * rng.random(); gain = 0.4 + 0.6 * rng.random()
        while at < dur - 0.2:
            fade = min(1, at / 0.4) * (1 if at < dur - 1.4 else max(0, (dur - 0.2 - at) / 1.2))
            if rng.random() > 0.08:
                n = int((0.006 + 0.01 * rng.random()) * SR); c = bp(rng.standard_normal(n + 200), centre * 0.6, min(centre * 1.8, 12000), 2)[200:]
                place(b, c * np.exp(-np.arange(n) / (0.003 * SR)) * gain * fade, at)
            at += (1 / rate) * (0.85 + 0.3 * rng.random())
    return reverb(b, 1.4, 0.3)

def bell(freq, dur=2.2, ratio=1.4, index=3.0, tau=0.5):
    t = t_(dur); idx = index * np.exp(-t / 0.25)
    return np.sin(2 * np.pi * freq * t + idx * np.sin(2 * np.pi * freq * ratio * t)) * decay(dur, tau) * env(len(t), 0.002, 0.05)

def correct():
    b = np.zeros(int(1.8 * SR))
    for i, f in enumerate((1046.5, 1318.5, 1568.0, 2093.0)):
        place(b, bell(f, 1.2, 2.0, 1.2, 0.35) * (0.8 if i < 3 else 1.0), i * 0.09)
    return reverb(b, 0.8, 0.2)

def wrong():
    b = np.zeros(int(1.3 * SR))
    for k, at in enumerate((0.0, 0.42)):
        d = 0.32 if k == 0 else 0.6; t = t_(d)
        x = signal.sawtooth(2 * np.pi * 98 * t) + signal.sawtooth(2 * np.pi * 103.5 * t) + 0.6 * signal.square(2 * np.pi * 49 * t)
        place(b, lp(x, 1600) * env(len(t), 0.01, 0.05), at)
    return b

def ding():
    b = bell(1318.5, 2.6, 1.4, 2.2, 0.7); place(b, 0.3 * bell(2637, 1.5, 1.4, 1.0, 0.3), 0.0)
    return reverb(b, 1.0, 0.2)

def whoosh(dur=0.9):
    t = t_(dur); n = noise(dur); k = t / dur
    centre = 350 + 2600 * np.sin(np.pi * k) ** 1.5
    out = np.zeros(len(t)); blk = 512
    for i in range(0, len(t), blk):
        c = centre[i]; out[i:i + blk] = bp(n[max(0, i - 2048):i + blk], c * 0.6, min(c * 1.6, 16000), 2)[-len(out[i:i + blk]):]
    return reverb(out * np.sin(np.pi * k) ** 2, 0.7, 0.2)

def riser(dur=3.2):
    t = t_(dur); k = t / dur
    f = 110 * (16 ** (k ** 1.6))
    tone = signal.sawtooth(phase(f)) * 0.25 + signal.sawtooth(phase(f * 1.01)) * 0.25
    hiss = hp(noise(dur), 1500) * (k ** 2) * 0.6
    x = (lp(tone, 6000) + hiss) * (0.15 + 0.85 * k ** 1.8)
    x[-int(0.01 * SR):] *= np.linspace(1, 0, int(0.01 * SR)); return x

def impact(dur=2.8):
    t = t_(dur); f = 38 + 70 * np.exp(-t / 0.08)
    boom = np.sin(phase(f)) * decay(dur, 0.55)
    crack = lp(noise(dur), 4000) * decay(dur, 0.05) * 0.7
    return reverb(boom + crack, 2.0, 0.3)

def boing(dur=1.1):
    t = t_(dur); f = 170 + 150 * np.exp(-t / 0.08) + 45 * np.sin(2 * np.pi * 14 * t) * np.exp(-t / 0.35)
    x = np.sin(phase(f)) + 0.3 * np.sin(2 * phase(f)); return x * decay(dur, 0.32) * env(len(t), 0.003, 0.08)

def woodblock(freq, dur=0.12):
    t = t_(dur); return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.7 * t)) * decay(dur, 0.018) + bp(noise(dur), 2000, 8000) * decay(dur, 0.004) * 0.4

def ticktock():
    b = np.zeros(int(4.2 * SR))
    for i in range(8): place(b, woodblock(2100 if i % 2 == 0 else 1550), i * 0.5)
    return reverb(b, 0.4, 0.15)

def pips():
    b = np.zeros(int(5.9 * SR))
    for i in range(6):
        d = 0.1 if i < 5 else 0.5; t = t_(d)
        place(b, np.sin(2 * np.pi * 1000 * t) * env(len(t), 0.004, 0.006), float(i))
    return b

def laser(dur=0.45):
    t = t_(dur); f = 3200 * np.exp(-t / 0.09) + 180
    x = np.sin(phase(f) + 2.5 * np.sin(2 * np.pi * 55 * t)); return reverb(x * decay(dur, 0.18) * env(len(t), 0.002, 0.05), 0.5, 0.2)

def pop(dur=0.18):
    t = t_(dur); f = 220 + 900 * np.exp(-t / 0.012)
    return np.sin(phase(f)) * decay(dur, 0.04) * env(len(t), 0.001, 0.02) + bp(noise(dur), 800, 5000) * decay(dur, 0.003) * 0.3

def heartbeat():
    b = np.zeros(int(3.6 * SR))
    def thump(f, amp):
        d = 0.22; t = t_(d); return lp(np.sin(phase(f * (1 + 0.8 * np.exp(-t / 0.02)))) * decay(d, 0.06) * amp, 300)
    for i in range(3):
        place(b, thump(55, 1.0), i * 1.1); place(b, thump(48, 0.75), i * 1.1 + 0.28)
    return b

def brass(freq, dur, amp=1.0):
    t = t_(dur)
    x = sum(signal.sawtooth(2 * np.pi * freq * d * t) for d in (1.0, 1.004, 0.996)) / 3
    cutoff = 600 + 2600 * (1 - np.exp(-t / 0.06)) * np.exp(-t / (dur * 1.5))
    out = np.zeros(len(t)); blk = 512
    for i in range(0, len(t), blk):
        out[i:i + blk] = lp(x[max(0, i - 2048):i + blk], float(cutoff[i]), 2)[-len(out[i:i + blk]):]
    return out * env(len(t), 0.02, 0.12) * amp

def drama():
    b = np.zeros(int(3.4 * SR))
    for f, at, d in ((196.0, 0.0, 0.28), (196.0, 0.4, 0.28), (155.6, 0.8, 1.9)):
        place(b, brass(f, d) + brass(f / 2, d, 0.7), at)
    return reverb(b, 1.5, 0.25)

def fanfare():
    b = np.zeros(int(3.0 * SR))
    for f, at in ((261.6, 0.0), (329.6, 0.16), (392.0, 0.32)): place(b, brass(f, 0.2) + brass(f * 2, 0.2, 0.4), at)
    for f in (261.6, 329.6, 392.0, 523.3): place(b, brass(f, 1.4, 0.8), 0.5)
    return reverb(b, 1.4, 0.25)

def airhorn():
    b = np.zeros(int(2.0 * SR))
    for at, d in ((0.0, 0.18), (0.25, 0.18), (0.5, 1.0)):
        t = t_(d); x = np.zeros(len(t))
        for f in (349.2, 440.0, 523.3): x += signal.sawtooth(phase(f * (1 + 0.004 * np.sin(2 * np.pi * 30 * t))))
        x = np.tanh(2.5 * bp(x, 250, 4500)) * env(len(t), 0.01, 0.06); place(b, x, at)
    return reverb(b, 0.7, 0.15)

EFFECTS = [
    # id, function, colour, names (es, en, pt, fr, it, de, ca, gl, eu)
    ("slide-whistle-up", lambda: slide_whistle(480, 2100), "#e67700", ["Silbato que sube", "Slide whistle up", "Apito subindo", "Sifflet qui monte", "Fischietto che sale", "Lotusflöte hoch", "Xiulet que puja", "Asubío que sobe", "Txistu igotzailea"]),
    ("slide-whistle-down", lambda: slide_whistle(2000, 420), "#d9480f", ["Silbato que baja", "Slide whistle down", "Apito descendo", "Sifflet qui descend", "Fischietto che scende", "Lotusflöte runter", "Xiulet que baixa", "Asubío que baixa", "Txistu jaisten"]),
    ("rimshot", rimshot, "#5f3dc4", ["Ba-dum-tss", "Rimshot", "Ba-dum-tss", "Ba-dum-tss", "Ba-dum-tss", "Ba-dum-tss", "Ba-dum-tss", "Ba-dum-tss", "Ba-dum-tss"]),
    ("drum-roll", drumroll, "#364fc7", ["Redoble", "Drum roll", "Rufar de tambor", "Roulement de tambour", "Rullo di tamburo", "Trommelwirbel", "Redoble", "Redobre", "Danborrada"]),
    ("applause", applause, "#2b8a3e", ["Aplausos", "Applause", "Aplausos", "Applaudissements", "Applausi", "Applaus", "Aplaudiments", "Aplausos", "Txaloak"]),
    ("correct", correct, "#087f5b", ["Acierto", "Correct answer", "Resposta certa", "Bonne réponse", "Risposta giusta", "Richtige Antwort", "Encert", "Acerto", "Erantzun zuzena"]),
    ("wrong", wrong, "#c92a2a", ["Error", "Wrong answer", "Resposta errada", "Mauvaise réponse", "Risposta sbagliata", "Falsche Antwort", "Error", "Erro", "Erantzun okerra"]),
    ("ding", ding, "#0b7285", ["Ding", "Ding", "Ding", "Ding", "Ding", "Ding", "Ding", "Ding", "Ding"]),
    ("whoosh", whoosh, "#1864ab", ["Zas", "Whoosh", "Zás", "Whoosh", "Whoosh", "Wusch", "Zas", "Zas", "Zast"]),
    ("riser", riser, "#a61e4d", ["Subida", "Riser", "Subida", "Montée", "Salita", "Riser", "Pujada", "Subida", "Igoera"]),
    ("impact", impact, "#212529", ["Golpe", "Impact", "Impacto", "Impact", "Impatto", "Einschlag", "Cop", "Golpe", "Kolpea"]),
    ("boing", boing, "#e67700", ["Boing", "Boing", "Boing", "Boing", "Boing", "Boing", "Boing", "Boing", "Boing"]),
    ("tick-tock", ticktock, "#495057", ["Tictac", "Tick-tock", "Tique-taque", "Tic-tac", "Tic-tac", "Ticktack", "Tic-tac", "Tictac", "Tik-tak"]),
    ("time-pips", pips, "#495057", ["Señal horaria", "Time signal pips", "Sinal horário", "Top horaire", "Segnale orario", "Zeitzeichen", "Senyal horari", "Sinal horario", "Ordu-seinalea"]),
    ("laser", laser, "#5f3dc4", ["Láser", "Laser", "Laser", "Laser", "Laser", "Laser", "Làser", "Láser", "Laserra"]),
    ("pop", pop, "#0b7285", ["Pop", "Pop", "Pop", "Pop", "Pop", "Plopp", "Pop", "Pop", "Pop"]),
    ("heartbeat", heartbeat, "#c92a2a", ["Latido", "Heartbeat", "Batimento", "Battement de cœur", "Battito", "Herzschlag", "Batec", "Latexo", "Taupada"]),
    ("drama", drama, "#212529", ["Drama", "Drama sting", "Drama", "Drame", "Dramma", "Drama", "Drama", "Drama", "Drama"]),
    ("fanfare", fanfare, "#2b8a3e", ["Fanfarria", "Fanfare", "Fanfarra", "Fanfare", "Fanfara", "Fanfare", "Fanfara", "Fanfarra", "Fanfarrea"]),
    ("air-horn", airhorn, "#d9480f", ["Bocina", "Air horn", "Buzina", "Corne de brume", "Trombetta", "Drucklufthupe", "Botzina", "Bucina", "Turuta"]),
]
LANGS = ["es", "en", "pt", "fr", "it", "de", "ca", "gl", "eu", "pl"]
PL = {"slide-whistle-up": "Gwizdek w górę", "slide-whistle-down": "Gwizdek w dół", "rimshot": "Ba-dum-tss", "drum-roll": "Werbel", "applause": "Oklaski", "correct": "Dobra odpowiedź", "wrong": "Zła odpowiedź", "ding": "Ding", "whoosh": "Świst", "riser": "Narastanie", "impact": "Uderzenie", "boing": "Boing", "tick-tock": "Tik-tak", "time-pips": "Sygnał czasu", "laser": "Laser", "pop": "Pop", "heartbeat": "Bicie serca", "drama": "Dramat", "fanfare": "Fanfara", "air-horn": "Trąbka"}

def trim(x, floor_db=-55):
    x = norm(x); idx = np.nonzero(np.abs(x) > 10 ** (floor_db / 20))[0]
    end = min(len(x), idx[-1] + int(0.05 * SR)) if len(idx) else len(x)
    x = x[:end].copy(); n = min(int(0.05 * SR), len(x)); x[-n:] *= np.linspace(1, 0, n); return x
def level(x, target_db=-16.0):
    """Evens out loudness: active RMS (frames above -40 dB) to target, soft-limited so peaks stay below -1 dBFS."""
    f = 2048; frames = [x[i:i + f] for i in range(0, len(x) - f, f)]
    act = [np.sqrt(np.mean(fr ** 2)) for fr in frames if np.sqrt(np.mean(fr ** 2)) > 0.01] or [np.sqrt(np.mean(x ** 2))]
    g = 10 ** ((target_db - 20 * np.log10(np.sqrt(np.mean(np.square(act))))) / 20)
    return np.tanh(x * g * 1.3) / np.tanh(1.3) * 0.89
def write_mp3(x, path):
    pcm = (np.clip(level(trim(x)), -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp: name = tmp.name
    with wave.open(name, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", name, "-codec:a", "libmp3lame", "-b:a", "160k", path], check=True)
    os.remove(name)

os.makedirs(OUT, exist_ok=True)
items = []
for id_, fn, colour, names in EFFECTS:
    write_mp3(fn(), os.path.join(OUT, id_ + ".mp3"))
    items.append({"id": id_, "file": id_ + ".mp3", "color": colour, "names": dict(zip(LANGS, names + [PL[id_]]))})
pack = {"id": "jinglera-sfx-1", "version": 1, "license": "CC0 1.0 (public domain dedication) — original sounds synthesized for Jinglera",
        "names": dict(zip(LANGS, ["Efectos", "Sound effects", "Efeitos", "Effets", "Effetti", "Effekte", "Efectes", "Efectos", "Efektuak", "Efekty"])), "items": items}
json.dump(pack, open(os.path.join(OUT, "pack.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(items), "effects →", OUT)
