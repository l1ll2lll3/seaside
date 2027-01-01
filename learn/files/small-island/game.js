// 작은 바닷가 섬: 3부에서 만든 것을 모두 합쳤어요. 마음껏 고쳐 보세요
// 나무를 누르면 베고, 빈 땅을 누르면 집을 지어요. 처음부터 하려면 R을 눌러요

// ---------- 값: 여기만 바꿔도 게임이 달라져요 ----------
const HUT = 6;              // 집 한 채에 드는 통나무
const WALK = 3;             // 1초에 걷는 칸
const DAY = 60;             // 하루가 몇 초인가
const REGROW = 1.5;         // 벤 나무가 며칠 뒤에 다시 자라나
const SAVE = 'small-island';

// ~ 바다, s 모래, g 풀, t 나무, b 열매 덤불
const map = [
  '~~~~~~~~~~',
  '~~ssssss~~',
  '~ssgtggss~',
  '~sgtggtgs~',
  '~sgggggbs~',
  '~stgggggs~',
  '~sgbggtgs~',
  '~ssgtggss~',
  '~~ssssss~~',
  '~~~~~~~~~~',
];
const N = map.length;
const COLOR = { '~': '#3c93c4', s: '#f0d9a0', g: '#7ab85c', t: '#7ab85c', b: '#7ab85c' };

let state = null;

function fresh() {
  const things = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (map[j][i] === 't') things.push({ kind: 'tree', i, j, hp: 5, mark: false });
      if (map[j][i] === 'b') things.push({ kind: 'bush', i, j, hp: 3, mark: false });
    }
  }
  const people = [[4, 4], [5, 5], [5, 3]].map(([i, j], look) => ({ i, j, look, st: 'idle', path: [], job: null, wait: 0 }));
  return { things, people, wood: 0, food: 12, day: 1, hour: 8, message: '나무를 눌러 보세요' };
}

// ---------- 규칙 ----------
function blocked(i, j) {
  if (i < 0 || j < 0 || i >= N || j >= N || map[j][i] === '~') return true;
  return state.things.some(o => o.i === i && o.j === j && o.kind !== 'stump');
}

function findPath(from, to) {
  const came = { [from.i + ',' + from.j]: null };
  const queue = [from];
  while (queue.length > 0) {
    const c = queue.shift();
    if (Math.abs(c.i - to.i) + Math.abs(c.j - to.j) === 1) {
      const out = [];
      for (let q = c; q; q = came[q.i + ',' + q.j]) out.push(q);
      return out.reverse();
    }
    for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const n = { i: c.i + di, j: c.j + dj };
      const key = n.i + ',' + n.j;
      if (key in came || blocked(n.i, n.j)) continue;
      came[key] = c;
      queue.push(n);
    }
  }
  return null;
}

function pickJob(p) {
  let best = null;
  for (const o of state.things) {
    if (!o.mark) continue;
    if (state.people.some(q => q !== p && q.job === o)) continue;
    const path = findPath({ i: Math.round(p.i), j: Math.round(p.j) }, o);
    if (path && (!best || path.length < best.path.length)) best = { o, path };
  }
  if (best) { p.job = best.o; p.path = best.path; p.st = 'walk'; }
}

function finish(o) {
  o.mark = false;
  if (o.kind === 'tree') {
    state.wood += 2;
    o.kind = 'stump';
    o.back = state.day + state.hour / 24 + REGROW;
  } else if (o.kind === 'bush') {
    state.food += 4;
    o.hp = 3;
  } else if (o.kind === 'hut') {
    o.done = true;
    state.message = '오두막을 다 지었어요';
  }
}

function stepPerson(p, dt) {
  if (isNight()) { p.st = 'idle'; p.job = null; return; }
  if (p.st === 'idle') { pickJob(p); return; }
  if (!p.job.mark) { p.st = 'idle'; p.job = null; return; }

  if (p.st === 'walk') {
    const next = p.path[0];
    if (!next) { p.st = 'work'; p.wait = .4; return; }
    const di = next.i - p.i, dj = next.j - p.j;
    const far = Math.hypot(di, dj), step = WALK * dt;
    if (far <= step) { p.i = next.i; p.j = next.j; p.path.shift(); }
    else { p.i += di / far * step; p.j += dj / far * step; }
  } else {
    p.wait -= dt;
    if (p.wait > 0) return;
    p.wait = .4;
    p.job.hp -= 1;
    if (p.job.hp === 0) { finish(p.job); p.st = 'idle'; p.job = null; }
  }
}

function isNight() { return state.hour < 6 || state.hour >= 20; }

function step(dt) {
  const was = state.hour;
  state.hour += 24 / DAY * dt * (isNight() ? 3 : 1);       // 밤은 세 배 빨리 지나가요
  if (state.hour >= 24) { state.hour -= 24; state.day += 1; }

  if (was < 19 && state.hour >= 19) {
    const need = state.people.length * 2;
    state.message = state.food >= need ? '다 같이 저녁을 먹었어요' : '먹을거리가 모자라요. 열매를 따요';
    state.food = Math.max(0, state.food - need);
  }
  if (was < 6 && state.hour >= 6) {
    state.message = `${state.day}일째 아침이에요`;
    save();
  }

  const now = state.day + state.hour / 24;
  for (const o of state.things) {
    if (o.kind === 'stump' && now >= o.back && !state.people.some(p => Math.hypot(p.i - o.i, p.j - o.j) < 1)) { o.kind = 'tree'; o.hp = 5; }
  }
  for (const p of state.people) stepPerson(p, dt);
}

// ---------- 저장 ----------
function save() {
  const people = state.people.map(p => ({ ...p, i: Math.round(p.i), j: Math.round(p.j), st: 'idle', path: [], job: null }));
  try { localStorage.setItem(SAVE, JSON.stringify({ ...state, people })); } catch (e) { /* 수첩을 못 쓰는 브라우저도 있어요 */ }
}
function load() {
  try { const text = localStorage.getItem(SAVE); return text ? JSON.parse(text) : fresh(); } catch (e) { return fresh(); }
}

// ---------- 화면 ----------
function toScreen(i, j) { return { x: 180 + (i - j) * 16, y: 62 + (i + j) * 8 }; }
function toTile(x, y) {
  const a = (x - 180) / 16, b = (y - 62) / 8;
  return { i: Math.round((a + b) / 2), j: Math.round((b - a) / 2) };
}

function tile(i, j, color) {
  const p = toScreen(i, j);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 8);
  ctx.lineTo(p.x + 16, p.y);
  ctx.lineTo(p.x, p.y + 8);
  ctx.lineTo(p.x - 16, p.y);
  ctx.fill();
}

function darkness() {
  const h = state.hour;
  if (h < 5 || h >= 21) return .55;
  if (h < 7) return .55 * (7 - h) / 2;
  if (h >= 18) return .55 * (h - 18) / 3;
  return 0;
}

function draw() {
  ctx.fillStyle = COLOR['~'];
  ctx.fillRect(0, 0, 360, 240);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (map[j][i] !== '~') tile(i, j, COLOR[map[j][i]]);
  for (const o of state.things) if (o.mark) tile(o.i, o.j, '#f0a63a');

  const all = [...state.things, ...state.people].sort((a, b) => (a.i + a.j) - (b.i + b.j));
  for (const o of all) {
    const p = toScreen(o.i, o.j);
    if (o.st) {
      const walk = o.st === 'walk' ? 1 + Math.floor(performance.now() / 150) % 2 : 0;
      const hit = o.st === 'work' && o.wait < .15 ? 2 : 0;
      stamp(o.look ? 'vfront' : 'pfront', p.x + hit, p.y + 2, (o.look ? (o.look - 1) * 13 : 0) + walk);
    } else if (o.kind === 'hut') {
      stamp('hut', p.x, p.y, o.done ? 3 : o.hp > 4 ? 0 : 1, .6);
    } else if (o.kind === 'bush') {
      stamp('bush', p.x, p.y, 1);
    } else {
      stamp(o.kind, p.x, p.y);
    }
  }

  ctx.fillStyle = `rgba(16, 24, 64, ${darkness()})`;
  ctx.fillRect(0, 0, 360, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`${state.day}일째 ${Math.floor(state.hour)}시   통나무 ${state.wood}   먹을거리 ${state.food}`, 10, 18);
  ctx.font = '12px sans-serif';
  ctx.fillText(state.message, 10, 34);
}

// ---------- 시키기 ----------
onClick((x, y) => {
  const t = toTile(x, y);
  const o = state.things.find(o => o.i === t.i && o.j === t.j && o.kind !== 'stump');
  if (o) {
    if (o.kind !== 'hut') o.mark = !o.mark;
  } else if (!blocked(t.i, t.j) && !state.things.some(o => o.i === t.i && o.j === t.j)) {
    if (state.wood < HUT) { state.message = `집을 지으려면 통나무가 ${HUT - state.wood}개 더 필요해요`; return; }
    state.wood -= HUT;
    state.things.push({ kind: 'hut', i: t.i, j: t.j, hp: 8, mark: true, done: false });
  }
});
addEventListener('keydown', e => { if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') { state = fresh(); save(); } });

// ---------- 게임 고리 ----------
state = load();
let last = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000);
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
