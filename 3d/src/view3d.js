// 바닷가 섬 3D 판 — 카메라와 손. 손 조작의 규칙은 새 판의 view.js를 물려받고, 3D에 맞게 '어디를 눌렀나'만 다시 셈해요
(function () {
'use strict';
const { BUILD, GATHER, FOLK, WATER } = SEA, { toW, toT } = VIEW, SQ = Math.SQRT2, FOV = 26, rad = Math.PI / 180;
// 물건의 키와 반지름(칸). 누를 때와 이름표 자리에 써요. 유니티의 모형과 맞춰 두었어요
const TALL = { arbor: 2.7, crab: .35, clam: .25, octo: .4, tree: 2.5, pine: 2.5, bigpine: 4.2, rock: .8, copper: .85, pebble: .35, rubble: .6, bush: .8, reed: 1.5, hut: 2.9, forge: 2.9, oven: 2.2, brewery: 2.9, dairy: 2.9, loom: 2.9, ranch: 1.9, cote: 3.5, fold: 1.7, goat: .8, fowl: .5, nest: .25, well: 1.9, hay: 1, lily: .1, store: 2.7, mill: 5.6, fire: .9, lamp: 1.6, dock: .25, net: .8, yard: .7, cave: 2.4, stall: 2.5, wreck: 1.3, lost1: 1.3, lost2: 1.3, lost3: 1.3, snowman: 1.5, coop: 2, pen: 2, bridge: .2, raft: 2.6, boat: .8, yacht: 3.4, fence: .7 };
const WIDE = { arbor: 1.6, crab: .4, clam: .35, octo: .4, tree: .85, pine: .7, bigpine: .95, rock: .55, copper: .55, pebble: .35, rubble: .5, bush: .55, reed: .45, hut: 1.2, forge: 1.2, oven: 1.15, brewery: 1.2, dairy: 1.2, loom: 1.2, ranch: 1.7, cote: 3, fold: 1.15, goat: .45, fowl: .3, nest: .3, well: .5, hay: .55, lily: .4, store: 1.2, mill: 1.05, fire: .5, lamp: .25, cave: 1.4, stall: 1.2, wreck: 1, lost1: .4, lost2: .4, lost3: .4, snowman: .45, coop: 1.7, pen: 1.7, raft: .8, boat: 1, yacht: 1.3, net: .6, dock: .55, bridge: .55, fence: .5, yard: .6 };
const FLAT = new Set(['field', 'stump', 'bed', 'bridge', 'dock', 'yard']);

class Pen {                                      // view.js가 덧그리던 네모와 마름모: 유니티 화면 위의 얇은 종이에 그려요
  constructor(view) { this.v = view; const c = this.c = document.getElementById('over'); this.g = c.getContext('2d'); this.f = ['#fff', 1]; this.l = ['#fff', 1]; }
  clear() { const d = APP.dpr, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } else if (this.used) this.g.clearRect(0, 0, w, h); this.used = false; this.g.setTransform(d, 0, 0, d, 0, 0); this.g.lineJoin = 'round'; }
  fillStyle(c, a) { this.f = ['#' + c.toString(16).padStart(6, '0'), a]; } lineStyle(w, c, a) { this.l = ['#' + c.toString(16).padStart(6, '0'), a]; }
  path(P) { const g = this.g; g.beginPath(); P.forEach((p, k) => { const [x, y] = this.v.toScreen(p.x, p.y); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); this.used = true; }
  fillPoints(P) { this.path(P); this.g.globalAlpha = this.f[1]; this.g.fillStyle = this.f[0]; this.g.fill(); this.g.globalAlpha = 1; }
  strokePoints(P) { this.path(P); this.g.globalAlpha = this.l[1]; this.g.strokeStyle = this.l[0]; this.g.lineWidth = 2; this.g.stroke(); this.g.globalAlpha = 1; }
  box(x, y, w, h) { const a = this.v.toScreen(x, y), b = this.v.toScreen(x + w, y + h), g = this.g; g.beginPath(); g.roundRect ? g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 8) : g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); this.used = true; }
  fillRect(...r) { this.box(...r); this.g.globalAlpha = this.f[1]; this.g.fillStyle = this.f[0]; this.g.fill(); this.g.globalAlpha = 1; }
  strokeRect(...r) { this.box(...r); this.g.globalAlpha = this.l[1]; this.g.strokeStyle = this.l[0]; this.g.lineWidth = 2.5; this.g.stroke(); this.g.globalAlpha = 1; }
  strokeEllipse() {}                            // 고른 사람의 고리는 유니티가 바닥에 그려요
}
const NONE = { clear() {}, fillStyle() {}, lineStyle() {}, fillPoints() {}, strokePoints() {} };

class Island3D extends VIEW.Island {
  // ---------- 켜기 ----------
  create() {
    this.feed = this.feed || new FEED.Feed(); this.spr = new Map(); this.ppl = new Map(); this.speed = 1; this.paused = false; this.acc = 0; this.tool = 'hand'; this.what = null; this.dragging = null; this.time = { now: performance.now() }; this.ghosts = []; this.marks = NONE; this.over = this.over || new Pen(this); this.follow = false; this.fly = null;
    this.zoom = this.fitZoom(); [this.ci, this.cj] = this.sim.camp; this.feed.reset(this.sim); for (const o of this.sim.obj) this.addObj(o); for (const p of this.sim.people) this.addPerson(p);
    this.scene = { restart: () => { this.sim = APP.sim; this.create(); } }; this.game = { canvas: document.getElementById('unity') }; this.bindInput();
    if (!this.keys) { this.keys = {}; for (const k of ['W', 'A', 'S', 'D', 'UP', 'DOWN', 'LEFT', 'RIGHT']) this.keys[k] = { isDown: false }; const on = d => e => { const k = e.code.replace('Key', '').replace('Arrow', '').toUpperCase(); if (this.keys[k]) this.keys[k].isDown = d && !e.ctrlKey && !e.metaKey && !e.altKey; }; addEventListener('keydown', on(true)); addEventListener('keyup', on(false)); addEventListener('blur', () => { for (const k in this.keys) this.keys[k].isDown = false; }); }
    this.sky3(); APP.view = this; APP.ui.ready();
  }
  addObj(o) { const s = { o, visible: true, kind: o.kind }; this.spr.set(o.id, s); return s; }
  dropObj(o) { this.spr.delete(o.id); }
  addPerson(p) { const s = { p, visible: true, x: 0, y: 0 }; this.ppl.set(p.id, s); return s; }
  drawPerson() {}
  sky3() { const h = this.sim.hour; this.dark = h < 5 || h > 21 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h > 18 ? (h - 18) / 3 : 0; }

  // ---------- 카메라: 가까이 가면 눈높이로 낮아지고, 멀어지면 위에서 내려다봐요 ----------
  fitZoom() { return innerWidth < 600 ? 1.7 : innerWidth < 1000 ? 1.9 : 2.3; }
  pitch() { return this.inside ? 33 : Phaser.Math.Clamp(47 - (this.zoom - .8) * 5.2, 29, 47); }
  // 번개 줄기: 화면이 길쭉해도 늘 보이게 화면 위에 그려요. 유니티 쪽 줄기는 쓰지 않아요(2)
  bolt() {
    const B = APP.ui.bolt, t = B && B.at ? performance.now() - B.at : 1e9, on = t < 420 && !ROOM.open; if (!on && !this.fork) return 2;
    if (!this.fork) { this.fork = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.fork.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;filter:drop-shadow(0 0 7px #9fc0ff)'; document.body.append(this.fork); }
    this.fork.style.display = on ? '' : 'none'; if (!on || this.forkAt === B.k) return 2; this.forkAt = B.k;
    const r = n => { const q = Math.sin(n * 91.7 + B.k * 977) * 43758.5; return q - Math.floor(q); }, W = innerWidth, H = innerHeight, end = H * (.38 - B.far * .14); let x = W * (.5 + (B.k - .5) * .6), y = -6, d = `M${x} ${y}`, s = '';
    for (let n = 1; y < end; n++) { x += (r(n) - .5) * H * .05; y += H * (.018 + r(n + 40) * .02); d += `L${x.toFixed(1)} ${y.toFixed(1)}`; if (n % 4 === 2) { const e = r(n + 9) > .5 ? 1 : -1; let a = x, b = y; s += `M${a} ${b}`; for (let m = 0; m < 3; m++) { a += e * H * (.008 + r(n + m) * .014); b += H * .018; s += `L${a.toFixed(1)} ${b.toFixed(1)}`; } } }
    const w = 3.6 - B.far * 1.4; this.fork.innerHTML = `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${s}" stroke="#dfeaff" stroke-width="${w * .45}"/><path d="${d}" stroke="#fff" stroke-width="${w}"/></g>`; return 2;
  }
  lens() { const f = innerHeight / 2 / Math.tan(FOV / 2 * rad), p = this.pitch() * rad; return { f, dist: f / (16 * SQ * this.zoom), s: Math.sin(p), c: Math.cos(p) }; }
  see(i, j, h = 0) { const L = this.lens(), di = i - this.ci, dj = j - this.cj, a = (di - dj) / SQ, b = -(di + dj) / SQ, d = L.dist + b * L.c - h * L.s, k = L.f / Math.max(.1, d); return [innerWidth / 2 + a * k, innerHeight / 2 - (b * L.s + h * L.c) * k, k, d]; }        // 칸 → 화면. k는 그 자리의 한 칸 크기
  tile(px, py) { const L = this.lens(), u = (px - innerWidth / 2) / L.f, v = Math.min((innerHeight / 2 - py) / L.f, L.s / L.c * .9), b = v * L.dist / (L.s - v * L.c), a = u * (L.dist + b * L.c); return [this.ci + (a - b) / SQ, this.cj + (-a - b) / SQ]; }       // 화면 → 땅의 칸
  toWorld(px, py) { return toW(...this.tile(px, py)); }
  toScreen(x, y) { return this.see(...toT(x, y)).slice(0, 2); }
  zoomTo(z, px, py) { z = Phaser.Math.Clamp(z, .8, 5.5); if (px === undefined) { this.zoom = z; return; } const a = this.tile(px, py); this.zoom = z; const b = this.tile(px, py); this.ci += a[0] - b[0]; this.cj += a[1] - b[1]; this.keepIn(); }
  pan(dx, dy) { const L = this.lens(), k = L.dist / L.f, a = -dx * k, b = dy * k / L.s; this.fly = null; this.follow = false; this.ci += (a - b) / SQ; this.cj += (-a - b) / SQ; this.keepIn(); }
  keepIn() { const [x, y] = toW(this.ci, this.cj); [this.ci, this.cj] = toT(Phaser.Math.Clamp(x, -1150, 1230), Phaser.Math.Clamp(y, 50, 1260)); }

  // ---------- 오두막 안: 카메라를 방으로 옮겨요. 나가면 보던 곳으로 돌아와요 ----------
  indoors(on) { if (on === !!this.inside) return; if (on) { this.inside = { ci: this.ci, cj: this.cj, zoom: this.zoom }; this.fly = null; this.follow = false; } else { const q = this.inside; this.inside = null; this.ci = q.ci; this.cj = q.cj; this.zoom = q.zoom; } }
  aim() { const c = ROOM.cam, S = ROOM.S; if (!c || !S) return; const wide = innerWidth / (ROOM.spot ? 262 : 246), tall = (innerHeight - (ROOM.spot ? 190 : 130) - ROOM.lift * 1.5) / 178, z = S.cam.z > 1.6 ? 1.28 : 1; this.near = this.near || 1; this.near += (z - this.near) * .05; this.zoom = Math.min(wide, tall) * c.z * this.near; const k = c.h / Math.tan(this.pitch() * rad) / SQ; const e = ROOM.lift / (16 * SQ * this.zoom * Math.sin(this.pitch() * rad)) / SQ; this.ci = 200 + c.x - k + e; this.cj = 200 + c.y - k + e; }       // 바라보는 점이 h만큼 떠 있는 셈

  // ---------- 무엇을 눌렀나 ----------
  objAtScreen(px, py, test) {
    const [ti, tj] = this.tile(px, py), pad = this.touch ? 16 : 8; let best = null, bd = 1e9, near = null, nd = 1e9;
    for (const s of this.spr.values()) {
      const o = s.o, m = (o.w - 1) / 2, ci = o.i + m, cj = o.j + m, flat = FLAT.has(o.kind) || BUILD[o.kind] && !o.done; let hit = false, d, off;
      if (o.kind === 'bridge' && o.cells) hit = o.cells.some(([i, j]) => Math.abs(i - ti) < .55 && Math.abs(j - tj) < .55); else hit = flat && Math.abs(ti - ci) < o.w / 2 + .04 && Math.abs(tj - cj) < o.w / 2 + .04;
      const [x0, y0, k, dep] = this.see(ci, cj), H = flat ? .1 : TALL[o.kind] || .5, R = (WIDE[o.kind] || .5) * k; if (px < x0 - R - pad || px > x0 + R + pad || py > y0 + R + pad) continue; const [x1, y1] = this.see(ci, cj, H); if (py < y1 - pad) continue; d = dep;
      if (!flat) { const t = (y0 - py) / Math.max(1, y0 - y1), dx = Math.abs(px - x0); let w = R; if (o.kind === 'tree') w = t < .3 ? R * .28 : R * Math.sqrt(Math.max(0, 1 - ((t - .66) / .42) ** 2)); else if (/pine/.test(o.kind)) w = t < .12 ? R * .25 : R * Math.max(.1, 1.1 - t); else if (o.kind === 'mill') w = R * (1 - t * .35); if (t >= -.12 && t <= 1.03 && dx <= w) hit = true; off = Math.hypot(Math.max(0, dx - R * .6), Math.max(0, py - y0 - 3, y1 + (y0 - y1) * .3 - py)); } else off = Math.hypot(px - x0, py - y0) - R * .5;
      if (hit) { d += flat ? 1.5 : 0; if (d < bd) { bd = d; best = o; } } if (test !== 'exact' && off <= pad && off < nd && test(o)) { nd = off; near = o; }
    }
    if (test === 'exact') return best; return best && test(best) ? best : near;
  }
  personAt(px, py) { let b = null, bd = 1e9; for (const s of this.ppl.values()) { const p = s.p; if (p.inside) continue; const [x, y, k, d] = this.see(p.i, p.j), y1 = this.see(p.i, p.j, 1.25)[1]; if (Math.abs(px - x) < Math.max(12, k * .36) && py < y + 6 && py > y1 - 4 && d < bd) { bd = d; b = p; } } return b; }
  leaAt(px, py) { const s = this.sim, hit = e => { const [x, y, k] = this.see(e.x, e.y, .35); return Math.hypot(px - x, py - y) / Math.max(15, k * .45); }, d = s.dog; if (d && hit(d) < 1.15) return d; let b = null, bd = 1; for (const e of s.ewes || []) { if (e.m === 'in') continue; const l = hit(e); if (l < bd) { bd = l; b = e; } } return b; }
  targets(D) {
    const sim = this.sim, ok = this.tool === 'erase' ? o => sim.canErase(o) : o => sim.canMark(o, this.tool) && !o.mark;
    if (D.far < 8) { const hit = this.objAtScreen(D.x, D.y, 'exact'), o = hit && ok(hit) ? hit : this.objAtScreen(D.x, D.y, ok); return o ? [o] : []; }
    const x0 = Math.min(D.x0, D.x), x1 = Math.max(D.x0, D.x), y0 = Math.min(D.y0, D.y), y1 = Math.max(D.y0, D.y), out = [];
    for (const s of this.spr.values()) { const o = s.o; if (!ok(o)) continue; const m = (o.w - 1) / 2, [x, y, k] = this.see(o.i + m, o.j + m), top = this.see(o.i + m, o.j + m, Math.min(1.6, (TALL[o.kind] || .3) * .7))[1]; if (x + k * .25 >= x0 && x - k * .25 <= x1 && y >= y0 && top <= y1) out.push(o); } return out;
  }

  // ---------- 덧그리기 ----------
  ghost(v, what, i, j) { const B = BUILD[what], why = this.sim.canPlace(what, i, j), L = B.over && !why ? this.sim.span(i, j) : null; this.dia(v, i, j, B.w, why ? VIEW.COL.erase : 0x9fe07a, .3, .9); this.shown = true; this.feed.ghost(what, L ? L.cells[0][0] : i, L ? L.cells[0][1] : j, !why, L && L.cells, L && L.way); return why; }
  overlays() { this.shown = false; super.overlays(); if (!this.shown) this.feed.ghost(null); }

  // ---------- 규칙에서 온 소식: 소리와 글은 여기서, 움직임과 불꽃은 유니티가 ----------
  onEvent(e) {
    const S = APP.sound, at = o => this.center(o); this.feed.event(e);
    if (e.type === 'hit') { const [x, y] = at(e.o), n = { chop: 'chop', mine: 'mine', pick: 'pick', reap: 'pick' }[e.what] || (e.what === 'build' ? e.o.kind === 'field' || e.o.kind === 'snowman' ? 'dig' : 'knock' : e.what === 'forge' ? 'clang' : e.what === 'smelt' ? 'dig' : ''); if (n) S.near(n, x, y); }
    else if (e.type === 'gone') this.dropObj(e.o);
    else if (e.type === 'lug') S.near('knock', ...at(e.o)); else if (e.type === 'bunk' || e.type === 'forged') S.play('done'); else if (e.type === 'cooked') S.near('get', ...at(e.o)); else if (e.type === 'fed') S.near('pick', ...at(e.o)); else if (e.type === 'stoke') S.near('knock', ...at(e.o));
    else if (e.type === 'role') S.play('done'); else if (e.type === 'razed') S.play('put');
    else if (e.type === 'gain') { const [x, y] = at(e.o); APP.ui.fly(e.k, e.n, ...this.toScreen(x, y - 18)); S.near('get', x, y); }
    else if (e.type === 'placed' || e.type === 'regrow') { this.addObj(e.o); if (e.type === 'placed') S.play('put'); }
    else if (e.type === 'built') { if (e.o.kind !== 'field') S.play('done'); }
    else if (e.type === 'market') { const f = at(this.sim.ship()), q = this.sim.obj.find(o => o.kind === 'stall'), g = q ? at(q) : f; if (!this.follow || this.chased() === this.sim.trip) { this.follow = false; this.lead((f[0] + g[0]) / 2, (f[1] + g[1]) / 2); } S.play('goal'); }
    else if (e.type === 'pack' || e.type === 'load') S.play('tap'); else if (e.type === 'dealt') S.play('join');
    else if (e.type === 'bite') S.near('pick', ...at(e.f)); else if (e.type === 'feast' || e.type === 'kids' || e.type === 'freed' || e.type === 'shearday') S.play('join'); else if (e.type === 'shorn') S.near('get', ...at(e.o)); else if (e.type === 'quilt' || e.type === 'scarf' || e.type === 'named') S.play('mark'); else if (e.type === 'catcome' || e.type === 'ratgone') S.play('meow'); else if (e.type === 'purr') S.play('purr'); else if (e.type === 'nest' || e.type === 'shore') this.addObj(e.o); else if (e.type === 'crow') S.near('crow', ...this.center(e.o)); else if (e.type === 'sip') S.near('sip', ...this.center(e.o)); else if (e.type === 'ride' || e.type === 'wildegg') S.near('cluck', ...this.center(e.o)); else if (e.type === 'chicks' || e.type === 'fowlfree') S.play('join'); else if (e.type === 'foundegg' || e.type === 'basket') S.near('get', ...this.center(e.o || { i: e.p.i, j: e.p.j, w: 1 })); else if (e.type === 'haylaid') S.near('dig', ...this.center(e.o)); else if (e.type === 'kid') this.addObj(e.o); else if (e.type === 'milked' || e.type === 'brushed') S.near('get', ...at(e.o)); else if (e.type === 'refit') S.play('put'); else if (e.type === 'netset' || e.type === 'netup' || e.type === 'brood') S.near('put', ...at(e.o));
    else if (e.type === 'picnic') { const T = this.sim.trip; if (this.chased() === T) this.lead(...toW(...T.mat)); S.play('join'); }
    else if (e.type === 'hob') { const [x, y] = toW(e.p.i, e.p.j); if (e.k === 'skip') for (let n = 0; n < 5; n++) setTimeout(() => S.near('skip', x, y), 230 * (n + 1)); else if (e.k === 'flute') S.near('flute', x, y); else if (e.k === 'shell') S.near('pick', x, y); }
    else if (e.type === 'jeon') S.near({ toast: 'clink', flip: 'flip', plate: 'put' }[e.k] || 'dig', ...at(e.o)); else if (e.type === 'treat3' && !this.sim.treat.home) this.lead(...at(e.o)); else if (e.type === 'serve') S.near('put', ...at(e.o));
    else if (e.type === 'pass') S.near('gull', ...at(e.f)); else if (e.type === 'treat') S.near('woof', ...toW(e.d.x, e.d.y));
    else if (e.type === 'cast') { const T = e.T; if (T.party ? !T.stage : !T.out || T.hand) this.chase(T); S.play('sail'); }
    else if (e.type === 'landed') { const [x, y] = at(e.f), mine = this.follow === true || this.follow === e.T; if (!e.out || mine) this.lead(x, y); if (mine) this.follow = false; S.play('join'); }
    else if (e.type === 'joined') { this.addPerson(e.p); S.play('join'); } else if (e.type === 'goal') S.play('goal'); else if (e.type === 'marked') S.play('mark');
    { const d = this.sim.dog; if (d && ['herding', 'woof', 'greet', 'stray', 'dogcome'].includes(e.type)) S.near('woof', ...toW(d.x, d.y)); else if (e.type === 'flockin' || e.type === 'lambs') S.play('join'); else if (e.type === 'letout') S.near('baa', ...toW(...this.sim.doorway())); else if (e.type === 'clipped') S.near('get', ...toW(e.p.i, e.p.j)); }
    APP.ui.onEvent(e);
  }

  // ---------- 한 장면. 유니티가 그리기 바로 앞에 불러요 ----------
  tick(F, ms) {
    const dt = Math.min(.1, ms / 1000), sim = this.sim, live = !this.paused && !APP.ui.modal; this.time.now = performance.now();
    if (live) { this.acc += dt * this.speed; let n = 0; while (this.acc >= .05 && n++ < 12) { this.feed.before(); sim.step(.05); this.acc -= .05; } if (n >= 12) this.acc = 0; }
    for (const e of sim.events.splice(0)) this.onEvent(e);
    const K = this.keys, on = (...k) => k.some(q => K[q].isDown), sp = 520 * dt; let dx = 0, dy = 0; if (!APP.ui.modal && !this.inside) { if (on('A', 'LEFT')) dx += sp; if (on('D', 'RIGHT')) dx -= sp; if (on('W', 'UP')) dy += sp; if (on('S', 'DOWN')) dy -= sp; } if (dx || dy) { AUTO.hold(4); this.pan(dx, dy); }
    if (this.fly && !this.inside) { const [i, j] = toT(...this.fly), k = 1 - Math.exp(-dt * 5); this.ci += (i - this.ci) * k; this.cj += (j - this.cj) * k; this.keepIn(); if (Math.hypot(i - this.ci, j - this.cj) < .08) this.fly = null; }
    { const T = this.chased(); if (T && ['sail', 'angle', 'feast'].includes(T.phase) && !this.dragging && !this.inside) { const [i, j] = this.feed.shipAt(sim.shipOf(T), this.acc), k = 1 - Math.exp(-dt * 3); this.fly = null; this.ci += (i - this.ci) * k; this.cj += (j - this.cj) * k; } }
    this.sky3(); for (const s of this.ppl.values()) [s.x, s.y] = toW(s.p.i, s.p.j);
    AUTO.frame(dt); if (this.inside) { this.over.clear(); this.feed.ghost(null); } else this.overlays(); APP.ui.frame(dt); ROOM.frame(dt); if (this.inside) this.aim();
    const L = this.lens(); this.feed.frame(F, { room: this.inside && ROOM.open ? ROOM.S : null, ci: this.ci, cj: this.cj, dist: L.dist, pitch: this.pitch(), fov: FOV, rate: live ? this.speed : 0, focus: APP.focus ? APP.focus.id : 0, width: innerWidth, flash: APP.ui.flash(), bolt: this.bolt() }, this.acc);
  }
}
ROOM.paint = false; ROOM.see = (x, y, h) => APP.view.see(200 + x, 200 + y, h);          // 방은 유니티가 그려요
window.VIEW3 = { Island3D };
})();
