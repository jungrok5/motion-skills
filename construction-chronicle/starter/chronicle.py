"""THE TOWER — the film. A starter: two shots of a placeholder tower on procedural ground, runnable offline.
Replace the model (model.py), the dossier (research/) and the shots with the building's own (BRIEF.md first)."""
FILM = dict(
    title='THE TOWER',
    place='A HILLTOP',
    span='YEAR 1',
    fps=24, size=(1280, 720), out_size=(1920, 1080), seed=1,
    site=dict(lat=31.78, lon=35.23),
    day0_doy=100,                        # day of the year of story day 0 (for the sun)
    credit='github.com/jungrok5/motion-skills',
    look=dict(exposure=-3.0),
    shots=[
        dict(id='s01_rise', frames=96, T=(0, 120), hour=(10.0, 10.0), time_ease='io',
             caption=dict(year='YEAR 1', line='The walls rise course by course (replace: the verse or record)')),
        dict(id='s02_title', frames=72, T=(130, 130), hour=(16.0, 16.3), fade_out=24,
             title=dict(title='THE TOWER', sub='A HILLTOP · YEAR 1', small='© 2026 YOUR NAME · All rights reserved', at=0.2)),
    ],
)
