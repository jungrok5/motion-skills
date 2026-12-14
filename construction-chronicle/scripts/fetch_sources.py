"""Fetch the research sources listed in research/sources.json (each entry's `fetch` URL, else its `url`) into
cache/sources/<id>.<ext> (git-ignored: copies to read, never committed, never in docs/).

    python3 <skill>/scripts/fetch_sources.py                # all, skipping ones already fetched
    python3 <skill>/scripts/fetch_sources.py --ids K1,C2 --force

Prints a line per source: bytes fetched, or the error. A JSON text (Sefaria's API) is also written as plain text
(<id>.txt, one verse per line) so a measurement can be checked against its verse."""
import argparse
import json
import os
import re
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402

UA = {'User-Agent': 'construction-chronicle/1.0 (research fetch)'}


def plain(data):
    """Sefaria v3 JSON -> 'ref verse: text' lines (tags stripped)."""
    try:
        j = json.loads(data)
    except ValueError:
        return None
    out = []
    for v in j.get('versions', []):
        txt = v.get('text')
        ref = j.get('ref', '')
        if isinstance(txt, str):
            txt = [txt]

        def walk(t, path):
            if isinstance(t, list):
                for i, x in enumerate(t):
                    walk(x, path + [i + 1])
            elif isinstance(t, str):
                s = re.sub(r'<[^>]+>', '', t)
                out.append(f'{ref} {".".join(map(str, path))}: {s}')
        walk(txt, [])
    return '\n'.join(out) or None


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--ids')
    p.add_argument('--force', action='store_true')
    a = p.parse_args()
    root = os.path.abspath(a.project)
    src = json.load(open(os.path.join(root, 'research', 'sources.json')))['sources']
    want = set(a.ids.split(',')) if a.ids else None
    d = os.path.join(root, 'cache', 'sources')
    os.makedirs(d, exist_ok=True)
    bad = 0
    for s in src:
        if want and s['id'] not in want:
            continue
        url = s.get('fetch') or s.get('url')
        if not url or s.get('kind') in ('elevation', 'satellite'):
            continue                                    # the site has its own fetcher: scripts/fetch_site.py
        ext = '.json' if '/api/' in url else '.html'
        path = os.path.join(d, s['id'] + ext)
        if os.path.exists(path) and not a.force:
            print(f'{s["id"]:6} cached')
            continue
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                data = r.read()
            open(path, 'wb').write(data)
            txt = plain(data) if ext == '.json' else None
            if txt:
                open(path[:-5] + '.txt', 'w').write(txt + '\n')
            print(f'{s["id"]:6} {len(data):8d} bytes  {url}')
        except Exception as e:                          # noqa: BLE001
            bad += 1
            print(f'{s["id"]:6} FAILED {type(e).__name__}: {e}  {url}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
