# plan.json — the edit plan

The agent writes `plan.json` after reading the footage (`analysis/OVERVIEW.md` and the sheets) and `BRIEF.md`.
Paths are relative to the plan file. `render.py` turns it into the Short; `check.py` checks the result against it.

## Top level

| key | default | what |
|---|---|---|
| `topic` | — | the one line the user gave (kept for the record) |
| `size`, `fps` | `[1080,1920]`, `30` | output frame and rate |
| `style` | `pop` | caption look: `pop` (heavy white + dark outline, accent words), `box` (white rounded bar, dark text, accent underline), `clean` (thin outline, soft shadow, accent underline). A shot may override with its own `style` |
| `accent` | `#ffd640` | colour of `[marked]` words, title highlight, stickers' default |
| `cap_y`, `cap_size` | `0.69`, by style | caption centre as a fraction of height; font px at 1080 wide. A shot may override both (move a caption off text that is already in the picture, or switch that shot to `box`) |
| `tone` | `mz` | how the lines talk: `mz` (MZ 텐션), `warm` (다정한 일상), `review` (솔직 리뷰어), `sitcom` (시트콤 내레이션), `mono` (감성 독백) — `references/TONE.md`; `check.py` checks the lines against it |
| `filter` | `none` | colour look for every shot: `none`, `food`, `bright`, `film`, `cool`, `mono` |
| `blur_faces` | `false` | mosaic every face (YuNet) in every shot; per shot too |
| `voice` | `{engine: supertonic, name: F2, speed: 1.12, pitch: 0, lead: 0.12}` | narration. `name` a voice preset (`presets.py voices`: engine, voice, speed, pitch) or an engine's own voice (Supertonic F1–F5 / M1–M5); keys given here override the preset's; `pitch` in semitones (formants kept); `lead` = seconds from cut to first word. Lines are cached in `cache/voice/` per voice + words + seed. A ready file per line: `say_file` |
| `music` | `{engine: procedural}` | `{file: "music/bgm.wav", offset: 0}` for a generated or library track (looped with a 1 s equal-power crossfade if short); `{engine: mrt2, prompt: "cozy acoustic guitar vlog, soft shaker", seed, seconds, bpm, loop_from}` for local AI music (Magenta RT 2 — runs `music_gen.py` once, caches `music/mrt2_<hash>.wav`; set `seconds` a little over the film so re-timing does not regenerate; `bpm` is only for `beat_sync` and `mood` only for the web player's stand-in — write the tempo you asked for in the prompt; credit Google in the post); or `{engine: procedural, mood: bright\|cozy\|dreamy\|hype, bpm, seed}` |
| `music_db`, `duck` | `-12`, `0.55` | music level under nothing; how far it dips under a voice (0–1). Keep the music audible — ~14 dB under the voice |
| `beat_sync`, `beat_div` | `false`, `1` | snap every cut to the music's beat grid (`60/bpm*beat_div` s) |
| `title` | — | `{kicker, text, until, y, size, kicker_color}`: the hook card over the first shot(s). `text` takes `\n` and `[marked]` words |
| `outro` | — | `{text, sub, dur, y, color}`: a card that pops over the last shot's final `dur` seconds |

## Shots (in order)

| key | default | what |
|---|---|---|
| `src` | — | clip or photo |
| `kind` | video | `photo` for a still (EXIF rotation applied) |
| `in` | `0` | where the shot starts in the clip (s) |
| `out` | — | for `speech` shots: where the kept speech ends |
| `rate` | `1` | playback speed (2.2 = fast-forward through a long action; < 1 slow motion) |
| `len`, `min`, `tail` | —, `1.2`, `0.28` | the shot lasts `max(min, line + lead + tail, len)`; with `beat_sync` it is rounded up to the beat |
| `zoom` | `[1.0, 1.06]` | scale at start → end (Ken Burns / slow push). A photo hook usually starts tight (`[1.45, 1.08]`) and pulls out |
| `focus`, `focus_end` | `[0.5,0.5]` | point (fractions of the frame) the zoom centres on, start → end — put it on the subject |
| `say` | — | narration line (TTS). One short spoken sentence, 1.5–3 s |
| `say_file` | — | a ready voice file instead of TTS (VARCO, ElevenLabs with permission, a recording) |
| `say_speed`, `say_pitch`, `say_seed` | voice's, `0` | per line; change `say_seed` for another take of the same words (`lines.py take N`) |
| `say_voice` | — | this line in another voice: a preset id or a voice dict — e.g. a short punchline in the character voice, once or twice a film (`lines.py voice N <id>`) |
| `cap` | — | on-screen caption. ≤ 2 lines, ≤ 16 characters a line, `[word]` in accent colour |
| `speech` | `false` | keep the clip's own voices (between `in` and `out`) at full level, music ducks; caption it with what was said (from OVERVIEW.md) |
| `orig` | `0` (1 for speech) | level of the clip's own sound (0.15–0.3 for ambience under narration) |
| `transition` | `cut` | into this shot: `cut` (cut with a 7 % punch-in that settles), `punch` (same, with a whoosh), `whip` (whip pan with motion blur + whoosh), `zoom` (zoom-through), `fade` (cross-dissolve), `flash` (white flash + shimmer), `none` |
| `filter`, `grade`, `blur_faces` | plan's | `grade`: `auto` (lift dim footage, default) or a gamma number (1.3 = brighter) |
| `stickers` | `[]` | `[{kind, x, y, at, dur, size, color, text, rot, sound}]`. kinds: `sparkle`, `star`, `heart`, `circle` (ring around something), `arrow`, `burst` (spiky with `text`), `label` (pill with `text`). Pop in at `at` s with a click, bob gently |

## Example

```json
{
  "topic": "광교 갤러리아 단지 팝업 뿌시러 가기",
  "style": "pop", "accent": "#ffd640", "filter": "food",
  "voice": {"engine": "supertonic", "name": "F2", "speed": 1.12},
  "music": {"engine": "procedural", "mood": "bright", "bpm": 100},
  "beat_sync": true,
  "title": {"kicker": "광교 갤러리아", "text": "단지 팝업\n[뿌시러] 가기", "until": 2.75},
  "shots": [
    {"src": "footage/section.jpg", "kind": "photo", "zoom": [1.45, 1.08], "focus": [0.6, 0.66], "len": 2.8,
     "say": "광교 갤러리아 단지 팝업, 뿌시러 갑니다!"},
    {"src": "footage/bus.mp4", "in": 0.2, "transition": "whip",
     "say": "팝업 열렸다길래, 바로 버스 타고 출발!", "cap": "팝업 열렸다길래\n바로 [버스 타고 출발]"},
    {"src": "footage/cutting.mp4", "in": 24.4, "out": 27.4, "speech": true, "cap": "\"밑에 [두꺼운 떡]이 있어\""}
  ]
}
```
