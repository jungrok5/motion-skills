# VLLO → vlog-shorts

VLLO 블로 – AI 영상 편집기 (Vimosoft). Read from the App Store / Play Store listings and release notes (2026-12):
[KR App Store](https://apps.apple.com/kr/app/vllo-%EB%B8%94%EB%A1%9C-ai-%EC%98%81%EC%83%81-%ED%8E%B8%EC%A7%91%EA%B8%B0/id952050883),
[US App Store](https://apps.apple.com/us/app/vllo-ai-video-editor/id952050883),
[Play Store](https://play.google.com/store/apps/details?id=com.darinsoft.vimo).
Confirmed = in the store text; the rest is how this skill answers the same need.

| VLLO | confirmed | here |
|---|---|---|
| 자동 편집 (AI auto-edit, v15.0, 2026-10): pick videos → one tap → cuts, captions, BGM, SFX, decoration | yes | the whole skill: `analyze.py` → agent writes `BRIEF.md` + `plan.json` → `render.py` |
| 자동 편집 템플릿 / 페르소나 (연말 리캡, 크리스마스 브이로그): shot picking, date / activity captions | yes | persona and tone in the brief; designed per topic, not picked from a menu |
| AI 보이스 (text → narration, 52 character voices in v15.6) | yes | Supertonic 3, 10 voices, local, free (`voices.py` sampler); VLLO's **"애덤"** → `voice: {name: "adam"}` (M1, speed 1.2, pitch −3: matched to a VLLO render by pitch range ~110–215 Hz, timbre and pace); another VLLO voice → pick the nearest M/F, then `speed` / `pitch`; Qwen3-TTS or a paid voice as `say_file` (AUDIO.md) |
| 자동 자막 (speech → captions) | yes | Whisper in `analyze.py`; `speech` shots keep the voice with a quoted caption; every caption also in the SRT |
| 스마트 자막 (captions for clips without speech) | yes | the agent writes captions from what the sheets show |
| AI BGM 생성 (music for a mood) | yes | `bgm.py` (procedural moods), `music_gen.py` (Magenta RT 2, local), or a supplied file / connected service |
| BGM library 1,000+ tracks, SFX 700+ | yes | procedural BGM + synthesised SFX (whoosh, pop, shimmer); bring any licensed track as `music.file` |
| Text styles, Korean fonts, per-character colour / outline / shadow | yes | caption styles `pop` / `box` / `clean`, `[marked]` accent words, Pretendard |
| Stickers (5,000+) | yes | code-drawn: sparkle, star, heart, circle, arrow, burst, label — pop in with a click, bob |
| Transitions (dissolve, fade, slide, …) | yes | cut + punch-in, punch, whip (motion blur), zoom-through, fade, flash |
| Filters | yes | colour looks `food`, `bright`, `film`, `cool`, `mono`, plus auto-lift for dim footage |
| Speed / reverse, keyframes | yes | `rate` per shot; Ken Burns `zoom` + `focus` → `focus_end` keyframes |
| Blur / mosaic, AI tracking | yes | `blur_faces`: YuNet per 3 frames, mosaic that follows the face |
| Aspect ratios, 4K export | yes | 1080×1920 (any `size`); SRT export |
| 무음 구간 삭제 (silence removal) | older listing | shots come from usable windows; speech kept by its Whisper timestamps |
| Auto ducking, beat sync | not found in the listing | music ducks ~65 % under every voice; `beat_sync` snaps cuts to the beat |
| One-sentence prompt | not found in the listing (the owner saw it used that way) | the topic line is the input; the agent writes the rest |
