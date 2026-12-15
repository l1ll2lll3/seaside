"""Read a sprite sheet straight out of the game file: sheet('pfront') -> (w, h, n, pixel rows)."""
import re, base64, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import png
GAME = os.path.join(os.path.dirname(__file__), '..', '바닷가 섬.html')
def sheet(name, game=GAME):
    s = open(game, encoding='utf-8').read()
    m = re.search(r"\b" + name + r"\s*[:=]\s*\{\s*w: (\d+), h: (\d+), n: (\d+), ax: (-?\d+), ay: (-?\d+), src: '([A-Za-z0-9+/=]+)'", s)
    fw, fh, n, ax, ay, b = int(m[1]), int(m[2]), int(m[3]), int(m[4]), int(m[5]), m[6]
    w, h, px = png.read(base64.b64decode(b))
    return dict(w=fw, h=fh, n=n, ax=ax, ay=ay, frame=lambda fr: [row[fr * fw:(fr + 1) * fw] for row in px])
