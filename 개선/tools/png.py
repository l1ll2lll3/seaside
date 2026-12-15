"""Tiny PNG reader/writer (8-bit, non-interlaced) so the sprite scripts need nothing installed."""
import zlib, struct
def read(path):
    d = open(path, 'rb').read() if isinstance(path, str) else path
    assert d[:8] == b'\x89PNG\r\n\x1a\n'
    i = 8; idat = b''; plte = None; trns = None
    while i < len(d):
        n, t = struct.unpack('>I4s', d[i:i+8]); c = d[i+8:i+8+n]; i += 12 + n
        if t == b'IHDR': w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', c)
        elif t == b'PLTE': plte = [tuple(c[k:k+3]) for k in range(0, len(c), 3)]
        elif t == b'tRNS': trns = c
        elif t == b'IDAT': idat += c
    assert bd == 8 and il == 0, (bd, il)
    bpp = {6: 4, 2: 3, 3: 1, 0: 1, 4: 2}[ct]; raw = zlib.decompress(idat); stride = w * bpp
    rows = []; prev = bytearray(stride); p = 0
    for y in range(h):
        f = raw[p]; p += 1; line = bytearray(raw[p:p+stride]); p += stride
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0; b = prev[x]; c = prev[x - bpp] if x >= bpp else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + b) & 255
            elif f == 3: line[x] = (line[x] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line); prev = line
    px = []
    for y in range(h):
        r = []
        for x in range(w):
            if ct == 6: r.append(tuple(rows[y][x*4:x*4+4]))
            elif ct == 2: r.append(tuple(rows[y][x*3:x*3+3]) + (255,))
            elif ct == 3: k = rows[y][x]; r.append(plte[k] + ((trns[k] if trns and k < len(trns) else 255),))
        px.append(r)
    return w, h, px
def encode(w, h, px):
    raw = b''.join(b'\x00' + bytes(v for p in row for v in p) for row in px)
    def chunk(t, c): return struct.pack('>I', len(c)) + t + c + struct.pack('>I', zlib.crc32(t + c) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
def write(path, w, h, px): open(path, 'wb').write(encode(w, h, px))
