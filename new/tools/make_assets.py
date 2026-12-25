#!/usr/bin/env python3
"""새 판이 쓰는 그림을 src/assets.js로 묶는다.  python3 tools/draw_art.py && python3 tools/make_assets.py
사람·풍차·모닥불·등불·물건 그림은 개선판 게임 파일에서, 나머지는 draw_art.py가 그린 tools/art/에서 가져온다."""
import re, json, os, base64
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'play', 'index.html')
WANT = '''fire items pfront pback vfront vback lamp mill sails
pchop pchopb pmine pmineb pfish pfishb pbuild pbuildb ptill ptillb vchop vchopb vmine vmineb vfish vfishb vbuild vbuildb'''.split()
text = open(SRC, encoding='utf-8').read()
out = {}
for m in re.finditer(r"(?:^  |^ISO\.)(\w+)(?:: | = )\{ w: (\d+), h: (\d+), n: (\d+), ax: (\d+), ay: (\d+), src: '([^']+)' \}", text, re.M):
    k, w, h, n, ax, ay, b = m.groups()
    if k in WANT: out[k] = dict(w=int(w), h=int(h), n=int(n), ax=int(ax), ay=int(ay), src=b)
missing = [k for k in WANT if k not in out]
if missing: raise SystemExit('없는 그림: ' + ' '.join(missing))
ART = os.path.join(HERE, 'art')
for k, S in json.load(open(os.path.join(ART, 'meta.json'))).items(): out[k] = dict(S, src=base64.b64encode(open(os.path.join(ART, k + '.png'), 'rb').read()).decode())
with open(os.path.join(HERE, '..', 'src', 'assets.js'), 'w', encoding='utf-8') as f:
    f.write('// tools/make_assets.py가 만든 파일이에요. 직접 고치지 마세요.\nwindow.ART = {\n' + ',\n'.join(f'{k}: {json.dumps(out[k])}' for k in out) + '\n};\n')
print(len(out), 'sheets')
