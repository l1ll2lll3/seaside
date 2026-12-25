// 바닷가 섬 새 판 — 게임 규칙. 화면을 전혀 모르므로 브라우저 없이 node로도 돌아가요 (tools/test_sim.js).
(function (root) {
'use strict';
const N = 44, C = (N - 1) / 2;
const WATER = 0, GRASS = 1, FLOWER = 2, SAND = 3, DIRT = 4, TILL = 5;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 모을 수 있는 것: 어느 도구로, 얼마나 걸리고, 무엇이 나오나 ----------
const GATHER = {
  tree:    { tool: 'chop', name: '나무',   beats: 5, beat: .6, gives: { log: 2 } },
  pine:    { tool: 'chop', name: '소나무', beats: 5, beat: .6, gives: { log: 2 } },
  bigpine: { tool: 'chop', name: '큰 소나무', beats: 9, beat: .6, gives: { log: 4 } },
  rock:    { tool: 'mine', name: '바위',   beats: 7, beat: .6, gives: { stone: 3 } },
  pebble:  { tool: 'mine', name: '돌멩이', beats: 2, beat: .5, gives: { stone: 1 } },
  bush:    { tool: 'pick', name: '열매 덤불', beats: 4, beat: .5, gives: { food: 3 } },
};
// ---------- 지을 수 있는 것 ----------
const BUILD = {
  fire:  { name: '모닥불', w: 1, cost: { log: 3, stone: 2 }, beats: 6,  crew: 2, opens: 2, say: '저녁마다 둘러앉아 밥을 먹어요' },
  hut:   { name: '오두막', w: 2, cost: { log: 8 },           beats: 26, crew: 4, opens: 5, say: '두 사람이 푹 자요. 푹 자면 일이 빨라요' },
  field: { name: '밭',     w: 1, cost: {},                   beats: 4,  crew: 1, opens: 6, say: '끌면 여러 칸을 한 번에 일궈요', area: true },
  store: { name: '창고',   w: 2, cost: { log: 6, stone: 4 }, beats: 24, crew: 4, opens: 8, say: '지을 때마다 종류마다 80개씩 더 쌓아요. 가까운 창고로 날라요' },
  dock:  { name: '낚시터', w: 1, cost: { log: 4 },           beats: 10, crew: 2, opens: 10, say: '손이 빈 사람이 물고기를 잡아요', water: true },
  lamp:  { name: '등불',   w: 1, cost: { log: 1, stone: 1 }, beats: 4,  crew: 1, opens: 10, say: '밤을 밝혀요', many: true },
  mill:  { name: '풍차',   w: 2, cost: { log: 30, stone: 20 }, beats: 170, crew: 4, opens: 11, say: '다 같이 짓는 큰 건물이에요' },
};
const FOLK = {
  wreck: { name: '순이', look: 0, hello: '살려 줘서 고마워요! 저도 도울게요.' },
  lost1: { name: '바우', look: 1, hello: '며칠을 헤맸어요. 힘쓰는 일은 맡겨요!' },
  lost2: { name: '돌쇠', look: 3, hello: '불빛을 보고 있었어요. 이제 같이 살아요.' },
};
const PREF = { any: '알아서', chop: '나무 먼저', mine: '돌 먼저', eat: '먹을거리 먼저', build: '짓기 먼저' };
const BASE_CAP = 40, STORE_CAP = 80, GROW = 110, WALK = 3.1, EAT = 2;
const HOLD = { log: 4, stone: 4, food: 6 };    // 한 사람이 한 번에 나르는 양
const DAY_SEC = 150, NIGHT_SEC = 20;          // 낮(6~20시)은 150초, 밤은 20초 만에 지나가요
const SOLID_WALKABLE = new Set(['stump', 'field', 'yard']);

// ---------- 할 일 (위에서부터 하나씩) ----------
const toolOf = o => o.kind === 'field' ? 'pick' : GATHER[o.kind] ? GATHER[o.kind].tool : null, givesOf = o => o.kind === 'field' ? { food: 2 } : GATHER[o.kind] ? GATHER[o.kind].gives : {};
const GOALS = [
  { id: 'chop',  title: '나무 3그루 베기', how: '나무를 하나씩 눌러요. 「베기」로 끌면 한꺼번에 맡겨요. 베면 짐터로 날라요.', tool: 'chop', done: s => s.stat.tree >= 3, prog: s => [s.stat.tree, 3] },
  { id: 'mine',  title: '돌 4개 모으기', how: '돌멩이나 바위를 눌러요. 「캐기」로 끌어도 돼요.', tool: 'mine', done: s => s.stat.stone >= 4, prog: s => [s.stat.stone, 4] },
  { id: 'fire',  title: '모닥불 놓기', how: '「짓기」에서 모닥불을 골라 빈 땅에 놓아요.', tool: 'build', build: 'fire', done: s => s.built('fire') > 0 },
  { id: 'soon',  title: '난파선 살피기', how: '바닷가 난파선에서 누가 불러요. 그 사람을 눌러요.', find: 'wreck', done: s => s.found('wreck') },
  { id: 'berry', title: '열매 9개 따기', how: '열매 덤불을 누르거나 「따기」로 칠해요. 둘이 나눠 가요.', tool: 'pick', done: s => s.stat.berry >= 9, prog: s => [s.stat.berry, 9] },
  { id: 'hut',   title: '오두막 짓기', how: '「짓기」에서 오두막을 놓아요. 손이 빈 사람은 모두 와서 거들어요.', tool: 'build', build: 'hut', done: s => s.built('hut') > 0 },
  { id: 'field', title: '밭 6칸 일구기', how: '「짓기」에서 밭을 고르고, 땅을 네모나게 끌어요.', tool: 'build', build: 'field', done: s => s.fields() >= 6, prog: s => [s.fields(), 6] },
  { id: 'bau',   title: '숲에서 부르는 사람 찾기', how: '깊은 숲에서 누가 손을 흔들어요. 그 사람을 눌러요.', find: 'lost1', done: s => s.found('lost1') },
  { id: 'store', title: '창고 짓기', how: '짐터에는 40개까지만 쌓여요. 창고는 여러 곳에 지을 수 있어요.', tool: 'build', build: 'store', done: s => s.built('store') > 0 },
  { id: 'dol',   title: '바위 언덕의 사람 찾기', how: '바위 언덕에도 한 사람이 있어요. 그 사람을 눌러요.', find: 'lost2', done: s => s.found('lost2') },
  { id: 'dock',  title: '낚시터 놓기', how: '「짓기」에서 낚시터를 골라 물가에 놓아요.', tool: 'build', build: 'dock', done: s => s.built('dock') > 0 },
  { id: 'mill',  title: '다 같이 풍차 세우기', how: '통나무 30개, 돌 20개가 들어요. 놓기만 하면 네 사람이 함께 지어요.', tool: 'build', build: 'mill', done: s => s.built('mill') > 0 },
];

class Sim {
  constructor(seed = 7) {
    this.seed = seed; this.R = mulberry32(seed * 7919 + 13); this.nid = 1;
    this.t = 0; this.day = 1; this.hour = 7; this.goal = 0; this.ended = false;
    this.res = { log: 0, stone: 0, food: 6 };
    this.stat = { tree: 0, stone: 0, berry: 0, log: 0, food: 0, hungry: 0 };
    this.obj = []; this.people = []; this.events = []; this.occ = new Map(); this.map = [];
    this.makeIsland(seed);
    this.addPerson('나', -1, this.camp[0], this.camp[1]);
  }

  // ---------- 섬 ----------
  zone(i, j) { const r = Math.hypot(i - C, j - C), a = Math.atan2(j - C, i - C); if (r < 6) return 'camp'; if (Math.cos(a - 3.7) > .55) return 'forest'; if (Math.cos(a - 5.4) > .6) return 'hill'; if (Math.cos(a - 1.5) > .5) return 'meadow'; return 'open'; }
  makeIsland(seed) {
    const R = mulberry32(seed), m = this.map; this.camp = [Math.round(C), Math.round(C)];
    const p1 = R() * 6, p2 = R() * 6;
    for (let i = 0; i < N; i++) { m[i] = []; for (let j = 0; j < N; j++) {
      const a = Math.atan2(j - C, i - C), d = Math.hypot(i - C, j - C) + 1.7 * Math.sin(a * 3 + p1) + 1.1 * Math.sin(a * 5 + p2) + .5 * Math.sin(a * 11);
      m[i][j] = d > 18.4 ? WATER : d > 16.2 ? SAND : R() < (this.zone(i, j) === 'meadow' ? .3 : .05) ? FLOWER : GRASS;
    } }
    const put = (kind, n, where, extra) => { for (let k = 0; k < 4000 && n > 0; k++) { const i = Math.floor(R() * N), j = Math.floor(R() * N); if (m[i][j] !== WATER && Math.hypot(i - C, j - C) > 3 && !this.at(i, j) && where(this.zone(i, j), m[i][j], Math.hypot(i - C, j - C))) { this.add(kind, i, j, extra && extra()); n--; } } };
    const land = t => t === GRASS || t === FLOWER;
    this.add('yard', this.camp[0], this.camp[1]);        // 짐터: 창고가 생길 때까지 여기에 쌓아요
    // 첫 연습용: 모닥불 자리 바로 옆 나무 다섯 그루와 돌
    for (const [k, a, b] of [['tree', -4, 0], ['tree', -4, 2], ['pine', -5, 1], ['tree', -3, 3], ['pine', -5, 3], ['pebble', 3, -2], ['pebble', 4, -1], ['pebble', 3, 0], ['rock', 5, -3], ['pebble', 5, 0], ['bush', 1, 5], ['bush', 3, 5], ['bush', 2, 6], ['bush', 0, 6]]) this.add(k, this.camp[0] + a, this.camp[1] + b, k === 'bush' ? { ripe: true } : null);
    // 찾아야 할 사람 셋
    const spot = (ok, score) => { let best = null, bs = 1e9; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) if (m[i][j] !== WATER && !this.at(i, j) && ok(this.zone(i, j), m[i][j], i, j)) { const s = score(i, j); if (s < bs) { bs = s; best = [i, j]; } } return best; };
    const w = spot((z, t) => t === SAND, (i, j) => Math.abs(i - C - 16) + Math.abs(j - C - 6)); this.add('wreck', w[0], w[1]);
    const b = spot((z, t) => land(t) && z === 'forest', (i, j) => Math.abs(Math.hypot(i - C, j - C) - 11.5) + Math.abs(i - C + 9)); this.add('lost1', b[0], b[1]);
    const d = spot((z, t) => land(t) && z === 'hill', (i, j) => Math.abs(Math.hypot(i - C, j - C) - 12) + Math.abs(j - C + 9)); this.add('lost2', d[0], d[1]);
    put('bigpine', 9, (z, t) => land(t) && z === 'forest'); put('pine', 42, (z, t) => land(t) && z === 'forest'); put('tree', 16, (z, t) => land(t) && z === 'forest');
    put('tree', 24, (z, t, r) => land(t) && (z === 'open' || z === 'meadow') && r > 7); put('pine', 8, (z, t) => land(t) && z === 'open');
    put('rock', 14, (z, t) => land(t) && z === 'hill'); put('rock', 4, (z, t) => land(t) && z === 'open'); put('pebble', 12, (z, t) => t === SAND); put('pebble', 8, (z, t) => land(t) && z === 'hill');
    put('bush', 9, (z, t) => land(t) && z === 'meadow', () => ({ ripe: true })); put('bush', 5, (z, t) => land(t) && z === 'open', () => ({ ripe: true }));
    // 아무도 갇히지 않게: 찾을 사람까지 길이 없으면 막는 나무를 치워요
    for (const o of this.obj.filter(o => FOLK[o.kind])) while (!this.reach(this.camp, o)) { const g = this.obj.filter(q => GATHER[q.kind] && Math.hypot(q.i - o.i, q.j - o.j) < 20).sort((x, y) => Math.hypot(x.i - o.i, x.j - o.j) - Math.hypot(y.i - o.i, y.j - o.j))[0]; if (!g) break; this.drop(g); }
  }
  add(kind, i, j, extra) { const o = Object.assign({ id: this.nid++, kind, i, j, w: (BUILD[kind] || {}).w || 1, hp: 0 }, extra); this.obj.push(o); this.setOcc(o); return o; }
  setOcc(o) { for (let a = 0; a < o.w; a++) for (let b = 0; b < o.w; b++) this.occ.set((o.i + a) * 100 + o.j + b, o); }
  drop(o) { this.obj.splice(this.obj.indexOf(o), 1); for (let a = 0; a < o.w; a++) for (let b = 0; b < o.w; b++) if (this.occ.get((o.i + a) * 100 + o.j + b) === o) this.occ.delete((o.i + a) * 100 + o.j + b); this.ev('gone', { o }); }
  at(i, j) { return this.occ.get(i * 100 + j); }
  ground(i, j) { return this.map[i] === undefined || this.map[i][j] === undefined ? WATER : this.map[i][j]; }
  blocked(i, j, thru) { if (this.ground(i, j) === WATER) return true; const o = this.at(i, j); return !!o && !(thru && o.mark) && !SOLID_WALKABLE.has(o.kind) && !(BUILD[o.kind] && !o.done); }   // 짓는 중인 터는 지나갈 수 있어요
  ev(type, d = {}) { this.events.push(Object.assign({ type }, d)); }
  built(k) { return this.obj.filter(o => o.kind === k && o.done).length; }
  depots() { const L = this.obj.filter(o => o.kind === 'store' && o.done); return L.length ? L : this.obj.filter(o => o.kind === 'yard'); }     // 짐을 내려놓는 곳: 창고들, 없으면 짐터
  depot() { return this.depots()[0] || null; }
  held(k) { return this.people.reduce((n, p) => n + (p.carry && p.carry.k === k ? p.carry.n : 0), 0); }      // 나르는 중인 것
  full(k) { return this.res[k] + this.held(k) >= this.cap(); }
  found(k) { return !this.obj.some(o => o.kind === k); }
  fields() { return this.built('field'); }
  cap() { return BASE_CAP + STORE_CAP * this.built('store'); }
  isDay() { return this.hour >= 6 && this.hour < 19; }

  addPerson(name, look, i, j) { const p = { id: this.nid++, name, look, i, j, path: [], st: 'idle', job: null, t: 0, wait: 0, dir: 1, front: true, pref: 'any', hungry: false, rested: false }; this.people.push(p); return p; }

  // ---------- 길 찾기: 한 번에 온 섬까지의 거리를 재요 ----------
  flood(si, sj, thru) {                         // thru: 베기로 한 나무는 곧 없어질 테니 지나가 봐요
    const D = new Float32Array(N * N).fill(1e9), P = new Int32Array(N * N).fill(-1), B = [[]]; const s = si * N + sj; D[s] = 0; B[0].push(s);
    for (let b = 0; b < B.length; b++) for (let q = 0; B[b] && q < B[b].length; q++) {
      const c = B[b][q]; if (D[c] < b) continue; const i = Math.floor(c / N), j = c % N;
      for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { if (!a && !e) continue; const x = i + a, y = j + e; if (x < 0 || y < 0 || x >= N || y >= N || this.blocked(x, y, thru)) continue; if (a && e && (this.blocked(i + a, j, thru) || this.blocked(i, j + e, thru))) continue;
        const d = b + (a && e ? 14 : 10), k = x * N + y; if (d < D[k]) { D[k] = d; P[k] = c; (B[d] = B[d] || []).push(k); } }
      }
    return { D, P };
  }
  pathTo(F, i, j) { const out = []; let c = i * N + j; while (c >= 0) { out.push([Math.floor(c / N), c % N]); c = F.P[c]; } return out.reverse(); }
  sides(o) { const out = [], w = o.w; for (let a = -1; a <= w; a++) for (let b = -1; b <= w; b++) if (a < 0 || b < 0 || a === w || b === w) { if (w === 1 || !((a < 0 || a === w) && (b < 0 || b === w))) out.push([o.i + a, o.j + b]); } return out; }
  bestSide(o, F, me, share) {
    let best = null, bd = 1e8;
    for (const [i, j] of this.sides(o)) { if (i < 0 || j < 0 || i >= N || j >= N || this.blocked(i, j)) continue; if (!share && this.people.some(p => p !== me && p.job && p.job.si === i && p.job.sj === j)) continue; const d = F.D[i * N + j] + ((i - o.i) * (j - o.j) && o.w === 1 ? 3 : 0) + (o.w > 1 && (i < o.i || j < o.j) ? 90 : 0);   // 큰 건물은 되도록 앞쪽에 서요
      if (d < bd) { bd = d; best = [i, j, F.D[i * N + j]]; } }
    return best;
  }
  reach(from, o) { const F = this.flood(from[0], from[1]); return this.sides(o).some(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && F.D[i * N + j] < 1e8); }

  // ---------- 플레이어가 하는 일: 땅에 칠하기, 놓기, 지우기 ----------
  canMark(o, tool) { if (o.kind === 'field') return tool === 'pick' && !!o.ripe; const G = GATHER[o.kind]; if (G) return G.tool === tool && !(o.kind === 'bush' && !o.ripe); return false; }
  mark(list) { let n = 0; for (const o of list) if (!o.mark) { o.mark = true; o.stuck = false; n++; } if (n) { this.wake(); this.ev('marked', { n }); } return n; }
  // 한 사람에게 콕 집어 시키기: 들고 있던 짐을 내려놓고 바로 가요
  order(p, o) {
    const tool = toolOf(o); if (FOLK[o.kind]) o.mark = true; else if (tool && this.canMark(o, tool)) { o.mark = true; o.stuck = false; } else if (!(BUILD[o.kind] && !o.done) && !(o.kind === 'dock' && o.done)) return false;
    if (o.w === 1) for (const q of this.crewOf(o)) if (q !== p) this.free(q); p.want = o.id; if (!this.night) { this.free(p); p.wait = .05; } this.ev('marked', { n: 1 }); return true;
  }
  find(o) { if (!FOLK[o.kind] || o.mark) return false; o.mark = true; this.wake(); this.ev('marked', { n: 1 }); return true; }
  erase(list) {
    let n = 0;
    for (const o of list.slice()) {
      if (o.mark && !FOLK[o.kind]) { o.mark = false; n++; }
      else if (BUILD[o.kind] && (!o.done || o.kind === 'field' || o.kind === 'lamp')) { if (o.paid) for (const k in BUILD[o.kind].cost) this.res[k] = Math.min(this.cap(), this.res[k] + BUILD[o.kind].cost[k]); if (o.kind === 'field' && o.done) { this.map[o.i][o.j] = GRASS; this.ev('ground', { i: o.i, j: o.j }); } this.drop(o); n++; }
      else continue;
      for (const p of this.people) if (p.job && p.job.o === o) this.free(p);
    }
    return n;
  }
  canErase(o) { return (o.mark && !FOLK[o.kind]) || (!!BUILD[o.kind] && (!o.done || o.kind === 'field' || o.kind === 'lamp')); }
  canPlace(kind, i, j) {
    const B = BUILD[kind];
    for (let a = 0; a < B.w; a++) for (let b = 0; b < B.w; b++) { const o = this.at(i + a, j + b), g = this.ground(i + a, j + b);
      if (o && o.kind === 'yard') return '짐을 쌓는 자리예요'; if (o && o.kind !== 'stump') return '자리가 있어요';
      if (B.water) { if (g !== WATER) return '바닷가 물 위에 놓아요'; } else if (g === WATER) return '물 위에는 못 지어요';
      if (kind === 'field' && g === SAND) return '모래에는 밭을 못 일궈요'; }
    if (B.water && !this.sides({ i, j, w: 1 }).some(([a, b]) => Math.abs(a - i) + Math.abs(b - j) === 1 && !this.blocked(a, b))) return '땅에 붙은 물에 놓아요';
    if (B.water && (i < 1 || j < 1 || i >= N - 1 || j >= N - 1)) return '너무 멀어요';
    return '';
  }
  place(kind, i, j) { if (this.canPlace(kind, i, j)) return null; const B = BUILD[kind]; for (let a = 0; a < B.w; a++) for (let b = 0; b < B.w; b++) { const s = this.at(i + a, j + b); if (s) this.drop(s); } const o = this.add(kind, i, j, { done: false, paid: false }); this.wake(); this.ev('placed', { o }); return o; }
  wake() { for (const p of this.people) if (p.st === 'idle') p.wait = Math.min(p.wait, .15 + this.R() * .3); }
  lacks(o) { if (o.paid) return null; const out = {}; let any = false; for (const [k, n] of Object.entries(BUILD[o.kind].cost)) if (this.res[k] < n) { out[k] = n - this.res[k]; any = true; } return any ? out : null; }
  crewOf(o) { return this.people.filter(p => p.job && p.job.o === o); }

  // ---------- 손이 빈 사람이 스스로 일을 골라요 ----------
  jobsFor(p) {
    const J = [], full = k => this.full(k); let waiting = true;
    for (const o of this.obj) {
      const n = this.people.reduce((s, q) => s + (q.job && q.job.o === o ? 1 : 0), 0), B = BUILD[o.kind], G = GATHER[o.kind];
      if (FOLK[o.kind]) { if (o.mark && !n) J.push([o, 'find', -60]); }
      else if (G) { if (o.mark && !n && !full(Object.keys(G.gives)[0])) J.push([o, G.tool, 60]); }
      else if (B && !o.done) { if (n < B.crew && (o.paid || (waiting && !this.lacks(o)))) J.push([o, 'build', o.kind === 'field' ? 40 : 0]); else if (!o.paid && !n && B.cost.log && this.lacks(o)) waiting = o.kind === 'mill' ? waiting : false; }   // 먼저 놓은 터가 재료를 먼저 써요
      else if (o.kind === 'field') { if (o.ripe && !n && !full('food')) J.push([o, 'reap', o.mark ? -40 : 20]); }
      else if (o.kind === 'dock') { if (!n && !full('food')) J.push([o, 'fish', 900]); }
    }
    const bonus = { chop: ['chop'], mine: ['mine'], eat: ['pick', 'reap', 'fish'], build: ['build'] }[p.pref] || [];
    return J.map(([o, what, s]) => [o, what, s - (bonus.includes(what) ? (what === 'fish' ? 860 : 250) : 0)]);
  }
  // 손에 든 것이 있으면: 가까이에 같은 것이 더 있고 들 수 있으면 마저 들고, 아니면 짐터나 창고로 날라요
  haul(p) {
    const c = p.carry, F = this.flood(Math.round(p.i), Math.round(p.j)); let best = null, bs = 70;
    if (c.k !== 'log') for (const [o, what] of this.jobsFor(p)) { const n = what === 'fish' ? 0 : givesOf(o)[c.k] || 0; if (!n || c.n + n > HOLD[c.k]) continue; const s = this.bestSide(o, F, p); if (s && s[2] < bs) { bs = s[2]; best = { o, what, si: s[0], sj: s[1] }; } }
    if (!best) { let o = null, s = null; for (const d of this.depots()) { const q = this.bestSide(d, F, p, true); if (q && (!s || q[2] < s[2])) { o = d; s = q; } } o = o || this.depot(); if (!s || s[2] > 1e8) { if (o && (p.lost = (p.lost || 0) + 1) < 20) { p.wait = 1; return; } this.unload(p, o || p); return; } best = { o, what: 'store', si: s[0], sj: s[1] }; }
    p.lost = 0; p.job = best; p.path = this.pathTo(F, best.si, best.sj); p.st = 'walk'; p.t = 0; p.beats = 0;
  }
  take(p, k, n) { if (p.carry && p.carry.k === k) p.carry.n += n; else p.carry = { k, n }; this.ev('take', { p, k, n }); }
  unload(p, o) { const c = p.carry; p.carry = null; if (c) this.gain(c.k, c.n, o, p); }
  think(p) {
    if (p.carry) return this.haul(p);
    let J = this.jobsFor(p); if (p.want) { const w = J.filter(j => j[0].id === p.want); p.want = 0; if (w.length) J = w; } if (!J.length) { p.wait = .8 + this.R() * .6; this.idle(p); return; }
    const F = this.flood(Math.round(p.i), Math.round(p.j)); let best = null, bs = 1e9, T = null; const later = o => { T = T || this.flood(Math.round(p.i), Math.round(p.j), true); const s = this.bestSide(o, T, p, true); return !!s && s[2] < 1e8; };   // 앞의 나무를 베면 닿는 곳은 막힌 게 아니에요
    for (const [o, what, base] of J) { const s = this.bestSide(o, F, p); if (!s || s[2] > 1e8) { if (o.mark || (BUILD[o.kind] && !o.done)) o.stuck = !this.crewOf(o).length && !later(o); continue; } o.stuck = false; const v = base + s[2]; if (v < bs) { bs = v; best = { o, what, si: s[0], sj: s[1] }; } }
    if (!best) { p.wait = 1.2; this.idle(p); return; }
    const o = best.o; if (best.what === 'build' && !o.paid) { for (const [k, n] of Object.entries(BUILD[o.kind].cost)) this.res[k] -= n; o.paid = true; this.ev('paid', { o }); }
    p.job = best; p.path = this.pathTo(F, best.si, best.sj); p.st = 'walk'; p.t = 0; p.beats = 0;
  }
  idle(p) { if (p.st !== 'idle') { p.st = 'idle'; p.t = 0; } if (this.R() < .25) { const i = Math.round(p.i) + Math.floor(this.R() * 3) - 1, j = Math.round(p.j) + Math.floor(this.R() * 3) - 1; if (!this.blocked(i, j) && !(i !== Math.round(p.i) && j !== Math.round(p.j)) && Math.hypot(i - this.home()[0], j - this.home()[1]) < 14) p.path = [[i, j]]; } }
  free(p) { p.job = null; p.st = 'idle'; p.t = 0; p.wait = .1 + this.R() * .15; p.path = []; }
  home() { const f = this.obj.find(o => o.kind === 'fire' && o.done); return f ? [f.i, f.j] : this.camp; }
  speed(p) { return (p.hungry ? .6 : 1) * (p.rested ? 1.2 : 1); }

  gain(k, n, o, p) { const c = this.cap(), was = this.res[k]; this.res[k] = Math.min(c, was + n); if (this.stat[k] !== undefined) this.stat[k] += n; this.ev('gain', { k, n, o, p }); if (was < c && this.res[k] >= c) this.ev('full', { k }); }
  beat(p) {                                     // 한 번 휘두를 때마다
    const { o, what } = p.job; p.beats++; if (what !== 'store') { this.ev('hit', { o, p, what }); o.hp++; }
    if (what === 'find') { if (o.hp >= 3) { const F = FOLK[o.kind]; const q = { i: o.i, j: o.j }; this.release(o); this.drop(o); const n = this.addPerson(F.name, F.look, q.i, q.j); n.wait = 1.5; this.ev('joined', { p: n, say: F.hello }); } return; }
    if (what === 'build') { if (o.hp >= BUILD[o.kind].beats) this.finish(o); return; }
    if (what === 'reap') { if (o.hp >= 3) { o.hp = 0; o.ripe = false; o.mark = false; o.grow = 0; this.take(p, 'food', 2); this.release(o); } return; }
    if (what === 'fish') { if (p.beats % 6 === 0) { o.hp = 0; this.take(p, 'food', 1); if (p.carry.n >= 4 || this.full('food') || this.jobsFor(p).some(j => j[1] !== 'fish')) this.release(o); } return; }
    if (what === 'store') { this.unload(p, o); this.free(p); return; }
    const G = GATHER[o.kind]; if (o.hp < G.beats) return;
    for (const [k, n] of Object.entries(G.gives)) this.take(p, k, n);
    this.release(o); o.mark = false; o.hp = 0;
    if (o.kind === 'bush') { o.ripe = false; o.back = this.t + (DAY_SEC + NIGHT_SEC) * 1.6; this.stat.berry += 3; }
    else { const tree = G.tool === 'chop', { i, j, kind } = o; if (tree) this.stat.tree++; this.drop(o); if (tree) this.add('stump', i, j, { was: kind, back: this.t + (DAY_SEC + NIGHT_SEC) * 3.5 }); }
  }
  release(o) { for (const p of this.people) if (p.job && p.job.o === o) this.free(p); }
  finish(o) {
    o.done = true; o.hp = 0; this.release(o);
    if (o.kind === 'field') { o.grow = 0; o.ripe = false; this.map[o.i][o.j] = TILL; this.ev('ground', { i: o.i, j: o.j }); }
    if (this.blocked(o.i, o.j)) for (const p of this.people) if (this.at(Math.round(p.i), Math.round(p.j)) === o) { const s = this.sides(o).filter(([i, j]) => !this.blocked(i, j)).sort((a, b) => Math.hypot(a[0] - p.i, a[1] - p.j) - Math.hypot(b[0] - p.i, b[1] - p.j))[0]; if (s) { [p.i, p.j] = s; } }
    for (const p of this.people) if (p.st === 'walk' || p.path.length) { if (p.path.some(([i, j]) => this.at(i, j) === o) && this.blocked(o.i, o.j)) this.free(p); }
    if (o.kind === 'store') { const y = this.obj.find(q => q.kind === 'yard'); if (y) { this.release(y); this.drop(y); } }    // 쌓아 둔 것은 창고로
    this.ev('built', { o });
  }

  // ---------- 하루: 저녁이면 불가에 모여 먹고, 자고, 아침에 일어나요 ----------
  goHome() {
    const [hi, hj] = this.home(), used = new Set(); this.night = 'gather';
    for (const p of this.people) { p.job = null; p.path = []; const F = this.flood(Math.round(p.i), Math.round(p.j)); let b = null, bd = 1e9; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const i = hi + a, j = hj + c, k = i * 100 + j; if ((!a && !c) || used.has(k) || i < 0 || j < 0 || i >= N || j >= N || F.D[i * N + j] > 1e8 || this.at(i, j)) continue; const d = Math.abs(Math.hypot(a, c) - 1.4) * 40 + F.D[i * N + j] * .05; if (d < bd) { bd = d; b = [i, j]; } } p.st = 'home'; p.t = 0; if (b) { used.add(b[0] * 100 + b[1]); p.path = this.pathTo(F, b[0], b[1]); } }
    this.ev('dusk');
  }
  supper() { for (const p of this.people) if (p.carry) this.unload(p, this.depot() || p); const need = this.people.length * EAT, ate = Math.min(need, this.res.food); this.res.food -= ate; const short = need - ate; const hungry = Math.ceil(short / EAT); this.people.forEach((p, k) => { p.hungry = k >= this.people.length - hungry; p.st = 'eat'; p.t = 0; }); if (short) this.stat.hungry++; this.ev('supper', { need, short, hungry }); this.night = 'eat'; }
  morning() { this.day++; const beds = this.built('hut') * 2; this.people.forEach((p, k) => { p.rested = k < beds; this.free(p); p.wait = .2 + k * .25; }); this.night = null; this.ev('morning', { day: this.day, rested: Math.min(beds, this.people.length) }); }
  clock(dt) {
    const was = this.hour; this.hour += this.hour >= 6 && this.hour < 20 ? dt * 14 / DAY_SEC : dt * 10 / NIGHT_SEC;
    if (was < 19 && this.hour >= 19) this.goHome();
    if (was < 20 && this.hour >= 20) this.supper();
    if (was < 21.5 && this.hour >= 21.5) { this.night = 'sleep'; const beds = this.built('hut') * 2; this.people.forEach((p, k) => { p.st = 'sleep'; p.t = 0; p.inHut = k < beds; }); this.ev('sleep'); }
    if (this.hour >= 24) this.hour -= 24;
    if (was < 6 && this.hour >= 6) this.morning();
  }

  // ---------- 매 순간 ----------
  step(dt) {
    this.t += dt; this.clock(dt);
    for (const p of this.people) this.stepPerson(p, dt);
    for (const o of this.obj.slice()) {
      if (o.kind === 'field' && o.done && !o.ripe && this.hour >= 6 && this.hour < 20) { o.grow += dt; if (o.grow >= GROW) { o.ripe = true; this.wake(); this.ev('ripe', { o }); } }
      else if (o.back && this.t >= o.back) { if (o.kind === 'bush') { o.ripe = true; o.back = 0; this.ev('regrow', { o }); } else if (o.kind === 'stump' && !this.people.some(p => Math.abs(p.i - o.i) < 1.2 && Math.abs(p.j - o.j) < 1.2)) { const { i, j, was } = o; this.drop(o); this.ev('regrow', { o: this.add(was, i, j) }); } }
    }
    const G = GOALS[this.goal]; if (G && G.done(this)) { this.goal++; this.ev('goal', { G, next: GOALS[this.goal] }); if (!GOALS[this.goal] && !this.ended) { this.ended = true; this.ev('end'); } }
  }
  face(p, x, y) { const dx = x - p.i, dy = y - p.j, sx = dx - dy, sy = dx + dy; if (Math.abs(sx) > .05) p.dir = sx > 0 ? 1 : -1; p.front = sy >= -.05; }
  stepPerson(p, dt) {
    p.t += dt;
    if (p.path.length) {
      let left = WALK * this.speed(p) * dt * (p.st === 'home' ? 1.5 : 1);
      while (left > 0 && p.path.length) { const [i, j] = p.path[0], d = Math.hypot(i - p.i, j - p.j); if (d > .02) this.face(p, i, j); if (d <= left) { p.i = i; p.j = j; left -= d; p.path.shift(); if (p.path.length && this.blocked(p.path[0][0], p.path[0][1])) { if (p.st === 'home') p.path = []; else this.free(p); return; } } else { p.i += (i - p.i) / d * left; p.j += (j - p.j) / d * left; left = 0; } }
      p.moving = true; if (p.path.length) return;
    }
    p.moving = false;
    if (p.st === 'walk') { if (!p.job || !this.obj.includes(p.job.o)) return this.free(p); p.st = 'work'; p.t = 0; }
    if (p.st === 'work') {
      const { o, what } = p.job, G = GATHER[o.kind], beat = (what === 'store' ? .35 : what === 'fish' ? 1.6 : what === 'find' ? .6 : G ? G.beat : .6) / this.speed(p); this.face(p, o.i + (o.w - 1) / 2, o.j + (o.w - 1) / 2); p.beat = beat;
      if (p.t >= beat) { p.t -= beat; this.beat(p); }
      return;
    }
    if (p.st === 'home' || p.st === 'eat') { const h = this.home(); this.face(p, h[0], h[1]); return; }
    if (p.st === 'idle' && !this.night) { p.wait -= dt; if (p.wait <= 0) this.think(p); }
  }
  doing(p) {                                    // 사람 칸에 적는 말
    if (p.st === 'sleep') return p.inHut ? '오두막에서 자요' : '불가에서 자요'; if (p.st === 'eat') return '저녁 먹어요'; if (p.st === 'home') return '불가로 가요';
    if (!p.job) return '할 일이 없어요'; const w = { chop: '나무 베기', mine: '돌 캐기', pick: '열매 따기', reap: '당근 거두기', fish: '낚시', find: '사람 찾기', store: p.carry && { log: '통나무 나르기', stone: '돌 나르기', food: '먹을거리 나르기' }[p.carry.k] }[p.job.what]; return p.job.what === 'build' ? BUILD[p.job.o.kind].name + ' 짓기' : w;
  }
  idleCount() { return this.night ? 0 : this.people.filter(p => !p.job && p.t > 1.5).length; }

  // ---------- 저장 ----------
  save() { const { seed, nid, t, day, hour, goal, ended, res, stat, map, night, camp } = this; return JSON.stringify({ v: 1, seed, nid, t, day, hour, goal, ended, res, stat, map, night, camp, obj: this.obj, people: this.people.map(p => Object.assign({}, p, { job: null, path: [], st: night ? p.st : 'idle' })) }); }
  static load(s) { const d = JSON.parse(s); if (d.v !== 1) return null; const g = Object.create(Sim.prototype); Object.assign(g, d); delete g.v; g.R = mulberry32(d.seed + Math.floor(d.t)); g.events = []; g.occ = new Map(); for (const o of g.obj) g.setOcc(o); g.addYard(); return g; }
  // 짐터가 없던 옛 저장: 모닥불 가까운 빈자리에 만들어요
  addYard() { if (this.depot()) return; const [ci, cj] = this.camp; let b = null, bd = 1e9; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { const d = Math.hypot(i - ci, j - cj); if (d < bd && this.ground(i, j) !== WATER && !this.at(i, j)) { bd = d; b = [i, j]; } } if (b) this.add('yard', b[0], b[1]); }
}
root.SEA = { Sim, toolOf, givesOf, N, GATHER, BUILD, FOLK, GOALS, PREF, WATER, GRASS, FLOWER, SAND, DIRT, TILL, GROW, EAT, clamp };
if (typeof module !== 'undefined') module.exports = root.SEA;
})(typeof window !== 'undefined' ? window : globalThis);
