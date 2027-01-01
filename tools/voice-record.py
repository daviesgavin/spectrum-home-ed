# Records the game phrases with the Piper "cori" voice (trained on public-domain LibriVox audio).
# python3 tools/voice-record.py  -> app/voice/*.mp3 and app/voice/manifest.json
import json, hashlib, os, re, subprocess, sys, wave, warnings
warnings.filterwarnings("ignore")
from piper import PiperVoice
from piper.config import SynthesisConfig
MODEL = os.environ.get("VOICE_MODEL", "/home/claude/voices/en_GB-cori-high.onnx")
OUT = "app/voice"; os.makedirs(OUT, exist_ok=True)
phrases = json.load(open("tools/voice-phrases.json"))
voice = PiperVoice.load(MODEL)
cfg = SynthesisConfig(length_scale=1.06, noise_scale=0.5, noise_w_scale=0.6)
manifest = {}
for i, p in enumerate(phrases):
    h = hashlib.md5(p["key"].encode()).hexdigest()[:10]; mp3 = f"{OUT}/{h}.mp3"; manifest[p["key"]] = h
    if os.path.exists(mp3) and not os.environ.get("FORCE"): continue
    wav = f"/tmp/v-{h}.wav"; syll = max(1, len(re.findall(r"[aeiouy]+", p["key"])))
    for attempt in range(4):   # re-record if the clip is far too long or short for its words
        with wave.open(wav, "wb") as w: voice.synthesize_wav(p["text"], w, syn_config=cfg)
        with wave.open(wav) as w: dur = w.getnframes() / w.getframerate()
        if 0.12 * syll <= dur <= 0.55 * syll + 0.9: break
        print("retry", p["text"], round(dur, 2), flush=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af",
        "silenceremove=start_periods=1:start_threshold=-62dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-58dB:start_silence=0.09,areverse,loudnorm=I=-17:TP=-1.5:LRA=7,aresample=22050",
        "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", mp3], check=True)
    os.remove(wav)
    if i % 50 == 0: print(i, p["text"], flush=True)
json.dump(manifest, open(f"{OUT}/manifest.json", "w"), separators=(",", ":"))
print("done", len(manifest))
