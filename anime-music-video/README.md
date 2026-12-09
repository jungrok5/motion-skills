# anime-music-video

A TV-anime opening — picture **and song** — written entirely in code. Hand-inked cel characters posed from a 3D
skeleton (two-tone shading, rim light, hair locks, blinking eyes, cloth that follows late), gouache backgrounds built as
3D sets, flat-shape anime fire, spark bolts, impact frames, a manga-page cut-in, brush-written kanji and katakana sound
lettering, all cut on the song's bar grid. The song is code too: a synthesised singer (a glottal pulse through a tube
model of the vocal tract, singing Japanese morae), a band arranged from chords and section moods, and sound effects driven
by the picture. Give it a topic and it writes the song, the cast and 16–24 shots. One page plays live and sings (♪);
the render script makes a 1920×1080 MP4 with the song and an English lyric subtitle track.

```bash
cd examples/lantern-festival
node ../../scripts/song.mjs song.js                                   # the song → out/song.wav + out/song-spectrum.png
node ../../scripts/cast.mjs cast.html                                 # the cast sheet → out/cast.png (fails on bad joints / sliding feet)
node ../../scripts/render.mjs film.html --sheet 16 --scale .5         # 16 moments → out/film-sheet.jpg
node ../../scripts/check.mjs film.html                                # loads, draws, deterministic, bodies every frame, song renders
node ../../scripts/render.mjs film.html --workers 4                   # 54 s → out/film.mp4 (+ film.wav, film.srt)
node ../../scripts/bundle.mjs film.html                               # one self-contained HTML that plays and sings
node ../../scripts/new-film.mjs ../../../my-op                        # start your own (or --from lantern-festival)
node ../../scripts/voice-check.mjs                                    # measure the singer (formants, pitch, loudness)
```

Requirements: Node 18+, Playwright Chromium, ffmpeg. No network, no npm install, no GPU. To watch a page live, serve its
folder (`python3 -m http.server`) — it is an ES module; press ♪ to hear it sing and 字 for the lyrics.

Topic in, film out: the topic is first written as a brief (`references/BRIEF.md`: story, cast with mass and idle, song
plan, a shot table of pose · gaze · anticipation · action · recovery), the song is written and rendered first, the cast
sheet is checked both ways, and then the shots are keyed on the bar grid (`references/STORY.md`).

Example: `examples/lantern-festival/` 「灯せ · Light It」 (54 s, 36 bars at 160 BPM, 20 shots: one lantern in the rain →
the festival street → a soot moth snuffs the lights → they fight it with festival fire → the light goes out → a hand,
"now." → every lantern at once → the sky full of lights). Original song, cast and story.

Source — made after ChetasLua's **noroi-iwai** (https://github.com/ChetasLua/noroi-iwai), an anime opening whose picture
and song were both code. That repository has no licence, so nothing from it is copied: this skill re-implements its
methods in its own engine (`references/SOURCE.md`), and uses none of the fan film's world or characters.
Live pages: https://jungrok5.github.io/motion-skills/anime-music-video/
