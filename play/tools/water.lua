-- The sea tile for 바닷가 섬, drawn by Aseprite (run headless by build.py): ase/sea.aseprite (ISO.sea in the game).
--
-- The same 32x16 diamond as the game's original water tile, 2 frames, but calm: one blue with a few soft
-- glints and darker ripples close to it in colour, in place of the bright near-white stripes that made the
-- whole sea shimmer. Layers, bottom to top: 물 (the flat blue), 물결 (ripples and glints).
-- An existing file is kept (hand edits survive); --script-param force=1 draws it again.

local P = app.params
local DIR = P.dir or '.'
local FORCE = P.force == '1'
local OUT = DIR .. '/ase/sea.aseprite'
if not FORCE and app.fs.isFile(OUT) then print('water: kept'); return end

local pc = app.pixelColor
local function hex(h) return pc.rgba(tonumber(h:sub(2, 3), 16), tonumber(h:sub(4, 5), 16), tonumber(h:sub(6, 7), 16), 255) end
local BLUE, DEEP, GLINT = hex('#4a9fc8'), hex('#4192bf'), hex('#62b0d8')

-- the diamond: every pixel the original tile covers
local old = Image{ fromFile = DIR .. '/base/water.png' }
local W, H = 32, 16
local function inside(x, y) return x >= 0 and x < W and y >= 0 and y < H and pc.rgbaA(old:getPixel(x, y)) > 0 end

-- short dashes {x, y, length}: ripples a shade darker, glints a shade lighter; frame 2 drifts them a little
local FRAMES = {
  { deep = { { 11, 5, 3 }, { 5, 8, 2 }, { 17, 8, 3 }, { 24, 7, 2 }, { 13, 12, 2 } },
    glint = { { 8, 7, 2 }, { 19, 4, 2 }, { 22, 10, 2 }, { 15, 10, 1 } } },
  { deep = { { 12, 5, 3 }, { 6, 8, 2 }, { 16, 8, 3 }, { 23, 7, 2 }, { 14, 12, 2 } },
    glint = { { 9, 7, 1 }, { 18, 4, 2 }, { 23, 10, 2 }, { 14, 10, 2 } } },
}

local spr = Sprite(W, H, ColorMode.RGB)
local pal = Palette(4)
pal:setColor(0, Color{ r = 0, g = 0, b = 0, a = 0 })
for i, v in ipairs({ BLUE, DEEP, GLINT }) do pal:setColor(i, Color{ r = pc.rgbaR(v), g = pc.rgbaG(v), b = pc.rgbaB(v), a = 255 }) end
spr:setPalette(pal)
local base = spr.layers[1]; base.name = '물'
local ripple = spr:newLayer(); ripple.name = '물결'
spr:newEmptyFrame()
for f, def in ipairs(FRAMES) do
  local a, b = Image(W, H), Image(W, H)
  for y = 0, H - 1 do for x = 0, W - 1 do if inside(x, y) then a:drawPixel(x, y, BLUE) end end end
  local function dashes(list, col)
    for _, d in ipairs(list) do for k = 0, d[3] - 1 do if inside(d[1] + k, d[2]) then b:drawPixel(d[1] + k, d[2], col) end end end
  end
  dashes(def.deep, DEEP); dashes(def.glint, GLINT)
  spr:newCel(base, f, a, Point(0, 0)); spr:newCel(ripple, f, b, Point(0, 0))
  spr.frames[f].duration = 1.4
end
spr:newTag(1, 2).name = '바다'
spr:saveAs(OUT)
spr:close()
print('water: drew')
