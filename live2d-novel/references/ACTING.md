# Acting — what a character can do, and the numbers behind it

`lib/acting.js` turns cues into rig parameters for any time t. The idle grammar follows live2d-forge's acting director
(MIT © 2026 Peng Xiao); the gestures are keyed in this repo after references/ANIMATION-PRINCIPLES.md.

## Always on (no cue needed)
| what | numbers |
|---|---|
| breath | a 4.2 s wave shaped inhale 32 % · hold 10 % · exhale 46 % · pause 12 % (not a sine); chest and shoulders rise 1.3–1.6 px, the head rides on it |
| idle drift | yaw 1.4° + 0.5°, pitch 0.9° + 0.3°, roll 1.1°, lean 0.45° of smooth noise at 0.05–0.4 Hz, seeded per character |
| blinks | every 2.5–5.5 s (seeded), 15 % doubled 0.32 s later; frames half 0.05 s → closed 0.09 s → half 0.07 s; forced on an expression change and a big look; none while a happy face already has its eyes shut |
| saccades | every 1.8–4 s a small jump (±0.13 × ±0.08 of the eye range) around the gaze target, 50 ms |
| gaze | on a new look the eyes arrive in ≈ 70 ms (ease-out), the head starts 0.12 s later and arrives in 0.55 s; the head carries 9° yaw / 6° pitch per unit of look, the eyes take the rest |
| springs | hair L / R ≈ 1 Hz, ζ ≈ 0.37; bangs 1.45 Hz; back hair 0.84 Hz; hem 0.95 Hz; accessory 1.18 Hz — thrown by the head / body / chest anchor's acceleration plus wind (lib/physics.js, from koma-rig's pendulum table) |

## Looks (`look:`)
`front` `left` `right` `down` `up` `away`, or `[x, y]` in −1..1 (x right, y down). `to: '<name>'` on a line turns the
listener toward the speaker.

## Gestures (`act:`), one-shot, added on top
| act | dur | shape |
|---|---|---|
| `nod` | 0.8 s | a small lift (−1.6°) → down 6.5° → back past rest (−1°) → settle; a 1.2 px bob at the bottom |
| `nod2` | 1.1 s | two nods, the second smaller |
| `shake` | 1.0 s | yaw ±7° twice, decaying, a little pitch down |
| `startle` | 1.1 s | a 2-frame dip, a 4-frame jolt up (4 px), back (−4° pitch) and toward the sound (4.5° yaw, 0.7° lean), a long settle |
| `sigh` | 2.6 s | inhale (breath +0.9), hold, the head drops 4° with half-lowered lids, recover |
| `laugh` | 1.2 s | bounces at 4 Hz decaying, the chin lifts 2.5°, a little roll |

## Holds (`act:`), a pose that stays until the next hold or `reset`
| hold | pose (per `amt`, `dir`) |
|---|---|
| `tilt` | roll 6°, yaw 2°, pitch 1.5° |
| `lean` | lean −2.2°, shoulders turn 0.8, pitch 2°, yaw 4° (toward `dir`) |
| `turn` | yaw 14°, shoulders 0.9, roll −2° |
| `down` · `up` | pitch +8° and roll 1.5° · pitch −6° |
| `reset` | back to rest |
Every hold is keyed: first 8 % of the way the *other* way (anticipation), then 7 % past the pose (overshoot), then settle.
Its duration grows with the distance — `0.42 + 0.06 × biggest change` seconds (lean counts 3×, shoulders 4×), 0.55–1.3 s
— and a `reset` takes 1.3× as long: letting go is slower than taking a pose.

## Expressions (`expr:`)
`neutral` plus every `expr_<name>` take of that character (the example: happy, sad, surprised, pout, shy). Each is cut
into an eyes-and-brows part and a mouth part. A mood with an open mouth (laugh, gasp) talks by flapping between its own
mouth and the rest mouth; a closed one (pout, frown) keeps its mouth under the a / i / o shapes. An expression other than
neutral or shy centres the irises (the take drew them there).

Silent, an open mouth holds only for a beat: 1.6 s after the mood starts or after the character's line ends, and through
a `laugh`; then the painted rest mouth comes back under the mood's eyes (a laugh settles into a closed-eye smile).
`surprised` is a passing mood: it settles back to neutral with a blink 2 s after it starts, or 1 s after the line it is
said with, unless another expression comes first (wide eyes over a resting smile read smug, not startled).

## Lip flap
The typed text is split into syllables (vowel groups); each opens the mouth (`a` for a, `o` for o / u, `i` for e / i / y)
and the consonants or space after it close it. Every shape holds at least 3 frames; a syllable that would fall more than
0.1 s behind the text is dropped (never one before a pause). Result in the example: 6.7–10 changes a second, open about
half the time. A small 1.4° nod accents stressed syllables.

## Limits
After everything is summed: yaw ±16°, pitch −6° (chin up) … +11°, roll ±9°, lean ±3.6°, shoulders ±2.3, as
`L · tanh(x / L)` (small angles unchanged). check.mjs fails yaw past 18°, a chin lifted past −7°, pitch past 12°,
roll past 10°, lean past 4°.
