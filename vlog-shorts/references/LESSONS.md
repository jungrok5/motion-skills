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
