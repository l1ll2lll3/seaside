// 바닷가 섬 — 건물 안의 모습. 누가 어디에 서서 무엇을 하고, 기계가 얼마나 돌았는지를 정해요
// 화면을 몰라서 새 판(indraw.js)과 3D 판(3d/src/feed.js, Inside.cs)이 함께 써요. 방의 크기는 오두막과 같아요: 가로 8칸(x), 세로 7칸(y), 뒷벽은 x=0과 y=0
(function (root) {
'use strict';
const SEA = root.SEA || require('./sim.js'), clamp = SEA.clamp, PACE = 2.9, AISLE = 3.05;      // PACE: 안에서 걷는 빠르기(1초에 몇 칸), AISLE: 사람이 다니는 길의 y
const DOOR = { x: 7.2, y: .6, dir: [0, 1], pose: 'stand', h: 0 }, KINDS = ['mill', 'brewery', 'oven', 'dairy', 'loom', 'forge', 'store', 'coop', 'pen', 'ranch', 'fold', 'cote', 'hut'];
const P = (x, y, dx, dy, pose, h = 0) => ({ x, y, dir: [dx, dy], pose, h }), hash = (a, b = 0) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
// 물건의 자리. 그림과 모형도 이 자리에 맞췄어요
const SPOT = { stone: [2, 1.5], shaft: [3.6, 1.5], gen: [5.25, 1.5], lever: [3.6, 2.5], press: [1.1, 4.9], mash: [1.6, 1.4], kettle: [3.7, 1.3], cask: k => [.85, 3 + k], pot: [2.6, 1.3], wheel: [5.5, 1.75], anvil: [4.5, 4.5], shear: k => [1.5 + k * 1.7, 4.9] };

// 일하는 사람의 자리
function station(s, o, p, n) {
  const J = p.job, what = J && J.what, r = p.carry && p.carry.r, c = s.craft(o), k = c && c.p === p ? c.k : 0;
  if (o.kind === 'mill') return r === 'flour' || !r ? P(2, 2.72, 0, -1, 'give') : P(2.05, 4.9, -1, 0, 'work');
  if (o.kind === 'brewery') { const wine = c && c.r === 'wine', mak = c && c.r === 'mak', L = o.casks || []; if (what === 'tap') { const q = Math.max(0, L.indexOf(s.ripeCask(o))); return P(1.95, 3 + q, -1, 0, 'pour'); } return k === 3 ? P(1.95, 3 + Math.min(3, L.length), -1, 0, 'give') : k === (mak ? 1 : 2) ? P(3.7, 2.5, 0, -1, wine ? 'work' : 'cook') : wine ? P(1.6, 1.42, .6, .8, 'stomp', .34) : P(1.6, 2.6, 0, -1, 'cook'); }
  if (o.kind === 'oven') return what === 'take' || k === 3 ? P(3.3, 2.35, 0, -1, 'give') : k === 2 ? P(4.9, 3.75, 0, 1, 'work') : P(3.7, 3.75, 0, 1, 'work');
  if (o.kind === 'dairy') return what === 'tap' ? P(1.5, 4.1, -1, 0, 'give') : k === 3 ? P(4.5, 3.75, 0, 1, 'work') : P(2.6, 2.4, 0, -1, 'cook');
  if (o.kind === 'loom') return k === 3 ? P(2.3, 2.05, .3, .95, 'knit', .3) : k === 2 ? P(5.3, 2.8, 0, -1, 'work') : P(3.4, 3.75, 0, 1, 'work');
  if (o.kind === 'forge') return (o.beat || 0) < 6 ? P(2.6, 2.3, 0, -1, 'cook') : P(4.5, 3.72, 0, 1, 'hammer');
  if (o.kind === 'store') return P(2.4 + n * 1.3 % 4, 2.2 + (n % 2) * .5, 0, -1, 'give');
  if (o.kind === 'cote' && what === 'clip') { const q = SPOT.shear(n % 4); return P(q[0] + .55, q[1] - .1, -1, .15, 'work'); }
  return P(2.2 + n * 1.2 % 4, 2.2, 0, -1, 'give');
}
const crew = (s, o) => s.people.filter(p => p.st === 'work' && p.job && p.job.o === o);
function start(o) { return { o, t: 0, turn: 0, lever: null, act: new Map(), cam: null, me: null }; }

function step(s, st, dt) {
  const o = st.o, L = crew(s, o), want = new Map(); st.t += dt; L.forEach((p, n) => want.set(p.id, [p, station(s, o, p, n)]));
  const me = s.people.find(p => p.name === '나'), here = me && !s.night && me.st !== 'aboard' && s.isle(me) === SEA.isleAt(o.i, o.j);        // 나도 들어와서 둘러봐요
  if (here && !want.has(me.id)) { if (st.me) st.me.wait -= dt; if (!st.me || st.me.wait < 0) { const A = o.kind === 'mill' ? [P(5.3, 3.05, -.1, -1, 'stand'), P(4.3, 3.9, -.3, -1, 'stand'), P(3, 3.6, -.3, -1, 'stand')] : o.kind === 'brewery' ? [P(5.2, 3.3, -.8, -.5, 'stand'), P(2.6, 4.5, -1, 0, 'stand'), P(5.3, 2.3, -.4, -1, 'stand')] : [P(6.1, 3.05, -1, .2, 'stand'), P(6.2, 2.4, -.9, -.4, 'stand')]; const q = A[Math.floor(hash(st.t, 3) * A.length)]; st.me = { ...q, wait: 7 + hash(st.t, 5) * 6 }; } want.set(me.id, [me, st.me]); }
  for (const [id, [p, at]] of want) { let a = st.act.get(id); if (!a) { a = { p, x: DOOR.x, y: DOOR.y, dir: [0, 1], path: [] }; if (st.t < .3) Object.assign(a, { x: at.x, y: at.y }); st.act.set(id, a); } a.out = false; if (!a.to || a.to.x !== at.x || a.to.y !== at.y) { a.to = at; a.path = way(a, at); } a.to = at; }
  for (const [id, a] of st.act) { if (!want.has(id) && !a.out) { a.out = true; a.to = DOOR; a.path = way(a, DOOR); } if (!s.people.includes(a.p)) { st.act.delete(id); continue; }
    let go = PACE * dt * (a.path.length > 2 ? 1.25 : 1); a.go = a.path.length > 0; while (go > 0 && a.path.length) { const [x, y] = a.path[0], d = Math.hypot(x - a.x, y - a.y); if (d <= go) { a.x = x; a.y = y; go -= d; a.path.shift(); } else { a.dir = [(x - a.x) / d, (y - a.y) / d]; a.x += a.dir[0] * go; a.y += a.dir[1] * go; go = 0; } } if (!a.path.length) { if (a.out) st.act.delete(id); else a.dir = a.to.dir; } }
}
function way(a, b) { if (Math.hypot(a.x - b.x, a.y - b.y) < .05) return []; if (Math.abs(a.x - b.x) < .05) return [[b.x, b.y]]; return [[a.x, AISLE], [b.x, AISLE], [b.x, b.y]].filter(([x, y], k) => k > 0 || Math.abs(y - a.y) > .03); }

// ---------- 짐승의 자리: 시각만 보고 정해요 ----------
function beasts(s, o, t) {
  const day = s.hour > 6 && s.hour < 18.5, K = o.kind; let L = [];
  if (K === 'cote') { const E = s.ewes, n = Math.min(48, E.filter(e => e.m === 'in').length), A = E.filter(e => e.m === 'in').slice(0, n); return A.map((e, k) => { const c = k % 8, r = Math.floor(k / 8), z = e.c * 7 + k; return { sp: 'ewe', c: e.c, w: e.w, small: !s.grownE(e), x: .75 + c * .86 + (r % 2) * .3 + (hash(k, 1) - .5) * .2, y: 2.15 + r * .78 + (hash(k, 2) - .5) * .2, dir: [hash(z, 4) > .5 ? .8 : -.8, .5], st: hash(z, Math.floor(t / 9)) > .75 ? 'stand' : 'sleep' }; }); }
  if (K === 'coop') { const n = SEA.HERD.coop.n + (o.extra || 0); for (let k = 0; k < n; k++) L.push({ sp: 'hen', c: (o.herd && o.herd[k] || { c: k % 3 }).c, name: o.herd && o.herd[k] ? o.herd[k].n : '' }); if (o.young) for (let k = 0; k < 3; k++) L.push({ sp: 'hen', c: 0, small: true }); }
  else if (K === 'pen') for (let k = 0; k < SEA.HERD.pen.n; k++) L.push({ sp: 'goat', c: (o.herd && o.herd[k] || { c: k }).c, name: o.herd && o.herd[k] ? o.herd[k].n : '' });
  else if (K === 'ranch') for (let k = 0; k < (o.wools || []).length; k++) L.push({ sp: 'ewe', c: (o.herd && o.herd[k] || { c: 0 }).c, w: Math.min(1, o.wools[k] / SEA.FLEECE), name: o.herd && o.herd[k] ? o.herd[k].n : '' });
  else if (K === 'fold') { const all = s.night || !day; if (all) { for (const q of s.flock()) L.push({ sp: 'goat', c: q.c || 0, small: !s.grown(q), name: q.name }); for (const q of s.fowls()) L.push({ sp: 'hen', c: q.c || 0, small: !s.grown(q), name: q.name }); } }
  L.forEach((a, k) => {                         // 저마다 세 자리를 오가요. 밤에는 잠자리에서 자요
    const per = 13 + hash(k, 7) * 7, z = t / per + hash(k, 8), n = Math.floor(z), u = z - n, at = m => { const q = hash(k * 3 + m % 5, 9), c = k % 4, r = Math.floor(k / 4); return [1.5 + c * 1.5 + q * 1.1, 2.4 + ((r + m) % 3) * 1.35 + hash(k + m, 6) * .6]; }, A = at(n), B = at(n + 1), go = clamp((u - .78) / .2, 0, 1), dx = B[0] - A[0], dy = B[1] - A[1], m = Math.hypot(dx, dy) || 1;
    if (day) { a.x = A[0] + dx * go; a.y = A[1] + dy * go; a.dir = go > 0 && go < 1 ? [dx / m, dy / m] : [hash(k, n) > .5 ? .8 : -.8, .5]; a.st = go > 0 && go < 1 ? 'walk' : hash(k, n + 20) > .55 ? 'eat' : hash(k, n + 20) > .2 ? 'stand' : 'sit'; }
    else if (a.sp === 'hen' && K === 'coop') { a.x = 1.35 + k % 7 * .62; a.y = .55; a.h = 1.02 - (a.small ? .4 : 0); a.dir = [.1, 1]; a.st = 'sleep'; }        // 닭은 횃대에서
    else { a.x = 1.2 + k % 5 * 1.25 + hash(k, 2) * .3; a.y = 2.1 + Math.floor(k / 5) * 1.3 + hash(k, 3) * .3; a.dir = [hash(k, 4) > .5 ? .8 : -.8, .5]; a.st = 'sleep'; }
  }); return L;
}
// ---------- 한 장면 ----------
const ROLE = { flour: -1, light: 1 };
function scene(s, st, dt = 0) {
  const o = st.o, h = s.hour, K = o.kind; if (!s.obj.includes(o) || !o.done) return null; step(s, st, dt); const L = crew(s, o), c = s.craft(o), dark = h < 5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 2 : h > 17.5 ? (h - 17.5) / 3 : 0;
  const S = { inside: K, o, t: st.t, T: { a: 0, b: 0, c: 0, d: 0 }, menu: {}, drink: 'beer', dishes: [], mugs: [], bunks: 0, work: -1, pan: null, bird: false, night: s.night, people: [], beasts: [], day: dark < .5, dark, lamp: dark > .3 ? 1 : 0, fire: 0, line: null, title: SEA.BUILD[K].name, sub: null, cam: { x: 4, y: 3.2, h: .6, z: 1 }, season: s.season(), hour: h, hot: [], m: {}, k: c ? c.k : 0, u: c ? c.u : 0, r: c ? c.r : '', who: c ? c.p : null }, m = S.m;
  const arrived = p => { const a = st.act.get(p.id); return !!a && !a.path.length; }, busy = L.find(arrived); S.on = !!busy;        // on: 일하는 사람이 제자리에 섰나
  if (K === 'mill') {
    const W = s.power(), w = W.wind, to = ROLE[o.role] || 0; if (st.lever === null) st.lever = to; if (st.lever !== to) { st.hold = (st.hold === undefined ? .9 : st.hold) - dt; const me = [...st.act.values()].find(a => a.p.name === '나'); if (st.hold < 0 || me && !me.path.length && st.hold < .6) st.lever += clamp(to - st.lever, -dt * 2.2, dt * 2.2); } else st.hold = undefined;
    st.turn += dt * w * .11; const p = L[0], r = p && p.carry && p.carry.r; Object.assign(m, { turn: st.turn, lever: st.lever, role: o.role || '', wind: w, lit: o.role === 'light' ? W.lit : 0, lamps: W.lamps, grind: S.on && r === 'flour', press: S.on && !!r && r !== 'flour', grape: r === 'gjuice', u: p ? clamp(((p.beats || 0) + Math.min(1, p.t / (p.beat || 1))) / SEA.RECIPE[r || 'flour'].beats, 0, 1) : 0, wheat: s.res.wheat, flour: s.res.flour || 0 }); if (o.role === 'light' && dark > .3) S.lamp = 1;
    S.sub = st.lever !== to ? '손잡이를 당겨 톱니를 갈아 물려요' : o.role === 'flour' ? m.grind ? '맷돌이 밀을 곱게 빻고 있어요' : m.press ? `${m.grape ? '포도' : '당근'} 주스를 짜고 있어요` : '맷돌이 밀을 기다려요' : o.role === 'light' ? W.lamps ? `발전기가 등불 ${W.lit}개를 밝힐 힘을 만들어요` : '발전기가 돌아요. 「짓기」에서 등불을 놓아요' : '톱니바퀴만 돌아요. 손잡이를 당겨 할 일을 골라요';
    S.hot = [{ x: 2, y: 1.5, h: .6, r: 1, act: 'flour' }, { x: 5.25, y: 1.5, h: .6, r: 1, act: 'light' }, { x: 3.6, y: 2.5, h: .8, r: .9, act: 'lever' }]; S.cam = { x: 3.9, y: 2.8, h: .85, z: 1.06 };
  } else if (K === 'brewery') {
    const C = o.casks || []; Object.assign(m, { wine: c.r === 'wine', mak: c.r === 'mak', casks: C.map(q => ({ k: q.k || 'beer', n: q.n, ripe: s.ripe(q), nights: s.nights(q), old: clamp(s.day - q.day, 0, 9) })), beer: s.res.beer || 0, wines: s.res.wine || 0, pick: st.pick }); if (m.mak && (S.k === 1 || S.k === 2)) S.k = 3 - S.k; S.fire = S.on && S.k === 2 && !m.wine ? 1 : 0; S.drink = m.wine ? 'wine' : m.mak ? 'mak' : 'beer'; S.hot = [0, 1, 2, 3].map(k => ({ x: .85, y: 3 + k, h: .45, r: .55, act: 'cask', k })); S.cam = { x: 3.3, y: 3.3, h: .5, z: 1.06 };
  } else if (K === 'oven') { Object.assign(m, { loaf: o.loaf || 0, bake: clamp((o.bake || 0) / SEA.BAKE, 0, 1), bread: s.res.bread || 0, flour: s.res.flour || 0 }); S.fire = c.k ? 1 : .25; S.cam = { x: 3.8, y: 2.9, h: .5, z: 1.06 }; }
  else if (K === 'dairy') { const C = o.casks || []; Object.assign(m, { casks: C.map(q => ({ k: 'cheese', n: q.n, ripe: s.ripe(q), old: clamp(s.day - q.day, 0, 2) })), cheese: s.res.cheese || 0, milk: s.res.milk || 0 }); S.fire = S.on && c.k <= 2 && c.k > 0 ? 1 : .15; }
  else if (K === 'loom') { Object.assign(m, { next: s.toKnit(), wool: s.res.wool || 0, quilt: s.got.quilt || 0, turn: st.turn }); if (S.on && c.k === 2) st.turn += dt * 5; S.fire = s.season() === 'winter' || dark > .5 ? .8 : .2; }
  else if (K === 'forge') { const b = o.beat || 0, G = SEA.GEAR[o.make]; Object.assign(m, { make: o.make || '', beat: b, ore: o.lug ? 1 : 0, got: Object.keys(SEA.GEAR).filter(k => s.got[k]), smelt: S.on && b < 6, hit: S.on && b >= 6 }); S.fire = m.smelt || m.hit ? 1 : o.make ? .6 : .25; S.k = o.make ? b < 6 ? 1 : 2 : 0; S.u = G ? clamp(b / G.beats, 0, 1) : 0; S.sub = !o.make ? m.got.length === 4 ? '연장을 모두 만들었어요. 불씨만 살아 있어요' : '무엇을 만들지 정하면 불을 키워요' : `${G.name}: ${!o.lug ? '쇳돌을 기다려요' : b < 6 ? '쇠를 빨갛게 녹여요' : '모루에 놓고 땅땅 두드려요'}`; }
  else if (K === 'store') { const R = s.res; m.goods = ['log', 'stone', 'wheat', 'flour', 'food', 'beer', 'wine', 'juice', 'cheese', 'bread', 'wool', 'copper'].map(k => [k, k === 'juice' ? (R.juice || 0) + (R.gjuice || 0) : R[k] || 0]); m.rats = Math.min(4, s.rats || 0); m.cat = !!s.cat && !s.cat.inn; m.hunt = !!s.cat && s.cat.st === 'hunt'; S.sub = m.rats ? `쥐 ${m.rats}마리가 자루 사이를 쪼르르 다녀요` : m.cat ? `${s.cat.n}가 자루 위에서 망을 봐요` : '온 마을의 살림이 여기 있어요'; }
  else if (K === 'hut') { const Q = s.people.filter(p => p.door === o.id && p.inside && s.night === 'sleep'); S.bunks = o.bunks || 1; S.people = []; Q.slice(0, S.bunks * 2).forEach((p, k) => S.people.push({ p, k, x: .55, y: root.EVENING ? root.EVENING.BUNK[k >> 1] : 1.25, h: [.42, 1.38][k & 1], dir: [0, 1], pose: 'lie', carry: '' })); S.lamp = s.night === 'eat' ? 1 : 0; S.fire = s.night ? .4 : .1; S.sub = Q.length ? `${Q.length}명이 여기서 자요` : s.night ? '모두 큰 오두막에 모여 있어요' : '낮에는 비어 있어요'; }
  else { S.beasts = beasts(s, o, st.t); const n = S.beasts.length; m.feed = o.feed || 0; m.out = o.out || 0; m.wool = Math.min(9, Math.ceil((o.wool || 0) / 20)); m.nest = K === 'coop' ? Math.min(8, o.out || 0) : 0; m.brood = !!o.brood; if (K === 'cote') m.clips = L.filter(p => p.job.what === 'clip').slice(0, 4).map((p, k) => ({ k, u: clamp((p.beats || 0) / 6, 0, 1), on: arrived(p) })); S.lamp = dark > .3 ? .55 : 0;
    S.sub = K === 'cote' ? m.clips.length ? '가위 소리만 사각사각. 털을 깎아요' : n ? `양 ${s.ewes.filter(e => e.m === 'in').length}마리가 안에서 자요` : s.ewes.length ? '양들은 풀밭에 나갔어요. 저녁에 돌아와요' : '아직 비어 있어요' : K === 'coop' ? dark > .5 ? '모두 횃대에 올라가 자요' : m.nest ? `둥지에 달걀 ${o.out}개가 있어요` : '꼬꼬, 바닥을 콕콕 쪼아요' : K === 'pen' ? dark > .5 ? '짚 위에서 꾸벅꾸벅 자요' : '짚을 오물오물 씹어요' : K === 'ranch' ? dark > .5 ? '서로 기대어 자요' : '비 오는 날에는 여기서 쉬어요' : n ? '염소와 닭이 옹기종기 모여 자요' : '낮에는 비어 있어요. 해가 지면 돌아와요'; }
  const ph = S.t * 1.5 % 1; for (const a of st.act.values()) { if (K === 'hut') break; const go = a.path.length > 0, q = a.to || DOOR, J = a.p.job && a.p.job.o === o ? a.p : null; let pose = go ? 'walk' : q.pose, hh = go ? 0 : q.h || 0; if (pose === 'stomp') hh = .3 + Math.abs(Math.sin(S.t * 5)) * .14; S.people.push({ p: a.p, k: S.people.length, x: a.x, y: a.y, h: hh, dir: a.dir, pose, ph: pose === 'hammer' && J ? clamp(a.p.t / (a.p.beat || .6), 0, .999) : ph, carry: '', load: go && a.p.carry && (a.out || J) ? a.p.carry : null }); }
  return S;
}
// 나를 어느 자리로 보내요: 손잡이 앞, 술통 앞
function send(st, where, k = 0) { const q = where === 'lever' ? P(4.2, 2.62, -1, -.2, 'work') : where === 'cask' ? P(1.95, 3 + k, -1, 0, 'stand') : null; if (q) st.me = { ...q, wait: 2.6 }; }
const can = o => !!o && o.done && KINDS.includes(o.kind);
root.INSIDE = { start, scene, send, can, KINDS, SPOT, hash }; if (typeof module !== 'undefined') module.exports = root.INSIDE;
})(typeof window !== 'undefined' ? window : globalThis);
