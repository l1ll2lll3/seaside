// 바닷가 섬 3D 판 — 규칙(sim.js)의 지금 모습을 유니티가 읽는 숫자와 글줄로 바꿔요
// 화면을 몰라서 브라우저와 node(유니티 편집기에서 볼 때)가 함께 써요. 받는 쪽은 unity/Assets/Scripts/Link.cs, World.cs
(function (root) {
'use strict';
const SEA = root.SEA || require('../../new/src/sim.js'), { BUILD, GATHER, FOLK, HERD, GROW, SLEN, N } = SEA;
const LEN = 1360, REST = 1340, LEA = 512, HEAD = 40, STRIDE = 20, MAXP = 20, STEP = .05, SEASON = ['autumn', 'winter', 'spring', 'summer'];
const MARK = { chop: 1, mine: 2, pick: 3 };
const WHAT = { chop: 2, mine: 3, pick: 4, reap: 4, collect: 4, fish: 5, build: 6, bunk: 6, forge: 6, angle: 19, pull: 4, catch: 4, clip: 4, cook: 9, take: 8, tap: 8, milk: 4, brush: 4, cull: 4, shear: 4, seek: 4, basket: 4, lay: 8, find: 13 };        // 나머지(나르고 싣는 일)는 8
const CARRY = { log: 1, stone: 2, fish: 3, carrot: 4, berry: 5, copper: 6, wheat: 7, grill: 8, bread: 9, egg: 10, milk: 11, juice: 12, beer: 13, grape: 14, gjuice: 15, wine: 16, chicken: 17, flour: 18, kid: 19, cheese: 20, gmeat: 21, ewe: 28, sweater: 24, hat: 24, wool: 22, quilt: 23, scarf: 24, straw: 25, live: 26, fowl: 26, wegg: 27, crab: 29, mak: 30, clam: 31, octo: 32, food: 4 };
const SIT = { hammer: 6, give: 8, pour: 18, stomp: 0, knit: 14, stand: 0, walk: 1, cook: 9, lie: 11, sit: 14, toast: 15, talk: 16, eat: 17, work: 18, hold: 0 }, ROOM_AT = 200, FOOD = { grill: 0, bread: 1, egg: 2, carrot: 3, berry: 4, fish: 5, chicken: 6, cheese: 7, gmeat: 8, soup: 9, jeon: 10 }, DRINKS = ['water', 'milk', 'juice', 'beer', 'wine', 'gjuice', 'mak'];      // 오두막 안의 자세. 방은 섬에서 먼 (200, 200)에 있어요
const SHIPS = 440, PHASE = { board: 4, load: 0, sail: 1, deal: 0, angle: 2, feast: 3 };        // 배 세 척까지: 440번부터 열두 칸씩
const r2 = v => Math.round(v * 100) / 100;

const EVE = () => root.EVENING || require('../../new/src/evening.js');
const INS = () => root.INSIDE || require('../../new/src/inside.js');
class Feed {
  constructor() { this.out = []; this.reset(null); }
  reset(sim) { this.sim = sim; this.seen = new Map(); this.turn = 0; this.was = new Map(); this.shipWas = new Map(); this.wasMat = ''; this.out.length = 0; this.out.push('C'); if (sim) { this.land(); this.sync(true); } }
  land() { const s = this.sim, L = [], Z = []; for (let i = 0; i < N; i++) { let a = '', b = ''; for (let j = 0; j < N; j++) { const g = s.map[i][j]; a += g === SEA.TILL || g === SEA.DIRT ? SEA.GRASS : g; b += { forest: 1, hill: 2, meadow: 3 }[s.zone(i, j)] || 0; } L.push(a); Z.push(b); } this.out.push(`M|${N}|${L.join('')}|${Z.join('')}`); }
  line(o) {
    const s = this.sim, B = BUILD[o.kind], G = GATHER[o.kind], hp = B && !o.done ? Math.round(o.hp / B.beats * 100) : 0; let a = 0, b = 0, c = 0;
    if (o.kind === 'field') { a = { wheat: 1, grape: 2 }[o.crop] || 0; b = o.ripe ? 100 : Math.min(95, Math.floor((o.grow || 0) / SEA.growOf(o) * 20) * 5); }
    else if (o.kind === 'bush') a = o.ripe ? 1 : 0; else if (o.kind === 'fire') { a = o.wood || 0; b = s.woodNight() * SLEN; }
    else if (o.kind === 'mill') a = { flour: 1, light: 2 }[o.role] || 0; else if (HERD[o.kind]) { a = o.feed || 0; b = (o.out || 0) + (o.meal === 'wheat' ? 100 : 0); c = (o.extra || 0) + (o.young ? 20 : 0); }
    else if (o.kind === 'net') a = o.haul ? 3 : o.set ? 2 : 1;
    else if (o.kind === 'yard') { a = Math.min(40, s.res.log); b = Math.min(40, s.res.stone); c = Math.min(40, s.res.food); }
    else if (o.kind === 'ranch') { const L = o.wools || []; L.forEach((w, k) => { a += Math.min(4, w) * 5 ** k; }); b = L.length; c = s.crewOf(o).some(p => p.st === 'work') ? 1 : 0; }
    else if (SEA.STEPS[o.kind]) { const q = s.craft(o); if (q) { a = (q.k === 1 || q.k === 2) && q.r === 'wine' ? 5 + q.k : (q.k === 1 || q.k === 2) && q.r === 'mak' ? 3 - q.k : q.k; b = Math.round(q.u * 20) * 5; const L = o.casks || [], r = L.filter(c => s.ripe(c)).length; c = o.casks || o.kind === 'brewery' ? L.length * 10 + r : 0; } }
    else if (o.kind === 'forge') { a = o.make ? 1 : 0; b = o.beat || 0; }
    else if (o.kind === 'store') { let n = 0; for (const k in s.res) n += s.res[k]; a = Math.min(8, Math.ceil(n / 60)); }
    else if (o.kind === 'bridge') { a = o.way === 'j' ? 1 : 0; b = o.cells ? o.cells.length : 1; }
    else if (SEA.isShip(o)) { let n = 0; for (const k in o.cargo || {}) if (!['kid', 'fowl', 'live', 'straw', 'ewe', 'dog'].includes(k)) n += o.cargo[k]; a = Math.min(8, Math.ceil(n / 50)); const g = o.cargo || {}; c = (g.kid || 0) + Math.min(3, (g.fowl || 0) + (g.live || 0)) * 10 + Math.min(3, Math.ceil(((g.straw || 0) + (o.feed && o.feed.straw || 0)) / 8)) * 100 + Math.min(5, g.ewe || 0) * 1000 + (g.dog ? 1e4 : 0); }
    else if (o.kind === 'goat') { const q = o.act; a = s.grown(o) ? 1 : 0; b = o.up ? 2 : (o.path || []).length ? 0 : { graze: 1, hay: 1, drink: 1, rest: 3, doze: 4, sleep: 4, hop: 5, nurse: 6, butt: 7 }[q] || 0; c = (o.name ? 1 : 0) + (o.c || 0) * 2; }
    else if (o.kind === 'fowl') { const q = o.act; a = (s.grown(o) ? 1 : 0) + (o.cock ? 2 : 0); b = o.on ? 5 : (o.path || []).length ? 0 : { peck: 1, drink: 1, rest: 2, lay: 2, brood: 2, sleep: 2, dust: 3, crow: 4, roost: 6 }[q] || 0; c = (o.c || 0) + (o.perch && (q === 'roost' || q === 'crow') ? o.perch * 10 : 0); }        // 몸짓은 World.cs의 Goat와 Fowl이 그려요
    else if (o.kind === 'cote') { a = !o.done || s.leaPh === 'call' || s.hour > 5 && s.hour < 18 || s.ewes.some(e => e.m !== 'in') ? 0 : 1; b = s.ewes.some(e => e.m === 'in') ? 1 : 0; c = Math.min(8, Math.ceil((o.wool || 0) / 30)); }
    else if (o.kind === 'reed') { a = o.low > s.t ? 1 + Math.floor((1 - s.reedUp(o)) * 7.99) : 0; b = o.wet || 0; } else if (o.kind === 'nest') a = o.n || 0; else if (SEA.SHORE[o.kind]) a = s.crewOf(o).some(p => p.st === 'work') ? 1 : 0; else if (o.kind === 'hay') a = Math.ceil((o.n || 0) / 4);
    else if (FOLK[o.kind]) a = FOLK[o.kind].look;
    const mark = o.stuck && (o.mark || B && !o.done) ? 4 : o.mark ? FOLK[o.kind] ? 0 : MARK[SEA.toolOf(o)] || 0 : 0, raft = SEA.isShip(o);
    return `O|${o.id}|${o.kind}|${raft ? r2(o.i) : o.i}|${raft ? r2(o.j) : o.j}|${o.w}|${(o.done ? 1 : 0) | (o.paid ? 2 : 0)}|${hp}|${mark}|${a}|${b}|${c}|${o.kind === 'goat' || o.kind === 'fowl' ? `${o.face ? Math.round(Math.atan2(o.face[0], -o.face[1]) * 180 / Math.PI) : 135},${o.on || 0}` : (o.herd || []).map(q => q.c * 10 + SEA.HABITS.indexOf(q.h) + 1).join(',')}`;
  }
  put(o) { const t = this.line(o); if (this.seen.get(o.id) !== t) { this.seen.set(o.id, t); this.out.push(t); } }
  sync(all) {                                    // 물건은 여러 장면에 나눠서 살펴봐요. 바뀐 것만 보내요
    const L = this.sim.obj, n = this.turn = (this.turn + 1) % 6; for (let k = 0; k < L.length; k++) if (all || k % 6 === n) this.put(L[k]);
    if (all || n === 0) { if (this.seen.size > L.length) { const live = new Set(L.map(o => o.id)); for (const id of [...this.seen.keys()]) if (!live.has(id)) { this.seen.delete(id); this.out.push(`X|${id}|0`); } } }
  }
  event(e) {
    const o = e.o, live = o && o.id !== undefined;
    if (e.type === 'gone') { if (this.seen.has(o.id)) { this.seen.delete(o.id); this.out.push(`X|${o.id}|${/tree|pine|reed/.test(o.kind) && o.mark === false ? 1 : 0}`); } return; }
    if (live && this.sim.obj.includes(o)) this.put(o); const at = live ? o : e.f || e.p || {}, mid = live ? (o.w - 1) / 2 : 0;
    this.out.push(`E|${e.type}|${e.what || e.k || e.s || e.to || e.r || ''}|${live ? o.id : e.p ? e.p.id : e.f ? e.f.id : 0}|${r2((at.i || 0) + mid)}|${r2((at.j || 0) + mid)}|${e.n || 0}|${live ? o.kind : ''}`);
  }
  ghost(kind, i, j, ok, cells, way) { const t = kind ? `G|${kind}|${i}|${j}|${ok ? 1 : 0}|${cells ? cells.map(c => c.join(',')).join(';') : ''}|${way === 'j' ? 1 : 0}` : 'G|'; if (t !== this.wasGhost) { this.wasGhost = t; this.out.push(t); } }
  take() { if (!this.out.length) return ''; const s = this.out.join('\n'); this.out.length = 0; return s; }

  // 규칙은 1초에 20번 움직여요. 그 사이를 부드럽게 잇도록, 한 걸음 전 자리를 기억해요
  before() { for (const p of this.sim.people) { const w = this.was.get(p.id) || {}; w.i = p.i; w.j = p.j; this.was.set(p.id, w); } for (const f of this.sim.ships()) this.shipWas.set(f.id, { i: f.i, j: f.j }); }
  shipAt(f, acc) { const w = this.shipWas.get(f.id), k = SEA.clamp(acc / STEP, 0, 1); const [i, j] = w && Math.hypot(w.i - f.i, w.j - f.j) < 2 ? [w.i + (f.i - w.i) * k, w.j + (f.j - w.j) * k] : [f.i, f.j], L = this.sim.lie(f) || [0, 0]; return [i + L[0], j + L[1]]; }
  // 오두막 안: evening.js가 정한 자리와 자세를 그대로 옮겨요
  indoors(F, S, v) {
    const s = this.sim, U = S.pan, h = S.hour, dark = h < 5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 2 : h > 17.5 ? (h - 17.5) / 3 : 0; F.fill(0, HEAD, HEAD + MAXP * STRIDE); F[28] = 1; F[29] = S.bunks; F[30] = S.work; F[31] = S.fire; F[32] = S.lamp; F[33] = dark; F[34] = U && S.t < S.T.a + .1 ? (U.i < U.n ? Math.min(.999, U.u) : 1) : S.bird && S.night === 'eat' && S.t > 1.5 && S.t < S.T.a ? -2 : S.night === 'eat' && S.menu.soup && S.t < S.T.a ? -3 : S.jeon ? -4 : -1; F[35] = U ? Math.min(U.i, U.done) : S.t || 0; F[36] = U ? U.n : F[34] === -3 ? S.stew.crab + S.stew.clam * 10 + S.stew.octo * 100 : S.jeon ? S.jeon.done : 0; F[37] = U ? Math.max(.06, U.heat) : S.jeon ? S.jeon.u : 0; F[38] = Math.max(0, DRINKS.indexOf(S.drink)); F[39] = S.day ? 1 : 0; F[23] = Math.min(MAXP, S.people.length); F[24] = 0;
    this.cat(F, S.cat ? { ...S.cat, x: ROOM_AT + S.cat.x, y: ROOM_AT + S.cat.y } : null); if (U && U.i >= U.n) F[35] = U.n; S.people.slice(0, MAXP).forEach((q, n) => { const k = HEAD + n * STRIDE, lie = q.pose === 'lie', x = ROOM_AT + q.x + (lie ? q.dir[0] * .5 : 0), y = ROOM_AT + q.y + (lie ? q.dir[1] * .5 : 0), mug = q.pose === 'toast' || q.pose === 'talk' && !(S.line && S.line.who.k === q.k); F[k] = q.p.id; F[k + 1] = q.p.look; F[k + 2] = x; F[k + 3] = y; F[k + 4] = 1; F[k + 5] = SIT[q.pose] || 0; F[k + 6] = q.pose === 'toast' ? SEA.clamp((S.t - S.T.b - .5) / .5, 0, 1) : 0; F[k + 7] = x + q.dir[0] * 3; F[k + 8] = y + q.dir[1] * 3; F[k + 9] = 0; F[k + 10] = lie && q.k < (s.got.quilt || 0) ? 1 : 0; F[k + 11] = 0; F[k + 12] = S.line && S.line.who.k === q.k ? 1 : 0; F[k + 13] = 1; F[k + 14] = -1; F[k + 15] = 0; F[k + 16] = 0; F[k + 17] = mug ? -1 - q.k : 0; F[k + 18] = lie ? q.h + (q.h > .2 ? -.06 : 0) : q.h; F[k + 19] = mug ? 2 : q.carry === 'mug' ? 5 : q.carry === 'plate' ? (S.jeon ? 7 : S.menu.fry ? 3 : S.bird ? 4 : S.menu.soup ? 6 : 1) : q.pose === 'hold' ? 1 : 0; });
    const line = 'H|' + S.dishes.map(d => `${FOOD[d.k] || 0},${d.x},${d.y},${r2(d.left)}`).join(';') + '|' + S.mugs.map(m => `${m.k},${EVE().PLATE[m.k][0]},${EVE().PLATE[m.k][1]},${r2(Math.max(0, m.egg))}`).join(';'); if (line !== this.wasRoom) { this.wasRoom = line; this.out.push(line); }
  }
  // 건물 안: inside.js가 정한 모습을 옮겨요. 방의 모형과 움직임은 unity/Assets/Scripts/Inside.cs
  inside(F, S) {
    const s = this.sim, m = S.m, K = INS().KINDS.indexOf(S.inside), C = m.casks || []; F[28] = 2 + K; F[29] = (m.turn || 0) % 628.3185; F[30] = m.lever || 0; F[31] = S.fire; F[32] = S.lamp; F[33] = S.dark; F[34] = S.on ? S.k : S.k >= 4 ? S.k : 0; F[35] = S.u; F[36] = m.wine || m.grape ? 1 : m.mak ? 2 : 0; F[37] = (m.grind ? 1 : 0) + (m.press ? 2 : 0) + (m.smelt ? 4 : 0) + (m.hit ? 8 : 0) + (m.role === 'light' ? 16 : 0); F[38] = m.wine ? 4 : m.mak ? 6 : 3; F[39] = S.day ? 1 : 0; F[23] = Math.min(MAXP, S.people.length); F[24] = 0;
    this.cat(F, S.inside === 'store' && m.cat ? m.hunt ? { x: ROOM_AT + 1.2 + S.t * .5 % 1 * 5, y: ROOM_AT + 4.4, dir: [1, 0], st: 'walk', run: true } : { x: ROOM_AT + 5.9, y: ROOM_AT + 2.4, dir: [.3, 1], st: S.t % 11 < 3 ? 'groom' : 'sit' } : null);
    S.people.slice(0, MAXP).forEach((q, n) => { const k = HEAD + n * STRIDE, lie = q.pose === 'lie', x = ROOM_AT + q.x, y = ROOM_AT + q.y + (lie ? .5 : 0), c = q.load; F.fill(0, k, k + STRIDE); F[k] = q.p.id; F[k + 1] = q.p.look; F[k + 2] = x; F[k + 3] = y; F[k + 4] = 1; F[k + 5] = SIT[q.pose] || 0; F[k + 6] = q.ph || 0; F[k + 7] = q.pose === 'walk' ? -1 : x + q.dir[0] * 3; F[k + 8] = y + q.dir[1] * 3; F[k + 9] = c ? CARRY[c.k === 'food' ? c.s || 'food' : c.k] || 1 : 0; F[k + 10] = lie && q.k < (s.got.quilt || 0) ? 1 : c ? c.n : 0; F[k + 13] = 1; F[k + 14] = -1; F[k + 18] = lie ? q.h + (q.h > .2 ? -.06 : 0) : q.h; F[k + 19] = q.pose === 'pour' ? 2 : 0; });
    const B = S.beasts.map(a => `${{ hen: 0, goat: 1, ewe: 2 }[a.sp]},${a.c},${r2(a.x)},${r2(a.y)},${r2(a.h || 0)},${Math.round(Math.atan2(a.dir[0], -a.dir[1]) * 180 / Math.PI)},${{ stand: 0, walk: 1, eat: 2, sit: 3, sleep: 4 }[a.st]},${a.small ? 1 : 0},${r2(a.w === undefined ? 1 : a.w)}`).join(';');
    const line = ['I', C.map(c => `${c.k === 'wine' ? 1 : c.k === 'cheese' ? 2 : c.k === 'mak' ? 3 : 0},${c.n},${c.ripe ? 1 : 0},${c.nights || 2},${c.old}`).join(';'), B, (m.goods || []).map(q => q[1]).join(','), [m.bread || m.cheese || m.wool || 0, m.flour || 0, m.feed || 0, m.nest || 0, m.brood ? 1 : 0, S.bunks || 0, m.rats || 0, typeof m.pick === 'number' ? m.pick : -1, m.lit || 0, m.beat || 0, m.make ? 1 : 0, m.loaf || 0].join(','), (m.got || []).map(k => ['hoe', 'homi', 'pan', 'nail'].indexOf(k)).join(','), (m.clips || []).map(c => `${c.k},${r2(c.u)},${c.on ? 1 : 0}`).join(';'), S.inside === 'loom' ? m.next || '' : ''].join('|'); if (line !== this.wasIn) { this.wasIn = line; this.out.push(line); } this.wasRoom = '';
  }
  cat(F, c) { F[480] = c ? 1 : 0; if (!c) return; F[481] = c.x; F[482] = c.y; F[483] = { walk: 1, nap: 2, groom: 3, hunt: 4 }[c.st] || 0; F[484] = Math.atan2(c.dir[0], -c.dir[1]) * 180 / Math.PI; F[485] = c.run ? 1 : 0; }
  // 양 떼와 보더콜리. 그리는 쪽은 unity/Assets/Scripts/Lea.cs: 512 개(8칸), 520 마릿수, 524부터 양마다 네 칸, 1324부터 털 깎는 사람 곁의 양
  lea(F) {
    const s = this.sim, d = s.dog, q = LEA, E = s.ewes || [], ang = (x, y) => Math.atan2(x, -y) * 180 / Math.PI, n = F[q + 8] = Math.min(200, E.length);
    F[q] = d ? 1 : 0; if (d) { F[q + 1] = d.x; F[q + 2] = d.y; F[q + 3] = ang(d.dx, d.dy); F[q + 4] = d.hi > 0 || d.m === 'greet' ? 6 : { watch: 1, crouch: 1, nap: 2, run: 3, trot: 4, sit: 5 }[d.m] || 5; }
    for (let k = 0; k < n; k++) { const e = E[k], p = q + 12 + k * 4; F[p] = e.x; F[p + 1] = e.y; F[p + 2] = ang(e.dx, e.dy); F[p + 3] = e.m === 'in' ? 0 : ({ graze: 1, walk: 2, rest: 3, hop: 4, run: 5, sleep: 3 }[e.out > 0 ? 'walk' : e.m] || 6) + e.c * 10 + (s.grownE(e) ? 100 : 0) + Math.round(SEA.clamp(e.w, 0, .9) * 10) * 1000; }
    const L = s.people.filter(p => p.st === 'work' && p.job && p.job.what === 'clip'); for (let k = 0; k < 4; k++) { const p = L[k], a = q + 812 + k * 4; F[a] = p ? 1 : 0; if (p) { F[a + 1] = p.i; F[a + 2] = p.j; F[a + 3] = p.beats || 0; } }
  }
  // 쉬는 날: 빗발과 구름, 땅이 젖은 정도, 무지개, 그리고 원두막 상차림이 어디까지 갔는지. 그리는 쪽은 Rain.cs와 World.cs의 Arbor
  rest(F) {
    const s = this.sim, q = s.treat, r = s.pour(), d = SEA.clamp(s.t - (this.wetT === undefined ? s.t : this.wetT), 0, 5); this.wetT = s.t; if (this.soaked === undefined) this.soaked = Math.min(1, r * 1.2); this.soaked = SEA.clamp(this.soaked + d * (r > .1 && this.soaked < r * 1.2 ? .05 : -.014), 0, 1);
    const on = !!q && q.day === s.day && q.kind !== 'none' && !q.home && !s.night && !!s.arbor() && (q.t >= 0 || q.need.some(x => x.in)) && (q.t !== -2 || s.hour < 17.4), L = on && q.kind === 'jeon' ? SEA.JEON : SEA.PUNCH, T = !on ? 0 : q.t === -2 ? 99 : q.t, [ci, cj] = s.home();
    F[REST] = on ? { jeon: 1, punch: 2, snack: 3 }[q.kind] || 0 : 0; F[REST + 1] = T; F[REST + 2] = on && q.sip ? DRINKS.indexOf(q.sip) : -1; F[REST + 3] = SEA.PAN; F[REST + 4] = SEA.JEON.pans; F[REST + 5] = L.eat; F[REST + 6] = SEA.clamp((T - L.eat - 3) / (L.end - L.eat - 4), 0, 1);
    F[REST + 7] = ci; F[REST + 8] = cj; F[REST + 9] = r; F[REST + 10] = s.cloud(); F[REST + 11] = this.soaked; F[REST + 12] = s.bow(); F[REST + 13] = s.gale(); return on && q.t >= 0 && (q.sip || q.kind === 'punch') && T > L.eat - 1.6 && T < L.end ? q.kind === 'punch' ? 17 : 10 + DRINKS.indexOf(q.sip) : 9;
  }
  frame(F, v, acc) {
    const s = this.sim, k = SEA.clamp(acc / STEP, 0, 1), mix = (w, o) => { if (!w || Math.hypot(w.i - o.i, w.j - o.j) > .9) return [o.i, o.j]; return [w.i + (o.i - w.i) * k, w.j + (o.j - w.j) * k]; };
    const h = s.hour, dark = h < 5 || h > 21 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h > 18 ? (h - 18) / 3 : 0, now = s.season(), x = s.yday() % SLEN + ((h + 18) % 24) / 24;
    F[0] = 1; F[1] = v.ci; F[2] = v.cj; F[3] = v.dist; F[4] = v.pitch; F[5] = v.fov; F[6] = h; F[7] = dark; F[8] = s.snow(); F[9] = now === 'autumn' ? Math.min(1, x / 1.6) : 0; F[10] = SEASON.indexOf(now); F[11] = s.wind() + s.gale() * 14; F[REST + 14] = v.flash || 0; F[REST + 15] = v.bolt || 0; F[12] = s.t + acc; F[13] = v.rate; F[14] = s.mills('light').length && s.power().lit > 0 ? 1 : 0;
    F[15] = now === 'winter' ? Math.min(1, F[8] * 3) * (.55 + .45 * Math.sin(x * 5 + 1.2)) : 0;        // 내리는 눈의 세기
    const fleet = s.obj.filter(o => SEA.isShip(o)).slice(0, 3), trips = s.trips(); F[16] = F[21] = F[22] = 0;
    for (let n = 0; n < 3; n++) {               // 배: 자리, 가는 쪽, 무엇을 하는 중인지. 만드는 배는 바닷가에 걸쳐 놓아요
      const q = SHIPS + n * 12, f = fleet[n]; if (!f) { F[q] = 0; continue; } const T = trips.find(T => s.shipOf(T) === f), sail = !!T && T.phase === 'sail', [i, j] = this.shipAt(f, acc), L = !f.done && f.kind === 'boat' ? s.sides(f).find(([a, b]) => Math.abs(a - f.i) + Math.abs(b - f.j) === 1 && s.ground(a, b) !== SEA.WATER) : null, e = L ? 1 - SEA.clamp((f.hp / BUILD.boat.beats - SEA.PUSH) / (1 - SEA.PUSH), 0, 1) : 0;
      F[q] = f.id; F[q + 1] = i; F[q + 2] = j; F[q + 3] = sail ? T.dir[0] : 0; F[q + 4] = sail ? T.dir[1] : 0; F[q + 5] = sail ? 1 : 0; F[q + 6] = sail && T.fast ? 1 : 0; F[q + 7] = T ? PHASE[T.phase] || 0 : 0; F[q + 8] = L ? (L[0] - f.i) * e : 0; F[q + 9] = L ? (L[1] - f.j) * e : 0; F[q + 10] = T && T.phase === 'feast' ? T.t : 0; F[q + 11] = T && T.phase === 'feast' ? Math.max(0, DRINKS.indexOf(T.sip)) * 10 + (FOOD[T.dish] || 0) : 0;
      if (!sail && f.done) { const L = s.lie(f); if (L) { F[q + 10] = L[2]; F[q + 11] = L[3]; } }        // 대어 둔 배는 물가와 나란히 서요
      if (sail && !F[21]) { F[16] = f.id; F[17] = i; F[18] = j; F[19] = T.dir[0]; F[20] = T.dir[1]; F[21] = 1; F[22] = T.fast ? 1 : 0; }
    }
    const cup = this.rest(F), EASE = { cook: 9, drink: 17, toast: 15, eat: 17, nap: 20, look: 14 }, PLAY = { skip: 21, carve: 22, flute: 23, sky: 24, shell: 4 }; const P = s.people.slice(0, MAXP); F[23] = P.length; F[24] = v.focus || 0; F[25] = s.night ? 1 : 0; F[26] = v.width || 1; F[27] = now === 'spring' ? 1 - F[8] : 0;
    P.forEach((p, n) => {
      const q = HEAD + n * STRIDE, T = p.st === 'aboard' ? s.tripOf(p) : null, f = T && s.shipOf(T), [i, j] = f ? this.shipAt(f, acc) : mix(this.was.get(p.id), p), J = p.st === 'work' && p.job, beat = p.beat || .6; let st = 0, ph = 0, ti = -1, tj = -1, c = p.carry;
      if (p.st === 'aboard') st = 12; else if (p.moving) st = 1; else if (J) { st = WHAT[J.what] || 8; if (st === 6 && J.o.kind === 'field') st = 7; ph = (p.t + acc - STEP) / beat; if (ph < 0) ph = Math.max(0, 1 + ph); ph = Math.min(ph, .999); ti = J.o.i + (J.o.w - 1) / 2; tj = J.o.j + (J.o.w - 1) / 2; }
      else if (p.st === 'eat' || p.st === 'picnic') st = 10; else if (p.st === 'sleep') st = 11; let sip = -1, wet = p.moving && s.rain() > .3 && !(s.at(Math.round(i), Math.round(j)) || {}).done && SEA.isleAt(i, j) === 'home' ? 8 : 0; if (!p.moving && p.st === 'lounge' && p.mat) { const e = s.ease(p), a = s.arbor(); st = EASE[e]; sip = cup > 9 && e !== 'cook' ? cup + (e === 'drink' || e === 'toast' ? 20 : 0) : 9; if (a) { ti = a.i + 1; tj = a.j + 1; } if (e === 'toast') ph = SEA.clamp((F[REST + 1] - F[REST + 5]) / .6, 0, 1); } else if (!p.moving && p.st === 'play') { st = PLAY[p.hob] || 0; ph = p.t % 2.6 / 2.6; if (p.see) [ti, tj] = p.see; }
      const sx = p.dir, sy = p.front ? 1 : -1;
      F[q] = p.id; F[q + 1] = p.look; F[q + 2] = i; F[q + 3] = j; F[q + 4] = p.inside ? 0 : 1; F[q + 5] = st; F[q + 6] = ph; F[q + 7] = ti; F[q + 8] = tj; F[q + 9] = c ? CARRY[c.k === 'food' ? c.s || 'food' : c.k] || 1 : 0; F[q + 10] = c ? c.n : 0; F[q + 11] = p.hungry ? 1 : p.cold ? 2 : 0; F[q + 12] = J && J.what === 'angle' ? (p.beats % 5 === 4 ? 5 : 0) : p.beats || 0; F[q + 13] = s.speed(p);
      F[q + 19] = now === 'winter' || now === 'autumn' ? (p.scarf ? 1 : 0) + (p.sweater ? 2 : 0) + (p.hat ? 4 : 0) : 0; F[q + 19] += wet; F[q + 14] = p.st === 'aboard' ? Math.max(0, T ? T.crew.indexOf(p.id) : 0) : J && J.what === 'reap' && s.got.homi ? -2 : sip; F[q + 15] = (sx + sy) / 2; F[q + 16] = (sy - sx) / 2; F[q + 17] = p.st === 'aboard' ? (T && T.phase === 'angle' ? 1 : 0) : p.st === 'home' || p.st === 'eat' || p.st === 'picnic' ? 1 : 0; if (p.st === 'aboard') { F[q + 18] = f ? fleet.indexOf(f) : 0; F[q + 12] = T && T.phase === 'angle' ? Math.floor(T.t / 4) % T.crew.length : 0; if (T && T.phase === 'angle') F[q + 6] = T.t % 4 / 4; }
    });
    const c = s.cat; this.cat(F, c && !c.inn ? { x: c.i, y: c.j, dir: c.dir, st: c.path.length ? 'walk' : c.st, run: c.then === 'hunt' } : null); { const L = s.ratSpots(); for (let n = 0; n < 4; n++) { const q = 490 + n * 5, r = L[n]; F[q] = r ? 1 : 0; if (r) { F[q + 1] = r.i; F[q + 2] = r.j; F[q + 3] = Math.atan2(r.dir[0], -r.dir[1]) * 180 / Math.PI; F[q + 4] = r.go ? 1 : 0; } } }
    { const T = s.trip, a = T && T.party && T.phase === 'picnic' && T.laid ? T.ate ? Math.min(3, Math.floor(T.t / 6.5)) : 0 : -1, t = a < 0 ? '' : `O|-9|picnic|${T.mat[0]}|${T.mat[1]}|1|3|0|0|${a}|0|0|`; if (t !== (this.wasMat || '')) { this.out.push(t || 'X|-9|0'); this.wasMat = t; } }
    this.lea(F); F[28] = 0; if (v.room && v.room.inside) this.inside(F, v.room); else if (v.room) this.indoors(F, v.room, v); if (!v.room || !v.room.inside) this.wasIn = ''; this.sync(false); return F;
  }
}
root.FEED = { Feed, LEN, STEP }; if (typeof module !== 'undefined') module.exports = root.FEED;
})(typeof window !== 'undefined' ? window : globalThis);
