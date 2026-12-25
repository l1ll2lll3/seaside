// 규칙 시험: 게임의 「자동」으로 여러 섬을 끝까지 해 봐요.  node tools/test_sim.js
const { Sim, GOALS, GATHER, BUILD, FOLK, N } = require('../src/sim.js');
const assert = require('assert');
function freeSpot(s, kind, avoid = 0) { let best = null, bd = 1e9; const [ci, cj] = s.camp; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { if (s.canPlace(kind, i, j)) continue; const d = Math.hypot(i - ci, j - cj); if (d < avoid) continue; if (d < bd) { bd = d; best = [i, j]; } } return best; }
const auto = require('../src/auto.js'); let acts = 0;
function player(s) { const a = auto.plan(s); if (a && a.type !== 'wait') { assert(auto.apply(s, a), '자동이 고른 일이 안 됨: ' + a.what); acts++; } if (a) assert(a.what && a.why, '말이 비었음'); }   // 게임의 「자동」이 그대로 해요
let bad = 0;
for (const seed of [7, 1, 2, 3, 4, 5, 11, 42, 99, 2026]) {
  let s = new Sim(seed); const at = {}; let k = 0;
  for (; k < 20 * 60 * 90 && !s.ended; k++) {
    if (k % 50 === 0) player(s); s.step(.05);
    for (const e of s.events) if (e.type === 'goal') at[e.G.id] = Math.round(s.t);
    s.events.length = 0;
    for (const p of s.people) { assert(Number.isFinite(p.i + p.j), '자리 NaN'); assert(!s.blocked(Math.round(p.i), Math.round(p.j)) || p.moving || p.st === 'aboard', `${p.name} 갇힘 ${p.i},${p.j}`); }
    for (const r in s.res) assert(s.res[r] >= 0 && s.res[r] <= s.cap(), r + ' ' + s.res[r]);
    if (k % 4000 === 3999) { const a = s.save(); s = Sim.load(a); assert.strictEqual(JSON.parse(a).goal, s.goal); }   // 저장했다 불러와도 이어져야 해요
  }
  if (!s.ended) bad++;
  console.log(`섬 ${String(seed).padStart(4)}: ${s.ended ? '끝까지 감' : '막힘 @' + GOALS[s.goal].id}  ${s.day}일째 ${(s.t / 60).toFixed(1)}분  사람 ${s.people.length}  굶은 날 ${s.stat.hungry}  ` + Object.entries(at).map(([a, b]) => a + ':' + b).join(' '));
}
// 여럿이 함께 짓기: 네 사람이면 한 사람보다 확실히 빨라야 해요
function timeMill(n) { const s = new Sim(7); s.goal = GOALS.length; s.ended = true; s.res.log = 40; s.res.stone = 40; for (let k = 1; k < n; k++) s.addPerson('시험' + k, k % 4, s.camp[0], s.camp[1] + k % 2); const o = s.place('mill', ...freeSpot(s, 'mill', 4)); let t = 0, top = 0; while (!o.done && t < 900) { s.step(.05); t += .05; top = Math.max(top, s.crewOf(o).length); } return [t, top]; }
const [t1] = timeMill(1), [t4, crew] = timeMill(4); console.log(`풍차: 혼자 ${t1.toFixed(0)}초, 넷이 ${t4.toFixed(0)}초 (최대 ${crew}명이 함께)`); assert(crew === 4 && t4 < t1 * .5);
// 풍차 뒤에도 자동으로 섬을 가꿔요: 사흘 동안 굶지 않고 오두막·밭·등불이 늘어야 해요
{ const s = new Sim(7); for (let k = 0; k < 20 * 170 * 8 && s.day < 6; k++) { if (k % 50 === 0) player(s); s.step(.05); s.events.length = 0; } console.log(`풍차 뒤: ${s.day}일째 오두막 ${s.built('hut')} 밭 ${s.fields()} 등불 ${s.built('lamp')} 굶은 날 ${s.stat.hungry} 남은 것 ${JSON.stringify(s.res)}`); assert(s.ended && s.built('hut') === 2 && s.fields() === 12 && s.built('lamp') === 4 && !s.stat.hungry); }
// 나르기: 모은 것은 짐터나 창고 옆까지 들고 가야만 늘어나요 (저녁에는 불가에서 한꺼번에 내려놓아요)
for (const store of [false, true]) { const s = new Sim(7); s.goal = GOALS.length; s.ended = true; if (store) { s.res.log = 20; s.res.stone = 20; const o = s.place('store', s.camp[0] + 3, s.camp[1] - 5) || s.place('store', s.camp[0] + 2, s.camp[1] - 4); s.finish(o); s.res.log = 0; s.res.stone = 0; assert(!s.obj.some(o => o.kind === 'yard')); }
  for (const t of ['chop', 'mine', 'pick']) s.mark(s.obj.filter(o => s.canMark(o, t)).sort((a, b) => Math.hypot(a.i - s.camp[0], a.j - s.camp[1]) - Math.hypot(b.i - s.camp[0], b.j - s.camp[1])).slice(0, 5)); s.events.length = 0; let trips = 0, took = 0, far = 0; const was = { ...s.res };
  for (let k = 0; k < 20 * 100; k++) { s.step(.05); for (const e of s.events) { if (e.type === 'take') { took += e.n; assert(e.p.carry.n <= 4 || e.k === 'food', '너무 많이 듦'); } if (e.type === 'gain') { trips++; const d = s.depot(); assert.strictEqual(e.o, d); assert(e.p.i >= d.i - 1.01 && e.p.j >= d.j - 1.01 && e.p.i <= d.i + d.w + .01 && e.p.j <= d.j + d.w + .01, '짐터에서 떨어져서 내려놓음'); } } s.events.length = 0; }
  const got = ['log', 'stone', 'food'].reduce((n, r) => n + s.res[r] - was[r], 0); assert.strictEqual(got + s.held('log') + s.held('stone') + s.held('food'), took); assert(trips > 6); console.log(`나르기(${store ? '창고' : '짐터'}): ${trips}번에 ${got}개, 사라진 것 없음`); }
// 당근: 다 자라면 손이 빈 사람이 거두고, 칠하면 다른 일보다 먼저 거둬요. 꽉 차면 쉬어요
{ const mk = () => { const s = new Sim(7); s.goal = GOALS.length; s.ended = true; for (let a = 0; a < 3; a++) { const o = s.place('field', s.camp[0] + 2, s.camp[1] + a); s.finish(o); o.ripe = true; } return s; }, run = (s, t) => { for (let k = 0; k < 20 * t; k++) s.step(.05); s.events.length = 0; };
  let s = mk(); run(s, 25); assert.strictEqual(s.obj.filter(o => o.ripe && o.kind === 'field').length, 0); assert.strictEqual(s.res.food, 12);
  s = mk(); s.mark(s.obj.filter(o => s.canMark(o, 'chop')).slice(0, 6)); s.mark(s.obj.filter(o => s.canMark(o, 'pick') && o.kind === 'field')); run(s, 25); assert.strictEqual(s.res.food, 12);
  s = mk(); s.res.food = 40; run(s, 15); assert.strictEqual(s.obj.filter(o => o.ripe && o.kind === 'field').length, 3); console.log('당근: 저절로 거둠, 칠하면 먼저 거둠, 꽉 차면 기다림'); }
// 창고 둘: 가까운 쪽으로 나르고, 자리도 늘어요.  한 사람에게 시키기: 그 사람이 그것부터 해요
{ const s = new Sim(7); s.goal = GOALS.length; s.ended = true; const put = (i, j) => { for (let r = 0; r < 12; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (!s.canPlace('store', i + a, j + b)) { const o = s.place('store', i + a, j + b); s.finish(o); return o; } }, A = put(28, 32), B = put(16, 20); assert.strictEqual(s.cap(), 200);
  const T = s.obj.filter(o => s.canMark(o, 'chop')).sort((p, q) => Math.hypot(p.i - B.i, p.j - B.j) - Math.hypot(q.i - B.i, q.j - B.j)).slice(0, 3); s.mark(T); s.events.length = 0; const to = []; for (let k = 0; k < 20 * 60; k++) { s.step(.05); for (const e of s.events) if (e.type === 'gain') to.push(e.o); s.events.length = 0; } assert(to.length === 3 && to.every(o => o === B), '먼 창고로 감');
  const q = s.addPerson('시험', 0, s.camp[0] + 1, s.camp[1]), L = s.obj.filter(o => s.canMark(o, 'mine') && s.reach([Math.round(q.i), Math.round(q.j)], o)).sort((a, b) => Math.hypot(b.i - q.i, b.j - q.j) - Math.hypot(a.i - q.i, a.j - q.j)), far = L[0]; s.mark(L.slice(-3)); assert(s.order(q, far)); for (let k = 0; k < 10; k++) s.step(.05); assert(q.job && q.job.o === far, '시킨 곳으로 안 감'); console.log('창고 둘: 가까운 곳으로 나름 · 콕 집어 시키기: 바로 감'); }
// 항해: 순간 이동이 없어요. 뗏목은 물 위만 조금씩 움직이고, 마을 사람들은 그동안 일하고, 구한 사람이 함께 타고 와요. 중간에 저장해도 이어져요
for (const seed of [7, 3, 42]) { let s = new Sim(seed); for (let k = 0; k < 20 * 60 * 30 && !(s.trip && s.trip.phase === 'sail'); k++) { if (k % 50 === 0) player(s); s.step(.05); s.events.length = 0; }
  const out = { sec: 0, sea: 0 }; let worked = 0, step = 0, ox = s.raft().i, oy = s.raft().j; const crew = s.trip.crew.length; assert.strictEqual(crew, 2);
  while (s.trip) { s.step(.05); out.sec += .05; const f = s.raft(), d = Math.hypot(f.i - ox, f.j - oy); step = Math.max(step, d); ox = f.i; oy = f.j; assert.strictEqual(s.ground(Math.round(f.i), Math.round(f.j)), 0, '땅 위로 감'); for (const e of s.events) if (e.type === 'gain' || e.type === 'hit') worked++; s.events.length = 0; if (Math.abs(out.sec - 6) < .01) { s = Sim.load(s.save()); assert(s.trip && s.people.filter(p => p.st === 'aboard').length === 2, '저장 뒤 항해가 끊김'); } if (Math.round(out.sec * 20) % 50 === 0) player(s); }
  assert(step < .2, '너무 빨리 움직임 ' + step); assert(s.raft().at === 'reed' && s.people.filter(p => s.isle(p) === 'reed').length === 2);
  let back = 0; for (let k = 0; k < 20 * 60 * 20 && !(s.found('lost3') && s.raft().at === 'home' && !s.trip); k++) { if (k % 50 === 0) player(s); s.step(.05); s.events.length = 0; if (s.trip && s.trip.phase === 'sail' && s.trip.to === 'home') { back += .05; const g = s.people.find(p => p.name === '꽃님'); assert(g && g.st === 'aboard', '꽃님이 함께 안 탐'); } }
  assert(s.people.every(p => s.isle(p) === 'home') && back > 5); console.log(`항해(섬 ${seed}): 가는 데 ${out.sec.toFixed(0)}초, 오는 데 ${back.toFixed(0)}초, 그동안 마을이 한 일 ${worked}번, 꽃님 함께 돌아옴`); }
// 옛 저장(1: 갈대섬이 없던 판, 2: 섬이 작던 판): 섬이 넓어지고, 지은 것은 그대로이고, 하던 할 일부터 이어져요
for (const file of ['old_save.json', 'old_save2.json']) { const fs = require('fs'), path = require('path'), f = path.join(__dirname, file); if (fs.existsSync(f)) { const was = JSON.parse(fs.readFileSync(f, 'utf8')), wide = Sim.load(JSON.stringify(was)); for (const o of was.obj) if (o.kind !== 'dock' && o.kind !== 'raft') assert(wide.obj.some(q => q.kind === o.kind && q.i === o.i + 8 && q.j === o.j + 8 && !!q.done === !!o.done), '넓히다 사라짐 ' + o.kind); const s = Sim.load(fs.readFileSync(f, 'utf8')); assert(s && s.obj.some(o => o.kind === 'lost3') && GOALS[s.goal]); const from = GOALS[s.goal].id; for (let k = 0; k < 20 * 60 * 60 && !s.ended; k++) { if (k % 50 === 0) player(s); s.step(.05); s.events.length = 0; } assert(s.ended, '옛 저장이 막힘 @' + (GOALS[s.goal] || {}).id); console.log(`옛 저장: 「${from}」부터 이어서 끝까지, 사람 ${s.people.length}`); } }
// 헐기와 갇힘: 창고로 둘러싸도 비집고 나오고, 헐면 재료 절반을 돌려받고, 쌓아 둔 것은 사라지지 않아요
{ const s = new Sim(7); s.goal = GOALS.length; s.ended = true; const p = s.people[0], [ci, cj] = s.camp; for (const o of s.obj.slice()) if (Math.hypot(o.i - ci, o.j - cj) < 7 && !['yard'].includes(o.kind)) s.drop(o); p.i = ci - 3; p.j = cj; const L = []; for (const [a, b] of [[-5, -2], [-3, -2], [-5, 0], [-2, 0], [-5, 2], [-3, 2], [-1, -2], [-1, 2]]) { const o = s.place('store', ci + a, cj + b); if (o) { s.finish(o); L.push(o); } }
  const inside = () => { const F = s.flood(Math.round(p.i), Math.round(p.j)); return F.D.reduce((n, d) => n + (d < 1e8), 0) < 80; }; assert(inside(), '시험: 안 갇힘'); let sq = 0; for (let k = 0; k < 20 * 12; k++) { s.step(.05); for (const e of s.events) if (e.type === 'squeeze') sq++; s.events.length = 0; } assert(sq === 1 && !inside(), '못 빠져나옴');
  s.res.food = s.cap(); s.res.log = 0; const was = s.res.food; assert(s.raze(L[0])); assert(s.res.log === 3 && s.res.food === was); for (const o of L.slice(1)) assert(s.raze(o)); assert(s.obj.some(o => o.kind === 'yard') && s.res.food === was && s.cap() === 40); s.gain('food', 3, s.depot(), p); assert.strictEqual(s.res.food, was); assert(!s.canRaze({ kind: 'bridge', done: true })); console.log('갇히면 비집고 나옴 · 헐면 절반 돌려받고 쌓은 것은 그대로'); }
if (bad) { console.error('막힌 섬', bad); process.exit(1); } console.log('모두 통과');
