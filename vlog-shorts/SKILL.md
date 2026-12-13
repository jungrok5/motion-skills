---
name: vlog-shorts
description: Auto-edit a vertical vlog Short from someone's own raw phone clips and photos plus one line of topic ("광교 갤러리아 단지 팝업 뿌시러 가기") — the way VLLO's AI auto-edit does it. The agent looks at the footage (contact sheets, sharp / steady windows, faces, what people say via Whisper), writes a brief and an edit plan, and the scripts render a 1080×1920 MP4 with a hook title, cut-to-the-beat shots with punch-ins / whips / zooms / fades, captions in one of three looks with highlighted words, code-drawn stickers, colour looks, face mosaic, the clip's own voices kept where they matter, free local AI narration (our own designed voices on Qwen3-TTS, or Supertonic; CPU) and background music (procedural, a local model, or a supplied track) ducked under every voice, loudness at -14 LUFS, plus an SRT. A check transcribes the narration back, measures loudness, safe zones, caption reading speed, black / frozen / flickering frames. Use for "쇼츠 만들어줘", "릴스 만들어줘", "브이로그 편집", "영상 편집해줘", "자막이랑 나레이션 넣어서", "블로처럼 자동 편집", "영상 던져줄게 알아서 만들어줘", "auto edit my clips into a Short", "vlog short", "Reels from my videos", "add captions and voiceover". Give it the clips and a topic and it designs a new edit for that topic — never a template fill. Source — made from VLLO's AI auto-edit, https://apps.apple.com/kr/app/vllo-%EB%B8%94%EB%A1%9C-ai-%EC%98%81%EC%83%81-%ED%8E%B8%EC%A7%91%EA%B8%B0/id952050883.
---

# vlog-shorts

Someone hands over the clips and photos from a day out and one line ("광교 갤러리아 단지 팝업 뿌시러 가기"); this skill
returns the Short they would have spent an hour on in a phone editor. It is the job VLLO's AI auto-edit does ("영상만
고르고 원클릭으로 … AI가 컷편집부터 자막, 배경음악, 효과음과 꾸미기까지"), done by the agent: it **looks** at the
footage first (`analyze.py`: timestamped contact sheets, which seconds are sharp, steady and lit, where the faces are,
what people say), writes `BRIEF.md` and `plan.json` — which moments, in what order, how long, the hook, every caption,
every narration line, where a real voice stays — and `render.py` makes the MP4. Everything runs on a CPU with free
models: the narrator is one of our own designed voices (Qwen3-TTS, a voice made from a description — `buddy` by default) or Supertonic 3, which speaks Korean (and 30 other languages) in about a second a line; music is synthesised in code, made
by a local model, or a supplied file. `check.py` proves the result.

Source: VLLO 블로 – AI 영상 편집기 (Vimosoft), its AI auto-edit, AI voice, auto / smart captions and AI BGM —
https://apps.apple.com/kr/app/vllo-%EB%B8%94%EB%A1%9C-ai-%EC%98%81%EC%83%81-%ED%8E%B8%EC%A7%91%EA%B8%B0/id952050883 .
`references/VLLO-FEATURES.md` maps its features to this skill's. Built on a real request — the owner's family's
desserts-popup footage, edited from the clips and that one line (`examples/danji-popup/`: brief and plan; the footage
is theirs and stays out of the repo) — then proven on a topic of a different kind, `examples/weekend-vlog/` (a weekend
told through four films made by other skills in this repo), and on the code-made `starter/`.

**Fixed by the skill (the style)**
- Vertical 1080×1920, 30 fps, 12–45 s, H.264 + AAC at -14 LUFS, an SRT beside it.
- A hook in the first 2 s: the most striking frame (often the payoff shown first) under a title card.
- Story order: hook → getting there → the place → the thing → the reveal → a closing line. Narration drives shot length;
  cuts can snap to the beat.
- One short spoken line per shot, a caption of ≤ 2 lines × ≤ 16 characters with one `[marked]` word; the caption is a
  shortened echo of the line, never a transcript.
- The grammar of the cut: a 7 % punch-in that settles on every cut, whoosh on whips and zooms, a slow Ken Burns push on
  every shot (photos included) toward the subject.
- Kept real voices: a moment where someone says something worth hearing plays with their sound and a quoted caption.
- Music under everything, audible: ~14 dB under the voice (`music_db` -12, `duck` 0.55); nothing clips.
- The Shorts safe zone: nothing to read under the top bar, the bottom title block or the right-hand buttons.
- Free and local (the owner: "전부 무료로" — designed voices on Qwen3-TTS or Supertonic, Magenta RT 2 or procedural music). Paid services (VARCO
  Sound, ElevenLabs, Suno) only if the owner asks for one in that request.
- Music that sounds full, not "simple" (the owner's note): local-model music goes through `music_pick.py` (best of 4 takes
  by measurement, bar-true loop), never a single unscored take.

**Designed for every topic (never reused from an example)**
- Which moments, in what order, with what in / out / speed; the hook frame and the title words.
- Every narration line and caption, in the user's language and persona (a cheerful food vlog, a calm day log, a
  review); the voice (F1–F5 / M1–M5, speed, pitch) — if the user names a VLLO voice, its preset (`adam` = "애덤", see
  `references/VLLO-FEATURES.md`).
- The caption look (`pop`, `box`, `clean`), accent colour, colour look, music mood / tempo / source, stickers and where
  they point, which transitions, which faces to hide, the outro.

## What's in this folder
| path | what |
|---|---|
| `scripts/analyze.py` | look at the footage: probe (rotation applied), timestamped contact sheets, per-step sharpness / brightness / motion / faces, usable windows, Whisper transcript of speech, `OVERVIEW.md` |
| `scripts/render.py` | plan → MP4 + SRT + timing; `--preview` (half size), `--storyboard` (one captioned frame per shot) |
| `scripts/check.py` | format, loudness, narration CER (Whisper), caption length / speed, safe zones, black / frozen / flicker frames, hook |
| `scripts/bgm.py` | procedural music in four moods (bright, cozy, dreamy, hype): plucked ukulele (Karplus-Strong), e-piano, bass, light drums |
| `scripts/music_gen.py` | local AI music: Magenta RealTime 2 small (ONNX, CPU, CC-BY-4.0 — credit Google), one take |
| `scripts/music_pick.py` | best of 4 takes by measurement (beat, harmony, low end, level, clicks), looped by whole bars → `music.file` |
| `scripts/voices.py` | voice sampler: one line in every Supertonic voice, to pick from |
| `scripts/presets.py` | what there is to choose from — voices, music, tones (`lib/presets.json`) — and samples: every voice saying one line, 10 s of each music preset; `music --use <id>` makes the full track |
| `scripts/tts.py` | narration engines, voice presets, the per-line cache (`cache/voice/`: a changed line re-speaks only itself) |
| `scripts/tone.py` | the tone check (also in `check.py`): not a description, 2–3 s a line, slang in range and fresh, varied endings, one register |
| `scripts/lines.py` | the numbered script: table, `set 3 "…"`, `cap`, `voice`, `take`, `speed`, `preview 3` (a short clip around it), `export` / `import` |
| `scripts/voice_profile.py` | listen to a reference edit: voices out of the music (Demucs), lines and words (Whisper), who speaks (ECAPA), pitch / movement / pace / loudness per speaker → `analysis/voices/PROFILE.md` (targets, never a clone) |
| `scripts/voice_design.py` | design a new voice of our own: seeded takes from a description, pick by pitch, sample lines, pace / CER, suggested speed / pitch, `--write` into `lib/presets.json` |
| `scripts/qwen_voice.py` | the Qwen3-TTS worker `tts.py` / `voice_design.py` run in its own venv (design a reference take; speak lines in it) |
| `scripts/share.py` | copies to send and look at: messenger-safe 720 px (AAC 48 kHz), `--compare ref.mp4` side by side, `--sheet` contact sheet |
| `scripts/thumbs.py` | stills from a render: one frame per shot (cover / thumbnail picks) and a 1200×675 poster |
| `scripts/common.py` | probe, paths, face detector (YuNet) |
| `scripts/setup.sh` | pip packages (supertonic, faster-whisper, opencv, soundfile, fonttools); `--music` adds the Magenta RT 2 ones; `--voices` the Qwen3-TTS venv; `--ears` Demucs / SpeechBrain / librosa |
| `lib/fonts/` | Pretendard Bold / ExtraBold / Black, KS X 1001 subset (OFL) |
| `lib/models/` | YuNet face detector (MIT) |
| `references/PLAN.md` | the plan format, every key |
| `references/BRIEF.md` | the brief template and the stills review |
| `references/TONE.md` | how the lines talk: the five tone presets, the rules (no describing the screen, one beat a line, slang as seasoning), the slang lists |
| `references/VOICES.md` | our voices: how they were designed (and how to add one), the reference-edit profile, the engines tested with numbers, Qwen-on-CPU quirks |
| `references/AUDIO.md` | voices and music: free local options, connected paid ones, licences, attribution |
| `references/VLLO-FEATURES.md` | VLLO's features → this skill |
| `references/FILM-QA.md` | every fault found so far: how it showed, cause, what catches it, the fix |
| `references/LESSONS.md` | problem → cause → fix |
| `starter/` | code-made stand-in footage (`make-footage.py`), brief and plan: runs from a clean copy |
| `examples/danji-popup/` | the original request: brief and plan (footage not included) |
| `examples/weekend-vlog/` | a new topic: footage rendered by four other skills (`footage.sh`), brief and plan |
| `player/index.html` | in-browser preview of a plan exported with `render.py --web` (the samples page's live demo); `?edit=1` adds the numbered script — edit, play, "변경 복사" → `lines.py` commands |
| `lib/presets.json` | voice, music and tone presets, the slang lists |

## Project layout
```
my-short/
  footage/            the user's clips and photos (never committed)
  analysis/           analyze.py output: OVERVIEW.md, analysis.json, sheets/*.jpg
  BRIEF.md            topic, persona, length, voice, music, hook, story, privacy, stills review
  plan.json           the edit
  music/              optional: a generated or supplied track
  out/                short.mp4, short.srt, short.timing.json, board.jpg, preview.mp4 (git-ignored)
```

## Requirements
Python ≥ 3.10, ffmpeg, `bash vlog-shorts/scripts/setup.sh` (pip). First use downloads Supertonic 3 (~250 MB) and
Whisper small (~460 MB) from Hugging Face into their caches. CPU only. The designed voices (the default narrator):
`bash vlog-shorts/scripts/setup.sh --voices` once — a Qwen3-TTS venv (uv or Python 3.12) and, on first use, 6.7 GB of
models; ~4 GB RAM while speaking. Without it the narrator falls back to `adam` (Supertonic) and says so.

## Workflow
0. **Ask only what is unset.** Tone, music and voice each have presets (`python3 vlog-shorts/scripts/presets.py tones|music|voices`).
   If the user named one, use it; if they described one ("좀 차분하게", "신나는 음악"), take the closest preset or follow
   the description. If not: tone defaults to `mz` (say so in one line, list the others); music — suggest 2–3 presets
   that fit the topic with their 10 s samples (`presets.py music --sample folk,pop,bossa`) and go with the first unless
   they pick; voice — the default narrator, and "목소리 뭐 있어?" gets the list plus `presets.py voices --sample "<hook line>"`.
1. **Topic → brief.** Take the user's line and their footage folder. Run
   `python3 vlog-shorts/scripts/analyze.py footage --out analysis`, then read `analysis/OVERVIEW.md` and **look at every
   sheet** (`analysis/sheets/*.jpg`). Write `BRIEF.md` from `references/BRIEF.md`: platform and length, persona and tone,
   voice, music mood, the hook frame, the story beats mapped to real moments (file + seconds), which speech to keep,
   whose faces to hide. Ask the user only what the footage cannot tell (a name, a price, how it tasted) — guesses are
   marked as guesses to the user.
2. **Plan.** Write `plan.json` (`references/PLAN.md`): one shot per beat, in / out from the usable windows (sharp,
   steady, lit), `focus` on the subject, the hook first, a line and a caption per shot, `speech` shots for the voices
   worth hearing, transitions with reasons (whip = travel, zoom = going in, fade = time passes, flash = the reveal).
   The lines follow `references/TONE.md` in the plan's `tone`: reactions, inner thoughts, a twist on the reveal — not a
   description of the picture. `python3 vlog-shorts/scripts/tone.py plan.json` before the storyboard.
3. **Voice and music.** Pick the voice (`presets.py voices --sample "<hook line>"`; a new voice of our own:
   `voice_design.py`, `references/VOICES.md`; a reference edit to match: `voice_profile.py`) and the
   music: `music_pick.py --prompt …` (local model, best of 4 takes, bar-true loop — see AUDIO.md), a procedural mood
   (instant, plainer), or a file the user gives / a connected service
   produced with the owner's yes (`references/AUDIO.md`).
4. **Storyboard.** `python3 vlog-shorts/scripts/render.py plan.json out/board.jpg --storyboard` — one captioned frame per
   shot with timings. Answer the stills review in `BRIEF.md`; fix the plan. Show the owner the board (and a
   `--preview` MP4) before the full render.
5. **Render.** `python3 vlog-shorts/scripts/render.py plan.json out/short.mp4` (~4–6× the film's length on 4 cores).
6. **Check.** `python3 vlog-shorts/scripts/check.py plan.json out/short.mp4` — must end `0 fail`. Then watch it: frames at
   full size around every cut (`ffmpeg -ss <cut-0.1> -i out/short.mp4 -frames:v 8 …`), and listen for the mix.
7. **Show the script, take changes.** With the MP4, send the numbered script (`lines.py plan.json`) and the numbered
   storyboard. "3번 멘트 바꿔줘" → `lines.py plan.json set 3 "…"` (and `cap 3`), `lines.py plan.json preview 3`, send
   that short clip; then re-render the whole film (only changed lines are re-spoken) and check again. Many changes at
   once: `export` → the user edits the text → `import`; or the player's `?edit=1` page, whose "변경 복사" gives the commands.
8. **Deliver.** The MP4 and the SRT — what goes over a messenger is `scripts/share.py out/short.mp4` (720 px, AAC
   48 kHz; `--compare` for a side by side with a reference edit, `--sheet` for a contact sheet); cover picks from `scripts/thumbs.py out/short.mp4 --out out/thumbs`; a
   one-paragraph post caption and hashtags in the user's language if asked. If a
   music model was used, the attribution line from `references/AUDIO.md` goes in the description.

## Rules
- **Design for this topic.** Every edit is new: moments, order, words, look and music come from this footage and this
  line. The examples are examples; never copy their lines, stickers or titles.
- **One style.** Whatever the topic: the hook, the punch-in grammar, ≤ 2-line captions with one marked word, ducked
  music, the safe zone, -14 LUFS.
- **Look before writing.** No plan without reading every sheet and the overview. A line says what the picture shows or
  what was said; a taste or a price nobody said is marked as a guess to the user, or asked.
- **The narration adds, the caption shortens.** A line says what the picture cannot (why, how it felt, what's next, the
  twist) in the plan's tone — default `mz`, the owner's "맛깔나게, 센스 있게, 요즘 MZ 말투랑 유행어"; the caption is its
  short echo. Neither describes the obvious ("여기는 버스입니다"). `references/TONE.md`; `check.py` warns on it.
- **Our own voices.** Voice presets are designed from a target tone and pace (pitch, speed, energy) — never a clone of
  a person or of another app's voice (the owner: VLLO's voices are theirs; not family voices either).
- **Usable seconds only.** Shots come from the analyzer's sharp, steady, lit windows unless the moment matters more
  than the blur; dim clips are lifted (`grade: auto`), not left dark.
- **Real voices are kept, not covered.** A `speech` shot has no narration over it; its caption quotes what was said.
- **Faces of strangers are hidden** (`blur_faces`), the user's own family only if they want.
- **The words fit the font.** The bundled subset is KS X 1001 (2,350 syllables); `render.py` stops on a missing
  syllable — reword it, or point `lib/fonts` at the full Pretendard.
- **Nothing to read under the Shorts UI** — `check.py` fails it.
- **Free first.** Paid generation (VARCO Sound, ElevenLabs, Suno) only after the owner says yes for that request: say
  what, which model, how many takes, rough cost, then wait. Generated audio is never committed.
- **Footage is private.** Never commit or publish the user's clips, photos, renders or transcripts; `docs/` shows only
  code-made or owner-cleared material.

### The owner's notes (2026-12-13, kept as rules)
- "Vllo목소리는 저작권이 있어서 보내준 결과물영상의 목소리톤이랑 빠르기들어보고 우리만의 목소리 만들자" (and
  not the owner's wife's voice) → measure a reference edit's tone and pace (`voice_profile.py`), design our own
  (`voice_design.py`); never clone the app, a person or family.
- "1 2 가 좋네" → ① `buddy` is the default narrator, ② `bestie` the female one. A new voice is offered next to them,
  never swapped in silently.
- The music is good now (after `music_pick.py`) → keep it as the music path (best of 4 takes by measurement, bar-true
  loop); free only.
- Unset choices → suggest presets (music with 10 s samples), list voices when asked, follow what the user did say.
- Line changes must be easy without a screen → numbered script (`lines.py`), `preview N`, the player's `?edit=1`.
- "맛깔나게, 센스 있게, 요즘 MZ 말투랑 유행어" → tone presets, default `mz`, `tone.py` in `check.py`.
- "카톡으로 보냈더니 목소리만 늘어진 괴물 목소리" → every MP4 out at AAC 44.1 / 48 kHz (`check.py` fails others); send
  copies made by `share.py`.
- "머지해줘 … 대화에만 남아있는 … 전부 깃에" → every tool, number and pitfall of a session goes into this folder
  (scripts, `references/VOICES.md`, `references/LESSONS.md`) in the PR that made it.

## Contract
- `render.py` is deterministic for a plan: the same plan gives the same frames and the same narration take (the TTS
  noise is seeded from voice + line + `say_seed`).
- `out/<name>.timing.json`: `total`, `timeline` [[start, dur]…], `cut_frames`, `lead`, `voice_secs`, `boxes`
  (title, caption and sticker ink boxes in pixels), `lines`, `speech` — what `check.py` reads.
- `out/<name>.srt`: one cue per caption, from the line's first word to the cut.
