#!/usr/bin/env python3
"""개선판 게임 파일에서 새 판이 쓰는 그림만 골라 src/assets.js로 뽑는다.  python3 tools/make_assets.py"""
import re, json, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', '개선', '바닷가 섬.html')
WANT = '''tiles sea tree pine bigpine hut pebble crop stump rock bush fire items pfront pback vfront vback store lamp pier mill sails
pchop pchopb pmine pmineb pfish pfishb pbuild pbuildb ptill ptillb vchop vchopb vmine vmineb vfish vfishb vbuild vbuildb'''.split()
text = open(SRC, encoding='utf-8').read()
out = {}
for m in re.finditer(r"(?:^  |^ISO\.)(\w+)(?:: | = )\{ w: (\d+), h: (\d+), n: (\d+), ax: (\d+), ay: (\d+), src: '([^']+)' \}", text, re.M):
    k, w, h, n, ax, ay, b = m.groups()
    if k in WANT: out[k] = dict(w=int(w), h=int(h), n=int(n), ax=int(ax), ay=int(ay), src=b)
missing = [k for k in WANT if k not in out]
if missing: raise SystemExit('없는 그림: ' + ' '.join(missing))
with open(os.path.join(HERE, '..', 'src', 'assets.js'), 'w', encoding='utf-8') as f:
    f.write('// tools/make_assets.py가 만든 파일이에요. 직접 고치지 마세요.\nwindow.ART = {\n' + ',\n'.join(f'{k}: {json.dumps(out[k])}' for k in WANT) + '\n};\n')
print(len(out), 'sheets')
