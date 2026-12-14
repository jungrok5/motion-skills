"""Fetch the site: a terrain model (elevation) and a satellite picture, for a square around a point.

    python3 <skill>/scripts/fetch_site.py --lat 31.7781 --lon 35.2354 --size 6000 --spacing 8

Writes (git-ignored, never committed, never in docs/):
    cache/site/dem.npy        float32 heights in metres, row 0 = north, spacing --spacing metres
    cache/site/dem_far.npy    a coarse square --far metres wide (default 40 km at 80 m) for the horizon
    cache/site/dem.json       centre, size, spacing, the sources and their credit lines
    cache/site/sat.jpg        Sentinel-2 cloudless mosaic of the same square (reference only: it shows today's land)
    cache/site/hillshade.jpg  the DEM shaded, with a 500 m grid, to read the landform beside the satellite picture

Sources
    Elevation: AWS Terrain Tiles (Terrarium PNG, open data; built from SRTM, GMTED, NED, ETOPO1 and others —
      credit line in dem.json). Heights are the modern ground: platforms, fills and quarries since the period are in
      them; model.py sculpts them back (see references/RESEARCH.md "The ground of the period").
    Imagery: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (CC BY 4.0; contains modified Copernicus Sentinel
      data 2016). Used to read the site, not as a texture: it is today's city.
"""
import argparse
import io
import json
import math
import os
import sys
import urllib.request

import numpy as np
from PIL import Image, ImageDraw

DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
SAT_URL = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'
DEM_CREDIT = ('Terrain Tiles (AWS Open Data, Mapzen / Linux Foundation): SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) '
              'and others; see https://github.com/tilezen/joerd/blob/master/docs/attribution.md')
SAT_CREDIT = 'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0'
UA = {'User-Agent': 'construction-chronicle/1.0 (site fetch)'}


def tile_xy(lat, lon, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch(url, cache):
    if os.path.exists(cache):
        return open(cache, 'rb').read()
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    open(cache, 'wb').write(data)
    return data


def mosaic(url, lat, lon, half_m, z, tiles_dir, decode):
    """Tiles covering the square -> (image array, function (x_m, y_m) -> pixel)."""
    m_per_deg_lat = 111320.0
    m_per_deg_lon = 111320.0 * math.cos(math.radians(lat))
    la0, la1 = lat - half_m / m_per_deg_lat, lat + half_m / m_per_deg_lat
    lo0, lo1 = lon - half_m / m_per_deg_lon, lon + half_m / m_per_deg_lon
    x0, y0 = tile_xy(la1, lo0, z)
    x1, y1 = tile_xy(la0, lo1, z)
    tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
    rows = []
    for ty in range(ty0, ty1 + 1):
        row = []
        for tx in range(tx0, tx1 + 1):
            data = fetch(url.format(z=z, x=tx, y=ty), os.path.join(tiles_dir, f'{z}_{tx}_{ty}' + url[-4:]))
            row.append(decode(data))
        rows.append(np.concatenate(row, 1))
    img = np.concatenate(rows, 0)
    ts = img.shape[0] // (ty1 - ty0 + 1)

    def px(xm, ym):
        la = lat + ym / m_per_deg_lat
        lo = lon + xm / m_per_deg_lon
        fx, fy = tile_xy(la, lo, z)
        return (fx - tx0) * ts, (fy - ty0) * ts
    return img, px


def bilinear(img, px, py):
    h, w = img.shape[:2]
    px = np.clip(px, 0, w - 1.001)
    py = np.clip(py, 0, h - 1.001)
    x0, y0 = np.floor(px).astype(int), np.floor(py).astype(int)
    fx, fy = px - x0, py - y0
    if img.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    a = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    b = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--lat', type=float, required=True)
    ap.add_argument('--lon', type=float, required=True)
    ap.add_argument('--size', type=float, default=6000, help='square side in metres')
    ap.add_argument('--spacing', type=float, default=8.0, help='DEM grid spacing in metres')
    ap.add_argument('--zoom', type=int, default=14, help='DEM tile zoom (14 ≈ 8 m pixels at 30°N)')
    ap.add_argument('--sat-zoom', type=int, default=15)
    ap.add_argument('--no-sat', action='store_true')
    ap.add_argument('--far', type=float, default=40000, help='also a coarse far-field square this wide (m), for the horizon; 0 = none')
    ap.add_argument('--far-spacing', type=float, default=80.0)
    ap.add_argument('--project', default='.')
    a = ap.parse_args()
    out = os.path.join(a.project, 'cache', 'site')
    os.makedirs(out, exist_ok=True)
    half = a.size / 2
    n = int(round(a.size / a.spacing)) + 1
    xs = np.linspace(-half, half, n)
    X, Y = np.meshgrid(xs, xs[::-1])                     # row 0 = north

    def dec_dem(b):
        im = np.asarray(Image.open(io.BytesIO(b)).convert('RGB'), np.float64)
        return im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    dem, px = mosaic(DEM_URL, a.lat, a.lon, half * 1.05, a.zoom, os.path.join(out, 'tiles'), dec_dem)
    PX, PY = px(X, Y)
    H = bilinear(dem, PX, PY).astype(np.float32)
    np.save(os.path.join(out, 'dem.npy'), H)
    meta = dict(lat=a.lat, lon=a.lon, size=a.size, spacing=a.spacing, n=n, zoom=a.zoom,
                min=float(H.min()), max=float(H.max()), centre=float(bilinear(H, np.array([n / 2]), np.array([n / 2]))[0]),
                axes='x east, y north, metres from the centre; row 0 = north', dem_source=DEM_URL, dem_credit=DEM_CREDIT)
    # hillshade with a 500 m grid
    gy, gx = np.gradient(H, a.spacing)
    az, alt = math.radians(315), math.radians(40)
    sl = np.arctan(np.hypot(gx, gy))
    asp = np.arctan2(-gx, gy)
    hs = np.sin(alt) * np.cos(sl) + np.cos(alt) * np.sin(sl) * np.cos(az - asp)
    img = Image.fromarray((np.clip(hs, 0, 1) * 255).astype(np.uint8)).convert('RGB')
    d = ImageDraw.Draw(img)
    for k in range(-int(half // 500), int(half // 500) + 1):
        p = (k * 500 + half) / a.spacing
        d.line([(p, 0), (p, n)], fill=(200, 60, 40) if k == 0 else (90, 120, 160))
        d.line([(0, p), (n, p)], fill=(200, 60, 40) if k == 0 else (90, 120, 160))
    img.save(os.path.join(out, 'hillshade.jpg'), quality=88)
    if a.far:
        fh = a.far / 2
        fn = int(round(a.far / a.far_spacing)) + 1
        fx = np.linspace(-fh, fh, fn)
        FX, FY = np.meshgrid(fx, fx[::-1])
        fz = max(8, a.zoom - 4)
        fdem, fpx = mosaic(DEM_URL, a.lat, a.lon, fh * 1.02, fz, os.path.join(out, 'tiles'), dec_dem)
        FPX, FPY = fpx(FX, FY)
        FH = bilinear(fdem, FPX, FPY).astype(np.float32)
        np.save(os.path.join(out, 'dem_far.npy'), FH)
        meta.update(far_size=a.far, far_spacing=a.far_spacing, far_n=fn, far_zoom=fz)
        print(f'far field {fn}×{fn} at {a.far_spacing} m: {FH.min():.0f}–{FH.max():.0f} m')
    if not a.no_sat:
        def dec_sat(b):
            return np.asarray(Image.open(io.BytesIO(b)).convert('RGB'), np.float64)
        sat, spx = mosaic(SAT_URL, a.lat, a.lon, half * 1.05, a.sat_zoom, os.path.join(out, 'tiles'), dec_sat)
        m = min(2048, n * 2)
        xs2 = np.linspace(-half, half, m)
        X2, Y2 = np.meshgrid(xs2, xs2[::-1])
        SX, SY = spx(X2, Y2)
        S = bilinear(sat, SX, SY)
        Image.fromarray(np.clip(S, 0, 255).astype(np.uint8)).save(os.path.join(out, 'sat.jpg'), quality=88)
        meta.update(sat_source=SAT_URL, sat_credit=SAT_CREDIT)
    json.dump(meta, open(os.path.join(out, 'dem.json'), 'w'), indent=1)
    print(f'dem {n}×{n} at {a.spacing} m: {H.min():.0f}–{H.max():.0f} m, centre {meta["centre"]:.1f} m -> {out}')


if __name__ == '__main__':
    sys.exit(main())
