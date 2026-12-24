// 규칙 시험: 사람이 하듯 도구만 써서 여러 섬을 끝까지 해 봐요.  node tools/test_sim.js
const { Sim, GOALS, GATHER, BUILD, FOLK, N } = require('../src/sim.js');
const assert = require('assert');
function near(s, i, j) { return (a, b) => Math.hypot(a.i - i, a.j - j) - Math.hypot(b.i - i, b.j - j); }
function freeSpot(s, kind, avoid = 0) { let best = null, bd = 1e9; const [ci, cj] = s.camp; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { if (s.canPlace(kind, i, j)) continue; const d = Math.hypot(i - ci, j - cj); if (d < avoid) continue; if (d < bd) { bd = d; best = [i, j]; } } return best; }
function want(s, tool, n) { const have = s.obj.filter(o => o.mark && GATHER[o.kind] && GATHER[o.kind].tool === tool).length; if (have < n) s.mark(s.obj.filter(o => !o.mark && s.canMark(o, tool)).sort(near(s, ...s.camp)).slice(0, n - have)); }
function player(s) {                             // 목표를 보고 칠하고 놓는 손
  const G = GOALS[s.goal]; if (!G) return; if (G.find) { const o = s.obj.find(o => o.kind === G.find); if (o) s.find(o); }
  if (G.tool === 'chop' || G.tool === 'mine' || G.tool === 'pick') want(s, G.tool, 4);
  if (G.build) { const B = BUILD[G.build]; const n = s.obj.filter(o => o.kind === G.build).length, need = G.build === 'field' ? 6 : 1; for (let k = n; k < need; k++) { const p = freeSpot(s, G.build, G.build === 'fire' ? 1.5 : 3); assert(p, '자리 없음 ' + G.build); s.place(G.build, ...p); }
    for (const [k, t] of [['log', 'chop'], ['stone', 'mine']]) if ((B.cost[k] || 0) > s.res[k] && !s.obj.some(o => o.kind === G.build && o.paid)) want(s, t, 5); }
  if (s.res.food < s.people.length * 3) want(s, 'pick', 3);
}
let bad = 0;
for (const seed of [7, 1, 2, 3, 4, 5, 11, 42, 99, 2026]) {
  let s = new Sim(seed); const at = {}; let k = 0;
  for (; k < 20 * 60 * 90 && !s.ended; k++) {
    if (k % 20 === 0) player(s); s.step(.05);
    for (const e of s.events) if (e.type === 'goal') at[e.G.id] = Math.round(s.t);
    s.events.length = 0;
    for (const p of s.people) { assert(Number.isFinite(p.i + p.j), '자리 NaN'); assert(!s.blocked(Math.round(p.i), Math.round(p.j)) || p.moving, `${p.name} 갇힘 ${p.i},${p.j}`); }
    for (const r in s.res) assert(s.res[r] >= 0 && s.res[r] <= 120, r + ' ' + s.res[r]);
    if (k % 4000 === 3999) { const a = s.save(); s = Sim.load(a); assert.strictEqual(JSON.parse(a).goal, s.goal); }   // 저장했다 불러와도 이어져야 해요
  }
  if (!s.ended) bad++;
  console.log(`섬 ${String(seed).padStart(4)}: ${s.ended ? '끝까지 감' : '막힘 @' + GOALS[s.goal].id}  ${s.day}일째 ${(s.t / 60).toFixed(1)}분  사람 ${s.people.length}  굶은 날 ${s.stat.hungry}  ` + Object.entries(at).map(([a, b]) => a + ':' + b).join(' '));
}
// 여럿이 함께 짓기: 네 사람이면 한 사람보다 확실히 빨라야 해요
function timeMill(n) { const s = new Sim(7); s.goal = GOALS.length; s.ended = true; s.res.log = 40; s.res.stone = 40; for (let k = 1; k < n; k++) s.addPerson('시험' + k, k % 4, s.camp[0], s.camp[1] + k % 2); const o = s.place('mill', ...freeSpot(s, 'mill', 4)); let t = 0, top = 0; while (!o.done && t < 900) { s.step(.05); t += .05; top = Math.max(top, s.crewOf(o).length); } return [t, top]; }
const [t1] = timeMill(1), [t4, crew] = timeMill(4); console.log(`풍차: 혼자 ${t1.toFixed(0)}초, 넷이 ${t4.toFixed(0)}초 (최대 ${crew}명이 함께)`); assert(crew === 4 && t4 < t1 * .5);
if (bad) { console.error('막힌 섬', bad); process.exit(1); } console.log('모두 통과');
