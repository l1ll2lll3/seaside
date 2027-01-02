// 바닷가 섬 새 판 — 계절 옷: 여름 그림의 색을 바꿔 단풍, 눈 덮인 모습, 봄꽃을 만들어요. 그림 파일을 따로 두지 않아요
(function () {
'use strict';
const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)], id = c => c[0] << 16 | c[1] << 8 | c[2];
// draw_art.py가 쓰는 색 차례(어두운 쪽부터)
const LEAF = ['#24503a', '#356f3c', '#4f9040', '#76b34a', '#a9d662'], LEAF2 = ['#2a5238', '#40733a', '#5f963c', '#8ab845', '#bddb62'], NEEDLE = ['#173a3b', '#1f5046', '#2c6b4d', '#438a57', '#6fb069'], STRAW = ['#8c5f2c', '#b4843a', '#d3a64c', '#e9c86e', '#f7e4a0'], SLATE = ['#2f4458', '#3f5b70', '#547789', '#7398a5', '#9fbfc4'];
const FROST = ['#4d6072', '#7f97aa', '#b9cddc', '#e6eff7', '#ffffff'], PINE = ['#1b3a43', '#27504f', '#4b7a7a', '#cfe0ea', '#ffffff'], ROOF = ['#9fb6cb', '#c3d5e4', '#dfe9f2', '#f2f7fb', '#ffffff'];
const RED = ['#6e2f28', '#9c4029', '#c9602c', '#e58a37', '#f7bd5c'], GOLD = ['#7a4f22', '#ad7426', '#d99a2e', '#f0bf45', '#fbe184'], RUST = ['#6b3a26', '#94522a', '#bd7030', '#dc983f', '#f2c56a'], PINK = ['#7a4a62', '#b56a88', '#e28fab', '#f7bcce', '#ffe6ee'];
const SOIL = ['#b08a52', '#c29c62', '#d2ae73', '#dfc088'], TURF = ['#6f9a45', '#83a94e', '#a8ab5e', '#bfae6b'], DRIFT = ['#d6e3ef', '#e6eef6', '#f3f7fb', '#ffffff'], TILE = ['#7d2f2c', '#a2413a', '#c25a48', '#dd7d5e', '#f0a582'];
const map = (from, to) => from.map((c, k) => [id(hex(c)), hex(to[k])]);
const rnd = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const soft = (x, s) => { const i = Math.floor(x), a = x - i; return rnd(i, 1, s) * (1 - a) + rnd(i + 1, 1, s) * a; };
// 겨울: [눈이 덮이는 두께, 색 바꾸기]
const SNOWY = { tree: [1, map(LEAF, FROST).concat(map(LEAF2, FROST))], pine: [1, map(NEEDLE, PINE)], bigpine: [1, map(NEEDLE, PINE)], bush: [2, map(LEAF2, FROST)], hut: [3, map(STRAW, ROOF)], arbortop: [3, map(STRAW, ROOF)], store: [3, map(SLATE, ROOF)], mill: [3, map(SLATE, ROOF).concat(map(STRAW, ROOF))], stall: [5, []], coop: [2, map(SOIL, DRIFT).concat(map(TILE, ROOF))], pen: [2, map(TURF, DRIFT).concat(map(STRAW, ROOF))], rock: [4, []], copper: [3, []], rubble: [3, []], pebble: [2, []], cave: [6, []], stump: [3, []], fence: [2, []], reed: [2, map(['#4c6b32', '#6f8f3f', '#9cb552', '#8aa348', '#c3cf6d', '#26402c'], ['#8a7048', '#ab8f5c', '#cdb47e', '#bea36a', '#e2cf9c', '#5a4a38'])], cote: [4, map(TILE, ROOF)], well: [3, []], hay: [3, []], fold: [3, []], wreck: [2, []], lamp: [2, []], bed: [2, []], pier: [1, []] };
function paint(S, n, fn) {                       // 칸마다 점을 바꿔 새 그림판을 만들어요
  const c = document.createElement('canvas'); c.width = S.w * S.n; c.height = S.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(S.img, 0, 0);
  for (let f = 0; f < S.n; f++) { const im = g.getImageData(f * S.w, 0, S.w, S.h); fn(im.data, S.w, S.h, f); g.putImageData(im, f * S.w, 0); } return c;
}
const swap = (D, M) => { for (let k = 0; k < D.length; k += 4) if (D[k + 3]) { const c = M.get(D[k] << 16 | D[k + 1] << 8 | D[k + 2]); if (c) { D[k] = c[0]; D[k + 1] = c[1]; D[k + 2] = c[2]; } } };
const WHITE = hex('#ffffff'), PALE = hex('#eaf2f9'), EDGE = hex('#b4cade'), RIM = hex('#8399b4');
function cap(D, W, H, deep, seed) {              // 위를 보는 자리마다 눈을 얹어요. 맨 윗줄의 짙은 테두리는 옅은 그늘색으로 바꿔요
  const on = (x, y) => y >= 0 && y < H && D[(y * W + x) * 4 + 3] > 0, put = (x, y, c) => { const k = (y * W + x) * 4; D[k] = c[0]; D[k + 1] = c[1]; D[k + 2] = c[2]; }, L = [];
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { if (!on(x, y) || on(x, y - 1)) continue; let run = 1; while (on(x, y + run)) run++; if (run < 4) continue; const d = Math.min(run - 2, Math.max(1, Math.round(deep * (.45 + soft(x / 3, seed) * .9)))); L.push([x, y, d]); }
  for (const [x, y, d] of L) { for (let k = 1; k <= d; k++) put(x, y + k, k === 1 ? WHITE : PALE); if (deep > 1) { put(x, y, RIM); put(x, y + d + 1, EDGE); } }
}
function dress(T, art) {                         // 모든 옷을 한 번에 지어 둬요: _w 겨울, _a 가을, _p 봄
  const add = (k, c) => { if (!T.exists(k[0] + k[1])) T.addSpriteSheet(k[0] + k[1], c, { frameWidth: art[k[0]].w, frameHeight: art[k[0]].h }); };
  for (const [k, [deep, M]] of Object.entries(SNOWY)) { const m = new Map(M); add([k, '_w'], paint(art[k], 0, (D, w, h, f) => { swap(D, m); cap(D, w, h, deep, f * 7 + k.length); })); }
  const leaf = to => new Map(map(LEAF, to).concat(map(LEAF2, to))), fall = [leaf(RED), leaf(GOLD), leaf(RUST)], bloom = leaf(PINK);
  add(['tree', '_a'], paint(art.tree, 0, (D, w, h, f) => swap(D, fall[f % 3]))); add(['bush', '_a'], paint(art.bush, 0, (D, w, h, f) => swap(D, fall[f < 2 ? 2 : 1]))); add(['tree', '_p'], paint(art.tree, 0, (D, w, h, f) => { if (f === 1) swap(D, bloom); }));
  add(['reed', '_a'], paint(art.reed, 0, D => swap(D, new Map(map(['#4c6b32', '#6f8f3f', '#9cb552', '#8aa348', '#c3cf6d', '#26402c'], ['#8c6a34', '#b48a42', '#dcb965', '#cfa654', '#f0dc98', '#5a4026'])))));      // 가을 갈대는 금빛이에요
}
// 내리는 눈: 이어 붙는 무늬 한 장을 흘려보내요
function flakes(c, w, h, n, big, seed) { for (let k = 0; k < n; k++) { const x = Math.floor(rnd(k, 1, seed) * (w - 2)), y = Math.floor(rnd(k, 2, seed) * (h - 2)); c.fillStyle = `rgba(255,255,255,${.6 + rnd(k, 3, seed) * .4})`; c.fillRect(x, y, 1, 1); if (rnd(k, 4, seed) < big) { c.fillRect(x + 1, y, 1, 1); c.fillRect(x, y + 1, 2, 1); } } }
// 빗줄기: 비스듬한 짧은 금. 이것도 이어 붙는 무늬 한 장이에요
function drops(c, w, h, n, len, seed) { for (let k = 0; k < n; k++) { const x = Math.floor(rnd(k, 1, seed) * w), y = Math.floor(rnd(k, 2, seed) * h), a = .55 + rnd(k, 3, seed) * .45; for (let q = 0; q < len; q++) { c.fillStyle = `rgba(226,240,250,${a * (q + 1) / len})`; c.fillRect((x - Math.floor(q / 4) + w) % w, (y + q) % h, 1, 1); } } }
window.DRESS = { drops, dress, flakes, has: { _w: new Set(Object.keys(SNOWY)), _a: new Set(['tree', 'bush', 'reed']), _p: new Set(['tree']) } };
})();
