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
                if 0 <= a < 1 and 0 <= b < 1: s.set(x, y, fn(a, b))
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
save('crop', [crop(0), crop(1), crop(2), plot()])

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

def reed(seed):                                                # 갈대: 키 큰 줄기와 부들
    p = Pic(30, 42, 15, 37); rnd = random.Random(seed)
    for k in range(15):
        x0 = 15 + (k - 7) * 1.5 + rnd.uniform(-.6, .6); lean = rnd.uniform(-3.5, 3.5) + (k - 7) * .35; h = rnd.uniform(20, 34) - abs(k - 7) * .9; yb = 37 + (2 if k % 3 == 0 else 0) - abs(k - 7) * .25; c = [['#4c6b32', '#6f8f3f'], ['#6f8f3f', '#9cb552'], ['#8aa348', '#c3cf6d']][k % 3]
        for d in range(int(h)):
            t = d / h; x = x0 + lean * t * t; p.set(round(x), round(yb - d), c[1] if t > .45 else c[0])
        if k % 3 == 1:
            x, y = round(x0 + lean), round(yb - h)
            for d in range(6): p.set(x, y - d + 2, '#7a4a28'); p.set(x + 1, y - d + 2, '#5a321f')
            p.set(x, y - 4, '#c3cf6d')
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

# ---------- 단추 그림: 도끼, 곡괭이 ----------
def icons():
    P = {'k': INK, 's': '#c9d2dc', 'S': '#8b95a5', 'w': '#f6fafc', 'b': '#9a653c', 'B': '#6a4129', 'l': '#c98f56'}
    axe = Pic(16, 16, 8, 8); axe.put([
        '................', '....kkkk........', '...kwsSSkkk.....', '..kwssSSSblk....', '..kwssSSSbbk....', '..kwsssSblkk....', '..kwsskkbbk.....', '...kkkkblk......',
        '......kbbk......', '.....kblk.......', '....kbbk........', '....kblk........', '...kbbk.........', '...kBBk.........', '....kk..........', '................'], 1, 0, P)
    pk = Pic(16, 16, 8, 8); pk.put([
        '................', '...kkkkkkk......', '..kwwsssSSkk....', '...kkkssSSSSk...', '......kblSSSSk..', '......kbbkSSSSk.', '.....kblk.kSSSk.', '.....kbbk..kSSk.',
        '....kblk...kSSk.', '....kbbk....kSk.', '...kblk.....kSk.', '...kbbk......k..', '..kblk..........', '..kBBk..........', '...kk...........', '................'], 0, 0, P)
    return [axe, pk]
save('tools', icons())
json.dump(META, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1); print({k: (v['w'], v['h'], v['n']) for k, v in META.items()})
