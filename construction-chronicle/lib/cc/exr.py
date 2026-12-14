"""Minimal OpenEXR reader (scanline, single or multi part, NONE / ZIPS / ZIP compression, half / float channels) in
numpy. Enough for what Blender writes with exr_codec='ZIP'; keeps the finish step free of bpy and of any extra package."""
import struct
import zlib

import numpy as np


def _header(buf, pos):
    attrs = {}
    while buf[pos] != 0:
        e = buf.index(b'\0', pos)
        name = buf[pos:e].decode()
        pos = e + 1
        e = buf.index(b'\0', pos)
        typ = buf[pos:e].decode()
        pos = e + 1
        size = struct.unpack_from('<i', buf, pos)[0]
        pos += 4
        attrs[name] = (typ, buf[pos:pos + size])
        pos += size
    return attrs, pos + 1


def _chans(attrs):
    chans = []
    cb = attrs['channels'][1]
    p = 0
    while cb[p] != 0:
        e = cb.index(b'\0', p)
        nm = cb[p:e].decode()
        ptype = struct.unpack_from('<i', cb, e + 1)[0]
        chans.append((nm, ptype))
        p = e + 1 + 16
    return chans


def read(path):
    """-> (dict name -> float32 array (H, W), (W, H)). Channel names as in the file ('R', or 'ViewLayer.Combined.R',
    'ViewLayer.Mist.Z' in Blender's multilayer files). Scanline images, single or multi part (Blender writes each
    pass as a part), NONE / ZIPS / ZIP compression."""
    with open(path, 'rb') as fh:
        buf = fh.read()
    if buf[:4] != b'\x76\x2f\x31\x01':
        raise ValueError(f'{path}: not an OpenEXR file')
    version = struct.unpack_from('<I', buf, 4)[0]
    if version & 0x0A00:
        raise ValueError(f'{path}: tiled / deep EXR is not supported (render with exr_codec ZIP)')
    multi = bool(version & 0x1000)
    pos = 8
    parts = []
    if multi:
        while buf[pos] != 0:
            h, pos = _header(buf, pos)
            parts.append(h)
        pos += 1
    else:
        h, pos = _header(buf, pos)
        parts.append(h)
    info = []
    for h in parts:
        comp = h['compression'][1][0]
        x0, y0, x1, y1 = struct.unpack('<4i', h['dataWindow'][1])
        if comp not in (0, 2, 3):
            raise ValueError(f'{path}: EXR compression {comp} is not supported (use ZIP)')
        per_block = {0: 1, 2: 1, 3: 16}[comp]
        H = y1 - y0 + 1
        n = struct.unpack('<i', h['chunkCount'][1])[0] if 'chunkCount' in h else (H + per_block - 1) // per_block
        offs = struct.unpack_from(f'<{n}Q', buf, pos)
        pos += 8 * n
        info.append((h, comp, (x0, y0, x1, y1), per_block, offs))
    bps = {0: 4, 1: 2, 2: 4}
    dt = {0: '<u4', 1: '<f2', 2: '<f4'}
    out = {}
    size_wh = None
    for h, comp, (x0, y0, x1, y1), per_block, offs in info:
        chans = sorted(_chans(h))
        W, H = x1 - x0 + 1, y1 - y0 + 1
        size_wh = (W, H)
        line_bytes = sum(bps[t] for _, t in chans) * W
        planes = {nm: np.empty((H, W), np.float32) for nm, _ in chans}
        for off in offs:
            o = off + (4 if multi else 0)
            y, size = struct.unpack_from('<ii', buf, o)
            data = buf[o + 8:o + 8 + size]
            lines = min(per_block, y1 - y + 1)
            want = line_bytes * lines
            if comp and size < want:
                raw = np.frombuffer(zlib.decompress(data), np.uint8)
                t = (np.cumsum(raw.astype(np.int64)) - 128 * np.arange(len(raw))) & 255
                t = t.astype(np.uint8)
                half = (len(t) + 1) // 2
                d = np.empty(len(t), np.uint8)
                d[0::2] = t[:half]
                d[1::2] = t[half:]
                data = d.tobytes()
            p = 0
            for ln in range(lines):
                row = y - y0 + ln
                for nm, t in chans:
                    planes[nm][row] = np.frombuffer(data, dt[t], W, p)
                    p += W * bps[t]
        out.update(planes)
    return out, size_wh


def layers(path):
    """-> (rgb float32 (H, W, 3) linear, mist float32 (H, W) or None). Where the file has a 'veil' pass (how much
    mist blobs, i.e. smoke and cloud, cover a pixel, summed over the blobs), the mist is the depth *behind* them:
    the pass mixes the near blob with what is behind it, and haze read from that mix outlines a cloud against the sky.
    mist = cover * near + (1 - cover) * behind, near ~ 0, cover ~ 1 - exp(-veil)."""
    ch, _ = read(path)
    def find(sfx):
        for k in ch:
            if k.endswith(sfx):
                return ch[k]
        return None
    rgb = np.stack([find('Combined.R') if find('Combined.R') is not None else find('R'),
                    find('Combined.G') if find('Combined.G') is not None else find('G'),
                    find('Combined.B') if find('Combined.B') is not None else find('B')], -1)
    mist, veil = find('Mist.Z'), find('veil.X')
    if mist is not None and veil is not None:
        cover = np.clip(1 - np.exp(-np.maximum(veil, 0)), 0, 0.97)
        mist = np.minimum(mist / (1 - cover), 1.0)
    return rgb, mist


def read_rgb(path):
    """→ float32 (H, W, 3), linear Rec.709, top row first."""
    ch, _ = read(path)
    keys = {k.split('.')[-1]: k for k in ch}
    return np.stack([ch[keys['R']], ch[keys['G']], ch[keys['B']]], -1)
