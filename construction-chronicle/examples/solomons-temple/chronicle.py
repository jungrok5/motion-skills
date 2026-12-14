"""The film: THE FIRST TEMPLE — a time-lapse of the House on Mount Moriah, from David's threshing floor to the
dedication. Shots and story days are planned in BRIEF.md; dates and sizes come from research/.

Story day T = days from 2 Ziv in Solomon's 4th year (966 BCE): David's shots are before day 0, the cedar and quarry
shots just before it. Each shot's caption names its verse; the year is the conventional chronology (research/
timeline.json grades every date)."""
AERIAL = dict(haze_dist=7000)

FILM = dict(
    title='THE FIRST TEMPLE',
    place='JERUSALEM',
    span='c. 966 – 959 BCE',
    fps=24, size=(1280, 720), out_size=(1920, 1080), seed=7,
    site=dict(lat=31.778, lon=35.235),
    day0_doy=118,
    credit='github.com/jungrok5/motion-skills',
    look=dict(exposure=-3.0),
    shots=[
        # --- David (2 Sam 24; 1 Chr 22; 28)
        dict(id='s01_floor', frames=192, T=(-3301, -3300), hour=(6.0, 17.6), fade_in=24,
             caption=dict(year='c. 975 BCE', line='The threshing floor of Araunah · David builds an altar (2 Sam 24:25)')),
        dict(id='s02_stores', frames=168, T=(-2950, -1650), hour=(9.5, 9.5), time_ease='io',
             caption=dict(year='c. 974 BCE', line='David lays aside stone, cedar and bronze in abundance (1 Chr 22:2-5)')),
        # --- the materials (1 Kgs 5)
        dict(id='s03_quarry', frames=216, T=(-420, -380), hour=(8.0, 15.0),
             caption=dict(year='c. 967 BCE', line='Stones made ready at the quarry · no iron tool at the House (1 Kgs 6:7)')),
        dict(id='s04_cedar', frames=168, T=(-300.0, -299.97), hour=(16.6, 17.2), look=AERIAL,
             caption=dict(year='c. 967 BCE', line='Cedar from Lebanon, floated down the coast (1 Kgs 5:23)')),
        # --- the House (1 Kgs 6)
        dict(id='s05_plan', frames=168, T=(0, 60), hour=(9.0, 9.0), look=AERIAL,
             caption=dict(year='966 BCE', line='Year four of Solomon, the month Ziv · the House is laid out (1 Kgs 6:1)')),
        dict(id='s06_found', frames=216, T=(40, 430), hour=(10.0, 10.0), time_ease='io',
             caption=dict(year='966 BCE', line='Great stones, costly stones · eight and ten cubits (1 Kgs 7:10)')),
        dict(id='s07_walls', frames=240, T=(420, 1260), hour=(9.5, 9.5), time_ease='io', look=AERIAL,
             caption=dict(year='965 BCE', line='The walls rise · no hammer was heard in the House (1 Kgs 6:7)')),
        dict(id='s08_rebates', frames=168, T=(800, 1500), hour=(11.0, 11.0), time_ease='io',
             caption=dict(year='964 BCE', line='Side chambers · five, six and seven cubits wide (1 Kgs 6:6)')),
        dict(id='s09_roof', frames=192, T=(1240, 1580), hour=(11.0, 11.0), time_ease='io', look=AERIAL,
             caption=dict(year='963 BCE', line='Roofed with beams and planks of cedar (1 Kgs 6:9)')),
        # --- the bronzes (1 Kgs 7)
        dict(id='s10_casting', frames=216, T=(1800.0, 1800.25), hour=(19.6, 19.6), look=dict(exposure=-1.6, haze_amount=0.3),
             caption=dict(year='962 BCE', line='Hiram casts the bronze in clay, in the plain of the Jordan (1 Kgs 7:46)')),
        dict(id='s11_pillars', frames=192, T=(2290, 2345), hour=(8.0, 8.0), time_ease='io',
             caption=dict(year='960 BCE', line='Jachin and Boaz · eighteen cubits high (1 Kgs 7:15-21)')),
        dict(id='s12_sea', frames=168, T=(2370, 2440), hour=(10.5, 10.5), time_ease='io',
             caption=dict(year='960 BCE', line='The Sea · ten cubits brim to brim, on twelve oxen (1 Kgs 7:23-25)')),
        dict(id='s13_shrine', frames=216, T=(1580, 2460), hour=(10.0, 10.0), time_ease='io', look=dict(exposure=-1.9),
             caption=dict(year='961 BCE', line='Cedar within, then gold · two cherubim in the Shrine (1 Kgs 6:15-28)')),
        # --- completion and dedication (1 Kgs 6:38; 8)
        dict(id='s14_complete', frames=216, T=(2600, 2737), hour=(7.7, 8.2), time_ease='io', look=AERIAL,
             caption=dict(year='959 BCE', line='In the month Bul, the eleventh year, the House was finished (1 Kgs 6:38)')),
        dict(id='s15_dedication', frames=216, T=(3070.0, 3070.04), hour=(17.2, 17.8), look=dict(exposure=-2.4),
             caption=dict(year='959 BCE', line='The cloud filled the House of the LORD (1 Kgs 8:10)')),
        dict(id='s16_title', frames=192, T=(3100, 3100), hour=(7.8, 8.0), look=AERIAL, fade_out=36,
             title=dict(title='THE FIRST TEMPLE', sub='JERUSALEM · c. 966 – 959 BCE',
                        small='© 2026 jungrok5 · All rights reserved · made with AI in Blender', at=0.15)),
    ],
)
