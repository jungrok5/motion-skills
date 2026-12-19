# motion-skills

A collection of Claude Code skills for making motion graphics. Each top-level folder with a `SKILL.md` is one skill
(`canvas-film/`, `tech-motion-explainer/`, `promo-video/`, `motion-webtoon/`, `specimen-tour/`, `cinematic-3d/`, `machine-sim/`, `pixel-diorama/`, `paper-road/`, `pop-up-textbook/`, `knit-diorama/`, `painted-anime-short/`, `ink-summoning/`, `holo-pass/`, `crayon-statechart/`, `cartoon-3d-short/`, `sketchnote-explainer/`, `aesthetics-film/`, `sketch-cartoon-short/`, `sight-gag-short/`, `live-character/`, `parallax-facade/`, `perspective-illusion/`, `hands-on-lab/`, `map-dive/`, `cursor-swarm/`, `swarm-world/`, `doodle-styles/`, `cinecode/`, `paper-cutout-short/`, `heritage-blueprint/`, `point-cloud-morph/`, `landmark-map-3d/`, `ultimate-move-short/`, `luminous-score/`, `photoreal-film/`, `aphorism-film/`, `pencil-dream-short/`, `kinetic-type-collage/`, `oil-paint-world/`, `ink-word-world/`, `lineage-glow/`, `dragon-realm/`, `speedpaint-replay/`, `shred-poster/`, `colored-pencil-world/`, `cloth-rig-character/`, `ink-water-emergence/`, `ballpoint-doodle-short/`, `feeling-pastel/`, `living-realm/`, `scanned-realm/`, `agent-launch-film/`, `storybook-portrait/`, `storybook-short/`, `torn-page-journey/`, `pencil-live-action/`, `walking-colossus/`, `sprite-stack-short/`, `shadow-critter-vignette/`, `street-run-montage/`, `logo-construction/`, `sprite-stack-flight/`, `painted-cloak-hero/`, `machine-build-reel/`, `machine-wilds/`, `lived-in-room/`, `ten-second-scene/`, `prompt-sprite-game/`, `pixel-world-compiler/`, `pop-up-quest/`, `manga-background-3d/`, `engraving-collage-film/`, `bounce-symphony/`, `printmade-scene/`, `one-line-drawing/`, `trail-texture-world/`, `light-pass/`, `fold-out-map/`, `principle-pass/`, `plan-build-film/`, `nested-world-loop/`, `embroidery-reel/`, `color-cycle-breakdown/`, `latte-art-pour/`, `painted-cinemagraph/`, `canopy-light-loop/`, `anime-music-video/`, `flash-step-arena/`, `vlog-shorts/`, `anime-scenery-render/`, `live2d-novel/`, `construction-chronicle/`, `bestiary-folio/`, and the fifteen live-page skills `hypertext-hotel/`, `time-machine-page/`, `lit-room/`, `wet-ink-page/`, `jelly-page/`, `sheet-city/`, `event-horizon-page/`, `shatter-page/`, `app-cube/`, `liquid-glass-page/`, `paper-desk/`, `knitted-page/`, `exploded-view-map/`, `swarm-page/`, `droste-page/`); `docs/` is the samples site on GitHub Pages (pushes to `main` deploy it);
`tools/` holds repo tooling, not skills; `references/` holds notes shared by all skills.

- **Read `references/OWNER-FEEDBACK.md` before working on any skill**: the owner's notes, kept as standing rules. Every
  new note from the owner is written into the repository in the same PR that acts on it (shared ones there; one skill's
  in that skill's `SKILL.md` Rules or `references/`), and a tool written for a job goes into the skill's `scripts/` or
  `tools/` — nothing the next session needs stays on this machine.
- A piece that needs a ready-made 3D model (a skill using three.js, when its style allows outside models): read
  `references/3D-MODELS.md` first — free Polyfork models, commercial use OK, but never commit their `.mjs` source,
  and committed GLBs need their CC BY credit line. Skills that say code-only (`machine-sim`, `swarm-world`,
  `aesthetics-film`, `photoreal-film`, `ink-word-world`, `dragon-realm`, `living-realm`, `torn-page-journey`, `walking-colossus`, `logo-construction`, `sprite-stack-flight`, `ten-second-scene`, `pixel-world-compiler`, `pop-up-quest`, `bounce-symphony`, `one-line-drawing`, `engraving-collage-film`, `trail-texture-world`, `fold-out-map`, `principle-pass`, `nested-world-loop`, `embroidery-reel`, `color-cycle-breakdown`, `latte-art-pour`, `painted-cinemagraph`, `canopy-light-loop`, `anime-music-video`, `flash-step-arena`, `anime-scenery-render`, `bestiary-folio`, and every live-page skill) stay code-only.
- `pencil-live-action` builds its real world from Poly Haven CC0 scans the same way: listed per film in `assets.json`, fetched
  with `scripts/fetch-assets.mjs` into a git-ignored `assets/`; commit only `assets.json` and `manifest.cdn.json` (URLs). Its site
  demos read the scans from Poly Haven's server (`window.PLA_CDN` / `?cdn=1`); never put scans in `docs/`.
- Live-page skills (`hic: true` in `SKILL.md`) build a working web page whose real DOM is drawn by WebGL through
  HTML-in-Canvas. They share one runtime: `tools/hic/hic.js`, `tools/hic/hic-test.mjs` and `references/HTML-IN-CANVAS.md`
  are the masters, and each skill carries copies (`lib/hic.js`, `scripts/hic-test.mjs`, `references/HIC.md`). Edit only the
  masters, then run `node tools/sync-hic.mjs`. `--check` must pass before a PR. Read `references/HTML-IN-CANVAS.md` before
  touching one: the page stays real (selectable, typeable, findable) and what you see is what you click.
- `plan-build-film` writes every building as code (procedural materials); its optional Poly Haven CC0 textures are fetched
  with `scripts/fetch-assets.py` into `$PBF_ASSETS`, never committed, never in `docs/`. A person's sketch or brochure plan stays
  out of the repo unless they own it and say so; renders go to the git-ignored `pbf-out/`.
- `scanned-realm` draws its surfaces, objects, ground plants, tree leaves, a few whole trees and kits of structures from Poly Haven CC0 scans, listed per realm in
  `assets.json` and fetched with `scripts/fetch-assets.mjs`. Never commit a realm's `assets/` and never put scans in
  `docs/`; its site demos are built with `build.mjs --cdn` (the page reads the scans from Poly Haven's server and shows the credit).
- `machine-wilds` **moved to its own repository** (https://github.com/jungrok5/machine-wilds, with its history); the folder here is a frozen copy — make
  changes there, not here. What follows describes it as it was: `machine-wilds` is the `scanned-realm` engine (forked: its own `lib/`) with walking machines, relief and mist. Its scans follow the
  same rule (per realm in `assets.json`, fetched, never committed, site demos built with `--cdn`). Its machines are built and moved by
  code only; before any render run `node machine-wilds/scripts/gym.mjs <realm> --course` and `<realm>` — a kind or a way that fails
  there is fixed in its numbers or its line on the land, never by loosening a limit. A new realm designs its own machines —
  the walker's own two-legged body included (`avatar: true`; it steps as it goes, `lib/48_mech_avatar.js`, and is judged on its exercise).
- A skill (or piece) whose bodies move — people, animals, creatures: read `references/MOTION-QUALITY.md` and take the
  "AI slop" look out — weight sets timing, inertia / follow-through, anticipation before and recovery after big moves,
  every idle breathes, planted feet never slide (turns are stepped). Motion comes from a video-model reference →
  key poses → rig numbers + interpolation, not from limbs tweened separately in code. A new skill ships those as
  brief fields, Rules, a motion row on the cast sheet and `check` failures.
- Keying any motion (bodies, props, logos, cameras, UI): read `references/ANIMATION-PRINCIPLES.md` — story keys first, then
  the principles pass in its order (timing → anticipation → arcs → planted contacts → follow-through / overlap → squash →
  secondary → exaggeration), with starting numbers. `principle-pass/lib/principles.js` is the toolkit to copy (easing,
  Hermite arcs, springs, squash, breath, and a meter); `node principle-pass/scripts/audit.mjs --page <page>` measures any
  page that exposes `window.__principles`.
- `prompt-sprite-game` paints its cast with Tessera-small (CC BY-NC 4.0) in the player's browser, loaded from the Hugging Face Hub
  at a pinned revision: never vendor the model or `tessera.js`, never commit or put in `docs/` a sprite it painted (previews go to the
  git-ignored `ref/`), and keep a hand-drawn grid for every cast member. Its motion is code-keyed (no generated motion).
- `vlog-shorts` edits a person's own phone footage into a Short: their clips, photos, transcripts and renders are private —
  never committed, never in `docs/` (its samples are made from code or from this repo's own films). Narration is local —
  our own voices designed on Qwen3-TTS (Apache-2.0; never a clone of a person or of another app's voice) or Supertonic — and music is procedural or local (Magenta RT 2, CC-BY-4.0, credit Google); paid voices / music (VARCO
  Sound, ElevenLabs, Suno) only on the owner's yes for that request.
- `construction-chronicle` researches a building before it builds it: every size and date in its `research/` dossier with a source and a grade,
  checked by `scripts/audit.py`. Its DEM, satellite picture and fetched sources go to a git-ignored `cache/`, renders to `out/`; never commit them,
  never put them in `docs/` (the satellite picture is a reference, never a texture).
- `live2d-novel` paints its characters and places with Varco3D image models (not code-only) and cuts them into rig layers;
  each example lists its picked takes by URL in `assets.json`, fetched by `scripts/build.mjs` into git-ignored `raw/` and
  `build/`. Raw takes are never committed. The one exception, by the owner's yes (2026-12-14, "docs/에 커밋", after
  "cdn얼마나 유지될줄 알고"): the samples page's demo keeps its processed WebP layers and plates in `docs/live2d-novel/`.
  The look is clean anime-game art in the manner the owner named ("원신같은 깔끔한 느낌"), always an original cast.
- Generated video / image / voice is a reference, never a committed asset: keep it out of the repo (scratch or a
  git-ignored `ref/`), never in `docs/`. **ElevenLabs (any tool: speech, sound, music, image, video, voice design,
  agents) only after the owner says yes for that request** — say what, which model, how many takes, rough cost, then
  wait; no answer means no call. Code-only skills take no generated motion at all.
- Adding a skill, or absorbing one from another project repo: follow `CONTRIBUTING.md` step by step (a skill takes a topic and designs a new piece in its style — not a
  re-render of its example or a fill-in template; folder layout,
  provenance in `SKILL.md` + `docs/skills.json`, `references/LESSONS.md`, verify from a clean copy, samples page from `docs/_template/`;
  a skill with characters checks every body for impossible bends and front / back / left / right — a cast sheet turned both ways plus a
  joint-limit check).
  A source on X: `x.com` answers a plain fetch with 402 — read it through `api.fxtwitter.com/2/thread/<id>` and the clip from
  `video.twimg.com` (CONTRIBUTING.md "X · Threads 게시물에서 출처 읽기"); if a permission check blocks those hosts, ask the owner
  once instead of guessing the post or hunting for workarounds.
  Every link the user gave to make the skill from (repo, X / Threads post, video, article, site) is its source, so users
  can see what it was made from: list it in `docs/skills.json` `sources` (shown on the hub card), end the `SKILL.md`
  `description` with it, and put it in the README and the samples page — `node tools/build-hub.mjs --check` fails if one is missing.
  Leave the source repo untouched unless asked.
- The hub (`docs/index.html`) is registry-driven: edit `docs/skills.json`, then run `node tools/build-hub.mjs`
  (`--check` to verify). Never hand-edit the block between `<!-- skills:start -->` and `<!-- skills:end -->`, and never
  put a skill's samples on the hub — they go on `docs/<skill>/index.html`.
- Never put MP4s (or other large media) in `docs/`. Thumbnails are 640 px JPEGs; posters ~1200×675, ≤ 200 KB.
- Shared look lives in `docs/assets/site.css` / `site.js`; skill pages keep the template's sections and classes.
- Before finishing any site change, serve `docs/` (`python3 -m http.server`) and check the hub and touched pages at
  1280 px and 390 px, dark and light: no horizontal scroll, no console errors or 404s, demos load. `node tools/site-check.mjs "" <page>/`
  does those checks (add `--shots=<dir>` to look at them).
- Work on a branch and **always finish with a PR to `main`** — every change, a new skill included. Never push to
  `main`, never merge a PR (or enable auto-merge), never merge a branch into `main` locally: the owner reviews and
  merges. Bring `main` into your branch, not the other way round. Only an explicit "merge it" from the owner for that
  PR changes this.
- **A new skill is the standing exception (the owner's rule, 2026-11):** render the worked example's MP4 with the skill's
  own render script (scratch or a git-ignored `out/`, never committed, never in `docs/`), watch it (a contact sheet at
  least), send it to the owner (`SendUserFile`; a ~720 px preview if the full file is large), then — once every check in
  CONTRIBUTING.md §4 passes and the PR is open with the branch up to date with `main` — merge that PR into `main` yourself
  (a merge commit through the GitHub tools, not a local merge or a push to `main`). If a check fails or the PR is not
  `clean`, fix it or stop and report; never merge red. Every other change still waits for the owner's merge.
