-- Player work poses for 바닷가 섬, drawn by Aseprite (run headless by build.py).
--
-- Makes one .aseprite file per sheet in ase/:
--   the player:    pchop, pmine, ptill, pfish, psaw, psplit, pbuild, pwine (front) and the same with b (from behind), 5 frames each
--   the villagers: vchop, vmine, vfish, vsaw, vsplit, vbuild and the same with b, 20 frames each: 5 poses for each of the 4 looks, one tag per look
-- Frames are 28x34 px, feet at (13, 32), with four layers, bottom to top:
--   궤적 (the swing arc), 몸 (head, body, legs cut from the game's own walking frames), 도구 (the tool), 팔 (arms and hands)
-- chop, mine, till, split, build: ready, lift, wind-up, strike, impact.  saw: back, mid, pushed, biting, coming back.
-- fish: hold, breathing, nibble dip, bite bend, yank.
--
-- A file that already exists is left alone, so hand edits in Aseprite survive a rebuild;
-- pass --script-param force=1 to draw everything again from this script.

local P = app.params
local DIR = P.dir or '.'
local FORCE = P.force == '1'
local ONLY = P.only            -- optional: just this sheet name

local CW, CH, OX, OY = 28, 34, 5, 9        -- canvas, and where the 18x25 walking frame's (0,0) sits on it
local pc = app.pixelColor

local function hex(h, a) return pc.rgba(tonumber(h:sub(2, 3), 16), tonumber(h:sub(4, 5), 16), tonumber(h:sub(6, 7), 16), a or 255) end
local INK, STEEL, EDGE = hex('#2a1f2d'), hex('#8a909c'), hex('#e0e4ea')
local WOOD, WOODD = hex('#8a5a32'), hex('#6a3e22')
local SLEEVE, SKIN = hex('#2f4a6b'), hex('#f2c49b')
local ROD, RODL = hex('#6a3e22'), hex('#b08a5a')

-- rounding half to even, the way the first version of these poses was drawn
local function rnd(v)
  local f = math.floor(v); local d = v - f
  if d > .5 then return f + 1 elseif d < .5 then return f else return (f % 2 == 0) and f or f + 1 end
end

-- ------------------------------------------------------------------ the game's walking frames
local BASE = {}
local function base(name, first)
  if not BASE[name] then BASE[name] = Image{ fromFile = DIR .. '/base/' .. name .. '.png' } end
  local img = BASE[name]
  return function(fr) return { img = img, x0 = ((first or 0) + fr) * 18 } end
end

-- ------------------------------------------------------------------ drawing on one frame's layers
local function newFrame(sleeve) return { arc = Image(CW, CH), body = Image(CW, CH), tool = Image(CW, CH), arm = Image(CW, CH), sleeve = sleeve or SLEEVE } end

local function put(img, pts, col)
  for _, p in ipairs(pts) do
    local X, Y = p[1] + OX, p[2] + OY
    if X >= 0 and X < CW and Y >= 0 and Y < CH then img:drawPixel(X, Y, col) end
  end
end

local function paste(img, f, r0, r1, dy)
  for y = r0, r1 do
    for x = 0, 17 do
      local v = f.img:getPixel(f.x0 + x, y)
      if pc.rgbaA(v) > 0 then img:drawPixel(x + OX, y + OY + (dy or 0), v) end
    end
  end
end

-- head and shoulders from the standing frame, an armless torso, legs; squash drops the upper body 1px
local function body(c, stand, noarms, squash)
  squash = squash or 0
  paste(c.body, stand, 18, 24)
  paste(c.body, stand, 0, 11, squash)
  paste(c.body, noarms, 12, 17, squash)
  if squash > 0 then paste(c.body, noarms, 17, 17) end
end
local function whole(c, f) paste(c.body, f, 0, 24) end
-- the near arm left hanging as it is in the standing frame (for one-handed work)
local function leftArm(c, stand, squash)
  squash = squash or 0
  for y = 12, 17 do for x = 0, 7 do
    local v = stand.img:getPixel(stand.x0 + x, y)
    if pc.rgbaA(v) > 0 then c.body:drawPixel(x + OX, y + OY + squash, v) end
  end end
end

local function line(x0, y0, x1, y1)
  local n = math.max(math.abs(x1 - x0), math.abs(y1 - y0)); if n == 0 then n = 1 end
  local out = {}
  for k = 0, n do out[#out + 1] = { rnd(x0 + (x1 - x0) * k / n), rnd(y0 + (y1 - y0) * k / n) } end
  return out
end
local function path(pts)
  local out = {}
  for i = 1, #pts - 1 do
    local l = line(pts[i][1], pts[i][2], pts[i + 1][1], pts[i + 1][2])
    for k = 1, #l - 1 do out[#out + 1] = l[k] end
  end
  out[#out + 1] = pts[#pts]
  return out
end
local function grow(pts, a, b)                 -- every point spread over the square a..b around it
  local out = {}
  for _, p in ipairs(pts) do for dx = a, b do for dy = a, b do out[#out + 1] = { p[1] + dx, p[2] + dy } end end end
  return out
end

-- a sleeve from the shoulder to the hand: 2px of jacket inside an ink outline, a 2x2 hand
local function arm(c, sx, sy, hx, hy)
  local core = line(sx, sy, hx, hy)
  put(c.arm, grow(core, -1, 2), INK)
  put(c.arm, grow(core, 0, 1), c.sleeve)
  put(c.arm, grow({ { hx, hy } }, 0, 1), SKIN)
end
local function hand(c, x, y) put(c.arm, grow({ { x, y } }, 0, 1), SKIN) end
-- the other arm, crossing the chest toward the grip
local function farArm(c)
  put(c.arm, { { 7, 8 }, { 8, 8 }, { 9, 8 }, { 10, 8 } }, INK)
  put(c.arm, { { 7, 9 }, { 8, 9 }, { 9, 9 }, { 10, 9 }, { 11, 9 } }, c.sleeve)
end

local function handle(c, gx, gy, tx, ty)
  local h = line(gx, gy, tx, ty); local sh = {}
  for _, p in ipairs(h) do sh[#sh + 1] = { p[1] + 1, p[2] + 1 } end
  put(c.tool, sh, WOODD); put(c.tool, h, WOOD)
end

-- an axe: handle from the grip to the head at (tx, ty); the edge faces blade = {dx, dy}, on an axis
local function axe(c, gx, gy, tx, ty, bx, by)
  handle(c, gx, gy, tx, ty)
  local px, py = -by, bx
  local head, edge = {}, {}
  for k = -1, 1 do
    for j = 0, 1 do head[#head + 1] = { tx + px * k + bx * j, ty + py * k + by * j } end
    edge[#edge + 1] = { tx + px * k + bx * 2, ty + py * k + by * 2 }
  end
  put(c.tool, grow(head, -1, 1), INK); put(c.tool, head, STEEL); put(c.tool, edge, EDGE)
end

-- a pickaxe: a long head across the handle's end (along {ax, ay}), both points curving toward {bx, by}
local function pick(c, gx, gy, tx, ty, ax, ay, bx, by)
  handle(c, gx, gy, tx, ty)
  local all, edge = {}, {}
  for k = -2, 2 do all[#all + 1] = { tx + ax * k, ty + ay * k } end
  local tips = { { tx + ax * 3 + bx, ty + ay * 3 + by }, { tx - ax * 3 + bx, ty - ay * 3 + by } }
  for _, t in ipairs(tips) do all[#all + 1] = t end
  for k = -1, 1 do edge[#edge + 1] = { tx + ax * k - bx, ty + ay * k - by } end
  for _, t in ipairs(tips) do edge[#edge + 1] = t end
  put(c.tool, grow(all, -1, 1), INK); put(c.tool, all, STEEL); put(c.tool, edge, EDGE)
end

-- a hoe: a thin flat blade sticking out from the handle's end the way {bx, by} points
local function hoe(c, gx, gy, tx, ty, bx, by)
  handle(c, gx, gy, tx, ty)
  local px, py = -by, bx
  local plate, edge = {}, {}
  for j = 1, 3 do for k = -1, 0 do plate[#plate + 1] = { tx + bx * j + px * k, ty + by * j + py * k } end end
  for k = -1, 0 do edge[#edge + 1] = { tx + bx * 3 + px * k, ty + by * 3 + py * k } end
  put(c.tool, grow(plate, -1, 1), INK); put(c.tool, plate, STEEL); put(c.tool, edge, EDGE)
end

-- a saw held at (hx, hy): a wooden grip round the hand, a toothed blade out to the right
local function saw(c, hx, hy)
  local grip, blade, edge, teeth = {}, {}, {}, {}
  for x = hx - 1, hx + 2 do for y = hy - 1, hy + 2 do grip[#grip + 1] = { x, y } end end
  for x = hx + 3, hx + 8 do blade[#blade + 1] = { x, hy }; edge[#edge + 1] = { x, hy + 1 }; if (x - hx) % 2 == 1 then teeth[#teeth + 1] = { x, hy + 2 } end end
  local all = {}; for _, q in ipairs(blade) do all[#all + 1] = q end; for _, q in ipairs(edge) do all[#all + 1] = q end
  put(c.tool, grow(all, -1, 1), INK); put(c.tool, grow(grip, 0, 0), INK)
  put(c.tool, { { hx - 1, hy }, { hx - 1, hy + 1 }, { hx + 2, hy }, { hx + 2, hy + 1 } }, WOOD)
  put(c.tool, blade, STEEL); put(c.tool, edge, EDGE); put(c.tool, teeth, STEEL)
end

-- a hammer: handle from the grip to the head at (tx, ty); the head is 3px along {ax, ay}, 2px thick, the face bright
local function hammer(c, gx, gy, tx, ty, ax, ay)
  handle(c, gx, gy, tx, ty)
  local px, py = -ay, ax
  local head = {}
  for j = -1, 1 do for k = 0, 1 do head[#head + 1] = { tx + ax * j + px * k, ty + ay * j + py * k } end end
  put(c.tool, grow(head, -1, 1), INK); put(c.tool, head, STEEL)
  put(c.tool, { { tx + ax, ty + ay }, { tx + ax + px, ty + ay + py } }, EDGE)
end

-- a fishing rod from the hands out to the tip: a thick grip, a thin pale tip
local function rod(c, pts)
  local p = path(pts); local n = #p; local cut = (n * 2) // 3
  local grip, dark, light = {}, {}, {}
  for i = 1, math.min(3, n) do grip[#grip + 1] = { p[i][1] + 1, p[i][2] } end
  for i = 1, n do if i <= cut then dark[#dark + 1] = p[i] else light[#light + 1] = p[i] end end
  put(c.tool, grip, ROD); put(c.tool, dark, ROD); put(c.tool, light, RODL)
end

-- the swing arc: faint where the tool was, bright where it is now (it sits under the body)
local function smear(c, pts)
  local p = path(pts); local n = math.max(1, #p - 1)
  for k, q in ipairs(p) do put(c.arc, { q }, pc.rgba(255, 255, 255, math.floor(50 + 150 * (k - 1) / n))) end
end

-- ------------------------------------------------------------------ the poses
local POSES = {}

POSES.pchop = { tag = '도끼질 (앞)', ms = { 100, 100, 140, 80, 80 }, base = 'pfront', frames = {
  function(c, F) whole(c, F(4)) end,
  function(c, F) whole(c, F(3)) end,
  function(c, F) body(c, F(0), F(3)); axe(c, 14, 2, 10, -4, -1, 0); arm(c, 12, 10, 14, 3); farArm(c) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 11, -6 }, { 15, -5 }, { 18, -3 }, { 20, 0 }, { 21, 4 }, { 21, 7 } }); axe(c, 17, 10, 21, 8, 1, 0); arm(c, 12, 11, 16, 11) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 21, 6 }, { 22, 9 }, { 21, 13 }, { 20, 15 } }); axe(c, 16, 15, 20, 16, 0, 1); arm(c, 12, 11, 15, 14) end,
} }
POSES.pchopb = { tag = '도끼질 (뒤)', ms = { 100, 100, 140, 80, 80 }, base = 'pback', frames = {
  function(c, F) whole(c, F(4)) end,
  function(c, F) whole(c, F(3)) end,
  function(c, F) body(c, F(0), F(3)); axe(c, 13, 2, 9, -3, 0, -1); arm(c, 12, 10, 13, 3) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 8, -4 }, { 12, -5 }, { 15, -4 }, { 17, -2 }, { 18, 0 } }); axe(c, 15, 4, 18, 1, 0, -1); arm(c, 12, 11, 14, 5) end,
  function(c, F) body(c, F(0), F(3), 1); axe(c, 15, 6, 19, 4, 1, 0); arm(c, 12, 11, 14, 7) end,
} }

POSES.pmine = { tag = '채석 (앞)', ms = { 100, 100, 190, 80, 80 }, base = 'pfront', frames = {
  function(c, F) whole(c, F(10)) end,
  function(c, F) whole(c, F(9)) end,
  function(c, F) body(c, F(0), F(3)); pick(c, 14, 2, 11, -4, 1, 0, 0, 1); arm(c, 12, 10, 14, 3); farArm(c) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 9, -6 }, { 14, -6 }, { 18, -4 }, { 21, 0 }, { 22, 4 } }); pick(c, 17, 10, 21, 8, 0, 1, -1, 0); arm(c, 12, 11, 16, 11) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 22, 5 }, { 22, 9 }, { 21, 13 } }); pick(c, 15, 14, 19, 17, 0, 1, -1, 0); arm(c, 12, 11, 14, 13) end,
} }
POSES.pmineb = { tag = '채석 (뒤)', ms = { 100, 100, 190, 80, 80 }, base = 'pback', frames = {
  function(c, F) whole(c, F(9)) end,
  function(c, F) whole(c, F(8)) end,
  function(c, F) body(c, F(0), F(3)); pick(c, 13, 2, 10, -3, 1, 0, 0, -1); arm(c, 12, 10, 13, 3) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 7, -4 }, { 12, -6 }, { 16, -4 }, { 18, -1 } }); pick(c, 15, 4, 18, 0, 1, 0, 0, -1); arm(c, 12, 11, 14, 5) end,
  function(c, F) body(c, F(0), F(3), 1); pick(c, 15, 6, 18, 3, 0, 1, 1, 0); arm(c, 12, 11, 14, 7) end,
} }

POSES.ptill = { tag = '밭 갈기 (앞)', ms = { 100, 100, 190, 80, 80 }, base = 'pfront', frames = {
  function(c, F) whole(c, F(12)) end,
  function(c, F) whole(c, F(11)) end,
  function(c, F) body(c, F(0), F(3)); hoe(c, 14, 3, 12, -3, 1, 0); arm(c, 12, 10, 14, 4); farArm(c) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 13, -5 }, { 17, -3 }, { 19, 1 }, { 20, 5 } }); hoe(c, 16, 11, 20, 9, 0, 1); arm(c, 12, 11, 15, 11) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 20, 9 }, { 20, 13 }, { 19, 16 } }); hoe(c, 15, 15, 18, 18, 0, 1); arm(c, 12, 11, 14, 14) end,
} }
POSES.ptillb = { tag = '밭 갈기 (뒤)', ms = { 100, 100, 190, 80, 80 }, base = 'pback', frames = {
  function(c, F) whole(c, F(11)) end,
  function(c, F) whole(c, F(10)) end,
  function(c, F) body(c, F(0), F(3)); hoe(c, 13, 3, 11, -2, -1, 0); arm(c, 12, 10, 13, 4) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 9, -3 }, { 13, -4 }, { 16, -2 }, { 17, 1 } }); hoe(c, 15, 5, 17, 1, 0, -1); arm(c, 12, 11, 14, 6) end,
  function(c, F) body(c, F(0), F(3), 1); hoe(c, 15, 7, 18, 5, 0, -1); arm(c, 12, 11, 14, 8) end,
} }

-- sawing a log on the ground: bent over it, the saw pushed out and pulled back (5: back, mid, pushed, biting, coming back)
local function sawPose(hx, hy, sq)
  return function(c, F) body(c, F(0), F(3), sq); leftArm(c, F(0), sq); saw(c, hx, hy); arm(c, 12, 10 + sq, hx, hy) end
end
POSES.psaw = { tag = '톱질 (앞)', ms = { 110, 100, 110, 80, 100 }, frames = {
  sawPose(10, 15, 1), sawPose(12, 15, 1), sawPose(14, 15, 1), sawPose(14, 16, 1), sawPose(13, 15, 1) } }
POSES.psawb = { tag = '톱질 (뒤)', ms = { 110, 100, 110, 80, 100 }, frames = {
  sawPose(12, 14, 1), sawPose(13, 14, 1), sawPose(14, 14, 1), sawPose(14, 15, 1), sawPose(13, 14, 1) } }

-- splitting firewood on the block: both hands, the axe straight up over the head and down onto the block
POSES.psplit = { tag = '장작 패기 (앞)', ms = { 100, 100, 170, 80, 80 }, frames = {
  function(c, F) body(c, F(0), F(3), 1); leftArm(c, F(0), 1); axe(c, 14, 15, 19, 19, 0, 1); arm(c, 12, 11, 14, 15) end,
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); axe(c, 14, 9, 17, 4, 1, 0); arm(c, 12, 10, 14, 9) end,
  function(c, F) body(c, F(0), F(3)); axe(c, 13, 0, 9, -5, 0, -1); arm(c, 12, 10, 13, 1); farArm(c) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 9, -7 }, { 15, -6 }, { 19, -2 }, { 21, 4 }, { 21, 10 } }); axe(c, 16, 10, 20, 12, 0, 1); arm(c, 12, 11, 16, 10) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 21, 10 }, { 21, 15 }, { 20, 19 } }); axe(c, 15, 15, 19, 19, 0, 1); arm(c, 12, 11, 15, 15) end,
} }
POSES.psplitb = { tag = '장작 패기 (뒤)', ms = { 100, 100, 170, 80, 80 }, frames = {
  function(c, F) body(c, F(0), F(3), 1); leftArm(c, F(0), 1); axe(c, 14, 13, 18, 12, 1, 0); arm(c, 12, 11, 14, 13) end,
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); axe(c, 14, 8, 16, 2, 0, -1); arm(c, 12, 10, 14, 8) end,
  function(c, F) body(c, F(0), F(3)); axe(c, 13, 0, 10, -5, 0, -1); arm(c, 12, 10, 13, 1) end,
  function(c, F) body(c, F(0), F(3), 1); smear(c, { { 8, -5 }, { 13, -7 }, { 17, -4 }, { 19, 0 } }); axe(c, 15, 3, 19, 1, 0, -1); arm(c, 12, 11, 14, 4) end,
  function(c, F) body(c, F(0), F(3), 1); axe(c, 15, 6, 19, 5, 1, 0); arm(c, 12, 11, 14, 7) end,
} }

-- building: a hammer in one hand, cocked by the head and brought down on the board
POSES.pbuild = { tag = '망치질 (앞)', ms = { 100, 100, 250, 80, 80 }, frames = {
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); hammer(c, 15, 13, 18, 9, 0, 1); arm(c, 12, 10, 15, 13) end,
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); hammer(c, 15, 9, 16, 3, 1, 0); arm(c, 12, 10, 15, 9) end,
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); hammer(c, 14, 3, 10, 0, 0, 1); arm(c, 12, 10, 14, 3) end,
  function(c, F) body(c, F(0), F(3), 1); leftArm(c, F(0), 1); smear(c, { { 10, -3 }, { 15, -3 }, { 19, 0 }, { 21, 5 }, { 21, 9 } }); hammer(c, 16, 12, 21, 10, 0, 1); arm(c, 12, 11, 16, 12) end,
  function(c, F) body(c, F(0), F(3), 1); leftArm(c, F(0), 1); smear(c, { { 21, 9 }, { 21, 13 }, { 20, 16 } }); hammer(c, 16, 15, 20, 17, 1, 0); arm(c, 12, 11, 15, 15) end,
} }
POSES.pbuildb = { tag = '망치질 (뒤)', ms = { 100, 100, 250, 80, 80 }, frames = {
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); hammer(c, 14, 12, 17, 9, 0, 1); arm(c, 12, 10, 14, 12) end,
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); hammer(c, 14, 8, 15, 2, 1, 0); arm(c, 12, 10, 14, 8) end,
  function(c, F) body(c, F(0), F(3)); leftArm(c, F(0)); hammer(c, 13, 2, 10, -2, 0, 1); arm(c, 12, 10, 13, 2) end,
  function(c, F) body(c, F(0), F(3), 1); leftArm(c, F(0), 1); smear(c, { { 9, -4 }, { 14, -5 }, { 17, -2 }, { 19, 2 } }); hammer(c, 15, 5, 19, 3, 0, 1); arm(c, 12, 11, 14, 6) end,
  function(c, F) body(c, F(0), F(3), 1); leftArm(c, F(0), 1); hammer(c, 15, 7, 19, 6, 0, 1); arm(c, 12, 11, 14, 8) end,
} }

-- making wine at the workbench: grapes pounded in a clay jar with a wooden pestle, juice jumping on the hit
local CLAY, CLAYL, CLAYD = hex('#b0683a'), hex('#d08a50'), hex('#7a4426')
local JUICE, JUICEL = hex('#7a3aa0'), hex('#a05ac8')
local function jar(c)
  local function row(y, x0, x1, col) local p = {}; for x = x0, x1 do p[#p + 1] = { x, y } end; put(c.tool, p, col) end
  row(18, 15, 21, INK)
  row(19, 15, 21, INK); row(19, 16, 20, CLAYL); row(19, 17, 19, JUICE)
  for y = 20, 22 do row(y, 14, 22, INK); row(y, 15, 21, CLAY); put(c.tool, { { 16, y } }, CLAYL); put(c.tool, { { 21, y } }, CLAYD) end
  row(23, 15, 21, INK); row(23, 16, 20, CLAY); put(c.tool, { { 20, 23 } }, CLAYD)
  row(24, 16, 20, INK)
end
-- the pestle: from the hands down into the jar's mouth (hidden below the rim)
local function pestle(c, gx, gy, bx, by)
  local p, sh = {}, {}
  for _, q in ipairs(line(gx, gy, bx, by)) do if q[2] <= 19 then p[#p + 1] = q; sh[#sh + 1] = { q[1] + 1, q[2] } end end
  put(c.tool, sh, WOODD); put(c.tool, p, WOOD)
end
local function splash(c, pts) put(c.tool, pts, JUICEL) end
local function winePose(gx, gy, sq, extra)
  return function(c, F)
    body(c, F(0), F(3), sq); leftArm(c, F(0), sq); jar(c); pestle(c, gx + 1, gy, 18, gy + 7)
    if extra then extra(c) end
    arm(c, 12, 10 + sq, gx, gy)
  end
end
local WINE = {
  winePose(16, 12, 1),                                                                       -- ready: the pestle down in the grapes
  winePose(16, 9, 0),                                                                        -- lift
  winePose(16, 6, 0, function(c) farArm(c) end),                                            -- up by the chest, both hands
  winePose(16, 10, 1, function(c) smear(c, { { 20, 4 }, { 20, 8 }, { 20, 12 } }) end),     -- coming down
  winePose(16, 12, 1, function(c) splash(c, { { 15, 16 }, { 14, 15 }, { 21, 16 }, { 22, 14 }, { 17, 15 } }) end),   -- the hit: juice jumps
}
POSES.pwine = { tag = '포도주 담그기 (앞)', ms = { 100, 100, 160, 70, 90 }, frames = WINE }
POSES.pwineb = { tag = '포도주 담그기 (뒤)', ms = { 100, 100, 160, 70, 90 }, frames = WINE }

-- fishing: the grip, the rod's bend points out to the tip, and whether the body leans in
local function fishPose(grip, pts, sq)
  return function(c, F)
    body(c, F(0), F(3), sq); rod(c, pts)
    arm(c, 12, 10 + sq, grip[1], grip[2]); hand(c, grip[1] - 1, grip[2] + 1)
  end
end
POSES.pfish = { tag = '낚시 (앞)', ms = { 600, 600, 250, 400, 450 }, base = 'pfront', frames = {
  fishPose({ 14, 12 }, { { 14, 12 }, { 18, 6 }, { 21, 1 } }, 0),                 -- hold: the tip up and out
  fishPose({ 14, 12 }, { { 14, 12 }, { 18, 7 }, { 21, 2 } }, 0),                 -- breathing: a pixel lower
  fishPose({ 14, 13 }, { { 14, 13 }, { 18, 9 }, { 22, 6 } }, 0),                 -- a nibble: the tip dips
  fishPose({ 13, 11 }, { { 13, 11 }, { 17, 5 }, { 20, 5 }, { 22, 9 } }, 1),     -- the bite: bent hard, leaning in
  fishPose({ 13, 6 }, { { 13, 6 }, { 12, 0 }, { 11, -6 } }, 0),                  -- the yank: rod straight up
} }
POSES.pfishb = { tag = '낚시 (뒤)', ms = { 600, 600, 250, 400, 450 }, base = 'pback', frames = {
  fishPose({ 14, 10 }, { { 14, 10 }, { 18, 3 }, { 21, -4 } }, 0),
  fishPose({ 14, 10 }, { { 14, 10 }, { 18, 4 }, { 21, -3 } }, 0),
  fishPose({ 14, 11 }, { { 14, 11 }, { 18, 5 }, { 22, -1 } }, 0),
  fishPose({ 13, 9 }, { { 13, 9 }, { 17, 2 }, { 21, -1 }, { 22, 3 } }, 1),
  fishPose({ 13, 5 }, { { 13, 5 }, { 11, -1 }, { 8, -6 } }, 0),
} }

-- the player's sheets without a base named take the player's walking frames, front or back by name
for name, d in pairs(POSES) do if not d.base then d.base = name:sub(-1) == 'b' and 'pback' or 'pfront' end end

-- the villagers do the same work in the same poses, each look in its own shirt colour (13 front / 12 back frames per look)
local LOOKS = { { name = '주민 1 (초록 조끼)', sleeve = hex('#e8dcc0') }, { name = '주민 2 (파란 옷)', sleeve = hex('#f2ead8') },
                { name = '주민 3 (보라 옷)', sleeve = hex('#2a3a4a') }, { name = '주민 4 (청록 옷)', sleeve = hex('#3a3040') } }
for _, job in ipairs({ 'chop', 'mine', 'fish', 'saw', 'split', 'build' }) do
  for _, side in ipairs({ '', 'b' }) do
    local P_ = POSES['p' .. job .. side]
    POSES['v' .. job .. side] = { tag = P_.tag:gsub('%(', '· '):gsub('%)', ''), ms = P_.ms, frames = P_.frames,
      base = side == '' and 'vfront' or 'vback', per = side == '' and 13 or 12, looks = LOOKS }
  end
end

local ORDER = { 'pchop', 'pchopb', 'pmine', 'pmineb', 'ptill', 'ptillb', 'pfish', 'pfishb', 'psaw', 'psawb', 'psplit', 'psplitb', 'pbuild', 'pbuildb', 'pwine', 'pwineb', 'vchop', 'vchopb', 'vmine', 'vmineb', 'vfish', 'vfishb', 'vsaw', 'vsawb', 'vsplit', 'vsplitb', 'vbuild', 'vbuildb' }

-- the palette: every colour of the walking frames plus the tools, so hand edits stay in the game's colours
local function palette()
  local seen, list = {}, {}
  local function add(v) if pc.rgbaA(v) > 0 and not seen[v] then seen[v] = true; list[#list + 1] = v end end
  for _, name in ipairs({ 'pfront', 'pback', 'vfront', 'vback' }) do
    base(name)
    for v in BASE[name]:pixels() do add(v()) end
  end
  for _, v in ipairs({ INK, STEEL, EDGE, WOOD, WOODD, SLEEVE, SKIN, ROD, RODL, pc.rgba(255, 255, 255, 255) }) do add(v) end
  for _, L in ipairs(LOOKS) do add(L.sleeve) end
  for _, v in ipairs({ CLAY, CLAYL, CLAYD, JUICE, JUICEL }) do add(v) end
  local pal = Palette(#list + 1)
  pal:setColor(0, Color{ r = 0, g = 0, b = 0, a = 0 })
  for i, v in ipairs(list) do pal:setColor(i, Color{ r = pc.rgbaR(v), g = pc.rgbaG(v), b = pc.rgbaB(v), a = 255 }) end
  return pal
end
local PAL = palette()

local made = {}
for _, name in ipairs(ORDER) do
  local path_ = DIR .. '/ase/' .. name .. '.aseprite'
  if (not ONLY or ONLY == name) and (FORCE or not app.fs.isFile(path_)) then
    local def = POSES[name]
    local looks = def.looks or { { name = def.tag } }
    local n = #def.frames
    local spr = Sprite(CW, CH, ColorMode.RGB)
    spr:setPalette(PAL)
    local L = { arc = spr.layers[1] }
    L.arc.name = '궤적'
    L.body = spr:newLayer(); L.body.name = '몸'
    L.tool = spr:newLayer(); L.tool.name = '도구'
    L.arm = spr:newLayer(); L.arm.name = '팔'
    for i = 2, n * #looks do spr:newEmptyFrame() end
    for l, look in ipairs(looks) do
      local F = base(def.base, def.per and (l - 1) * def.per or 0)
      for k, draw in ipairs(def.frames) do
        local i = (l - 1) * n + k
        local c = newFrame(look.sleeve); draw(c, F)
        for _, key in ipairs({ 'arc', 'body', 'tool', 'arm' }) do
          if not c[key]:isEmpty() then spr:newCel(L[key], i, c[key], Point(0, 0)) end
        end
        spr.frames[i].duration = def.ms[k] / 1000
      end
      local tag = spr:newTag((l - 1) * n + 1, l * n); tag.name = def.looks and (def.tag .. ' · ' .. look.name) or def.tag
    end
    spr:saveAs(path_)
    spr:close()
    made[#made + 1] = name
  end
end
print('drew: ' .. (#made > 0 and table.concat(made, ', ') or '(nothing new; existing files kept)'))
