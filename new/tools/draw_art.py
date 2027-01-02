#!/usr/bin/env python3
"""새 판의 자연물과 건물 그림을 그려 tools/art/*.png로 저장한다.  python3 tools/draw_art.py
빛은 늘 왼쪽 위에서 온다. 크기와 기준점은 tools/art/meta.json에 적고, make_assets.py가 읽는다. (Pillow 필요)"""
import json, math, os, random
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'art'); os.makedirs(OUT, exist_ok=True)
META = {}
INK = '#2a1f2d'
LEAF = ['#24503a', '#356f3c', '#4f9040', '#76b34a', '#a9d662']
LEAF2 = ['#2a5238', '#40733a', '#5f963c', '#8ab845', '#bddb62']
NEEDLE = ['#173a3b', '#1f5046', '#2c6b4d', '#438a57', '#6fb069']
STONE = ['#4c4a5c', '#6c6b7d', '#8f8f9f', '#b4b4c0', '#d8d8df']
BARK = ['#472b22', '#6a4129', '#8d5a35', '#b27c4a']
STRAW = ['#8c5f2c', '#b4843a', '#d3a64c', '#e9c86e', '#f7e4a0']
WOOD = ['#5a3626', '#7a4c30', '#9a653c', '#b9824e', '#d5a468']
SLATE = ['#2f4458', '#3f5b70', '#547789', '#7398a5', '#9fbfc4']
def rgb(c): return tuple(int(c[k:k + 2], 16) for k in (1, 3, 5)) + (255,) if isinstance(c, str) else c
def h2(x, y, s=0):
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535
def noise(x, y, s=0):
    i, j = math.floor(x), math.floor(y); a, b = x - i, y - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b
def pick(ramp, v): return ramp[max(0, min(len(ramp) - 1, int(v * len(ramp))))]

class Pic:
    def __init__(s, w, h, ax, ay): s.w, s.h, s.ax, s.ay = w, h, ax, ay; s.d = {}
    def set(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h and c: s.d[x, y] = rgb(c)
    def put(s, rows, x, y, pal):
        for b, r in enumerate(rows):
            for a, c in enumerate(r):
                if c in pal: s.set(x + a, y + b, pal[c])
    def line(s, x0, y0, x1, y1, c):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for k in range(int(n) + 1): s.set(round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n), c)
    def poly(s, P, fn):                                    # 볼록하지 않아도 돼요. fn(x, y)가 색이거나 색을 돌려주는 함수
        for y in range(s.h):
            for x in range(s.w):
                px, py, on = x + .5, y + .5, False
                for k in range(len(P)):
                    (a, b), (c, d) = P[k], P[k - 1]
                    if (b > py) != (d > py) and px < (c - a) * (py - b) / (d - b) + a: on = not on
                if on: s.set(x, y, fn(x, y) if callable(fn) else fn)
    def quad(s, O, U, V, fn):                              # 기울어진 네모: fn(a, b), 0~1
        det = U[0] * V[1] - U[1] * V[0]
        if abs(det) < 1e-6: return
        for y in range(s.h):
            for x in range(s.w):
                px, py = x + .5 - O[0], y + .5 - O[1]; a, b = (px * V[1] - py * V[0]) / det, (U[0] * py - U[1] * px) / det
                if 0 <= a < 1 and 0 <= b < 1: s.set(x, y, fn(a, b) if callable(fn) else fn)
    def outline(s, c=INK, diag=False):
        N = [(1, 0), (-1, 0), (0, 1), (0, -1)]; add = {(x + a, y + b) for x, y in s.d for a, b in N} - set(s.d)
        for x, y in add: s.set(x, y, c)
    def merge(s, o, dx=0, dy=0):
        for (x, y), c in o.d.items(): s.set(x + dx, y + dy, c)
    def copy(s): p = Pic(s.w, s.h, s.ax, s.ay); p.d = dict(s.d); return p
def save(name, frames):
    f = frames[0]; im = Image.new('RGBA', (f.w * len(frames), f.h))
    for k, p in enumerate(frames):
        for (x, y), c in p.d.items(): im.putpixel((k * f.w + x, y), c)
    im.save(os.path.join(OUT, name + '.png'), optimize=True); META[name] = dict(w=f.w, h=f.h, n=len(frames), ax=f.ax, ay=f.ay)

# ---------- 잎 뭉치: 공을 여러 개 겹쳐 왼쪽 위에서 빛을 비춰요 ----------
def leaves(p, balls, ramp, seed, whole):
    cx, cy, R = whole
    for y in range(p.h):
        for x in range(p.w):
            best = None
            for k, (bx, by, r) in enumerate(balls):
                dx, dy = x + .5 - bx, y + .5 - by; rr = r + (noise(math.atan2(dy, dx) * r * .55 + 50, k * 9, seed) - .5) * 2.2; q = dx * dx + dy * dy
                if q >= rr * rr: continue
                z = math.sqrt(rr * rr - q) + by * .55 + k * .01
                if best is None or z > best[0]: best = (z, dx / rr, dy / rr)
            if not best: continue
            _, nx, ny = best; nz = math.sqrt(max(0, 1 - nx * nx - ny * ny)); lit = -nx * .46 - ny * .62 + nz * .42
            g = -(x - cx) / R * .13 - (y - cy) / R * .22; clump = (noise(x / 2.1, y / 1.6, seed + 5) - .5) * .42
            p.set(x, y, pick(ramp, .37 + lit * .40 + g + clump * .62))
def trunk(p, x, top, bot, w, seed, roots=True):
    for y in range(top, bot + 1):
        t = (y - top) / max(1, bot - top); ww = w + (2 if roots and t > .86 else 1 if roots and t > .68 else 0); a = x - ww // 2
        for k in range(ww):
            v = .86 - k / max(1, ww - 1) * .72 + (noise(k * 1.3, y / 3.2, seed) - .5) * .35 - (.35 if t < .22 else 0); p.set(a + k, y, pick(BARK, v))
def tree(seed, balls, tx=20, w=5, ramp=LEAF, top=30):
    p = Pic(42, 58, 21, 53); trunk(p, tx, top, 54, w, seed); q = Pic(42, 58, 21, 53)
    leaves(q, balls, ramp, seed, (21, 21, 20)); p.merge(q); p.outline('#1c3630')
    for (x, y), c in list(p.d.items()):                       # 줄기 둘레는 갈색 테두리
        if y > 42 and c == rgb('#1c3630'): p.set(x, y, '#33211f')
    return p
save('tree', [
    tree(3, [(21, 12, 9), (12, 20, 9), (30, 19, 9), (21, 23, 10), (11, 29, 7.500), (31, 29, 7.500), (21, 32, 8)]),
    tree(8, [(17, 12, 8.500), (27, 15, 8.500), (10, 23, 8), (21, 24, 9.500), (32, 25, 7.500), (15, 32, 7), (27, 33, 6.500)], 21, 5, LEAF2),
    tree(14, [(22, 9, 7), (15, 16, 8), (28, 17, 8), (21, 22, 9), (12, 26, 7), (30, 27, 7), (21, 31, 7.500)], 21, 4, LEAF),
])
def pine(w, h, tiers, seed, tw, base):
    ax = w // 2; p = Pic(w, h, ax, h - 5); trunk(p, ax, base - 4, h - 4, tw, seed); q = Pic(w, h, ax, h - 5); top = 2; n = len(tiers)
    for k in range(n - 1, -1, -1):                              # 아래층부터, 위층이 덮어요
        half = tiers[k]; yb = base - (n - 1 - k) * (base - top - 9) / n; yt = yb - (base - top) / n * 1.50 - 1; yt = max(top, yt) if k else top
        for x in range(w):
            dx = x + .5 - ax - .5; ad = abs(dx)
            if ad > half: continue
            droop = (1 - ad / half) * -2.2 + 1.2; saw = [0, 1.6, 2.400, .8][(x + k * 2 + seed) % 4]; bottom = yb + droop + saw - (1.5 if ad > half - 1 else 0)
            for y in range(int(yt), int(bottom) + 1):
                t = (y - yt) / (yb - yt)
                if ad > half * min(1, max(0, t) ** 1.15) + .6: continue
                v = .54 - dx / half * .24 + (t - .66) * (.95 if k else .55) + (noise(x / 1.5 + k * 7, (y + ad * .7) / 1.7, seed) - .5) * .30 - (.16 if y >= int(bottom) else 0)
                q.set(x, y, pick(NEEDLE, v))
    p.merge(q); p.outline('#122c2e')
    for (x, y), c in list(p.d.items()):
        if y > base + 3 and c == rgb('#122c2e'): p.set(x, y, '#33211f')
    return p
save('pine', [pine(31, 56, [5.500, 8.500, 11, 13.500], 2, 4, 46), pine(31, 56, [5, 7.500, 10, 12], 5, 4, 47), pine(31, 56, [6, 9.500, 14], 9, 4, 45)])
save('bigpine', [pine(45, 94, [6, 9.500, 12.500, 15.500, 18, 20.500], 4, 7, 78), pine(45, 94, [6, 9, 12, 14.500, 17.500, 19.500], 11, 7, 79)])

# ---------- 덤불, 바위, 돌멩이, 그루터기 ----------
def bush(seed, balls, ripe, spots):
    p = Pic(28, 21, 14, 17); leaves(p, balls, LEAF2, seed, (14, 11, 13)); p.outline('#1c3630')
    if ripe:
        for x, y in spots:
            for a, b, c in [(0, 0, '#ff8a86'), (1, 0, '#e5404b'), (0, 1, '#e5404b'), (1, 1, '#a82440')]: p.set(x + a, y + b, c)
    return p
B1, S1 = [(14, 8, 6.500), (7, 12, 5.500), (21, 12, 5.500), (14, 14, 5.500)], [(10, 5), (16, 8), (6, 11), (12, 13), (20, 12), (17, 15), (22, 9)]
B2, S2 = [(10, 9, 6), (19, 10, 6), (6, 14, 4.500), (15, 14, 5.500), (23, 14, 4)], [(8, 6), (13, 10), (19, 7), (5, 13), (17, 14), (22, 12), (11, 15)]
save('bush', [bush(2, B1, 0, S1), bush(2, B1, 1, S1), bush(7, B2, 0, S2), bush(7, B2, 1, S2)])
def rock(faces, moss, seed):
    p = Pic(30, 23, 15, 18)
    for P, tone in faces: p.poly(P, lambda x, y, t=tone: pick(STONE, t + (noise(x / 2.600, y / 2.1, seed) - .5) * .20))
    top = {}
    for x, y in p.d: top[x] = min(top.get(x, 99), y)
    for x, y0 in top.items():
        if x < 19: p.set(x, y0, STONE[4])
        if moss[0] <= x <= moss[1]:
            for k in range(1 + int(noise(x / 2, 3, seed) * 3.400)): p.set(x, y0 + k, ['#8ab845', '#5f963c', '#40733a'][min(2, k)])
    p.outline('#2f2b3c'); return p
save('rock', [
    rock([([(2, 19), (3, 11), (8, 5), (12, 11), (11, 21), (5, 21)], .58), ([(8, 5), (16, 3), (23, 7), (18, 12), (12, 11)], .84), ([(12, 11), (18, 12), (19, 21), (11, 21)], .44), ([(18, 12), (23, 7), (28, 13), (27, 19), (19, 21)], .22)], (15, 21), 1),
    rock([([(3, 19), (4, 13), (9, 9), (14, 13), (13, 21), (6, 21)], .60), ([(9, 9), (17, 6), (25, 11), (14, 13)], .84), ([(14, 13), (25, 11), (27, 18), (22, 21), (13, 21)], .27)], (6, 10), 5),
    rock([([(2, 20), (2, 15), (6, 11), (10, 15), (9, 21)], .55), ([(6, 11), (11, 10), (12, 15), (10, 15)], .82), ([(9, 21), (10, 9), (15, 3), (18, 9), (18, 21)], .60), ([(15, 3), (21, 5), (24, 11), (18, 9)], .84), ([(18, 9), (24, 11), (27, 19), (23, 21), (18, 21)], .24)], (19, 23), 9),
])
ROCKS = [
    [([(2, 19), (3, 11), (8, 5), (12, 11), (11, 21), (5, 21)], .58), ([(8, 5), (16, 3), (23, 7), (18, 12), (12, 11)], .84), ([(12, 11), (18, 12), (19, 21), (11, 21)], .44), ([(18, 12), (23, 7), (28, 13), (27, 19), (19, 21)], .22)],
    [([(2, 20), (2, 15), (6, 11), (10, 15), (9, 21)], .55), ([(6, 11), (11, 10), (12, 15), (10, 15)], .82), ([(9, 21), (10, 9), (15, 3), (18, 9), (18, 21)], .60), ([(15, 3), (21, 5), (24, 11), (18, 9)], .84), ([(18, 9), (24, 11), (27, 19), (23, 21), (18, 21)], .24)],
]
def copper(k):                                                 # 구리 바위: 회색 바위에 푸른 녹과 주황 줄
    p = rock(ROCKS[k % 2], (99, 99), 20 + k); V = [[(6, 14), (8, 13), (9, 14), (11, 15), (12, 14)], [(14, 7), (16, 8), (18, 7), (19, 8)], [(15, 15), (16, 16), (18, 16)], [(22, 14), (23, 13), (24, 15)]] if k % 2 == 0 else [[(12, 9), (13, 11), (14, 12), (13, 14)], [(16, 14), (17, 16), (15, 17)], [(4, 16), (6, 17), (7, 16)], [(21, 12), (22, 14), (23, 15)]]
    for L in V:
        for n, (x, y) in enumerate(L):
            if (x, y) in p.d: p.set(x, y, ['#4fd0a5', '#f08a45', '#2f9c86'][n % 3]); p.set(x + 1, y, ['#2f9c86', '#c65f2a', '#4fd0a5'][n % 3]); p.set(x, y + 1, '#c65f2a' if n % 2 else '#26776c')
    return p
save('copper', [copper(0), copper(1)])
def rubble(L, seed):
    p = Pic(30, 23, 15, 17)
    for cx, cy, r in L:
        for y in range(23):
            for x in range(30):
                dx, dy = (x + .5 - cx) / r, (y + .5 - cy) / (r * .8)
                if dx * dx + dy * dy < 1 and abs(dx) + abs(dy) < 1.24: p.set(x, y, pick(STONE, .54 - dx * .24 - dy * .40 + (noise(x / 2, y / 2, seed) - .5) * .16))
    p.outline('#2f2b3c'); return p
save('rubble', [rubble([(15, 8, 5), (8, 14, 6), (21, 14, 6.4), (14, 17, 5)], 1), rubble([(11, 9, 5.500), (19, 11, 5), (7, 16, 5), (22, 17, 5), (14, 17, 5.500)], 2)])
def cave():                                                    # 무너진 굴: 바위 언덕에 검은 입구
    p = Pic(84, 66, 42, 46); H = [(4, 58), (6, 38), (14, 22), (26, 10), (42, 5), (57, 9), (70, 22), (78, 38), (80, 58), (60, 62), (24, 62)]
    def f(x, y): n = noise(x / 9, y / 7, 3) * .5 + noise(x / 3.500, y / 3, 4) * .18; return pick(STONE, .86 - x / 84 * .62 - y / 66 * .22 + (n - .34) * .8)
    p.poly(H, f)
    for x in range(84):                                       # 이끼
        ys = [y for y in range(66) if (x, y) in p.d]
        if ys and 12 < x < 74:
            for k in range(2 + int(noise(x / 4, 2, 9) * 5)): p.set(x, min(ys) + k, ['#8ab845', '#5f963c', '#40733a'][min(2, k // 2)])
    for y in range(66):
        for x in range(84):
            dx, dy = (x - 40) / 15, (y - 62) / 30
            if dx * dx + dy * dy < 1 and y < 62: p.set(x, y, '#17131f' if dx * dx + dy * dy < .78 else '#332c40')
    for x, y, w in [(26, 30, 28)]:                              # 버팀목
        for a in range(w):
            for d in range(4): p.set(x + a, y + d + (a // 9), WOOD[3 - d // 2])
        for d in range(28):
            for a in range(4): p.set(x + a, y + d + 3, WOOD[3 - a // 2]); p.set(x + w - 4 + a, y + d + 5, WOOD[2 - a // 2])
    p.outline('#2f2b3c'); return p
save('cave', [cave()])
def pebble(L, seed):
    p = Pic(20, 11, 10, 7)
    for cx, cy, a, b in L:
        for y in range(11):
            for x in range(20):
                dx, dy = (x + .5 - cx) / a, (y + .5 - cy) / b
                if dx * dx + dy * dy < 1: p.set(x, y, pick(STONE, .56 - dx * .26 - dy * .36))
    p.outline('#2f2b3c'); return p
save('pebble', [pebble([(6, 5.500, 4, 3), (13, 4.500, 3, 2.2), (12, 7.500, 3.200, 2)], 1), pebble([(12, 5, 4.200, 3.100), (5, 6.500, 3, 2.2)], 2), pebble([(8, 4.200, 3.200, 2.2), (14, 6, 3.200, 2.500), (5, 7.200, 2.400, 1.700)], 3)])
def stump():
    p = Pic(20, 15, 10, 10)
    for x in range(20):
        for y in range(15):
            dx = (x + .5 - 10); e = ((dx / 6) ** 2 + ((y + .5 - 5) / 3) ** 2) ** .5
            if abs(dx) < 6 + (y > 9) * .9 and 5 <= y < 5 + 6.500 - (dx / 7) ** 2 * 2.6: p.set(x, y, pick(BARK, .72 - dx / 6 * .36 + (h2(x, y // 4, 3) - .5) * .3))
            if e < 1: p.set(x, y, ['#e9c48c', '#cf9f63', '#edcf9b', '#d3a56a'][min(3, int(e * 4))] if e < .86 else '#a8713f')
    for x, y in [(3, 11), (4, 12), (16, 11), (15, 12)]: p.set(x, y, BARK[1])
    p.outline('#33211f'); return p
save('stump', [stump()])

# ---------- 밭작물 ----------
def crop(stage):
    p = Pic(32, 30, 16, 21); G = {'d': '#2f6b3a', 'g': '#4f9a3f', 'l': '#8fcb52', 'o': '#ff8b2e', 'O': '#d65f1c', 'y': '#ffc06a', 'k': '#5a321f'}
    K = [['l..l', '.gg.', '.dd.'], ['..l..l..', '.lg.gl..', 'l.dggd.l', '.gdggdg.', '..dddd..'], ['.l..l..', 'lg.lg.l', '.gdgdg.', '.dgdgd.', '..yoo..', '..ooO..', '..kOk..']][stage]
    for x, y in [(16, 15), (9, 18), (23, 18), (16, 21)]: p.put(K, x - len(K[0]) // 2, y - len(K) + 3, G)
    return p
def plot():                                                    # 「짓기」 단추에 쓰는 밭 한 칸
    p, q = Pic(32, 30, 16, 21), crop(2)
    for y in range(30):
        for x in range(32):
            if abs(x - 15.5) / 15 + abs(y - 18) / 7.500 < 1: p.set(x, y, ['#58331f', '#734629', '#734629', '#8a5a3a'][int((x + 2 * y) % 8 / 2)])
    p.outline('#472818'); p.merge(q); return p
def wheat(stage):
    p = Pic(32, 30, 16, 21); K = [['l.l.l', 'g.g.g', '.ggg.', '.dgd.'], ['.y.y.y.', 'yYyYyYy', '.Y.Y.Y.', '.w.w.w.', '.wwwww.', '..www..', '..wkw..']][stage]
    for x, y in [(16, 15), (9, 18), (23, 18), (16, 21), (12, 17), (20, 17), (12, 20), (20, 20)]: p.put(K, x - len(K[0]) // 2, y - len(K) + 3, {'l': '#a9d662', 'g': '#6ca743', 'd': '#3f7d3c', 'y': '#fbe28a', 'Y': '#e9b93f', 'w': '#c9973a', 'k': '#8c5f2c'})
    return p
def wplot():
    p = plot(); q = Pic(32, 30, 16, 21); q.d = {k: c for k, c in p.d.items() if c not in [rgb(x) for x in ('#2f6b3a', '#4f9a3f', '#8fcb52', '#ff8b2e', '#d65f1c', '#ffc06a', '#5a321f')]}
    for y in range(30):
        for x in range(32):
            if abs(x - 15.5) / 15 + abs(y - 18) / 7.500 < 1 and (x, y) not in q.d: q.set(x, y, '#734629')
    q.merge(wheat(1)); return q
def vine(stage):                                               # 포도: 받침대를 타고 오르는 덩굴
    p = Pic(32, 30, 16, 21); K = [['.l.g.', '.gbl.', '.lbg.', '..b..', '..b..'], ['.lggl.', 'lgGgGl', 'gvVgvg', '.VvVv.', '.gvVg.', '..vb..', '..bb..', '..bb..']][stage]
    for x, y in [(16, 14), (9, 17), (23, 17), (16, 21)]: p.put(K, x - len(K[0]) // 2, y - len(K) + 3, {'l': '#a9d662', 'g': '#5f9c44', 'G': '#3f7d3c', 'b': '#7a4c30', 'v': '#8a4fb5', 'V': '#5f2f8a'})
    return p
def vplot():
    p = wplot(); W0 = [rgb(x) for x in ('#fbe28a', '#e9b93f', '#c9973a', '#8c5f2c')]; p.d = {k: ('#734629' and rgb('#734629')) if c in W0 else c for k, c in p.d.items()}; p.merge(vine(1)); return p
save('crop', [crop(0), crop(1), crop(2), plot(), wheat(0), wheat(1), wplot(), vine(0), vine(1), vplot()])

# ---------- 건물: u는 오른쪽 아래, v는 왼쪽 아래, z는 위 (한 칸 = 1, 높이는 픽셀) ----------
class House(Pic):
    def at(s, u, v, z): return (s.ax + (u - v) * 16, s.ay + (u + v) * 8 - z)
    def face(s, a, b, c, fn): A, B, D = s.at(*a), s.at(*b), s.at(*c); s.quad(A, (B[0] - A[0], B[1] - A[1]), (D[0] - A[0], D[1] - A[1]), fn)
    def pts(s, L): return [s.at(*q) for q in L]
    def post(s, u, v, z0, z1, w=2, tone=2, r=WOOD):
        x, y = s.at(u, v, 0); x = round(x - w / 2)
        for k in range(w):
            for z in range(z0, z1): s.set(x + k, round(y) - z - 1, r[max(0, tone - k)])
def logs(H, dark, seed, row=4):
    def f(a, b):
        z = b * H; k = int(z // row); m = z % row; v = (.60 if m >= row - 1 else .44 if m >= 1 else .16) - dark + (noise(a * 9 + k * 5, k * 3, seed) - .5) * .14; return pick(WOOD, v + .14)
    return f
def thatch(L, seed, tone=0, rows=5):
    def f(a, b):                                            # a: 용마루를 따라, b: 0 처마 ~ 1 용마루
        x = a * L; e = b * rows + (noise(x / 1.4, 1, seed) - .5) * .55; m = e % 1; v = .70 + tone + (m - .6) * .22 + (noise(x / .9, int(e) * 7, seed + 3) - .5) * .30
        if m < .22: v -= .36
        return pick(STRAW, v)
    return f
def shingle(L, rows, tone=0, r=SLATE):
    def f(a, b):
        e = b * rows; k = int(e); m = e % 1; q = a * L / 5 + (k % 2) * .5; v = .56 + tone + (h2(int(q + 20), k, 5) - .5) * .30
        if m < .24 or q % 1 < .16: v -= .26
        return pick(r, v)
    return f
def footing(H, z=3):
    def f(a, b): return pick(STONE, (.62 if (a * H) % 5 > 1 else .30) - (0 if b > .4 else .12))
    return f
W = .88
def hut(stage, lit=False):
    p = House(78, 90, 39, 68); n = [6, 13, 24, 24, 24][stage]; base = 3
    if stage < 3:                                           # 마루와 안쪽 벽
        p.poly(p.pts([(-W, -W, base), (W, -W, base), (W, W, base), (-W, W, base)]), lambda x, y: pick(WOOD, .62 if (x + 2 * y) % 8 > 1 else .38))
        if stage:
            p.face((-W, -W, base), (W, -W, base), (-W, -W, n), logs(n - base, .10, 3)); p.face((-W, W, base), (-W, -W, base), (-W, W, n), logs(n - base, .26, 4))
    p.face((-W, W, 0), (W, W, 0), (-W, W, base), footing(28)); p.face((W, W, 0), (W, -W, 0), (W, W, base), lambda a, b: pick(STONE, .34 if (a * 28) % 5 > 1 else .12))
    p.face((-W, W, base), (W, W, base), (-W, W, n), logs(n - base, 0, 1)); p.face((W, W, base), (W, -W, base), (W, W, n), logs(n - base, .30, 2))
    if stage >= 2:                                          # 문과 창문 (빛 드는 왼쪽 벽)
        glass = ['#ffe9a0', '#ffc95c'] if lit else ['#6f95ad', '#3f5f7a']
        def door(a, b): return WOOD[0] if a < .13 or a > .87 or b > .90 else '#f2cf6a' if .66 < a < .80 and .42 < b < .54 else pick(WOOD, .24 if int(a * 10) % 3 else .10)
        p.face((-.02, W, base), (.50, W, base), (-.02, W, 17), door)
        def win(a, b): return WOOD[4] if a < .14 or a > .86 or b < .16 or b > .86 else WOOD[3] if .44 < a < .56 else glass[0] if b > .55 else glass[1]
        p.face((-.70, W, 7.500), (-.22, W, 7.500), (-.70, W, 16), win)
        p.face((W, .24, 8), (W, -.24, 8), (W, .24, 16), lambda a, b: WOOD[2] if a < .16 or a > .84 or b < .16 or b > .86 else WOOD[1] if .42 < a < .58 else glass[1 if not lit else 0])
    if stage < 3:
        for u, v in [(-W, -W), (W, -W), (-W, W), (W, W)]: p.post(u, v, 0, n + 5, 3, 3)
    if stage == 2:                                          # 서까래
        for u in (-W, 0, W):
            A, B, C = p.at(u, W, n), p.at(u, 0, 43), p.at(u, -W, n); p.line(*A, *B, WOOD[3]); p.line(A[0] + 1, A[1], B[0] + 1, B[1], WOOD[1]); p.line(*B, *C, WOOD[2])
        A, B = p.at(-W, 0, 43), p.at(W, 0, 43); p.line(*A, *B, WOOD[3]); p.line(A[0], A[1] + 1, B[0], B[1] + 1, WOOD[1])
    if stage >= 3:
        p.poly(p.pts([(W, W, n), (W, 0, 44), (W, -W, n)]), lambda x, y: pick(WOOD, .26 if y % 4 else .08))
        x, y = p.at(W, -.06, 29); p.put(['.oo.', 'ogGo', 'oGGo', '.oo.'], round(x) - 2, round(y) - 2, {'o': WOOD[2], 'g': '#ffe9a0' if lit else '#6f95ad', 'G': '#ffc95c' if lit else '#3f5f7a'})
        cx, cy = p.at(-.45, -.55, 0)                          # 굴뚝
        for a in range(8):
            for z in range(26, 55):
                p.set(round(cx) + a - 4, round(cy) - z, STONE[4] if z >= 53 else pick(STONE, .74 - a * .075 - (.22 if (z % 4 == 0) or (a + (z // 4) * 3) % 5 == 0 else 0)))
        for a in range(2, 6): p.set(round(cx) + a - 4, round(cy) - 54, '#2f2b3c')
        E, R, U = 1.10, 45, 1.10                                # 처마, 용마루, 옆 내밈
        p.poly(p.pts([(U, 0, R), (U, -E, 19.500), (U, -E, 16.500), (U, 0, R - 4)]), STRAW[0])
        p.face((-U, E, 19.500), (U, E, 19.500), (-U, 0, R), thatch(48, 6))
        p.poly(p.pts([(U, E, 19.500), (U, 0, R), (U, 0, R - 4), (U, E, 16.500)]), STRAW[1])
        A, B = p.at(-U, E, 19.500), p.at(U, E, 19.500)                    # 삐죽삐죽한 처마 끝
        for x in range(round(A[0]), round(B[0]) + 1):
            y = A[1] + (x - A[0]) / 2
            for k in range(1 + int(h2(x, 1, 9) * 3)): p.set(x, round(y) + k - 1, STRAW[1 if k < 2 else 0])
        A, B = p.at(-U, 0, R), p.at(U, 0, R)                       # 용마루
        for x in range(round(A[0]), round(B[0]) + 1):
            y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, STRAW[4]); p.set(x, y, STRAW[3]); p.set(x, y + 1, STRAW[3 if x % 6 else 0]); p.set(x, y + 2, STRAW[1])
    p.outline(); return p
save('hut', [hut(0), hut(1), hut(2), hut(3), hut(4, True)])

# ---------- 대장간: 앞이 트인 돌집. 화덕과 모루, 기와지붕과 굵은 굴뚝. 0 터, 1 기둥, 2 다 지음, 3 불을 지핌 ----------
def forge(stage):
    p = House(80, 92, 40, 70); n = 25; lit = stage == 3
    p.poly(p.pts([(-W, -W, 3), (W, -W, 3), (W, W, 3), (-W, W, 3)]), lambda x, y: pick(STONE, .42 + (h2((x + 2 * y) // 7, (2 * y - x) // 7, 4) - .5) * .3 - (.18 if (x + 2 * y) % 7 < 1 else 0)))
    p.face((-W, W, 0), (W, W, 0), (-W, W, 3), footing(28)); p.face((W, W, 0), (W, -W, 0), (W, W, 3), lambda a, b: pick(STONE, .34 if (a * 28) % 5 > 1 else .12))
    def brick(H, dark):
        def f(a, b):
            z = b * H; k = int(z // 5); q = a * 5 + (k % 2) * .5; return pick(STONE, .62 - dark + (h2(int(q), k, 6) - .5) * .28 - (.28 if z % 5 < 1 or q % 1 < .12 else 0))
        return f
    hh = [6, 15, n, n][stage]; p.face((-W, -W, 3), (W, -W, 3), (-W, -W, hh), brick(hh - 3, .16)); p.face((-W, W, 3), (-W, -W, 3), (-W, W, hh), brick(hh - 3, .26))
    if stage:
        p.face((-.7, -.30, 3), (.15, -.30, 3), (-.7, -.30, 14), brick(11, 0)); p.face((.15, -.30, 3), (.15, -.85, 3), (.15, -.30, 14), brick(11, .3)); p.poly(p.pts([(-.7, -.85, 14), (.15, -.85, 14), (.15, -.30, 14), (-.7, -.30, 14)]), STONE[3])
        p.face((-.52, -.30, 4), (-.02, -.30, 4), (-.52, -.30, 11), (lambda a, b: '#fff0a0' if b < .35 and .2 < a < .8 else '#ffb03a' if b < .65 else '#e0562a') if lit else '#241c26')
    if stage >= 2:
        x, y = map(round, p.at(.10, .50, 3)); p.put(['..kkkkkkkkk.', '.kwwwsssssSk', 'kwssssssssSk', '.kkkSSSSSkk.', '...kSSSSk...', '..kkSSSSkk..', '.kbbbbbbbbk.', '.kbBbBbBbBk.', '.kkkkkkkkkk.'], x - 6, y - 9, {'k': INK, 'w': '#e9eef4', 's': '#aab3c2', 'S': '#6d7480', 'b': WOOD[2], 'B': WOOD[0]})
        x, y = map(round, p.at(-.45, .62, 3)); p.put(['.kkkkkk.', 'kbwwwwbk', 'kbaaaabk', 'kBbbbbBk', 'kBBBBBBk', '.kkkkkk.'], x - 4, y - 6, {'k': INK, 'b': WOOD[3], 'B': WOOD[1], 'w': '#a9dcea', 'a': '#5f9fc0'})
    for u, v in [(-W, W), (W, -W), (W, W)]: p.post(u, v, 0, n if stage else 9, 3, 3)
    if stage >= 2:
        cx, cy = p.at(-.30, -.58, 0)
        for a in range(10):
            for z in range(26, 60): p.set(round(cx) + a - 5, round(cy) - z, STONE[4] if z >= 58 else pick(STONE, .66 - a * .06 - (.24 if z % 5 == 0 or (a + (z // 5) * 4) % 6 == 0 else 0)))
        for a in range(3, 7): p.set(round(cx) + a - 5, round(cy) - 59, '#e0562a' if lit else '#2f2b3c')
        E, R, U = 1.04, 42, 1.06
        p.poly(p.pts([(U, 0, R), (U, -E, 21), (U, -E, 18), (U, 0, R - 4)]), SLATE[0]); p.face((-U, E, 21), (U, E, 21), (-U, 0, R), shingle(48, 6, .02))
        p.poly(p.pts([(U, E, 21), (U, 0, R), (U, 0, R - 3), (U, E, 18)]), SLATE[1]); A, B = p.at(-U, E, 21), p.at(U, E, 21)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y, SLATE[1]); p.set(x, y + 1, SLATE[0])
        A, B = p.at(-U, 0, R), p.at(U, 0, R)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, SLATE[4]); p.set(x, y, SLATE[3]); p.set(x, y + 1, SLATE[1])
    p.outline(); return p
save('forge', [forge(k) for k in range(4)])

# ---------- 화덕: 둥근 벽돌 화덕과 반죽 탁자, 천막 지붕. 0 터, 1 쌓는 중, 2 다 지음, 3 불을 지핌, 4 반죽, 5 굽는 중, 6 다 구운 빵 ----------
BRICK = ['#5c2f2a', '#8a4636', '#b0603f', '#cf7f50', '#e9a470']
def oven(stage):
    p = House(84, 74, 42, 52); lit = stage in (3, 4, 5, 6)
    p.poly(p.pts([(-W, -W, 2), (W, -W, 2), (W, W, 2), (-W, W, 2)]), lambda x, y: pick(STONE, .46 + (h2((x + 2 * y) // 7, (2 * y - x) // 7, 5) - .5) * .28 - (.18 if (x + 2 * y) % 7 < 1 else 0)))
    p.face((-W, W, 0), (W, W, 0), (-W, W, 2), footing(28)); p.face((W, W, 0), (W, -W, 0), (W, W, 2), lambda a, b: pick(STONE, .34 if (a * 28) % 5 > 1 else .12))
    def bricks(H, dark, w=5):
        def f(a, b): z = b * H; k = int(z // 4); q = a * w + (k % 2) * .5; return pick(BRICK, .66 - dark + (h2(int(q), k, 8) - .5) * .3 - (.34 if z % 4 < 1 or q % 1 < .12 else 0))
        return f
    H = 6 if stage == 0 else 11
    p.face((-.78, .05, 2), (.30, .05, 2), (-.78, .05, H), bricks(H - 2, 0)); p.face((.30, .05, 2), (.30, -.80, 2), (.30, .05, H), bricks(H - 2, .28, 4))
    p.poly(p.pts([(-.78, -.80, H), (.30, -.80, H), (.30, .05, H), (-.78, .05, H)]), lambda x, y: pick(BRICK, .5 if (x + 2 * y) % 6 > 1 else .25))
    if stage:
        cx, cy = p.at(-.24, -.38, H); R, top = 17, 19 if stage > 1 else 9     # 둥근 지붕
        for y in range(-top, 9):
            for x in range(-R, R + 1):
                q = (x / R) ** 2 + ((y / top) ** 2 if y < 0 else (y / 9) ** 2)
                if q < 1: p.set(round(cx) + x, round(cy) + y, pick(BRICK, .70 - x / R * .30 - y / 40 + (h2((x + (y // 4 % 2) * 3) // 6, y // 4, 9) - .5) * .22 - (.24 if y % 4 == 0 or (x + (y // 4 % 2) * 3) % 6 == 0 else 0)))
        if stage > 1:
            for z in range(14, 32):                                 # 굴뚝
                for a in range(6): p.set(round(cx) + 2 + a, round(cy) - z - 2, BRICK[4] if z > 29 else pick(BRICK, .68 - a * .09 - (.24 if z % 4 == 0 else 0)))
            mx, my = p.at(-.26, .05, H); mx, my = round(mx) - 1, round(my)        # 아궁이
            for y in range(-9, 2):
                for x in range(-7, 8):
                    w = 7 * math.sqrt(max(0, 1 - ((y + 0) / 10) ** 2)) if y < 0 else 7
                    if abs(x) <= w: p.set(mx + x, my + y + (x // 2), BRICK[1] if abs(x) > w - 1.5 or y < -7 else (('#fff0a0' if y > -3 and abs(x) < 3 else '#ffb03a' if y > -5 else '#c8452a') if lit else '#2a1a20'))
            if stage == 5:
                for a in (-3, 1): p.put(['.oo.', 'oOOo'], mx + a, my - 2 + a // 2, {'o': '#b8763a', 'O': '#e9b066'})
    if stage > 1:                                                # 반죽 탁자
        p.face((-.10, .86, 2), (.84, .86, 2), (-.10, .86, 9), lambda a, b: WOOD[2] if b > .7 or a < .12 or a > .88 else '#00000000' if 0 else WOOD[0]); p.face((.84, .86, 2), (.84, .32, 2), (.84, .86, 9), lambda a, b: WOOD[1]); p.poly(p.pts([(-.14, .28, 9), (.88, .28, 9), (.88, .90, 9), (-.14, .90, 9)]), lambda x, y: pick(WOOD, .92 if (x + 2 * y) % 9 > 1 else .7))
        x, y = map(round, p.at(.30, .56, 9))
        if stage == 4: p.put(['..wwwww..', '.wWWWWww.', 'wWWWWWwws', '.wwwwsss.'], x - 4, y - 3, {'w': '#f3e2c0', 'W': '#fff8e6', 's': '#d8bd90'})
        elif stage == 6:
            for a, b in ((-7, -4), (1, -2), (-4, 0), (4, 3)): p.put(['.ooo.', 'oOLOo', 'ooooo'], x + a, y + b - 2, {'o': '#b8763a', 'O': '#d99a55', 'L': '#f0c583'})
        else: p.put(['.wwww.', 'wWWWWw', 'wwwwww', '.ssss.'], x - 8, y - 5, {'w': '#e6d6b4', 'W': '#fffaf0', 's': '#c9b48c'}); p.line(x + 2, y + 1, x + 9, y + 4, WOOD[1]); p.line(x + 2, y, x + 9, y + 3, WOOD[4])
    p.outline(); return p
save('oven', [oven(k) for k in range(7)])

# ---------- 양조장: 앞이 트인 나무집. 구리 솥과 나무통, 붉은 기와. 0 터, 1 기둥, 2 다 지음, 3 솥이 끓는 중, 4 통이 익는 중(통이 늘어요) ----------
ROOFR = ['#6e2f33', '#97423c', '#bd5a46', '#d97d5b', '#f0a67c']; COPPER = ['#6e3322', '#a4522f', '#cf7a45', '#eda468', '#ffd6a0']
def cask(p, x, y):
    p.put(['.kkkkk.', 'kbBbBbk', 'kiiiiik', 'kbBbBbk', 'kbBoBbk', 'kiiiiik', 'kbBbBbk', '.kkkkk.'], x - 3, y - 7, {'k': INK, 'b': WOOD[3], 'B': WOOD[2], 'i': '#6d7480', 'o': '#f2cf6a'})
def brewery(stage):
    p = House(82, 92, 41, 70); n = 26; hh = [6, 14, n, n, n][stage]
    p.poly(p.pts([(-W, -W, 3), (W, -W, 3), (W, W, 3), (-W, W, 3)]), lambda x, y: pick(WOOD, .58 if (x + 2 * y) % 8 > 1 else .36)); p.face((-W, W, 0), (W, W, 0), (-W, W, 3), footing(28)); p.face((W, W, 0), (W, -W, 0), (W, W, 3), lambda a, b: pick(STONE, .34 if (a * 28) % 5 > 1 else .12))
    p.face((-W, -W, 3), (W, -W, 3), (-W, -W, hh), logs(hh - 3, .10, 3)); p.face((-W, W, 3), (-W, -W, 3), (-W, W, hh), logs(hh - 3, .24, 4))
    if stage >= 2:
        for k in range(1 if stage < 4 else 3): x, y = p.at(.60, -.56 + k * .44, 3); cask(p, round(x), round(y))
        x, y = map(round, p.at(-.22, .42, 3)); r = 7                 # 구리 솥
        for b in range(-13, 1):
            for a in range(-r, r + 1):
                w = r * math.sqrt(max(0, 1 - ((b + 6) / 7.5) ** 2))
                if abs(a) <= w and b > -11: p.set(x + a, y + b, pick(COPPER, .56 - a / r * .34 - (b + 6) / 9 * .12 + (.25 if a == -3 and -9 < b < -3 else 0)))
        for a in range(-5, 6): p.set(x + a, y - 11, COPPER[4]); p.set(x + a, y - 10, COPPER[1] if stage != 3 else '#fff2c8')
        for a in range(-5, 6): p.set(x + a, y + 1, STONE[1]); p.set(x + a, y + 2, '#ffb03a' if stage == 3 and a % 3 else STONE[0])
    for u, v in [(-W, W), (W, -W), (W, W)]: p.post(u, v, 0, n if stage else 9, 3, 3)
    if stage >= 2:
        E, R, U = 1.04, 43, 1.06
        p.poly(p.pts([(U, 0, R), (U, -E, 22), (U, -E, 19), (U, 0, R - 4)]), ROOFR[0]); p.face((-U, E, 22), (U, E, 22), (-U, 0, R), shingle(48, 6, .02, ROOFR)); p.poly(p.pts([(U, E, 22), (U, 0, R), (U, 0, R - 3), (U, E, 19)]), ROOFR[1]); A, B = p.at(-U, E, 22), p.at(U, E, 22)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y, ROOFR[1]); p.set(x, y + 1, ROOFR[0])
        A, B = p.at(-U, 0, R), p.at(U, 0, R)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, ROOFR[4]); p.set(x, y, ROOFR[3]); p.set(x, y + 1, ROOFR[1])
        x, y = map(round, p.at(U, .98, 21)); p.line(x, y, x + 7, y, WOOD[1]); p.put(['kkkkkkk.', 'kwwwwwk.', 'kyyyyykk', 'kyYyyyok', 'kyYyyykk', 'kyyyyyk.', 'kkkkkkk.'], x + 1, y + 2, {'k': INK, 'w': '#ffffff', 'y': '#f2b632', 'Y': '#ffe08a', 'o': '#f6ecd2'})
    p.outline(); return p
save('brewery', [brewery(k) for k in range(5)])

# ---------- 물레방: 앞이 트인 나무집에 베틀과 물레, 초록 지붕. 0 터, 1 기둥, 2 다 지음, 3 일하는 중 ----------
MOSS = ['#2f5238', '#467048', '#65905a', '#8cb56e', '#bcd992']
def loom(stage):
    p = House(82, 92, 41, 70); n = 26; hh = [6, 14, n, n][stage]
    p.poly(p.pts([(-W, -W, 3), (W, -W, 3), (W, W, 3), (-W, W, 3)]), lambda x, y: pick(WOOD, .70 if (x + 2 * y) % 8 > 1 else .46)); p.face((-W, W, 0), (W, W, 0), (-W, W, 3), footing(28)); p.face((W, W, 0), (W, -W, 0), (W, W, 3), lambda a, b: pick(STONE, .34 if (a * 28) % 5 > 1 else .12))
    p.face((-W, -W, 3), (W, -W, 3), (-W, -W, hh), logs(hh - 3, .04, 3)); p.face((-W, W, 3), (-W, -W, 3), (-W, W, hh), logs(hh - 3, .16, 4))
    if stage >= 2:
        x, y = map(round, p.at(-.36, .60, 3))                        # 베틀에 걸린 천
        for a in range(-8, 9):
            for b in range(-12, 2):
                if abs(a) in (7, 8) or b in (-12, 0, 1): p.set(x + a, y + b + a // 3, WOOD[3 if abs(a) != 8 else 1])
                elif b < -2: p.set(x + a, y + b + a // 3, ['#e2573f', '#fff3dc', '#f2b632', '#fff3dc'][(a // 2 + b // 2) % 4] if b > -9 or stage == 3 else '#e9dcc0')
        x, y = map(round, p.at(.62, -.12, 3))                         # 물레
        for g in range(40): t = g * math.pi / 20; p.set(round(x + math.cos(t) * 5.5), round(y - 8 + math.sin(t) * 6), INK); p.set(round(x + math.cos(t) * 4.5), round(y - 8 + math.sin(t) * 5), WOOD[4])
        for g in range(3): t = g * math.pi / 3 + (.5 if stage == 3 else 0); p.line(x - math.cos(t) * 5, y - 8 - math.sin(t) * 5, x + math.cos(t) * 5, y - 8 + math.sin(t) * 5, WOOD[0])
        p.line(x - 5, y + 2, x, y - 7, WOOD[0]); p.line(x + 5, y + 2, x, y - 7, WOOD[1])
        for u, v, c in ((.74, .46, '#4f8fd0'), (.52, .74, '#f2b632'), (.74, .74, '#ffffff')): a, b = map(round, p.at(u, v, 3)); p.put(['.cC.', 'cCcc', 'dccd', '.dd.'], a - 2, b - 4, {'c': c, 'C': '#ffffff', 'd': '#7b6353'})
    for u, v in [(-W, W), (W, -W), (W, W)]: p.post(u, v, 0, n if stage else 9, 3, 3)
    if stage >= 2:
        E, R, U = 1.04, 43, 1.06
        p.poly(p.pts([(U, 0, R), (U, -E, 22), (U, -E, 19), (U, 0, R - 4)]), MOSS[0]); p.face((-U, E, 22), (U, E, 22), (-U, 0, R), shingle(48, 6, .04, MOSS)); p.poly(p.pts([(U, E, 22), (U, 0, R), (U, 0, R - 3), (U, E, 19)]), MOSS[1]); A, B = p.at(-U, E, 22), p.at(U, E, 22)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y, MOSS[1]); p.set(x, y + 1, MOSS[0])
        A, B = p.at(-U, 0, R), p.at(U, 0, R)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, MOSS[4]); p.set(x, y, MOSS[3]); p.set(x, y + 1, MOSS[1])
    p.outline(); return p
save('loom', [loom(k) for k in range(4)])

# ---------- 치즈방: 흰 회벽에 푸른 기와, 문 앞 탁자에 치즈. 0 터, 1 벽, 2 다 지음, 3 솥을 데우는 중, 4 시렁에 치즈가 있음 ----------
LIME = ['#8d8a86', '#b3aea4', '#d6d0c2', '#ece6d8', '#fbf7ec']
def dairy(stage):
    p = House(82, 90, 41, 68); n = 24; hh = [6, 14, n, n, n][stage]
    p.poly(p.pts([(-W, -W, 3), (W, -W, 3), (W, W, 3), (-W, W, 3)]), lambda x, y: pick(STONE, .52 if (x + 2 * y) % 8 > 1 else .32)); p.face((-W, W, 0), (W, W, 0), (-W, W, 3), footing(28)); p.face((W, W, 0), (W, -W, 0), (W, W, 3), lambda a, b: pick(STONE, .34 if (a * 28) % 5 > 1 else .12))
    def lime(H, dark): return lambda a, b: pick(LIME, .86 - dark + (noise(a * 7, b * H / 3, 4) - .5) * .26 - (.16 if b < .12 else 0))
    if stage < 2: p.face((-W, -W, 3), (W, -W, 3), (-W, -W, hh), lime(hh, .12)); p.face((-W, W, 3), (-W, -W, 3), (-W, W, hh), lime(hh, .24))
    if stage: p.face((-W, W, 3), (W, W, 3), (-W, W, hh), lime(hh, 0)); p.face((W, W, 3), (W, -W, 3), (W, W, hh), lime(hh, .30))
    if stage >= 2:
        p.face((-.78, W, 3), (-.30, W, 3), (-.78, W, 18), lambda a, b: WOOD[0] if a < .12 or a > .88 or b > .92 else pick(WOOD, .5 if int(a * 9) % 3 else .3) if stage != 3 or b < .55 else '#ffd98a')
        p.face((-.10, W, 7), (.72, W, 7), (-.10, W, 18), lambda a, b: WOOD[1] if a < .06 or a > .94 or b < .08 or b > .92 or .46 < b < .54 else '#4a3a30')        # 시렁이 보이는 넓은 창
        for k in range(6 if stage == 4 else 2):
            x, y = p.at(.03 + (k % 3) * .27, W, 8.2 + (k // 3) * 5); p.put(['yYYyo', 'yyyoo'], round(x) - 1, round(y) - 2, {'y': '#f2c94e', 'Y': '#fff0ae', 'o': '#c9932e'})
        p.face((W, .35, 9), (W, -.20, 9), (W, .35, 17), lambda a, b: WOOD[2] if a < .14 or a > .86 or b < .14 or b > .86 or .44 < a < .56 else '#6f95ad')
        E, R, U = 1.06, 41, 1.06
        p.poly(p.pts([(W, W, n), (W, 0, 40), (W, -W, n)]), lambda x, y: pick(LIME, .52)); p.poly(p.pts([(U, 0, R), (U, -E, 20), (U, -E, 17), (U, 0, R - 4)]), SLATE[0]); p.face((-U, E, 20), (U, E, 20), (-U, 0, R), shingle(48, 6, .08)); p.poly(p.pts([(U, E, 20), (U, 0, R), (U, 0, R - 3), (U, E, 17)]), SLATE[1]); A, B = p.at(-U, E, 20), p.at(U, E, 20)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y, SLATE[1]); p.set(x, y + 1, SLATE[0])
        A, B = p.at(-U, 0, R), p.at(U, 0, R)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, SLATE[4]); p.set(x, y, SLATE[3]); p.set(x, y + 1, SLATE[1])
        cx, cy = p.at(-.45, -.5, 0)
        for a in range(7):
            for z in range(28, 52): p.set(round(cx) + a - 4, round(cy) - z, LIME[4] if z >= 50 else pick(LIME, .78 - a * .1))
        x, y = map(round, p.at(W + .05, .80, 3)); p.put(['.kkk.', '.ksk.', 'kwWsk', 'kwwsk', 'kwwsk', 'kwwsk', '.kkk.'], x - 1, y - 6, {'k': INK, 'w': '#c3cbd6', 'W': '#eef3f8', 's': '#8b95a5'})       # 우유 통
    p.outline(); return p
save('dairy', [dairy(k) for k in range(5)])

# ---------- 염소 쉼터: 갈대 지붕을 얹은 낮은 집. 0 터, 1 기둥, 2 다 지음 ----------
def fold(stage):
    p = House(80, 62, 40, 44); n = 13
    p.poly(p.pts([(-W, -W, 0), (W, -W, 0), (W, W, 0), (-W, W, 0)]), lambda x, y: pick(STRAW, .34 + h2(x, y, 7) * .34))
    if stage: p.face((-W, -W, 0), (W, -W, 0), (-W, -W, n), logs(n, .14, 3)); p.face((-W, W, 0), (-W, -W, 0), (-W, W, n), logs(n, .28, 4))
    for u, v in [(-W, W), (W, -W), (W, W)]: p.post(u, v, 0, n if stage else 6, 3, 3)
    if stage >= 2:
        x, y = map(round, p.at(.1, .35, 0)); p.put(['..yYy.y..', '.yYyYyYy.', 'yYyyYyyYy', '.oyoyoyo.'], x - 4, y - 3, {'y': '#d3a64c', 'Y': '#f7e4a0', 'o': '#8c5f2c'})
        E, R, U = 1.10, 27, 1.10; p.poly(p.pts([(U, 0, R), (U, -E, 10), (U, -E, 7), (U, 0, R - 4)]), '#5d6b34'); p.face((-U, E, 10), (U, E, 10), (-U, 0, R), lambda a, b: pick(['#6d7a3a', '#8f9a4c', '#b3b365', '#d3cb84', '#eae3a8'], .3 + b * .35 + (h2(int(a * 46), int(b * 5), 6) - .5) * .5 - (.25 if (b * 4) % 1 < .14 else 0))); p.poly(p.pts([(U, E, 10), (U, 0, R), (U, 0, R - 4), (U, E, 7)]), '#8f9a4c'); A, B = p.at(-U, E, 10), p.at(U, E, 10)
        for x in range(round(A[0]), round(B[0]) + 1):
            y = A[1] + (x - A[0]) / 2
            for k in range(1 + int(h2(x, 2, 9) * 3)): p.set(x, round(y) + k - 1, '#8f9a4c' if k < 2 else '#6d7a3a')
        A, B = p.at(-U, 0, R), p.at(U, 0, R)
        for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, '#eae3a8'); p.set(x, y, '#d3cb84'); p.set(x, y + 1, '#8f9a4c' if x % 5 else '#5d6b34')
    p.outline(); return p
save('fold', [fold(k) for k in range(3)])

# ---------- 큰 양 우리: 여섯 칸짜리. 오른쪽 아래 벽에 양쪽으로 열리는 큰 문, 박공에는 건초 다락 ----------
def cote(stage, shut=0):                                         # 0 터 닦기, 1 뼈대, 2 문 열린 낮, 3 문 닫고 불 켠 밤
    p = House(212, 176, 106, 122); W2, n, R = 2.86, 30, 74
    p.poly(p.pts([(-W2, -W2, 0), (W2, -W2, 0), (W2, W2, 0), (-W2, W2, 0)]), lambda x, y: pick(STRAW, .24 + h2(x, y, 7) * .34))
    stones = lambda a, b: pick(STONE, .42 + (h2(int(a * 30 + int(b * 2) * .5), int(b * 2), 5) - .5) * .5 - (.3 if (a * 30 + int(b * 2) * .5) % 1 < .12 or (b * 2) % 1 < .2 else 0))
    if stage < 2:
        H = 6 if not stage else n
        p.face((-W2, W2, 0), (W2, W2, 0), (-W2, W2, 6), stones); p.face((W2, W2, 0), (W2, -W2, 0), (W2, W2, 6), stones)
        for k in range(7):
            t = -W2 + k * W2 / 3; p.post(t, W2, 6, H + 8, 3, 3); p.post(W2, t, 6, H + 8, 3, 2)
            if stage: p.post(t, -W2, 0, H, 3, 2); p.post(-W2, t, 0, H, 3, 2)
        if stage:
            def beam(a, b, tone=3):
                A, B = p.at(*a), p.at(*b); m = int(max(abs(A[0] - B[0]), abs(A[1] - B[1]))) + 1
                for q in range(m + 1):
                    x, y = A[0] + (B[0] - A[0]) * q / m, A[1] + (B[1] - A[1]) * q / m
                    for h in range(3): p.set(round(x), round(y) + h, WOOD[max(0, tone - h)])
            for u in (-W2, -W2 / 3, W2 / 3, W2): beam((u, W2, n + 6), (u, 0, R)); beam((u, -W2, n + 6), (u, 0, R), 2)
            beam((-W2, 0, R), (W2, 0, R), 4); beam((-W2, W2, n + 6), (W2, W2, n + 6)); beam((W2, W2, n + 6), (W2, -W2, n + 6), 2)
        p.outline(); return p
    def boards(dark, L, seed):
        def f(a, b):
            k = int(a * L); v = .52 - dark + (h2(k, seed, 3) - .5) * .20 + (noise(a * L * 2, b * 22, seed) - .5) * .16 - (.26 if (a * L) % 1 < .16 else 0); return pick(WOOD, v)
        return f
    p.face((-W2, W2, 0), (W2, W2, 0), (-W2, W2, n + 4), boards(.0, 34, 2)); p.face((W2, W2, 0), (W2, -W2, 0), (W2, W2, n + 4), boards(.16, 34, 4))
    p.poly(p.pts([(W2, W2, n + 4), (W2, 0, R), (W2, -W2, n + 4)]), lambda x, y: pick(WOOD, .40 - (.24 if x % 3 == 0 else 0) + (h2(x // 3, 2, 9) - .5) * .2))
    p.face((-W2, W2, 0), (W2, W2, 0), (-W2, W2, 7), stones); p.face((W2, W2, 0), (W2, -W2, 0), (W2, W2, 7), lambda a, b: pick(STONE, .30 + (h2(int(a * 30 + int(b * 2) * .5), int(b * 2), 5) - .5) * .4 - (.25 if (a * 30 + int(b * 2) * .5) % 1 < .12 or (b * 2) % 1 < .2 else 0)))
    for c in (-2.0, -.66, .66, 2.0):                             # 옆벽의 창 넷
        p.face((c - .34, W2, 15), (c + .34, W2, 15), (c - .34, W2, 27), lambda a, b: WOOD[4] if a < .14 or a > .86 or b < .12 or b > .88 else ('#ffd98a' if (a + b) % .5 > .08 else '#f0a94e') if shut else ('#4a5d6e' if abs(a - .5) > .05 and abs(b - .5) > .06 else WOOD[3]))
    inside = lambda a, b: pick(['#2c1f22', '#3a2929', '#5a3f2c', '#8c5f2c', '#d3a64c'], (.62 - b * .9 + h2(int(a * 30), int(b * 24), 5) * .3) if b < .55 else .1)
    if not shut:
        p.face((W2, 1.0, 0), (W2, -1.0, 0), (W2, 1.0, 29), inside)
        for v0, v1 in ((1.0, 1.75), (-1.0, -1.75)):               # 활짝 연 문짝
            p.face((W2 + .04, v0, 1), (W2 + .50, v1, 1), (W2 + .04, v0, 28), lambda a, b: WOOD[4] if b < .08 or b > .92 or a < .1 or a > .9 or abs(a - b) < .07 else pick(WOOD, .58 - (.2 if (a * 5) % 1 < .2 else 0)))
    else:
        p.face((W2, 1.0, 0), (W2, -1.0, 0), (W2, 1.0, 29), lambda a, b: '#ffc864' if abs(a - .5) < .022 else WOOD[4] if b < .07 or b > .93 or a < .05 or a > .95 or abs(a - .5) < .07 or abs((a * 2) % 1 - b) < .07 else pick(WOOD, .42 - (.2 if (a * 10) % 1 < .2 else 0)))
    p.face((W2, 1.12, 29), (W2, -1.12, 29), (W2, 1.12, 32), lambda a, b: WOOD[4]); 
    p.face((W2, .52, 41), (W2, -.52, 41), (W2, .52, 55), lambda a, b: WOOD[4] if a < .1 or a > .9 or b < .1 or b > .9 else pick(STRAW, .45 + h2(int(a * 16), int(b * 12), 4) * .5 - b * .25))
    for a in range(9): x, y = p.at(W2 + .05, .45 - a * .11, 42); [p.set(round(x), round(y) + k, STRAW[3 - k % 3]) for k in range(1 + int(h2(a, 4, 2) * 5))]
    E, U = W2 + .30, W2 + .26; e = n + 1                         # 지붕: 널 기와. 눈이 오면 하얗게 덮여요
    ROOF = ['#7d2f2c', '#a2413a', '#c25a48', '#dd7d5e', '#f0a582']
    p.poly(p.pts([(U, 0, R + 4), (U, -E, e + 1), (U, -E, e - 3), (U, 0, R - 2)]), ROOF[0]); p.poly(p.pts([(U, 0, R + 4), (U, E, e + 1), (U, E, e - 3), (U, 0, R - 2)]), ROOF[1])
    def tiles(a, b):
        r = int(b * 13); q = a * 40 + (r % 2) * .5; return pick(ROOF, .50 + b * .16 + (h2(int(q), r, 6) - .5) * .34 - (.30 if (b * 13) % 1 < .18 else 0) - (.14 if q % 1 < .14 else 0))
    p.face((-U, E, e), (U, E, e), (-U, 0, R + 4), tiles)
    A, B = p.at(-U, 0, R + 4), p.at(U, 0, R + 4)
    for x in range(round(A[0]), round(B[0]) + 1): y = round(A[1] + (x - A[0]) / 2); p.set(x, y - 1, ROOF[4]); p.set(x, y, ROOF[3]); p.set(x, y + 1, ROOF[1] if x % 6 else ROOF[0])
    x, y = map(round, p.at(-.6, 0, R + 4))                       # 바람이 드나드는 작은 지붕창과 양 풍향계
    p.put(['.....r.....', '...rrRrr...', '.rrRRRRRrr.', 'rRRRRRRRRRr', '.wdwdwdwdw.', '.wdwdwdwdw.', '.wdwdwdwdw.', '.wwwwwwwww.'], x - 5, y - 8, {'r': ROOF[1], 'R': ROOF[3], 'w': WOOD[4], 'd': WOOD[0]})
    p.put(['...WWW..', '.WWWWWWk', '.WWWWWk.', '..k..k..', '...k....', '...k....'], x - 3, y - 15, {'W': '#f6f0e2', 'k': INK})
    p.outline(); return p
save('cote', [cote(0), cote(1), cote(2), cote(2, 1)])

# ---------- 오두막 안: 가로 8칸, 세로 7칸. 뒷벽 두 면과 마루, 화덕, 선반, 창문, 문 ----------
RW, RD, RH = 8, 7, 48
def room():
    p = House(8 * 32 - 8, 8 * 16 + RH + 8, RD * 16 + 4, RH + 4)
    p.poly(p.pts([(0, 0, 0), (RW, 0, 0), (RW, RD, 0), (0, RD, 0)]), lambda x, y: '#000000')
    for (x, y) in list(p.d):                                     # 마루: x를 따라 놓인 널
        X, Y = x + .5 - p.ax, y + .5 - p.ay; u, v = (X / 16 + Y / 8) / 2, (Y / 8 - X / 16) / 2; k = int(v * 2); q = u / 2.7 + h2(k, 3, 8); p.d[x, y] = rgb(pick(WOOD, .60 + (h2(k, int(q), 2) - .5) * .22 + (noise(u * 2.2, v * 9, 5) - .5) * .20 - (.30 if (v * 2) % 1 < .10 else 0) - (.26 if q % 1 < .025 else 0)))
    def wall(H, L, dark, seed):
        f = logs(H, dark, seed, 6); return lambda a, b: f(a * L / 2, b)
    p.face((0, 0, 0), (RW, 0, 0), (0, 0, RH), wall(RH, RW, .06, 11)); p.face((0, RD, 0), (0, 0, 0), (0, RD, RH), wall(RH, RD, .22, 12))
    for a in range(0, RH): x, y = p.at(0, 0, a); p.set(round(x), round(y) - 1, WOOD[0]); p.set(round(x) - 1, round(y) - 1, WOOD[1])
    A, B, C = p.at(0, RD, RH), p.at(0, 0, RH), p.at(RW, 0, RH)
    for (a, b) in [(A, B), (B, C)]:
        for d, c in [(0, WOOD[4]), (-1, WOOD[3]), (-2, WOOD[1])]: p.line(a[0], a[1] + d, b[0], b[1] + d, c)
    def brick(H, L, dark):
        def f(a, b):
            z = b * H; k = int(z // 5); q = a * L + (k % 2) * .5; return pick(STONE, .66 - dark + (h2(int(q + 9), k, 16) - .5) * .30 - (.28 if z % 5 < 1 or q % 1 < .12 else 0))
        return f
    # 창문: 유리 자리는 비워 두고, 밖은 화면에서 그려요
    def window(a0, a1, z0, z1):
        for y in range(p.h):
            for x in range(p.w):
                u = (x + .5 - p.ax) / 16; z = p.ay + u * 8 - y - .5
                if a0 <= u < a1 and z0 <= z < z1:
                    a, b = (u - a0) / (a1 - a0), (z - z0) / (z1 - z0)
                    if a < .08 or a > .92 or b < .10 or b > .90: p.set(x, y, WOOD[4] if b > .9 or a < .08 else WOOD[2])
                    elif abs(a - .5) < .05 or abs(b - .5) < .045: p.set(x, y, WOOD[3])
                    else: p.d.pop((x, y), None)
    window(4.75, 6.15, 20, 39)
    for a in range(int(1.5 * 16)): x, y = p.at(4.7, 0, 19); p.set(round(x) + a, round(y + a / 2), WOOD[4]); p.set(round(x) + a, round(y + a / 2) + 1, WOOD[1])
    for k, c in [(3, '#f6e3c8'), (12, '#f2b8a0'), (19, '#dfe7ee')]: x, y = p.at(4.7, 0, 19); p.put(['ab', 'bb'], round(x) + k, round(y + k / 2) - 2, {'a': '#ffffff', 'b': c})
    # 커튼
    for s, e in [(4.62, 4.86), (6.02, 6.26)]:
        for x in range(round(p.ax + s * 16), round(p.ax + e * 16)):
            for z in range(21, 41): p.set(x, round(p.ay + (x - p.ax) / 2 - z), ['#b8453d', '#d9614f', '#a33a36'][(x + z // 9) % 3])
    # 문
    def door(a, b): return WOOD[0] if a < .10 or a > .90 or b > .94 else '#f2cf6a' if .72 < a < .82 and .44 < b < .52 else pick(WOOD, .42 if int(a * 12) % 3 else .16)
    p.face((6.75, 0, 0), (7.65, 0, 0), (6.75, 0, 34), door)
    # 화덕: 벽에 붙은 돌 굴뚝과, 앞으로 나온 돌바닥
    p.face((2.35, 0, 0), (4.25, 0, 0), (2.35, 0, RH), brick(RH, 5, .02)); p.poly(p.pts([(2.2, 0, 4), (4.4, 0, 4), (4.4, .95, 4), (2.2, .95, 4)]), lambda x, y: pick(STONE, .72 - (.3 if (x + 2 * y) % 9 < 1 or (x - 2 * y) % 11 < 1 else 0)))
    p.face((2.2, .95, 0), (4.4, .95, 0), (2.2, .95, 4), brick(5, 5, 0)); p.face((4.4, .95, 0), (4.4, 0, 0), (4.4, .95, 4), brick(5, 3, .26)); p.face((2.75, 0, 4), (3.85, 0, 4), (2.75, 0, 21), lambda a, b: '#1d161f' if abs(a - .5) < .5 - max(0, b - .7) else STONE[1])
    p.face((2.2, .22, 24), (4.4, .22, 24), (2.2, .22, 27), lambda a, b: WOOD[4] if b > .6 else WOOD[2]); p.poly(p.pts([(2.2, 0, 27), (4.4, 0, 27), (4.4, .22, 27), (2.2, .22, 27)]), WOOD[3])
    for u, c in [(2.5, '#cf5a45'), (2.85, '#5f9fc0'), (4.05, '#e9c86e')]: x, y = map(round, p.at(u, .1, 27)); p.put(['.k.', 'kck', 'kcC', 'kkk'], x - 1, y - 4, {'k': INK, 'c': c, 'C': '#ffffff'})
    # 찬장과 선반
    p.face((4.85, .62, 0), (6.05, .62, 0), (4.85, .62, 13), lambda a, b: WOOD[1] if a % .5 < .05 or b > .9 else '#f2cf6a' if abs(a % .5 - .25) < .04 and .5 < b < .62 else pick(WOOD, .52)); p.face((6.05, .62, 0), (6.05, 0, 0), (6.05, .62, 13), lambda a, b: pick(WOOD, .22)); p.poly(p.pts([(4.8, 0, 14), (6.1, 0, 14), (6.1, .68, 14), (4.8, .68, 14)]), lambda x, y: pick(WOOD, .82 - (.2 if (x + 2 * y) % 8 < 1 else 0)))
    x, y = map(round, p.at(5.15, .35, 14)); p.put(['.kkkk.', 'kwwwwk', 'kwssWk', '.kkkk.'], x - 3, y - 4, {'k': INK, 'w': '#f6ecd2', 's': '#e9b066', 'W': '#d9c8a0'})
    # 통: 잔을 채우는 곳
    x, y = map(round, p.at(6.42, .42, 0)); p.put(['.kkkkkk.', 'kllllllk', 'kBBBBBBk', 'kbbBbbBk', 'kbbBbbBk', 'kSSSSSSk', 'kbbBbbBk', 'kbbBbyYk', 'kSSSSSSk', 'kbbBbbBk', 'kBBBBBBk', '.kkkkkk.'], x - 4, y - 11, {'k': INK, 'l': WOOD[4], 'b': WOOD[2], 'B': WOOD[1], 'S': '#8b95a5', 'y': '#f2cf6a', 'Y': '#c9973a'})
    # 깔개
    for (x, y) in list(p.d):
        X, Y = x + .5 - p.ax, y + .5 - p.ay; u, v = (X / 16 + Y / 8) / 2, (Y / 8 - X / 16) / 2
        if 2.55 < u < 6.45 and 2.95 < v < 5.25 and p.d[x, y][3] and Y > X * .5 and Y > -X * .5:
            e = min(u - 2.55, 6.45 - u, v - 2.95, 5.25 - v); p.d[x, y] = rgb('#8f3a3c' if e < .12 else '#e9c86e' if e < .24 else '#b8503f' if (int(u * 4) + int(v * 4)) % 2 else '#a8453c')
    return p
save('room', [room()])
def bunk(part):                                                # 0 뒤쪽 틀과 아래층, 1 위층 바닥과 사다리, 2 위층 앞 난간
    p = House(64, 92, 34, 56); L, B = .95, .55; lo, up = 7, 25; u0, u1, v0, v1 = -B, B, -L, L
    def slab(z, t):
        p.face((u0, v1, z), (u1, v1, z), (u0, v1, z + t), lambda a, b: WOOD[3] if b > .5 else WOOD[1]); p.face((u1, v1, z), (u1, v0, z), (u1, v1, z + t), lambda a, b: WOOD[2] if b > .5 else WOOD[0]); p.poly(p.pts([(u0, v0, z + t), (u1, v0, z + t), (u1, v1, z + t), (u0, v1, z + t)]), lambda x, y: '#efe2c4' if (x + y) % 9 else '#dccba4')
        p.poly(p.pts([(u0 + .1, v0 + .05, z + t + 2), (u1 - .1, v0 + .05, z + t + 2), (u1 - .1, v0 + .42, z + t + 2), (u0 + .1, v0 + .42, z + t + 2)]), '#ffffff')
    if part == 0: p.post(u0, v0, 0, 40, 3, 2); p.post(u1, v0, 0, 40, 3, 2); slab(lo - 3, 4)
    if part == 1:
        p.post(u0, v1, 0, 24, 3, 3); slab(up - 3, 4)
    if part == 2:
        p.post(u0, v1, 24, 40, 3, 3); p.post(u1, v1, 0, 40, 3, 4)
        for z in (31, 37):
            A, C = p.at(u1, v1, z), p.at(u1, v0, z); p.line(A[0], A[1], C[0], C[1], WOOD[3]); p.line(A[0], A[1] + 1, C[0], C[1] + 1, WOOD[1])
        for w in (.15, .55):                                   # 사다리
            A, C = p.at(u1 + .05, w, 0), p.at(u1 + .05, w, 33); p.line(A[0], A[1], C[0], C[1], WOOD[4])
        for z in range(5, 31, 6): A, C = p.at(u1 + .05, .15, z), p.at(u1 + .05, .55, z); p.line(A[0], A[1], C[0], C[1], WOOD[3])
    p.outline(); return p
save('bunk', [bunk(0), bunk(1), bunk(2)])
def quilt(k):                                                  # 덮은 이불. 사람마다 옷 색이에요
    p = House(42, 34, 21, 16); C = [('#f47f2e', '#c95f1c', '#ffb36a'), ('#55a35a', '#3c7f44', '#8fce86'), ('#3f7fd6', '#2c5ca8', '#7fb0f0'), ('#a35ccf', '#7c3fa6', '#cf9aec'), ('#2fb39c', '#1f8474', '#74dccb')][k]; u, a, b = .42, -.35, .86
    p.face((-u, b, 0), (u, b, 0), (-u, b, 5), C[1]); p.face((u, b, 0), (u, a, 0), (u, b, 5), lambda x, y: C[1] if y < .5 else C[0]); p.poly(p.pts([(-u, a, 5), (u, a, 5), (u, b, 5), (-u, b, 5)]), lambda x, y: C[2] if (x + 2 * y) % 10 < 2 or (x - 2 * y) % 10 < 2 else C[0]); p.poly(p.pts([(-u, a, 6), (u, a, 6), (u, a + .2, 6), (-u, a + .2, 6)]), '#f6ecd2'); p.outline(); return p
def knitted(k):                                                # 양털로 뜬 이불: 두툼한 체크무늬
    p = House(42, 36, 21, 18); C = [('#e2573f', '#fff3dc', '#a83a33'), ('#f2b632', '#fff8e0', '#b8822a'), ('#4f8fd0', '#eaf4fb', '#33659c'), ('#c96fa8', '#ffeaf4', '#8f4577'), ('#3fa88f', '#e6f7ee', '#287463')][k]; u, a, b = .46, -.38, .90
    p.face((-u, b, 0), (u, b, 0), (-u, b, 7), C[2]); p.face((u, b, 0), (u, a, 0), (u, b, 7), lambda x, y: C[2] if y < .5 else C[0])
    def f(x, y): q = ((x - 21) / 16 + (y - 11) / 8); r = ((y - 11) / 8 - (x - 21) / 16); m = (int(q * 3.1 + 40) + int(r * 3.1 + 40)) % 2; return C[1] if m else C[0] if (x + y) % 2 else C[2]
    p.poly(p.pts([(-u, a, 7), (u, a, 7), (u, b, 7), (-u, b, 7)]), f); p.poly(p.pts([(-u, a, 8), (u, a, 8), (u, a + .2, 8), (-u, a + .2, 8)]), '#fffaf0')
    for x, y in [p.at(-u + .12 * n, b, 0) for n in range(8)]: p.set(round(x), round(y) + 1, C[1])
    p.outline(); return p
save('quilt', [quilt(k) for k in range(5)]); save('knitted', [knitted(k) for k in range(5)])
def table():
    p = House(92, 66, 42, 32); u, v, z = 1.65, .55, 12
    for a, b in [(-u + .15, -v + .12), (u - .15, -v + .12), (-u + .15, v - .1), (u - .15, v - .1)]: p.post(a, b, 0, z, 3, 2)
    p.face((-u, v, z - 2), (u, v, z - 2), (-u, v, z + 1), lambda a, b: WOOD[3] if b > .5 else WOOD[1]); p.face((u, v, z - 2), (u, -v, z - 2), (u, v, z + 1), lambda a, b: WOOD[1] if b > .5 else WOOD[0]); p.poly(p.pts([(-u, -v, z + 1), (u, -v, z + 1), (u, v, z + 1), (-u, v, z + 1)]), lambda x, y: pick(WOOD, .88 - (.22 if (x - 2 * y) % 9 < 1 else 0))); p.outline(); return p
def bench():
    p = House(76, 50, 36, 22); u, v, z = 1.45, .16, 6
    for a in (-u + .15, u - .15): p.post(a, 0, 0, z, 3, 1)
    p.face((-u, v, z - 2), (u, v, z - 2), (-u, v, z), WOOD[2]); p.face((u, v, z - 2), (u, -v, z - 2), (u, v, z), WOOD[1]); p.poly(p.pts([(-u, -v, z), (u, -v, z), (u, v, z), (-u, v, z)]), WOOD[3]); p.outline(); return p
def stool():
    p = House(18, 20, 9, 12); u, z = .24, 6
    for a, b in [(-u, 0), (u, 0)]: p.post(a * .7, b, 0, z, 2, 1)
    p.face((-u, u, z - 2), (u, u, z - 2), (-u, u, z), WOOD[2]); p.face((u, u, z - 2), (u, -u, z - 2), (u, u, z), WOOD[1]); p.poly(p.pts([(-u, -u, z), (u, -u, z), (u, u, z), (-u, u, z)]), WOOD[3]); p.outline(); return p
save('table', [table()]); save('bench', [bench()]); save('stool', [stool()])
def dishes():                                                  # 상에 오르는 것. 11x9
    K = {'k': INK, 'p': '#f6ecd2', 'P': '#d3c29a', 'b': WOOD[3], 'B': WOOD[1]}; R = [
        (['...........', '...........', '..f.ff.f...', '.kfFfFfFkk.', 'kpFffFffFpk', 'kppppppppPk', '.kPPPPPPPk.', '..kkkkkkk..', '...........'], {'f': '#e08a44', 'F': '#a8582a'}),
        (['...........', '...ee.ee...', '..eEEeEEe..', '.keEeEEeEk.', 'kbeeeeeeebk', 'kbBbBbBbBbk', '.kBbBbBbBk.', '..kkkkkkk..', '...........'], {'e': '#c98a42', 'E': '#f0c078'}),
        (['...........', '...........', '...w.ww....', '.kwWwWWwkk.', 'kbWwWWwWwbk', 'kbBbBbBbBbk', '.kBbBbBbBk.', '..kkkkkkk..', '...........'], {'w': '#fff6e6', 'W': '#e6cdb0'}),
        (['...........', '...g..g.g..', '..gGg.Gg...', '.kooOoOokk.', 'kpOooOooOpk', 'kppppppppPk', '.kPPPPPPPk.', '..kkkkkkk..', '...........'], {'g': '#8ab845', 'G': '#5f963c', 'o': '#ff8a28', 'O': '#d9671c'}),
        (['...........', '...........', '...r.rr....', '.krRrRrRkk.', 'kpRrRrRrRpk', 'kppppppppPk', '.kPPPPPPPk.', '..kkkkkkk..', '...........'], {'r': '#f0637a', 'R': '#c93a4a'}),
        (['...........', '...........', '..s.ss.s...', '.ksSsSsSkk.', 'kpSssSssSpk', 'kppppppppPk', '.kPPPPPPPk.', '..kkkkkkk..', '...........'], {'s': '#a9cfe6', 'S': '#5f9fc0'}),
        (['...........', '...........', '...........', '..kkkkkkk..', '.kppppppPk.', 'kppPPPPppPk', '.kpppppPPk.', '..kkkkkkk..', '...........'], {}),
        (['...........', '...........', '...www.....', '..wwyywww..', '.kwyYYyww..', 'kpwwYywwpPk', '.kpwwwwPPk.', '..kkkkkkk..', '...........'], {'w': '#fffdf4', 'y': '#ffd95a', 'Y': '#f5a623'}),
        (['...........', '...........', '...........', '..kkkkkkk..', '.kppwwppPk.', 'kppwyYwppPk', '.kpppwpPPk.', '..kkkkkkk..', '...........'], {'w': '#fffdf4', 'y': '#ffd95a', 'Y': '#f5a623'}),
        (['...........', '...........', '....yyyy...', '.kkyYYYyyk.', 'kbyYhYyyObk', 'kbyyyyyOObk', '.kBbBbBbBk.', '..kkkkkkk..', '...........'], {'y': '#f2c94e', 'Y': '#ffe89a', 'h': '#c99a2e', 'O': '#d9a638'}),
        (['.....w..w..', '..tt..t....', '.mMmtmMmw..', '.MmMmMmMk..', 'kpgMmMmgMpk', 'kppppppppPk', '.kPPPPPPPk.', '..kkkkkkk..', '...........'], {'m': '#b5623a', 'M': '#7c3a24', 't': '#e0a070', 'g': '#8ab845', 'w': '#fff6e6'}),
        (['...........', '..w....w...', '.cCc.cCcw..', '.CcCcCcCk..', 'kpcCcCcCcpk', 'kppppppppPk', '.kPPPPPPPk.', '..kkkkkkk..', '...........'], {'c': '#e39a44', 'C': '#b0662a', 'w': '#fff6e6'})]; out = []
    R.append(R.pop(9)); R.append(R.pop(9))        # 9 치킨, 10 치즈, 11 염소구이: 옛 번호는 그대로
    R.append((['....w...w..', '..w..r.r.p.', '.kkrRrRrpk.', 'kLcyRrRpPpk', 'kcLgyoygpbk', 'kbBbBbBbBbk', '.kBbBbBbBk.', '..kkkkkkk..', '...........'], {'r': '#e2603a', 'R': '#ff9a68', 'o': '#e8964a', 'y': '#ffc878', 'g': '#5f963c', 'w': '#fff6e6', 'L': '#fff0d8', 'c': '#a87c62', 'p': '#c06a7c', 'P': '#f4b4bc'}))        # 12 해물탕
    R.append((['...........', '...........', '..yyyyyyy..', '.yGYgYrYgy.', 'kyYgYGYgYyk', 'koyyGyyyrok', '.kooooooPk.', '..kkkkkkk..', '...........'], {'y': '#eebb58', 'Y': '#ffe09a', 'o': '#b97a2c', 'g': '#5fa84c', 'G': '#3f8a3a', 'r': '#ef7a4c'}))        # 13 파전
    for rows, q in R: p = Pic(11, 9, 5, 6); p.put(rows, 0, 0, {**K, **q}); out.append(p)
    return out
save('dish', dishes())
def mugs():
    out = []
    for c, d in [('#a9dcea', '#7fc0d8'), ('#ffffff', '#e3ebf2'), ('#ff9a3a', '#e07a1c'), ('#ffce4a', '#fff8e6'), ('#7a2a4a', '#a8446a'), ('#8a4fb5', '#b07ad6'), ('#fffdf2', '#efe6d0')]:       # 물, 우유, 당근 주스, 맥주, 포도주, 포도 주스, 막걸리
        p = Pic(8, 8, 3, 7); p.put(['.kkkk...', 'kddddk..', 'kccccbk.', 'kbbbbkbk', 'kbBbBbk.', 'kbbbbk..', '.kkkk...'], 0, 0, {'k': INK, 'c': c, 'd': d, 'b': WOOD[3], 'B': WOOD[1]}); out.append(p)
    return out
save('mug', mugs())
def crate(p, u, v, s, h, fruit=None):
    def f(t): return lambda a, b: WOOD[max(0, t - 2)] if a < .14 or a > .86 or b < .16 or b > .84 else WOOD[t] if int(b * h) % 3 else WOOD[t - 1]
    p.face((u - s, v + s, 0), (u + s, v + s, 0), (u - s, v + s, h), f(4)); p.face((u + s, v + s, 0), (u + s, v - s, 0), (u + s, v + s, h), f(2))
    p.poly(p.pts([(u - s, v - s, h), (u + s, v - s, h), (u + s, v + s, h), (u - s, v + s, h)]), WOOD[3])
    if fruit:
        x, y = p.at(u, v, h)
        for a, b in [(-3, 0), (0, -2), (0, 1), (3, 0)]:
            p.set(round(x) + a, round(y) + b - 1, fruit[0]); p.set(round(x) + a - 1, round(y) + b - 1, fruit[0]); p.set(round(x) + a, round(y) + b, fruit[1]); p.set(round(x) + a - 1, round(y) + b, fruit[1])
def sack(p, u, v):
    x, y = p.at(u, v, 0); x, y = round(x), round(y)
    p.put(['..kk..', '.lkkm.', '.lmmd.', 'llmmmd', 'lmmmmd', 'lmmmdd', '.mmdd.'], x - 3, y - 6, {'l': '#f0dcae', 'm': '#d8b981', 'd': '#a88556', 'k': '#8d5a35'})
def store(stage):
    p = House(74, 78, 37, 58); w = .86; n = 24
    p.poly(p.pts([(-w, -w, 1), (w, -w, 1), (w, w, 1), (-w, w, 1)]), lambda x, y: pick(WOOD, .50 if (x + 2 * y) % 10 > 1 else .28))
    boards = lambda t: (lambda a, b: pick(WOOD, t + (.14 if int(a * 9) % 2 else 0) - (.22 if (a * 9) % 1 < .14 else 0)))
    if stage:
        p.face((-w, -w, 1), (w, -w, 1), (-w, -w, n), boards(.20)); p.face((-w, w, 1), (-w, -w, 1), (-w, w, n), boards(.10))
        crate(p, -.40, -.30, .26, 9); crate(p, .30, -.30, .26, 9, ('#ff8a86', '#c8323f')); sack(p, -.62, .50); sack(p, -.30, .62); crate(p, .34, .48, .24, 7, ('#ffc06a', '#e2701f'))
        p.face((w, w, 1), (w, -w, 1), (w, w, n), boards(.26)); p.poly(p.pts([(w, w, n), (w, 0, 39), (w, -w, n)]), lambda x, y: pick(WOOD, .30 if x % 4 else .12))
    for u, v in [(-w, -w), (w, -w), (-w, w), (w, w)]: p.post(u, v, 0, n, 3, 4 if v > 0 else 3)
    if stage:
        E, R, U = 1.02, 40, 1.06; p.poly(p.pts([(U, 0, R), (U, -E, 21), (U, -E, 18.500), (U, 0, R - 3)]), SLATE[0])
        p.face((-U, E, 21.500), (U, E, 21.500), (-U, 0, R), shingle(48, 5)); p.poly(p.pts([(U, E, 21.500), (U, 0, R), (U, 0, R - 3), (U, E, 19)]), SLATE[0])
        for (u0, v0, z0, c, d) in [(-U, E, 21, SLATE[1], 0), (-U, 0, R, SLATE[4], -1)]:
            A = p.at(u0, v0, z0)
            for x in range(round(A[0]), round(A[0] + U * 32) + 1): p.set(x, round(A[1] + (x - A[0]) / 2) + d, c)
    else:
        for v, z in [(w, n), (-w, n), (0, 39)]: A, B = p.at(-w, v, z), p.at(w, v, z); p.line(*A, *B, WOOD[3]); p.line(A[0], A[1] + 1, B[0], B[1] + 1, WOOD[1])
        for u in (-w, w): A, B, C = p.at(u, w, n), p.at(u, 0, 39), p.at(u, -w, n); p.line(*A, *B, WOOD[3]); p.line(*B, *C, WOOD[2])
    p.outline(); return p
save('store', [store(0), store(1)])

def yard(l, st, f):                                             # 짐터: 널빤지 위에 통나무, 돌, 바구니가 쌓여요
    p = House(44, 40, 22, 26); s = .60
    def deck(a, b): q = b * 5; return pick(WOOD, .52 - (.30 if q % 1 < .18 else 0) + (noise(a * 6, int(q) * 5, 3) - .5) * .2)
    p.face((-s, s, 0), (s, s, 0), (-s, s, 2), lambda a, b: WOOD[1]); p.face((s, s, 0), (s, -s, 0), (s, s, 2), lambda a, b: WOOD[0]); p.face((-s, -s, 2), (s, -s, 2), (-s, s, 2), deck)
    def end(x, y):                                              # 통나무: 길쭉한 몸과 둥근 끝
        for k in range(13):
            for d, c in enumerate([BARK[3], BARK[2], BARK[1], BARK[0]]): p.set(x + k, y + d - (12 - k) // 3 + 3, c)
        p.put(['.oo.', 'oiio', 'oiio', '.oo.'], x + 12, y + 3, {'o': '#a8713f', 'i': '#edcf9b'})
    for x, y in [(4, 16), (8, 18), (6, 12), (10, 14), (8, 9)][:[0, 2, 4, 5][l]]: end(x - 1, y)
    for cx, cy, r in [(31, 21, 3.4), (26, 19, 3), (29, 16, 3), (34, 18, 2.6)][:[0, 2, 4][st]]:
        for y in range(40):
            for x in range(44):
                dx, dy = (x + .5 - cx) / r, (y + .5 - cy) / (r * .78)
                if dx * dx + dy * dy < 1: p.set(x, y, pick(STONE, .56 - dx * .26 - dy * .36))
    for x, y in [(19, 25), (25, 26)][:f]:
        p.put(['.rrgr..', 'rrrrror', 'wwwwwww', 'bWbWbWb', 'wbwbwbw', '.bbbbb.'], x - 3, y - 4, {'r': '#e5404b', 'o': '#ff8b2e', 'g': '#5f963c', 'w': '#d5a468', 'W': '#b9824e', 'b': '#7a4c30'})
    p.outline(); return p
save('yard', [yard(l, st, f) for l in range(4) for st in range(3) for f in range(3)])
def stall():                                                   # 장터 가게: 줄무늬 차양, 좌판, 그리고 장수
    p = House(80, 92, 40, 68); w = .86; p.poly(p.pts([(-w, -w, 1), (w, -w, 1), (w, w, 1), (-w, w, 1)]), lambda x, y: pick(WOOD, .56 if (x + 2 * y) % 10 > 1 else .34))
    for u, v in [(-w, -w), (w, -w)]: p.post(u, v, 0, 46, 3, 3)
    x, y = p.at(-.25, .12, 0); x, y = round(x), round(y)            # 장수: 초록 두건
    p.put(['..gggg..', '.gGGGGg.', '.gGGGGg.', '.sesses.', '.ssssss.', '..ssss..', '.pppppp.', 'pppwwppp', 'pppwwppp', 's.pwwp.s', '..pppp..', '..pppp..', '..kkkk..', '..k..k..'], x - 4, y - 24, {'g': '#2f8f6b', 'G': '#49b588', 's': '#f2c49b', 'e': '#2a1f2d', 'p': '#8a4f9e', 'w': '#f0e2c0', 'k': '#5a3a2a'})
    p.face((-w, w, 0), (w, w, 0), (-w, w, 11), lambda a, b: pick(WOOD, .60 if int(a * 10) % 2 else .74)); p.face((w, w, 0), (w, .2, 0), (w, w, 11), lambda a, b: pick(WOOD, .30)); p.poly(p.pts([(-w, .2, 11), (w, .2, 11), (w, w, 11), (-w, w, 11)]), WOOD[4])
    for u, c, d in [(-.62, '#e5404b', '#a82440'), (-.30, '#ff8b2e', '#d65f1c'), (.02, '#f7e4a0', '#d3a64c'), (.34, '#8fcb52', '#4f9a3f'), (.64, '#b4b4c0', '#6c6b7d')]:
        X, Y = p.at(u, .52, 11); X, Y = round(X), round(Y)
        for a, b in [(-2, 0), (0, -1), (2, 0), (0, 1), (-1, -2), (1, -2)]: p.set(X + a, Y + b, c); p.set(X + a + 1, Y + b, c); p.set(X + a, Y + b + 1, d)
    for u, v in [(-w, w), (w, w)]: p.post(u, v, 0, 40, 3, 4)
    def awn(a, b): return ('#d9573f' if int(a * 8) % 2 else '#fbf3dc') if b > .10 else ('#a83a33' if int(a * 8) % 2 else '#d9c69c')
    p.face((-1.02, 1.12, 40), (1.02, 1.12, 40), (-1.02, -.75, 48), awn); p.poly(p.pts([(1.02, 1.12, 40), (1.02, -.75, 48), (1.02, -.75, 44), (1.02, 1.12, 36)]), '#a83a33')
    p.outline(); return p
save('stall', [stall()])
def bed(k):                                                    # 꽃밭
    p = Pic(34, 24, 17, 15)
    for y in range(24):
        for x in range(34):
            if abs(x - 16.500) / 14 + abs(y - 14) / 7 < 1: p.set(x, y, ['#58331f', '#734629'][(x + 2 * y) % 5 > 1])
    C = [('#f58aa0', '#ffe9a8'), ('#ffd34f', '#d98c1f'), ('#a99be8', '#fff0b0'), ('#ffffff', '#ffd45c'), ('#ff6f61', '#ffe9a8')]
    for n, (x, y) in enumerate([(16, 9), (11, 11), (21, 11), (6, 13), (16, 13), (26, 13), (11, 15), (21, 15), (16, 18)]):
        c, m = C[(n * 2 + k) % 5]; p.set(x, y + 2, '#3f7d3a'); p.set(x, y + 3, '#2f6b3a'); p.set(x - 1, y + 3, '#4f9a3f')
        for a, b in [(0, -1), (-1, 0), (1, 0), (0, 1)]: p.set(x + a, y + b, c)
        p.set(x, y, m)
    p.outline('#3a2a20'); return p
save('bed', [bed(0), bed(1), bed(3)])
def fence(mask):                                               # 울타리: 이웃 울타리 쪽으로 가로대가 이어져요 (1 +i, 2 -i, 4 +j, 8 -j)
    p = House(40, 34, 20, 22)
    for bit, u, v in [(2, -.5, 0), (8, 0, -.5), (1, .5, 0), (4, 0, .5)]:
        if mask & bit:
            for z in (5, 10):
                A, B = p.at(0, 0, z), p.at(u * 1.04, v * 1.04, z); p.line(A[0], A[1], B[0], B[1], WOOD[4 if bit in (1, 2) else 3]); p.line(A[0], A[1] + 1, B[0], B[1] + 1, WOOD[2])
    p.post(0, 0, 0, 14, 3, 4); x, y = p.at(0, 0, 0); p.set(round(x) - 1, round(y) - 15, WOOD[4]); p.outline(); return p
save('fence', [fence(m) for m in range(16)])
def pier(stage):
    p = House(42, 40, 21, 20); s = .56; z = 5
    for u, v in [(-s, -s), (s, -s), (-s, s), (s, s)] + ([(0, s), (s, 0)] if stage else []):
        x, y = p.at(u * .92, v * .92, 0); x, y = round(x), round(y)
        for k in range(3):
            for d in range(-9 if not stage else -3, 6): p.set(x - 1 + k, y + d, BARK[3 - k])
    if stage:
        f = lambda t: (lambda a, b: pick(WOOD, t + (.10 if b > .5 else -.08)))
        p.face((-s, s, z - 3), (s, s, z - 3), (-s, s, z), f(.46)); p.face((s, s, z - 3), (s, -s, z - 3), (s, s, z), f(.18))
        def deck(a, b): q = b * 6; return pick(WOOD, (.70 if int(q) % 2 else .82) - (.36 if q % 1 < .17 else 0) + (noise(a * 7, int(q) * 5, 2) - .5) * .2)
        p.face((-s, -s, z), (s, -s, z), (-s, s, z), deck)
    p.outline()
    for u, v in [(-s, -s), (s, -s), (-s, s), (s, s)] if not stage else [(-s, s), (0, s), (s, s), (s, 0), (s, -s)]:
        x, y = p.at(u * .92, v * .92, 0); x, y = round(x), round(y) + 5
        for a in range(-3, 4): p.set(x + a, y + (1 if abs(a) < 2 else 0), '#d9f3f2')
    return p
save('pier', [pier(0), pier(1)])
def net(k):                                                     # 그물: 물에 박은 말뚝 둘. 0 터, 1 걷어 둔 그물, 2 쳐 둔 그물, 3 물고기가 든 그물
    p = House(44, 40, 22, 24); A, B = (-.42, .42), (.42, -.42)
    for (u, v) in (A, B): p.post(u, v, -2, 15 if k else 8, 3, 3)
    if k == 1:
        a, b = p.at(*A, 12), p.at(*B, 12); p.line(*a, *b, WOOD[4])
        for q in range(1, 9): x = a[0] + (b[0] - a[0]) * q / 9; y = a[1] + (b[1] - a[1]) * q / 9; L = 3 + (q * 5) % 4; [p.set(round(x), round(y) + z, '#d8cfae' if z % 2 else '#a89c78') for z in range(1, L + 2)]
    if k >= 2:
        for t in range(0, 29):
            u = -.42 + .84 * t / 28; x, y = p.at(u, -u + math.sin(t / 28 * math.pi) * .62, 0)
            for z in range(0, 5): p.set(round(x), round(y) - z + 1, '#f0e8cc' if (t + z) % 2 else '#b8ad86')
            if t % 5 == 2: p.put(['rr', 'RR'], round(x) - 1, round(y) - 6, {'r': '#f0644a', 'R': '#b8382c'})
    if k == 3:
        for x, y in [(19, 24), (25, 27), (22, 30), (28, 23)]: p.put(['.ss..t', 'swssst', '.SSs.t'], x - 3, y - 2, {'s': '#8fc0e0', 'S': '#5f8fb8', 'w': '#ffffff', 't': '#5f8fb8'})
    p.outline(); return p
save('net', [net(k) for k in range(4)])

def bridge(way, done):                                         # 다리 한 칸: way는 건너는 방향
    p = House(42, 34, 21, 18); s, z = .5, 3; a, b = (.5, .34) if way == 'i' else (.34, .5)
    for u, v in [(-a, -b), (a, -b), (-a, b), (a, b)]:
        x, y = p.at(u * .9, v * .9, 0); x, y = round(x), round(y)
        for d in range(-4 if done else -8, 5): p.set(x - 1, y + d, BARK[2]); p.set(x, y + d, BARK[1])
    if done:
        p.face((-a, b, 0), (a, b, 0), (-a, b, z), lambda q, w: pick(WOOD, .42)); p.face((a, b, 0), (a, -b, 0), (a, b, z), lambda q, w: pick(WOOD, .16))
        def deck(q, w): t = (q if way == 'i' else w) * 5; return pick(WOOD, (.72 if int(t) % 2 else .84) - (.38 if t % 1 < .2 else 0) + (noise(int(t) * 5, (w if way == 'i' else q) * 6, 4) - .5) * .2)
        p.face((-a, -b, z), (a, -b, z), (-a, b, z), deck)
    p.outline(); return p
save('bridge', [bridge('i', 0), bridge('i', 1), bridge('j', 0), bridge('j', 1)])

def raft(stage):                                               # 뗏목: 통나무를 나란히 엮고 돛을 달아요. 0 엮는 중, 1 대어 둠, 2 돛을 편 모습
    p = House(62, 76, 31, 58); s = .84; n = 6
    for k in range(n if stage else 3):
        v = -s + (k + .5) * 2 * s / n; r = s / n * 1.02
        p.face((-s, v + r, -1), (s, v + r, -1), (-s, v + r, 4), lambda a, b: pick(BARK, .30 + b * .5)); p.face((-s, v - r, 4), (s, v - r, 4), (-s, v + r, 4), lambda a, b, k=k: pick(BARK, .95 - b * .55 + (noise(a * 9, k * 7, 5) - .5) * .3))
        x, y = p.at(s, v, 1.5); p.put(['.oo.', 'oiio', 'oiio', '.oo.'], round(x) - 2, round(y) - 2, {'o': '#a8713f', 'i': '#edcf9b'})
    if stage:
        for u in (-.55, .5):                                      # 밧줄
            A, B = p.at(u, -s, 5), p.at(u, s, 5); p.line(*A, *B, '#e9d2a0'); p.line(A[0], A[1] + 1, B[0], B[1] + 1, '#b79a63')
        x, y = p.at(-.15, -.15, 4); x, y = round(x), round(y)
        for d in range(50): p.set(x, y - d, BARK[3]); p.set(x + 1, y - d, BARK[1])
        if stage == 1:
            for d in range(24): 
                for a in range(-2, 4): p.set(x + a, y - 20 - d, ['#f7ecd2', '#e6d4ac', '#c9b283'][(a + 2) // 2] if d % 6 else '#b79a63')
        else:
            for d in range(33):
                w = 7 + round(9 * math.sin(math.pi * (d + 3) / 38))
                for a in range(-w, w + 1): p.set(x + a + 1, y - 14 - d, pick(['#b9a27a', '#d9c69c', '#efe0bb', '#fbf3dc'], .80 - a / w * .34 + (noise(a / 4, d / 5, 8) - .5) * .2) if (d % 11) else '#d9573f')
            for a in range(-15, 17): p.set(x + a, y - 48, BARK[2]); p.set(x + a, y - 13, BARK[2])
        p.put(['rrrrr.', 'rRrrrr', 'rrrr..'], x + 2, y - 55 + 2, {'r': '#d9573f', 'R': '#a83a33'})
    p.outline()
    return p
save('raft', [raft(0), raft(1), raft(2)])

# ---------- 나룻배와 요트: 배 길이는 u쪽. 가까운 뱃전은 따로 그려서 사람 앞에 겹쳐요 ----------
def hullshape(L, W, deep, sheer):                              # 길이 절반, 폭 절반, 옆면 높이, 앞뒤가 들린 정도
    half = lambda t: W * (max(0, 1 - t ** 2.1) ** .92 if t > 0 else max(0, 1 - abs(t) ** 3.6) ** .62)
    return half, lambda t: deep + sheer * (t * t if t > 0 else t * t * .55)
def column(p, u, v, z0, z1, fn):                               # 세로로 한 줄: fn(0 아래 ~ 1 위)
    x, y = p.at(u, v, 0); x = round(x); a, b = round(y - z0), round(y - z1)
    for q in range(b, a + 1): p.set(x, q, fn((a - q) / max(1, a - b), x, q))
def planks(dark, ramp=WOOD, row=3, band=None):
    def f(k, x, y):
        if band and k > .74: return band[0] if k > .88 else band[1]
        m = int(k * row * 2.99) ; return pick(ramp, .74 - dark - (.24 if (k * row) % 1 < .22 else 0) + (noise(x / 5, m * 7, 6) - .5) * .22)
    return f
def side(p, L, half, rim, sg, z0, fn, cap=None, t0=-1, t1=1):   # 뱃전 한쪽
    n = int(L * 64)
    for k in range(n + 1):
        t = t0 + (t1 - t0) * k / n; column(p, t * L, sg * half(t), z0 + (1 - half(t) / max(.01, half(0))) * 3, rim(t), fn)
    if cap:
        for k in range(n + 1):
            t = t0 + (t1 - t0) * k / n; x, y = p.at(t * L, sg * half(t), rim(t)); p.set(round(x), round(y), cap[0]); p.set(round(x), round(y) + 1, cap[1])
    if sg > 0 and t1 == 1: column(p, L, 0, z0 + 3, rim(1), lambda a, x, y: WOOD[2]); q = p.at(L, 0, 0); [p.set(round(q[0]) - 1, round(q[1] - z), WOOD[3]) for z in range(int(z0) + 3, int(rim(1)) + 1)]
def boat(stage):                                               # 0 뼈대, 1 판자를 대는 중, 2 다 만든 배, 3 앞 뱃전, 4와 5 앞 뱃전과 노
    L, W = 1.38, .50; half, rim = hullshape(L, W, 8, 7); p = House(78, 58, 39, 36); cap = (WOOD[4], WOOD[1])
    def oar(d): A, B = p.at(.05, W, 11), p.at(.05 + d * .55, W + .95, 0); p.line(*A, *B, '#e3c088'); p.line(A[0], A[1] + 1, B[0], B[1] + 1, '#9a653c'); x, y = round(B[0]), round(B[1]); p.put(['ooo.', '.ooo', '..oo'], x - 2, y - 1, {'o': '#d5a468'})
    if stage >= 3:
        side(p, L, half, rim, 1, -3, planks(.10), cap)
        if stage > 3: oar(1 if stage == 4 else -1)
        p.outline(); return p
    if stage == 0:                                             # 용골과 갈비뼈
        A, B = p.at(-L, 0, 1), p.at(L, 0, 1)
        for d in range(3): p.line(A[0], A[1] + d, B[0], B[1] + d, WOOD[3 - d])
        for a, b in (((L, 0, 1), (L * 1.02, 0, 16)), ((-L, 0, 1), (-L, 0, 13))): P, Q = p.at(*a), p.at(*b); p.line(*P, *Q, WOOD[3]); p.line(P[0] + 1, P[1], Q[0] + 1, Q[1], WOOD[1])
        for k in range(6):
            t = -.75 + k * .3; w = half(t)
            for sg in (-1, 1):
                q = None
                for e in range(7): g = e / 6; x, y = p.at(t * L, sg * w * math.sin(g * 1.57), 1 + (rim(t) - 1) * (1 - math.cos(g * 1.57))); q and (p.line(*q, x, y, WOOD[3] if sg > 0 else WOOD[2]), p.line(q[0] + 1, q[1], x + 1, y, WOOD[1])); q = (x, y)
        p.outline(); return p
    side(p, L, half, rim, -1, 2, planks(.44), cap)                # 먼 쪽 안벽
    for k in range(int(L * 64) + 1):                            # 바닥
        t = -1 + 2 * k / int(L * 64)
        for e in range(40): v = -1 + 2 * e / 39; x, y = p.at(t * L, v * half(t) * .9, 3); p.set(round(x), round(y), pick(WOOD, .22 + (.12 if int((v + 1) * 4) % 2 else 0)))
    if stage == 2:
        for u in (-.62, .12, .78):                              # 앉는 널
            w = half(u / L) * .95; p.face((u - .12, -w, 8), (u + .12, -w, 8), (u - .12, w, 8), lambda a, b: pick(WOOD, .92 - a * .25)); p.face((u - .12, w, 5), (u + .12, w, 5), (u - .12, w, 8), WOOD[1])
    side(p, L, half, rim, 1, -3, planks(.10), cap, t1=1 if stage == 2 else .1)
    if stage == 1:
        for k in range(3): t = .25 + k * .25; column(p, t * L, half(t), 0, rim(t), lambda a, x, y: WOOD[3]); 
    else:
        x, y = p.at(L * .98, 0, rim(1)); p.put(['.oo', 'ooo', '.oo'], round(x) - 1, round(y) - 2, {'o': '#e9c86e'})
    p.outline(); return p
save('boat', [boat(k) for k in range(6)])
SAILC = ['#b9a27a', '#dccaa2', '#f1e5c6', '#fcf6e4']
def yacht(stage):                                              # 0 돛대를 세우는 중, 1 돛을 접고 대어 둠, 2 돛을 편 모습, 3 앞 난간
    L, W = 1.95, .62; half, rim = hullshape(L, W, 9, 6); p = House(104, 124, 52, 98); cap = (WOOD[4], WOOD[2]); band = ('#f6ecd2', '#3f6f8f')
    def rail(sg, t0=-.92, t1=.86):
        q = None
        for k in range(13):
            t = t0 + (t1 - t0) * k / 12; x, y = p.at(t * L, sg * half(t), rim(t) + 7); q and p.line(*q, x, y, '#e9d2a0'); q = (x, y)
            if k % 3 == 0: column(p, t * L, sg * half(t), rim(t), rim(t) + 7, lambda a, x, y: WOOD[3])
    if stage == 3: side(p, L, half, rim, 1, -4, planks(.12, band=band), cap); rail(1); p.outline(); return p
    side(p, L, half, rim, -1, 2, planks(.4), cap)
    if stage: rail(-1)
    n = int(L * 64)
    for k in range(n + 1):                                      # 갑판
        t = -1 + 2 * k / n
        for e in range(52): v = -1 + 2 * e / 51; x, y = p.at(t * L, v * half(t) * .97, rim(t) - 2); p.set(round(x), round(y), pick(WOOD, .80 - (.22 if int((v + 1) * 5.5) % 2 and abs(((v + 1) * 5.5) % 1 - .5) > .32 else 0) + (noise(t * 5, int((v + 1) * 5.5), 3) - .5) * .16))
    side(p, L, half, rim, 1, -4, planks(.12, band=band), cap)
    if stage:                                                  # 앞쪽 작은 선실
        a, b, w, z = .62, 1.22, .30, 9; h = 9
        p.face((a, w, z), (b, w * .8, z), (a, w, z + h), lambda x, y: '#7fb4cc' if .3 < x < .7 and .35 < y < .75 else pick(WOOD, .55)); p.face((b, -w * .8, z), (b, w * .8, z), (b, -w * .8, z + h), lambda x, y: pick(WOOD, .36)); p.face((a - .04, -w - .04, z + h), (b + .04, -w, z + h), (a - .04, w + .04, z + h), lambda x, y: '#f6ecd2' if y < .9 else '#d9c69c')
    mx, my = p.at(.28, 0, 8); mx, my = round(mx), round(my); H = 82
    top = H if stage else 46
    for d in range(top): p.set(mx, my - d, WOOD[4]); p.set(mx + 1, my - d, WOOD[2]); d < 40 and p.set(mx + 2, my - d, WOOD[1])
    bx, by = p.at(-1.55, 0, 24)
    if stage == 0:
        for k in range(3): x, y = p.at(-.9 + k * .22, -.1, 9 + k); p.line(x - 9, y - 4, x + 9, y + 5, WOOD[3]); p.line(x - 9, y - 3, x + 9, y + 6, WOOD[1])
        p.outline(); return p
    p.line(mx, my - 18, bx, by, WOOD[3]); p.line(mx, my - 17, bx, by + 1, WOOD[1])
    if stage == 1:
        for k in range(40):
            t = k / 39; x, y = mx + (bx - mx) * t, my - 18 + (by - my + 18) * t
            for d in range(5): p.set(round(x), round(y) - d, '#c96a4f' if k % 9 == 4 else SAILC[min(3, d)])
    else:
        T = (mx - 1, my - H + 4)                                # 큰 돛: 돛대 꼭대기, 돛대 아래, 뒤쪽 끝. 바람에 배가 불러요
        def sail(P, Q, R, bulge, stripe):
            for a in range(150):
                g = a / 149; A = (P[0] + (Q[0] - P[0]) * g, P[1] + (Q[1] - P[1]) * g); B = (P[0] + (R[0] - P[0]) * g, P[1] + (R[1] - P[1]) * g); m = max(1, int(abs(B[0] - A[0]) * 2))
                for b in range(m + 1):
                    h = b / m; x, y = A[0] + (B[0] - A[0]) * h, A[1] + (B[1] - A[1]) * h + math.sin(h * 3.14) * bulge * g; c = pick(SAILC, .92 - h * .42 + (noise(x / 5, y / 6, 4) - .5) * .16)
                    p.set(round(x), round(y), '#d9573f' if stripe and stripe[0] < g < stripe[1] else c)
        fx, fy = p.at(L * .97, 0, rim(1) + 2); sail((mx + 3, my - H + 10), (mx + 3, my - 20), (fx - 1, fy - 2), 4, None); sail(T, (mx - 1, my - 20), (bx, by - 2), 5, (.60, .70))
        p.line(mx + 2, my - H + 6, fx, fy, '#8a7a5c')
    p.put(['rrrrrr.', 'rRrrrrr', 'rrrrr..'], mx + 2 if stage == 1 else mx - 7, my - H - 2, {'r': '#d9573f', 'R': '#a83a33'}) ; p.outline(); return p
save('yacht', [yacht(k) for k in range(4)])

def reed(seed):                                                # 갈대: 우거진 키 큰 줄기와 부들, 그리고 은빛 이삭
    p = Pic(40, 48, 20, 42); rnd = random.Random(seed)
    for k in range(27):
        q = (k * 11) % 27 - 13; x0 = 20 + q * 1.02 + rnd.uniform(-.7, .7); lean = rnd.uniform(-3.5, 3.5) + q * .30; h = rnd.uniform(23, 38) - abs(q) * .55; yb = 39 + (k // 9) * 1.6 - abs(q) * .12; c = [['#4c6b32', '#6f8f3f'], ['#6f8f3f', '#9cb552'], ['#8aa348', '#c3cf6d']][k % 3]
        for d in range(int(h)):
            t = d / h; x = x0 + lean * t * t; p.set(round(x), round(yb - d), c[1] if t > .45 else c[0])
        if k % 3 == 1:
            x, y = round(x0 + lean), round(yb - h)
            for d in range(6): p.set(x, y - d + 2, '#7a4a28'); p.set(x + 1, y - d + 2, '#5a321f')
            p.set(x, y - 4, '#c3cf6d')
        elif k % 9 == 5:
            x, y = round(x0 + lean), round(yb - h)
            for d in range(8): p.set(x + (1 if d < 3 else 0) + (d % 2), y + d - 3, '#f3e6c4' if d % 3 else '#d9c492'); p.set(x + (d // 4), y + d - 3, '#e6d4a6')
    p.outline('#26402c'); return p
save('reed', [reed(2), reed(7), reed(13)])
def wreck():                                                   # 모래에 반쯤 묻힌 조각배
    p = Pic(54, 38, 27, 26); L = 44; x0 = 4
    def rim(x): t = (x - x0) / L; return 15 - 9 * (1 - t) ** 3 - 2 * t + (0 if t < .74 else (t - .74) * 26 + (x % 3) * 1.500)
    def keel(x): t = (x - x0) / L; return 30 - 13 * (1 - t) ** 4 - 2 * t * t
    for x in range(x0, x0 + L):                                 # 안쪽
        t = (x - x0) / L; a = 12 - 6 * (1 - t) ** 3 - 5 * math.sin(math.pi * min(1, t * 1.05)) ** .7
        for y in range(round(a), round(rim(x)) + 1): p.set(x, y, WOOD[0] if y > a + 2 else WOOD[1])
        if t < .82: p.set(x, round(a), WOOD[3])
    for k in range(5):
        x = 13 + k * 7
        for y in range(7 + (k == 4) * 3, 15): p.set(x, y, WOOD[2]); p.set(x + 1, y, WOOD[1])
    for x in range(x0, x0 + L):
        a, b = rim(x), keel(x)
        for y in range(round(a), round(b) + 1):
            q = (y - a) / max(1, b - a) * 4; v = .66 - (y - a) * .022 - (.30 if q % 1 < .24 else 0) + (noise(x / 5, int(q) * 9, 4) - .5) * .26
            if 22 < x < 27 and 1.2 < q < 2.700 or 33 < x < 36 and 2.2 < q < 3.400: v = -.1
            p.set(x, y, pick(WOOD, v))
        if (x - x0) / L < .74: p.set(x, round(a), WOOD[4])
    for y in range(-2, 13): p.set(30 + y // 6, y + 2, WOOD[3]); p.set(31 + y // 6, y + 2, WOOD[1])   # 부러진 돛대
    for x, y in list(p.d):
        if x > x0 + L - 1 - [0, 5, 2, 7, 4, 8, 3, 6][(y // 2) % 8]: p.d.pop((x, y))
    p.put(['rrrrr..', 'rRrrrr.', 'rrRr...', '.rr....'], 33, 2, {'r': '#d9573f', 'R': '#a83a33'}); p.outline()
    for x in range(2, 52):                                      # 모래에 묻힌 아래
        for y in range(28 - round(1.500 * math.sin(x / 5)), 38):
            if (x, y) in p.d: p.d.pop((x, y)); 
    for x in range(5, 49):
        y = 27 - round(1.500 * math.sin(x / 5))
        if (x, y) in p.d: p.set(x, y, '#c9a566')
    return p
save('wreck', [wreck()])

# ---------- 겨울: 눈사람, 모닥불 옆 장작더미 ----------
SNOW = ['#8fa9c4', '#b3c9dd', '#d3e2ef', '#ecf4fa', '#ffffff']
def ball(p, cx, cy, r, ry=None):
    ry = ry or r
    for y in range(p.h):
        for x in range(p.w):
            dx, dy = (x + .5 - cx) / r, (y + .5 - cy) / ry
            if dx * dx + dy * dy < 1: nz = math.sqrt(1 - dx * dx - dy * dy); p.set(x, y, pick(SNOW, .52 - dx * .30 - dy * .42 + nz * .22 + (noise(x / 2.4, y / 2, 5) - .5) * .12))
def snowman(stage):                                            # 0 굴리는 눈덩이, 1 몸통까지, 2와 3은 다 만든 모습
    p = Pic(34, 42, 17, 36); ball(p, 17, 29, 9.5 if stage else 7, 8.5 if stage else 6)
    if stage: ball(p, 17, 17, 6.8, 6.4)
    if stage < 2: p.outline('#4c5f7c'); return p
    p.line(8, 19, 3, 13, BARK[1]); p.line(4, 14, 2, 15, BARK[1]); p.line(26, 19, 31, 14, BARK[1]); p.line(30, 15, 32, 17, BARK[1])
    for x, y in [(14, 15), (19, 15), (17, 27), (17, 31)]: p.set(x, y, INK); p.set(x, y + 1, INK)
    p.put(['ooo', '.oo'], 16, 18, {'o': '#ff8b2e'}); p.set(18, 19, '#c65f2a')
    red, dark, lite = ('#d9473f', '#9c2b35', '#f07a5e') if stage == 2 else ('#3f7fb5', '#2b567f', '#74b0d8')
    for x in range(11, 24):
        for d in range(3): p.set(x, 21 + d + (1 if 14 < x < 20 else 0), [lite, red, dark][d])
    for y in range(24, 31):
        for x in range(3): p.set(21 + x, y, [lite, red, dark][x])
    if stage == 2:                                              # 바구니를 뒤집어쓴 모자
        p.put(['...wwwww...', '..wWbWbWb..', '..bWbWbWb..', '.wbwbwbwbb.', 'wwwwwwwwwbb'], 11, 7, {'w': '#d5a468', 'W': '#b9824e', 'b': '#7a4c30'})
    else:                                                       # 털모자
        p.put(['.....ww....', '.....ww....', '...lrrrd...', '..lrrrrdd..', '.lrrrrrrdd.', 'wwwwwwwwwww', '.wwwwwwwww.'], 11, 5, {'w': '#f7f2e4', 'l': lite, 'r': red, 'd': dark})
    p.outline('#3b3f5c'); return p
save('snowman', [snowman(0), snowman(1), snowman(2), snowman(3)])
def woodpile(n):                                                # 장작 끝이 보이게 가로로 쌓은 더미
    p = Pic(34, 30, 17, 23)
    for x, y in [(1, 17), (8, 19), (15, 21), (4, 12), (11, 14), (7, 7)][:n]:
        for k in range(10):
            for d, c in enumerate([BARK[3], BARK[2], BARK[2], BARK[1], BARK[0]]): p.set(x + 4 + k, y + d - k // 2, c)
        p.put(['.ooo.', 'oiiio', 'oikio', 'oiiio', '.ooo.'], x, y, {'o': '#a8713f', 'i': '#edcf9b', 'k': '#c99b5f'})
    p.outline(); return p
save('woodpile', [woodpile(n) for n in range(1, 7)])

# ---------- 닭장과 염소 우리: 세 칸 너비. 0 짓는 중, 1 뒤쪽(땅·뒷울타리·집), 2 앞울타리. 짐승은 그 사이에 서요 ----------
def rail(p, a, b, tone):                                       # 두 줄 가로대와 기둥
    for z in (5, 10): A, B = p.at(*a, z), p.at(*b, z); p.line(A[0], A[1], B[0], B[1], WOOD[tone]); p.line(A[0], A[1] + 1, B[0], B[1] + 1, WOOD[tone - 2])
    for k in range(5): p.post(a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4, 0, 14, 3, tone)
def yardpen(kind, part):
    p = House(108, 84, 54, 56); S = 1.42; hen = kind == 'coop'; green = kind == 'ranch'
    if part < 2:
        def soil(x, y):
            n = noise(x / 7, y / 4, 3) * .7 + h2(x, y, 4) * .3
            return ['#b08a52', '#c29c62', '#d2ae73', '#dfc088'][min(3, int(n * 4))] if hen else ['#5f9440', '#72a748', '#88b957', '#a2c865'][min(3, int(n * 4.2))] if green else ['#6f9a45', '#83a94e', '#a8ab5e', '#bfae6b'][min(3, int(n * 4.2))]
        p.poly(p.pts([(-S, -S, 0), (S, -S, 0), (S, S, 0), (-S, S, 0)]), soil); rail(p, (-S, -S), (S, -S), 3); rail(p, (-S, S), (-S, -S), 3)
    if part == 1:
        u0, u1, v0, v1 = -1.22, .02 if hen else .30, -1.24, -.42; n = 13 if hen else 16; R = n + 13
        boards = lambda t: (lambda a, b: pick(WOOD, t + (.12 if int(a * 7) % 2 else 0) - (.22 if (a * 7) % 1 < .16 else 0)))
        p.face((u0, v1, 0), (u1, v1, 0), (u0, v1, n), boards(.50 if hen else .40)); p.face((u1, v1, 0), (u1, v0, 0), (u1, v1, n), boards(.22)); vm = (v0 + v1) / 2
        p.poly(p.pts([(u1, v1, n), (u1, vm, R - 2), (u1, v0, n)]), lambda x, y: pick(WOOD, .30 if x % 4 else .12)); w = .36 if hen else .60; c = (u0 + u1) / 2
        p.face((c - w / 2, v1, 0), (c + w / 2, v1, 0), (c - w / 2, v1, 9 if hen else 12), lambda a, b: '#3a2626' if .1 < a < .9 and b < .92 else WOOD[4])
        roof = ['#7d2f2c', '#a2413a', '#c25a48', '#dd7d5e', '#f0a582'] if hen else SLATE if green else STRAW; e = v1 + .16
        p.poly(p.pts([(u1 + .1, vm, R), (u1 + .1, v0 - .14, n - 2), (u1 + .1, v0 - .14, n - 4), (u1 + .1, vm, R - 3)]), roof[0])
        p.face((u0 - .1, e, n - 2), (u1 + .1, e, n - 2), (u0 - .1, vm, R), shingle(26, 4, 0, roof) if hen or green else thatch(28, 8, 0, 4)); p.poly(p.pts([(u1 + .1, e, n - 2), (u1 + .1, vm, R), (u1 + .1, vm, R - 3), (u1 + .1, e, n - 5)]), roof[1])
        A, B = p.at(u0 - .1, vm, R), p.at(u1 + .1, vm, R); p.line(*A, *B, roof[4]); A, B = p.at(u0 - .1, e, n - 2), p.at(u1 + .1, e, n - 2); p.line(*A, *B, roof[0])
    if part != 1: rail(p, (-S, S), (S, S), 4); rail(p, (S, S), (S, -S), 3)
    p.outline(); return p
for k in ('coop', 'pen', 'ranch'): save(k, [yardpen(k, 0), yardpen(k, 1), yardpen(k, 2)])
def trough(n):                                                  # 여물통: 당근이 담긴 만큼 보여요
    p = House(26, 18, 13, 11); p.face((-.42, .16, 0), (.42, .16, 0), (-.42, .16, 5), lambda a, b: WOOD[3] if int(b * 5) % 3 else WOOD[2]); p.face((.42, .16, 0), (.42, -.16, 0), (.42, .16, 5), lambda a, b: WOOD[1]); p.poly(p.pts([(-.42, -.16, 5), (.42, -.16, 5), (.42, .16, 5), (-.42, .16, 5)]), '#4a2c20')
    for k in range([0, 3, 6, 0, 0][n]): x, y = p.at(-.32 + k * .13, .04 - (k % 2) * .10, 6); x, y = round(x), round(y); p.put(['g.', 'Oo', 'oo'], x - 1, y - 1, {'O': '#ffb060', 'o': '#f07f2a', 'g': '#5f963c'})
    if n > 2: p.poly(p.pts([(-.34, -.11, 5 + n - 2), (.34, -.11, 5 + n - 2), (.34, .11, 5 + n - 2), (-.34, .11, 5 + n - 2)]), lambda x, y: pick(STRAW, .55 + h2(x, y, 3) * .5))        # 밀
    p.outline(); return p
save('trough', [trough(k) for k in range(5)])
def hen(step, C):
    p = Pic(17, 14, 8, 12); H = [['........rr...', '.......wwww..', '.w.....wwkwyy', '.ww....wwwwy.', '.www..wwwwr..', '.wwwwwwwwww..', '..wwwwwwwww..', '..swwsswwws..', '...sssssss...'], ['.............', '.............', '.............', '.w...........', '.ww...ww.....', '.wwwwwwwwwrr.', '..wwwwwwwwww.', '..swwssswwkw.', '...sssss.wwyy']][step == 2]
    p.put(H, 2, 1, dict(C, k=INK, r='#e5404b', y='#f0a030')); p.put([['....y..y.', '....yy.yy'], ['...y....y', '...yy...y'], ['....y..y.', '....yy.yy']][step], 3, 10, {'y': '#d98c1f'}); p.outline(); return p
save('hen', [hen(s, c) for c in ({'w': '#fdf8ea', 's': '#cdbfae'}, {'w': '#c47a3c', 's': '#8a4d28'}, {'w': '#5b5363', 's': '#3b3443'}) for s in range(3)])
def sheep(step, shorn, tone=0):                                         # 0과 1 걷기, 2 풀 뜯기. 깎으면 홀쭉해져요
    p = Pic(26, 21, 13, 18); C = {'w': '#fbf7ee', 'W': '#ffffff', 's': '#d8cfc0', 'S': '#b9ad9c', 'f': '#54454a', 'F': '#75626a', 'e': '#ffffff', 'k': INK, 'g': '#4a3b40', 'p': '#f2ddd0', 'q': '#d9bcae'}
    C.update([{}, {'w': '#f0d9ae', 'W': '#f9e9c8', 's': '#cdb083', 'S': '#a98d63', 'p': '#efd2b4', 'q': '#d0ab8a'}, {'w': '#837a86', 'W': '#9b929d', 's': '#635b68', 'S': '#4b444f', 'p': '#b8a6a8', 'q': '#94838a'}][tone])
    if shorn: p.put(['...pppppppppp...', '..pppppppppppp..', '.pppppppppppppp.', '.pppppppppppppq.', '..qpppppppppqq..'], 2, 8, C)
    else: p.put(['....wWw.wWWw....', '..wWWWwwWWWWww..', '.wWWWWWWWWWWWWw.', 'wWWWWwWWWWwWWWWw', 'wWWWWWWWwWWWWWws', 'swWWwWWWWWWWwWws', '.sswwwWWwwwwsss.', '..SssSssssSssS..'], 2, 5, C)
    for a, x in enumerate((5, 8, 13, 16)): d = [0, 1, 0][step] * (1 if a % 2 else -1); [p.set(x + d + b, y, C['g'] if y > 15 else C['F']) for y in range(13, 18) for b in (0, 1)]
    hx, hy = (17, 5) if step < 2 else (18, 11); p.put(['.wWWw..', 'fwWWwf.', '.FFFFF.', '.FekFFF', '.FFFFFF', '..fffF.'] if not shorn else ['.......', 'f.FF.f.', '.FFFFF.', '.FekFFF', '.FFFFFF', '..fffF.'], hx, hy, C); p.outline(); return p
save('sheep', [sheep(s, b, t) for t in range(3) for b in (0, 1) for s in range(3)])
def scarf(k):                                                   # 사람마다 다른 색 목도리
    p = Pic(11, 8, 5, 2); a, b = [('#d8473f', '#f3a08f'), ('#f0c24a', '#fff0b8'), ('#e9eef2', '#9fb8c8'), ('#7fc46a', '#d6f0b8'), ('#f08aa8', '#ffd8e2')][k]
    p.put(['.ababab.', 'bababab.', '.bbbbbb.', '....ab..', '....ba..', '....ab..'], 1, 0, {'a': a, 'b': b}); p.outline(); return p
save('scarf', [scarf(k) for k in range(5)])
def goat(step, tone=0):
    p = Pic(27, 21, 13, 18); C = {'w': '#f3ecdf', 's': '#c3b5a6', 'h': '#6b5640', 'e': '#d8a890', 'k': INK, 'p': '#e8a0a0', 'b': '#e0d4c2', 'g': '#5a463c', 't': '#f3ecdf'}; C.update([{}, {'w': '#cf9a62', 's': '#9a6a3e', 't': '#cf9a62', 'b': '#f0dcc0'}, {'w': '#6a6070', 's': '#463e4c', 't': '#6a6070', 'b': '#d8d0d8', 'h': '#c8b79c'}][tone])
    p.put(['.t...............', '.tt.wwwwwwwwwwww.', '..wwwwwwwwwwwwwww', '.wwwwwwwwwwwwwwww', '.wwwwwwwwwwwwwwww', '.wwwwwwwwwwwwwwws', '.swwwwwwwwwwwwss.', '..sswwsssswwsss..'], 1, 6, C)
    p.put([['..ww.ss...ww.ss', '..ww.ss...ww.ss', '..gg.gg...gg.gg'], ['.ww...ss.ww..ss', '.ww...ss.ww...s', '.gg...gg.gg...g'], ['..ww.ss...ww.ss', '..ww.ss...ww.ss', '..gg.gg...gg.gg']][step], 1, 14, C)
    p.put(['..h..h....', '..hh.hh...', '..ehhwww..', '.eewwwkww.', '..wwwwwwwp', '.wwwwwwww.', 'wwwwwbb...', 'wwww.b....'], 14 if step < 2 else 15, 1 if step < 2 else 7, C); p.outline(); return p
save('goat', [goat(s, t) for t in range(3) for s in range(3)])
GT = [{}, {'w': '#cf9a62', 's': '#9a6a3e', 't': '#cf9a62', 'b': '#f0dcc0'}, {'w': '#6a6070', 's': '#463e4c', 't': '#6a6070', 'b': '#d8d0d8', 'h': '#c8b79c'}]
def goatlie(f, tone):                                           # 0 다리 접고 앉기, 1 고개를 내리고 자기
    p = Pic(27, 21, 13, 18); C = {'w': '#f3ecdf', 's': '#c3b5a6', 'h': '#6b5640', 'e': '#d8a890', 'k': INK, 'p': '#e8a0a0', 'b': '#e0d4c2', 'g': '#5a463c', 't': '#f3ecdf'}; C.update(GT[tone])
    p.put(['...wwwwwwwwww...', '.twwwwwwwwwwwww.', 'ttwwwwwwwwwwwwww', '.wwwwwwwwwwwwwws', '.wwwwwwwwwwwwwss', '.swwwsswwwwsswss', '..ssggwsssggwss.'], 1, 11, C)
    p.put(['..h..h....', '..hh.hh...', '..ehhwww..', '.eewwwkww.', '..wwwwwwwp', '.wwwwwwww.', 'wwwwwbb...', 'wwww.b....'] if not f else ['..h..h....', '..hh.hh...', '..ehhwww..', '.eewwwwww.', '..wwwkkwwp', '.wwwwwwww.', '..wwwbb...'], 14, 5 if not f else 11, C); p.outline(); return p
save('goatlie', [goatlie(f, t) for t in range(3) for f in range(2)])
HC = [{'w': '#fdf8ea', 's': '#cdbfae'}, {'w': '#c47a3c', 's': '#8a4d28'}, {'w': '#5b5363', 's': '#3b3443'}]
def hensit(f, t):                                               # 0 앉기, 1 부풀리고 자기, 2 흙 목욕
    p = Pic(17, 14, 8, 12); C = dict(HC[t], k=INK, r='#e5404b', y='#f0a030')
    p.put([['........rr...', '.......wwww..', '.......wwkwyy', '.ww....wwwwy.', '.wwwwwwwwwr..', '.wwwwwwwwww..', '.swwsswwwss..', '..ssssssss...'], ['.............', '......rr.....', '....wwwwww...', '..wwwwwkkwy..', '.wwwwwwwwwyr.', '.wwwwwwwwww..', '.swwsswwwss..', '..ssssssss...'], ['.............', '.............', '.w.w.........', '..www.w..rr..', '.wwwwwwwwwww.', '.swwwwwwwwkwy', '..swsswwwwwy.', '...sssssss...']][f], 2, 4, C); p.outline(); return p
save('hensit', [hensit(f, t) for t in range(3) for f in range(3)])
def rooster(f):                                                 # 0과 1 걷기, 2 쪼기, 3 앉아 자기, 4 꼬끼오
    p = Pic(23, 21, 11, 19); C = {'w': '#c9662c', 'W': '#eda24a', 's': '#8a3f22', 'g': '#2f6b56', 'G': '#56a07c', 'd': '#1f4a44', 'r': '#e5404b', 'k': INK, 'y': '#f0a030'}
    body = ['.gGG..........', 'gGdGg.........', 'GdgGGg........', 'gd.gGwwWWWW...', 'd..gwwwwWWWW..', '...swwwwwWWW..', '....sswwwwws..', '.....ssssss...']
    if f == 3: p.put(body, 2, 9, C); p.put(['..rr..', '.WWWW.', 'WWWkkW', '.WWWWy', '..rr..'], 11, 8, C)
    elif f == 2: p.put(body, 2, 8, C); p.put(['WW....', 'WWWrr.', '.WWWWr', '..WkWr', '..WWyy', '..r.y.'], 12, 10, C)
    elif f == 4: p.put(body, 2, 8, C); p.put(['...y.y', '.rr.y.', 'rrWWy.', '.rWkWr', '.WWWW.', '.WWWW.', 'WWWW..', 'WWW...'], 12, 1, C)
    else: p.put(body, 2, 8, C); p.put(['.rr.r.', '.rrrr.', '.WWWW.', '.WWkWyy', '.WWWWy', '.WWWrr', 'WWWW.r'], 12, 3, C)
    if f != 3: p.put([['....y..y.', '....yy.yy'], ['...y....y', '...yy...y']][f == 1], 4, 16, {'y': '#d98c1f'})
    p.outline(); return p
save('rooster', [rooster(f) for f in range(5)])
def chick(f):
    p = Pic(10, 9, 5, 7); p.put([['...yyy.', '..yykyo', 'yyyyyy.', '.YyyyY.', '..YYY..'], ['.......', '...yyy.', 'yyyyky.', '.Yyyyyo', '..YYY..']][f == 2], 1, 1, {'y': '#ffe27a', 'Y': '#e0b23e', 'k': INK, 'o': '#f0902a'}); [p.set(x + (f == 1), 6, '#d98c1f') for x in (4, 6)]; p.outline(); return p
save('chick', [chick(f) for f in range(3)])
def nest(n):                                                    # 갈대 둥지와 숨겨 둔 알
    p = Pic(18, 13, 9, 9)
    for y in range(13):
        for x in range(18):
            e = ((x + .5 - 9) / 7.4) ** 2 + ((y + .5 - 7) / 4.2) ** 2
            if e < 1: p.set(x, y, '#5d4526' if e < .42 and y > 3 else pick(STRAW, .3 + h2(x, y, 5) * .5 - (y - 7) * .03))
    for k in range(n): x, y = [(6, 5), (9, 4), (8, 6), (11, 6)][k]; p.put(['.w.', 'wWs', 'wss'], x - 1, y - 1, {'w': '#f6dcbc', 'W': '#fff3e0', 's': '#d9b48c'})
    p.outline(); return p
save('nest', [nest(k) for k in range(5)])
def well(f):                                                    # 우물: 0 파는 중, 1 다 됨
    p = Pic(34, 46, 17, 36); ST = ['#5a606c', '#7c8490', '#a2aab4', '#c9d0d6', '#e8ecee']; cx, cy, top = 17, 34, 9 if f else 4
    for y in range(46):
        for x in range(34):
            u = (x + .5 - cx) / 12.5; low = cy + 6.2 * (max(0, 1 - u * u) ** .5) if abs(u) < 1 else -1
            if abs(u) < 1 and cy - top <= y <= low:
                row = int((y - 6.2 * (1 - u * u) ** .5) // 4); k = int((u * 6 + (row % 2) * .5 + 20)); edge = ((u * 6 + (row % 2) * .5 + 20) % 1 < .12) or ((y - 6.2 * (1 - u * u) ** .5) % 4 < .9); p.set(x, y, pick(ST, .62 - u * .34 + (h2(k, row, 4) - .5) * .25 - (.28 if edge else 0)))
            e = u * u + ((y + .5 - (cy - top)) / 6.2) ** 2
            if e < 1: p.set(x, y, pick(ST, .86 - e * .05 + (h2(x // 3, y // 2, 8) - .5) * .12) if e > .52 else ('#3f8fb0' if f and y > cy - top - 1 else '#24506a' if f else '#3b2a22'))
    if f:
        p.put(['www'], 15, 27, {'w': '#bfe6ee'})
        for x in (5, 27):
            for y in range(8, 30): p.set(x, y, WOOD[3]); p.set(x + 1, y, WOOD[1])
        for x in range(5, 29): p.set(x, 13, WOOD[2]); p.set(x, 14, WOOD[1])
        for y in range(15, 21): p.set(17, y, '#e9dcc0')
        p.put(['WWWWW', 'wwwwb', 'ssssb', 'wwwwb', '.wwb.'], 15, 20, {'W': WOOD[4] if len(WOOD) > 4 else WOOD[3], 'w': WOOD[3], 's': '#8b95a5', 'b': WOOD[1]})
        for y in range(12):
            a = 4 + y * 1.15
            for x in range(34):
                if abs(x + .5 - 17) < a: p.set(x, y + 1, '#eae3a8' if y < 2 else pick(['#6d7a3a', '#8f9a4c', '#b3b365', '#d3cb84', '#eae3a8'], .62 - (x - 17) * .022 + (h2(x, y, 6) - .5) * .4 - (.2 if y % 4 == 3 else 0)))
    p.outline(); return p
save('well', [well(0), well(1)])
def hay(n):                                                     # 밀짚 더미: 먹은 만큼 낮아져요
    p = Pic(32, 30, 16, 25); H = [3, 9, 15, 21][n]; rw = [9, 12, 13.5, 14][n]
    for y in range(30):
        for x in range(32):
            t = (25 - y) / H; u = (x + .5 - 16) / rw
            if -.25 < t < 1 and abs(u) < (1 - max(0, t) ** 2.2) ** .5 * (1 if t >= 0 else (1 - (t * 4) ** 2) ** .5): p.set(x, y, pick(STRAW, .58 - u * .32 + (h2(x // 2, y, 5) - .5) * .5 + t * .12))
    for k in range(5 + n * 3): x = round(16 + (h2(k, 1, 7) - .5) * 27); y = 25 + round(h2(k, 2, 7) * 3) - 1; p.set(x, y, '#e9c86e'); p.set(x + 1, y, '#d3a64c')
    p.outline(); return p
save('hay', [hay(k) for k in range(4)])
def lily(f):                                                    # 수련 잎과 꽃
    p = Pic(24, 14, 12, 7); G = ['#3f7a4a', '#5f9c50', '#8cc062']
    for cx, cy, r in [(8, 8, 5.2), (16, 6, 4.2), (14, 10.5, 3)][:3 - (f == 1)]:
        for y in range(14):
            for x in range(24):
                u, v = (x + .5 - cx) / r, (y + .5 - cy) / (r * .52)
                if u * u + v * v < 1 and not (u > .1 and abs(v) < u * .35): p.set(x, y, pick(G, .55 - u * .2 - v * .3))
    if f != 1: p.put(['..w..', 'pwWwp', '.pyp.'], 5 if f == 0 else 13, 4 if f == 0 else 2, {'w': '#ffe6ee', 'W': '#ffffff', 'p': '#f2a8c0', 'y': '#ffd95a'})
    return p
save('lily', [lily(f) for f in range(3)])
def cat(f):                                                     # 0 앉기, 1과 2 걷기, 3과 4 말고 자기, 5 그루밍, 6 덮치기
    p = Pic(21, 17, 10, 14); C = {'o': '#eda24a', 'O': '#f8c277', 'd': '#c4722c', 'w': '#fff6e6', 'e': '#3b2a2a', 'n': '#e07a7a', 'i': '#f2b0a0', 'k': INK}; head = ['.o...o.', '.oo.oo.', 'oiodoio', 'oeoooeo', 'owwnwwo', '.wwwww.']
    if f in (0, 5): p.put(['......oo....', '....ooOOo...', '...oOOOoo...', '..oOdOdoo...', '..oOOOOow...', '..odOdoww...', '..oooooww...', '..oowwoww...'], 2, 7, C); p.put(['d..', 'od.', '.od', '.oo'], 1, 10, C); p.put(head, 8, 2 + (f == 5), C); (p.put(['ww', 'ow'], 14, 7, C) if f == 5 else None)
    elif f in (1, 2): p.put(['.d............', '.o............', '.oo..........', '..oOOdOOdOOo.', '..ooOdOOdOoo.', '..owwwwwwwoo.'], 1, 4, C); [p.set(x + (1 if (k % 2) ^ (f == 2) else -1) * (y > 11), y, C['o' if y < 13 else 'w']) for k, x in enumerate((4, 6, 11, 13)) for y in range(10, 14)]; p.put(head, 12, 2, C)
    elif f in (3, 4): p.put(['....oooOOo....', '..ooOOdOOdoo..', '.oOOdOOdOOOoo.', 'oOdOOOOOOdOOoo', 'oOOOOooooOOdoo', 'ooddoowwwoooo.', '.oooddddoowo..'], 3, 7 - (f == 4), C); p.put(['.o..o..', 'oooooo.', 'oeeoeeo', '.wwnww.'], 3, 8, C)
    else: p.put(['d.............', 'od............', '.oooOO........', '..oOOdOOoo....', '...ooOdOOOoo..', '....oowwwwoo..', '...oo.....oo..'], 0, 5, C); p.put(['ow', '.w'], 17, 12, C); p.put(head, 12, 6, C)
    p.outline(); return p
save('cat', [cat(f) for f in range(7)])
def collie(f):                                                  # 0 서기, 1과 2 걷기, 3과 4 달리기, 5 엎드려 노려보기, 6 앉기, 7 꼬리 흔들기, 8 자기
    p = Pic(27, 20, 13, 17); C = {'b': '#2e2a33', 'B': '#4a4552', 'w': '#fbf7ee', 'W': '#d9d0c6', 't': '#c98a4e', 'e': '#8fd0ee', 'n': '#1a171c', 'p': '#f08a92', 'k': INK}
    head = ['.bb..bb.', '.bBbbBb.', 'bbbwwbbb', 'bebwwebb', '.twwwwnn', '..wwwwp.']; head2 = ['.bb..bb.', '.bBbbBb.', 'bbbwwbbb', 'bbbwwbbb', '.twwwwnn', '..www...']
    def legs(L, y=13, n=4): [p.set(x + b, y + k, C['w' if k > 0 else 'b']) for x in L for k in range(n) for b in (0, 1)]
    if f in (0, 1, 2):
        p.put(['bb...............', 'wbb..............', '.bbb.bbbbbbbbb...', '..bbbbBBBBBBbbw..', '...bbbBBBBBbbwww.', '...bbbbbbbbbbwww.', '...bbwwwwwwbbww..'], 0, 6, C); legs([[4, 7, 12, 15], [3, 8, 11, 16], [5, 6, 13, 14]][f]); p.put(head, 15, 3, C)
    elif f in (3, 4):
        p.put(['wbb...bbbbbbbb...', '.wbbbbBBBBBBBbw..', '...bbbBBBBBBbbww.', '...bbbbbbbbbbww..'], 0, 8, C); p.put(head, 16, 5, C)
        for x, y in ([(2, 12), (1, 13), (0, 14), (4, 12), (3, 13), (14, 12), (16, 13), (18, 13), (15, 12), (17, 14)] if f == 3 else [(5, 12), (7, 13), (8, 14), (6, 12), (11, 12), (10, 13), (9, 14), (12, 12), (11, 13)]): p.set(x, y, C['b']); p.set(x + 1, y, C['w'])
    elif f == 5: p.put(['wbb................', '.bbbbbbbbbbbb......', '..bbBBBBBBBBbww....', '..bbbbbbbbbbbwwww..', '..wwbb....wwwwwwww.'], 0, 12, C); p.put(head, 16, 8, C)
    elif f in (6, 7):
        p.put(['.....bbb...', '....bbbbw..', '...bbBbbww.', '..bbBBbbww.', '..bBBBbbww.', '.bbBBbbbww.', '.bbbbbb.ww.', '.wwwbb..ww.'], 6, 9, C); p.put(['bb..', '.bbb', '..bb'] if f == 6 else ['ww..', 'bb..', '.bbb'], 3, 13 if f == 6 else 11, C); p.put(head, 11, 3 if f == 6 else 2, C)
    else: p.put(['.....bbbbbb......', '...bbBBBBBbbb....', '..bbBBBBBBBbbb...', '..bbbBBBBbbbbbw..', '.wwwbbbbbbwwwww..'], 2, 12, C); p.put(head2, 15, 11, C)
    p.outline(); return p
save('collie', [collie(f) for f in range(9)])
def knitwear(k, hat):                                           # 사람마다 다른 색 스웨터와 털모자
    a, b = [('#d8473f', '#f3a08f'), ('#e0a92c', '#fff0b8'), ('#5b8fb8', '#d6ecf8'), ('#5fa04e', '#d6f0b8'), ('#d86a90', '#ffd8e2')][k]; C = {'a': a, 'b': b, 'w': '#fbf7ee'}
    if hat: p = Pic(17, 13, 8, 10); p.put(['.....www.....', '.....www.....', '...aaaaaaa...', '..aababaaba..', '.aaaaaaaaaaa.', '.abababababa.', 'bwbwbwbwbwbwb', 'wbwbwbwbwbwbw'], 2, 1, C)
    else: p = Pic(13, 10, 6, 3); p.put(['.aaaaaaa.', 'aaaaaaaaa', 'abababaab', 'aaaaaaaaa', 'ababababa', '.aaaaaaa.'], 2, 1, C)
    p.outline(); return p
save('sweater', [knitwear(k, 0) for k in range(5)]); save('woolhat', [knitwear(k, 1) for k in range(5)])
def rat(f):
    p = Pic(13, 8, 6, 6); p.put(['.....g..gg.', '..ggggggiig', '.gGGGGGgggeg', 'tgGGGGggggn'], 1, 1, {'g': '#8b8088', 'G': '#a89ca4', 'i': '#e8b0a8', 'e': INK, 'n': '#e07a7a', 't': '#d79a94'}); [p.set(x, 5, '#d79a94') for x in ((3, 8) if f else (4, 9))]; p.set(0, 3 + f, '#d79a94'); p.outline(); return p
save('rat', [rat(0), rat(1)])

# ---------- 건물 안: 벽과 마루, 벽에 붙은 살림까지 한 장. 움직이는 것은 src/indraw.js가 덧그려요. 자리는 src/inside.js의 SPOT과 같아요 ----------
LIME2 = ['#a79f92', '#c6bda9', '#ddd5c0', '#ece6d4', '#f7f3e6']
CU = ['#7c3a24', '#a4522f', '#cf7a45', '#e8a26a', '#ffd9ae']
IRON = ['#2f343e', '#4a505d', '#6d7480', '#8b95a5', '#c3cbd6']
def shell(wall, floor, door=True, glass=True):
    p = House(8 * 32 - 8, 8 * 16 + RH + 8, RD * 16 + 4, RH + 4); p.poly(p.pts([(0, 0, 0), (RW, 0, 0), (RW, RD, 0), (0, RD, 0)]), '#000000')
    for (x, y) in list(p.d): X, Y = x + .5 - p.ax, y + .5 - p.ay; p.d[x, y] = rgb(floor((X / 16 + Y / 8) / 2, (Y / 8 - X / 16) / 2))
    p.face((0, 0, 0), (RW, 0, 0), (0, 0, RH), wall(RW, 0)); p.face((0, RD, 0), (0, 0, 0), (0, RD, RH), wall(RD, .15))
    for a in range(RH): x, y = p.at(0, 0, a); p.set(round(x), round(y) - 1, WOOD[0]); p.set(round(x) - 1, round(y) - 1, WOOD[1])
    A, B, C = p.at(0, RD, RH), p.at(0, 0, RH), p.at(RW, 0, RH)
    for a, b in [(A, B), (B, C)]:
        for d, c in [(0, WOOD[4]), (-1, WOOD[3]), (-2, WOOD[1])]: p.line(a[0], a[1] + d, b[0], b[1] + d, c)
    if glass:
        for y in range(p.h):
            for x in range(p.w):
                u = (x + .5 - p.ax) / 16; z = p.ay + u * 8 - y - .5
                if 4.75 <= u < 6.15 and 20 <= z < 39:
                    a, b = (u - 4.75) / 1.4, (z - 20) / 19
                    if a < .08 or a > .92 or b < .10 or b > .90: p.set(x, y, WOOD[4] if b > .9 or a < .08 else WOOD[2])
                    elif abs(a - .5) < .05 or abs(b - .5) < .045: p.set(x, y, WOOD[3])
                    else: p.d.pop((x, y), None)
        for a in range(24): x, y = p.at(4.7, 0, 19); p.set(round(x) + a, round(y + a / 2), WOOD[4]); p.set(round(x) + a, round(y + a / 2) + 1, WOOD[1])
    if door: p.face((6.75, 0, 0), (7.65, 0, 0), (6.75, 0, 34), lambda a, b: WOOD[0] if a < .10 or a > .90 or b > .94 else '#f2cf6a' if .72 < a < .82 and .44 < b < .52 else pick(WOOD, .42 if int(a * 12) % 3 else .16))
    return p
def boards2(seed=8, tone=0):
    return lambda u, v: pick(WOOD, tone + .60 + (h2(int(v * 2), int(u / 2.7 + h2(int(v * 2), 3, seed)), 2) - .5) * .22 + (noise(u * 2.2, v * 9, 5) - .5) * .20 - (.30 if (v * 2) % 1 < .10 else 0) - (.26 if (u / 2.7 + h2(int(v * 2), 3, seed)) % 1 < .025 else 0))
def flags(tone=0, r=STONE):
    return lambda u, v: pick(r, tone + .56 + (h2(int(u * 1.4 + int(v * 1.6) % 2 * .5), int(v * 1.6), 6) - .5) * .26 + (noise(u * 4, v * 4, 2) - .5) * .18 - (.28 if (v * 1.6) % 1 < .08 or (u * 1.4 + int(v * 1.6) % 2 * .5) % 1 < .07 else 0))
def wlogs(L, d): f = logs(RH, .06 + d, 11, 6); return lambda a, b: f(a * L / 2, b)
def wlime(L, d):
    return lambda a, b: WOOD[1 if d else 2] if (a * L) % 2 < .12 or abs(b - .52) < .03 else pick(STONE, .5 - d + (h2(int(a * L * 3), int(b * 24), 3) - .5) * .3) if b < .13 else pick(LIME2, .84 - d * 1.5 + (noise(a * L * 2, b * 9, 4) - .5) * .26)
def wstone(L, d):
    def f(a, b): k = int(b * 9); q = a * L * 1.5 + k % 2 * .5; return pick(STONE, .56 - d + (h2(int(q + 9), k, 16) - .5) * .34 - (.28 if (b * 9) % 1 < .16 or q % 1 < .10 else 0))
    return f
def wbrick(L, d):
    R = ['#5e2f2a', '#7b3f34', '#945142', '#ab6650', '#c98466']
    def f(a, b): k = int(b * 12); q = a * L * 2 + k % 2 * .5; return pick(R, .58 - d + (h2(int(q + 9), k, 12) - .5) * .34 - (.3 if (b * 12) % 1 < .2 or q % 1 < .10 else 0))
    return f
def wboard(L, d): return lambda a, b: pick(WOOD, .46 - d + (h2(int(a * L * 3), 1, 4) - .5) * .2 + (noise(a * L * 9, b * 3, 5) - .5) * .18 - (.28 if (a * L * 3) % 1 < .12 else 0) + (.2 if abs(b - .5) < .03 else 0))
def straw(u, v): n = noise(u * 5, v * 5, 3); return pick(STRAW, .50 + (n - .5) * .5 + (h2(int(u * 15), int(v * 11), 4) - .5) * .45)
def ibox(p, u0, v0, u1, v1, z0, z1, top, left, right): p.face((u0, v1, z0), (u1, v1, z0), (u0, v1, z1), left); p.face((u1, v1, z0), (u1, v0, z0), (u1, v1, z1), right); p.poly(p.pts([(u0, v0, z1), (u1, v0, z1), (u1, v1, z1), (u0, v1, z1)]), top)
def wbox(p, u0, v0, u1, v1, z0, z1, t=3): ibox(p, u0, v0, u1, v1, z0, z1, lambda x, y: WOOD[min(4, t + 1)] if (x + 2 * y) % 8 else WOOD[t], lambda a, b: WOOD[t - 1] if b > .15 else WOOD[t - 2], lambda a, b: WOOD[max(0, t - 2)])
def cyl(p, u, v, r, z0, z1, ramp, top, hoops=(), stave=0, grow=0):
    cx, cy = p.at(u, v, 0); cx = round(cx)
    for z in range(z0, z1):
        R = r * (1 + grow * math.sin((z - z0) / max(1, z1 - z0) * math.pi)); rx, ry = R * 22.6, R * 11.3
        for x in range(-int(rx), int(rx) + 1): t = (x / rx + 1) / 2; c = pick(ramp, .86 - t * .78 + (.14 if .1 < t < .3 else 0) - (.16 if stave and (math.asin(max(-1, min(1, x / rx))) * r * 9) % 1 < .16 else 0)); p.set(cx + x, round(cy + ry * math.sqrt(max(0, 1 - (x / rx) ** 2)) - z) - 1, pick(IRON, .85 - t * .7) if any(h <= z < h + 2 for h in hoops) else c)
    oval(p, cx, cy - z1, r * 22.6, r * 11.3, top)
def oval(p, cx, cy, rx, ry, fn):
    for y in range(-int(ry) - 1, int(ry) + 2):
        for x in range(-int(rx) - 1, int(rx) + 2):
            if (x / rx) ** 2 + (y / ry) ** 2 <= 1: p.set(round(cx) + x, round(cy) + y, fn(x / rx, y / ry) if callable(fn) else fn)
def rim(ramp, ink, w=.82): return lambda a, b: ink if a * a + b * b < w * w else ramp[3 if b < 0 else 4]
BAG = ['...kkkk....', '....rr.....', '...lkkm....', '..llmmmm...', '.lllmmmmd..', '.llmmmmmd..', 'lllmmmmmdd.', 'llmmmmmmdd.', 'llmmmmmmdd.', 'lmmmmmmmdd.', '.mmmmmmddd.', '..mmmddd...']
def bag(p, x, y, white=False): p.put([w.replace('.', '_') for w in BAG], round(x) - 5, round(y) - 11, {'l': '#ffffff', 'm': '#ece6da', 'd': '#bdb2a2', 'k': '#d8cfc0', 'r': '#5f9fc0'} if white else {'l': '#f0dcae', 'm': '#d8b981', 'd': '#a88556', 'k': '#e2cc99', 'r': '#8d5a35'})
def heap(p, L):
    for u, v in sorted(L, key=sum): bag(p, *p.at(u, v, 0), v > 4 and u > 3)
def hearthwall(p):
    def brick(H, L, dark): return lambda a, b: pick(STONE, .66 - dark + (h2(int(a * L + int(b * H // 5) % 2 * .5 + 9), int(b * H // 5), 16) - .5) * .30 - (.28 if b * H % 5 < 1 or (a * L + int(b * H // 5) % 2 * .5) % 1 < .12 else 0))
    p.face((2.35, 0, 0), (4.25, 0, 0), (2.35, 0, RH), brick(RH, 5, .02)); ibox(p, 2.2, 0, 4.4, .95, 0, 4, lambda x, y: pick(STONE, .72 - (.3 if (x + 2 * y) % 9 < 1 or (x - 2 * y) % 11 < 1 else 0)), brick(5, 5, 0), brick(5, 3, .26)); p.face((2.75, 0, 4), (3.85, 0, 4), (2.75, 0, 21), lambda a, b: '#1d161f' if abs(a - .5) < .5 - max(0, b - .7) else STONE[1]); p.face((2.2, .22, 24), (4.4, .22, 24), (2.2, .22, 27), lambda a, b: WOOD[4] if b > .6 else WOOD[2]); p.poly(p.pts([(2.2, 0, 27), (4.4, 0, 27), (4.4, .22, 27), (2.2, .22, 27)]), WOOD[3])
def shelf(p, v0, v1, zs, d=.5):                                  # x=0 벽에 붙은 시렁
    for v in (v0, v1): p.post(0.06, v, 0, max(zs) + 8, 2, 1)
    for z in zs: ibox(p, 0, v0, d, v1, z - 2, z, lambda x, y: WOOD[4] if (x - 2 * y) % 9 else WOOD[3], WOOD[1], lambda a, b: WOOD[2])
    for v in (v0, v1): p.post(d, v, 0, max(zs) + 8, 2, 2)
def in_mill():
    p = shell(wlime, boards2()); cyl(p, 2, 1.5, .98, 0, 7, WOOD, rim(WOOD, '#e9dcc0', .8), (2,), 1); cyl(p, 2, 1.5, .74, 7, 13, STONE, rim(STONE, STONE[2], .9)); p.post(3.6, 1.5, 0, RH - 2, 5, 3)
    for z in (12, 30): x, y = p.at(3.6, 1.5, z); [p.set(round(x) - 3 + k, round(y) + d, IRON[3 if d == 0 else 1]) for k in range(6) for d in (0, 1)]
    wbox(p, 4.7, 1.0, 5.8, 2.0, 0, 4, 2); cyl(p, 5.25, 1.5, .5, 4, 17, CU, rim(CU, IRON[1], .7), (4, 15), 1)
    for a, c in [(0, '#2a1f2d'), (1, '#4a505d')]: A, B, C = p.at(5.75, 1.3, 8), p.at(6.45, .1, 6), p.at(6.45, 0, 41); p.line(A[0], A[1] + a, B[0], B[1] + a, c); p.line(B[0] + a, B[1], C[0] + a, C[1], c)
    p.face((6.28, 0, 24), (6.68, 0, 24), (6.28, 0, 33), lambda a, b: INK if a < .14 or a > .86 or b < .14 or b > .86 else '#f6ecd2')
    wbox(p, .2, 4.3, 1.9, 5.5, 0, 3, 2); cyl(p, 1.1, 4.9, .44, 3, 15, WOOD, rim(WOOD, '#4a2f20', .78), (5, 12), 1); [p.post(u, 4.9, 3, 34, 3, 3) for u in (.36, 1.84)]; A, B = p.at(.3, 4.9, 33), p.at(1.9, 4.9, 33); [p.line(A[0], A[1] + d, B[0], B[1] + d, WOOD[4 - d]) for d in range(4)]
    heap(p, [(.5, 2.3), (.5, 2.8), (.9, 2.6), (.45, 3.3), (.85, 3.2), (7.1, 4.4), (7.3, 5), (6.8, 4.9), (7.1, 5.6), (.6, 6.3), (1.2, 6.4)]); p.outline(); return p
def in_brewery():
    p = shell(wlogs, flags(-.06)); cyl(p, 1.6, 1.4, .82, 0, 16, WOOD, rim(WOOD, '#4a2f20', .88), (3, 12), 1); ibox(p, 2.95, .6, 4.45, 2.05, 0, 7, lambda x, y: pick(STONE, .7), lambda a, b: '#1d161f' if .32 < a < .68 and b < .85 else pick(STONE, .55 if (a * 6) % 1 > .12 and (b * 2) % 1 > .2 else .2), lambda a, b: pick(STONE, .22)); cyl(p, 3.7, 1.3, .62, 7, 24, CU, rim(CU, '#54301f', .84), (), 0, .16)
    x, y = map(round, p.at(3.7, 0, 36)); [p.line(x, y + k, x + 7, y + 6 + k, CU[3 - k // 2]) for k in range(3)]
    for k in range(4): y0 = 2.6 + k; ibox(p, .08, y0, 1.35, y0 + .8, 0, 3, WOOD[3], WOOD[1], lambda a, b: WOOD[2])
    heap(p, [(5.1, .6), (5.5, .7), (5.3, 1.1), (5.8, .5)]); crate(p, 6.2, .9, .26, 9, ('#a06ad0', '#6a2f9a')); wbox(p, 5.5, 4.6, 6.9, 5.6, 9, 11, 3); [p.post(u, v, 0, 9, 2, 2) for u, v in ((5.6, 4.7), (6.8, 4.7), (5.6, 5.5), (6.8, 5.5))]; wbox(p, 5.5, 4.6, 6.9, 5.6, 9, 11, 3)
    for u, v in ((5.9, 5.0), (6.4, 5.2)): x, y = map(round, p.at(u, v, 11)); p.put(['kkkk.', 'kwwkk', 'kyyk.k', 'kyykk', 'kkkk.'], x - 2, y - 5, {'k': INK, 'w': '#fff6dc', 'y': '#f2b632'})
    p.outline(); return p
def in_oven():
    p = shell(wbrick, boards2(4)); T = ['#7b3f34', '#a65a44', '#c9774f', '#dd9468', '#f0b78c']
    def br(d): return lambda a, b: pick(T, .62 - d - (.3 if (b * 7) % 1 < .16 or (a * 5 + int(b * 7) % 2 * .5) % 1 < .08 else 0))
    ibox(p, 2.05, 0, 4.55, 1.6, 0, 30, lambda x, y: pick(T, .8 - (.24 if (x + 2 * y) % 11 < 1 or (x - 2 * y) % 9 < 1 else 0)), br(0), br(.3)); cyl(p, 3.3, .8, .7, 30, 36, T, lambda a, b: pick(T, .9 - a * .2)); p.face((2.6, 1.6, 6), (4.0, 1.6, 6), (2.6, 1.6, 25), lambda a, b: '#1d1218' if abs(a - .5) < .40 - max(0, b - .55) * .62 and b > .06 else '#5e2f2a' if abs(a - .5) < .49 - max(0, b - .6) * .6 else None); p.face((2.5, 1.6, 4), (4.1, 1.6, 4), (2.5, 1.6, 6), STONE[3]); p.face((2.95, 1.6, 0), (3.65, 1.6, 0), (2.95, 1.6, 4), '#1d1218')
    shelf(p, 2.1, 5.2, (9, 21, 33)); heap(p, [(.5, 5.7), (.9, 5.9), (.5, 6.3), (1.1, 6.4), (5.2, .5), (5.6, .6)])
    for k in range(7): x, y = map(round, p.at(1.1 + k % 2 * .3, .35 + k // 2 * .22, k // 2 * 1)); p.put(['.kk.', 'kcCk', 'kCck', '.kk.'], x - 2, y - 4, {'k': WOOD[0], 'c': WOOD[4], 'C': WOOD[3]})
    p.outline(); return p
def in_dairy():
    p = shell(wlime, flags(.12)); ibox(p, 1.8, .5, 3.4, 2.0, 0, 6, lambda x, y: pick(STONE, .76), lambda a, b: '#1d161f' if .34 < a < .66 and b < .85 else pick(STONE, .6 if (a * 6) % 1 > .12 else .3), lambda a, b: pick(STONE, .26)); cyl(p, 2.6, 1.3, .66, 6, 18, IRON, rim(IRON, '#2c3038', .86)); shelf(p, 2.2, 6.3, (9, 21, 33), .75)
    for u, v in ((5.0, .6), (5.45, .55), (5.9, .65)): cyl(p, u, v, .2, 0, 12, IRON, rim(IRON, IRON[4], .6), (9,))
    for k, c in enumerate(('#fffdf6', '#eaf4fb')): p.face((3.75 + k * .45, 0, 22), (4.1 + k * .45, 0, 22), (3.75 + k * .45, 0, 36), lambda a, b: c if b < .93 else WOOD[4])
    p.outline(); return p
def in_loom():
    p = shell(wlogs, boards2(3, .04)); hearthwall(p)
    for u, c in [(2.5, '#e2573f'), (2.9, '#4f8fd0'), (3.95, '#f2b632')]: x, y = map(round, p.at(u, .12, 27)); p.put(['.ccc.', 'cCccc', 'ccCcc', '.ccc.'], x - 2, y - 4, {'c': c, 'C': '#ffffff'})
    shelf(p, 2.2, 5.0, (9, 23), .6); x, y = map(round, p.at(5.5, 1.75, 0)); [p.line(x + a, y - 2, x + b, y - 17, WOOD[c]) for a, b, c in ((-9, -1, 2), (9, 1, 3), (-8, -1, 1))]; p.line(x - 12, y - 1, x + 15, y + 6, WOOD[3]); p.line(x - 12, y, x + 15, y + 7, WOOD[1])
    for (x, y) in list(p.d):
        X, Y = x + .5 - p.ax, y + .5 - p.ay; u, v = (X / 16 + Y / 8) / 2, (Y / 8 - X / 16) / 2
        if 2.2 < u < 5.8 and 3.9 < v < 6.2 and Y > abs(X) * .5: e = min(u - 2.2, 5.8 - u, v - 3.9, 6.2 - v); p.d[x, y] = rgb('#33659c' if e < .12 else '#eaf4fb' if e < .26 else '#4f8fd0' if (int(u * 3) + int(v * 3)) % 2 else '#5f9cd8')
    p.outline(); return p
def in_forge():
    p = shell(wstone, flags(-.16)); ibox(p, 1.75, 0, 3.45, 1.5, 0, 16, lambda x, y: pick(STONE, .52), lambda a, b: '#1d161f' if .30 < a < .70 and b < .5 else pick(STONE, .55 if (a * 5) % 1 > .12 and (b * 4) % 1 > .2 else .2), lambda a, b: pick(STONE, .2)); p.poly(p.pts([(1.95, .2, 16), (3.25, .2, 16), (3.25, 1.3, 16), (1.95, 1.3, 16)]), '#2a1a1c'); p.face((1.9, .1, 30), (3.3, .1, 30), (2.25, .1, RH), lambda a, b: pick(STONE, .38)); p.poly(p.pts([(1.8, 1.2, 28), (3.4, 1.2, 28), (2.95, .2, RH - 2), (2.25, .2, RH - 2)]), lambda x, y: pick(IRON, .42 - (.2 if (x + y) % 9 < 1 else 0))); p.poly(p.pts([(3.4, 1.2, 28), (3.4, 0, 30), (2.95, .2, RH - 2)]), IRON[0])
    cyl(p, 6.1, 1.3, .36, 0, 13, WOOD, rim(WOOD, '#6fb6d4', .8), (3, 9), 1); wbox(p, 3.75, 0, 4.6, .16, 30, 32, 3)
    for k in range(14): x, y = map(round, p.at(.5 + k % 3 * .32 + k // 9 * .1, 2.4 + k % 5 * .3, k // 5 * 3)); p.put(['.kk.', 'ksSk', 'kSdk', '.kk.'], x - 2, y - 4, {'k': '#2a2730', 's': '#8f8f9f', 'S': '#6c6b7d', 'd': '#4c4a5c'})
    shelf(p, 4.4, 6.3, (10, 22), .5); p.outline(); return p
def in_store():
    p = shell(wboard, boards2(5, -.04)); [ibox(p, u, 0, u + 1.1, .9, 0, 2, WOOD[3], WOOD[1], WOOD[1]) for u in (.35, 1.55, 2.75)]; [ibox(p, 0.05, v, 1.15, v + .9, 0, 2, WOOD[3], WOOD[1], WOOD[1]) for v in (1.5, 2.6, 3.7, 4.8, 5.9)]
    for v in (2, 5): A, B = p.at(0, v, 40), p.at(.5, v, 40); p.line(A[0], A[1], B[0], B[1], WOOD[3])
    p.outline(); return p
def in_barn():
    p = shell(wboard, straw); zz = 32
    for u in (.2, 2.9, 5.6): p.post(u, .9, 0, zz, 3, 3)                      # 건초 다락
    p.poly(p.pts([(0, 0, zz), (4.5, 0, zz), (4.5, 1.1, zz), (0, 1.1, zz)]), WOOD[3]); [p.line(*p.at(0, 1.1, zz - d), *p.at(4.5, 1.1, zz - d), WOOD[4 - d]) for d in range(4)]; p.face((4.5, 1.1, zz - 3), (4.5, 0, zz - 3), (4.5, 1.1, zz), WOOD[1])
    R = random.Random(5)
    for k in range(260): u, v, z = R.random() * 4.2 + .1, R.random() * .95, zz + R.random() * 11 * (1 - R.random() * .6); x, y = p.at(u, v, z); c = STRAW[R.randrange(5)]; p.line(x, y, x + R.randrange(-4, 5), y + R.randrange(-1, 3), c)
    for w in (4.7, 5.1): p.line(*p.at(w, 1.5, 0), *p.at(w, 1.0, zz + 3), WOOD[4])
    for z in range(4, zz, 6): p.line(*p.at(4.7, 1.5 - z * .0155, z), *p.at(5.1, 1.5 - z * .0155, z), WOOD[3])
    p.outline(); return p
for k, f in dict(mill=in_mill, brewery=in_brewery, oven=in_oven, dairy=in_dairy, loom=in_loom, forge=in_forge, store=in_store, barn=in_barn).items(): save('in_' + k, [f()])
def bigcask(red):                                                # 누운 나무통: 뚜껑이 이쪽을 봐요
    p = House(50, 46, 20, 24); z0 = 12; r = 10
    for k in range(25):
        u = -.62 + k * .05; R = r - 1.6 * abs(u) ** 2 * 2.4; hoop = k in (2, 3, 8, 16, 21, 22); x0, y0 = p.at(u, 0, z0)
        for a in range(-10, 11):
            for b in range(-11, 12):
                v = a / 16
                if (v * 16) ** 2 * 1.15 + b * b <= R * R: t = (b / R + 1) / 2 - a / R * .18; c = pick(IRON, .25 + t * .6) if hoop else pick(WOOD, .12 + t * .78 - (.14 if int(a * .7 + 20) % 3 == 0 else 0)); p.set(round(x0 - a), round(y0 + v * 8 - b), c)
    x0, y0 = p.at(.62, 0, z0)
    for a in range(-9, 10):
        for b in range(-9, 10):
            if a * a * 1.15 + b * b <= 72: p.set(round(x0 - a), round(y0 + a / 2 - b), WOOD[1] if a * a * 1.15 + b * b > 52 else ('#a877c8' if red else '#e9c86e') if abs(b - 3) < 2 and abs(a) < 5 else WOOD[4 if a % 4 else 2])
    p.put(['yy', 'yY', '.Y'], round(x0), round(y0) + 4, {'y': '#f2cf6a', 'Y': '#c9973a'}); p.outline(); return p
save('bigcask', [bigcask(0), bigcask(1)])
def anvil():
    p = House(30, 30, 15, 20); cyl(p, 0, 0, .34, 0, 8, WOOD, rim(WOOD, WOOD[4], .8), (2,), 1); ibox(p, -.16, -.14, .16, .14, 8, 12, IRON[2], IRON[1], IRON[0]); ibox(p, -.44, -.17, .36, .17, 12, 16, lambda x, y: IRON[4], lambda a, b: IRON[2], lambda a, b: IRON[1]); p.outline(); return p
save('anvil', [anvil()])
def goods(k):                                                    # 창고의 살림 한 무더기
    p = House(40, 40, 20, 28)
    if k == 0:
        for z in range(3):
            for v in (-.3, 0, .3)[:3 - z]: q = v + z * .15; cyl_x(p, q, 3 + z * 6, 3.6)
    elif k == 1: [p.put(['.kkkk.', 'ksSSdk', 'kSSddk', '.kkkk.'], round(p.at(u, v, z)[0]) - 3, round(p.at(u, v, z)[1]) - 4, {'k': STONE[0], 's': STONE[4], 'S': STONE[3], 'd': STONE[2]}) for u, v, z in [(-.3, -.3, 0), (.2, -.3, 0), (-.3, .2, 0), (.3, .25, 0), (-.1, -.1, 4), (.2, .1, 4), (0, 0, 8)]]
    elif k in (2, 3):
        for u, v, z in [(-.3, -.3, 0), (.25, -.3, 0), (-.3, .2, 0), (.25, .25, 0), (0, 0, 6)]: bag(p, *p.at(u, v, z), k == 3)
    elif k in (4, 9, 11): crate(p, 0, 0, .44, 11, {4: ('#ff9a3e', '#e2701f'), 9: ('#eab469', '#b8763a'), 11: ('#f29a5a', '#a4522f')}[k])
    elif k in (5, 6, 7): cyl(p, 0, 0, .40, 0, 19, WOOD, rim(WOOD, {5: '#f2b632', 6: '#7a2f86', 7: '#ff9a3e'}[k], .74), (3, 14), 1, .12)
    elif k == 8: [cyl(p, 0, 0, .36, z * 5, z * 5 + 5, ['#a87424', '#c9973a', '#e6b94e', '#f2cf6a', '#fbe08c'], '#fbe08c') for z in range(3)]
    elif k == 10: ibox(p, -.42, -.36, .42, .36, 0, 13, lambda x, y: '#ffffff' if (x + y) % 4 else '#e6ddcc', lambda a, b: '#8d5a35' if abs(a - .5) < .05 else '#f3ecdf' if (int(a * 12) + int(b * 7)) % 3 else '#d8cfc0', lambda a, b: '#d8cfc0' if (int(a * 12) + int(b * 7)) % 3 else '#b9ad9c')
    p.outline(); return p
def cyl_x(p, v, z, r):
    for k in range(17):
        x0, y0 = p.at(-.5 + k / 16, v, z)
        for a in range(-4, 5):
            for b in range(-4, 5):
                if a * a * 1.2 + b * b <= r * r: p.set(round(x0 - a), round(y0 + a / 2 - b), ('#e8c48c' if a * a + b * b > 4 else '#b9824e') if k == 16 else pick(BARK, .5 + b * .11))
save('goods', [goods(k) for k in range(12)])
def roost():                                                     # 닭장 안: 횃대와 둥지 상자
    p = House(150, 120, 20, 46)
    for u in (0, 2.3, 4.6): p.post(u, 0, 0, 22, 3, 3)
    [p.line(p.at(-.1, 0, z)[0], p.at(-.1, 0, z)[1] + d, p.at(4.7, 0, z)[0], p.at(4.7, 0, z)[1] + d, WOOD[4 - d * 2]) for z in (19, 10) for d in (0, 1)]; p.outline(); return p
def nestbox():
    p = House(90, 74, 72, 22)
    for k in range(4): v = k * .95; ibox(p, -.4, v, .4, v + .85, 0, 8, lambda x, y: STRAW[3 if (x * 3 + y) % 5 else 1], WOOD[1], lambda a, b: WOOD[3] if b > .2 else WOOD[1])
    p.outline(); return p
save('roost', [roost()]); save('nestbox', [nestbox()])

# ---------- 단추 그림: 도끼, 곡괭이 ----------
def icons():
    P = {'k': INK, 's': '#c9d2dc', 'S': '#8b95a5', 'w': '#f6fafc', 'b': '#9a653c', 'B': '#6a4129', 'l': '#c98f56'}
    axe = Pic(16, 16, 8, 8); axe.put([
        '................', '....kkkk........', '...kwsSSkkk.....', '..kwssSSSblk....', '..kwssSSSbbk....', '..kwsssSblkk....', '..kwsskkbbk.....', '...kkkkblk......',
        '......kbbk......', '.....kblk.......', '....kbbk........', '....kblk........', '...kbbk.........', '...kBBk.........', '....kk..........', '................'], 1, 0, P)
    pk = Pic(16, 16, 8, 8); pk.put([
        '................', '...kkkkkkk......', '..kwwsssSSkk....', '...kkkssSSSSk...', '......kblSSSSk..', '......kbbkSSSSk.', '.....kblk.kSSSk.', '.....kbbk..kSSk.',
        '....kblk...kSSk.', '....kbbk....kSk.', '...kblk.....kSk.', '...kbbk......k..', '..kblk..........', '..kBBk..........', '...kk...........', '................'], 0, 0, P)
    cu = Pic(16, 16, 8, 8); cu.put(['................', '................', '.....kkkkk......', '...kkoOOoskk....', '..koOoogGoosk...', '..kOoooGgoossk..', '.koooogoooosSk..', '.kogGooooossSk..', '.koGgoooosssSk..', '..kooooossgSSk..', '..kssoossgGSk...', '...kkssssSkk....', '.....kkkkk......', '................', '................', '................'], 1, 0, {'k': INK, 'O': '#ffc08a', 'o': '#f08a45', 's': '#c65f2a', 'S': '#8f3f20', 'g': '#4fd0a5', 'G': '#2f9c86'})
    w = Pic(16, 16, 8, 8); w.put(['................', '..k..k...k......', '.kYkkYk.kYk.....', '.kyYkyYkyYk.....', '..kyYyYyYk......', '..kyYkYkYyk.....', '...kYyYyYk......', '...kywywyk......', '....kwwwk.......', '....krrrk.......', '....kwwwk.......', '...kwkwkwk......', '...kwkwkwk......', '...k.k.k.k......', '................', '................'], 2, 1, {'k': INK, 'y': '#fbe28a', 'Y': '#e9b93f', 'w': '#c9973a', 'r': '#d9573f'})
    egg = Pic(16, 16, 8, 8)
    for cx, cy, r in [(11, 6.5, 3.2), (5.8, 9.2, 4.1)]:
        one = Pic(16, 16, 8, 8)
        for y in range(16):
            for x in range(16):
                dx, dy = (x + .5 - cx) / r, (y + .5 - cy) / (r * (1.35 if y < cy else 1.0))
                if dx * dx + dy * dy < 1: one.set(x, y, pick(['#c99a72', '#e6bf98', '#f6dcbc', '#fff3e0'], .62 - dx * .34 - dy * .34))
        one.outline('#6a4129'); egg.merge(one)
    milk = Pic(16, 16, 8, 8); milk.put(['................', '......kkkk......', '......kbbk......', '......kkkk......', '......kwgk......', '.....kwwwgk.....', '....kwwwwwgk....', '....kwWWWwgk....', '....kWWWWWsk....', '....kWWWWWsk....', '....kWWWWWsk....', '....kWWWWWsk....', '....kWWWWWsk....', '....kkssssk.....', '.....kkkkk......', '................'], 0, 0, {'k': '#3f5a7a', 'b': '#5f8fc0', 'w': '#d6e8f4', 'g': '#a9c8de', 'W': '#ffffff', 's': '#d3dfe8'})
    ju = Pic(16, 16, 8, 8); ju.put(['..........gg....', '........g.gGg...', '.........gGg....', '...kkkkkkkkkk...', '...kwooooooWk...', '...kwOOOOOooWk..'[:16], '...kwOOOOOoak...', '...kwOOOOOoak...', '....kwOOOoak....', '....kwOOOoak....', '....kwOOOoak....', '....kwOOOoak....', '.....kooooak....', '.....kkkkkk.....', '................', '................'], 0, 0, {'k': '#6a3a22', 'w': '#ffe0b0', 'W': '#ffd9a0', 'o': '#f59a3a', 'O': '#ff8a28', 'a': '#d9671c', 'g': '#5f963c', 'G': '#8ab845'})
    pan = Pic(16, 16, 8, 8); pan.put(['................', '................', '............kk..', '...........kBbk.', '..........kBbk..', '...kkkkkkkBbk...', '..kSSSSSSSkk....', '.kSsddddddsk....', '.kSdwwwddddk....', '.kSdwyYwwddk....', '.kSdwYYwwddk....', '.kSsdwwwddsk....', '..kSsddddsk.....', '...kkkkkkk......', '................', '................'], 0, 0, {'k': INK, 'B': '#6a4129', 'b': '#9a653c', 'S': '#8b95a5', 's': '#5c6472', 'd': '#3d434f', 'w': '#fffaf0', 'y': '#ffd95a', 'Y': '#f5a623'})
    hoe = Pic(16, 16, 8, 8); hoe.put(['................', '....kkkkkk......', '...kwssssbk.....', '..kwsSkkkbbk....', '..kwsSk.kblk....', '..kwsSk.kbbk....', '..kwsk..kblk....', '...kk...kbbk....', '.......kblk.....', '.......kbbk.....', '.......kblk.....', '......kbbk......', '......kblk......', '......kBBk......', '.......kk.......', '................'], 1, 0, P)
    homi = Pic(16, 16, 8, 8); homi.put(['................', '....kkkk........', '...kwsssk.......', '..kwssSSSk......', '..kwsSkkSSk.....', '.kwssk..kSk.....', '.kwsk....kSk....', '.kssk....kSk....', '..kk....kSk.....', '.......kkk......', '......kblk......', '.....kbbk.......', '....kblk........', '....kBBk........', '.....kk.........', '................'], 1, 0, P)
    beer = Pic(16, 16, 8, 8); beer.put(['................', '...kkkkkkk......', '..kwwwwwwwk.....', '..kwWwwWwwkkk...', '..kYwYYwYYk..k..', '..kYyYYYyYk..k..', '..kYyYYYyOk..k..', '..kYyYYYyOk..k..', '..kYyYYYyOk..k..', '..kYyYYYyOkkk...', '..kYyYYYyOk.....', '..kOOOOOOOk.....', '...kkkkkkk......', '................', '................', '................'], 1, 1, {'k': INK, 'w': '#ffffff', 'W': '#e6e0d0', 'Y': '#ffc23a', 'y': '#ffe08a', 'O': '#d98a1c'})
    gr = Pic(16, 16, 8, 8); gr.put(['.......kk.......', '......kbk.gg....', '....kkkbkgGg....', '...kvvkvvkg.....', '..kvVvkvVvvk....', '..kvvvkvvvkvk...', '...kkvvvkkvVk...', '...kvVvkvvvk....', '...kvvkvVvk.....', '....kkkvvk......', '.....kvvk.......', '.....kVvk.......', '......kk........', '................', '................', '................'], 1, 1, {'k': '#3a1f55', 'v': '#8a4fb5', 'V': '#c08ae0', 'b': '#7a4c30', 'g': '#8ab845', 'G': '#5f963c'})
    gj = Pic(16, 16, 8, 8); gj.put(['................', '................', '...kkkkkkkkkk...', '...kwooooooWk...', '...kwOOOOOooWk..', '...kwOOOOOoak...', '...kwOOOOOoak...', '....kwOOOoak....', '....kwOOOoak....', '....kwOOOoak....', '....kwOOOoak....', '.....kooooak....', '.....kkkkkk.....', '................', '................', '................'], 0, 1, {'k': '#3a1f55', 'w': '#e6c8f6', 'W': '#d9b0f0', 'o': '#9a5cc8', 'O': '#8a4fb5', 'a': '#5f2f8a'})
    nail = Pic(16, 16, 8, 8)
    for x, y in ((3, 3), (9, 2), (6, 7)): nail.put(['kkkkk', 'kwsSk', '.ksk.', '.ksk.', '.ksk.', '.kSk.', '..k..'], x, y, P)
    flour = Pic(16, 16, 8, 8); flour.put(['................', '.....kkkk.......', '....kwWWwk......', '.....krrk.......', '....kwwwwk......', '...kwWWwwsk.....', '..kwWwwwwwsk....', '..kwWwyywwsk....', '..kwwyYyywsk....', '..kwwwyywwsk....', '..kwwwwwwssk....', '...kwwwwssk.....', '....kkkkkk......', '................', '................', '................'], 1, 1, {'k': '#5a4030', 'w': '#f3e6c8', 'W': '#fffaf0', 's': '#cdb68c', 'r': '#b4553c', 'y': '#d9a441', 'Y': '#f0cf6a'})
    wool = Pic(16, 16, 8, 8); wool.put(['................', '................', '.....kkkk.......', '...kkWWWWkkk....', '..kWWWwWWWWWk...', '.kWWwsWWWwWWWk..', '.kWWWWWWWswWWk..', '.kwWWsWWWWWWwsk.', '.kwWWWwWWsWWWsk.', '.kswWWWWWWwWwsk.', '..kswwWswWWwsk..', '...kksswwsskk...', '.....kkkkkk.....', '................', '................', '................'], 0, 0, {'k': '#6b5a50', 'W': '#ffffff', 'w': '#f1e9da', 's': '#cfc2ae'})
    rug = Pic(16, 16, 8, 8); rug.put(['................', '..kkkkkkkkkkk...', '.kawwaawwaawwk..', '.kwaawwaawwaak..', '.kwaawwaawwaak..', '.kawwaawwaawwk..', '.kkkkkkkkkkkkkk.', '.kabbaabbaabbok.', '.kbaabbaabbaaok.', '.kbaabbaabbaaok.', '.kabbaabbaabbok.', '.kkkkkkkkkkkkk..', '................', '................', '................', '................'], 0, 1, {'k': INK, 'a': '#e2573f', 'w': '#fff3dc', 'b': '#f2b632', 'o': '#a83a33'})
    cheese = Pic(16, 16, 8, 8); cheese.put(['................', '................', '.......kkkk.....', '.....kkYYYYkk...', '...kkYYYhYYyyk..', '..kYYYYYYYyyook.', '.kyyyyyyyyyoook.', '.kyyyyyyyyoooOk.', '.kyyhhyyyyoohOk.', '.kyyhhyyyyoooOk.', '.kyyyyyyhyoooOk.', '.koooooooooOOk..', '..kkkkkkkkkkk...', '................', '................', '................'], 0, 0, {'k': '#7a5520', 'Y': '#fff0ae', 'y': '#f7d566', 'o': '#e0aa3c', 'O': '#b98428', 'h': '#c99a2e'})
    meat = Pic(16, 16, 8, 8); meat.put(['................', '..........kk....', '.........kwwk...', '.........kwwwk..', '........kswkk...', '....kkkksskk....', '...kmMMmmsk.....', '..kmMmmmmmk.....', '.kmMmmfmmmk.....', '.kmmmffmmmk.....', '.kmmfmmmmdk.....', '.kdmmmmmdk......', '..kddmddk.......', '...kkkkk........', '................', '................'], 0, 0, {'k': INK, 'w': '#fff6e6', 's': '#e2cdb0', 'm': '#c4573f', 'M': '#e48a68', 'd': '#8f3730', 'f': '#f2c0a0'})
    we = Pic(16, 16, 8, 8)
    for cx, cy, r in [(11, 7, 3.3), (5.6, 7.4, 3.6), (8.4, 9, 3.6)]:
        one = Pic(16, 16, 8, 8)
        for y in range(16):
            for x in range(16):
                dx, dy = (x + .5 - cx) / r, (y + .5 - cy) / (r * (1.35 if y < cy else 1.0))
                if dx * dx + dy * dy < 1: one.set(x, y, '#8fae94' if h2(x, y, 9) < .08 else pick(['#8fa892', '#b4cdb0', '#d5e6c8', '#f2f8e4'], .62 - dx * .34 - dy * .34))
        one.outline('#4f5a3a'); we.merge(one)
    we.put(['y.Yy.yY.y.Yy', 'kyYyyYyyYyYk', '.kyyYyyYyyk.', '..kkkkkkkk..'], 2, 11, {'k': '#5a3a1e', 'y': '#d3a64c', 'Y': '#f7e4a0'})
    lv = Pic(16, 16, 8, 8); lv.put(['................', '.....rr.........', '....kwwk........', '...ywkwwk.......', '...ywwwwk...k...', '....rwwwwkkkwk..', '....kwwwwwwwwk..', '..kkkwwwwwwwkk..', '.kyYyYyYyYyYyYk.', '.kbybybybybybyk.', '.kybybybybybybk.', '.kbybybybybybyk.', '..kybybybybybk..', '...kkkkkkkkkk...', '................', '................'], 0, 0, {'k': INK, 'w': '#c47a3c', 'r': '#e5404b', 'y': '#e9c86e', 'Y': '#f7e4a0', 'b': '#b4843a'})
    st = Pic(16, 16, 8, 8); st.put(['................', '..y..Y..y..Y....', '.yYy.yY.Yy.yY...', '..yYy.yYy.Yy....', '...yYyYyYyY.....', '...kyYyYyYk.....', '....krrrrk......', '....krRRrk......', '...kyYyYyYk.....', '..kyYyYyYyYk....', '..kYyYyYyYyk....', '.kyYoYyYoYyYk...', '.kkykkykykkyk...', '................', '................', '................'], 1, 1, {'k': '#6a4a1e', 'y': '#e9c86e', 'Y': '#f7e4a0', 'o': '#b4843a', 'r': '#b4553c', 'R': '#d97a5c'})
    cb = Pic(16, 16, 8, 8); cb.put(['................', '.rr..........rr.', 'rRRr........rRRr', 'rRr...w..w...rRr', 'rrr...b..b...rrr', '.rrr.rrrrrr.rrr.', '..rrrRRRrrrrrr..', '...rRRrrrrrrd...', '...rRrrrrrrrd...', '..drrrrrrrrdd...', '.d.ddrrrrddd.d..', '.d.d.dddd.d..d..', 'd..d......d...d.', '................', '................', '................'], 0, 0, {'r': '#e2603a', 'R': '#ffa070', 'd': '#b8432a', 'w': '#fff6e6', 'b': '#241420'}); cb.outline('#6a2418')
    mk = Pic(16, 16, 8, 8); mk.put(['................', '....oooooo......', '...o......o.....', '...o......o.....', '....yyyyyy..oo..', '...yYYYyyyyoYo..', '..yYYYyyyyyyo...', '..yYYyyyyyyy....', '..yYyyyyyyyo....', '..yyyyyyyyoo.ww.', '...oyyyyyoowwwww', '....oooooo.bwwwb', '...........bbbbb', '............bbb.', '................', '................'], 0, 0, {'o': '#8a5f1c', 'y': '#e0ad3c', 'Y': '#ffe48a', 'w': '#fffdf2', 'b': '#9a653c'}); mk.outline('#4a3024')
    cl = Pic(16, 16, 8, 8)
    for x, y in ((1, 2), (7, 4), (3, 8)): cl.put(['..cccc..', '.cLCLCc.', 'cCLCLCLc', 'cLCLCLCc', '.cCLCLc.', '..cccc..'], x, y, {'c': '#a87c62', 'C': '#dcc0a0', 'L': '#fff0d8'})
    cl.outline('#5f4030')
    oc = Pic(16, 16, 8, 8); oc.put(['.....pppp.......', '....pPPppp......', '...pPPppppq.....', '...pPpppppq.....', '...pppppppq.....', '...pebppebq.....', '...pebppebq.....', '....ppppqq......', '.p.ppppppqq..p..', 'p..pppppppq...p.', 'pp.pp.pp.ppq.pp.', '.pppp.pp..pppp..', '....pp..pp......', '...pp....pp.....'], 0, 1, {'p': '#d4788a', 'P': '#f4b4bc', 'q': '#a04e64', 'b': '#241420', 'e': '#fff6e6'}); oc.outline('#5a2436')
    return [axe, pk, cu, w, egg, milk, ju, pan, hoe, homi, beer, gr, gj, nail, flour, cheese, meat, wool, rug, we, lv, st, cb, mk, cl, oc]
save('tools', icons())
# ---------- 뱃놀이: 돗자리와 도시락, 갈매기, 돌고래 ----------
def picnic(f):                                                  # f: 먹은 정도 0~3
    p = Pic(58, 40, 29, 24)
    for y in range(40):
        for x in range(58):
            a, b = (x + .5 - 29) / 27, (y + .5 - 24) / 13.5
            if abs(a) + abs(b) > 1: continue
            u, v = (a + b + 1) / 2, (b - a + 1) / 2; edge = min(u, v, 1 - u, 1 - v) < .07; k = (int(u * 7) + int(v * 7)) % 2
            p.set(x, y, '#fffaf0' if edge else '#e2573f' if k else '#f7e3d0')
    p.outline('#8c3a30')
    bk = Pic(58, 40, 29, 24); bk.put(['....kkkkkk....', '...kd....dk...', '..kd......dk..', '.kkkkkkkkkkkk.', 'kLlLlLlLlLlLlk', 'kdLdLdLdLdLdLk', 'kLdLdLdLdLdLdk', 'kdLdLdLdLdLdLk', '.kddddddddddk.', '..kkkkkkkkkk..'], 21, 6, {'k': '#5a3a1e', 'L': '#d8a765', 'l': '#f0cf94', 'd': '#a8713f'}); p.merge(bk)
    def plate(x, y): p.put(['..wwwwwww..', '.wwWWWWWww.', 'wwWWWWWWWww', '.wwwwwwwww.', '..sssssss..'], x, y, {'w': '#ffffff', 'W': '#eee6dc', 's': '#b7a79c'})
    plate(9, 19); plate(38, 19); plate(24, 25)
    br = ['.ooo.', 'oyYyo', 'oOOOo', '.ooo.']; C = {'o': '#9a5c2c', 'y': '#e9ad62', 'Y': '#f9dca0', 'O': '#d08f4c'}
    for q, (x, y) in enumerate([(9, 17), (15, 18), (12, 15)]):
        if q < 3 - f: p.put(br, x, y, C)
    ch = ['..yy..', '.yYYyy', 'yyyyyo', 'oooooo']; D = {'y': '#f0c95a', 'Y': '#fdeaa2', 'o': '#c9973a'}
    for q, (x, y) in enumerate([(39, 17), (44, 18), (42, 15)]):
        if q < 3 - f: p.put(ch, x, y, D)
    if f < 3: p.put(['..ooooo..o', '.oBBBBBooo', 'obBkBBBBoo', '.obbbbbo.o', '..ooooo...'] if f < 2 else ['.........o', '.ok.w.w.oo', 'okwwwwwwoo', '.ok.w.w..o', '..........'], 24, 23, {'o': '#8a5230', 'B': '#d89a5a', 'b': '#f0c890', 'k': '#3a2418', 'w': '#efe6d8'})
    for x, y in ((22, 20), (35, 23), (31, 18)): p.put(['kkkk.', 'kyyko', 'kyykk', 'kkkk.'], x, y, {'k': '#8a5a34', 'y': '#ffb24a', 'o': '#8a5a34'})
    return p
save('picnic', [picnic(f) for f in range(4)])
def gull(f):
    p = Pic(17, 11, 8, 6); C = {'w': '#ffffff', 'g': '#aab6c4', 'k': '#3a4250', 'y': '#f0a63a'}
    p.put([['k...............k', '.gw...........wg.', '..wgw.......wgw..', '...wwwwwwwwwww...', '......wwwww.y....', '.......www.......'], ['.................', '......wwwww.y....', '...wwwwwwwwwww...', '..wgw..www..wgw..', '.gw...........wg.', 'k...............k']][f], 0, 1 if f == 0 else 3, C); return p
save('gull', [gull(0), gull(1)])
def dolphin():
    p = Pic(30, 18, 15, 9); p.put(['.............oo...............', '............oBo...............', '.........oooBBoooo............', '......oobBBBBBBBBBoo..........', '....oobBBBBBBBBBBBBBoo........', '..oobBBBBBBBBBBBBBkBBBoo......', '.obBBBBBwwwwwwwwwBBBBBBboooo..', 'oBBBBowwwwwwwwwwwwwwwwwwBBBbo.', 'oBBoo.oooowwwwwwwwwwwwwoooooo.', 'oBBBo.....ooBooooooooooo......', '.oBBo......oBBo...............', '..ooo.......ooo...............'], 0, 2, {'o': '#35556f', 'B': '#5c7f9f', 'b': '#8fb0c8', 'w': '#e6f0f6', 'k': '#1d2733'}); return p
save('dolphin', [dolphin()])
# ---------- 쉬는 날: 원두막과 텃밭, 솥뚜껑 파전, 게, 저마다의 놀이 ----------
AE, AZ, AT = 1.62, 35, 63                                      # 처마 반폭, 처마 높이, 꼭대기
def arbor(stage):
    p = House(118, 112, 59, 82); D, R = 8, 1.14                # 마루 높이, 오른쪽 끝. 그 오른쪽은 파를 심은 텃밭이에요
    def soil(a, b): return pick(DIRT2, .55 + (h2(int(a * 30), int(b * 9), 4) - .5) * .5 - (.2 if int(b * 9) % 3 == 0 else 0))
    p.face((R + .04, 1.42, 0), (R + .04, -1.42, 0), (1.56, 1.42, 0), soil)
    for u, v in [(-1.3, -1.3), (1.04, -1.3)]: p.post(u, v, 0, AZ + 4 if stage else 12, 4, 3)
    p.post(-1.3, 1.3, 0, AZ if stage else 12, 4, 3)
    if stage:
        p.face((-1.42, 1.42, 0), (R, 1.42, 0), (-1.42, 1.42, D), lambda a, b: '#3a2a2e' if b < .62 and int(a * 41) % 14 > 2 else pick(WOOD, .50 if b > .62 else .34))
        p.face((R, 1.42, 0), (R, -1.42, 0), (R, 1.42, D), lambda a, b: '#2c2026' if b < .62 and int(a * 45) % 15 > 2 else pick(WOOD, .30 if b > .62 else .2))
        p.poly(p.pts([(-1.42, -1.42, D), (R, -1.42, D), (R, 1.42, D), (-1.42, 1.42, D)]), lambda x, y: pick(WOOD, (.72 if (x + 2 * y) % 10 > 1 else .44) + (h2((x + 2 * y) // 10, 3, 5) - .5) * .16))
        if stage == 1:
            for a, b in [((-1.3, 1.3), (1.04, 1.3)), ((1.04, 1.3), (1.04, -1.3)), ((-1.3, -1.3), (1.04, -1.3)), ((-1.3, 1.3), (-1.3, -1.3))]: A, B = p.at(*a, AZ), p.at(*b, AZ); p.line(*A, *B, WOOD[3]); p.line(A[0], A[1] + 1, B[0], B[1] + 1, WOOD[1])
            p.post(1.04, 1.3, 0, AZ, 4, 3)
            for u, v in [(-1.3, 1.3), (1.04, 1.3), (1.04, -1.3)]: A, B = p.at(u, v, AZ), p.at(-.12, 0, AT - 6); p.line(*A, *B, WOOD[3]); p.line(A[0] + 1, A[1], B[0] + 1, B[1], WOOD[1])
        else:                                                   # 왕골 돗자리와 낮은 뒤쪽 난간
            p.poly(p.pts([(-.95, -.95, D), (.75, -.95, D), (.75, .95, D), (-.95, .95, D)]), lambda x, y: '#e9d394' if (x // 2 + y) % 3 else '#cdb26c')
            for a, b in [((-.95, -.95), (.75, -.95)), ((.75, -.95), (.75, .95)), ((.75, .95), (-.95, .95)), ((-.95, .95), (-.95, -.95))]: p.line(*p.at(*a, D), *p.at(*b, D), '#a8563e')
            for z in (15, 20):
                for a, b in [((-1.3, -1.3), (1.04, -1.3)), ((-1.3, -1.3), (-1.3, 1.3))]: A, B = p.at(*a, z), p.at(*b, z); p.line(*A, *B, WOOD[3]); p.line(A[0], A[1] + 1, B[0], B[1] + 1, WOOD[1])
    else:
        p.post(1.04, 1.3, 0, 12, 4, 3)
        for z in (0, 4): x, y = p.at(-.2, .1, z); p.put(['.bbbbbbbbbbbbbb.', 'bLLLLLLLLLLLLLLb', 'bllllllllllllllb', '.bbbbbbbbbbbbbb.'], round(x) - 8 + z, round(y) - 2, {'b': WOOD[0], 'L': WOOD[4], 'l': WOOD[2]})
    if stage == 2:                                              # 파: 곧은 대 끝이 살짝 휘어요
        for k in range(11):
            x, y = map(round, p.at(1.25 + (k % 2) * .16, 1.28 - k * .255, 0)); h = 7 + int(h2(k, 2, 8) * 4)
            for z in range(h): p.set(x, y - z, '#f4f7e4' if z < 2 else ['#3f8a4a', '#58a954'][z % 2])
            p.set(x + 1, y - h + 1, '#7cc768'); p.set(x + 2, y - h, '#7cc768'); p.set(x - 1, y - h + 2, '#58a954'); p.set(x - 1, y - h, '#8fd67a')
    p.outline(); return p
DIRT2 = ['#4f3428', '#6b4836', '#83593f', '#9b6e4c']
def arbortop():                                                 # 앞 기둥과 이엉 지붕. 사람이 앉으면 옅어져요
    p = House(118, 112, 59, 82); p.post(1.04, 1.3, 8, AZ + 3, 4, 3); ap = p.at(-.06, 0, AT)
    def slope(A, B, tone, seed):
        mx, my = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2; U, V = (B[0] - A[0], B[1] - A[1]), (ap[0] - mx, ap[1] - my); det = U[0] * V[1] - U[1] * V[0]; T = thatch(60, seed, tone, 6)
        for y in range(p.h):
            for x in range(p.w):
                px, py = x + .5 - mx, y + .5 - my; a, b = (px * V[1] - py * V[0]) / det, (U[0] * py - U[1] * px) / det
                if 0 <= b < 1 and abs(a) <= (1 - b) / 2 + .012: p.set(x, y, T(a + .5, b))
    L, C, Rr = p.at(-AE, AE, AZ), p.at(AE, AE, AZ), p.at(AE, -AE, AZ)
    for A, B, c in [(L, C, 1), (C, Rr, 0)]:
        for x in range(round(A[0]), round(B[0]) + 1):
            y = A[1] + (B[1] - A[1]) * (x - A[0]) / (B[0] - A[0])
            for k in range(3 + int(h2(x, 1, 9) * 3)): p.set(x, round(y) + k - 1, STRAW[1 if k < 3 and c else 0])
    slope(L, C, .02, 6); slope(C, Rr, -.2, 8)
    for k in range(40): x, y = ap[0] + (C[0] - ap[0]) * k / 40, ap[1] + (C[1] - ap[1]) * k / 40; p.set(round(x), round(y), STRAW[4]); p.set(round(x) + 1, round(y), STRAW[2])
    x, y = round(ap[0]), round(ap[1]); p.put(['...yy...', '..yYYy..', '.yYYYYo.', '.rrrrrr.', 'yYyYyYyo', 'yyYyyYyo'], x - 4, y - 5, {'y': STRAW[3], 'Y': STRAW[4], 'o': STRAW[1], 'r': '#a8563e'}); p.outline(); return p
def whole(): p = arbor(2); p.merge(arbortop()); return p
save('arbor', [arbor(0), arbor(1), arbor(2), whole()]); save('arbortop', [arbortop()])
def rest():                                                     # 마루 한가운데 놓이는 것들. 28x20, 바닥 가운데가 기준
    K = {'k': '#3a2a2e', 'c': '#b0673f', 'C': '#8a4a30', 'l': '#d08a58', 'i': '#2b2e38', 'I': '#4a5060', 'f': '#ff9a3a', 'F': '#ffe27a', 'w': '#ffffff', 'W': '#e6ddd0', 's': '#b7a79c'}; out = []
    def oval(p, cx, cy, rx, ry, fn):
        for y in range(p.h):
            for x in range(p.w):
                a, b = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                if a * a + b * b < 1: p.set(x, y, fn(x, y, a, b) if callable(fn) else fn)
    def cake(p, cx, cy, rx, ry, done):                            # 파전: 반죽 위에 가지런한 파와 게살
        oval(p, cx, cy, rx, ry, lambda x, y, a, b: ('#b8702c' if done else '#e8d9a4') if a * a + b * b > .72 else '#4f9a48' if (x - int(cx)) % 4 == 0 else '#7cc05c' if (x - int(cx)) % 4 == 1 and done < 2 else '#e8674a' if h2(x, y, 3) > .9 else ('#f0b94e' if h2(x, y, 7) > .35 else '#d9923a') if done else '#f6ecc4')
    def stove(top):
        p = Pic(28, 20, 14, 15); p.put(['..CcccccccccC..', '..CclccccclcC..', '..CckfFfFfkcC..', '...CkFfFfFkC...', '...CCcccccCC...'], 7, 12, K); oval(p, 14, 9, 12.5, 5.6, '#1d1f28'); oval(p, 14, 8.3, 12, 5, '#565d6e'); oval(p, 14, 8.3, 10.6, 4.2, '#343844')
        if top == 1: oval(p, 14, 8.3, 9.5, 3.7, '#f6ecc4')
        if top > 1: cake(p, 14, 8.3, 9.6, 3.8, top - 2)
        p.outline('#1d1a24'); return p
    def plate(n, half=False):
        p = Pic(28, 20, 14, 15); oval(p, 14, 14, 11.5, 4.6, K['s']); oval(p, 14, 13, 11.5, 4.6, '#ffffff'); oval(p, 14, 13.2, 9, 3.2, K['W'])
        for k in range(n): cake(p, 14, 12 - k * 2, 8.5, 3.3, 1)
        if half:
            for (x, y) in list(p.d):
                if x > 14 and y < 12 + (x - 14) * .1 and p.d[x, y] not in (rgb('#ffffff'), rgb(K['W'])): p.set(x, y, '#ffffff' if y > 10 else None); (y <= 9 and p.d.pop((x, y), None))
        p.outline('#6b5a52'); return p
    def crumbs(): p = plate(0); [p.set(x, y, c) for x, y, c in [(11, 13, '#d9923a'), (15, 12, '#4f9a48'), (17, 14, '#f0b94e'), (12, 14, '#4f9a48')]]; return p
    def punch(n):
        p = Pic(28, 20, 14, 15); oval(p, 14, 14, 10.5, 5, '#8fb4c4'); oval(p, 14, 11, 11, 4.6, '#dff3fa'); oval(p, 14, 11.3, 9.4, 3.5, ['#c8e6f0', '#f6a6b4', '#f48ba0'][n])
        for k in range([0, 4, 9][n]): x, y = 7 + int(h2(k, 1, 5) * 13), 9 + int(h2(k, 2, 5) * 4); p.put(['rR', 'rr'], x, y, {'r': '#d93a50', 'R': '#ff8a96'})
        if n: p.put(['g.g', '.g.'], 13, 8, {'g': '#5fae4a'}); p.put(['ii', 'ii'], 17, 10, {'i': '#f4fcff'})
        p.outline('#3f6a7c'); return p
    def kettle(tilt):
        p = Pic(28, 20, 14, 15); rows = ['.....oooo......', '....o....o.....', '...o......o....', '...o.yyyy.o.oo.', '....yYYYyy.oYo.', '...yYYYyyyoYy..', '..yYYyyyyyyy...', '..yYyyyyyyo....', '..yyyyyyyyo....', '...oyyyyoo.....', '....oooo.......']
        p.put(rows, 6, 4, {'o': '#8a5f1c', 'y': '#e0ad3c', 'Y': '#ffe48a'})
        if tilt: q = Pic(28, 20, 14, 15); [q.set(x, y + round((x - 12) * .55) - 2, c) for (x, y), c in p.d.items()]; p = q; [p.set(21, y, '#fffdf2') for y in range(11, 17)]
        p.outline('#5a3a1a'); return p
    def bowl(c): p = Pic(28, 20, 14, 15); oval(p, 14, 14.5, 4.5, 2.6, '#8a5a3a'); oval(p, 14, 13, 4.8, 2.2, '#c08a5a'); oval(p, 14, 13.1, 3.7, 1.5, c); p.outline('#4a3024'); return p
    def fly(k): p = Pic(28, 20, 14, 10); cake(p, 14, 10, 9.6, [3.8, 1.6, 3.8][k], [0, 1, 1][k]); p.outline('#8a5a2c'); return p
    def snack(): p = plate(0); [p.put(r, x, y, {'o': '#ff8a28', 'O': '#d9671c', 'g': '#5f963c', 'r': '#d93a50', 'R': '#ff8a96'}) for r, x, y in [(['ooOg', 'oOg.'], 7, 10), (['ooOg', 'oOg.'], 10, 12), (['rR', 'rr'], 16, 10), (['rR', 'rr'], 18, 12), (['rR', 'rr'], 14, 13)]]; return p
    return [stove(k) for k in range(4)] + [plate(0), plate(1), plate(2), plate(1, True), crumbs()] + [punch(2), punch(1), punch(0), kettle(0), kettle(1), bowl('#fffdf2'), bowl('#6b4430'), fly(0), fly(1), fly(2), snack(), bowl('#f48ba0')]
save('rest', rest())
def crab(f):
    C = {'k': '#6a2418', 'r': '#e2603a', 'R': '#ff9a68', 'd': '#b8432a', 'w': '#fff6e6', 'b': '#241420'}; p = Pic(16, 12, 8, 9)
    p.put([['................', '.rr..........rr.', 'rRr...w..w...rRr', 'rr....b..b....rr', '.rr..rrrrrr..rr.', '..rrrRRrrrrrrr..', '....rRrrrrrd....', '...drrrrrrdd....', '..d.d.dddd.d.d..', '.d..d......d..d.'],
           ['................', '.rr..........rr.', 'rRr...w..w...rRr', 'rr....b..b....rr', '.rr..rrrrrr..rr.', '..rrrRRrrrrrrr..', '....rRrrrrrd....', '...drrrrrrdd....', '...dd.dddd.dd...', '..d..d....d..d..'],
           ['rr............rr', 'rRr...w..w...rRr', '.rr...b..b...rr.', '..r..........r..', '..rr.rrrrrr.rr..', '...rrRRrrrrrr...', '....rRrrrrrd....', '...drrrrrrdd....', '..d.d.dddd.d.d..', '.d..d......d..d.']][f], 0, 1, C); p.outline('#6a2418'); return p
save('crab', [crab(k) for k in range(3)])
MUD = {'s': '#b9935e', 'd': '#8a6a42', 'D': '#5f4630', 'w': '#eafaff', 'W': '#a8dcec', 'c': '#a87c62', 'C': '#dcc0a0', 'L': '#fff0d8', 'p': '#c06a7c', 'P': '#e79aa6', 'q': '#94485c', 'b': '#241420', 'e': '#fff6e6'}
def mud(R): p = Pic(16, 16, 8, 13); p.put(R, 0, 16 - len(R), MUD); return p
save('clam', [mud(R) for R in (
    ['......cccc......', '.....cCLCLc.....', '....cLCLCLCc....', '...sdcCLCLcds...', '..s.sddDDdds.s..', '....s.ssss.s....'],
    ['......w..w......', '.......ww.......', '.......Ww.......', '.......wW.......', '.......ww.......', '......cccc......', '.....cCLCLc.....', '...sdccCLccds...', '..s.sddDDdds.s..', '....s.ssss.s....'],
    ['.....w....w.....', '...w........w...', '................', '....W..ww..W....', '......cccc......', '.....cCLCLc.....', '...sdccCLccds...', '..s.sddDDdds.s..', '....s.ssss.s....'],
    ['......cccc......', '.....cCLCLc.....', '....cCLCLCLc....', '....cLCLCLCc....', '.....cCLCLc.....', '......cccc......', '................', '..s.sddDDdds.s..', '.s..s.dddd.s..s.'])])
save('octo', [mud(R) for R in (
    ['......pPpp......', '.....pPPppp.....', '.....pebpebq....', '...sdpppppqds...', '..s.sddDDdds.s..', '....s.ssss.s....'],
    ['......pPPp......', '.....pPPppp.....', '.....pPppppq....', '.p...ebpebpq....', '..p..pppppqq..p.', '..pp.pppppq..pp.', '...pppqppqpppp..', '..s.sddDDddsqs..', '....s.ssss.s....'],
    ['......pPPp......', '.....pPPppp.....', '.....pPppppq..p.', '.....ebpebpq.pp.', '.p...pppppqq.p..', '.pp..pppppq.pp..', '..ppppqppqppp...', '..sqsddDDdds.s..', '....s.ssss.s....'],
    ['......pPPp......', '.....pPPppp.....', '.....pPppppq....', '.....ebpebpq....', '.p...pppppqq..p.', '.pp.pppppppq.pp.', '..pppqppqpppp...', '...p.p..p..p....', '..p..pp.pp..p...', '..s.sddDDdds.s..', '....s.ssss.s....'])])
def hobby():                                                    # 조개, 나무 새 조각, 피리, 연잎 우산, 음표 둘
    out = []
    for rows in (['....pp......', '...pPPp.....', '..pPwPPp.pp.', '..PwPwPppYYp', '..pPwPPpYwYp', '...pppp.pYp.'], ['.......bb...', '......bllo..', 'bb...blll...', 'bllbbllll...', '.bllllLlb...', '..bbllbb....', '....o.o.....'], ['..........ll', '........llb.', '......llb...', '....lkb.....', '..llb.......', 'llb.........']):
        p = Pic(20, 14, 10, 11); p.put(rows, 4, 6, {'p': '#d98a9a', 'P': '#ffc9cf', 'w': '#fff4f0', 'Y': '#ffe0a0', 'b': '#8a5a34', 'l': '#d8a765', 'L': '#f0cf94', 'o': '#e89a3a', 'k': '#3a2418'}); p.outline('#5a3a2a'); out.append(p)
    p = Pic(20, 14, 10, 11); p.put(['.......gg...........', '....ggGGGGgg........', '..ggGGGLGGGGgg......', '.gGGGLGGLGGGGGg.....', 'gGLGGGGGGGGLGGGg....', 'gggGGGggggGGGggg....', '...ggg....ggg.......'], 2, 0, {'g': '#3f7d3a', 'G': '#6fb24a', 'L': '#a5d86a'}); p.put(['d', 'd', 'd', 'd', 'd', 'd', 'd'], 10, 6, {'d': '#4f8a3c'}); out.append(p)
    for rows in (['..kk', '..kwk'[:4], '..k.', 'kkk.', 'kkk.'], ['.kkkkk', '.k...k', '.k...k', 'kk..kk', 'kk..kk']): p = Pic(20, 14, 10, 11); p.put(rows, 7, 5, {'k': '#3a4a6a', 'w': '#3a4a6a'}); out.append(p)
    return out
save('hobby', hobby())
json.dump(META, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1); print({k: (v['w'], v['h'], v['n']) for k, v in META.items()})
