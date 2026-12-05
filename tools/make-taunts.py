"""Kiwi Kart taunt generator: Kokoro TTS + per-character pitch/formant shift + synthesised stinger.

Usage: pip install kokoro-onnx soundfile; put kokoro-v1.0.onnx and voices-v1.0.bin (kokoro-onnx GitHub
releases) in the working folder; run `python3 tools/make-taunts.py out`. Copy out/taunts/<id>/ into
public/audio/taunts/ and update the TAUNTS table in src/audio/taunts.ts from out/taunts/manifest.json
(text and seconds). Keep LINES here and TAUNTS there in step.
"""
import json, os, subprocess, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

SR = 24000
OUT = sys.argv[1] if len(sys.argv) > 1 else "out"

# id: (display name, voice, lang, speed, pitch factor, stinger)
CAST = {
    "kiri":    ("Kiri",        "af_heart",    "en-us", 1.10, 1.38, "boop"),
    "rascal":  ("Rascal",      "am_puck",     "en-us", 1.15, 1.45, "squawk"),
    "flick":   ("Flick",       "af_sky",      "en-us", 1.30, 1.60, "chirps"),
    "kora":    ("Kora",        "bf_lily",     "en-gb", 1.05, 1.40, "splash"),
    "stomper": ("Stomper",     "am_michael",  "en-us", 1.00, 1.22, "stomp"),
    "hunta":   ("Hunta",       "am_fenrir",   "en-us", 1.15, 1.30, "woofwoof"),
    "tua":     ("Tua",         "bm_george",   "en-gb", 0.88, 1.12, "gong"),
    "boomer":  ("Boomer",      "am_onyx",     "en-us", 1.00, 1.12, "boom"),
    "fleecy":  ("Fleecy",      "bf_emma",     "en-gb", 1.05, 1.40, "boing"),
    "wiri":    ("Wiri",        "am_echo",     "en-us", 1.20, 1.58, "clicks"),
    "mo":      ("Mo",          "bf_isabella", "en-gb", 0.95, 1.32, "hoot"),
    "nan":     ("Gumboot Nan", "bf_alice",    "en-gb", 1.00, 1.15, "teacup"),
}

# id -> list of (moment, display text, spoken text or None)
LINES = {
    "kiri": [
        ("start",    "Kia ora! Gumboots laced, let's go!", None),
        ("overtake", "Beep beep! Fluffy coming through!", None),
        ("hit",      "Sorry, mate! Ka pai throw, if I do say so.", "Sorry, mate! Kah pie throw, if I do say so."),
        ("boost",    "Wheeee! Round and fast!", None),
        ("win",      "Sweet as! Kiwi on top!", None),
        ("ouch",     "Oi! My fluff!", "Oy! My fluff!"),
    ],
    "rascal": [
        ("start",    "Ooh, what does this button do?", None),
        ("overtake", "Hehe! Nicked your spot!", "Hee hee! Nicked your spot!"),
        ("hit",      "Gotcha! A kea's gotta kea.", "Gotcha! A kee-ah's gotta kee-ah."),
        ("boost",    "Orange flash! See ya!", None),
        ("win",      "Too cheeky to catch!", None),
        ("ouch",     "Hey! That was MY trick!", "Hey! That was my trick!"),
    ],
    "flick": [
        ("start",    "Ready-ready-ready, go go go!", "Ready, ready, ready, go go go!"),
        ("overtake", "Zip! Zip! Flitted right past ya!", None),
        ("hit",      "Tag, you're it!", None),
        ("boost",    "Flutter, flutter, WHOOSH!", "Flutter, flutter, whoosh!"),
        ("win",      "Did anyone see me? I was SO fast!", "Did anyone see me? I was so fast!"),
        ("ouch",     "Wobbly! Wobbly! I'm fine!", None),
    ],
    "kora": [
        ("start",    "Surf's up, little legs!", None),
        ("overtake", "Sliiide on by!", "Slide on by!"),
        ("hit",      "Splash! Hope you packed a towel.", None),
        ("boost",    "Catching a wave!", None),
        ("win",      "Smallest penguin, biggest trophy!", None),
        ("ouch",     "Brrr! Wipeout!", "Brrr! Wipe out!"),
    ],
    "stomper": [
        ("start",    "Red shield up. Nobody passes.", None),
        ("overtake", "Stomp, stomp! Step aside!", None),
        ("hit",      "That's my lane, mate.", None),
        ("boost",    "Long legs, long strides!", None),
        ("win",      "Held the line! Hard out!", None),
        ("ouch",     "Hey! I was standing there!", None),
    ],
    "hunta": [
        ("start",    "Woof! Let's round 'em up!", "Woof! Let's round them up!"),
        ("overtake", "Get in behind!", None),
        ("hit",      "Herded ya!", "Herded ya! Woof!"),
        ("boost",    "Zoomies! ZOOMIES!", "Zoomies! Zoomies!"),
        ("win",      "Who's a good racer? ME!", "Who's a good racer? Me!"),
        ("ouch",     "Awww, not the ears!", "Aww, not the ears!"),
    ],
    "tua": [
        ("start",    "I have seen... many starts.", "I have seen. Many starts."),
        ("overtake", "Patience. Passing you... now.", "Patience. Passing you. Now."),
        ("hit",      "Two hundred million years of aim.", None),
        ("boost",    "Even I can hurry. Sometimes.", None),
        ("win",      "Slow and steady... and first.", "Slow and steady. And first."),
        ("ouch",     "Hmm. Rude.", None),
    ],
    "boomer": [
        ("start",    "BOOM! Big bird's here!", "Boom! Big bird's here!"),
        ("overtake", "Coming through! Mossy and mighty!", None),
        ("hit",      "Pav Splat! Flat as a pav!", "Pav splat! Flat as a pav!"),
        ("boost",    "Boom, boom, BOOOM!", "Boom, boom, boooom!"),
        ("win",      "Can't fly? Don't need to!", None),
        ("ouch",     "Oof! Who threw that?", None),
    ],
    "fleecy": [
        ("start",    "Baa-dy or not, here I come!", "Bah-dy or not, here I come!"),
        ("overtake", "Fluffing past ya!", None),
        ("hit",      "Ewe just got wooled!", "You just got wooled!"),
        ("boost",    "Boing, boing, boing!", None),
        ("win",      "Shear brilliance!", None),
        ("ouch",     "Baaa! My good fleece!", "Baaah! My good fleece!"),
    ],
    "wiri": [
        ("start",    "Antennae up! Let's race!", None),
        ("overtake", "Skitter skitter, see ya later!", None),
        ("hit",      "Bonk! Armour wins!", None),
        ("boost",    "Six legs, hard out!", None),
        ("win",      "Small bug, big win!", None),
        ("ouch",     "Ow! Good thing I'm crunchy.", None),
    ],
    "mo": [
        ("start",    "Hoo! I see every corner.", "Hoo! I see every corner."),
        ("overtake", "Hoo-hoo! Too slow!", "Hoo hoo! Too slow!"),
        ("hit",      "I saw that coming. You didn't.", None),
        ("boost",    "Night vision, full speed!", None),
        ("win",      "More... pork? No. More WINNING.", "More pork? No. More winning!"),
        ("ouch",     "Hoo-ouch!", "Hoo! Ouch!"),
    ],
    "nan": [
        ("start",    "Right, dears. Put the jug on, this won't take long.", None),
        ("overtake", "Excuse me, sweetheart! Nan's coming through!", None),
        ("hit",      "Have a gumboot, love!", None),
        ("boost",    "Hold onto your cardigans!", None),
        ("win",      "Back in my day, we raced on a metal road. Uphill!", None),
        ("ouch",     "Ooh! You cheeky little so-and-so!", None),
    ],
}

# ---------- stingers (synthesised, 24 kHz) ----------
def env(n, a=0.005, r=0.08):
    t = np.arange(n) / SR
    e = np.minimum(1, t / a) * np.exp(-t / r)
    return e

def tone(f0, f1, dur, wave="sine", r=0.08):
    n = int(dur * SR)
    f = np.geomspace(f0, f1, n)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) if wave == "sine" else np.sign(np.sin(ph)) * 0.5 + np.sin(ph) * 0.5
    return x * env(n, r=r)

def gap(d): return np.zeros(int(d * SR))
rng = np.random.default_rng(7)

def noise(dur, r=0.05, lp=0.5):
    n = int(dur * SR); x = rng.standard_normal(n)
    y = np.zeros(n); a = lp
    for i in range(1, n): y[i] = y[i - 1] + a * (x[i] - y[i - 1])
    return y / (np.abs(y).max() + 1e-9) * env(n, r=r)

def stinger(kind):
    if kind == "boop":     s = np.concatenate([tone(520, 780, .09), gap(.03), tone(660, 990, .12)])
    elif kind == "squawk": s = np.concatenate([tone(1400, 2200, .07, "sq", .05), tone(2100, 1300, .1, "sq", .06)]) * .6
    elif kind == "chirps": s = np.concatenate([np.concatenate([tone(2500 + 300 * i, 3600 + 300 * i, .04, r=.02), gap(.02)]) for i in range(5)])
    elif kind == "splash": s = noise(.28, .09, .35); s[:3600] += tone(900, 300, .15) * .3
    elif kind == "stomp":  s = np.concatenate([tone(140, 60, .12, r=.05) + noise(.12, .03, .1) * .4, gap(.08), tone(140, 60, .12, r=.05) + noise(.12, .03, .1) * .4])
    elif kind == "woofwoof":
        b = lambda: (tone(420, 260, .13, "sq", .05) * .5 + noise(.13, .04, .25) * .5)
        s = np.concatenate([b(), gap(.06), b()])
    elif kind == "gong":   s = sum(tone(f, f, .6, r=.2) * a for f, a in [(196, 1), (392.7, .4), (588, .2), (731, .15)]) * .6
    elif kind == "boom":   s = tone(110, 38, .55, r=.25) * 1.2
    elif kind == "boing":
        n = int(.35 * SR); t = np.arange(n) / SR
        f = 300 + 250 * np.sin(2 * np.pi * 14 * t) * np.exp(-t / .15) + 200 * t
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, r=.14)
    elif kind == "clicks": s = np.concatenate([np.concatenate([noise(.012, .004, .9), gap(.045 if i % 2 else .03)]) for i in range(6)])
    elif kind == "hoot":
        def h(f):
            n = int(.22 * SR); t = np.arange(n) / SR
            ff = f * (1 + .02 * np.sin(2 * np.pi * 6 * t))
            return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.minimum(1, t / .04) * np.exp(-t / .12)
        s = np.concatenate([h(520), gap(.05), h(440)])
    elif kind == "teacup": s = sum(tone(f, f, .6, r=.12) * a for f, a in [(2637, .5), (3951, .3), (5274, .2)]) * .5
    else: s = gap(.01)
    return (s / (np.abs(s).max() + 1e-9) * 0.55).astype(np.float32)

# ---------- render ----------
def run(cmd): subprocess.run(cmd, check=True, capture_output=True)

def main():
    k = Kokoro("kokoro.onnx", "voices.bin")
    os.makedirs(f"{OUT}/raw", exist_ok=True)
    manifest = {"format": "mp3 44.1 kHz mono", "characters": {}}
    for cid, (name, voice, lang, speed, pitch, sting) in CAST.items():
        os.makedirs(f"{OUT}/taunts/{cid}", exist_ok=True)
        st = stinger(sting)
        entries = []
        for i, (moment, text, spoken) in enumerate(LINES[cid], 1):
            audio, sr = k.create(spoken or text, voice=voice, speed=speed, lang=lang)
            # trim TTS edges
            nz = np.where(np.abs(audio) > 0.01)[0]
            audio = audio[max(0, nz[0] - 400): nz[-1] + 1200]
            raw = f"{OUT}/raw/{cid}_{moment}.wav"
            sf.write(raw, audio, sr)
            # chipmunk-cute: raise pitch + formants, keep duration (slightly faster for energy)
            shifted = f"{OUT}/raw/{cid}_{moment}_p.wav"
            run(["ffmpeg", "-y", "-i", raw, "-af",
                 f"asetrate={int(SR*pitch)},aresample={SR},atempo={min(2.0, 1.0/pitch*1.06):.4f},"
                 "highpass=f=90,equalizer=f=3500:t=q:w=1:g=3,"
                 "aecho=0.8:0.5:22:0.08", raw.replace('.wav', '') + "_p.wav"])
            v, _ = sf.read(shifted, dtype="float32")
            v = v / (np.abs(v).max() + 1e-9) * 0.9
            # stinger first for start/overtake/boost/win, tail for hit/ouch
            if moment in ("hit", "ouch"):
                mix = np.concatenate([v, gap(.04), st * 0.8])
            else:
                lead = st * 0.8
                ov = int(.05 * SR)
                mix = np.concatenate([lead, np.zeros(len(v))])
                mix[len(lead) - ov: len(lead) - ov + len(v)] += v
                mix = mix[: len(lead) - ov + len(v)]
            mix = np.concatenate([gap(.03), mix, gap(.12)]).astype(np.float32)
            mixed = f"{OUT}/raw/{cid}_{moment}_m.wav"
            sf.write(mixed, mix, SR)
            fname = f"{cid}_{i:02d}_{moment}.mp3"
            run(["ffmpeg", "-y", "-i", mixed, "-af",
                 "loudnorm=I=-16:TP=-1.5:LRA=7,aresample=44100",
                 "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "128k",
                 f"{OUT}/taunts/{cid}/{fname}"])
            dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                        f"{OUT}/taunts/{cid}/{fname}"], capture_output=True, text=True).stdout)
            entries.append({"moment": moment, "text": text, "file": f"audio/taunts/{cid}/{fname}", "seconds": round(dur, 2)})
            print(cid, moment, round(dur, 2), flush=True)
        manifest["characters"][cid] = {"name": name, "taunts": entries}
    json.dump(manifest, open(f"{OUT}/taunts/manifest.json", "w"), indent=2, ensure_ascii=False)

if __name__ == "__main__":
    main()
