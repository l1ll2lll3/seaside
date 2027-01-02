// 바닷가 섬 새 판 — 자동: 할 일을 보고 다음에 칠할 곳과 놓을 자리를 스스로 정해요
// plan()은 화면을 몰라요 (tools/test_sim.js가 그대로 써요). 아래쪽 AUTO는 손이 움직이는 모습을 보여 줘요
(function (root) {
'use strict';
const S = root.SEA || require('./sim.js'), { N, GATHER, BUILD, FOLK, GOALS } = S;
const RES = { log: '통나무', stone: '돌', food: '먹을거리', copper: '구리' }, FROM = { log: 'chop', stone: 'mine', food: 'pick' };
const SAY = { chop: n => `나무 ${n}그루를 칠해요`, mine: n => `돌 ${n}곳을 칠해요`, pick: n => `열매 덤불 ${n}곳을 칠해요` };
const jong = w => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0, eul = w => w + (jong(w) ? '을' : '를');
const wx = o => (o.i - o.j) * 16, wy = o => (o.i + o.j) * 8, far = (o, c) => Math.hypot(o.i - c[0], o.j - c[1]);
const wait = (what, why, at) => ({ type: 'wait', what, why, at });

const reachMap = (s, p) => s.flood(Math.round(p.i), Math.round(p.j));
const canGo = (s, F, o) => s.sides(o).some(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && F.D[i * N + j] < 1e8);
// 맡긴 일에서 곧 들어올 양
const coming = (s, r) => s.obj.reduce((t, o) => t + (o.mark && !o.stuck && GATHER[o.kind] && S.isleAt(o.i, o.j) === 'home' ? GATHER[o.kind].gives[r] || 0 : 0), s.held(r));
function gather(s, F, r, lack, why) {           // 모자란 만큼, 가까운 곳에서 한 번에 끌 수 있게
  const tool = FROM[r], more = lack - coming(s, r); if (more <= 0) return null;
  const L = s.obj.filter(o => !o.mark && GATHER[o.kind] && GATHER[o.kind].gives[r] && S.isleAt(o.i, o.j) === 'home' && s.canMark(o, tool) && canGo(s, F, o)).sort((a, b) => far(a, s.home()) - far(b, s.home())); if (!L.length) return null;
  const a = L[0], near = L.slice(1).sort((p, q) => far(p, [a.i, a.j]) - far(q, [a.i, a.j])), list = [a]; let got = GATHER[a.kind].gives[r];
  for (const o of near) { if (got >= more || list.length >= 6 || far(o, [a.i, a.j]) > 5) break; list.push(o); got += GATHER[o.kind].gives[r]; }
  const X = list.map(wx), Y = list.map(wy), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  for (const o of near) if (!list.includes(o) && wx(o) >= x0 && wx(o) <= x1 && wy(o) >= y0 && wy(o) <= y1) list.push(o);   // 끈 네모 안의 것은 모두 칠해져요
  return { type: 'mark', tool, list, what: SAY[tool](list.length), why };
}
function spot(s, F, kind, least, extra, at) {   // 모닥불(또는 at)에서 가깝고, 둘레가 트인 자리
  const h = at || s.home(), w = BUILD[kind].w; let best = null, bs = 1e9;
  for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
    const d = Math.hypot(i + (w - 1) / 2 - h[0], j + (w - 1) / 2 - h[1]); if (d < least || d >= bs || s.canPlace(kind, i, j)) continue; const o = { i, j, w }; if (extra && !extra(o)) continue;
    let v = d; if (!BUILD[kind].water && !BUILD[kind].over) for (const [a, b] of s.sides(o)) { const q = s.at(a, b); if (q && q.kind !== 'stump') v += kind === 'lamp' ? .5 : 1.5; if (s.ground(a, b) === S.WATER) v += 3; }
    if (BUILD[kind].over) o.cells = s.span(i, j).cells; if (v < bs && canGo(s, F, o)) { bs = v; best = [i, j]; }
  }
  return best;
}
function plot(s, F, need) {                     // 밭: 한 번에 끌 수 있는 네모
  for (const [a, b] of [[3, 2], [2, 3], [2, 2], [3, 1], [1, 3], [2, 1], [1, 2], [1, 1]]) {
    if (a * b > need) continue; const h = s.home(); let best = null, bd = 1e9;
    for (let i = 1; i < N - a; i++) for (let j = 1; j < N - b; j++) { const d = Math.hypot(i + (a - 1) / 2 - h[0], j + (b - 1) / 2 - h[1]); if (d < 2.6 || d >= bd) continue; let ok = true; for (let x = 0; x < a && ok; x++) for (let y = 0; y < b; y++) if (s.canPlace('field', i + x, j + y)) { ok = false; break; } if (ok && canGo(s, F, { i, j, w: 1 })) { bd = d; best = [i, j]; } }
    if (best) { const T = []; for (let x = 0; x < a; x++) for (let y = 0; y < b; y++) T.push([best[0] + x, best[1] + y]); return T; }
  }
  return null;
}
function build(s, F, kind, count, why, at) {        // 놓고, 모자란 재료를 모으고, 다 지을 때까지
  const B = BUILD[kind], L = s.obj.filter(o => o.kind === kind), site = L.find(o => !o.done);
  if (S.isPlot(kind)) { const W = s.obj.filter(o => o.kind === 'field' && (o.crop || 'field') === kind), site = W.find(o => !o.done); if (W.length < count) { const T = plot(s, F, count - W.length); if (T) return { type: 'field', kind, tiles: T, what: `${B.name} ${T.length}칸을 일궈요`, why }; } return site ? wait('밭을 일구고 있어요', why, site) : null; }
  if (site && site.stuck && !site.paid) return { type: 'erase', list: [site], what: `${B.name} 터를 옮겨요`, why: '거기까지 가는 길이 막혔어요' };
  if (!site) { if (L.length >= count) return null; const p = spot(s, F, kind, { fire: 1.5, lamp: 2.5, mill: 4, bridge: 1, raft: 1, boat: 1, snowman: 2.9, coop: 5, pen: 5, forge: 4, oven: 3.5, brewery: 4, dairy: 4, ranch: 5, loom: 4, arbor: 4.5 }[kind] || 3, kind === 'lamp' ? o => !L.some(q => Math.hypot(q.i - o.i, q.j - o.j) < 5) : null, at); return p ? { type: 'place', kind, i: p[0], j: p[1], what: `${eul(B.name)} 놓아요`, why } : null; }
  const lack = s.lacks(site); if (!lack) return wait(`${eul(B.name)} ${B.verb || '짓'}고 있어요`, site.paid ? '손이 빈 사람은 모두 와서 거들어요' : '곧 사람이 와요', site);
  for (const r in lack) { const g = gather(s, F, r, lack[r], `${B.name}에 ${RES[r]} ${lack[r]}개가 더 필요해요`); if (g) return g; }
  return Object.keys(lack).some(r => coming(s, r)) ? wait(`${B.name} 재료를 모으고 있어요`, Object.entries(lack).map(([r, n]) => `${RES[r]} ${n}개`).join(', ') + ' 남았어요') : wait(`${B.name} 재료가 모자라요`, '나무와 덤불은 며칠 뒤 다시 자라요');
}
function plan(s) {
  let a;
  if (s.night) return wait('밤이라 쉬고 있어요', '아침이 되면 이어서 해요');
  if (s.resting() && !s.trip && s.people.every(p => s.isle(p) === 'home') && !(GOALS[s.goal] || {}).find) return wait('비 오는 날이라 쉬어요', s.rough() ? '비가 세서 모두 집 안에 있어요' : s.arbor() ? '원두막에 둘러앉아 빗소리를 들어요' : '날이 개면 이어서 해요', s.nook() || s.house());
  const me = s.people.find(p => p.st !== 'aboard' && s.isle(p) === 'home'), G = GOALS[s.goal], T = s.trip, F = me ? reachMap(s, me) : null; if (T || G && (G.sail || G.cut || G.at)) { const a = trip(s, G, T, F); if (a && (a.type !== 'wait' || !me)) return a; const b = me && !(T && T.phase === 'board') ? chores(s, F) : null; if (b && a) b.quiet = a; return b || a || wait('마을을 돌보고 있어요', '다음 일을 기다려요'); }
  if (!me) return wait('바다를 건너고 있어요', '마을 사람들은 하던 일을 계속해요');
  const eat = s.people.length * S.EAT, short = eat + 2 - s.res.food; if (s.goal > 2 && short > 0) { const g = gather(s, F, 'food', short, `저녁에 먹을거리 ${eat}개가 필요해요`); if (g) return g; }
  if (!G) return tend(s, F);
  if (G.find) { const o = s.obj.find(o => o.kind === G.find); return !o ? null : o.mark ? wait('사람을 데리러 가고 있어요', '가장 가까운 사람이 가요', o) : { type: 'find', o, what: '부르는 사람을 눌러요', why: '함께 살면 일이 빨라져요' }; }
  if (G.ch === 6 && !G.build) return winter(s, F, G);
  if (G.bunk) return bunk(s, F, `할 일: ${G.title}`) || wait('2층 침대를 들이고 있어요', G.title);
  if (G.gear) return gear(s, F, G.gear, `할 일: ${G.title}`) || wait('돌쇠가 쇠를 두드려요', G.title);
  if (G.refit) { const o = s.obj.find(o => o.kind === 'yacht') || s.obj.find(o => o.kind === 'boat'); if (!o) return build(s, F, 'boat', 1, '돛을 달 나룻배가 필요해요') || wait(G.title, ''); if (o.kind === 'boat') return s.canRefit() ? wait('돛을 달 때를 기다려요', s.canRefit(), o) : { type: 'refit', o, what: '나룻배에 돛을 달아요', why: `할 일: ${G.title}` }; return build(s, F, 'yacht', 1, `할 일: ${G.title}`) || wait('돛을 달고 있어요', G.title); }
  if (G.settle) { const why = s.canSettle(); if (s.flock().length) return chores(s, F) || wait('쉼터를 마저 지으러 가요', '아침이 되면 다시 건너가요'); return why ? (s.res.log < 8 && gather(s, F, 'log', 8 - s.res.log, '쉼터를 지을 통나무가 필요해요')) || chores(s, F) || wait('염소를 태우고 떠날 때를 기다려요', why) : { type: 'settle', o: s.ship(), what: '염소를 태우고 갈대섬으로 떠나요', why: `할 일: ${G.title}` }; }
  if (G.id === 'quilt') return (!s.ranch() && build(s, F, 'ranch', 1, '양털이 있어야 이불을 떠요')) || (!s.loom() && build(s, F, 'loom', 1, '이불을 뜰 곳이 필요해요')) || tend(s, F);
  if (G.id === 'cheese') { if (!s.dairy()) return build(s, F, 'dairy', 1, '치즈를 만들 곳이 필요해요') || wait(G.title, ''); return chores(s, F) || wait('치즈를 기다려요', s.inCasks('cheese') ? '시렁에서 이틀 밤 익어요' : '젖이 모이면 갈대섬에 다녀와요'); }
  if (G.party) { const why = s.canParty(); return why ? chores(s, F) || wait('다 같이 바다로 나갈 때를 기다려요', why) : { type: 'party', o: s.ship(), what: '다 같이 뱃놀이를 떠나요', why: `할 일: ${G.title}` }; }
  if (G.build) return build(s, F, G.build, G.count ? G.count(s) : S.isPlot(G.build) ? 6 : 1, `할 일: ${G.title}`) || wait('빈자리를 찾고 있어요', G.title);
  if (G.role) { const o = s.mills()[0]; return o ? { type: 'role', o, role: G.role, what: '풍차에 방아를 달아요', why: `할 일: ${G.title}` } : build(s, F, 'mill', 1, '방아를 달 풍차가 필요해요'); }
  if (G.id === 'juice') { if (!s.mills('flour').length) return s.mills()[0] ? { type: 'role', o: s.mills()[0], role: 'flour', what: '풍차에 방아를 달아요', why: '방아로 주스를 짜요' } : build(s, F, 'mill', 1, '주스를 짤 풍차가 필요해요'); return (s.spare() < 40 && build(s, F, 'field', 14, '주스를 짤 당근을 더 길러요')) || chores(s, F) || wait('당근 주스를 짜고 있어요', '손이 비면 저절로 해요'); }
  if (G.id === 'beer' && (a = build(s, F, 'brewery', 1, '맥주를 빚을 곳이 필요해요') || build(s, F, 'wheat', 12, '맥주를 빚을 밀을 더 길러요'))) return a; if (G.id === 'bread' && (a = build(s, F, 'oven', 1, '빵을 구울 화덕이 필요해요'))) return a; if (G.id === 'chimac' && !s.built('coop')) return build(s, F, 'coop', 1, '닭장이 있어야 닭이 늘어요') || wait(G.title, '');
  if (!G.tool) { if (!s.built('dock') && G.id === 'grill') return build(s, F, 'dock', 1, '생선을 잡을 낚시터가 필요해요') || wait(G.title, ''); return chores(s, F) || wait('손이 비면 저절로 해요', G.title); }
  const r = { chop: 'log', mine: 'stone', pick: 'food' }[G.tool], [have, need] = G.prog(s), each = G.tool === 'chop' ? 2 : 1;
  return gather(s, F, r, (need - have) * each, `할 일: ${G.title}`) || wait('맡긴 일을 하고 있어요', `${G.title} ${Math.min(have, need)}/${need}`);
}
// 오두막 한 채에 2층 침대를 채워요. 대장간에서는 돌쇠가 하나씩 만들어요
function bunk(s, F, why) { const o = s.house(); if (!o) return build(s, F, 'hut', 1, why); if (s.snug()) return null; if (o.order) return (o.lug ? null : gather(s, F, 'log', 4 - s.res.log, '2층 침대에 통나무 4개가 들어요')) || wait('2층 침대를 들이고 있어요', '통나무를 안으로 날라 짜 맞춰요', o); return { type: 'bunk', o, what: '오두막에 2층 침대를 들여요', why }; }
function gear(s, F, L, why) { const o = s.forge(), k = L.find(k => !s.got[k]); if (!o) return build(s, F, 'forge', 1, why); if (!k) return null; if (o.make) return (o.lug ? null : gather(s, F, 'stone', 6 - s.res.stone, '쇠를 뽑을 돌 6개가 필요해요')) || wait(`${eul(S.GEAR[o.make].name)} 만들고 있어요`, '돌에서 쇠를 뽑아 두드려요', o); return { type: 'gear', o, k, what: `대장간에서 ${eul(S.GEAR[k].name)} 만들어요`, why }; }
// 겨울 채비: 장작을 쌓고, 먹을거리를 모으고, 계절을 기다리는 동안에는 섬을 가꿔요
function winter(s, F, G) {
  let a; if (G.id === 'wood') { if (!s.hearth()) return build(s, F, 'fire', 1, '겨울밤을 날 모닥불이 필요해요'); const lack = s.woodNeed() - s.wood() - s.people.reduce((n, p) => n + (p.carry && p.carry.r === 'wood' ? p.carry.n : 0), 0) - s.res.log; return lack > 0 && gather(s, F, 'log', lack, `겨울 장작이 ${lack}개 더 필요해요`) || wait('장작을 불가로 나르고 있어요', `${s.wood()}/${s.woodNeed()}개 쌓았어요`, s.hearth()); }
  if (G.id === 'harvest' && (a = build(s, F, 'field', 12, '가을에는 밭에서 하나씩 더 거둬요'))) return a;
  if (G.id === 'larder') { if ((a = build(s, F, 'dock', 1, '생선을 잡을 낚시터가 필요해요'))) return a; if (s.got.wheat && s.mills('flour').length && (a = build(s, F, 'oven', 1, '겨울에 먹을 빵을 구워요') || build(s, F, 'wheat', 9, '겨울에 먹을 빵을 만들어요'))) return a; }
  return tend(s, F);
}
// 바다 건너의 일: 떠나고, 갈대를 베어 길을 내고, 함께 돌아와요
function trip(s, G, T, F0) {
  if (T && T.out && F0 && !(G && (G.sail || G.at || G.cut))) { const b = tendSoon(s, F0); if (b) return b; }
  if (T) return wait(T.party && T.phase === 'load' ? '도시락을 싣고 있어요' : T.phase === 'picnic' ? '갈대섬에서 도시락을 먹어요' : T.party && T.phase === 'sail' && T.to === 'sea' ? '배로 섬을 한 바퀴 돌아요' : T.phase === 'feast' ? '갑판에서 나눠 먹어요' : T.phase === 'load' ? (s.seaDay('market') ? '배에 짐을 싣고 있어요' : '아침이 되면 장터로 떠나요') : T.phase === 'angle' ? '먼바다에서 낚시해요' : T.phase === 'deal' ? '장터에서 바꾸고 있어요' : T.phase === 'board' ? '배에 타고 있어요' : T.to === 'home' ? '집으로 가고 있어요' : `${S.toward(T.to)} 가고 있어요`, T.party ? '모두 함께 탔어요' : '마을 사람들은 하던 일을 계속해요', s.ship());
  if (s.wish && (G && G.sail === 'market')) return wait('뱃놀이를 기다려요', '한낮에 다 같이 떠나요');
  const go = (to, what) => { const why = s.canSail(to); return why ? wait('떠날 때를 기다려요', why) : { type: 'sail', to, o: s.ship(), what, why: `할 일: ${G.title}` }; };
  const f = s.ship(); if (!f) return null; if (f.at === 'home' && s.canUnload() && (G.sail || G.cut || G.at)) return wait('싣고 온 짐을 내리고 있어요', '다 내리면 떠나요', f);
  if (G.deal) { const why = s.canSail('market'); if (why) return wait('떠날 때를 기다려요', why); if (s.got.rat && !s.got.cat && s.dealMax('cat')) return { type: 'deal', id: 'cat', n: 1, o: f, what: '고양이부터 데려와요', why: '창고에 쥐가 들어서 밀이 줄어요' }; const id = G.deal === true ? 'stone' : G.deal === 'juice' ? 'juice>stone' : G.deal; if (s.dealMax(id) > 0) return { type: 'deal', id, n: Math.min(2, s.dealMax(id)), o: f, what: id.startsWith('juice') ? '당근 주스를 장터로 보내요' : '남는 먹을거리를 장터로 보내요', why: S.ONCE[id] ? `${eul(S.ONCE[id].name)} 바꿔 와요` : '돌과 바꿔 와요' }; if (id.startsWith('juice')) return (F0 && s.spare() < 40 && build(s, F0, 'field', 14, '주스를 짤 당근을 더 길러요')) || (F0 && chores(s, F0)) || wait('당근 주스를 짜고 있어요', '다 짜면 장터에 가요'); const g = F0 && gather(s, F0, 'food', ((S.ONCE[id] || { price: 20 }).price + 2) + s.people.length * S.EAT - s.res.food, '장터에 가져갈 먹을거리가 더 필요해요'); return g || wait('먹을거리를 모으고 있어요', '당근이 자라면 장터에 가요'); }
  if (G.sail) return go(G.sail, G.sail === 'home' ? '함께 집으로 떠나요' : `${S.ISLES[G.sail]}으로 떠나요`);
  if (G.at) {                                   // 섬에서 캐 오기: 구리와, 가는 김에 바위도
    const p = s.people.find(p => s.isle(p) === G.at && p.st !== 'aboard'); if (!p) return go(G.at, `${S.ISLES[G.at]}으로 떠나요`); if (s.obj.some(q => q.mark && !q.stuck && S.isleAt(q.i, q.j) === G.at)) return wait('구리를 캐고 있어요', '캔 것은 뗏목에 실어요', p);
    const F = reachMap(s, p), near = k => s.obj.filter(q => q.kind === k && S.isleAt(q.i, q.j) === G.at && !q.mark && canGo(s, F, q)).sort((a, b) => far(a, [p.i, p.j]) - far(b, [p.i, p.j])), L = near('copper').slice(0, 3); if (L.length) return { type: 'mark', tool: 'mine', list: L.concat(near('rock').filter(q => far(q, [L[0].i, L[0].j]) < 5).slice(0, 2)), what: `구리 바위 ${L.length}곳을 캐요`, why: `할 일: ${G.title}` };
    return clearTo(s, p, s.obj.filter(q => q.kind === 'copper' && S.isleAt(q.i, q.j) === G.at).sort((a, b) => far(a, [p.i, p.j]) - far(b, [p.i, p.j]))[0]) || wait('길을 찾고 있어요', G.title);
  }
  const o = s.obj.find(o => o.kind === G.find), p = o && s.people.find(p => s.isle(p) === S.isleAt(o.i, o.j) && p.st !== 'aboard'); if (!o) return null; if (!p) return go(S.isleAt(o.i, o.j), `${S.ISLES[S.isleAt(o.i, o.j)]}으로 떠나요`);
  if (o.mark) return wait(`${FOLK[o.kind].name}${jong(FOLK[o.kind].name) ? '을' : '를'} 데리러 가고 있어요`, '가장 가까운 사람이 가요', o); const F = reachMap(s, p); if (canGo(s, F, o)) return { type: 'find', o, what: '부르는 사람을 눌러요', why: '이제 길이 트였어요' };
  if (s.obj.some(q => q.kind === G.cut && q.mark)) return wait(G.cut === 'reed' ? '갈대를 베고 있어요' : '돌무더기를 치우고 있어요', '길을 내는 중이에요', p);
  return clearTo(s, p, o) || wait('길을 찾고 있어요', G.title);
}
// 막는 것을 치우면 가장 가까운 길을 찾아, 치울 것을 골라요
function clearTo(s, p, o) {
  if (!o) return null; const K = s.obj.filter(q => GATHER[q.kind] && q.kind !== 'bush' && q !== o && !q.mark && S.isleAt(q.i, q.j) === S.isleAt(o.i, o.j)); for (const q of K) q.mark = true; const H = s.flood(Math.round(p.i), Math.round(p.j), true); for (const q of K) q.mark = false;
  const e = s.sides(o).filter(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && H.D[i * N + j] < 1e8).sort((a, b) => H.D[a[0] * N + a[1]] - H.D[b[0] * N + b[1]])[0]; if (!e) return null; const W = s.pathTo(H, e[0], e[1]), list = [...new Set(W.flatMap(([i, j], k) => k ? [[i, j], [W[k - 1][0], j], [i, W[k - 1][1]]] : [[i, j]]).map(([i, j]) => s.at(i, j)))].filter(q => K.includes(q));        // 비스듬히 지날 때는 양옆도 비어야 해요
  return list.length ? { type: 'mark', tool: S.toolOf(list[0]), list, what: list.every(q => q.kind === 'reed') ? `갈대 ${list.length}곳을 베어요` : `길을 막는 ${list.length}곳을 치워요`, why: list[0].kind === 'reed' ? '갈대가 길을 막고 있어요' : '돌이 길을 막고 있어요' } : null;
}
// 떠나 있는 동안 마을이 할 일: 다음에 쓸 재료를 모아 두기
function tendSoon(s, F) { const T = s.trip; s.trip = null; const a = plan(s); s.trip = T; return a && !['wait', 'sail', 'deal', 'ferry', 'settle', 'party'].includes(a.type) ? a : null; }        // 낚시하러 나간 동안에도 마을 일은 이어져요
function chores(s, F) { let a; const eat = s.people.length * S.EAT + 2 - s.res.food; if (eat > 0 && (a = gather(s, F, 'food', eat, '저녁에 먹을거리가 필요해요'))) return a; for (const r of ['log', 'stone']) { const m = (r === 'log' ? 34 : 24) - s.res[r]; if (m > 0 && (a = gather(s, F, r, Math.min(m, 8), '남은 사람들이 재료를 모아 둬요'))) return a; } return null; }
function tend(s, F) {                           // 풍차 뒤: 섬을 넉넉하게 가꿔요
  const gone = k => (s.razed && s.razed[k]) || 0; let a;        // 직접 헌 것은 다시 짓지 않아요
  if (!s.house() && !gone('hut') && (a = build(s, F, 'hut', 1, '오두막에서 푹 자면 일이 빨라요'))) return a; if (s.house() && !s.snug() && s.house().bunks !== S.BUNKS && (a = bunk(s, F, '모두 한집에서 푹 자면 일이 빨라요'))) return a; if (s.wintered() && s.snug() && !gone('arbor') && (a = build(s, F, 'arbor', 1, '비 오는 날과 더운 날에 다 같이 쉴 곳이에요'))) return a;
  { const f = s.ship(); if (f && !s.wish && f.at === 'home' && !s.canUnload() && !s.canSail('market') && s.seaDay('market')) { const D = (id, n, what, why) => ({ type: 'deal', id, n: Math.min(n, s.dealMax(id)), o: f, what, why });       // 남는 것은 장터로
    if (s.got.rat && !s.got.cat && s.res.food > 120 && s.dealMax('cat')) return D('cat', 1, '고양이를 데려와요', '창고에 쥐가 들어서 밀이 줄어요'); if (!s.got.sheep && s.flock().length && s.res.food > 170 && s.dealMax('sheep')) return D('sheep', 1, '양 세 마리를 데려와요', '털로 이불과 목도리를 떠요'); for (const [k, what, why] of [['fowl', '닭 세 마리를 갈대섬에 풀어요', '염소와 함께 벌레를 쪼며 자라요'], ['well', '갈대섬에 우물을 파요', '염소와 닭이 맑은 물을 마셔요']]) if (!s.canFerry(k) && s.hour < 11 && (k !== 'well' || s.res.stone >= 20 && s.res.log >= 16)) return { type: 'ferry', k, o: f, what, why }; if (!s.canFerry('cote') && s.hour < 11 && s.res.log >= 56 && s.res.stone >= 30) return { type: 'ferry', k: 'cote', o: f, what: '갈대섬에 큰 양 우리를 지어요', why: '넓은 풀밭에서 양 떼를 키울 수 있어요' }; if (s.cote()) for (const [k, what, why] of [['ewe', '양 떼 열 마리를 데려와요', '갈대섬 풀밭에서 봄마다 늘어나요'], ['dog', '보더콜리를 데려와요', '저녁마다 양을 우리로 몰아 줘요']]) if (!s.got[k]) { const g = ['juice', 'milk', 'egg', 'food'].find(g => { const D2 = s.dealOf(g + '>' + k); return s.dealMax(g + '>' + k) && s.res[g] >= Object.values(D2.give)[0] + (g === 'food' ? 60 : 10); }); if (g) return D(g + '>' + k, 1, what, why); } if (!s.canSettle()) return { type: 'settle', o: f, what: '갈대섬에 염소를 풀어요', why: '갈대와 풀이 많아서 먹이가 안 들어요' }; if (s.ship().kind !== 'raft' && !s.flock().length && !s.hasKids() && !s.got.kid && s.res.food > 150 && s.dealMax('kid')) return D('kid', 1, '풀어 키울 염소를 데려와요', '갈대섬에서 저절로 잘 자라요'); if (s.built('boat') && !s.got.cloth && s.res.food > 130 && s.dealMax('cloth')) return D('cloth', 1, '돛천을 바꿔 와요', '나룻배에 돛을 달 수 있어요'); if (!s.got.goat && s.res.food > 170 && s.dealMax('goat')) return D('goat', 1, '염소 두 마리를 데려와요', '남는 당근을 먹고 우유를 내줘요'); if (!s.got.grape && s.dealMax('grape') && s.res.food > 110) return D('grape', 1, '포도나무를 바꿔 와요', '주스를 짜고 포도주를 담글 수 있어요'); if (!s.got.deco && s.dealMax('deco') && s.res.food > 80) return D('deco', 1, '꽃밭과 울타리를 바꿔 와요', '마을을 꾸밀 수 있어요');
    const woolly = s.cote() && s.res.wool >= 60 && !s.toKnit(), g = (woolly ? 'wool' : s.res.live >= 2 ? 'live' : s.res.wegg >= 10 ? 'wegg' : '') || ['juice', 'milk', 'egg'].find(k => s.res[k] >= 30) || (s.res.bread >= 60 ? 'bread' : s.res.beer >= 45 ? 'beer' : s.res.cheese >= 30 ? 'cheese' : s.res.wool >= 40 && !s.toKnit() ? 'wool' : s.res.wheat >= 200 ? 'wheat' : '') || (s.res.food > 160 ? 'food' : ''), of = { live: '토종닭을', wegg: '토종 달걀을', juice: '당근 주스를', milk: '우유를', egg: '달걀을', bread: '빵을', beer: '맥주를', cheese: '치즈를', wool: '양털을', wheat: '남는 밀을', food: '남는 먹을거리를' }[g]; if (g) for (const [r, t] of [['stone', '돌과'], ['log', '통나무와']]) if (s.res[r] < (woolly ? 700 : 80) && s.dealMax(g + '>' + r) > 1) return D(g + '>' + r, 10, `${of} 장터로 보내요`, `${t} 바꿔 와요`); } }
  if (s.got.hen && (a = build(s, F, 'coop', 1 - gone('coop'), '남는 당근으로 닭을 길러요'))) return a; if (s.got.goat && (a = build(s, F, 'pen', 1 - gone('pen'), '남는 당근으로 염소를 길러요'))) return a;
  if (s.built('coop') && s.goal > GOALS.findIndex(g => g.id === 'forge') && ((a = build(s, F, 'forge', 1 - gone('forge'), '돌쇠가 연장을 만들 곳이에요')) || s.forge() && (a = gear(s, F, ['pan', 'hoe', 'homi', 'nail'], '좋은 연장은 일을 덜어 줘요')))) return a;
  if (s.got.nail && !s.built('yacht') && !s.obj.some(o => o.kind === 'yacht') && (a = build(s, F, 'boat', 1, '뗏목보다 빠른 배로 장터에 다녀요'))) return a; if (s.obj.some(o => o.kind === 'yacht' && !o.done)) return build(s, F, 'yacht', 1, '돛을 달면 모두 함께 타요'); if (!s.canRefit()) return { type: 'refit', o: s.ship(), what: '나룻배에 돛을 달아요', why: '돛을 달면 모두 함께 타요' };
  if (s.got.wheat && s.mills('flour').length && (a = build(s, F, 'oven', 1 - gone('oven'), '밀가루로 빵을 구워요') || build(s, F, 'wheat', 9, '빵을 넉넉히 만들어요') || build(s, F, 'brewery', 1 - gone('brewery'), '남는 밀로 맥주를 빚어요'))) return a;
  if (s.got.grape && (a = build(s, F, 'grape', 6, '포도를 길러 주스와 포도주를 담가요'))) return a; if (s.goal > GOALS.findIndex(g => g.id === 'net') && (a = build(s, F, 'net', 1 - gone('net'), '저녁에 쳐 두면 아침에 물고기가 들어요'))) return a;
  if (s.flock().length && (a = build(s, F, 'dairy', 1 - gone('dairy'), '염소젖으로 치즈를 만들어요'))) return a;
  if (s.got.sheep && (a = build(s, F, 'ranch', 1 - gone('ranch'), '양이 지낼 풀밭이 필요해요') || build(s, F, 'loom', 1 - gone('loom'), '털로 이불과 목도리를 떠요'))) return a;
  if (s.got.deco && (a = build(s, F, 'bed', 6, '마을을 꾸며요'))) return a;
  // 두 번째 창고는 남은 나무 가까이에: 먼 길을 덜 다녀요
  { const T = s.obj.filter(o => GATHER[o.kind] && GATHER[o.kind].tool === 'chop').sort((p, q) => far(p, s.home()) - far(q, s.home())).slice(0, 16), at = T.length ? [T.reduce((n, o) => n + o.i, 0) / T.length, T.reduce((n, o) => n + o.j, 0) / T.length] : null; if (at && (a = build(s, F, 'store', 2 - gone('store'), '숲 가까이에 창고가 있으면 덜 걸어요', at))) return a; }
  if ((a = build(s, F, 'field', 12, '당근을 넉넉히 길러요'))) return a;
  if ((a = build(s, F, 'lamp', 4 - gone('lamp'), '밤에도 마을이 환해져요'))) return a;
  for (const r of ['log', 'stone']) { const m = 60 - s.res[r]; if (m > 0 && (a = gather(s, F, r, Math.min(m, 10), `창고에 ${eul(RES[r])} 채워요`))) return a; }
  return s.obj.some(o => o.mark) ? wait('창고를 채우고 있어요', '맡긴 일을 하는 중이에요') : wait('섬이 넉넉해요', '모두 느긋하게 지내요');
}
function apply(s, a) {                          // 정한 일을 규칙에 전해요. 그사이 바뀐 것은 건너뛰어요
  if (a.type === 'mark') return s.mark(a.list.filter(o => s.obj.includes(o) && s.canMark(o, S.toolOf(o)))) > 0;
  if (a.type === 'deal') return s.trade(a.id, a.n);
  if (a.type === 'role') return a.o.role === a.role || s.setRole(a.o, a.role);
  if (a.type === 'refit') return s.refit(); if (a.type === 'party') return s.party(); if (a.type === 'settle') return s.pioneer(); if (a.type === 'ferry') return s.ferry(a.k); if (a.type === 'bunk') return s.addBunk(a.o); if (a.type === 'gear') return s.makeGear(a.k);
  if (a.type === 'erase') return s.erase(a.list.filter(o => s.obj.includes(o))) > 0;
  if (a.type === 'sail') return s.sail(a.to);
  if (a.type === 'find') return s.obj.includes(a.o) && s.find(a.o);
  if (a.type === 'field') return a.tiles.map(t => s.place(a.kind || 'field', ...t)).some(Boolean);
  if (a.type === 'place') return !!s.place(a.kind, a.i, a.j);
  return false;
}
S.auto = { plan, apply }; if (typeof module !== 'undefined') module.exports = S.auto;

// ---------- 화면: 카메라가 가고, 단추가 켜지고, 손이 칠해요 ----------
if (typeof document === 'undefined') return;
root.AUTO = {
  on: false, act: null, t: 0, rest: 0, msg: null, held: 0,                      // held: 직접 하는 동안 비켜 있는 시간(초)
  active() { return this.on && this.held <= 0; },
  hold(sec) { if (!this.on) return; const was = this.held; this.held = Math.max(this.held, sec); if (was <= 0) { if (this.act && !this.act.done) this.act = null; APP.view.fly = null; APP.ui.sync(); } },
  resume() { this.held = 0; this.rest = .3; APP.ui.pick('hand'); },
  start() { if (this.on || APP.ui.modal) return; APP.ui.pick('hand'); if (APP.view.paused) APP.ui.setSpeed(1); this.on = true; this.act = null; this.rest = .3; this.held = 0; this.msg = ['자동으로 해요', '직접 해도 돼요. 손을 떼면 이어서 해요']; this.show(); APP.ui.toast('자동으로 해요. 끄려면 「자동」을 다시 눌러요'); },
  stop(quiet) { if (!this.on) return; this.on = false; this.act = null; APP.view.fly = null; this.show(); if (!quiet) APP.ui.toast('자동을 껐어요. 이제 직접 해요'); },
  toggle() { this.on ? this.stop() : this.start(); },
  show() { const b = document.getElementById('autoBtn'); b.classList.toggle('on', this.on); b.setAttribute('aria-pressed', this.on); APP.ui.sync(); },
  tool() { const a = this.act; return !a ? 'hand' : { mark: a.tool, place: 'build', field: 'build', erase: 'erase' }[a.type] || 'hand'; },
  tell(a) { if (this.msg && this.msg[0] === a.what && this.msg[1] === a.why) return; this.msg = [a.what, a.why]; APP.ui.sync(); },
  spots(a) { return a.type === 'field' ? a.tiles.map(([i, j]) => VIEW.toW(i, j)) : a.type === 'place' ? [VIEW.toW(a.i + (BUILD[a.kind].w - 1) / 2, a.j + (BUILD[a.kind].w - 1) / 2)] : (a.list || [a.o]).map(o => APP.view.center(o)); },
  look(x, y) { if (APP.still) return; const v = APP.view, [a, b] = v.toScreen(x, y); if (Math.abs(a - innerWidth / 2) > innerWidth * .26 || Math.abs(b - innerHeight / 2) > innerHeight * .2) v.goSee(x, y); },
  frame(dt) {
    if (!this.on || APP.ui.modal || APP.view.paused) return; const s = APP.sim, q = dt * (APP.view.speed > 1 ? 1.7 : 1); if (this.held > 0) { if (!APP.view.dragging && (this.held -= dt) <= 0) this.resume(); return; }
    if (this.act) { this.t += q; const a = this.act; if (!a.done && this.t >= 1.75) { a.done = true; if (apply(s, a)) APP.sound.play('mark'); } if (this.t >= 2.3) { this.act = null; this.rest = .5; APP.ui.sync(); if (s.trip && s.trip.phase === 'sail') APP.view.chase(true); } return; }
    if ((this.rest -= q) > 0) return; this.rest = .6; let a = plan(s); if (!a) return; if (a.quiet) { apply(s, a); a = a.quiet; }        // 떠나 있는 동안의 마을 일은 카메라를 옮기지 않고 맡겨요
    if (a.type === 'wait') { this.tell(a); const p = a.at || (s.people.find(p => p.job) || {}); if (s.trip && s.trip.phase === 'sail') APP.view.chase(true); if (p.i !== undefined && !s.night && !(s.trip && s.trip.phase === 'sail')) this.look(...(p.w ? APP.view.center(p) : VIEW.toW(p.i, p.j))); else if (s.night && !(s.trip && s.trip.phase === 'sail')) this.look(...VIEW.toW(...s.home())); return; }
    this.act = a; this.t = 0; this.tell(a); APP.view.follow = false; APP.ui.sync(); const P = this.spots(a); APP.view.lead(P.reduce((n, p) => n + p[0], 0) / P.length, P.reduce((n, p) => n + p[1], 0) / P.length);
  },
  draw(v, g) {                                  // 손이 끄는 네모, 놓일 자리. 돌려주는 값은 손의 자리
    const a = this.act; if (!a || a.done || this.t < .55) return null; const k = Math.min(1, (this.t - .55) / 1), e = Phaser.Math.Easing.Sine.InOut(k), P = this.spots(a), tall = a.tool === 'chop' ? 30 : 10;
    if (a.type === 'place') { v.ghost(g, a.kind, a.i, a.j); return [P[0][0] + (1 - e) * 46, P[0][1] + (1 - e) * 34]; }
    if (a.type === 'find' || a.type === 'sail' || a.type === 'deal' || a.type === 'role' || a.type === 'bunk' || a.type === 'gear' || a.type === 'refit' || a.type === 'party' || a.type === 'settle' || a.type === 'ferry') return [P[0][0] + (1 - e) * 46, P[0][1] - 10 + (1 - e) * 34];
    const X = P.map(p => p[0]), Y = P.map(p => p[1]), x0 = Math.min(...X) - 15, y0 = Math.min(...Y) - (a.type === 'field' ? 8 : tall), x1 = Math.max(...X) + 15, y1 = Math.max(...Y) + 8, x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    if (a.type === 'field') { const n = Math.ceil(a.tiles.length * e); a.tiles.slice(0, n).forEach(([i, j]) => v.dia(g, i, j, 1, 0x9fe07a, .45, .8)); const p = P[Math.max(0, n - 1)]; return p; }
    const col = VIEW.COL[a.type === 'erase' ? 'erase' : a.tool]; g.fillStyle(col, .16); g.fillRect(x0, y0, x - x0, y - y0); g.lineStyle(1, col, 1); g.strokeRect(x0, y0, x - x0, y - y0);
    for (const o of a.list) { const [ox, oy] = v.center(o); if (ox <= x && oy - tall <= y) v.dia(g, o.i, o.j, o.w, col, .5, 1); } return [x, y];
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
