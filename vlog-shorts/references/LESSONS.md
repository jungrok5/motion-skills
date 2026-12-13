# Lessons

Problem → cause → fix. Add one whenever something goes wrong.

- **Phone clips came out sideways.** iPhone HEVC stores 1920×1080 with a -90° rotation. → `probe()` swaps width / height
  when the rotation is ±90; ffmpeg auto-rotates on decode, so frames arrive upright.
- **Whisper heard nonsense on the TTS test.** The check fed 44.1 kHz audio to a model that expects 16 kHz. → always
  resample to 16 kHz mono before ASR (`check.py`, `analyze.py` decode with `-ar 16000`).
- **PyAV refused to open files** (`metadata_errors` keyword) with faster-whisper on Python 3.13. → decode with ffmpeg to
  float32 PCM and pass the array, never the path.
- **The same plan gave a different film length on each render.** Supertonic draws its flow-matching noise from numpy's
  global RNG. → seed it per line (`crc32(voice | line | say_seed)`); a new take = a new `say_seed`.
- **OpenCV 5 has no `CascadeClassifier`.** → face detection is YuNet (`cv2.FaceDetectorYN`, model in `lib/models`, MIT).
- **The title stayed on into the second shot.** `title.until` was longer than shot 1. → set shot 1's `len` ≥ `until`.
- **A one-line caption ran under the like / comment buttons** (ink to x = 0.90). → captions shrink to fit 820 px at
  1080 wide; `check.py` fails any text box that reaches past 0.90 W below mid-height.
- **The whip pan showed a stepped double image** — seven shifted copies with `np.roll` (which also wrapped the far edge
  in). → a continuous box blur from a running sum, edges held (`hblur`).
- **Dim indoor footage looked muddy next to daylight shots.** → `grade: auto` lifts any shot whose mean is under ~0.42
  (gamma ≤ 1.8) before the colour look.
- **Rendering crawled** (7 min for 17 s) while other renders shared the CPU, and the colour look ran in float32. →
  per-channel uint8 tables around an integer saturation step (~4× faster); don't render two films at once on 4 cores.
- **Wikimedia Commons answered 429** from this container's shared address, so stock footage for an example could not be
  fetched. → the worked example's footage is rendered by other skills in this repo (`examples/weekend-vlog/footage.sh`).
- **Supertonic misread "해 질 녘엔"** (Whisper heard "해질력행", CER 0.31 → check FAIL). → reword rare spellings
  (녘 → 무렵) rather than re-seeding; the CER check is what caught it, so never skip it.
- **A silhouette clip was flagged "dark / shaky"** by `analyze.py` (the sun through pines, camera drifting) — on purpose,
  not bad footage. → look at the sheet before dropping a clip, and give it `grade: 1.0` so auto-lift leaves the mood alone.
- **The web demo was 1.7 MB** because 16:9 clips exported their whole frame for a 9:16 slice. → `--web` crops each still to
  what the push-in can show and remaps the focus (`web_crop`), and exports at 1.25× the canvas, JPEG 70.
- **VLLO's voice was "애덤"** (the owner's note). → matched locally by numbers (pitch range, timbre profile, pace) against the
  VLLO render: Supertonic M1, speed 1.2, pitch −3 — the `adam` preset. Paid "Adam" (ElevenLabs) only with the owner's yes.
- **"The music is too simple"** (the owner, on the weekend example). Measured, not guessed: that take had almost no low
  end (bass share 0.05), a weak beat (0.28) and 28 clicks, and the mix sat it ~22 dB under the narration. → `music_pick.py`
  (best of 4 seeds by measurement, then a bar-true loop of the best phrase: score −0.05 → 3.37), temperature 1.1 / cfg 2.2,
  and the mix at -12 dB / duck 0.55. Free only — paid music (Suno, VARCO) stays off unless the owner asks for it.
- **"The voice is too machine-like, and very different from VLLO's"** (the owner). Measured VLLO's two voices (Demucs to
  lift the voice out of the music, Whisper word times, ECAPA to split speakers, pitch / pace / loudness per line): a male
  narrator ~132 Hz, ±2.6 st, very fast 9.2 syllables/s; a high cute character voice ~350 Hz for punchlines. CLAP heard
  every one of them — VLLO's too — as "synthetic", so it could not say why ours sounded worse; pitch movement alone did not
  either (Supertonic moved as much). → the owner: VLLO's voices are copyrighted and family voices are out, so **design our
  own**: Qwen3-TTS VoiceDesign from a description, locked with one reference take, spoken by 0.6B Base; tuned to the
  measured tone and pace targets with `speed` / `pitch`. The owner picked ① `buddy` (default narrator) and ② `bestie`.
- **"Bright, cheerful" in a voice description came out high** (a "bubbly woman" at 330–400 Hz, a "lively man" at
  175–215 Hz). → say the register outright ("low-pitched … baritone", "medium-low alto, not high-pitched"), make 2–3
  seeded takes, keep the closest to the target, and fine-tune with `pitch` (±2 st, formants kept). Pitch trackers
  disagree on high voices (pYIN vs YIN gave 336 vs 207 Hz for one take) — the ear decides.
- **"Lines read like a description, not a Short"** (the owner: 맛깔나게, 센스 있게, 요즘 MZ 말투랑 유행어). → tone presets
  and `references/TONE.md`; `tone.py` (in `check.py`) flags lines with no reaction, slang outside the tone's range, dated
  or demeaning words. The weekend example's first script had 7 of 9 lines flagged; rewritten, 0.
- **Changing one line meant re-rendering and re-speaking everything.** → per-line voice cache (`cache/voice/`), `lines.py`
  for numbered edits, `render.py --shots A-B` for a clip around the change.
- **Sent over KakaoTalk, the voice turned into a slowed, deep "monster" voice** (the owner). The MP4's AAC was 96 kHz:
  ffmpeg's `loudnorm` works at 192 kHz and, with no output rate given, the encoder kept 96 kHz; messengers that
  re-encode read it as 48 kHz — half speed, an octave down (the voice shows it most). → `render.py` ends the audio chain
  with `aresample=48000` / `-ar 48000`; `check.py` fails any rate but 44.1 / 48 kHz. Any ffmpeg command that uses
  `loudnorm` must say its output rate.
- **Whisper's read-back is not the voice's fault every time.** It writes numbers as digits ("여섯 개" → "6개") and mishears
  new slang ("폼 미쳤다" → "폰 미쳤다", "오픈런 각"), so CER 0.1–0.2 on such lines is Whisper. → `check.py` normalizes
  what it can; above 0.15 listen before re-taking. A 44.1 kHz array given to faster-whisper reads as gibberish (CER ~0.9):
  resample to 16 kHz first.
- **Comma lists get long pauses.** "재료가 여섯 개, 나물, 고기, 달걀…" made 4 s lines and a halting read. → a list becomes
  one beat ("재료가 여섯 개?") and the picture shows the rest.
- **Clip sound buried a line on a fast-forward shot** (CER 0.24 with `orig` 0.25: sped-up ambience is loud and busy). →
  `orig` ≤ 0.12 under narration on sped-up shots.
- **Picking a take by ear costs a render.** Two lines missed (one 4.1 s, one misread) → render the line alone with a few
  `say_seed` values, measure length and CER, set the best seed in the plan (`lines.py take`).
- **The music's bpm in a preset was not the track's.** `music_pick` measured the loop at 71.4 bpm (half of what the prompt
  asked; beat trackers pick an octave). → use the bpm `presets.py music --use` prints, and `beat_div 0.5` if cuts land
  twice a beat.
- **One heavy model at a time.** Qwen 1.7B in fp32 (~8 GB) beside other jobs was OOM-killed, and a preview took 5 min
  under contention. → bf16, `VLOG_TTS_THREADS`, run Qwen / Magenta / Demucs one after another.
- **Tools that would not run here:** UTMOS (needs `trust_remote_code`) → DistillMOS; MeloTTS (installs from GitHub) →
  skipped; CosyVoice3 (no working PyPI package) → its Hugging Face space's code with CPU shims. CLAP heard every TTS voice,
  VLLO's included, as "synthetic" → compare voices by prosody numbers, not embeddings (`references/VOICES.md`).
- **Testing the player from a scratch folder:** Playwright is installed globally → `NODE_PATH=$(npm root -g)` and
  `createRequire(import.meta.url)("playwright")`, or run the test from the repo (`node tools/site-check.mjs "" vlog-shorts/`).
- **Everything the session learned stayed in scratch** (the owner: "대화에만 남아있는 … 전부 깃에"). → the listening,
  designing and sharing tools are `scripts/voice_profile.py`, `voice_design.py`, `share.py`; the engine numbers and Qwen
  quirks are `references/VOICES.md`; each designed preset carries `ref_f0` so another machine knows if its take differs.
