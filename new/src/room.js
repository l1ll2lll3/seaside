// 바닷가 섬 — 오두막 안 화면. 저녁이면 집 안으로 들어가, 굽고 먹고 건배하고 이야기하다 잠드는 모습을 보여 줘요
// 누가 무엇을 하는지는 evening.js가 정하고, 여기서는 그리기만 해요. 3D 판은 방을 유니티가 그리고, 글과 단추만 이 파일을 써요
(function () {
'use strict';
const KEEP = 'seaside-room', $ = s => document.querySelector(s), HW = 16, HH = 8, UP = 19, W = 292, H = 226, OX = 140, OY = 74;      // 종이 크기와 방의 뒷모서리 자리(그림의 점)
const box = document.createElement('div'); box.id = 'room'; box.hidden = true;
box.innerHTML = '<canvas id="roomcv"></canvas><canvas id="roompan" width="132" height="92" hidden></canvas><div id="roomcap" class="paper"><b></b><span></span></div><div id="roomsay" class="paper" hidden><b></b><span></span></div><div id="roombar"><button id="roomout">밖 보기</button><button id="roombed">바로 자기</button></div>'; document.body.append(box);
const fade = document.createElement('div'); fade.id = 'roomfade'; document.body.append(fade);
const paper = document.createElement('canvas'), dim = document.createElement('canvas'), cut = document.createElement('canvas'); paper.width = dim.width = cut.width = W; paper.height = dim.height = cut.height = H; const g = paper.getContext('2d'), L = dim.getContext('2d');
const at = (x, y, h = 0) => [OX + (x - y) * HW, OY + (x + y) * HH - h * UP], rnd = (a, b = 0) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
const spr = (k, fr, x, y, flip, cut = 0) => { const S = APP.art[k], ax = flip ? S.w - S.ax : S.ax; x = Math.round(x) - ax; y = Math.round(y) - S.ay; g.save(); if (flip) { g.translate(x + S.w, y); g.scale(-1, 1); } else g.translate(x, y); g.drawImage(S.img, fr * S.w, 0, S.w, S.h - cut, 0, 0, S.w, S.h - cut); g.restore(); };
const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const DISH = { grill: 0, bread: 1, egg: 2, carrot: 3, berry: 4, fish: 5, chicken: 9, cheese: 10, gmeat: 11 }, MUG = { water: 0, milk: 1, juice: 2, beer: 3, wine: 4, gjuice: 5 };

const ROOM = {
  open: false, cam: null, t: 0, was: null, paint: true, steam: [],
  likes() { try { return localStorage.getItem(KEEP) !== 'off'; } catch (e) { return true; } },
  show(byHand) { if (this.open || this.busy || !APP.sim.house()) return; if (byHand) try { localStorage.setItem(KEEP, 'on'); } catch (e) {} this.turn(() => { this.open = true; this.cam = null; this.night = APP.sim.night; box.hidden = false; document.body.classList.add('inroom'); APP.ui.closePop(); $('#tray').hidden = true; APP.sim.watch = true; if (APP.view.indoors) APP.view.indoors(true); this.frame(0); }); },
  hide(byHand) { if (!this.open || this.busy) return; if (byHand) try { localStorage.setItem(KEEP, 'off'); } catch (e) {} this.turn(() => { this.open = false; box.hidden = true; document.body.classList.remove('inroom'); APP.sim.watch = false; if (APP.view.indoors) APP.view.indoors(false); const h = APP.sim.house(); if (h) APP.view.goSee(...APP.view.center(h)); }); },
  turn(fn) { this.busy = true; fade.classList.add('on'); setTimeout(() => { fn(); fade.classList.remove('on'); this.busy = false; }, 320); },      // 잠깐 어두워졌다가 바뀌어요
  // 저녁이 되면 저절로 안을 보여 줘요. 「밖 보기」를 누른 뒤로는 오두막을 눌러야 열려요
  auto() {
    const s = APP.sim, v = APP.view, night = s.night; if (this.sim !== s) { this.sim = s; this.seen = night === 'eat' ? null : night; if (this.open) this.hide(); }
    if (!this.open && night === 'eat' && this.seen !== 'eat' && this.likes() && !CALM.on && !APP.ui.modal && !v.dragging && !v.what && s.indoors().length && !(s.trip && s.trip.phase === 'sail' && v.follow)) this.show();
    if (this.open && !night && this.night) this.hide(); this.night = night; if (!APP.ui.modal) this.seen = night;
  },
  // 화면에서의 자리. 3D 판은 이 둘을 바꿔 써요
  see(x, y, h) { const [a, b] = at(x, y, h), q = this.look; return [(a - q.x) * q.k + innerWidth / 2, (b - q.y) * q.k + innerHeight / 2]; },
  frame(dt) {
    this.auto(); if (!this.open) return; const s = APP.sim, S = EVENING.scene(s); if (!S) return this.hide(); const live = !APP.view.paused && !APP.ui.modal; if (live) this.t += dt * Math.min(2, APP.view.speed); this.S = S;
    const c = this.cam = this.cam || { ...S.cam }, k = 1 - Math.exp(-dt * 2.2); for (const q of ['x', 'y', 'h', 'z']) c[q] += (S.cam[q] - c[q]) * k; if (this.paint) this.draw(S);
    const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }; put($('#roomcap b'), S.title); put($('#roomcap span'), S.sub); $('#roombed').hidden = S.night !== 'eat'; $('#roomcap').hidden = !!S.line && innerHeight < 480;
    const E = $('#roomsay'); E.hidden = !S.line; if (S.line) { const q = S.line.who, [x, y] = this.see(q.x, q.y, q.h + (q.pose === 'sit' || q.pose === 'talk' || q.pose === 'eat' || q.pose === 'toast' ? 1.05 : 1.45)); put($('#roomsay b'), S.line.name); put($('#roomsay span'), S.line.text); const w = E.offsetWidth, lean = innerWidth < 600 ? .5 : ({ 2: .25, 4: .1, 3: .85 }[q.k] || .5), bx = SEA.clamp(x - w * lean, 8, innerWidth - w - 8); E.style.transform = `translate(${Math.round(bx)}px,${Math.round(Math.max(118, y - E.offsetHeight - 12))}px)`; E.style.setProperty('--tip', Math.round(SEA.clamp(x - bx, 16, w - 16)) + 'px'); }
    this.sounds(S, live); const U = S.pan, cv = $('#roompan'); cv.hidden = !(this.paint && U && S.t > 2.2 && S.t < S.T.a + .2); if (!cv.hidden) this.pan(cv.getContext('2d'), U);
  },
  sounds(S, live) {                             // 지글지글, 톡, 짠
    if (!live) return; const w = this.was || {}, U = S.pan, play = APP.sound.play; if (U && U.heat >= 1 && U.i < U.n && U.u > .14 && this.t - (this.hiss || 0) > .16) { this.hiss = this.t; play('sizzle', U.u < .5 ? 1 : .6); } if (U && U.i < U.n && U.u > .07 && (w.egg !== U.i) && U.u < .5) { play('crack'); w.egg = U.i; }
    const toast = S.people.some(p => p.pose === 'toast') && S.t > S.T.b + .9; if (toast && !w.toast) { play('clink'); setTimeout(() => play('clink', .7), 130); } w.toast = toast; if (!S.pan && S.night === 'eat' && (S.menu.grill || S.menu.gmeat || S.bird) && S.t > 3 && S.t < S.T.a && this.t - (this.hiss || 0) > .3) { this.hiss = this.t; play('sizzle', .5); } if (S.night !== 'eat') w.egg = -1; this.was = w;
  },

  // ---------- 새 판의 그림 ----------
  draw(S) {
    const cv = $('#roomcv'), d = APP.dpr, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const base = Math.max(1, Math.min(w / 252, (h - 150 * d) / 176)), c = this.cam, want = Math.max(1, Math.round(base * S.cam.z * (S.cam.z > 1 ? 1 : 1))), now = base * c.z, k = Math.abs(c.z - S.cam.z) < .012 ? want : now; this.k = this.k ? this.k + (k - this.k) * .2 : want; if (Math.abs(this.k - want) < .03) this.k = want;
    const [cx, cy] = at(c.x, c.y, c.h); this.look = { x: cx, y: cy, k: this.k / d }; g.clearRect(0, 0, W, H); this.scene(S); this.light(S); const o = cv.getContext('2d'); o.imageSmoothingEnabled = false; o.fillStyle = '#1b1420'; o.fillRect(0, 0, w, h); o.drawImage(paper, 0, 0, W, H, Math.round(w / 2 - cx * this.k), Math.round(h / 2 - cy * this.k), Math.round(W * this.k), Math.round(H * this.k));
  },
  scene(S) {
    const t = this.t, h = S.hour, dark = h < 5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 2 : h > 17.5 ? (h - 17.5) / 3 : 0, mix = (a, b) => `rgb(${a.map((q, k) => Math.round(q + (b[k] - q) * dark)).join(',')})`;
    { const [x, y] = at(4.7, 0, 2.15); g.save(); g.beginPath(); for (const [u, z] of [[4.72, 1.0], [6.18, 1.0], [6.18, 2.1], [4.72, 2.1]]) g.lineTo(...at(u, 0, z)); g.closePath(); g.clip(); rect(mix([150, 205, 235], [24, 34, 74]), x - 4, y - 8, 40, 60); rect(mix([96, 170, 190], [18, 40, 70]), x - 4, y + 24, 40, 40);      // 창밖: 하늘과 바다
      if (dark > .5) { for (let k = 0; k < 9; k++) if (S.season !== 'winter' && Math.sin(t * 1.3 + k * 2) > -.6) rect('#cfe0ff', x + rnd(k) * 24, y + rnd(k, 2) * 22, 1, 1); if (S.season !== 'winter') { rect('#fdf3c8', x + 15, y + 9, 4, 4); rect('#fdf3c8', x + 14, y + 10, 6, 2); } } if (S.season === 'winter') for (let k = 0; k < 16; k++) rect('#ffffff', x + (rnd(k) * 26 + Math.sin(t + k) * 2), y - 4 + ((rnd(k, 3) * 46 + t * (7 + rnd(k, 5) * 7)) % 46), 1, 1); g.restore(); }
    { const R = APP.art.room, [x, y] = at(0, 0, 0); g.drawImage(R.img, Math.round(x - R.ax), Math.round(y - R.ay)); }
    { const [x, y] = at(3.35, .42, 0), y1 = y - 4; if (S.fire > .5) spr('fire', 1 + Math.floor(t * 7.5) % 4, x, y1 + 2); else { spr('fire', 0, x, y1 + 2); for (let k = 0; k < 7; k++) if (Math.sin(t * 2 + k * 1.7) > -.2) rect(k % 2 ? '#ff8a3a' : '#c9482f', x - 5 + k * 1.7, y1 - 4 + (k * 3) % 4, 1, 1); }
      if (S.pan && S.t < S.T.a + .1) spr('tools', 7, x + 3, y1 - 10); else if (S.night === 'eat' && S.bird && S.t > 2.5 && S.t < S.T.a) { spr('tools', 7, x + 3, y1 - 10); rect('#2f343e', x - 6, y1 - 12, 10, 5); for (let k = 0; k < 4; k++) { rect(k % 2 ? '#e39a44' : '#b0662a', x - 6 + k * 2.4, y1 - 13 + (k % 2) + (Math.floor(t * 8 + k) % 3 ? 0 : -1), 3, 3); rect('#ffe9b0', x - 7 + ((t * 31 + k * 5) % 13), y1 - 14 - (t * 9 + k * 2) % 5, 1, 1); } } else if (S.night === 'eat' && (S.menu.grill || S.menu.gmeat) && S.t > 2.5 && S.t < S.T.a) { rect('#6a4129', x - 8, y1 - 13, 17, 1); if (S.menu.gmeat) spr('tools', 16, x, y1 - 13 + (Math.floor(t * 2) % 2)); else spr('items', 2, x, y1 - 14); } else if (S.night === 'eat' && S.t < S.T.a) { spr('dish', S.menu.bread ? 1 : 3, x, y1 - 11); }
      if (S.night === 'eat' && S.t > 2 && S.t < S.T.a && !this.still) for (let k = 0; k < 3; k++) { const q = (t * .7 + k / 3) % 1; g.globalAlpha = (1 - q) * .5; rect('#efe6d8', x - 2 + Math.sin(t * 2 + k * 2) * 3 + k * 3, y1 - 18 - q * 16, 2, 2); g.globalAlpha = 1; } }
    const Q = [], add = (z, fn) => Q.push([z, fn]), lie = S.people.filter(p => p.pose === 'lie');
    for (let b = 0; b < 3; b++) { if (b >= S.bunks) continue; const [x, y] = at(.55, EVENING.BUNK[b]); add(.5 + EVENING.BUNK[b] - .95, () => { spr('bunk', 0, x, y); const A = lie.find(p => p.k === b * 2); if (A) this.sleeper(A, x, y - 8); spr('bunk', 1, x, y); const B = lie.find(p => p.k === b * 2 + 1); if (B) this.sleeper(B, x, y - 26); spr('bunk', 2, x, y); }); }
    if (S.work >= 0 && S.bunks < 3) { const [x, y] = at(.7, EVENING.BUNK[S.bunks]); add(.5 + EVENING.BUNK[S.bunks], () => { for (let k = 0; k < (S.work ? 4 : 1); k++) spr('items', 0, x + (k % 2) * 9 - 4, y - (k >> 1) * 6 + (k % 2) * 4); }); }
    add(7.1, () => spr('bench', 0, ...at(4.5, 2.6))); add(8.2, () => this.table(S)); add(9.1, () => spr('bench', 0, ...at(4.5, 4.9))); add(5.9, () => spr('stool', 0, ...at(2.3, 3.7))); add(10.2, () => spr('stool', 0, ...at(6.7, 3.7)));
    for (const p of S.people) { const seat = p.h === .3 && p.pose !== 'walk'; if (p.pose === 'lie') { if (p.h < .2) add(p.x + p.y, () => this.sleeper(p, ...at(p.x, p.y))); continue; } add(seat && p.k < 3 ? 7.9 + p.k * .01 : seat && p.k === 5 ? 9.4 : p.x + p.y, () => this.person(p, seat, S)); }
    if (S.cat) { const c = S.cat; add(c.x + c.y - .1, () => { const sx = c.dir[0] - c.dir[1], fr = c.st === 'walk' ? 1 + Math.floor(t * 7) % 2 : c.st === 'nap' ? 3 + Math.floor(t * 1.1) % 2 : c.st === 'groom' && Math.floor(t * 2.4) % 3 ? 5 : 0; spr('cat', fr, ...at(c.x, c.y), sx < 0); }); }
    Q.sort((a, b) => a[0] - b[0]); for (const q of Q) q[1]();
    { const [x, y] = at(4.45, 3.65, 2.45); rect('#3a2a26', x, y - 30, 1, 24); rect('#2a1f2d', x - 4, y - 7, 9, 2); rect('#2a1f2d', x - 4, y + 2, 9, 2); rect(S.lamp > .1 ? '#ffe9a0' : '#8d8a72', x - 3, y - 5, 7, 7); rect(S.lamp > .1 ? '#fff8d8' : '#a8a58c', x - 1, y - 4, 3, 5); rect('#2a1f2d', x - 4, y - 5, 1, 7); rect('#2a1f2d', x + 4, y - 5, 1, 7); }
  },
  sleeper(q, x, y) { const me = q.p.look < 0, k = me ? 'pfront' : 'vfront', S = APP.art[k], fr = me ? 0 : q.p.look * 13, hx = Math.round(x + 9), hy = Math.round(y - 15 + Math.sin(this.t * 1.1 + q.k) * .4); g.drawImage(S.img, fr * S.w, me ? 6 : 1, 15, me ? 8 : 11, hx - 7, hy - (me ? 2 : 4), 15, me ? 8 : 11); spr(q.k < (APP.sim.got.quilt || 0) ? 'knitted' : 'quilt', me ? 0 : 1 + q.p.look % 4, x, y + 1); if ((this.t * .45 + q.k * .3) % 1 < .6) { const z = (this.t * .45 + q.k * .3) % 1; g.globalAlpha = .8 - z; g.fillStyle = '#dfe8ff'; g.font = '7px monospace'; g.fillText('z', hx + 4 + z * 6, hy - 6 - z * 12); g.globalAlpha = 1; } },
  person(p, seat, S) {
    const q = p.p, t = this.t + p.k * .7, me = q.look < 0, sx = p.dir[0] - p.dir[1], sy = p.dir[0] + p.dir[1], front = sy > -.05, flip = sx < 0, [x, y0] = at(p.x, p.y, seat ? .36 : p.h); let fr = 0, y = y0 + 2; if (p.pose === 'walk') fr = 1 + Math.floor(t * 6) % 2; else if (p.pose === 'eat' && front) fr = Math.floor(t * 2.1) % 3 ? 0 : 6; else if (p.pose === 'cook' || p.pose === 'work') y -= Math.floor(t * 2.6) % 2; const speak = S.line && S.line.who.k === p.k; if (speak && Math.floor(t * 5) % 2) y -= 1; if (p.pose === 'toast' && S.t > S.T.b + .7 && S.t < S.T.b + 1.3) y -= 2;
    const key = (me ? 'p' : 'v') + (front ? 'front' : 'back'), cut = seat ? 6 : 0; if (!seat) { g.globalAlpha = .28; rect('#120c16', x - 6, y0 + 1, 13, 3); g.globalAlpha = 1; } spr(key, (me ? 0 : q.look * (front ? 13 : 12)) + fr, x, y + (seat ? cut - 3 : 0), flip, cut); const d = flip ? -1 : 1;
    if (p.pose === 'toast') { const lift = S.t < S.T.b + .7 ? (S.t - S.T.b) / .7 : 1; spr('mug', MUG[S.drink], x + d * 9, y - 8 - lift * 9, flip); } else if (p.pose === 'talk' && Math.floor(t * .31 + p.k) % 3 === 0) spr('mug', MUG[S.drink], x + d * 7, y - 8, flip);
    if (p.carry === 'plate' && front) spr('dish', S.menu.fry ? 7 : S.bird ? 9 : S.menu.gmeat ? 11 : S.menu.grill ? 0 : S.menu.bread ? 1 : 3, x + d * 2, y - 7); else if (p.carry === 'mug' && front) { spr('mug', MUG[S.drink], x - 4, y - 7); spr('mug', MUG[S.drink], x + 5, y - 7); } else if (p.pose === 'hold') spr('dish', 6, x + d * 7, y - 7);
  },
  table(S) {
    spr('table', 0, ...at(4.5, 3.7)); const top = .7; for (const m of S.mugs) { const [px, py] = EVENING.PLATE[m.k], [x, y] = at(px, py, top); if (m.egg >= 0) spr('dish', m.egg > .55 ? 7 : m.egg > .05 ? 8 : 6, x, y); else spr('dish', 6, x, y); const p = S.people.find(q => q.k === m.k); if (p && p.pose !== 'toast' && p.pose !== 'walk') { const [a, b] = at(px + .42, py - .05, top); spr('mug', MUG[S.drink], a, b + 2); } }
    for (const q of S.dishes) { const [x, y] = at(q.x, q.y, top); spr('dish', q.left > .12 ? DISH[q.k] : 6, x, y); if (q.left > .45) for (let k = 0; k < 2; k++) { const z = (this.t * .5 + k * .5 + q.x) % 1; g.globalAlpha = (1 - z) * .45; rect('#fff6e6', x - 1 + Math.sin(this.t * 2 + k * 3 + q.x) * 2, y - 6 - z * 10, 1, 2); g.globalAlpha = 1; } }
  },
  light(S) {                                    // 등불과 화덕만 밝고, 구석은 어두워요. 불을 끄면 달빛과 불씨만 남아요
    const t = this.t, lit = S.lamp, c = S.day ? [232, 226, 214] : [90, 94, 150].map((q, k) => Math.round(q + ([168, 126, 108][k] - q) * lit)); L.globalCompositeOperation = 'source-over'; L.fillStyle = `rgb(${c.join(',')})`; L.fillRect(0, 0, W, H); L.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, a, q) => { const G = L.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, `rgba(${q},${a})`); G.addColorStop(.45, `rgba(${q},${a * .55})`); G.addColorStop(1, `rgba(${q},0)`); L.fillStyle = G; L.fillRect(x - r, y - r, r * 2, r * 2); }, wob = 1 + Math.sin(t * 9) * .03 + Math.sin(t * 23) * .02;
    if (S.day) glow(...at(5.4, 1.2, 1), 90, .25, '255,250,225'); else { const [a, b] = at(4.45, 3.65, 1.6), [x, y] = at(3.35, .6, .6); if (lit > .02) glow(a, b, 128, .62 * lit, '255,214,150'); glow(x, y, (S.fire > .5 ? 92 : 62) * wob, .2 + S.fire * .55, '255,140,70'); if (lit < .6) glow(...at(5.4, 1.5, .4), 46, .32 * (1 - lit), '120,150,235'); }
    const C = cut.getContext('2d'); C.clearRect(0, 0, W, H); C.drawImage(paper, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(dim, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(cut, 0, 0); g.globalCompositeOperation = 'source-over';        // 그려진 곳에만 빛을 입혀요
  },
  // 후라이팬을 가까이에서: 달걀 하나가 톡 깨져, 흰자가 번지고, 가장자리가 바삭해지고, 접시로 미끄러져요
  pan(c, U) {
    const t = this.t, w = 132, h = 92, cx = 62, cy = 44, u = U.i < U.n ? U.u : 1, oval = (col, x, y, rx, ry, rough = 0, seed = 0) => { c.fillStyle = col; for (let q = Math.ceil(-ry); q <= ry; q++) { const k = Math.sqrt(Math.max(0, 1 - q * q / ry / ry)); let a = rx * k, b = a; if (rough) { a += (rnd(q, seed) - .5) * rough; b += (rnd(q, seed + 9) - .5) * rough; } c.fillRect(Math.round(x - a), Math.round(y + q), Math.round(a + b), 1); } };
    c.fillStyle = '#211820'; c.fillRect(0, 0, w, h); for (let y = 0; y < 30; y += 7) for (let x = (y / 7 % 2) * 7 - 7; x < w; x += 15) { c.fillStyle = rnd(x, y) > .5 ? '#33262e' : '#2b2028'; c.fillRect(x, y, 14, 6); }
    for (let x = 14; x < 112; x += 3) { const q = (Math.sin(t * 7 + x * .5) + Math.sin(t * 11 + x * 1.3)) * 3 + 15 - Math.abs(x - cx) * .12; for (const [col, z] of [['#c9402a', 1], ['#ff8a2b', .68], ['#ffe27a', .32]]) { c.fillStyle = col; c.fillRect(x, Math.round(74 - q * z * U.heat), 3, Math.ceil(q * z * U.heat) + 3); } }
    c.fillStyle = '#4a2e20'; for (let k = 0; k < 3; k++) c.fillRect(16 + k * 12, 73 + k % 2 * 2, 62, 4); c.fillStyle = '#7a4c30'; for (let k = 0; k < 3; k++) c.fillRect(16 + k * 12, 73 + k % 2 * 2, 62, 1);
    for (let k = 0; k < 34; k++) { c.fillStyle = k < 8 ? '#5c6472' : k % 9 === 0 ? '#6a4129' : '#9a653c'; c.fillRect(cx + 34 + k, cy - 8 - Math.round(k * .55), 2, 6); c.fillStyle = k < 8 ? '#8b95a5' : '#c98f56'; c.fillRect(cx + 34 + k, cy - 8 - Math.round(k * .55), 2, 1); }
    oval('#15121a', cx, cy + 5, 42, 18); oval('#6d7685', cx, cy, 42, 18); oval('#98a2b2', cx - 1, cy - 1, 41, 17); oval('#2b2e38', cx, cy + 1, 38, 15); oval('#3a3e4a', cx - 4, cy - 1, 30, 10); if (U.heat > .7) for (let k = 0; k < 5; k++) { const q = (t * .5 + k * .2) % 1; c.fillStyle = `rgba(240,232,220,${(1 - q) * .28})`; c.fillRect(Math.round(cx - 24 + k * 12 + Math.sin(t * 2 + k) * 4), Math.round(cy - 12 - q * 24), 3, 3); }
    if (U.i < U.n) {
      const out = Math.max(0, (u - .82) / .18), ex = cx - 2 - out * 50, ey = cy + 1 + Math.sin(out * 3.14) * -12 + out * 26, grow = SEA.clamp((u - .12) / .22, 0, 1), set = SEA.clamp((u - .2) / .24, 0, 1), crisp = SEA.clamp((u - .44) / .3, 0, 1), sq = 1 - out * .25;
      if (u < .2) { const o = SEA.clamp(u / .1, 0, 1), y = cy - 33 + (u < .08 ? Math.sin(u * 80) * 2 : 0), gap = o >= 1 ? 7 : 0; c.fillStyle = '#f3c7a0'; c.fillRect(cx - 17 - gap, y - 2, 7, 9); c.fillRect(cx + 9 + gap, y - 2, 7, 9); for (const sgn of [-1, 1]) { c.fillStyle = '#f6dcbc'; for (let q = -6; q < 7; q++) { const a = Math.round(Math.sqrt(Math.max(0, 49 - q * q)) * (q < 0 ? .95 : .8)); c.fillRect(sgn < 0 ? cx - 2 - gap - a : cx - 2 + gap, y + q + 2, a, 1); } c.fillStyle = '#fff3e0'; c.fillRect(cx - 2 + sgn * (gap + 3) - 1, y - 1, 2, 4); } if (o >= 1) { const f = (u - .1) / .1; oval('rgba(235,240,232,.75)', cx - 2, y + 8 + f * 24, 5, 6); oval('#ffb52e', cx - 2, y + 8 + f * 25, 4, 4); } }
      if (grow > 0) {
        for (let k = 0; k < 10; k++) { const a = k * 2.4 + Math.floor(t * 6 + k) * 1.3, r = 20 * grow + 3; if (out <= 0 && u < .84) { c.fillStyle = k % 2 ? '#ffe9b0' : '#ffffff'; c.fillRect(Math.round(ex + Math.cos(a) * r), Math.round(ey + Math.sin(a) * r * .46 - (Math.floor(t * 9 + k) % 3)), 1, 1); } }        // 튀는 기름 대신 작은 김방울
        const rx = (6 + 15 * grow) * sq, ry = (3 + 7 * grow) * sq; if (crisp > 0) oval(crisp > .6 ? '#b8722e' : '#dba45a', ex, ey, rx + 1.5, ry + 1, 3, 4); oval(set < .5 ? `rgba(228,236,226,${.45 + set * .8})` : '#f4f1e4', ex, ey, rx, ry, 3, 4); if (set > .3) oval('#fffef8', ex - 1, ey - 1, rx * .84, ry * .78, 2, 7); if (set > .5) for (let k = 0; k < 5; k++) if (Math.sin(t * 5 + k * 2.2) > .1) { c.fillStyle = '#dfe3d8'; c.fillRect(Math.round(ex + Math.cos(k * 1.3 + .5) * rx * .66), Math.round(ey + Math.sin(k * 1.3 + .5) * ry * .6), 2, 1); }
        const wob = Math.sin(t * 6) * (u < .4 ? .6 : .2); oval('#e8901c', ex + 1, ey + .5, 7, 4.6); oval('#ffb52e', ex + 1 + wob * .3, ey - 1, 6.4, 4.4); oval('#ffd45e', ex - .5, ey - 2, 3.6, 2); c.fillStyle = '#fff6d0'; c.fillRect(Math.round(ex - 2), Math.round(ey - 4), 2, 1);
      }
    }
    for (let k = 0; k < U.n; k++) { const x = 12 + k * 16, y = 82; c.drawImage(APP.art.dish.img, (k < U.done ? 7 : 6) * 11, 0, 11, 9, x - 5, y - 3 - (k === U.done - 1 && u > .9 ? 1 : 0), 11, 9); }       // 한 사람에 한 접시
  },
};
$('#roomout').onclick = () => { APP.sound.wake(); APP.sound.play('tap'); ROOM.hide(true); }; $('#roombed').onclick = () => { APP.sound.wake(); APP.sound.play('tap'); APP.sim.toBed(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && ROOM.open && !APP.ui.modal) { e.stopImmediatePropagation(); ROOM.hide(true); } }, true); for (const k of ['pointerdown', 'wheel']) box.addEventListener(k, () => { APP.sound.wake(); AUTO.hold(0); });
window.ROOM = ROOM;
})();
