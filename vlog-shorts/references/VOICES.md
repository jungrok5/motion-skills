# Voices — how ours were made, how to make another, what each engine does

The narration voices in `lib/presets.json` are **our own designs**. They were made from a *description* of a voice. The
target tone and pace came from listening to a VLLO-style edit the owner sent. Nobody's voice is cloned: not the app's,
not a person's, not the owner's family's. That edit was the owner's private footage; only its measured numbers are kept
here. Read this page before you add a voice, change an engine, or answer "why does it sound like that".

## 1. Listening to a reference edit (`scripts/voice_profile.py`)

```
bash scripts/setup.sh --ears
python3 scripts/voice_profile.py their-edit.mp4 --out analysis/voices    # analysis/ is git-ignored: it is their edit
python3 scripts/voice_profile.py take.wav --text "그 줄의 대사"            # one clip: our own take
```

The script runs these steps:

1. **Demucs** `htdemucs --two-stems vocals` takes the voices out of the music, so the music does not bias the pitch.
2. **faster-whisper small** gives the lines with word timestamps.
3. **SpeechBrain ECAPA** groups the lines by speaker (greedy cosine ≥ 0.5).
4. **librosa** measures, per line and per speaker:
   - pYIN median pitch;
   - movement (± semitones around the median);
   - range (p5–p95);
   - pace (Hangul syllables per voiced second);
   - loudness movement (dB);
   - brightness (spectral centroid).

What the owner's reference edit measured (2026-12-13; the numbers are the target, the voices are not):

| speaker | f0 | movement | range | pace | loudness ± | brightness |
|---|---|---|---|---|---|---|
| A, male narrator (11 lines) | ~132 Hz | ±2.3–2.6 st | 7.3–8.1 st | **9.1–9.2 syl/s** | 4.6 dB | ~1390 Hz |
| B, cute character (1 line) | ~350 Hz | ±1.2 st | 3.8 st | 5.6–5.9 syl/s | 5.3 dB | ~2530 Hz |

What these numbers taught us:

- **Fast pace is most of the "VLLO feel".** Speaker A talks at ~9 syllables a second, and an untuned TTS talks at 5–6.
  The rest of it is lively pitch on the reactions, with flat, even loudness.
- **pYIN and YIN disagree on high voices.** Speaker B read 355 Hz on pYIN and 181 Hz on YIN 60–300. The profile prints
  both; when they disagree, your ear decides.
- **CLAP cannot tell these voices apart.** `laion/larger_clap_general` heard every voice, ours and theirs, as "synthetic
  text-to-speech": VLLO's voices are TTS too. Similarity in CLAP space says nothing about tone. Use the prosody numbers
  above instead.

## 2. Designing a voice (`scripts/voice_design.py`)

Use the **design-then-lock** method with Qwen3-TTS (Apache-2.0 code and weights):

1. **1.7B VoiceDesign** speaks a fixed `ref_text` from an English description of the voice. Each seed gives one
   reference take.
2. **0.6B Base** speaks every line by cloning that designed take.

Cloning our own designed take keeps the voice the same all film: timbre consistency goes from 0.78 to 0.84. VoiceDesign
used alone drifts from line to line.

```
bash scripts/setup.sh --voices          # own venv ~/.cache/vlog-shorts/qwen-venv (py3.12, torch 2.8 CPU, qwen-tts==0.1.1)
python3 scripts/voice_design.py --id sunny --design "…" --ref-text "…" --target-hz 230 --target-rate 8.5 --seeds 1-4
# listen to out/presets/design_sunny.mp3 (one take per seed, in order), then:
python3 scripts/voice_design.py --id sunny --pick 3 --write --label "…" --desc "…" --tones mz,warm
python3 scripts/presets.py voices --sample "짜잔, 한 번에 성공! 폼 미쳤다."
```

- **Describe the voice, never a person.** Give age, register, texture, pace and mood. "Sounds like …", "imitate …" and
  "clone …" are refused.
- **State the register outright.**
  - "Bright", "cheerful" or "cute" on their own come out high: 410 Hz for a "bright 20s woman", 240 Hz for an
    "upbeat 20s man".
  - Write "low-pitched … baritone" or "medium-low alto, not high-pitched".
  - Then take several seeds and keep the one closest to the target pitch. The script picks by pYIN and you confirm by ear.
- **The `ref_text` sets the delivery.** Write it in the tone the voice will use: reactions, a question, an aside. Make
  it 6–9 s long. The clone copies the reference take's prosody.
- **Fix speed and pitch after the voice is designed.** Use preset `speed` (ffmpeg atempo, pitch kept) and `pitch`
  (rubberband, formants kept).
  - Qwen talks at 4–5.5 syl/s at speed 1, so a Gen-Z Short wants 1.15–1.25.
  - The script suggests `speed = target pace / pace`.
  - It suggests a pitch only when the voice is more than 1 semitone from the target.
- **Whisper read-back (CER) above 0.15 means a bad take.** Try another seed or a plainer description. Slang is often
  Whisper's fault, not the voice's (see LESSONS).

The voices we made (seed = the design seed; ref f0 = the reference take, before preset pitch):

| id | made for | design seed | ref f0 | after preset (f0 · pace · CER) | speed · pitch |
|---|---|---|---|---|---|
| **buddy** (default, owner's pick ①) | narrator A's tone: warm, slightly husky baritone, fast | 4 | 151 | 162 Hz · 8.7 · 0.10 | 1.22 · −2 |
| **bestie** (owner's pick ②) | the female counterpart: medium-low alto, lively | 5 | 328 | 279 · 7.5 · 0.10 | 1.22 · 0 |
| chirp | character B's tone: cute mascot exclamations | 1 | 488 | 273 · 5.7 · 0 | 1.1 · +3 |
| cozy | calm, soft, unhurried | 1 | 211 | 195 · 6.6 · 0 | 1.08 · 0 |
| critic | crisp food-review alto, polite | 3 | 215 | 207 · 7.8 · 0.04 | 1.1 · 0 |
| dryman | deadpan documentary bass | 2 | 131 | 115 · 7.8 · 0.05 | 1.0 · 0 |
| diary | breathy, quiet, slow | 1 | 216 | 209 · 7.3 · 0 | 0.92 · 0 |
| adam | Supertonic M1: fast, no setup, the stand-in when Qwen is not installed | — | — | 149 · 7.4 · — | 1.2 · −3 |

**Reproducibility.** A designed take is seeded, but it can still change with torch, qwen-tts or the CPU.

- The first time a machine designs a reference, `tts.py` measures its pitch against the preset's `ref_f0`.
- If the pitch is more than 8% off, it prints `WARN … this machine made a different voice`. Then listen. If the voice is
  wrong, re-pick with `voice_design.py --id <id> --seeds 1-6`.
- qwen-tts is pinned to 0.1.1 in `setup.sh`.
- References are cached in `~/.cache/vlog-shorts/voices/<id>_<crc>.wav`. Lines are cached per film in
  `<project>/cache/voice/`. Both are generated audio: a cache, never committed.

## 3. Engines tested

Tested 2026-12-13 on a 4 vCPU CPU, with 5 slang-heavy Korean lines. The scores are DistillMOS for quality, Whisper
`small` CER for accuracy, pYIN robust spread for pitch movement, and RTF for compute seconds per second of audio:

| engine (licence) | CER | MOS | pitch spread | pace | RTF | RAM | verdict |
|---|---|---|---|---|---|---|---|
| Supertonic 3 (MIT / OpenRAIL-M) | **0.027** | 4.17 | 2.9 st (flat) | 6.0 | **0.24** | 0.7 GB | fast stand-in: `adam` |
| **Qwen3 0.6B Base cloning a designed take** (Apache-2.0) | 0.078 | 3.99 | 3.6 st | 5.4 | 3.2 | 3.8 GB | **wired: engine `qwen3`** |
| Qwen3 1.7B VoiceDesign alone | 0.072 | 4.17 | 4.1 st | 4.3 | 4.0 | 5.5 GB | design only: drifts line to line |
| Qwen3 CustomVoice "Sohee" (Apache-2.0) | 0.017 (1.7B calm) – 0.17 (excited) | 4.2 | 3.8 st | 3.7–4.6 | 3.8 | 5.5 GB | tested, not wired: slow and pausy; "excited" breaks diction; the 0.6B ignores `instruct` |
| Fun-CosyVoice3 0.5B (Apache-2.0) | 0.043 | **4.19** | 3.3 st | 4.4 | 4.4 | 7.6 GB | tested, not wired: accurate but heavy; needs the ref transcript (cross-lingual Korean is gibberish); code only from its HF space, with CUDA shims |
| Chatterbox Multilingual (MIT) | 0.089 | 3.93 | 4.8 st | 5.0 | 3.7 | 6.7 GB | not wired: most misreads, and every output carries a Perth watermark |

Excluded: non-commercial licences, paid APIs (ElevenLabs, VARCO Sound, Suno: only on the owner's yes for that request),
and MeloTTS (its install needs GitHub, which was blocked here).

UTMOS needs `trust_remote_code`, which was refused here, so DistillMOS (MIT, pip `distillmos`, offline) scored quality
instead. It is trained on English and reads as "clean / not broken"; it does not reward lively delivery.

**The "machine" feel** comes as much from even loudness and even rhythm as from flat pitch. Supertonic measures the
flattest on both.

## 4. Running Qwen3-TTS on CPU — quirks

- **Use its own venv.** qwen-tts pins transformers 4.57.3, so it gets its own Python 3.12 venv, made with uv:
  `--torch-backend cpu "torch==2.8.*"`.
- **Load from the snapshot path.** Call `snapshot_download(…, local_files_only=True)` and load from that path:
  transformers 4.57 calls the Hub even with the model cached. Without an HF token the Hub prints an anonymous-quota
  warning, which is harmless.
- **Use bf16.** It is as fast as fp32 on a CPU with AMX and uses half the RAM.
  - 1.7B fp32 used ~8 GB and was OOM-killed when other jobs shared the machine.
  - Run one heavy model at a time: Qwen, Magenta, Demucs or Whisper medium.
- **Cap the tokens.** `max_new_tokens = 12.5 × (len(text)/3 + 4)` stops a runaway take that would otherwise babble for
  a minute.
- **Ignore the start-up warnings.** "flash-attn is not installed" and "SoX could not be found" are harmless on CPU.
- **Expect ~3–4 s of compute per second of speech.** A 30 s Short is ~2 min for the lines plus ~1 min for the first
  design of a voice. `VLOG_TTS_THREADS` sets the thread count.
