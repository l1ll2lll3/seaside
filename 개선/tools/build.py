"""Build the work-pose sheets and the sea tile with Aseprite and put them into the game.

  python3 build.py            draw any missing ase/*.aseprite (poses.lua), export each to sheets/*.png,
                              put the sheets into ../바닷가 섬.html and write sheets/preview.html
  python3 build.py --redraw   draw every ase/*.aseprite again from poses.lua (hand edits in them are lost)
  python3 build.py --no-inject  everything but changing the game file

To touch up a pose by hand: open ase/<name>.aseprite in Aseprite, edit, save, then run python3 build.py.
"""
import os, sys, re, base64, subprocess, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import png
from sheets import sheet, GAME

ASE = shutil.which('aseprite') or '/Applications/Aseprite.app/Contents/MacOS/aseprite'
# sheet name -> frames: the player's 5 poses; the villagers' 5 poses x 4 looks
SHEETS = {**{n: 5 for n in ['pchop', 'pchopb', 'pmine', 'pmineb', 'ptill', 'ptillb', 'pfish', 'pfishb', 'psaw', 'psawb', 'psplit', 'psplitb', 'pbuild', 'pbuildb', 'pwine', 'pwineb']},
          **{n: 20 for n in ['vchop', 'vchopb', 'vmine', 'vmineb', 'vfish', 'vfishb', 'vsaw', 'vsawb', 'vsplit', 'vsplitb', 'vbuild', 'vbuildb']}}
CW, CH, AX, AY = 28, 34, 13, 32
# sheets of another size: name -> (w, h, n, ax, ay)
SIZE = {'sea': (32, 16, 2, 16, 8)}
SHEETS['sea'] = 2

def run(args):
    r = subprocess.run([ASE, '-b'] + args, capture_output=True, text=True)
    if r.returncode or 'error' in (r.stdout + r.stderr).lower():
        sys.exit('aseprite failed:\n' + r.stdout + r.stderr)
    return r.stdout.strip()

def base_frames():
    """the game's own walking frames, which the poses take their head, body and legs from"""
    os.makedirs(os.path.join(HERE, 'base'), exist_ok=True)
    for name in ('pfront', 'pback', 'vfront', 'vback', 'water'):
        out = os.path.join(HERE, 'base', name + '.png')
        if os.path.exists(out): continue
        S = sheet(name); fs = [S['frame'](k) for k in range(S['n'])]
        png.write(out, S['w'] * S['n'], S['h'], [sum((f[y] for f in fs), []) for y in range(S['h'])])

def main():
    redraw, inject = '--redraw' in sys.argv, '--no-inject' not in sys.argv
    base_frames()
    os.makedirs(os.path.join(HERE, 'ase'), exist_ok=True); os.makedirs(os.path.join(HERE, 'sheets'), exist_ok=True)
    for script in ('poses.lua', 'water.lua'):
        print(run(['--script-param', 'dir=' + HERE, '--script-param', 'force=' + ('1' if redraw else '0'), '--script', os.path.join(HERE, script)]))
    made = {}
    for name, n in SHEETS.items():
        src, out = os.path.join(HERE, 'ase', name + '.aseprite'), os.path.join(HERE, 'sheets', name + '.png')
        run([src, '--sheet', out, '--sheet-type', 'horizontal', '--data', os.devnull])
        w, h, _ = png.read(out)
        fw, fh = SIZE.get(name, (CW, CH))[:2]
        assert (w, h) == (fw * n, fh), (name, w, h, 'this sheet must stay %d frames of %dx%d' % (n, fw, fh))
        made[name] = open(out, 'rb').read()
    with open(os.path.join(HERE, 'sheets', 'preview.html'), 'w') as f:
        f.write('<!doctype html><style>body{margin:0;background:#6a9a4a;font:13px sans-serif;color:#fff}'
                'img{image-rendering:pixelated;display:block;margin:2px 0 10px;height:68px}div{margin-left:6px}</style>')
        for name in made: f.write(f'<div>{name}</div><img src="{name}.png">')
    print('exported', ', '.join(made))
    if inject:
        s = open(GAME, encoding='utf-8').read()
        anchor = "for (const k in ISO) { const S = ISO[k];"
        for name, data in made.items():
            w_, h_, n_, ax_, ay_ = SIZE.get(name, (CW, CH, SHEETS[name], AX, AY))
            entry = f"ISO.{name} = {{ w: {w_}, h: {h_}, n: {n_}, ax: {ax_}, ay: {ay_}, src: '{base64.b64encode(data).decode()}' }};"
            pat = re.compile(r"ISO\." + name + r" = \{ w: \d+, h: \d+, n: \d+, ax: \d+, ay: \d+, src: '[A-Za-z0-9+/=]+' \};")
            if pat.search(s): s = pat.sub(lambda m: entry, s, count=1)
            else:
                assert s.count(anchor) == 1
                s = s.replace(anchor, entry + "   // drawn in Aseprite: tools/ase/" + name + ".aseprite\n" + anchor)
        s = s.replace("   // drawn by tools/draw.py\n", "   // drawn in Aseprite: tools/ase/\n")
        open(GAME, 'w', encoding='utf-8').write(s)
        print('put into the game:', os.path.relpath(GAME, HERE))

if __name__ == '__main__': main()
