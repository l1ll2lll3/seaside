// 바닷가 섬 새 판 — Phaser 화면: 섬, 사람, 효과, 손으로 칠하기
(function () {
'use strict';
const { N, WATER, GATHER, BUILD, FOLK, GOALS, GRASS } = SEA;
const HW = 16, HH = 8, PAD = 40;                              // 그림 1px = 세계 1. 카메라가 키워서 보여 줘요
const toW = (i, j) => [(i - j) * HW, (i + j) * HH];
const toT = (x, y) => [(y / HH + x / HW) / 2, (y / HH - x / HW) / 2];
const HGT = { tree: 46, pine: 46, bigpine: 82, rock: 16, pebble: 8, bush: 14, hut: 48, store: 32, mill: 108, fire: 20, lamp: 26, dock: 14, wreck: 24, lost1: 26, lost2: 26, field: 6 };
const HALF = { tree: 15, pine: 11, bigpine: 17, hut: 32, store: 21, mill: 28 };
const COL = { chop: 0xffb347, mine: 0x9fd0ff, pick: 0xff7a8a, build: 0xffe27a, erase: 0xff5a5a };
const chopFr = p => p < .15 ? 4 : p < .35 ? 0 : p < .6 ? 1 : p < .85 ? 2 : 3;
const css = h => '#' + h.toString(16).padStart(6, '0');

class Island extends Phaser.Scene {
  constructor() { super('island'); }
  init() { this.sim = APP.sim; }
  create() {
    this.makeTextures(); this.spr = new Map(); this.ppl = new Map(); this.speed = 1; this.paused = false; this.acc = 0; this.tool = 'hand'; this.what = null; this.dragging = null; this.pop = 0;
    const cam = this.cameras.main; cam.setBackgroundColor('#3d8fbf'); const [cx, cy] = toW(...this.sim.camp); this.zoomTo(this.fitZoom()); cam.centerOn(cx, cy);
    this.sea = this.add.tileSprite(0, N * HH, 3200, 2200, 'seaTile').setDepth(-1e5); this.glint = this.add.tileSprite(0, N * HH, 3200, 2200, 'glint').setDepth(-9e4).setAlpha(.5);
    this.drawGround(); this.ground = this.add.image(-(N * HW) - PAD, -PAD, 'ground').setOrigin(0).setDepth(-8e4);
    this.marks = this.add.graphics().setDepth(-7e4); this.over = this.add.graphics().setDepth(9e4);
    this.ghosts = []; for (let k = 0; k < 4; k++) this.ghosts.push(this.add.image(0, 0, 'hut').setVisible(false).setDepth(8e4));
    this.chips = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 20, max: 65 }, angle: { min: 200, max: 340 }, gravityY: 190, lifespan: { min: 260, max: 520 }, scale: { min: 1, max: 2 }, tint: [0xc98a4a, 0x8a5a32, 0xe8c08a] }).setDepth(7e4);
    this.grit = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 20, max: 60 }, angle: { min: 200, max: 340 }, gravityY: 220, lifespan: { min: 220, max: 450 }, scale: { min: 1, max: 2 }, tint: [0xd6dae2, 0x9298a6, 0xffffff] }).setDepth(7e4);
    this.leaf = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 8, max: 34 }, gravityY: 38, lifespan: { min: 600, max: 1300 }, scale: { min: 1, max: 2 }, alpha: { start: 1, end: 0 }, tint: [0x6fae3f, 0x3f7d3a, 0x9ed05a] }).setDepth(7e4);
    this.puff = this.add.particles(0, 0, 'puff', { emitting: false, speed: { min: 10, max: 40 }, lifespan: { min: 350, max: 700 }, scale: { start: .5, end: 1.3 }, alpha: { start: .7, end: 0 } }).setDepth(7e4);
    this.stars = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 30, max: 110 }, gravityY: 90, lifespan: { min: 500, max: 1100 }, scale: { start: 2, end: 0 }, tint: [0xffe27a, 0xffffff, 0xffb347, 0x9fe0ff] }).setDepth(9.6e4);
    this.night = this.add.image(0, N * HH, 'white').setDisplaySize(3400, 2400).setDepth(9.2e4).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.glows = new Map(); this.smokes = new Map();
    for (const o of this.sim.obj) this.addObj(o); for (const p of this.sim.people) this.addPerson(p);
    this.bindInput(); this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.scale.on('resize', () => this.zoomTo(this.zoom || this.fitZoom()));
    APP.view = this; APP.ui.ready();
  }
  makeTextures() {
    const T = this.textures; if (T.exists('px')) return;
    for (const [k, S] of Object.entries(APP.art)) T.addSpriteSheet(k, S.img, { frameWidth: S.w, frameHeight: S.h });
    const cv = (k, w, h, fn) => { const c = T.createCanvas(k, w, h); fn(c.context); c.refresh(); };
    cv('px', 1, 1, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1); }); cv('white', 4, 4, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); });
    cv('puff', 8, 8, c => { c.fillStyle = '#e9dfd0'; c.fillRect(2, 1, 4, 6); c.fillRect(1, 2, 6, 4); });
    cv('glow', 256, 256, c => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,190,100,.85)'); g.addColorStop(.35, 'rgba(255,160,70,.38)'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
    { const A = APP.art.tiles, c = document.createElement('canvas'); c.width = A.w * A.n; c.height = A.h; const x = c.getContext('2d'); x.drawImage(A.img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), D = d.data, dark = q => D[q + 3] > 0 && D[q] + D[q + 1] + D[q + 2] < 190;   // 옆면 모서리의 검은 줄은 옆 흙색으로
      for (let k = 0; k < A.n; k++) for (let y = 0; y < A.h; y++) { const row = []; for (let u = 0; u < A.w; u++) row.push((y * c.width + k * A.w + u) * 4); const ok = row.filter(q => D[q + 3] > 0 && !dark(q)); if (!ok.length) continue; for (const q of row) if (dark(q)) { const n = ok.reduce((a, b) => Math.abs(b - q) < Math.abs(a - q) ? b : a); for (let z = 0; z < 3; z++) D[q + z] = D[n + z] * .86; } } x.putImageData(d, 0, 0); this.tileImg = c;
      const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const y = t.getContext('2d'), e = x.getImageData(0, 0, c.width, c.height); for (let q = 0; q < c.width * c.height; q++) { const u = q % c.width % A.w, v = Math.floor(q / c.width); if (Math.abs(u - 15.5) / 16 + Math.abs(v - 7.5) / 8 > 1.03) e.data[q * 4 + 3] = 0; } y.putImageData(e, 0, 0); this.tileTop = t; }   // 윗면만: 밭을 일굴 때 이웃 칸을 덮지 않게
    const sea = APP.art.sea.img; cv('seaTile', 32, 16, c => { c.fillStyle = '#4a9fd0'; c.fillRect(0, 0, 32, 16); for (const [x, y] of [[0, 0], [-16, -8], [16, -8], [-16, 8], [16, 8]]) c.drawImage(sea, 0, 0, 32, 16, x, y, 32, 16); });
    cv('glint', 128, 96, c => { c.fillStyle = 'rgba(205,236,250,.75)'; for (const [x, y, w] of [[10, 12, 7], [70, 30, 9], [36, 58, 6], [100, 72, 8], [84, 6, 5], [16, 84, 5]]) c.fillRect(x, y, w, 1); });
    // 난파선 조각: 직접 그린 널빤지
    cv('wreck', 44, 30, c => { for (const [x, y, w, r] of [[4, 18, 30, -.28], [9, 15, 28, .25], [6, 9, 24, -.1]]) { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = '#2a1f2d'; c.fillRect(-1, -1, w + 2, 6); c.fillStyle = '#8a6a4a'; c.fillRect(0, 0, w, 4); c.fillStyle = '#6a4a32'; c.fillRect(0, 3, w, 1); c.restore(); } });
  }
  tileOn(c, i, j, top) { const S = APP.art.tiles, g = this.sim.ground(i, j); if (g === WATER) return; const [x, y] = toW(i, j); c.drawImage(top ? this.tileTop : this.tileImg, (g - 1) * S.w, 0, S.w, S.h, x + N * HW + PAD - S.ax, y + PAD - S.ay, S.w, S.h); }
  drawGround() {
    const T = this.textures, w = N * HW * 2 + PAD * 2, h = N * HH * 2 + PAD * 2, tex = T.exists('ground') ? T.get('ground') : T.createCanvas('ground', w, h), c = tex.context, s = this.sim; c.clearRect(0, 0, w, h);
    const dia = (i, j, col, k = 1) => { const [x, y] = toW(i, j), X = x + N * HW + PAD, Y = y + PAD + 2; c.fillStyle = col; c.beginPath(); c.moveTo(X, Y - HH * k); c.lineTo(X + HW * k, Y); c.lineTo(X, Y + HH * k); c.lineTo(X - HW * k, Y); c.fill(); };
    const near = (i, j, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (s.ground(i + a, j + b) !== WATER) return true; return false; };
    for (let i = -1; i <= N; i++) for (let j = -1; j <= N; j++) if (s.ground(i, j) === WATER) { if (near(i, j, 1)) dia(i, j, 'rgba(168,224,236,.42)', 1.35); else if (near(i, j, 2)) dia(i, j, 'rgba(140,206,230,.22)', 1.2); }   // 얕은 물
    for (let q = 0; q < 2 * N; q++) for (let i = 0; i < N; i++) { const j = q - i; if (j >= 0 && j < N) this.tileOn(c, i, j); }
    tex.refresh();
  }
  retile(i, j) { const tex = this.textures.get('ground'), c = tex.context; this.tileOn(c, i, j, true); this._dirty = true; }

  // ---------- 물건과 사람 ----------
  center(o) { return toW(o.i + (o.w - 1) / 2, o.j + (o.w - 1) / 2); }
  sheetOf(o) { return { lost1: 'vfront', lost2: 'vfront', dock: 'pier', field: 'crop' }[o.kind] || o.kind; }
  addObj(o) {
    const [x, y] = this.center(o), key = this.sheetOf(o), S = APP.art[key], s = this.add.image(x, y, key, 0); if (S) s.setOrigin(S.ax / S.w, S.ay / S.h); else s.setOrigin(.5, .75);
    s.baseY = y + ({ tree: 3, pine: 3, bigpine: 3, store: 2, hut: 1, mill: 1, fire: 3, lost1: 3, lost2: 3, field: 3, lamp: 3 }[o.kind] || 1); s.y = s.baseY; s.setDepth(o.kind === 'field' || o.kind === 'stump' ? y - 6 : y + (o.w > 1 ? 4 : 1)); s.o = o; this.spr.set(o.id, s);
    if (['tree', 'pine', 'bigpine', 'bush', 'rock'].includes(o.kind) && (o.id * 7) % 2) s.setFlipX(true);
    if (s.flipX && S) s.setOrigin(1 - S.ax / S.w, S.ay / S.h);
    return s;
  }
  dropObj(o) {
    const s = this.spr.get(o.id); if (!s) return; this.spr.delete(o.id); const g = this.glows.get(o.id); if (g) { g.destroy(); this.glows.delete(o.id); } if (s.sails) s.sails.destroy();
    if (/tree|pine/.test(o.kind)) { this.leaf.explode(16, s.x, s.y - 28); s.setDepth(s.depth + 1); this.tweens.add({ targets: s, angle: s.flipX ? -86 : 86, duration: 520, ease: 'Quad.easeIn', onComplete: () => { this.puff.explode(6, s.x + (s.flipX ? -20 : 20), s.y); this.tweens.add({ targets: s, alpha: 0, duration: 260, onComplete: () => s.destroy() }); } }); }
    else this.tweens.add({ targets: s, alpha: 0, scaleX: .7, scaleY: .7, duration: 180, onComplete: () => s.destroy() });
  }
  addPerson(p) { const S = APP.art.pfront, s = this.add.image(0, 0, 'pfront', 0).setOrigin(S.ax / S.w, S.ay / S.h), sh = this.add.ellipse(0, 0, 13, 5, 0x1a2430, .28); s.p = p; s.sh = sh; this.ppl.set(p.id, s); return s; }
  drawPerson(s, dt) {
    const p = s.p, me = p.look < 0, bed = p.st === 'sleep' && p.inHut; s.setVisible(!bed); s.sh.setVisible(!bed); if (bed) return;
    let [x, y] = toW(p.i, p.j), key = p.front ? 'front' : 'back', fr = 0, five = null; const bk = p.front ? 0 : -1;
    if (p.moving) fr = 1 + Math.floor(this.sim.t * 7 + p.id) % 2;
    else if (p.st === 'work' && p.job) { const { o, what } = p.job, [tx, ty] = this.center(o), k = o.w > 1 ? .14 : what === 'fish' ? 0 : .34, q = Phaser.Math.Clamp(p.t / p.beat, 0, .999); x += (tx - x) * k; y += (ty - y) * k;
      if (what === 'chop') five = 'chop'; else if (what === 'mine' && o.kind === 'rock') five = 'mine'; else if (what === 'fish') { five = 'fish'; fr = p.beats % 6 === 5 ? 3 : Math.floor(this.sim.t * 1.5) % 3; } else if (what === 'build' && o.kind === 'field') { if (me) five = 'till'; else fr = (q > .5 ? 11 : 12) + bk; } else if (what === 'build') five = 'build'; else fr = (q > .5 ? 7 : 8) + bk;
      if (five && what !== 'fish') fr = chopFr(q); }
    else if (p.st === 'eat') { p.front = true; key = 'front'; fr = Math.floor(this.sim.t * 3 + p.id) % 2 ? 6 : 0; }
    else if (p.st === 'sleep') { key = 'front'; fr = 7; }
    const tex = five ? (me ? 'p' : 'v') + five + (p.front ? '' : 'b') : (me ? 'p' : 'v') + key, S = APP.art[tex], idx = me ? fr : p.look * (five ? 5 : p.front || key === 'front' ? 13 : 12) + fr;
    s.setTexture(tex, idx).setPosition(x, y + 3).setFlipX(p.dir < 0).setOrigin(p.dir < 0 ? 1 - S.ax / S.w : S.ax / S.w, S.ay / S.h).setDepth(y + 2); s.sh.setPosition(x, y + 3).setDepth(y - 4);
    s.setTint(p.hungry ? 0xd8d0ff : 0xffffff);
  }
  drawObj(s) {
    const o = s.o, sim = this.sim, B = BUILD[o.kind], dark = this.dark;
    if (s.shake > 0) { s.shake -= this.game.loop.delta / 1000; s.x = this.center(o)[0] + (s.shake > 0 ? Math.sin(s.shake * 70) * 1 : 0); }
    if (/tree|pine/.test(o.kind)) s.setAngle(Math.sin(this.time.now / 1300 + o.i * .7 + o.j * .4) * .7);
    else if (o.kind === 'bush') s.setFrame(o.ripe ? 1 : 0);
    else if (o.kind === 'hut') { s.setFrame(o.done ? (dark > .35 ? 4 : 3) : Math.min(2, Math.floor(o.hp / B.beats * 3))); this.fade(s, o); }
    else if (o.kind === 'store') { s.setFrame(o.done ? 1 : 0); s.setAlpha(o.done ? 1 : .45 + .4 * o.hp / B.beats); }
    else if (o.kind === 'mill') { const k = o.hp / B.beats; s.setFrame(o.done ? 3 : k < .06 ? 0 : k < .5 ? 1 : 2); if (o.done) { if (!s.sails) { const S = APP.art.sails; s.sails = this.add.image(s.x - 1, s.baseY - 60, 'sails', 0).setOrigin(S.ax / S.w, S.ay / S.h).setDepth(s.depth + 1); } s.sails.setFrame(Math.floor(this.time.now / 230) % 4); s.sails.y = s.y - 60; this.fade(s, o); s.sails.setAlpha(s.alpha); } }
    else if (o.kind === 'fire') s.setFrame(o.done ? 1 + Math.floor(this.time.now / 130) % 4 : 0);
    else if (o.kind === 'lamp') { s.setFrame(o.done && dark > .25 ? 1 : 0); s.setAlpha(o.done ? 1 : .5); }
    else if (o.kind === 'dock') { s.setFrame(o.done ? 1 : 0); }
    else if (o.kind === 'field') { s.setVisible(o.done); s.setFrame(o.ripe ? 2 : o.grow > SEA.GROW * .5 ? 1 : 0); }
    else if (o.kind === 'lost1' || o.kind === 'lost2') s.setFrame(FOLK[o.kind].look * 13 + (Math.floor(this.time.now / 420) % 2 ? 3 : 0));
    if (B && !o.done && !o.paid && o.kind !== 'field' && o.kind !== 'lamp') s.setAlpha(.6); else if (o.kind === 'fire' || o.kind === 'dock') s.setAlpha(1); else if (o.kind === 'hut' || o.kind === 'mill') { if (!o.done) s.setAlpha(1); }
    if ((o.kind === 'fire' || o.kind === 'lamp') && o.done) { let g = this.glows.get(o.id); if (!g) { g = this.add.image(s.x, s.y - (o.kind === 'fire' ? 6 : 20), 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(9.3e4); this.glows.set(o.id, g); } const f = 1 + Math.sin(this.time.now / 110 + o.id) * .03; g.setScale((o.kind === 'fire' ? 1 : .55) * f).setAlpha(.1 * (o.kind === 'fire') + dark * .95); }
  }
  fade(s, o) { let hide = false; if (!APP.ui.modal) for (const q of this.ppl.values()) if (q.visible && Math.abs(q.x - s.x) < (HALF[o.kind] || 14) - 2 && q.y < s.depth && q.y > s.y - HGT[o.kind]) hide = true; s.setAlpha(Phaser.Math.Linear(s.alpha, hide ? .5 : 1, .15)); }   // 뒤에 사람이 있으면 비쳐 보여요

  // ---------- 규칙에서 온 소식 ----------
  onEvent(e) {
    const s = e.o && this.spr.get(e.o.id), S = APP.sound;
    if (e.type === 'hit') { if (s) { s.shake = .16; const n = 4; if (e.what === 'chop') { this.chips.explode(n, s.x, s.y - 8); if (Math.random() < .5) this.leaf.explode(2, s.x, s.y - 30); S.near('chop', s.x, s.y); } else if (e.what === 'mine') { this.grit.explode(n, s.x, s.y - 6); S.near('mine', s.x, s.y); } else if (e.what === 'build') { (e.o.kind === 'field' ? this.chips : this.puff).explode(2, s.x + (Math.random() - .5) * 22 * e.o.w, s.y - 4); S.near(e.o.kind === 'field' ? 'dig' : 'knock', s.x, s.y); } else if (e.what === 'pick' || e.what === 'reap') { this.leaf.explode(2, s.x, s.y - 6); S.near('pick', s.x, s.y); } } }
    else if (e.type === 'gone') this.dropObj(e.o);
    else if (e.type === 'gain') { const [x, y] = this.center(e.o); APP.ui.fly(e.k, e.n, ...this.toScreen(x, y - 18)); S.near('get', x, y); }
    else if (e.type === 'placed' || e.type === 'regrow') { const n = this.addObj(e.o); n.setScale(.6); this.tweens.add({ targets: n, scaleX: 1, scaleY: 1, duration: 260, ease: 'Back.easeOut' }); if (e.type === 'placed') S.play('put'); }
    else if (e.type === 'built') { if (s) { if (e.o.kind === 'field') this.puff.explode(3, s.x, s.y); else { this.puff.explode(10 * e.o.w, s.x, s.y); this.stars.explode(e.o.w > 1 ? 26 : 12, s.x, s.y - HGT[e.o.kind] / 2); s.setScale(1, .8); this.tweens.add({ targets: s, scaleY: 1, duration: 420, ease: 'Elastic.easeOut' }); S.play('done'); if (e.o.kind === 'mill') this.cameras.main.shake(260, .004); } } }
    else if (e.type === 'ground') this.retile(e.i, e.j);
    else if (e.type === 'joined') { const q = this.addPerson(e.p), [x, y] = toW(e.p.i, e.p.j); this.drawPerson(q); this.stars.explode(24, x, y - 14); S.play('join'); }
    else if (e.type === 'goal') S.play('goal'); else if (e.type === 'marked') S.play('mark');
    APP.ui.onEvent(e);
  }

  // ---------- 카메라 ----------
  fitZoom() { return (innerWidth < 600 ? 1.8 : innerWidth < 1000 ? 2 : 2.4); }
  zoomTo(z, px, py) { const cam = this.cameras.main, d = APP.dpr; z = Phaser.Math.Clamp(z, .8, 5); let before; if (px !== undefined) before = this.toWorld(px, py); this.zoom = z; cam.setZoom(z * d); if (before) { const a = this.toWorld(px, py); cam.scrollX += before[0] - a[0]; cam.scrollY += before[1] - a[1]; } }
  toWorld(px, py) { const c = this.cameras.main, d = APP.dpr; return [c.scrollX + c.width / 2 + (px * d - c.width / 2) / c.zoom, c.scrollY + c.height / 2 + (py * d - c.height / 2) / c.zoom]; }
  toScreen(x, y) { const c = this.cameras.main, d = APP.dpr; return [((x - c.scrollX - c.width / 2) * c.zoom + c.width / 2) / d, ((y - c.scrollY - c.height / 2) * c.zoom + c.height / 2) / d]; }
  pan(dx, dy) { const c = this.cameras.main, d = APP.dpr; this.fly = null; c.scrollX -= dx * d / c.zoom; c.scrollY -= dy * d / c.zoom; this.keepIn(); }
  keepIn() { const c = this.cameras.main, x = c.scrollX + c.width / 2, y = c.scrollY + c.height / 2; c.scrollX += Phaser.Math.Clamp(x, -N * HW * .85, N * HW * .85) - x; c.scrollY += Phaser.Math.Clamp(y, 40, N * HH * 2 - 40) - y; }
  goSee(x, y) { this.fly = [x, y]; }

  // ---------- 손: 끌면 칠하고, 도구가 손이면 섬을 밀어요 ----------
  setTool(tool, what = null) { this.tool = tool; this.what = what; this.dragging = null; this.hover = null; document.body.dataset.tool = tool; }
  objAtScreen(px, py, test) { const [x, y] = this.toWorld(px, py); let best = null, bd = -1e9; for (const s of this.spr.values()) { const o = s.o; if (!test(o)) continue; const h = HGT[o.kind] || 10, w = Math.max(HALF[o.kind] || 9, 11); if (Math.abs(x - s.x) <= w && y <= s.y + 7 && y >= s.y - h - 4 && s.depth > bd) { bd = s.depth; best = o; } } return best; }
  personAt(px, py) { const [x, y] = this.toWorld(px, py); let b = null; for (const s of this.ppl.values()) if (s.visible && Math.abs(x - s.x) < 10 && y < s.y + 4 && y > s.y - 28) if (!b || s.depth > b.depth) b = s; return b && b.p; }
  tileAt(px, py) { const [x, y] = this.toWorld(px, py), [i, j] = toT(x, y); return [Math.round(i), Math.round(j)]; }
  bindInput() {
    if (this.bound) return; this.bound = true;            // 처음부터 다시 할 때 두 번 달리지 않게
    const el = this.game.canvas, P = new Map(); let pinch = null; this.touch = matchMedia('(pointer: coarse)').matches;
    const xy = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { APP.sound.wake(); try { el.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = xy(e); this.touch = e.pointerType === 'touch'; P.set(e.pointerId, [x, y]); APP.ui.closePop();
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.zoom, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; this.dragging = null; return; }
      this.dragging = { x0: x, y0: y, x, y, far: 0, pan: this.tool === 'hand' || e.button > 0, right: e.button === 2 }; if (this.what) this.hover = [x, y]; });
    el.addEventListener('pointermove', e => { const [x, y] = xy(e); if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse') this.hover = [x, y]; return; } P.set(e.pointerId, [x, y]);
      if (pinch && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; this.pan(mx - pinch.x, my - pinch.y); pinch.x = mx; pinch.y = my; this.zoomTo(pinch.z * d / pinch.d, mx, my); return; }
      const D = this.dragging; if (!D) return; if (D.pan && D.far > 5) this.pan(x - D.x, y - D.y); D.far = Math.max(D.far, Math.hypot(x - D.x0, y - D.y0)); D.x = x; D.y = y; this.hover = [x, y]; });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (pinch) { if (!P.size) pinch = null; return; } const D = this.dragging; this.dragging = null; if (!D || e.type === 'pointercancel') return; if (this.touch) this.hover = null; this.release(D); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { if (!this.dragging) this.hover = null; });
    el.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = xy(e); if (e.ctrlKey || Math.abs(e.deltaY) >= 40 && !e.deltaX) this.zoomTo(this.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), x, y); else this.pan(-e.deltaX, -e.deltaY); }, { passive: false });
  }
  release(D) {
    const sim = this.sim, tap = D.far < 8;
    if (tap) { const l = this.objAtScreen(D.x, D.y, o => !!FOLK[o.kind]); if (l) { if (sim.find(l)) APP.ui.toast('가장 가까운 사람이 데리러 가요'); return; } }
    if (D.right && tap) return APP.ui.pick('hand');
    if (D.pan) { if (tap) { const p = this.personAt(D.x, D.y); if (p) return APP.ui.personPop(p); const o = this.objAtScreen(D.x, D.y, () => true); if (o) APP.ui.about(o, D.x, D.y); } return; }
    if (this.what) {
      const B = BUILD[this.what];
      if (B.area) { const L = this.areaTiles(D).filter(t => t[2]); for (const [i, j] of L) sim.place(this.what, i, j); if (L.length) APP.ui.toast(`밭 ${L.length}칸을 맡겼어요`); else APP.ui.toast('여기는 일굴 땅이 없어요'); return; }
      const [i, j] = this.anchor(D.x, D.y), why = sim.canPlace(this.what, i, j); if (why) { APP.sound.play('no'); return APP.ui.toast(why); }
      const k = this.what, o = sim.place(k, i, j), lack = sim.lacks(o); APP.ui.toast(lack ? `${B.name} 터를 놓았어요 · ${APP.ui.need(lack)} 더 모으면 지어요` : `${B.name} 짓기를 맡겼어요`); if (!B.many) APP.ui.pick('hand'); return;
    }
    const list = this.targets(D); if (!list.length) { APP.ui.toast({ chop: '칠한 곳에 벨 나무가 없어요', mine: '칠한 곳에 캘 돌이 없어요', pick: '칠한 곳에 익은 열매가 없어요', erase: '지울 표시가 없어요' }[this.tool]); return; }
    if (this.tool === 'erase') { const n = sim.erase(list); APP.sound.play('no'); APP.ui.toast(`${n}개를 지웠어요`); } else { sim.mark(list); const free = sim.idleCount(); APP.ui.toast(`${this.unit(list.length)} 맡겼어요${sim.night ? ' · 아침에 시작해요' : ''}`); }
  }
  unit(n) { return { chop: `나무 ${n}그루를`, mine: `돌 ${n}곳을`, pick: `덤불 ${n}곳을`, erase: `${n}개를` }[this.tool]; }
  anchor(px, py) { const w = BUILD[this.what].w, [x, y] = this.toWorld(px, py - (this.touch ? 40 : 0)), [i, j] = toT(x, y); return [Math.round(i - (w - 1) / 2), Math.round(j - (w - 1) / 2)]; }
  targets(D) {
    const sim = this.sim, ok = this.tool === 'erase' ? o => sim.canErase(o) : o => sim.canMark(o, this.tool) && !o.mark;
    if (D.far < 8) { const o = this.objAtScreen(D.x, D.y, ok); return o ? [o] : []; }
    const a = this.toWorld(Math.min(D.x0, D.x), Math.min(D.y0, D.y)), b = this.toWorld(Math.max(D.x0, D.x), Math.max(D.y0, D.y)), out = [];
    for (const s of this.spr.values()) { const o = s.o; if (!ok(o)) continue; const h = Math.min(HGT[o.kind] || 8, 40), w = 6; if (s.x + w >= a[0] && s.x - w <= b[0] && s.y >= a[1] && s.y - h * .7 <= b[1]) out.push(o); } return out;   // 줄기나 잎이 상자에 걸리면 돼요
  }
  areaTiles(D) { const [i0, j0] = this.tileAt(D.x0, D.y0), [i1, j1] = this.tileAt(D.x, D.y), out = []; for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++) if (out.length < 144) out.push([i, j, !this.sim.canPlace(this.what, i, j)]); return out; }

  // ---------- 그 위에 덧그리는 것 ----------
  dia(g, i, j, w, col, a, line) { const [x, y] = toW(i + (w - 1) / 2, j + (w - 1) / 2), X = HW * w - 1, Y = HH * w - .5, pts = [[x, y - Y], [x + X, y], [x, y + Y], [x - X, y]].map(([a, b]) => new Phaser.Math.Vector2(a, b)); if (a) { g.fillStyle(col, a); g.fillPoints(pts, true); } if (line) { g.lineStyle(1, col, line); g.strokePoints(pts, true, true); } }
  overlays() {
    const m = this.marks, v = this.over, sim = this.sim, pulse = .5 + Math.sin(this.time.now / 260) * .12; m.clear(); v.clear(); for (const g of this.ghosts) g.setVisible(false);
    for (const s of this.spr.values()) { const o = s.o; if (o.mark && !FOLK[o.kind]) this.dia(m, o.i, o.j, 1, o.stuck ? COL.erase : COL[GATHER[o.kind].tool], .34, pulse + .3); else if (BUILD[o.kind] && !o.done) { if (o.kind === 'field') this.dia(m, o.i, o.j, 1, 0xc98a4a, .3, .8); else this.dia(m, o.i, o.j, o.w, COL.build, .14, pulse); } }
    const D = this.dragging; let tip = null;
    if (this.what) {
      const B = BUILD[this.what];
      if (B.area) { const L = D && !D.pan ? this.areaTiles(D) : this.hover ? this.areaTiles({ x0: this.hover[0], y0: this.hover[1], x: this.hover[0], y: this.hover[1] }) : []; for (const [i, j, ok] of L) this.dia(v, i, j, 1, ok ? 0x9fe07a : COL.erase, ok ? .45 : .22, .8); if (D && L.length) tip = [`밭 ${L.filter(t => t[2]).length}칸`, D.x, D.y]; }
      else if (this.hover && !(D && D.pan)) { const [i, j] = this.anchor(...this.hover), why = sim.canPlace(this.what, i, j); this.dia(v, i, j, B.w, why ? COL.erase : 0x9fe07a, .4, .9); const o = { kind: this.what, i, j, w: B.w }, key = this.sheetOf(o), S = APP.art[key], g = this.ghosts[0], [x, y] = this.center(o); g.setTexture(key, { hut: 3, mill: 3, store: 1, dock: 1, fire: 2, lamp: 1 }[this.what] || 0).setOrigin(S.ax / S.w, S.ay / S.h).setPosition(x, y + 2).setAlpha(.72).setTint(why ? 0xff8a8a : 0xffffff).setVisible(true); if (why) tip = [why, ...this.hover]; }
    } else if (D && !D.pan && D.far >= 8) {
      const col = COL[this.tool], a = this.toWorld(Math.min(D.x0, D.x), Math.min(D.y0, D.y)), b = this.toWorld(Math.max(D.x0, D.x), Math.max(D.y0, D.y)); v.fillStyle(col, .16); v.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); v.lineStyle(1, col, 1); v.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      const L = this.targets(D); for (const o of L) this.dia(v, o.i, o.j, o.w, col, .5, 1); tip = [L.length ? this.unit(L.length).slice(0, -1) : '없어요', D.x, D.y];
    } else if (this.hover && ['chop', 'mine', 'pick', 'erase'].includes(this.tool)) { const o = this.objAtScreen(...this.hover, o => this.tool === 'erase' ? sim.canErase(o) : sim.canMark(o, this.tool) && !o.mark); if (o) this.dia(v, o.i, o.j, o.w, COL[this.tool], .4, 1); }
    if (APP.focus) { const s = this.ppl.get(APP.focus.id); if (s && s.visible) { v.lineStyle(1, 0xffffff, .9); v.strokeEllipse(s.x, s.y, 20, 9); } }
    APP.ui.tip(tip); this.lesson(v);
  }
  lesson(v) {                                   // 첫 두 목표: 손이 끌리는 모습을 보여 줘요
    const G = GOALS[this.sim.goal]; this.demo = null; if (!G || this.dragging || this.sim.goal > 1 || this.tool !== G.tool || this.sim.obj.some(o => o.mark && GATHER[o.kind] && GATHER[o.kind].tool === G.tool)) return;
    const [ci, cj] = this.sim.camp, L = this.sim.obj.filter(o => this.sim.canMark(o, G.tool)).sort((a, b) => Math.hypot(a.i - ci, a.j - cj) - Math.hypot(b.i - ci, b.j - cj)).slice(0, 4); if (!L.length) return;
    const P = L.map(o => this.center(o)), x0 = Math.min(...P.map(p => p[0])) - 14, x1 = Math.max(...P.map(p => p[0])) + 14, y0 = Math.min(...P.map(p => p[1])) - (G.tool === 'chop' ? 34 : 12), y1 = Math.max(...P.map(p => p[1])) + 8, k = Phaser.Math.Easing.Sine.InOut(Math.min(1, (this.time.now % 2300) / 1500)), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    v.lineStyle(1, 0xffffff, .95); v.strokeRect(x0, y0, x - x0, y - y0); v.fillStyle(0xffffff, .12); v.fillRect(x0, y0, x - x0, y - y0); this.demo = [x, y];
  }
  guidePoint() { const G = GOALS[this.sim.goal]; if (!G || !G.find) return null; const o = this.sim.obj.find(o => o.kind === G.find); if (!o) return null; const [x, y] = this.center(o); return [x, y - 30, o]; }

  sky() {                                       // 시간에 따라 세상에 곱하는 색
    const K = [[0, 0x46528f], [5, 0x46528f], [6.5, 0xffd9b8], [8, 0xffffff], [16.5, 0xffffff], [18.3, 0xffc596], [19.6, 0x7a76b0], [21, 0x46528f], [24, 0x46528f]], h = this.sim.hour; let a = K[0], b = K[1]; for (let q = 1; q < K.length; q++) if (h <= K[q][0]) { a = K[q - 1]; b = K[q]; break; }
    const t = (h - a[0]) / (b[0] - a[0]), ch = s => Math.round(((a[1] >> s) & 255) + (((b[1] >> s) & 255) - ((a[1] >> s) & 255)) * t); this.night.setTint((ch(16) << 16) | (ch(8) << 8) | ch(0)); this.dark = h < 5 || h > 21 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h > 18 ? (h - 18) / 3 : 0;
  }
  update(now, ms) {
    const dt = Math.min(.1, ms / 1000), sim = this.sim, cam = this.cameras.main;
    if (!this.paused && !APP.ui.modal) { this.acc += dt * this.speed; let n = 0; while (this.acc >= .05 && n++ < 12) { sim.step(.05); this.acc -= .05; } if (n >= 12) this.acc = 0; }
    const E = sim.events.splice(0); for (const e of E) this.onEvent(e);
    const K = this.keys, on = (...k) => k.some(q => K[q].isDown), sp = 420 * dt; let dx = 0, dy = 0; if (on('A', 'LEFT')) dx += sp; if (on('D', 'RIGHT')) dx -= sp; if (on('W', 'UP')) dy += sp; if (on('S', 'DOWN')) dy -= sp; if (dx || dy) this.pan(dx, dy);
    if (this.fly) { const x = cam.scrollX + cam.width / 2, y = cam.scrollY + cam.height / 2, k = 1 - Math.exp(-dt * 6); cam.scrollX += (this.fly[0] - x) * k; cam.scrollY += (this.fly[1] - y) * k; this.keepIn(); if (Math.hypot(this.fly[0] - x, this.fly[1] - y) < 2) this.fly = null; }
    this.sky(); this.glint.tilePositionX = now / 260; this.glint.tilePositionY = Math.sin(now / 1900) * 3; this.sea.tilePositionX = Math.sin(now / 2600) * 1.5;
    if (this._dirty) { this._dirty = false; this.textures.get('ground').refresh(); }
    for (const s of this.spr.values()) this.drawObj(s); for (const s of this.ppl.values()) this.drawPerson(s, dt);
    if (sim.built('fire') && Math.random() < dt * 2) { const f = sim.obj.find(o => o.kind === 'fire' && o.done), [x, y] = this.center(f); this.puff.emitParticleAt(x, y - 16, 1); }
    this.overlays(); APP.ui.frame(dt);
  }
}
window.VIEW = { Island, toW, toT, HGT };
})();
