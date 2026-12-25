// 바닷가 섬 새 판 — 땅과 바다: 규칙의 칸(0~43)을 읽어, 점 하나씩 부드러운 해안과 풀밭으로 칠해요
(function () {
'use strict';
const { HOME, REED, FAR, WATER, GRASS, FLOWER, SAND, DIRT, TILL } = SEA, HW = 16, HH = 8, PAD = 96, CLIFF = 4;
const AREA = { home: [0, 0, HOME], reed: [REED.i - 12, REED.j - 12, 24], rock: [FAR.rock.i - 12, FAR.rock.j - 12, 24], market: [FAR.market.i - 10, FAR.market.j - 10, 20] };      // 섬마다 칠하는 칸 [i, j, 크기]
let W, H, OX, OY;                                // 지금 칠하는 섬의 크기와 왼쪽 위 자리 (use()가 바꿔요)
const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const G = ['#5f9a3c', '#6ca743', '#79b34a', '#88bf53'].map(hex), GF = ['#4c8440', '#589144', '#679f47', '#77ac4c'].map(hex), GH = ['#7d9c46', '#8caa4d', '#9ab654', '#aac160'].map(hex);   // 들판, 숲, 언덕
const S = { hi: '#f7e6b8', base: '#edd59b', lo: '#e0c483', wet: '#cfae71', edge: '#b98f56', deep: '#94703f', lip: '#3f7237', lip2: '#c4a063' }, T = { hi: '#8a5a3a', base: '#734629', lo: '#58331f', rim: '#472818' };
for (const o of [S, T]) for (const k in o) o[k] = hex(o[k]);
const SN = ['#b3c9dd', '#d6e3ef', '#e6eef6', '#f3f7fb', '#a3bbd1', '#b59a63', '#8f7a4e'].map(hex);        // 눈: 그늘, 옅은 그늘, 바탕, 밝은 곳, 이랑, 마른 풀 둘
const SHOAL = [[4, [178, 236, 222], 205], [13, [122, 211, 212], 185], [27, [90, 184, 206], 150], [46, [72, 160, 200], 95]];
const TUFT = [['l.l', 'd.d', '.d.'], ['..l', 'l.d', 'dd.'], ['l..', 'd.l', '.dd'], ['l.l.l', 'd.d.d', '.d.d.']], PETAL = [['#ffffff', '#ffd45c'], ['#ffd34f', '#d98c1f'], ['#f58aa0', '#ffe9a8'], ['#a99be8', '#fff0b0']].map(p => p.map(hex));
const rnd = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); return (rnd(i, j, s) * (1 - a) + rnd(i + 1, j, s) * a) * (1 - b) + (rnd(i, j + 1, s) * (1 - a) + rnd(i + 1, j + 1, s) * a) * b; };

class Ground {
  constructor(sim, isle = 'home') { const [i, j, n] = AREA[isle]; Object.assign(this, { sim, isle, area: AREA[isle], W: n * HW * 2 + PAD * 2, H: n * HH * 2 + PAD * 2, X: (i - j - n) * HW - PAD, Y: (i + j) * HH - PAD }); this.use(); this.kind = new Uint8Array(W * H); this.dist = new Float32Array(W * H); this.shape(0, 0, W, H); this.measure(); }
  use() { W = this.W; H = this.H; OX = this.X; OY = this.Y; }
  field(fi, fj, test) { const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j, g = (x, y) => test(this.sim.ground(x, y), x, y) ? 1 : 0; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }
  // 점마다 무엇인지: 0 물, 1 모래, 2 풀, 3 흙, 4 밭, 5 물가 옆면. 칸 가운데는 늘 규칙 그대로예요
  shape(x0, y0, x1, y1) {
    const [i0, j0, n] = this.area, K = this.kind, memo = new Map(), plain = (i, j) => { const q = i * 1000 + j; let v = memo.get(q); if (v === undefined) { const c = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([a, b]) => { const g = this.sim.ground(a, b); return g === WATER ? 0 : g === SAND ? 1 : g === DIRT || g === TILL ? 9 : 2; }); v = c[0] < 9 && c.every(x => x === c[0]) ? c[0] : -1; memo.set(q, v); } return v; }, land = g => g !== WATER, grass = g => g !== WATER && g !== SAND, soil = g => g === DIRT || g === TILL;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const X = (x + .5 + OX) / HW, Y = (y + .5 + OY) / HH, fi = (Y + X) / 2, fj = (Y - X) / 2, k = y * W + x; let v = 0;
      if (fi <= i0 - 1.5 || fj <= j0 - 1.5 || fi >= i0 + n + .5 || fj >= j0 + n + .5) { K[k] = 0; continue; }       // 다른 섬의 땅은 그 섬이 칠해요
      const u = plain(Math.floor(fi), Math.floor(fj)); if (u >= 0) { K[k] = u; continue; }          // 네 귀퉁이가 모두 같은 땅이면 셈할 것이 없어요
      if (fi > i0 - 1.5 && fj > j0 - 1.5 && fi < i0 + n + .5 && fj < j0 + n + .5) {
        const a = (noise(x / 13, y / 7, 1) - .5) * .46 + (noise(x / 4, y / 3, 2) - .5) * .12;
        if (this.field(fi, fj, land) + a > .5) { v = 1; const b = (noise(x / 9, y / 5, 3) - .5) * .5 + (noise(x / 2.5, y / 2, 4) - .5) * .2; if (this.field(fi, fj, grass) + b > .5) { v = 2; const s = this.field(fi, fj, soil) + (noise(x / 5, y / 3, 6) - .5) * .16; if (s > .5) v = this.sim.ground(Math.round(fi), Math.round(fj)) === DIRT ? 3 : 4; } }
      }
      K[k] = v;
    }
    for (let y = Math.min(H - 1, y1 - 1); y >= Math.max(1, y0); y--) for (let x = x0; x < x1; x++) { const k = y * W + x; if (K[k]) continue; for (let d = 1; d <= CLIFF && d <= y; d++) { const u = K[k - d * W]; if (u && u < 5) { K[k] = 5; break; } } }
  }
  measure() {                                   // 물가까지의 거리(점). 물은 +, 땅은 −
    const D = this.dist, K = this.kind, run = (want, sign) => { const E = new Float32Array(W * H); for (let k = 0; k < E.length; k++) E[k] = (K[k] === 0) === want ? 1e6 : 0;
      for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; E[k] = Math.min(E[k], E[k - 1] + 1, E[k - W] + 1.9, E[k - W - 1] + 2.150, E[k - W + 1] + 2.150); }
      for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x > 0; x--) { const k = y * W + x; E[k] = Math.min(E[k], E[k + 1] + 1, E[k + W] + 1.9, E[k + W + 1] + 2.150, E[k + W - 1] + 2.150); }
      for (let k = 0; k < E.length; k++) if ((K[k] === 0) === want) D[k] = E[k] * sign; };
    run(true, 1); run(false, -1);
  }
  zoneMix(fi, fj, z) { const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j, g = (x, y) => this.sim.zone(x, y) === z ? 1 : 0; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }
  color(x, y) {
    const k = y * W + x, K = this.kind, v = K[k], d = this.dist[k], r = rnd(x, y, 9), up = y ? K[k - W] : 0, dn = y < H - 1 ? K[k + W] : 0;
    if (!v) { const q = d + (noise(x / 11, y / 6, 11) - .5) * Math.min(12, d * .9); for (const [m, c, a] of SHOAL) if (q < m) return [c, a]; return null; }
    if (v === 5) { let u = 0; for (let q = 1; q <= CLIFF + 1 && !u; q++) { const t = y >= q ? K[k - q * W] : 0; if (t && t < 5) u = t; } if (u > 1) return [dn === 0 ? T.rim : r < .3 ? T.lo : T.base, 255]; }      // 풀밭 아래 개울가는 흙
    if (v === 5) return [dn === 0 ? S.deep : up < 5 ? S.edge : r < .3 ? S.deep : S.edge, 255];
    if (v === 1) { if (up === 2) return [S.lip2, 255]; const w = -d + (noise(x / 9, y / 5, 12) - .5) * 5; if (w < 4.500) return [S.wet, 255]; const n = noise(x / 7, y / 3.5, 13) + (r - .5) * .5; return [r < .006 ? hex('#ffffff') : n > .84 ? S.hi : n < .24 ? S.lo : S.base, 255]; }
    if (v === 2) {
      if (dn === 1 || dn === 5) return [S.lip, 255];
      const X = (x + .5 + OX) / HW, Y = (y + .5 + OY) / HH, fi = (Y + X) / 2, fj = (Y - X) / 2, z = (rnd(x, y, 21) - .5) * .5, P = this.zoneMix(fi, fj, 'forest') + z > .5 ? GF : this.zoneMix(fi, fj, 'hill') + z > .5 ? GH : G;
      const n = noise(x / 34, y / 17, 14) * .62 + noise(x / 9, y / 4.5, 15) * .38 + (rnd(x >> 1, y, 16) - .5) * .10; return [P[n < .30 ? 0 : n < .50 ? 1 : n < .70 ? 2 : 3], 255];
    }
    if (up === 2 || dn === 2 || K[k - 1] === 2 || K[k + 1] === 2) return [T.rim, 255];
    if (v === 3) return [r < .16 ? T.lo : r > .9 ? T.hi : T.base, 255];
    const q = ((((y + .5 + OY) / HH + (x + .5 + OX) / HW) / 2 + .5) * 4 % 1 + 1) % 1; return [q < .26 ? T.lo : q > .74 ? T.hi : r < .1 ? T.lo : T.base, 255];
  }
  // 한 구역을 칠해서 돌려줘요. 밭 한 칸만 바뀌면 그 둘레만 다시 칠해요
  paint(c, x0 = 0, y0 = 0, x1 = this.W, y1 = this.H) {
    this.use();
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); const im = c.createImageData(x1 - x0, y1 - y0), D = im.data, K = this.kind;
    const dot = (x, y, col) => { if (x < x0 || y < y0 || x >= x1 || y >= y1 || K[y * W + x] !== 2) return; const q = ((y - y0) * (x1 - x0) + x - x0) * 4; D[q] = col[0]; D[q + 1] = col[1]; D[q + 2] = col[2]; D[q + 3] = 255; };
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = this.color(x, y); if (!o) continue; const q = ((y - y0) * (x1 - x0) + x - x0) * 4; D[q] = o[0][0]; D[q + 1] = o[0][1]; D[q + 2] = o[0][2]; D[q + 3] = o[1]; }
    for (let b = Math.floor(y0 / 9) - 1; b <= y1 / 9; b++) for (let a = Math.floor(x0 / 14) - 1; a <= x1 / 14; a++) {        // 풀포기와 꽃
      const r = rnd(a, b, 31), x = a * 14 + Math.floor(rnd(a, b, 32) * 11), y = b * 9 + Math.floor(rnd(a, b, 33) * 6); if (x < 0 || y < 0 || x >= W || y >= H) continue; const X = (x + OX) / HW, Y = (y + OY) / HH, i = Math.round((Y + X) / 2), j = Math.round((Y - X) / 2), P = this.sim.zone(i, j) === 'forest' ? GF : this.sim.zone(i, j) === 'hill' ? GH : G;
      if (r < .42) { const t = TUFT[Math.floor(rnd(a, b, 34) * TUFT.length)]; t.forEach((row, f) => [...row].forEach((ch, e) => { if (ch !== '.') dot(x + e, y + f, ch === 'l' ? P[3].map(q => Math.min(255, q + 16)) : P[0].map(q => q * .88)); })); }
      if (this.sim.ground(i, j) === FLOWER && r > .30) { const [p, m] = PETAL[Math.floor(noise(i / 3, j / 3, 35) * 1.2 * PETAL.length + rnd(a, b, 36) * .9) % PETAL.length]; const f = (x, y) => { dot(x, y + 2, P[0]); dot(x, y - 1, p); dot(x - 1, y, p); dot(x + 1, y, p); dot(x, y + 1, p); dot(x, y, m); }; f(x, y); if (r > .7) f(x + 5, y + 3); }
    }
    c.putImageData(im, x0, y0);
  }
  retile(c, i, j, snow) { this.use(); const x = (i - j) * HW - OX, y = (i + j) * HH - OY; this.shape(x - 28, y - 16, x + 28, y + 17); this.paint(c, x - 28, y - 16, x + 28, y + 17); if (snow) this.frost(snow, x - 28, y - 16, x + 28, y + 17); }
  // 눈밭: 땅 위에 겹치는 한 장. 물가의 젖은 모래와 옆면은 비워 두고, 밭은 이랑이 비쳐 보여요
  frost(c, x0 = 0, y0 = 0, x1 = this.W, y1 = this.H) {
    this.use(); x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); if (y1 <= y0) return; const im = c.createImageData(x1 - x0, y1 - y0), D = im.data, K = this.kind;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = y * W + x, v = K[k]; if (!v || v === 5) continue; let o; const dn = y < H - 1 ? K[k + W] : 0, up = y ? K[k - W] : 0;
      if (v === 1) { const w = -this.dist[k] + (noise(x / 9, y / 5, 12) - .5) * 9; if (w < 10) continue; const n = noise(x / 8, y / 4, 61) + (rnd(x, y, 62) - .5) * .12; if (n < .34) continue; o = n < .39 ? SN[0] : n < .60 ? SN[2] : SN[3]; }
      else if (v === 2) { if (dn === 1 || dn === 5) o = SN[0]; else { const n = noise(x / 34, y / 17, 14) * .62 + noise(x / 9, y / 4.5, 15) * .38 + (rnd(x >> 1, y, 16) - .5) * .08; o = SN[n < .30 ? 1 : n < .52 ? 2 : 3]; } }
      else { const q = ((((y + .5 + OY) / HH + (x + .5 + OX) / HW) / 2 + .5) * 4 % 1 + 1) % 1; o = up === 2 || dn === 2 || K[k - 1] === 2 || K[k + 1] === 2 ? SN[0] : q < .26 ? SN[4] : q > .74 ? SN[3] : SN[1]; }
      const q = ((y - y0) * (x1 - x0) + x - x0) * 4; D[q] = o[0]; D[q + 1] = o[1]; D[q + 2] = o[2]; D[q + 3] = 255; }
    for (let b = Math.floor(y0 / 9) - 1; b <= y1 / 9; b++) for (let a = Math.floor(x0 / 14) - 1; a <= x1 / 14; a++) { if (rnd(a, b, 31) > .13) continue; const x = a * 14 + Math.floor(rnd(a, b, 32) * 11), y = b * 9 + Math.floor(rnd(a, b, 33) * 6); for (const [e, f, col] of [[0, 0, SN[5]], [2, 0, SN[5]], [0, 1, SN[6]], [1, 1, SN[6]], [2, 1, SN[6]], [1, 2, SN[0]]]) { const X = x + e, Y = y + f; if (X < x0 || Y < y0 || X >= x1 || Y >= y1 || K[Y * W + X] !== 2) continue; const q = ((Y - y0) * (x1 - x0) + X - x0) * 4; D[q] = col[0]; D[q + 1] = col[1]; D[q + 2] = col[2]; } }      // 눈 위로 나온 마른 풀
    c.putImageData(im, x0, y0);
  }
  // 밀려오는 물거품 한 겹: 물가에서 r점 떨어진 가는 줄
  foam(c, r, thick, gap) { this.use(); const im = c.createImageData(W, H), D = im.data; for (let k = 0; k < W * H; k++) { if (this.kind[k]) continue; const x = k % W, y = (k / W) | 0, d = this.dist[k] + (noise(x / 10, y / 6, 41) - .5) * r * .55; if (d >= r && d < r + thick && noise(x / 8, y / 5, 42 + r) > gap) { D[k * 4] = 236; D[k * 4 + 1] = 252; D[k * 4 + 2] = 248; D[k * 4 + 3] = 255; } } c.putImageData(im, 0, 0); }
}
Ground.ISLES = Object.keys(AREA);

// ---------- 되풀이되는 무늬: 바다 물결, 반짝임, 구름 그림자 ----------
function seaTile(c, w, h) {
  c.fillStyle = '#3c93c4'; c.fillRect(0, 0, w, h);
  const wave = (x, y, n, col) => { c.fillStyle = col; for (const [a, b] of [[0, 0], [w, 0], [-w, 0]]) { c.fillRect(x + a, y + b, n, 1); c.fillRect(x + a - 2, y + b + 1, 2, 1); c.fillRect(x + a + n, y + b + 1, 2, 1); } };
  for (let k = 0; k < 26; k++) { const y = 2 + Math.floor((k * 37 % 91) / 91 * (h - 5)), x = Math.floor(rnd(k, 1, 51) * w); wave(x, y, 4 + Math.floor(rnd(k, 2, 51) * 8), '#3587b8'); }
  for (let k = 0; k < 15; k++) { const y = 2 + Math.floor((k * 53 % 97) / 97 * (h - 5)), x = Math.floor(rnd(k, 3, 52) * w); wave(x, y, 3 + Math.floor(rnd(k, 4, 52) * 7), '#51a6d3'); }
}
function glint(c, w, h) { for (let k = 0; k < 11; k++) { const y = 3 + Math.floor(k * (h - 6) / 11), x = 6 + Math.floor(rnd(k, 5, 53) * (w - 24)), n = 3 + Math.floor(rnd(k, 6, 53) * 6); c.fillStyle = 'rgba(214,242,250,.8)'; c.fillRect(x, y, n, 1); c.fillRect(x - 1, y + 1, 1, 1); c.fillRect(x + n, y + 1, 1, 1); } }
function clouds(c, w, h) { const wrap = (x, y, r) => { for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) { const g = c.createRadialGradient(x + a, (y + b) * 2, 0, x + a, (y + b) * 2, r); g.addColorStop(0, 'rgba(24,44,72,.55)'); g.addColorStop(.6, 'rgba(24,44,72,.40)'); g.addColorStop(1, 'rgba(24,44,72,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h * 2); } }; c.save(); c.scale(1, .5); for (const [x, y, r] of [[90, 60, 62], [140, 72, 50], [50, 76, 42], [330, 180, 70], [390, 170, 50], [275, 194, 48]]) wrap(x, y, r); c.restore(); }
window.GROUND = { Ground, seaTile, glint, clouds };
})();
