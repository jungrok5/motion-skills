# vlog-shorts

Hand it your raw phone clips and photos and one line ("광교 갤러리아 단지 팝업 뿌시러 가기"); it edits a vertical
Short the way VLLO's AI auto-edit does. The agent looks at the footage first: contact sheets, which seconds are sharp,
steady and lit, where the faces are, and what people say. Then it writes the edit, and the scripts render a 1080×1920 MP4
and an SRT with:

- a hook title over the best frame
- cuts that land on the beat, with punch-ins, whips, zooms and fades
- captions with highlighted words, and stickers
- a colour look, with dim shots lifted
- mosaic over strangers' faces
- the real voices kept where they matter
- free local AI narration and background music, ducked under every voice

A check transcribes the narration back, measures loudness (-14 LUFS), the Shorts safe zone, caption reading speed, and
black, frozen or flickering frames.

Source: VLLO 블로 – AI 영상 편집기 —
https://apps.apple.com/kr/app/vllo-%EB%B8%94%EB%A1%9C-ai-%EC%98%81%EC%83%81-%ED%8E%B8%EC%A7%91%EA%B8%B0/id952050883
(`references/VLLO-FEATURES.md` maps its features to this skill's).

## Quick start

```bash
bash vlog-shorts/scripts/setup.sh                          # pip packages; models download on first use (--music: local AI music, --voices: designed voices)
python3 vlog-shorts/starter/make-footage.py                # stand-in footage, made in code
cd vlog-shorts/starter
python3 ../scripts/analyze.py footage --out analysis       # look: analysis/OVERVIEW.md + sheets/
python3 ../scripts/render.py plan.json out/board.jpg --storyboard
python3 ../scripts/render.py plan.json out/short.mp4       # → out/short.mp4 + short.srt
python3 ../scripts/check.py plan.json out/short.mp4        # must end "0 fail"
python3 ../scripts/thumbs.py out/short.mp4 --out out/thumbs # cover / thumbnail picks
```

With your own footage, put the clips in `footage/`, run `analyze.py`, and ask the agent: "이 영상들로 쇼츠 만들어줘 —
<one line>". It writes `BRIEF.md` and `plan.json` (`references/PLAN.md`) for that footage. Then storyboard → render →
check.

**Voices:** our own designed voices (Qwen3-TTS, Apache-2.0, local CPU — a voice made from a text description, never
cloned): `buddy` (default narrator), `bestie`, `chirp` (a punchline voice), `cozy`, `critic`, `dryman`, `diary`;
`scripts/presets.py voices --sample "<line>"`. Needs `scripts/setup.sh --voices` once; otherwise Supertonic 3 (`adam`,
instant, 31 languages; `scripts/voices.py "<line>"`). A new voice: `scripts/voice_design.py`; matching a reference
edit's tone and pace: `scripts/voice_profile.py` — `references/VOICES.md`. Sending a render over a messenger:
`scripts/share.py out/short.mp4` (720 px, AAC 48 kHz).

**Tone:** `mz` (default), `warm`, `review`, `sitcom`, `mono` — `references/TONE.md`; `check.py` warns when lines just describe
the picture. **Changing a line:** `scripts/lines.py plan.json` shows the numbered script; `set 3 "…"`, `preview 3`.

**Music:** three options.
- `bgm.py`: procedural moods, no licence questions.
- `music_pick.py` (uses `music_gen.py`): Magenta RealTime 2, local, CC-BY-4.0 — best of 4 takes, looped by whole bars. Credit Google in the post.
- Any track you supply as `music.file`.

Paid services (VARCO Sound, ElevenLabs, Suno) are used only with the owner's yes (`references/AUDIO.md`).

## Requirements

Python ≥ 3.10, ffmpeg, and pip packages from `scripts/setup.sh`. CPU only. First use downloads Supertonic 3 (~250 MB)
and Whisper small (~460 MB).

## Worked examples

- `examples/danji-popup/`: the request this skill was built on (brief and plan; the footage is private).
- `examples/weekend-vlog/`: a weekend told through films made by four other skills in this repo.

Samples page: https://jungrok5.github.io/motion-skills/vlog-shorts/
