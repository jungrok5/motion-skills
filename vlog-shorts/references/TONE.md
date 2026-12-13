# Tone — how the lines talk

The owner's note: the lines are not a description of the footage. They are **맛깔나게, 센스 있게** — the way a friend
narrates their own day on Shorts, with today's MZ words where they land. The agent writes them; `tone.py` (also run
by `check.py`) catches the usual misses. Presets, slang lists and examples live in `lib/presets.json`.

## Pick the tone
`plan.json` `"tone"`: one of the presets below. **Default `mz`.** If the user has not said, use `mz` and offer the
others in one line (`python3 scripts/presets.py tones`). A user's own words ("좀 차분하게", "리뷰처럼") pick the closest.

| id | label | voice of it | slang |
|---|---|---|---|
| `mz` | MZ 텐션 | 반말, reactions, inner thoughts, twists, exaggeration; endings alive (…잖아, …각, …이지, ?!) | 2–4 a film |
| `warm` | 다정한 일상 | soft 반말, small feelings and details, no hype | 0–1 |
| `review` | 솔직 리뷰어 | 존댓말, verdict → reason, numbers (price, wait, portion), one honest downside | 0–2 |
| `sitcom` | 시트콤 내레이션 | a deadpan third-person narrator; irony, foreshadowing; the line and picture slightly disagree | 0–2 |
| `mono` | 감성 독백 | short, slow, room to breathe; senses (light, sound, temperature) and one feeling | none |

## Rules for every line
1. **Never narrate the obvious.** The picture already shows the bus, the cake, the street. Say what it can't: why you
   came, what you expected vs what happened, how it tasted, what you thought at that second.
   - ✗ `점심은 비빔밥입니다.` → ✓ `점심은 비빔밥… 근데 재료가 여섯 개? 이거 정성 반칙이지`
   - ✗ `카페에 도착했어요.` → ✓ `웨이팅 40분 실화… 근데 오히려 좋아`
2. **One beat, one line: 2–3 seconds.** About 12–22 syllables at the narrator's pace; over 24 is two beats — split the
   shot or cut words. The caption is the line's short echo (≤ 2 × 16 characters), not a transcript.
3. **Shape the film like a joke.** Hook (a promise or a question) → build-up → a twist or payoff on the reveal shot →
   a closing line that loops back to the hook. At least half the lines carry a reaction (!, ?, an interjection, a
   thought: 잖아 / 거든 / 줄 알았는데 / 몰랐다).
4. **Slang is seasoning.** The tone's count (mz: 2–4 for the whole film), each word once, on the beats that earn it
   (the reveal, the taste, the twist) — never two in one line unless it's the punchline. Use the `fresh` list;
   a `stale` word sounds dated (warn); a `banned` word mocks people (fail, always).
5. **Vary the endings.** Not every line ending in …어 / …요. Mix a question, an exclamation, a trailing …, a noun stop.
6. **One register.** `review` is 존댓말; the others are 반말. Don't switch mid-film unless it's a deliberate gag.
7. **Truth.** A taste, price or wait nobody said is the agent's guess — mark it to the user, or ask. Exaggeration is
   fine (`세상에서 제일 바삭`), invented facts are not.
8. **End on an aside.** A whispered afterthought lands better than a summary (VLLO's own edits do this): a last card or
   line that winks — `다음 주말? 벌써 계획 중`, `(지갑은 못 본 척해 주세요… 속닥)` — beats "오늘도 즐거웠다".
9. **Second voice for punchlines.** A short reaction insert (`바삭!`, `이거지~`) can go to the character voice preset
   (`say_voice`) — once or twice a film, like a sound effect, never a dialogue.

## The slang lists
`lib/presets.json` → `slang.fresh` / `stale` / `banned`. Fresh words go stale fast: when the owner says one sounds old,
move it to `stale` in the same PR (and add what people say instead). Never add a word that sneers at a group (age,
gender, region, disability, kids, parents) — those go to `banned`.

## What the check says
`python3 scripts/tone.py plan.json` (and `check.py`) — warns on: a line that reads like a description (`여기는…`,
`…입니다`), more than half the lines with no reaction, a line over 24 syllables (or over 3.4 s once rendered), slang
outside the tone's range, the same slang twice, the same ending in over half the lines, the wrong register; fails on a
banned word.
