#!/usr/bin/env python3
"""새 판의 앱 그림(new/icon/*.png)을 그린다.  python3 tools/draw_icon.py
128칸에 그려 네 배로 키운다. 휴대폰이 둥글게 잘라도 되도록 섬은 가운데 원 안에 둔다. (Pillow 필요)"""
import math, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'icon'); S = 128
SEA, GLINT, SHOAL, FOAM = '#3c93c4', '#5aabd6', '#63c3d6', '#e8f7f4'
SAND, WET, GRASS = ['#e2c183', '#efd79c', '#f6e5b4'], '#c9a368', ['#5d9f42', '#76b34a', '#8cc455']

def rgb(c): return tuple(int(c[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
def h2(x, y, s=0):
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535
def noise(x, y, s=0):
    i, j = math.floor(x), math.floor(y); a, b = x - i, y - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b

def main():
    im = Image.new('RGBA', (S, S), rgb(SEA))
    for y in range(S):
        for x in range(S):
            if h2(x // 5, y, 4) > .975: im.putpixel((x, y), rgb(GLINT))
            dx, dy = (x - 64) / 50, (y - 84) / 27; a = math.atan2(dy, dx); d = math.hypot(dx, dy) + (noise(math.cos(a) * 2.4 + 9, math.sin(a) * 2.4 + 9, 2) - .5) * .22
            c = None
            if d < 1.26: c = SHOAL
            if d < 1.12: c = FOAM
            if d < 1.06: c = WET
            if d < 1: c = SAND[min(2, int(noise(x / 3, y / 2, 5) * 3))]
            if d < .78: c = GRASS[min(2, int(noise(x / 4, y / 2.5, 6) * 3))]
            if c: im.putpixel((x, y), rgb(c))
    def put(name, fr, x, y, w, ax, ay):
        q = Image.open(os.path.join(HERE, 'art', name + '.png')).convert('RGBA'); q = q.crop((fr * w, 0, fr * w + w, q.height)); im.alpha_composite(q, (x - ax, y - ay))
    put('pine', 0, 30, 76, 31, 15, 51); put('tree', 0, 94, 78, 42, 21, 53); put('hut', 3, 61, 84, 78, 39, 68); put('bush', 1, 98, 92, 28, 14, 17)
    im = im.convert('RGB'); os.makedirs(OUT, exist_ok=True); big = im.resize((S * 4, S * 4), Image.NEAREST); big.save(os.path.join(OUT, '512.png'), optimize=True)
    for z in (192, 180): big.resize((z, z), Image.LANCZOS).save(os.path.join(OUT, f'{z}.png'), optimize=True)
if __name__ == '__main__': main()
