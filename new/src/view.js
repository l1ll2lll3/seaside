// 바닷가 섬 새 판 — Phaser 화면: 섬, 사람, 효과, 손으로 칠하기
(function () {
'use strict';
const { WATER, GATHER, BUILD, FOLK, GOALS, GRASS } = SEA;
const HW = 16, HH = 8;                              // 그림 1px = 세계 1. 카메라가 키워서 보여 줘요
const toW = (i, j) => [(i - j) * HW, (i + j) * HH];
const toT = (x, y) => [(y / HH + x / HW) / 2, (y / HH - x / HW) / 2];
const SEATS = { raft: [[11, -2], [-9, 1], [2, 5], [-2, -9], [14, 3]], boat: [[-7, -3], [9, 4], [-16, -8], [1, 0], [17, 7]], yacht: [[-25, -16], [-19, -7], [-7, -2], [-6, -14], [6, 3]] }, MUG = { water: 0, milk: 1, juice: 2, beer: 3, wine: 4, gjuice: 5, mak: 6 }, MEAL = { grill: 0, bread: 1, egg: 2, chicken: 9, fish: 0 };        // 배마다 앉는 자리
const HGT = { arbor: 64, crab: 11, clam: 9, octo: 12, tree: 50, pine: 48, bigpine: 86, rock: 16, pebble: 8, bush: 15, hut: 60, forge: 62, oven: 46, brewery: 62, dairy: 60, loom: 62, ranch: 46, cote: 112, fold: 34, goat: 18, fowl: 13, nest: 8, well: 38, hay: 24, lily: 5, store: 54, mill: 108, fire: 20, lamp: 26, dock: 14, net: 18, yard: 14, reed: 34, copper: 16, rubble: 14, cave: 46, stall: 48, bed: 8, fence: 12, snowman: 32, coop: 44, pen: 46, bridge: 6, raft: 56, boat: 20, yacht: 92, wreck: 24, lost3: 26, lost1: 26, lost2: 26, field: 6 };
const HALF = { arbor: 50, crab: 10, clam: 9, octo: 10, tree: 18, pine: 13, bigpine: 19, hut: 33, forge: 33, oven: 30, brewery: 33, dairy: 33, loom: 33, ranch: 46, cote: 92, fold: 34, goat: 12, fowl: 8, nest: 9, well: 15, hay: 15, lily: 11, store: 32, mill: 28, reed: 11, cave: 38, stall: 34, bed: 13, raft: 26, boat: 30, yacht: 40, bridge: 18, snowman: 12, coop: 46, pen: 46 };
const SHADE = { arbor: [46, 0, 26], crab: [6, 2, 1], clam: [5, 1, 1], octo: [6, 2, 1], tree: [15, 6, 13], pine: [11, 5, 12], bigpine: [15, 7, 22], rock: [12, 5, 5], pebble: [8, 3, 2], bush: [12, 5, 4], reed: [10, 4, 5], copper: [12, 5, 5], rubble: [12, 5, 3], cave: [36, 15, 16], stall: [30, 0, 20], stump: [7, 3, 3], hut: [29, 0, 24], forge: [29, 0, 24], oven: [29, 0, 10], brewery: [29, 0, 24], dairy: [29, 0, 24], loom: [29, 0, 24], fold: [29, 0, 8], cote: [92, 0, 30], well: [13, 6, 9], hay: [14, 6, 6], store: [28, 0, 22], mill: [29, 13, 40], lamp: [3, 2, 9], snowman: [9, 4, 7], wreck: [21, 6, 6], fire: [11, 5, 2] };   // 그림자: 반지름, 높이(0이면 네모 집), 오른쪽으로 늘어나는 길이
const COL = { chop: 0xffb347, mine: 0x9fd0ff, pick: 0xff7a8a, build: 0xffe27a, erase: 0xff5a5a };
const B2 = o => BUILD[o.kind] || {};
const chopFr = p => p < .15 ? 4 : p < .35 ? 0 : p < .6 ? 1 : p < .85 ? 2 : 3;
const css = h => '#' + h.toString(16).padStart(6, '0');

const sim_hen = (s, o) => s.hen(o) || { c: 0 };
class Island extends Phaser.Scene {
  constructor() { super('island'); }
  init() { this.sim = APP.sim; }
  create() {
    this.makeTextures(); this.spr = new Map(); this.ppl = new Map(); this.flockS = null; this.dogS = null; this.clipS = null; this.baleS = null; this.speed = 1; this.paused = false; this.acc = 0; this.tool = 'hand'; this.what = null; this.dragging = null; this.pop = 0;
    const cam = this.cameras.main; cam.setBackgroundColor('#3c93c4'); const [cx, cy] = toW(...this.sim.camp); this.zoomTo(this.fitZoom()); cam.centerOn(cx, cy);
    this.sea = this.add.tileSprite(0, 0, 3200, 2200, 'seaTile').setDepth(-1e5);
    this.drawGround(); for (const q of GROUND.Ground.ISLES.slice(1)) this.time.delayedCall(250 * GROUND.Ground.ISLES.indexOf(q), () => { if (!this.lands[q]) this.drawIsle(q); });       // 먼 섬은 조금 뒤에 그려서 빨리 시작해요
    this.glint = this.add.tileSprite(0, 0, 3200, 2200, 'glint').setDepth(-9e4).setAlpha(.5); this.cloud = this.add.tileSprite(0, 0, 3200, 2200, 'cloud').setTileScale(2).setDepth(8.9e4);
    this.marks = this.add.graphics().setDepth(-7e4); this.over = this.add.graphics().setDepth(9e4);
    this.ghosts = []; for (let k = 0; k < 4; k++) this.ghosts.push(this.add.image(0, 0, 'hut').setVisible(false).setDepth(8e4));
    this.chips = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 20, max: 65 }, angle: { min: 200, max: 340 }, gravityY: 190, lifespan: { min: 260, max: 520 }, scale: { min: 1, max: 2 }, tint: [0xc98a4a, 0x8a5a32, 0xe8c08a] }).setDepth(7e4);
    this.grit = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 20, max: 60 }, angle: { min: 200, max: 340 }, gravityY: 220, lifespan: { min: 220, max: 450 }, scale: { min: 1, max: 2 }, tint: [0xd6dae2, 0x9298a6, 0xffffff] }).setDepth(7e4);
    this.leaf = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 8, max: 34 }, gravityY: 38, lifespan: { min: 600, max: 1300 }, scale: { min: 1, max: 2 }, alpha: { start: 1, end: 0 }, tint: [0x6fae3f, 0x3f7d3a, 0x9ed05a] }).setDepth(7e4);
    this.puff = this.add.particles(0, 0, 'puff', { emitting: false, speed: { min: 10, max: 40 }, lifespan: { min: 350, max: 700 }, scale: { start: .5, end: 1.3 }, alpha: { start: .7, end: 0 } }).setDepth(7e4);
    this.wake = this.add.particles(0, 0, 'puff', { emitting: false, speed: { min: 2, max: 9 }, lifespan: { min: 700, max: 1500 }, scale: { start: .7, end: 1.5 }, alpha: { start: .55, end: 0 }, tint: 0xe4f7f6 }).setDepth(-7.6e4);
    this.drift = this.add.particles(0, 0, 'px', { emitting: false, speedX: { min: -26, max: -6 }, speedY: { min: 9, max: 20 }, lifespan: { min: 1800, max: 3200 }, scale: 1.6, alpha: { start: 1, end: 0 } }).setDepth(7e4);      // 지는 잎과 꽃잎
    this.falls = [['flake1', 1], ['flake2', 2]].map(([k, z]) => this.add.tileSprite(0, 0, 3200, 2200, k).setTileScale(z).setDepth(8.95e4).setVisible(false));
    this.pours = [['rain1', 1], ['rain2', 2]].map(([k, z]) => this.add.tileSprite(0, 0, 3200, 2200, k).setTileScale(z).setDepth(8.96e4).setVisible(false)); this.haze = this.add.rectangle(0, 0, 3200, 2200, 0x93a9ba).setDepth(8.95e4).setVisible(false); this.splat = this.add.particles(0, 0, 'px', { emitting: false, lifespan: 300, speedX: { min: -16, max: 16 }, speedY: { min: -46, max: -24 }, gravityY: 210, tint: 0xe6f4fc, alpha: { start: .95, end: .2 } }).setDepth(8.94e4); this.pudS = null; this.soaked = this.sim.rain() > .3 ? 1 : 0; this.seats = new Map();
    this.rings = this.add.particles(0, 0, 'ring', { emitting: false, speed: 0, lifespan: 420, scale: { start: .25, end: 1 }, alpha: { start: .85, end: 0 } }).setDepth(-7.2e4);
    this.bow = this.add.image(0, 0, 'bow').setDepth(8.8e4).setVisible(false); this.hums = this.add.particles(0, 0, 'hobby', { emitting: false, frame: [4, 5], speedX: { min: -7, max: 9 }, speedY: { min: -18, max: -11 }, lifespan: 1700, alpha: { start: 1, end: 0 } }).setDepth(7e4); this.zees = this.add.particles(0, 0, 'zee', { emitting: false, speedX: { min: 2, max: 7 }, speedY: { min: -11, max: -7 }, lifespan: 1900, scale: { start: .7, end: 1.3 }, alpha: { start: .9, end: 0 } }).setDepth(7e4);
    this.stars = this.add.particles(0, 0, 'px', { emitting: false, speed: { min: 30, max: 110 }, gravityY: 90, lifespan: { min: 500, max: 1100 }, scale: { start: 2, end: 0 }, tint: [0xffe27a, 0xffffff, 0xffb347, 0x9fe0ff] }).setDepth(9.6e4);
    this.night = this.add.image(0, 0, 'white').setDisplaySize(3400, 2400).setDepth(9.2e4).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.light = this.add.image(0, 0, 'light').setDepth(9.21e4).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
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
    cv('flake1', 256, 256, c => DRESS.flakes(c, 256, 256, 170, .25, 71)); cv('flake2', 200, 200, c => DRESS.flakes(c, 200, 200, 46, .45, 72)); DRESS.dress(T, APP.art);
    cv('rain1', 256, 256, c => DRESS.drops(c, 256, 256, 430, 13, 81)); cv('rain2', 200, 200, c => DRESS.drops(c, 200, 200, 135, 17, 82));
    cv('ring', 13, 7, c => { c.fillStyle = '#eaf6fb'; for (let a = 0; a < 40; a++) c.fillRect(Math.round(6 + Math.cos(a / 40 * 6.283) * 5.6), Math.round(3 + Math.sin(a / 40 * 6.283) * 2.7), 1, 1); });
    cv('zee', 5, 5, c => { c.fillStyle = '#ffffff'; for (const [x, y, w] of [[0, 0, 5], [3, 1, 1], [2, 2, 1], [1, 3, 1], [0, 4, 5]]) c.fillRect(x, y, w, 1); });
    for (let k = 0; k < 3; k++) cv('puddle' + k, 40, 18, c => { const q = [[18, 9, 15, 6, 27, 11, 9, 4], [20, 9, 17, 5, 12, 6, 9, 4], [19, 8, 12, 5, 24, 11, 12, 5]][k]; const on = (x, y, g) => [[0, 1, 2, 3], [4, 5, 6, 7]].some(([a, b, r, h]) => ((x - q[a]) / (q[r] + g)) ** 2 + ((y - q[b]) / (q[h] + g * .6)) ** 2 < 1); for (let y = 0; y < 18; y++) for (let x = 0; x < 40; x++) if (on(x, y, 1)) { c.fillStyle = !on(x, y, 0) ? '#5f7a52' : on(x, y + 2, -1) ? (x + y * 3) % 11 < 2 ? '#cfe6f0' : '#9cc4d6' : '#7aa6bd'; c.fillRect(x, y, 1, 1); } });
    cv('bow', 620, 320, c => { const C = ['255,120,120', '255,178,102', '255,236,130', '140,224,140', '120,190,255', '176,150,255']; C.forEach((q, k) => { for (let w = 0; w < 9; w++) { c.strokeStyle = `rgba(${q},${.5 - Math.abs(w - 4) * .07})`; c.lineWidth = 1.4; c.beginPath(); c.ellipse(310, 318, 300 - k * 8 - w, 300 - k * 8 - w, 0, Math.PI, 0); c.stroke(); } }); const g = c.createLinearGradient(0, 0, 0, 320); c.globalCompositeOperation = 'destination-in'; g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.55, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 620, 320); });
    cv('px', 1, 1, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1); }); cv('white', 4, 4, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); });
    cv('puff', 8, 8, c => { c.fillStyle = '#e9dfd0'; c.fillRect(2, 1, 4, 6); c.fillRect(1, 2, 6, 4); });
    cv('glow', 256, 256, c => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,190,100,.85)'); g.addColorStop(.35, 'rgba(255,160,70,.38)'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
    cv('seaTile', 256, 128, c => GROUND.seaTile(c, 256, 128)); cv('glint', 224, 144, c => GROUND.glint(c, 224, 144)); cv('cloud', 480, 256, c => GROUND.clouds(c, 480, 256)); cv('light', 160, 160, () => {});
    for (const k of ['light', 'cloud', 'glow']) T.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR);
    for (const [k, [a, b, len]] of Object.entries(SHADE)) cv('shade-' + k, a * 2 + len + 2, (b || a / 2) * 2 + 2, c => { const h = b || a / 2; c.fillStyle = '#14263a'; for (let y = 0; y < h * 2 + 2; y++) for (let x = 0; x < a * 2 + len + 2; x++) { const v = (y + .5 - h - 1) / h, u = x + .5 - a - 1, q = Math.max(0, Math.min(len, u)), e = (u - q) / a; if (b ? e * e + v * v < 1 : Math.abs(e) + Math.abs(v) < 1) c.fillRect(x, y, 1, 1); } });
  }
  drawGround() {
    this.lands = {}; this.foams = [[], [], []]; this.soil = {}; this.frost = {}; this.drawIsle('home');
  }
  drawIsle(isle) {
    const T = this.textures; { const g = this.lands[isle] = new GROUND.Ground(this.sim, isle), get = k => T.exists(k + isle) ? T.get(k + isle) : T.createCanvas(k + isle, g.W, g.H), tex = get('ground');
      g.paint(tex.context); tex.refresh(); [[1, 1.6, .22], [6, 1.5, .40], [12, 1.4, .54]].forEach((q, k) => { const f = get('foam' + k); g.foam(f.context, ...q); f.refresh(); this.foams[k].push(this.add.image(g.X, g.Y, 'foam' + k + isle).setOrigin(0).setDepth(-8.1e4)); }); this.soil[isle] = this.add.image(g.X, g.Y, 'ground' + isle).setOrigin(0).setDepth(-8e4); }
  }
  // ---------- 계절: 눈밭, 단풍, 내리는 눈 ----------
  seasons(dt, now, mx, my) {
    const sim = this.sim, s = this.season = sim.season(), a = this.snowed = sim.snow(), x = sim.yday() % SEA.SLEN + ((sim.hour + 18) % 24) / 24; this.turned = s === 'autumn' ? Math.min(1, x / 1.6) : 0;
    if (a > 0 || s === 'autumn' && sim.seasonDay() === SEA.SLEN) { const T = this.textures; for (const q in this.lands) { let F = this.frost[q]; const g = this.lands[q]; if (!F) { if (T.exists('frost' + q)) T.remove('frost' + q); F = this.frost[q] = { tex: T.createCanvas('frost' + q, g.W, g.H), y: 0 }; } if (F.y < g.H) { g.frost(F.tex.context, 0, F.y, g.W, F.y + 40); F.y += 40; if (F.y >= g.H) { F.tex.refresh(); F.img = this.add.image(g.X, g.Y, 'frost' + q).setOrigin(0).setDepth(-7.9e4).setAlpha(0); } break; } } }        // 한 번에 조금씩 칠해서 끊기지 않아요
    for (const q in this.frost) if (this.frost[q].img) this.frost[q].img.setAlpha(a).setVisible(a > 0);
    const mix = (c, t) => [16, 8, 0].reduce((n, h) => n | Math.round(255 + (((c >> h) & 255) - 255) * t) << h, 0); for (const q in this.soil) this.soil[q].setTint(mix(0xffdf9e, this.turned)); this.sea.setTint(mix(0xc9d6e2, a)); this.chill = a;
    const fall = s === 'winter' ? Math.min(1, a * 3) * (.55 + .45 * Math.sin(x * 5 + 1.2)) : 0; this.falls.forEach((f, k) => { f.setVisible(fall > .02).setAlpha(fall * (k ? .95 : .8)); f.setPosition(mx, my); const z = k + 1, w = Math.sin(now / 2600 + k) * 9; f.tilePositionX = (mx + now / (k ? 55 : 90) + w) / z; f.tilePositionY = (my - now / (k ? 24 : 38)) / z; });
    if ((this.turned > .3 || s === 'spring' && a < .3) && !this.paused && Math.random() < dt * 5) { const L = [...this.spr.values()], q = L[Math.floor(Math.random() * L.length)]; if (q && q.o.kind === 'tree' && (s === 'autumn' || q.look === 1)) { this.drift.particleTint = s === 'autumn' ? [0xe58a37, 0xf0bf45, 0xc9602c][q.look] : 0xf7bcce; this.drift.emitParticleAt(q.x + (Math.random() - .5) * 22, q.y - 26 - Math.random() * 14, 1); } }
  }
  // ---------- 비: 빗줄기, 웅덩이, 튀는 물방울, 비 갠 저녁의 무지개 ----------
  drawRain(dt, now, mx, my) {
    const sim = this.sim, r = sim.rain(); this.soaked = Phaser.Math.Clamp((this.soaked || 0) + (this.paused ? 0 : dt * this.speed) * (r > .3 ? .05 : -.014), 0, 1); this.haze.setVisible(r > .03).setPosition(mx, my).setAlpha(r * .2); this.pours.forEach((f, k) => { f.setVisible(r > .03).setAlpha(r * (k ? .95 : .8)); if (r <= .03) return; f.setPosition(mx, my); const z = k + 1; f.tilePositionX = (mx + now / (k ? 7 : 11)) / z; f.tilePositionY = (my - now / (k ? 1.7 : 2.4)) / z; });
    if (this.soaked > .02 && !this.pudS) { const h = sim.home(), L = []; for (let i = h[0] - 15; i < h[0] + 16; i++) for (let j = h[1] - 15; j < h[1] + 16; j++) { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5; if (q - Math.floor(q) < .06 && sim.ground(i, j) === GRASS && !sim.at(i, j) && L.length < 38) L.push([i, j]); } this.pudS = L.map(([i, j], k) => { const [x, y] = toW(i, j), q = this.add.image(x, y, 'puddle' + k % 3).setDepth(-7.7e4); q.at = [i, j]; return q; }); }
    if (this.pudS) { for (const q of this.pudS) q.setVisible(this.soaked > .02 && !sim.at(...q.at)).setAlpha(Math.min(.85, this.soaked * 1.2)).setScale(.55 + this.soaked * .45); if (this.soaked <= 0) { for (const q of this.pudS) q.destroy(); this.pudS = null; } }
    if (r > .2 && !this.paused) { const cam = this.cameras.main, w = cam.width / cam.zoom, h = cam.height / cam.zoom; for (let n = Math.min(26, dt * r * w * h / 620); n > 0; n--) if (n >= 1 || Math.random() < n) { const x = mx + (Math.random() - .5) * w, y = my + (Math.random() - .5) * h; this.rings.emitParticleAt(x, y, 1); if (Math.random() < .6) this.splat.emitParticleAt(x, y, 2); } if (this.pudS) for (const q of this.pudS) if (q.visible && Math.random() < dt * 5) this.rings.emitParticleAt(q.x + (Math.random() - .5) * 20, q.y + (Math.random() - .5) * 7, 1); }
    const b = sim.bow(); this.bow.setVisible(b > .02); if (b > .02) { const cam = this.cameras.main, w = cam.width / cam.zoom, h = cam.height / cam.zoom, z = Math.max(w * .8, 300) / 620; this.bow.setOrigin(.5, 0).setScale(z).setPosition(mx + w * .06, my - h / 2 + 44 / cam.zoom).setAlpha(b * .62); }
  }
  // 원두막: 마루(s) → 사람과 상 → 지붕 차례로 겹쳐요. 사람이 앉으면 지붕이 옅어져서 안이 보여요
  drawArbor(s, o) {
    const sim = this.sim, t = this.time.now, k = o.hp / BUILD.arbor.beats; s.setFrame(!o.done ? k < .4 ? 0 : 1 : 2); s.setDepth(s.baseY - 31); if (!o.done) return; if (this.table3 && !sim.people.some(p => p.st === 'lounge' && p.mat === o.id)) this.table3 = null;
    if (!s.top) { const A = APP.art.arbortop; s.top = this.add.image(s.x, s.baseY, 'arbortop', 0).setOrigin(A.ax / A.w, A.ay / A.h); s.top.o = { id: o.id }; const B = APP.art.rest; s.set = [0, 1, 2, 3].map(() => this.add.image(0, 0, 'rest', 0).setOrigin(B.ax / B.w, B.ay / B.h).setVisible(false)); s.more = [s.top, ...s.set]; s.top.alpha = 1; }
    const sit = sim.people.some(p => p.st === 'lounge' && p.mat === o.id && this.onDeck(p)), near = !sit && [...this.ppl.values()].some(q => q.visible && Math.abs(q.x - s.x) < 46 && q.y < s.baseY + 8 && q.y > s.baseY - 58); if (sit) this.table3 = [s.x, s.baseY]; s.top.setPosition(s.x, s.y).setDepth(s.baseY + 20).setAlpha(Phaser.Math.Linear(s.top.alpha, sit ? .13 : near ? .5 : 1, .1)); this.wear(s.top, 'arbortop');
    const q = sim.treat, on = !!q && q.day === sim.day && q.kind !== 'none' && !sim.night && (q.t >= 0 || q.need.some(x => x.in)) && (q.t !== -2 || sim.hour < 17.4), show = (n, fr, dx, dy, dz = 0, rim = 0) => s.set[n].setVisible(true).setFrame(fr).setPosition(s.x + dx, s.baseY + dy - 8 - dz).setDepth(s.baseY + 2 + dy * .1 + rim); for (const z of s.set) z.setVisible(false); if (!on) return;
    const L = q.kind === 'jeon' ? SEA.JEON : SEA.PUNCH, T = q.t === -2 ? 99 : Math.max(0, q.t), eat = Phaser.Math.Clamp((T - L.eat - 3) / (L.end - L.eat - 4), 0, 1);
    if (q.kind === 'jeon') { const n = Math.floor(T / SEA.PAN), u = T % SEA.PAN, cook = q.t >= 0 && n < SEA.JEON.pans, air = cook && u >= 5 && u < 5.9, done = Math.min(SEA.JEON.pans, cook ? n + (u > SEA.PAN - .5 ? 1 : 0) : q.t === -1 ? 0 : SEA.JEON.pans);
      show(0, !cook || air || u < .4 || u > SEA.PAN - .5 ? 0 : u < 1.6 ? 1 : u < 5 ? 2 : 3, 0, 2); if (air) { const z = (u - 5) / .9; show(3, z < .35 ? 16 : z < .6 ? 17 : 18, 0, 2, 6 + Math.sin(z * 3.14) * 24, .5); } show(1, q.t === -1 || !done ? 4 : eat <= 0 ? 4 + done : eat < .45 ? 5 : eat < .92 ? 7 : 8, -17, 11); if (cook && u > .4 && !this.paused && Math.random() < .12) this.puff.emitParticleAt(s.x + (Math.random() - .5) * 12, s.baseY - 14, 1); }
    else if (q.kind === 'punch') show(0, q.t === -1 ? 11 : eat < .5 ? 9 : eat < .95 ? 10 : 11, 0, 2); else show(0, q.t === -1 ? 4 : eat < .9 ? 19 : 8, 0, 2);
    if (q.sip) { const pour = q.t >= L.eat - 2.4 && q.t < L.eat; show(2, pour ? 13 : 12, pour ? -4 + Math.sin(t / 300) * 2 : 1, 15, pour ? 9 : 0); }
  }
  onDeck(p) { const a = this.sim.arbor(); return !!a && p.i > a.i - .55 && p.j > a.j - .55 && p.i < a.i + 2.55 && p.j < a.j + 2.55; }
  drawCrab(s, o) {                              // 게: 옆으로 쪼르르 갔다가, 서서 집게를 들어요
    const t = this.time.now / 1000 + o.id * 1.7, c = t % 7, run = c < 1.4 || c > 3.5 && c < 4.9, x = c < 1.4 ? c / 1.4 : c < 3.5 ? 1 : c < 4.9 ? 1 - (c - 3.5) / 1.4 : 0, held = this.sim.crewOf(o).some(p => p.st === 'work'); s.setFrame(held ? 2 : run ? Math.floor(t * 11) % 2 : c > 2 && c < 2.9 || c > 5.6 && c < 6.3 ? 2 : 0); const [a, b] = this.center(o); s.x = a + (held ? Math.sin(t * 40) * .8 : (x - .5) * 15); if (s.shade) s.shade.x = s.x - 7; s.y = s.baseY + (x - .5) * 2; s.setDepth(b + 1);
  }
  drawMud(s, o) {                               // 조개: 모래 구멍에서 물을 찍 뿜어요. 낙지: 구멍에서 머리를 내밀고 다리를 흔들어요
    const t = this.time.now / 1000 + o.id * 1.3, held = this.sim.crewOf(o).some(p => p.st === 'work'), clam = o.kind === 'clam', c = t % (clam ? 5 : 8); s.setFrame(held ? 3 : clam ? (c < .28 ? 1 : c < .6 ? 2 : 0) : c < 2.2 ? 0 : 1 + Math.floor(t * 2.6) % 2); s.x = this.center(o)[0] + (held ? Math.sin(t * 36) * .8 : 0);
  }
  wear(s, key) {                                // 지금 입을 옷. 나무마다 조금씩 다른 때에 갈아입어요
    const o = s.o, r = (o.id * 37 % 97) / 97 * .8 + .1, H = DRESS.has, q = this.snowed > r && H._w.has(key) ? '_w' : this.turned > r && H._a.has(key) ? '_a' : this.season === 'spring' && H._p.has(key) ? '_p' : ''; if (q !== (s.coat || '')) { s.coat = q; s.setTexture(key + q, s.frame.name); }
  }
  retile(i, j) { const q = SEA.isleAt(i, j); if (this.lands[q]) this.lands[q].retile(this.textures.get('ground' + q).context, i, j, this.frost[q] && this.frost[q].tex.context); this._dirty = true; }

  // ---------- 물건과 사람 ----------
  center(o) { return toW(o.i + (o.w - 1) / 2, o.j + (o.w - 1) / 2); }
  sheetOf(o) { return { lost1: 'vfront', lost2: 'vfront', lost3: 'vfront', dock: 'pier', field: 'crop', wheat: 'crop', grape: 'crop', fowl: 'hen' }[o.kind] || o.kind; }
  addObj(o) {
    const [x, y] = this.center(o), key = this.sheetOf(o), S = APP.art[key], n = { tree: 3, pine: 3, bigpine: 2, rock: 3, pebble: 3, bush: 2, reed: 3, lily: 3, copper: 2, rubble: 2, bed: 3 }[o.kind] || 1, s = this.add.image(x, y, key, 0).setOrigin(S.ax / S.w, S.ay / S.h); s.look = (o.id * 7 + o.i * 3 + o.j) % n; if (n > 1) s.setFrame(o.kind === 'bush' ? s.look * 2 : s.look);
    s.baseY = y + ({ tree: 3, pine: 3, bigpine: 3, store: 2, hut: 1, forge: 1, oven: 1, brewery: 1, dairy: 1, loom: 1, fold: 1, cote: 1, mill: 1, arbor: 1, crab: 2, clam: 2, octo: 2, fire: 3, lost1: 3, lost2: 3, lost3: 3, reed: 3, well: 3, hay: 3, nest: 2, field: 3, lamp: 3 }[o.kind] || 1); s.y = s.baseY; s.setDepth(o.kind === 'field' || o.kind === 'stump' || o.kind === 'yard' || o.kind === 'bridge' || o.kind === 'bed' || o.kind === 'lily' || o.kind === 'nest' ? y - 6 : y + (o.w > 1 ? 4 : 1)); s.o = o; this.spr.set(o.id, s);
    if (SEA.HERD[o.kind] || o.kind === 'ranch') s.setDepth(y - 12); const D = SHADE[o.kind]; if (D) s.shade = this.add.image(x - D[0] * (D[1] && o.w === 1 ? .55 : 1) - 1, y + 2 - (D[1] || D[0] / 2) - 1 + ({ hut: -1, forge: -1, oven: -1, brewery: -1, dairy: -1, loom: -1, fold: -1, store: -1, mill: -1, arbor: -1, stall: -1, wreck: -5 }[o.kind] || 0), 'shade-' + o.kind).setOrigin(0).setDepth(-7.5e4);
    return s;
  }
  dropObj(o) {
    const s = this.spr.get(o.id); if (!s) return; this.spr.delete(o.id); const g = this.glows.get(o.id); if (g) { g.destroy(); this.glows.delete(o.id); } if (s.sails) s.sails.destroy(); if (s.shade) s.shade.destroy(); if (s.pile) s.pile.destroy(); if (s.more) for (const q of s.more) q.destroy();
    if (/tree|pine/.test(o.kind)) { this.leaf.explode(16, s.x, s.y - 28); s.setDepth(s.depth + 1); this.tweens.add({ targets: s, angle: 86, duration: 520, ease: 'Quad.easeIn', onComplete: () => { this.puff.explode(6, s.x + 20, s.y); this.tweens.add({ targets: s, alpha: 0, duration: 260, onComplete: () => s.destroy() }); } }); }
    else this.tweens.add({ targets: s, alpha: 0, scaleX: .7, scaleY: .7, duration: 180, onComplete: () => s.destroy() });
  }
  addPerson(p) { const S = APP.art.pfront, s = this.add.image(0, 0, 'pfront', 0).setOrigin(S.ax / S.w, S.ay / S.h), sh = this.add.ellipse(0, 0, 13, 5, 0x1a2430, .28); s.p = p; s.sh = sh; this.ppl.set(p.id, s); return s; }
  drawPerson(s, dt) {
    const p = s.p, me = p.look < 0, bed = !!p.inside; if (bed && s.scarf) s.scarf.setVisible(false); if (s.knits) for (const q of s.knits) q.setVisible(false); s.setVisible(!bed); s.sh.setVisible(!bed); if (s.bowl) s.bowl.setVisible(false); if (s.leaf) s.leaf.setVisible(false); if (bed) { if (s.load) for (const q of s.load) q.setVisible(false); return; }
    if (s.scarf) s.scarf.setVisible(false); if (p.st === 'aboard') return this.drawAboard(s); if (s.cup) s.cup.setVisible(false);
    let [x, y] = toW(p.i, p.j), key = p.front ? 'front' : 'back', fr = 0, five = null; const bk = p.front ? 0 : -1;
    if (p.moving) fr = 1 + Math.floor(this.sim.t * 7 + p.id) % 2;
    else if (p.st === 'work' && p.job) { const { o, what } = p.job, [tx, ty] = this.center(o), k = o.w > 1 ? .14 : what === 'fish' || what === 'angle' ? 0 : .34, q = Phaser.Math.Clamp(p.t / p.beat, 0, .999); x += (tx - x) * k; y += (ty - y) * k;
      if (what === 'chop') five = 'chop'; else if (what === 'mine' && o.kind === 'rock') five = 'mine'; else if (what === 'angle') { five = 'fish'; fr = p.beats % 5 === 4 ? 3 : Math.floor(this.sim.t * 1.1 + p.id) % 3; } else if (what === 'fish') { five = 'fish'; fr = p.beats % 6 === 5 ? 3 : Math.floor(this.sim.t * 1.5) % 3; } else if (what === 'build' && o.kind === 'field') { if (me) five = 'till'; else fr = (q > .5 ? 11 : 12) + bk; } else if (what === 'build' || what === 'bunk' || what === 'forge') five = 'build'; else fr = (q > .5 ? 7 : 8) + bk;
      if (five && what !== 'fish' && what !== 'angle') fr = chopFr(q); }
    else if (p.st === 'eat' || p.st === 'picnic') { p.front = true; key = 'front'; fr = Math.floor(this.sim.t * 3 + p.id) % 2 ? 6 : 0; }
    else if (p.st === 'sleep') { key = 'front'; fr = 7; }
    const rest = !p.moving && (p.st === 'lounge' && p.mat ? this.sim.ease(p) : p.st === 'play' ? p.hob : ''), deck = (p.st === 'lounge' || p.squeeze) && this.onDeck(p) ? 8 : 0, T = this.sim.t + p.id * .7; if (rest) { p.front = true; key = 'front'; fr = rest === 'cook' ? 7 + Math.floor(T * 2.4) % 2 : rest === 'eat' ? (Math.floor(T * 2.2) % 3 ? 0 : 6) : rest === 'drink' ? 6 : rest === 'nap' ? 7 : rest === 'shell' ? (T % 5 < 2.6 ? 7 : 8) : 0; if (rest === 'skip') { p.front = false; key = 'back'; if (T % 2.6 < .5) { five = 'chop'; fr = chopFr(T % 2.6 / .5 * .99); } } }
    const tex = five ? (me ? 'p' : 'v') + five + (p.front ? '' : 'b') : (me ? 'p' : 'v') + key, S = APP.art[tex], idx = me ? fr : p.look * (five ? 5 : p.front || key === 'front' ? 13 : 12) + fr;
    const sat = p.st === 'picnic' && !p.moving || p.st === 'lounge' && !!rest && rest !== 'cook' || rest === 'sky' || rest === 'carve' || rest === 'flute'; if (deck) { s.lift = Phaser.Math.Linear(s.lift || 0, deck, .2); } else if (s.lift > .1) s.lift *= .7; else s.lift = 0; const gy = y; y -= s.lift; if (sat) s.setCrop(0, 0, S.w, S.ay - 4); else if (s.sat) s.setCrop(); s.sat = sat;
    s.setTexture(tex, idx).setPosition(x, y + (sat ? 7 : 3)).setFlipX(p.dir < 0).setOrigin(p.dir < 0 ? 1 - S.ax / S.w : S.ax / S.w, S.ay / S.h).setDepth(gy + 2); s.sh.setPosition(x, y + 3).setDepth(deck ? gy - 24 : gy - 4).setVisible(!sat); if (rest || p.moving && p.st !== 'aboard') this.atRest(s, p, rest, x, y, gy);
    { const on = p.scarf && (this.season === 'winter' || this.season === 'autumn') && p.front && p.st !== 'sleep'; if (on && !s.scarf) { const A = APP.art.scarf; s.scarf = this.add.image(0, 0, 'scarf', me ? 0 : 1 + p.look).setOrigin(A.ax / A.w, A.ay / A.h); } if (s.scarf) { s.scarf.setVisible(!!on); if (on) s.scarf.setFlipX(p.dir < 0).setPosition(x + (five ? p.dir : 0), y - 8 - (fr === 1 && p.moving ? 1 : 0) + (sat ? 4 : 0)).setDepth(y + 2.05); } }
    if ((p.sweater || p.hat) && (this.season === 'winter' || this.season === 'autumn') && p.st !== 'sleep') {        // 스웨터와 털모자
      if (!s.knits) s.knits = ['sweater', 'woolhat'].map(q => this.add.image(0, 0, q, me ? 0 : 1 + p.look).setOrigin(APP.art[q].ax / APP.art[q].w, APP.art[q].ay / APP.art[q].h)); const bob = (fr === 1 && p.moving ? 1 : 0) - (sat ? 4 : rest === 'cook' ? 2 : 0), dx = five ? p.dir : 0; s.knits[0].setVisible(!!p.sweater && p.front).setPosition(x + dx, y - 6 - bob).setDepth(y + 2.04); s.knits[1].setVisible(!!p.hat).setFlipX(p.dir < 0).setPosition(x + dx, y - (me || p.look === 2 ? 14 : 15) - bob).setDepth(y + 2.06);
    }
    s.setTint(p.hungry ? 0xd8d0ff : p.cold ? 0xb9d6ff : 0xffffff);
    // 나르는 짐: 앞을 보면 두 팔에 안고, 뒤를 보면 몸에 가려져요
    const c = p.carry, show = !!c && !(p.st === 'work' && p.job && p.job.what !== 'store'); if (show && !s.load) s.load = [0, 1].map(() => this.add.image(0, 0, 'items', 0));
    if (s.load) s.load.forEach((q, k) => { q.setVisible(show && k < (c.n > 2 && c.k !== 'food' ? 2 : 1)); if (q.visible && (c.k === 'kid' || c.k === 'ewe')) q.setTexture(c.k === 'kid' ? 'goat' : 'sheep', 0).setScale(.62).setFlipX(p.dir < 0).setPosition(x + p.dir * 3, y - 7).setDepth(y + (p.front ? 2.2 : 1.8)).setAlpha(s.alpha); else if (q.visible) q.setScale(1).setFlipX(false).setTexture(['wegg', 'live', 'fowl', 'straw', 'cheese', 'gmeat', 'wool', 'quilt', 'scarf', 'sweater', 'hat', 'copper', 'wheat', 'flour', 'egg', 'milk', 'juice', 'beer', 'grape', 'gjuice', 'crab', 'clam', 'octo', 'mak'].includes(c.k) ? 'tools' : 'items', c.k === 'food' ? { fish: 1, carrot: 10, berry: 5 }[c.s] || 14 : { log: 0, stone: 3, copper: 2, wheat: 3, flour: 14, wegg: 19, live: 20, fowl: 20, straw: 21, cheese: 15, gmeat: 16, wool: 17, quilt: 18, scarf: 18, sweater: 18, hat: 18, egg: 4, milk: 5, juice: 6, crab: 22, clam: 24, octo: 25, mak: 23, beer: 10, grape: 11, gjuice: 12, wine: 12, chicken: 11, grill: 2, bread: 9 }[c.k]).setPosition(x + p.dir * 2, y - 6 - k * 5 - (p.moving ? Math.floor(this.sim.t * 7 + p.id) % 2 : 0)).setDepth(y + 2 + (p.front ? .2 + k * .1 : -.2 - k * .1)).setAlpha(s.alpha); });
  }
  // 쉬는 모습에 따르는 것들: 막걸리 사발, 피리와 음표, 깎는 나무, 잠든 숨소리, 비 맞을 때 쓰는 연잎
  atRest(s, p, rest, x, y, gy) {
    const d = p.dir < 0 ? -1 : 1, prop = (k, tex, fr) => { if (!s[k]) { const A = APP.art[tex]; s[k] = this.add.image(0, 0, tex, 0).setOrigin(A.ax / A.w, A.ay / A.h); } return s[k].setVisible(true).setFrame(fr); }, q = this.sim.treat, t = this.sim.t + p.id * .9;
    if (rest && p.st === 'lounge' && q && q.day === this.sim.day && q.t >= 0) { const L = q.kind === 'jeon' ? SEA.JEON : SEA.PUNCH, cup = q.sip || q.kind === 'punch'; if (cup && rest !== 'cook' && q.t > L.eat - 1.6) { const up = rest === 'toast' ? 9 : rest === 'drink' ? 5 + Math.sin(t * 2) : 0; prop('bowl', 'rest', q.kind === 'punch' ? 20 : q.sip === 'mak' ? 14 : 15).setPosition(x + d * (up ? 5 : 9), y + 6 - up).setDepth(gy + 2.3); } }
    if (rest === 'carve') prop('bowl', 'hobby', 1).setPosition(x + d * 4 + Math.sin(t * 6) * .6, y + 2).setDepth(gy + 2.3); else if (rest === 'flute') { prop('bowl', 'hobby', 2).setPosition(x + d * 6, y - 3).setDepth(gy + 2.3); if (!this.paused && Math.random() < .018) this.hums.emitParticleAt(x + d * 10, y - 12, 1); } else if (rest === 'shell') prop('bowl', 'hobby', 0).setPosition(x + d * 11, y + 4).setDepth(gy + 2.3); else if (rest === 'nap' && !this.paused && Math.random() < .012) this.zees.emitParticleAt(x + 6, y - 12, 1);
    if (p.moving && !this.onDeck(p) && this.sim.rain() > .3 && SEA.isleAt(p.i, p.j) === 'home') prop('leaf', 'hobby', 3).setPosition(x, y - (p.look < 0 ? 11 : 13) - Math.floor(this.sim.t * 7 + p.id) % 2).setDepth(gy + 2.5);
  }
  skim(p, see) { const [x0, y0] = toW(p.i, p.j), [x1, y1] = toW(...see), d = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / d, dy = (y1 - y0) / d; const st = this.add.image(x0, y0 - 10, 'px').setScale(2).setTint(0x8b95a5).setDepth(7e4); let n = 0; const hop = () => { const r = 26 + n * 17 - n * n * 1.6; this.tweens.add({ targets: st, x: x0 + dx * r, y: y0 + dy * r, duration: 250 - n * 15, onComplete: () => { this.rings.emitParticleAt(st.x, st.y, 1); this.wake.emitParticleAt(st.x, st.y, 2); APP.sound.near('skip', st.x, st.y); if (++n < 5) hop(); else st.destroy(); } }); }; hop(); }      // 물수제비: 통, 통, 통, 통, 통
  shipAt(f) { const w = this.shipWas && this.shipWas.get(f.id), k = Math.min(1, this.acc / .05); const [i, j] = w && Math.hypot(w[0] - f.i, w[1] - f.j) < 2 ? [w[0] + (f.i - w[0]) * k, w[1] + (f.j - w[1]) * k] : [f.i, f.j], L = this.sim.lie(f) || [0, 0]; return toW(i + L[0], j + L[1]); }        // 규칙은 1초에 20번 움직여서, 그 사이를 이어요
  // 화면이 저절로 움직이는 길은 모두 여기를 지나요. 「화면 고정」이면 가만히 있어요
  lead(x, y) { if (!APP.still) this.goSee(x, y); }
  chase(T) { if (!APP.still) this.follow = T || true; }
  chased() { const s = this.sim; return !this.follow ? null : this.follow === true ? s.trip || s.angling : s.trips().includes(this.follow) ? this.follow : null; }
  drawAboard(s) {                               // 배 위: 배마다 앉는 자리가 달라요
    const p = s.p, sim = this.sim, T = sim.tripOf(p), f = sim.shipOf(T), q = f && this.spr.get(f.id); if (!q) return; const k = Math.max(0, T ? T.crew.indexOf(p.id) : 0), me = p.look < 0, S = APP.art.pfront, sail = T && T.phase === 'sail', yacht = f.kind === 'yacht', row = sail && !yacht && k < 2, flip = q.left ? -1 : 1, L = SEATS[f.kind], [u, v] = L[k % L.length], dx = u * flip, dy = v;
    const put = (tex, fr, left, A) => { s.setVisible(true).setTexture(tex, fr).setFlipX(left).setPosition(q.x + dx, q.y + dy).setDepth(q.depth + .2 + (dy + 20) * .01).setOrigin(left ? 1 - A.ax / A.w : A.ax / A.w, A.ay / A.h).setTint(0xffffff); s.sh.setVisible(false); if (s.load) for (const o of s.load) o.setVisible(false); };
    if (T && T.phase === 'angle' && (yacht ? k !== 2 && k !== 3 : k < 3)) { const f5 = T.t % 4 > 3.2 && Math.floor(T.t / 4) % T.crew.length === k ? 3 : Math.floor(this.time.now / 700 + k) % 3; put(me ? 'pfish' : 'vfish', (me ? 0 : p.look * 5) + f5, yacht ? (k < 4) !== (flip < 0) : k % 2 === 1, APP.art.pfish); }        // 먼바다에서 낚싯대를 드리워요
    else { const hi = T && T.wave !== undefined && sim.t - T.wave < 4.5, eat = hi || T && T.phase === 'feast' && T.t > 5, fr = hi ? Math.floor(this.time.now / 210 + k) % 2 * 6 : row ? [0, 5][Math.floor(this.time.now / 520 + k) % 2] : eat && Math.floor(this.time.now / 420 + k * 1.7) % 4 === 0 ? 6 : 0; put(me ? 'pfront' : 'vfront', (me ? 0 : p.look * 13) + fr, yacht ? (k % 2 === 1) !== (flip < 0) : !!q.left, S); }
    const cup = T && T.phase === 'feast'; if (cup && !s.cup) s.cup = this.add.image(0, 0, 'mug', 0); if (s.cup) { s.cup.setVisible(!!cup); if (cup) { const up = T.t > 1.5 && T.t < 4.5 ? Math.min(1, (T.t - 1.5) * 2) : Math.floor(this.time.now / 900 + k * 2.3) % 4 === 0 ? .55 : 0; s.cup.setFrame(MUG[T.sip] || 0).setPosition(s.x + (s.flipX ? -8 : 8), s.y - 8 - up * 9).setDepth(s.depth + .005); } }
  }
  drawShip(s, o) {
    const sim = this.sim, B = BUILD[o.kind], T = sim.trips().find(T => sim.shipOf(T) === o), sail = !!T && T.phase === 'sail', out = !!T && o.sailing, t = this.time.now, k = o.done ? 1 : o.hp / B.beats, raft = o.kind === 'raft', aboard = !!T && sim.people.some(p => p.st === 'aboard' && T.crew.includes(p.id)); let [x, y] = this.shipAt(o);
    if (!o.done && !raft) { if (!s.land) { const q = sim.sides(o).find(([a, b]) => Math.abs(a - o.i) + Math.abs(b - o.j) === 1 && sim.ground(a, b) !== WATER); s.land = q ? [q[0] - o.i, q[1] - o.j] : [0, 0]; } const e = o.kind === 'yacht' ? 0 : .5 * (1 - Phaser.Math.Clamp((k - SEA.PUSH) / (1 - SEA.PUSH), 0, 1)); x += (s.land[0] - s.land[1]) * 16 * e; y += (s.land[0] + s.land[1]) * 8 * e; if (k > SEA.PUSH && !this.paused && Math.random() < .2) this.wake.emitParticleAt(x + (Math.random() - .5) * 40, y + 8, 1); }        // 바닷가에 걸쳐 놓고 만든 다음 밀어 넣어요
    s.setFrame(raft ? (!o.done ? 0 : sail ? 2 : 1) : o.kind === 'boat' ? (o.done ? 2 : k < .4 ? 0 : k < .75 ? 1 : 2) : !o.done ? 0 : sail || T && T.phase === 'feast' ? 2 : 1);
    s.setPosition(x + (s.shake > 0 ? Math.sin(s.shake * 70) : 0), y + 1 + (o.done ? Math.sin(t / 620 + o.id) * (sail ? 1.5 : .8) : 0)); s.setAngle(sail ? Math.sin(t / 900) * 1.4 : 0); s.setDepth(y + (sail || out ? 1 : -2)); s.setAlpha(!o.done && !o.paid ? .6 : 1); { const v = sail ? T.dir[0] - T.dir[1] : 0; if (Math.abs(v) > .25) s.left = v < 0; } s.setFlipX(!!s.left);        // 똑바로 오르내릴 때는 보던 쪽을 그대로 봐요
    if (!raft) { if (!s.rim) { s.rim = this.add.image(0, 0, o.kind, 3).setOrigin(s.originX, s.originY); s.more = [s.rim]; } const on = o.done && aboard; s.rim.setVisible(on); if (on) s.rim.setFrame(o.kind === 'yacht' ? 3 : sail ? 4 + Math.floor(t / 520) % 2 : 3).setPosition(s.x, s.y).setFlipX(!!s.left).setAngle(s.angle).setDepth(s.depth + .6); }
    { const n = o.cargo && o.cargo.kid || 0; if (n && !s.goats) { s.goats = [0, 1].map(k => this.add.image(0, 0, 'goat', 0).setScale(.8)); (s.more = s.more || []).push(...s.goats); } if (s.goats) s.goats.forEach((q, k) => q.setVisible(k < n).setFlipX(!!s.left).setFrame(Math.floor(t / 900 + k) % 4 === 0 ? 2 : 0).setPosition(s.x + (s.left ? -1 : 1) * (k ? -6 : 7), s.y - (raft ? 9 : 12) + k * 5).setDepth(s.depth + .35 + k * .05)); }        // 배에 탄 염소
    { const c = T && o.cargo || {}, L = [...Array(Math.min(3, (c.fowl || 0) + (c.live || 0)))].map(() => 20).concat([...Array(Math.min(3, Math.ceil(((c.straw || 0) + (o.feed && o.feed.straw || 0)) / 8)))].map(() => 21)); if (L.length && !s.hold) { s.hold = [0, 1, 2].map(() => this.add.image(0, 0, 'tools', 20)); (s.more = s.more || []).push(...s.hold); } if (s.hold) s.hold.forEach((q, n) => { q.setVisible(n < L.length); if (n < L.length) q.setFrame(L[n]).setPosition(s.x + (s.left ? -1 : 1) * (8 - n * 9), s.y - (raft ? 8 : 12) + n * 3).setDepth(s.depth + .36 + n * .01); }); }        // 바구니에 담은 닭과 밀짚
    { const c = T && o.cargo || {}, L = c.ewe ? Array(Math.min(5, c.ewe)).fill('sheep') : c.dog ? ['collie'] : []; if (L.length && !s.wool) { s.wool = [0, 1, 2, 3, 4].map(() => this.add.image(0, 0, 'sheep', 0)); (s.more = s.more || []).push(...s.wool); } if (s.wool) s.wool.forEach((q, n) => { q.setVisible(n < L.length); if (n < L.length) q.setTexture(L[n], L[n] === 'collie' ? 6 + Math.floor(t / 150) % 2 : 0).setScale(L[n] === 'collie' ? 1 : .74).setFlipX(!!s.left).setPosition(s.x + (s.left ? -1 : 1) * (14 - n * 7), s.y - (raft ? 9 : 12) + n % 2 * 5).setDepth(s.depth + .37 + n % 2 * .05 + n * .001); }); }        // 배에 탄 양 떼와 개
    { const on = !!T && T.phase === 'feast'; if (on && !s.meal) { s.meal = [0, 1, 2].map(() => this.add.image(0, 0, 'dish', 0)); s.more.push(...s.meal); } if (s.meal) s.meal.forEach((q, n) => q.setVisible(on && T.t < 21).setFrame(n === 1 ? MEAL.fish : MEAL[T && T.dish] || 0).setPosition(s.x + (s.left ? -1 : 1) * (9 + n * 5), s.y - 16 + n * 2).setDepth(s.depth + .5)); }        // 선실 지붕이 밥상이에요
    if (sail && Math.random() < (T.fast ? .9 : o.kind === 'yacht' ? .6 : .35)) this.wake.emitParticleAt(x - (T.dir[0] - T.dir[1]) * 17 + (Math.random() - .5) * 16, y - (T.dir[0] + T.dir[1]) * 8 + 6 + Math.random() * 6, 1);
  }
  drawObj(s) {
    const o = s.o, sim = this.sim, B = BUILD[o.kind], dark = this.dark;
    if (s.shake > 0) { s.shake -= this.game.loop.delta / 1000; s.x = this.center(o)[0] + (s.shake > 0 ? Math.sin(s.shake * 70) * 1 : 0); }
    if (s.shade) s.shade.setVisible(!B || o.done).setAlpha(.24 - dark * .15);
    if (!SEA.isShip(o)) this.wear(s, this.sheetOf(o)); if (/tree|pine/.test(o.kind)) { s.setAngle(Math.sin(this.time.now / 1300 + o.i * .7 + o.j * .4) * .7); this.fade(s, o); }
    else if (o.kind === 'bush') s.setFrame(s.look * 2 + (o.ripe ? 1 : 0));
    else if (o.kind === 'hut') { s.setFrame(o.done ? (dark > .35 ? 4 : 3) : Math.min(2, Math.floor(o.hp / B.beats * 3))); this.fade(s, o); }
    else if (o.kind === 'forge') { const hot = o.done && !!o.make && !!o.beat; s.setFrame(o.done ? (hot ? 3 : 2) : o.hp / B.beats < .4 ? 0 : 1); if (hot && !this.paused && Math.random() < .05) this.puff.emitParticleAt(s.x + 4, s.baseY - 62, 1); this.fade(s, o); }
    else if (o.kind === 'oven') { const c = sim.craft(o), k = c ? c.k : 0; s.setFrame(!o.done ? (o.hp / B.beats < .4 ? 0 : 1) : k === 0 ? 2 : k <= 2 ? 4 : k === 4 ? 5 : k === 5 ? 6 : 3); if (k > 0 && !this.paused && Math.random() < .07) this.puff.emitParticleAt(s.x + 1, s.baseY - 50, 1); this.fade(s, o); }
    else if (o.kind === 'dairy') { const c = sim.craft(o), k = c ? c.k : 0; s.setFrame(!o.done ? (o.hp / B.beats < .4 ? 0 : 1) : k === 1 || k === 2 ? 3 : o.casks && o.casks.length ? 4 : 2); if ((k === 1 || k === 2) && !this.paused && Math.random() < .08) this.puff.emitParticleAt(s.x + 1, s.baseY - 56, 1); this.fade(s, o); }
    else if (o.kind === 'fold') { s.setFrame(o.done ? 2 : o.hp / B.beats < .4 ? 0 : 1); if (o.done) this.fade(s, o); }
    else if (o.kind === 'cote') { const k = o.hp / B.beats, shut = o.done && dark > .45 && sim.leaPh !== 'call' && !(sim.ewes || []).some(e => e.m !== 'in'); s.setFrame(!o.done ? k < .25 ? 0 : 1 : shut ? 3 : 2); if (o.done) this.fade(s, o); }
    else if (o.kind === 'arbor') this.drawArbor(s, o); else if (o.kind === 'crab') this.drawCrab(s, o); else if (o.kind === 'clam' || o.kind === 'octo') this.drawMud(s, o);
    else if (o.kind === 'goat' || o.kind === 'fowl') this.drawBeast(s, o);
    else if (o.kind === 'reed') { s.tallness = s.tallness || .82 + (o.id * 53 % 29) / 100; s.setScale(1, (.3 + .7 * sim.reedUp(o)) * s.tallness); { const up = this.peek.some(([x, y]) => Math.abs(x - s.x) < 20 && y < s.baseY - 3 && y > s.baseY - 40); s.setAlpha(s.alpha + ((up ? .38 : 1) - s.alpha) * .08); } s.setAngle(Math.sin(this.time.now / 1100 + o.i * .8 + o.j * .5) * 1.6); if (o.wet) s.setDepth(s.baseY - 5); }
    else if (o.kind === 'well') s.setFrame(o.done ? 1 : 0); else if (o.kind === 'hay') { const n = o.n || 0; s.setFrame(n > 24 ? 3 : n > 12 ? 2 : n > 2 ? 1 : 0); } else if (o.kind === 'nest') s.setFrame(Math.min(4, o.n || 0)); else if (o.kind === 'lily') { s.y = s.baseY + 1 + Math.sin(this.time.now / 1400 + o.id) * .6; s.setVisible(this.snowed < .5); }
    else if (o.kind === 'brewery') { const c = sim.craft(o), k = c ? c.k : 0; const boil = k === 2 && c.r !== 'wine'; s.setFrame(!o.done ? (o.hp / B.beats < .4 ? 0 : 1) : boil ? 3 : o.casks && o.casks.length ? 4 : 2); if (boil && !this.paused && Math.random() < .12) this.puff.emitParticleAt(s.x - 10, s.baseY - 22, 1); this.fade(s, o); }
    else if (o.kind === 'store') { s.setFrame(o.done ? 1 : 0); if (o.done) this.fade(s, o); }
    else if (o.kind === 'mill') { const k = o.hp / B.beats; s.setFrame(o.done ? 3 : k < .06 ? 0 : k < .5 ? 1 : 2); if (o.done) { if (!s.sails) { const S = APP.art.sails; s.sails = this.add.image(s.x - 1, s.baseY - 60, 'sails', 0).setOrigin(S.ax / S.w, S.ay / S.h).setDepth(s.depth + 1); } s.turn = (s.turn || 0) + this.game.loop.delta * sim.wind() / 8; s.sails.setFrame(Math.floor(s.turn / 230) % 4); s.sails.y = s.y - 60; this.fade(s, o); s.sails.setAlpha(s.alpha); } }
    else if (SEA.HERD[o.kind]) this.drawPen(s, o); else if (o.kind === 'ranch') this.drawRanch(s, o);
    else if (o.kind === 'loom') { const c = sim.craft(o); s.setFrame(!o.done ? (o.hp / B.beats < .4 ? 0 : 1) : c && c.k ? 3 : 2); this.fade(s, o); }
    else if (o.kind === 'yard') { const r = sim.res, n = (v, ...L) => L.filter(q => v >= q).length; s.setFrame(n(r.log, 1, 8, 20) * 9 + n(r.stone, 1, 8) * 3 + n(r.food, 1, 14)); }
    else if (o.kind === 'fence') { const f = (a, b) => { const q = sim.at(o.i + a, o.j + b); return !!q && q.kind === 'fence'; }; s.setFrame((f(1, 0) ? 1 : 0) + (f(-1, 0) ? 2 : 0) + (f(0, 1) ? 4 : 0) + (f(0, -1) ? 8 : 0)); }
    else if (o.kind === 'stall') this.fade(s, o);
    else if (o.kind === 'fire') { s.setFrame(o.done ? 1 + Math.floor(this.time.now / 130) % 4 : 0); this.woodpile(s, o); }
    else if (o.kind === 'snowman') s.setFrame(o.done ? 2 + o.id % 2 : o.hp > B.beats / 2 ? 1 : 0);
    else if (o.kind === 'lamp') { s.setFrame(o.done && dark > .25 ? 1 : 0); s.setAlpha(o.done ? 1 : .5); }
    else if (o.kind === 'dock') { s.setFrame(o.done ? 1 : 0); }
    else if (o.kind === 'net') { s.setFrame(!o.done ? 0 : o.haul ? 3 : o.set ? 2 : 1); s.y = s.baseY + (o.set || o.haul ? Math.sin(this.time.now / 900 + o.id) * .6 : 0); }
    else if (o.kind === 'field') { s.setVisible(!!o.done && (!!o.ripe || this.snowed < .6)); s.setFrame(o.crop === 'grape' ? (o.ripe ? 8 : o.grow > SEA.growOf(o) * .4 ? 7 : 0) : o.crop === 'wheat' ? (o.ripe ? 5 : o.grow > SEA.GROW * .5 ? 4 : 0) : o.ripe ? 2 : o.grow > SEA.GROW * .5 ? 1 : 0); }
    else if (o.kind === 'bridge') { const f = (o.way === 'j' ? 2 : 0) + (o.done ? 1 : 0); s.setFrame(f); if (!s.more) s.more = o.cells.slice(1).map(([i, j]) => { const [x, y] = toW(i, j); return this.add.image(x, y + 1, 'bridge', f).setOrigin(s.originX, s.originY).setDepth(y - 6); }); for (const q of s.more) q.setFrame(f).setAlpha(o.paid || o.done ? 1 : .6); }
    else if (SEA.isShip(o)) this.drawShip(s, o);
    else if (o.kind === 'lost1' || o.kind === 'lost2' || o.kind === 'lost3') s.setFrame(FOLK[o.kind].look * 13 + (Math.floor(this.time.now / 420) % 2 ? 3 : 0));
    if (B && !o.done && !o.paid && o.kind !== 'field' && o.kind !== 'lamp') s.setAlpha(.6); else if (o.kind === 'fire' || o.kind === 'dock' || o.kind === 'net' || SEA.isShip(o) || o.kind === 'bridge' || B && (B.deco || SEA.HERD[o.kind] || o.kind === 'ranch')) s.setAlpha(1); else if (o.kind === 'hut' || o.kind === 'forge' || SEA.STEPS[o.kind] || o.kind === 'mill' || o.kind === 'store') { if (!o.done) s.setAlpha(1); }
    if ((o.kind === 'fire' || o.kind === 'lamp') && o.done) { let g = this.glows.get(o.id); if (!g) { g = this.add.image(s.x, s.y - (o.kind === 'fire' ? 6 : 20), 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(9.3e4); this.glows.set(o.id, g); } const f = 1 + Math.sin(this.time.now / 110 + o.id) * .03; g.setScale((o.kind === 'fire' ? 1 : .55) * f).setAlpha((.1 + dark * .14) * (o.kind === 'fire') + dark * .06 * (o.kind === 'lamp')); }
  }
  // 우리: 뒷울타리와 집(s) → 여물통과 짐승 → 앞울타리 차례로 겹쳐요. 짐승은 앞마당을 돌아다니다 먹이를 먹고, 밤에는 집에 들어가요
  // 버릇: 다음에 무엇을 할지. 갈 곳을 돌려주거나, 제자리에서 쉬거나(rest), 지붕에 올라가요(up)
  habit(b, q, L, go) {
    b.rest = b.up = 0; const h = q && q.h, r = Math.random(); if (h === 'tail' && L.length > 1 && r < .85) { const m = L[(b.id + 1) % L.length]; b.wait = .5; return [SEA.clamp(m.u - .42, -1.05, 1.05), SEA.clamp(m.v + .12, -.2, .95)]; } if ((h === 'nap' || h === 'brood') && r < .62) { b.rest = 1; b.eat = false; b.wait = 7 + Math.random() * 7; return null; } if (h === 'climb' && r < .45) { b.up = 1; b.eat = false; b.wait = 7 + Math.random() * 5; return null; } return go();
  }
  // 고양이와 쥐
  drawBeast(s, o) {                             // 풀어 키우는 염소와 닭: 하는 몸짓(act)마다 모습이 달라요
    const sim = this.sim, t = this.time.now, u = o.u === undefined ? 1 : o.u, hen = o.kind === 'fowl', big = sim.grown(o), go = u < 1, act = go ? 'walk' : o.act, f = o.face || [1, 0], c = o.c || 0, host = o.on && sim.obj.find(q => q.id === o.on), roof = (o.up || o.perch && act === 'roost' || o.perch && act === 'crow') && sim.fold(); let [x, y] = toW((host || o).fi + ((host || o).i - (host || o).fi) * (host ? host.u : u), (host || o).fj + ((host || o).j - (host || o).fj) * (host ? host.u : u)), key, fr, lift = 0, dx = 0;
    if (f[0] !== f[1]) s.setFlipX(f[0] - f[1] < 0); const dir = s.flipX ? -1 : 1, step = Math.floor(t / (hen ? 130 : 210) + o.id) % 2, peck = n => Math.floor(t / n + o.id) % 3 > 0;
    if (!hen) { const lie = act === 'rest' ? 0 : act === 'sleep' || act === 'doze' ? 1 : -1; if (lie >= 0) { key = 'goatlie'; fr = c * 2 + lie; } else { key = 'goat'; fr = c * 3 + (go ? step : ['graze', 'hay', 'drink'].includes(act) && peck(380) || act === 'butt' ? 2 : 0); } if (act === 'hop') { lift = Math.abs(Math.sin(t / 170 + o.id)) * 9; if (Math.floor(t / 1100 + o.id) % 2) s.setFlipX(!s.flipX); } if (act === 'nurse') { dx = dir * 4 + Math.sin(t / 130) * .7; fr = c * 3; } if (act === 'butt') dx = dir * (5 + Math.max(0, Math.sin(t / 340)) * 4); }
    else if (!big) { key = 'chick'; fr = go ? step : act === 'peck' && peck(210) ? 2 : 0; }
    else if (o.cock) { key = 'rooster'; fr = go ? step : act === 'crow' ? (Math.floor(t / 620) % 3 ? 4 : 0) : ['roost', 'rest', 'sleep', 'dust'].includes(act) ? 3 : ['peck', 'drink'].includes(act) && peck(240) ? 2 : 0; }
    else { const sit = ['rest', 'lay', 'brood', 'ride'].includes(act) ? 0 : ['roost', 'sleep'].includes(act) ? 1 : act === 'dust' ? 2 : -1; if (sit >= 0) { key = 'hensit'; fr = c * 3 + sit; if (act === 'dust') dx = Math.sin(t / 60) * 1.2; } else { key = 'hen'; fr = c * 3 + (go ? step : ['peck', 'drink'].includes(act) && peck(240) ? 2 : 0); } }
    if (act === 'dust' && !this.paused && Math.random() < .09) this.puff.emitParticleAt(x + (Math.random() - .5) * 12, y + 1, 1);
    const A = APP.art[key], z = hen ? 1 : big ? .95 : .62; s.baseY = y + 3; s.setTexture(key, fr).setOrigin(s.flipX ? 1 - A.ax / A.w : A.ax / A.w, A.ay / A.h).setScale(z).setPosition(x + dx, s.baseY - lift).setDepth(y + 1 + (o.id % 9) * .01);
    if (host && !go) s.setPosition(x - (s.flipX ? -1 : 1) * 3, y - (host.act === 'rest' || host.act === 'doze' ? 6 : 10)).setDepth(y + 1.2); else if (roof) { const [a, b] = this.center(roof), k = o.perch ? (o.perch - 1) % 6 - 2.5 : 0, row = o.perch > 6 ? 1 : 0; o.up ? s.setPosition(a + 3, b - 23).setDepth(b + 30) : s.setPosition(a + k * 6 - row * 9, b - 24 + k * 3 + row * 8).setDepth(b + 29 + k * .1 + row); }
  }
  drawPets() {
    const sim = this.sim, c = sim.cat, t = this.time.now; if (c && !this.catS) this.catS = this.add.image(0, 0, 'cat', 0); if (this.catS) { const q = this.catS, on = !!c && !c.inn; q.setVisible(on); if (on) { const A = APP.art.cat, [x, y] = toW(c.i, c.j), sx = c.dir[0] - c.dir[1], go = c.path.length > 0; if (Math.abs(sx) > .1) q.setFlipX(sx < 0); const fr = go ? 1 + Math.floor(t / (c.then === 'hunt' ? 90 : 150)) % 2 : c.st === 'nap' ? 3 + (Math.floor(t / 900) % 2) : c.st === 'groom' ? Math.floor(t / 420) % 3 ? 5 : 0 : c.st === 'hunt' ? Math.floor(t / 300) % 3 ? 6 : 0 : 0; q.setFrame(fr).setOrigin(q.flipX ? 1 - A.ax / A.w : A.ax / A.w, A.ay / A.h).setPosition(x, y + 2 - (c.st === 'hunt' && !go ? Math.abs(Math.sin(t / 190)) * 3 : 0)).setDepth(y + 1.5); } }
    const L = sim.ratSpots(); this.ratS = this.ratS || []; while (this.ratS.length < L.length) this.ratS.push(this.add.image(0, 0, 'rat', 0).setOrigin(.5, .8)); this.ratS.forEach((q, k) => { const r = L[k]; q.setVisible(!!r); if (!r) return; const [x, y] = toW(r.i, r.j); q.setFrame(r.go ? Math.floor(t / 80) % 2 : 0).setFlipX(r.dir[0] - r.dir[1] < 0).setPosition(x, y + 1).setDepth(y + 1); });
  }
  // ---------- 양 떼와 보더콜리 ----------
  // 뱃놀이: 갈대섬에 편 돗자리, 배 곁에서 뛰는 돌고래, 놀라 날아오르는 갈매기
  drawTour(dt) {
    const s = this.sim, T = s.trip, on = !!T && T.party && T.phase === 'picnic' && T.laid; if (on && !this.mat) { const A = APP.art.picnic; this.mat = this.add.image(0, 0, 'picnic', 0).setOrigin(A.ax / A.w, A.ay / A.h); } if (this.mat) { this.mat.setVisible(!!on); if (on) { const [x, y] = toW(...T.mat); this.mat.setPosition(x, y).setDepth(y - 7).setFrame(!T.ate ? 0 : Math.min(3, Math.floor(T.t / 6.5))); } }
    if (!T || !T.party || T.phase !== 'sail' || this.paused) return; this.leapIn = (this.leapIn === undefined ? 3 : this.leapIn) - dt; if (this.leapIn > 0) return; this.leapIn = 2.4 + Math.random() * 3; const f = s.shipOf(T), d = T.dir, l = Math.hypot(...d) || 1, k = Math.random() < .5 ? 1 : -1, a = f.i + d[0] / l * 2 - d[1] / l * 3 * k, b = f.j + d[1] / l * 2 + d[0] / l * 3 * k; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) if (s.ground(Math.round(a + x), Math.round(b + y)) !== WATER) return; for (let n = 0; n < 2; n++) this.time.delayedCall(n * 260, () => this.leap(a + n * .9 * d[1] / l, b - n * .9 * d[0] / l, d[0] / l, d[1] / l));
  }
  leap(i, j, u, v) {
    const [x, y] = toW(i, j), [x2, y2] = toW(i + u * 3.4, j + v * 3.4), q = this.add.image(x, y, 'dolphin').setDepth(y + 4), o = { u: 0 }, left = x2 < x, splash = (a, b) => { for (let k = 0; k < 9; k++) this.wake.emitParticleAt(a + (Math.random() - .5) * 18, b + (Math.random() - .5) * 7, 1); }; q.setFlipX(left); splash(x, y); this.tweens.add({ targets: o, u: 1, duration: 1050, onUpdate: () => { const t = o.u; q.setPosition(x + (x2 - x) * t, y + (y2 - y) * t - 4 * t * (1 - t) * 26 + 4).setAngle((t - .5) * 84 * (left ? -1 : 1)).setDepth(y + (y2 - y) * t + 4).setAlpha(Math.min(1, t * 7, (1 - t) * 7)); }, onComplete: () => { splash(x2, y2); q.destroy(); } });
  }
  flock(x, y, n) { for (let k = 0; k < n; k++) { const q = this.add.image(x + (Math.random() - .5) * 120, y + (Math.random() - .5) * 60, 'gull', 0).setDepth(9e4), d = Math.random() < .5 ? -1 : 1; this.tweens.add({ targets: q, x: q.x + d * (120 + Math.random() * 160), y: q.y - 110 - Math.random() * 120, alpha: { from: 1, to: 0, ease: 'Expo.easeIn' }, duration: 3400 + Math.random() * 1800, delay: k * 120, onUpdate: () => q.setFrame(Math.floor(this.time.now / 130 + k) % 2), onComplete: () => q.destroy() }); } }
  drawLea(dt) {
    this.drawTour(dt);
    const sim = this.sim, E = sim.ewes || [], t = this.time.now, P = this.flockS = this.flockS || new Map(), k = Math.min(1, dt * 14), put = (q, x, y, key, A, flip) => q.setOrigin(flip ? 1 - A.ax / A.w : A.ax / A.w, A.ay / A.h).setFlipX(flip).setPosition(x, y + 2).setDepth(y + 1), SH = APP.art.sheep, seen = new Set(), cam = this.cameras.main.worldView;
    for (const e of E) {
      if (e.m === 'in') continue; seen.add(e.id); const [tx, ty] = toW(e.x, e.y); let q = P.get(e.id); if (!q) { q = this.add.image(0, 0, 'sheep', 0); q.px = tx; q.py = ty; q.sh = this.add.image(0, 0, 'shade-bush').setOrigin(.42, .5).setDepth(-7.4e4).setAlpha(.2); P.set(e.id, q); }
      if (Math.hypot(tx - q.px, ty - q.py) > 40) { q.px = tx; q.py = ty; } q.px += (tx - q.px) * k; q.py += (ty - q.py) * k; const on = q.px > cam.x - 30 && q.px < cam.right + 30 && q.py > cam.y - 20 && q.py < cam.bottom + 40; q.setVisible(on); q.sh.setVisible(on); if (!on) continue;
      const big = sim.grownE(e), go = e.m === 'walk' || e.m === 'run' || e.m === 'hop' || e.out > 0, sx = e.dx - e.dy; if (Math.abs(sx) > .25) q.left = sx < 0; const fr = go ? Math.floor(t / (e.m === 'run' ? 110 : 210) + e.id) % 2 : e.m === 'graze' && Math.floor(t / 430 + e.id * 1.3) % 4 ? 2 : 0, low = e.m === 'rest' || e.m === 'sleep', z = (big ? 1 : .62) * (.86 + .14 * e.w), lift = e.m === 'hop' ? Math.abs(Math.sin(t / 150 + e.id)) * 6 : e.m === 'run' ? Math.abs(Math.sin(t / 95 + e.id)) * 1.6 : 0;
      q.setFrame(e.c * 6 + (e.w < .4 && big ? 3 : 0) + fr).setScale(z, z * (low ? .78 : 1)); put(q, q.px, q.py - lift, 'sheep', SH, !!q.left); q.setDepth(q.py + 1 + e.id % 9 * .01); q.sh.setPosition(q.px, q.py + 1).setScale(z * .8);
    }
    for (const [id, q] of P) if (!seen.has(id)) { q.sh.destroy(); q.destroy(); P.delete(id); }
    const d = sim.dog, A = APP.art.collie; if (d && !this.dogS) { this.dogS = this.add.image(0, 0, 'collie', 0); this.dogS.sh = this.add.image(0, 0, 'shade-bush').setOrigin(.42, .5).setDepth(-7.4e4).setAlpha(.2).setScale(.9); const [x, y] = toW(d.x, d.y); this.dogS.px = x; this.dogS.py = y; }
    if (this.dogS) { const q = this.dogS; q.setVisible(!!d); q.sh.setVisible(!!d); if (d) { const [tx, ty] = toW(d.x, d.y); if (Math.hypot(tx - q.px, ty - q.py) > 60) { q.px = tx; q.py = ty; } q.px += (tx - q.px) * k; q.py += (ty - q.py) * k; const sx = d.dx - d.dy; if (Math.abs(sx) > .2) q.left = sx < 0; const wag = Math.floor(t / 130) % 2, fr = d.hi > 0 || d.m === 'greet' ? 6 + wag : d.m === 'run' ? 3 + Math.floor(t / 95) % 2 : d.m === 'trot' ? 1 + Math.floor(t / 140) % 2 : d.m === 'watch' || d.m === 'crouch' ? 5 : d.m === 'nap' ? 8 : 6 + (Math.floor(t / 2600) % 3 ? 0 : wag); q.setFrame(fr); put(q, q.px, q.py - (d.m === 'run' ? Math.abs(Math.sin(t / 95)) * 2 : 0), 'collie', A, !!q.left); q.sh.setPosition(q.px, q.py + 1); } }
    // 털 깎는 사람 곁의 양과, 문 앞에 쌓인 양털
    const C = sim.cote(), L = C ? sim.people.filter(p => p.st === 'work' && p.job && p.job.what === 'clip') : []; this.clipS = this.clipS || []; while (this.clipS.length < L.length) this.clipS.push(this.add.image(0, 0, 'sheep', 0)); this.clipS.forEach((q, n) => { const p = L[n]; q.setVisible(!!p); if (!p) return; const [x, y] = toW(p.i, p.j), f = n % 2 === 1; q.setFrame((p.id + Math.floor(sim.t / 3)) % 3 * 6 + (p.beats >= 4 ? 3 : 0)); put(q, x + (f ? -13 : 13), y + 4, 'sheep', SH, !f); if (!this.paused && Math.random() < .12) this.puff.emitParticleAt(x + (f ? -10 : 10), y - 3, 1); });
    const n = C ? Math.min(8, Math.ceil((C.wool || 0) / 30)) : 0; this.baleS = this.baleS || []; while (this.baleS.length < n) this.baleS.push(this.add.image(0, 0, 'tools', 17).setScale(1.15)); this.baleS.forEach((q, m) => { q.setVisible(m < n); if (m < n) { const [x, y] = toW(C.i + C.w + .1, C.j + .3 + m % 4 * .42 - Math.floor(m / 4) * .1); q.setPosition(x, y - 3 - Math.floor(m / 4) * 7).setDepth(y + .5 + m * .01); } });
  }
  leaAt(px, py) { const d = this.sim.dog, r = Math.max(15, 7 * this.zoom), hit = (q, e) => { if (!q || !q.visible) return 1e9; const [x, y] = this.toScreen(q.px, q.py - 7); return Math.hypot(px - x, py - y); }; if (d && hit(this.dogS) < r * 1.2) return d; let b = null, bd = r; for (const e of this.sim.ewes || []) { if (e.m === 'in') continue; const l = hit(this.flockS && this.flockS.get(e.id)); if (l < bd) { bd = l; b = e; } } return b; }
  catAt(px, py) { const c = this.sim.cat; if (!c || c.inn) return null; const [x, y] = this.toScreen(...toW(c.i, c.j)), r = Math.max(16, 7 * this.zoom); return Math.abs(px - x) < r && py > y - r * 1.7 && py < y + r * .5 ? c : null; }
  drawPen(s, o) {
    s.setFrame(o.done ? 1 : 0); if (!o.done) return; const H = SEA.HERD[o.kind], [cx, cy] = this.center(o), hen = o.kind === 'coop', key = hen ? 'hen' : 'goat', A = APP.art[key], put = (q, u, v) => { const x = cx + (u - v) * 16, y = cy + (u + v) * 8; q.setPosition(x, y).setDepth(cy - 11.9 + (y - cy + 24) * .012); };
    if (!s.more) { const f = this.add.image(cx, s.y, o.kind, 2).setOrigin(s.originX, s.originY).setDepth(cy + 12), t = this.add.image(0, 0, 'trough', 0).setOrigin(.5, 11 / 18), g = this.add.image(0, 0, 'tools', hen ? 4 : 5).setOrigin(.5, .8); put(t, -.25, 1.02); put(g, .95, -.35); s.herd = Array.from({ length: H.n }, (_, k) => ({ q: this.add.image(0, 0, key, 0).setOrigin(A.ax / A.w, A.ay / A.h), u: k * .7 - .7, v: .3 + k * .2, to: null, wait: k * .8, eat: false, id: k })); s.parts = { f, t, g }; s.more = [f, t, g, ...s.herd.map(b => b.q)]; }
    if (hen) { const want = H.n + (o.extra || 0) + (o.young ? 3 : 0); while (s.herd.length < want) { const k = s.herd.length, b = { q: this.add.image(0, 0, key, 0).setOrigin(A.ax / A.w, A.ay / A.h), u: k % 3 * .6 - .6, v: .2 + k % 2 * .3, to: null, wait: k * .5, eat: false, id: k }; s.herd.push(b); s.more.push(b.q); } while (s.herd.length > want) { const b = s.herd.pop(); s.more.splice(s.more.indexOf(b.q), 1); b.q.destroy(); } s.herd.forEach((b, k) => { const small = o.young && k >= want - 3; b.q.setScale(small ? .6 : 1).setTint(small ? 0xffe27a : 0xffffff); }); }        // 늘어난 닭과 병아리
    const { f, t, g } = s.parts, coat = s.coat || ''; if (f.coat !== coat) { f.coat = coat; f.setTexture(o.kind + coat, 2); } t.setFrame(!o.feed ? 0 : (o.feed < 10 ? 1 : 2) + (o.meal === 'wheat' ? 2 : 0)); g.setVisible((o.out || 0) > 0); const home = this.dark > .7, dt = this.paused || APP.ui.modal ? 0 : Math.min(.1, this.game.loop.delta / 1000) * Math.min(2, this.speed);
    const kin = o.herd || [], mom = hen && sim_hen(this.sim, o); for (const b of s.herd) { const me = b.id < H.n ? kin[b.id] : null, early = me && me.h === 'shy' && this.dark > .22; if (!home && !early) b.in = false; b.q.setVisible(!home && !b.in); if (home || b.in) continue; if (early) { b.rest = b.up = 0; b.to = [-.55, .02]; if (Math.hypot(b.u + .55, b.v - .02) < .06) { b.in = true; continue; } } let fr = 0;
      if (b.to) { const du = b.to[0] - b.u, dv = b.to[1] - b.v, d = Math.hypot(du, dv), st = dt * (hen ? .55 : .42); if (d <= st || d < .02) { b.to = null; b.wait = 1 + Math.random() * 3.5; b.eat = b.food || hen && Math.random() < .6; } else { b.u += du / d * st; b.v += dv / d * st; if (Math.abs(du - dv) > .05) b.q.setFlipX(du - dv < 0); fr = Math.floor(this.time.now / (hen ? 130 : 210) + b.id) % 2; } }
      else { if (b.eat && Math.floor(this.time.now / 380 + b.id) % 3) fr = 2; if ((b.wait -= dt) <= 0) b.to = this.habit(b, me, s.herd, () => { b.food = o.feed > 0 && Math.random() < (me && me.h === 'glut' ? .95 : .45); return b.food ? [-.25 + (b.id % H.n - (H.n - 1) / 2) * .62, .68] : [Math.random() * 2.1 - 1.05, Math.random() * .85 + .05]; }); }
      b.q.setFrame((me || mom || { c: 0 }).c * 3 + fr).setOrigin(b.q.flipX ? 1 - A.ax / A.w : A.ax / A.w, A.ay / A.h); put(b.q, b.u, b.v); if (b.up) b.q.setPosition(cx + 7, cy - 37).setDepth(cy - 11); else if (hen ? !(o.young && b.id >= H.n) : true) b.q.setScale(1, b.rest ? .8 : 1); }
  }
  // 양 목장: 양마다 털이 자란 만큼 북슬북슬해요. 깎는 사람이 있으면 그 양은 얌전히 서 있어요
  drawRanch(s, o) {
    s.setFrame(o.done ? 1 : 0); if (!o.done) return; const A = APP.art.sheep, [cx, cy] = this.center(o), L = o.wools || [], dt = this.paused || APP.ui.modal ? 0 : Math.min(.1, this.game.loop.delta / 1000) * Math.min(2, this.speed), home = this.dark > .7, busy = this.sim.crewOf(o).length > 0; if (!s.more) { const f = this.add.image(cx, s.y, 'ranch', 2).setOrigin(s.originX, s.originY).setDepth(cy + 12); s.parts = { f }; s.herd = []; s.more = [f]; }
    const coat = s.coat || ''; if (s.parts.f.coat !== coat) { s.parts.f.coat = coat; s.parts.f.setTexture('ranch' + coat, 2); } while (s.herd.length < L.length) { const k = s.herd.length, b = { q: this.add.image(0, 0, 'sheep', 0), u: k % 3 * .75 - .7, v: .25 + (k % 2) * .4, wait: k * .9, id: k }; s.herd.push(b); s.more.push(b.q); }
    s.herd.forEach((b, k) => { b.q.setVisible(!home && k < L.length); if (home) return; const me = (o.herd || [])[k], early = me && me.h === 'shy' && this.dark > .22; if (!early) b.in = false; if (b.in) { b.q.setVisible(false); return; } if (early) { b.rest = 0; b.to = [-.5, .0]; if (Math.hypot(b.u + .5, b.v) < .06) { b.in = true; return; } } let fr = 0; if (b.to) { const du = b.to[0] - b.u, dv = b.to[1] - b.v, d = Math.hypot(du, dv), st = dt * .34; if (d <= st || d < .02) { b.to = null; b.wait = 1.5 + Math.random() * 4; b.eat = Math.random() < .7; } else { b.u += du / d * st; b.v += dv / d * st; if (Math.abs(du - dv) > .05) b.q.setFlipX(du - dv < 0); fr = Math.floor(this.time.now / 240 + b.id) % 2; } } else { if (b.eat && Math.floor(this.time.now / 420 + b.id) % 4) fr = 2; if (!busy && (b.wait -= dt) <= 0) b.to = this.habit(b, me, s.herd, () => [Math.random() * 2.2 - 1.1, Math.random() * 1.3 - .25]); }
      const w = L[k] || 0, x = cx + (b.u - b.v) * 16, y = cy + (b.u + b.v) * 8; b.q.setFrame((me ? me.c * 6 : 0) + (w < 2 ? 3 : 0) + fr).setOrigin(b.q.flipX ? 1 - A.ax / A.w : A.ax / A.w, A.ay / A.h).setScale(w < 2 ? .92 : .88 + w * .04, (w < 2 ? .92 : .88 + w * .04) * (b.rest ? .82 : 1)).setPosition(x, y).setDepth(cy - 11.9 + (y - cy + 30) * .01); });
  }
  woodpile(s, o) {                              // 장작더미: 모닥불 옆 빈 칸에 쌓인 만큼 보여요
    const n = o.wood ? Math.max(1, Math.min(6, Math.ceil(o.wood / (this.sim.woodNight() * SEA.SLEN) * 6))) : 0; if (!n) { if (s.pile) s.pile.setVisible(false); return; } if (!s.pile) { const S = APP.art.woodpile; s.pile = this.add.image(0, 0, 'woodpile', 0).setOrigin(S.ax / S.w, S.ay / S.h); }
    if (!s.side || !this.free(...s.side)) s.side = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([a, b]) => [o.i + a, o.j + b]).find(q => this.free(...q)) || [o.i - .5, o.j - .5]; const [x, y] = toW(...s.side); s.pile.setVisible(true).setFrame(n - 1).setPosition(x, y + 3).setDepth(y - 5);
  }
  free(i, j) { return i % 1 !== 0 || !this.sim.at(i, j) && this.sim.ground(i, j) !== WATER; }
  fade(s, o) { const z = this.table3; if (z && /tree|pine/.test(o.kind) && Math.abs(z[0] - s.x) < 44 + (HALF[o.kind] || 14) && s.baseY > z[1] - 6 && s.baseY - HGT[o.kind] < z[1] + 16) { s.setAlpha(Phaser.Math.Linear(s.alpha, .14, .15)); return; } let hide = false; if (!APP.ui.modal) for (const q of this.ppl.values()) if (q.visible && Math.abs(q.x - s.x) < (HALF[o.kind] || 14) - 2 && q.y < s.depth && q.y > s.y - HGT[o.kind]) hide = true; s.setAlpha(Phaser.Math.Linear(s.alpha, hide ? .5 : 1, .15)); }   // 뒤에 사람이 있으면 비쳐 보여요

  // ---------- 규칙에서 온 소식 ----------
  onEvent(e) {
    const s = e.o && this.spr.get(e.o.id), S = APP.sound;
    if (e.type === 'hit' && (e.what === 'forge' || e.what === 'smelt')) { const [x, y] = this.center(e.o); if (e.what === 'forge') { this.stars.explode(5, x + 2, y - 8); S.near('clang', x, y); } else { this.puff.explode(2, x + 4, y - 60); S.near('dig', x, y); } }
    else if (e.type === 'hit') { if (s) { s.shake = e.what === 'collect' ? 0 : .16; const n = 4; if (e.what === 'chop') { this.chips.explode(n, s.x, s.y - 8); if (Math.random() < .5) this.leaf.explode(2, s.x, s.y - 30); S.near('chop', s.x, s.y); } else if (e.what === 'mine') { this.grit.explode(n, s.x, s.y - 6); S.near('mine', s.x, s.y); } else if (e.what === 'build') { (e.o.kind === 'field' ? this.chips : e.o.kind === 'snowman' ? this.grit : this.puff).explode(2, s.x + (Math.random() - .5) * 22 * e.o.w, s.y - 4); S.near(e.o.kind === 'field' || e.o.kind === 'snowman' ? 'dig' : 'knock', s.x, s.y); } else if (e.what === 'pick' || e.what === 'reap') { this.leaf.explode(2, s.x, s.y - 6); S.near('pick', s.x, s.y); } } }
    else if (e.type === 'gone') this.dropObj(e.o);
    else if (e.type === 'cooked') { const [x, y] = this.center(e.o); this.puff.explode(5, x, y - (e.r === 'grill' ? 16 : 10)); S.near('get', x, y); }
    else if (e.type === 'fed') { const [x, y] = this.center(e.o); S.near('pick', x, y); }
    else if (e.type === 'stoke') { const [x, y] = this.center(e.o); S.near('knock', x, y); }
    else if (e.type === 'bite') { const [x, y] = this.center(e.f); for (let k = 0; k < 8; k++) this.wake.emitParticleAt(x + (e.p.id % 2 ? -1 : 1) * 20 + (Math.random() - .5) * 8, y + 6 + (Math.random() - .5) * 5, 1); S.near('pick', x, y); }
    else if (e.type === 'netset' || e.type === 'netup') { const [x, y] = this.center(e.o); for (let k = 0; k < 12; k++) this.wake.emitParticleAt(x + (Math.random() - .5) * 22, y + (Math.random() - .5) * 10, 1); S.near(e.type === 'netup' ? 'get' : 'put', x, y); }
    else if (e.type === 'lug' || e.type === 'brood') { const [x, y] = this.center(e.o); S.near('knock', x, y); }
    else if (e.type === 'bunk' || e.type === 'forged') { const [x, y] = this.center(e.o); this.stars.explode(24, x, y - 30); S.play('done'); }
    else if (e.type === 'role') { const [x, y] = this.center(e.o); this.stars.explode(16, x, y - 40); S.play('done'); }
    else if (e.type === 'razed') { const [x, y] = this.center(e.o); this.puff.explode(12 * e.o.w, x, y - 6); this.chips.explode(14, x, y - 14); S.play('put'); }
    else if (e.type === 'gain') { const [x, y] = this.center(e.o); APP.ui.fly(e.k, e.n, ...this.toScreen(x, y - 18)); S.near('get', x, y); }
    else if (e.type === 'placed' || e.type === 'regrow') { const n = this.addObj(e.o); n.setScale(.6); this.tweens.add({ targets: n, scaleX: 1, scaleY: 1, duration: 260, ease: 'Back.easeOut' }); if (e.type === 'placed') S.play('put'); }
    else if (e.type === 'built') { if (s) { if (e.o.kind === 'field') this.puff.explode(3, s.x, s.y); else { this.puff.explode(10 * e.o.w, s.x, s.y); this.stars.explode(e.o.w > 1 ? 26 : 12, s.x, s.y - HGT[e.o.kind] / 2); s.setScale(1, .8); this.tweens.add({ targets: s, scaleY: 1, duration: 420, ease: 'Elastic.easeOut' }); S.play('done'); if (e.o.kind === 'mill') this.cameras.main.shake(260, .004); } } }
    else if (e.type === 'nest' || e.type === 'shore') this.addObj(e.o); else if (e.type === 'crow') S.near('crow', ...this.center(e.o)); else if (e.type === 'sip') S.near('sip', ...this.center(e.o)); else if (e.type === 'ride' || e.type === 'wildegg') S.near('cluck', ...this.center(e.o)); else if (e.type === 'chicks' || e.type === 'fowlfree') S.play('join'); else if (e.type === 'foundegg' || e.type === 'basket') S.near('get', ...this.center(e.o || { i: e.p.i, j: e.p.j, w: 1 })); else if (e.type === 'haylaid') S.near('dig', ...this.center(e.o)); else if (e.type === 'kid') this.addObj(e.o); else if (e.type === 'kids' || e.type === 'freed' || e.type === 'shearday') S.play('join'); else if (e.type === 'shorn') { const [x, y] = this.center(e.o); this.puff.explode(9, x + (Math.random() - .5) * 20, y - 2); S.near('get', x, y); } else if (e.type === 'quilt' || e.type === 'scarf' || e.type === 'named') S.play('mark');
    else if (e.type === 'clipped') { const [x, y] = toW(e.p.i, e.p.j); this.puff.explode(12, x, y - 4); S.near('get', x, y); } else if (['herding', 'woof', 'greet', 'stray', 'dogcome'].includes(e.type)) { const d = this.sim.dog; if (d) S.near('woof', ...toW(d.x, d.y)); } else if (e.type === 'flockin' || e.type === 'lambs') S.play('join'); else if (e.type === 'letout') { const D = this.sim.doorway(); if (D) S.near('baa', ...toW(...D)); } else if (e.type === 'catcome') S.play('meow'); else if (e.type === 'purr' || e.type === 'ratgone') { const c = this.sim.cat, [x, y] = toW(c.i, c.j); this.stars.explode(8, x, y - 12); S.play(e.type === 'purr' ? 'purr' : 'meow'); } else if (e.type === 'milked' || e.type === 'brushed') { const [x, y] = this.center(e.o); this.stars.explode(e.type === 'brushed' ? 12 : 5, x, y - 16); S.near('get', x, y); }
    else if (e.type === 'refit') { if (s) { s.rim = null; this.dropObj(e.o); } this.addObj(e.o); S.play('put'); }
    else if (e.type === 'hob') { if (e.k === 'skip' && e.see) this.skim(e.p, e.see); else if (e.k === 'flute') S.near('flute', ...toW(e.p.i, e.p.j)); else if (e.k === 'carve') { const [x, y] = toW(e.p.i, e.p.j); this.chips.explode(3, x, y); } else if (e.k === 'shell') S.near('pick', ...toW(e.p.i, e.p.j)); }
    else if (e.type === 'jeon') { const [x, y] = this.center(e.o); if (e.k === 'toast') { S.near('clink', x, y); this.stars.explode(10, x, y - 24); } else { S.near(e.k === 'flip' ? 'flip' : e.k === 'plate' ? 'put' : 'dig', x, y); this.puff.explode(3, x, y - 14); } }
    else if (e.type === 'treat3') { const [x, y] = this.center(e.o); this.lead(x, y - 10); } else if (e.type === 'serve') S.near('put', ...this.center(e.o));
    else if (e.type === 'feast') { const [x, y] = this.center(e.f); this.stars.explode(26, x, y - 30); S.play('join'); }
    else if (e.type === 'ground') this.retile(e.i, e.j);
    else if (e.type === 'market') { const f = this.center(this.sim.ship()), q = this.sim.obj.find(o => o.kind === 'stall'), g = q ? this.center(q) : f; if (this.chased() === this.sim.trip || !this.follow) { this.follow = false; this.lead((f[0] + g[0]) / 2, (f[1] + g[1]) / 2 - 16); } S.play('goal'); }
    else if (e.type === 'pack' || e.type === 'load') S.play('tap');
    else if (e.type === 'dealt') { const [x, y] = this.center(e.f); this.stars.explode(20, x, y - 20); S.play('join'); }
    else if (e.type === 'picnic') { const T = this.sim.trip; if (this.chased() === T) this.lead(...toW(...T.mat)); S.play('join'); }
    else if (e.type === 'pass') { const q = { rock: SEA.ISLE_AT.rock, market: SEA.ISLE_AT.market, reed: SEA.LEA }[e.at], w = toW((q.i + e.f.i) / 2, (q.j + e.f.j) / 2); this.flock(...w, e.at === 'rock' ? 11 : 4); S.near('gull', ...w); }
    else if (e.type === 'treat') { const [x, y] = toW(e.d.x, e.d.y); this.stars.explode(14, x, y - 12); S.near('woof', x, y); }
    else if (e.type === 'cast') { const T = e.T; if (T.party ? !T.stage : !T.out || T.hand) this.chase(T); S.play('sail'); }
    else if (e.type === 'landed') { const [x, y] = this.center(e.f), mine = this.follow === true || this.follow === e.T; this.stars.explode(e.to === 'home' ? 30 : 14, x, y - 20); if (!e.out || mine) this.lead(x, y); if (mine) this.follow = false; S.play('join'); }
    else if (e.type === 'joined') { const q = this.addPerson(e.p), [x, y] = toW(e.p.i, e.p.j); this.drawPerson(q); this.stars.explode(24, x, y - 14); S.play('join'); }
    else if (e.type === 'goal') S.play('goal'); else if (e.type === 'marked') S.play('mark');
    APP.ui.onEvent(e);
  }

  // ---------- 카메라 ----------
  fitZoom() { return this.even(innerWidth < 600 ? 1.8 : innerWidth < 1000 ? 2 : 2.5); }
  even(z) { const d = APP.dpr; return z * d < 1 ? z : Math.round(z * d) / d; }        // 그림 한 점이 화면 점 여러 개와 딱 맞아야 또렷해요
  zoomTo(z, px, py) { const cam = this.cameras.main, d = APP.dpr; z = Phaser.Math.Clamp(z, .8, 5); let before; if (px !== undefined) before = this.toWorld(px, py); this.zoom = z; this.zoomAt = this.time.now; this.zoomXY = px !== undefined ? [px, py] : null; cam.setZoom(z * d); if (before) { const a = this.toWorld(px, py); cam.scrollX += before[0] - a[0]; cam.scrollY += before[1] - a[1]; } }
  toWorld(px, py) { const c = this.cameras.main, d = APP.dpr; return [c.scrollX + c.width / 2 + (px * d - c.width / 2) / c.zoom, c.scrollY + c.height / 2 + (py * d - c.height / 2) / c.zoom]; }
  toScreen(x, y) { const c = this.cameras.main, d = APP.dpr; return [((x - c.scrollX - c.width / 2) * c.zoom + c.width / 2) / d, ((y - c.scrollY - c.height / 2) * c.zoom + c.height / 2) / d]; }
  pan(dx, dy) { const c = this.cameras.main, d = APP.dpr; this.fly = null; this.follow = false; c.scrollX -= dx * d / c.zoom; c.scrollY -= dy * d / c.zoom; this.keepIn(); }
  keepIn() { const c = this.cameras.main, x = c.scrollX + c.width / 2, y = c.scrollY + c.height / 2; c.scrollX += Phaser.Math.Clamp(x, -1150, 1230) - x; c.scrollY += Phaser.Math.Clamp(y, 50, 1260) - y; }
  goSee(x, y) { this.fly = [x, y]; }

  // ---------- 손: 끌면 칠하고, 도구가 손이면 섬을 밀어요 ----------
  setTool(tool, what = null) { this.tool = tool; this.what = what; this.dragging = null; this.hover = null; document.body.dataset.tool = tool; }
  // 보이는 그림 그대로 눌려요: 손가락 밑에 실제로 색이 있는 것 가운데 가장 앞의 것. 없으면 살짝 빗나간 것 가운데 가장 가까운 것
  objAtScreen(px, py, test) {
    const [x, y] = this.toWorld(px, py), L = []; let best = null, bd = -1e9;
    for (const s of this.spr.values()) { const o = s.o; if (!s.visible) continue; const h = HGT[o.kind] || 10, w = Math.max(HALF[o.kind] || 9, 11); if (Math.abs(x - s.x) > w + 5 || y > s.y + 11 || y < s.y - h - 8) continue; L.push(s); const u = Math.floor(x - s.x + s.displayOriginX), v = Math.floor(y - s.y + s.displayOriginY); if (s.depth > bd && u >= 0 && v >= 0 && u < s.width && v < s.height && this.textures.getPixelAlpha(u, v, s.texture.key, s.frame.name) > 0) { bd = s.depth; best = s; } }
    if (test === 'exact') return best && best.o; if (best && test(best.o)) return best.o; const pad = this.touch ? 14 : 7; let near = null, nd = 1e9;
    for (const s of L) { if (!test(s.o)) continue; const h = Math.min(HGT[s.o.kind] || 10, 30), dx = Math.max(0, Math.abs(x - s.x) - (HALF[s.o.kind] || 9) * .6), dy = Math.max(0, y - s.y - 3, s.y - h - y), d = Math.hypot(dx, dy); if (d < nd && d <= pad) { nd = d; near = s.o; } } return near;
  }
  personAt(px, py) { const [x, y] = this.toWorld(px, py); let b = null; for (const s of this.ppl.values()) if (s.visible && Math.abs(x - s.x) < 10 && y < s.y + 4 && y > s.y - 28) if (!b || s.depth > b.depth) b = s; return b && b.p; }
  tileAt(px, py) { const [x, y] = this.toWorld(px, py), [i, j] = toT(x, y); return [Math.round(i), Math.round(j)]; }
  bindInput() {
    if (this.bound) return; this.bound = true;            // 처음부터 다시 할 때 두 번 달리지 않게
    const el = this.game.canvas, P = new Map(); let pinch = null; this.touch = matchMedia('(pointer: coarse)').matches;
    const xy = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { APP.sound.wake(); AUTO.hold(6); this.chosen = APP.focus; try { el.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = xy(e); this.touch = e.pointerType === 'touch'; P.set(e.pointerId, [x, y]); this.fingers = P.size; APP.ui.closePop();
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.zoom, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; this.dragging = null; return; }
      this.dragging = { x0: x, y0: y, x, y, far: 0, pan: this.tool === 'hand' || e.button > 0, right: e.button === 2 }; if (this.what) this.hover = [x, y]; });
    el.addEventListener('pointermove', e => { const [x, y] = xy(e); if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse') this.hover = [x, y]; return; } P.set(e.pointerId, [x, y]);
      if (pinch && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; this.pan(mx - pinch.x, my - pinch.y); pinch.x = mx; pinch.y = my; this.zoomTo(pinch.z * d / pinch.d, mx, my); return; }
      const D = this.dragging; if (!D) return; if (D.pan && D.far > 5) this.pan(x - D.x, y - D.y); D.far = Math.max(D.far, Math.hypot(x - D.x0, y - D.y0)); D.x = x; D.y = y; this.hover = [x, y]; });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); this.fingers = P.size; if (pinch) { if (!P.size) pinch = null; return; } const D = this.dragging; this.dragging = null; if (!D || e.type === 'pointercancel') return; if (this.touch) this.hover = null; this.release(D); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { if (!this.dragging) this.hover = null; });
    el.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = xy(e); if (e.ctrlKey || Math.abs(e.deltaY) >= 40 && !e.deltaX) this.zoomTo(this.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), x, y); else { AUTO.hold(4); this.pan(-e.deltaX, -e.deltaY); } }, { passive: false });
  }
  release(D) {
    const sim = this.sim, tap = D.far < 8;
    if (tap) { const l = this.objAtScreen(D.x, D.y, o => !!FOLK[o.kind]); if (l) { if (sim.find(l)) APP.ui.toast('가장 가까운 사람이 데리러 가요'); return; } }
    if (D.right && tap) return APP.ui.pick('hand');
    if (D.pan) { if (tap) { if (this.catAt(D.x, D.y)) return APP.ui.catPop(); { const e = this.leaAt(D.x, D.y); if (e) return e === this.sim.dog ? APP.ui.dogPop() : APP.ui.ewePop(e); } const p = this.personAt(D.x, D.y); if (p && !(this.chosen && p !== this.chosen && this.quick(D, true))) return APP.ui.personPop(p); if (!p) this.quick(D); } return; }
    if (this.what) {
      const B = BUILD[this.what];
      if (B.area) { const L = this.areaTiles(D).filter(t => t[2]); for (const [i, j] of L) sim.place(this.what, i, j); if (L.length) APP.ui.toast(`${B.name} ${L.length}칸을 맡겼어요`); else APP.ui.toast(sim.season() === 'winter' && this.what !== 'fence' ? '땅이 얼었어요. 봄에 일궈요' : '여기는 놓을 땅이 없어요'); return; }
      const [i, j] = this.anchor(D.x, D.y), why = sim.canPlace(this.what, i, j); if (why) { APP.sound.play('no'); return APP.ui.toast(why); }
      const k = this.what, o = sim.place(k, i, j), lack = sim.lacks(o); APP.ui.toast(lack ? `${B.name} 터를 놓았어요 · ${APP.ui.need(lack)} 더 모으면 지어요` : `${B.name} ${B.verb || '짓'}기를 맡겼어요`); if (!B.many) APP.ui.pick('hand'); return;
    }
    if (tap && this.tool === 'erase') { const o = this.objAtScreen(D.x, D.y, 'exact'); if (o && sim.canRaze(o)) return APP.ui.buildPop(o); }
    const list = this.targets(D); if (!list.length) { APP.ui.toast({ chop: '칠한 곳에 벨 나무가 없어요', mine: '칠한 곳에 캘 돌이 없어요', pick: '칠한 곳에 익은 열매나 다 자란 당근이 없어요', erase: '지울 표시가 없어요' }[this.tool]); return; }
    this.lastReed = list.every(o => o.kind === 'reed'); if (this.tool === 'erase') { const n = sim.erase(list); APP.sound.play('no'); APP.ui.toast(`${n}개를 지웠어요`); } else { sim.mark(list); const free = sim.idleCount(); APP.ui.toast(`${this.unit(list.length)} 맡겼어요${sim.night ? ' · 아침에 시작해요' : ''}`); }
  }
  // 「손」으로 그냥 누르기: 고른 사람이 있으면 그 사람이, 없으면 손이 빈 사람이 해요. 다시 누르면 취소
  quick(D, soft) {
    const sim = this.sim, ui = APP.ui, can = o => { const t = SEA.toolOf(o); return !!t && (o.mark || sim.canMark(o, t)) || BUILD[o.kind] && !o.done; }, hit = this.objAtScreen(D.x, D.y, 'exact'), o = hit && (can(hit) || sim.canRaze(hit) || SEA.isShip(hit) || ['goat', 'fowl', 'nest', 'well', 'hay', 'fold', 'lily'].includes(hit.kind)) ? hit : this.objAtScreen(D.x, D.y, can) || (soft ? null : hit || this.objAtScreen(D.x, D.y, () => true)), me = this.chosen && sim.people.includes(this.chosen) ? this.chosen : null; if (!o) return false; const t = SEA.toolOf(o);
    if (me && sim.order(me, o)) { ui.toast(`${me.name}: ${sim.night ? '아침에 ' : ''}${t ? { chop: '나무를 베러', mine: '돌을 캐러', pick: SEA.SHORE[o.kind] ? { crab: '게를 잡으러', clam: '조개를 캐러', octo: '낙지를 잡으러' }[o.kind] : o.kind === 'field' ? (o.crop === 'wheat' ? '밀을 거두러' : o.crop === 'grape' ? '포도를 거두러' : '당근을 거두러') : '열매를 따러' }[t] : o.kind === 'dock' && o.done ? '낚시하러' : `${BUILD[o.kind].name} ${BUILD[o.kind].verb ? '만들러' : '지으러'}`} 가요`); return true; }
    if (SEA.isShip(o) && o.done) { ui.shipPop(o); return true; } if (o.kind === 'goat') { ui.goatPop(o); return true; } if (['fowl', 'nest', 'lily'].includes(o.kind) || ['well', 'hay', 'fold', 'cote'].includes(o.kind) && (o.done || o.kind === 'hay')) { ui.lifePop(o); return true; }
    if (t && o.mark) { sim.erase([o]); APP.sound.play('no'); ui.toast('맡긴 일을 취소했어요'); return true; }
    if (t && sim.canMark(o, t)) { sim.mark([o]); const full = Object.keys(SEA.givesOf(o)).find(k => sim.full(k)); ui.toast(full ? ui.fullText(full) : `${o.kind === 'field' ? (o.crop === 'wheat' ? '밀을 먼저 거둬요' : o.crop === 'grape' ? '포도를 먼저 거둬요' : '당근을 먼저 거둬요') : `${GATHER[o.kind].name} 하나를 맡겼어요`} · 다시 누르면 취소`); return true; }
    if (sim.canRaze(o)) { ui.buildPop(o); return true; }
    ui.about(o); return true;
  }
  unit(n) { return { chop: this.lastReed ? `갈대 ${n}곳을` : `나무 ${n}그루를`, mine: `돌 ${n}곳을`, pick: `먹을거리 ${n}곳을`, erase: `${n}개를` }[this.tool]; }
  anchor(px, py) { const w = BUILD[this.what].w, [x, y] = this.toWorld(px, py - (this.touch ? 40 : 0)), [i, j] = toT(x, y); return [Math.round(i - (w - 1) / 2), Math.round(j - (w - 1) / 2)]; }
  targets(D) {
    const sim = this.sim, ok = this.tool === 'erase' ? o => sim.canErase(o) : o => sim.canMark(o, this.tool) && !o.mark;
    if (D.far < 8) { const hit = this.objAtScreen(D.x, D.y, 'exact'), o = hit && ok(hit) ? hit : this.objAtScreen(D.x, D.y, ok); return o ? [o] : []; }
    const a = this.toWorld(Math.min(D.x0, D.x), Math.min(D.y0, D.y)), b = this.toWorld(Math.max(D.x0, D.x), Math.max(D.y0, D.y)), out = [];
    for (const s of this.spr.values()) { const o = s.o; if (!ok(o)) continue; const h = Math.min(HGT[o.kind] || 8, 40), w = 6; if (s.x + w >= a[0] && s.x - w <= b[0] && s.y >= a[1] && s.y - h * .7 <= b[1]) out.push(o); } return out;   // 줄기나 잎이 상자에 걸리면 돼요
  }
  areaTiles(D) { const [i0, j0] = this.tileAt(D.x0, D.y0); let [i1, j1] = this.tileAt(D.x, D.y); const out = []; if (this.what === 'fence') { if (Math.abs(i1 - i0) >= Math.abs(j1 - j0)) j1 = j0; else i1 = i0; }          // 울타리는 한 줄로
    for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++) if (out.length < 144) out.push([i, j, !this.sim.canPlace(this.what, i, j)]); return out; }

  // ---------- 그 위에 덧그리는 것 ----------
  dia(g, i, j, w, col, a, line) { const [x, y] = toW(i + (w - 1) / 2, j + (w - 1) / 2), X = HW * w - 1, Y = HH * w - .5, pts = [[x, y - Y], [x + X, y], [x, y + Y], [x - X, y]].map(([a, b]) => new Phaser.Math.Vector2(a, b)); if (a) { g.fillStyle(col, a); g.fillPoints(pts, true); } if (line) { g.lineStyle(1, col, line); g.strokePoints(pts, true, true); } }
  ghost(v, what, i, j) {                        // 지을 모습을 비쳐 보여 줘요
    const B = BUILD[what], why = this.sim.canPlace(what, i, j), o = { kind: what, i, j, w: B.w }, key = this.sheetOf(o), S = APP.art[key], g = this.ghosts[0], [x, y] = this.center(o); this.dia(v, i, j, B.w, why ? COL.erase : 0x9fe07a, .4, .9);
    if (B.over) { const L = why ? null : this.sim.span(i, j); this.ghosts.forEach((q, k) => { const c = L && L.cells[k]; q.setVisible(!!c); if (c) { const [a, b] = toW(...c); q.setTexture('bridge', L.way === 'j' ? 3 : 1).setOrigin(S.ax / S.w, S.ay / S.h).setPosition(a, b + 1).setAlpha(.8).setTint(0xffffff); if (k) this.dia(v, c[0], c[1], 1, 0x9fe07a, .4, .9); } }); return why; }
    g.setTexture(key, { arbor: 3, hut: 3, forge: 2, oven: 3, brewery: 2, dairy: 2, loom: 2, ranch: 1, mill: 3, net: 1, store: 1, dock: 1, fire: 2, lamp: 1, raft: 1, boat: 2, yacht: 1, snowman: 2, coop: 1, pen: 1 }[what] || 0).setOrigin(S.ax / S.w, S.ay / S.h).setPosition(x, y + 2).setAlpha(.72).setTint(why ? 0xff8a8a : 0xffffff).setVisible(true); return why;
  }
  overlays() {
    const m = this.marks, v = this.over, sim = this.sim, pulse = .5 + Math.sin(this.time.now / 260) * .12; m.clear(); v.clear(); for (const g of this.ghosts) g.setVisible(false);
    for (const s of this.spr.values()) { const o = s.o; if (o.mark && !FOLK[o.kind]) this.dia(m, o.i, o.j, 1, o.stuck ? COL.erase : COL[SEA.toolOf(o)], .34, pulse + .3); else if (BUILD[o.kind] && !o.done) { if (o.w === 1 && B2(o).area) this.dia(m, o.i, o.j, 1, 0xc98a4a, .3, .8); else this.dia(m, o.i, o.j, o.w, COL.build, .14, pulse); } }
    const D = this.dragging; let tip = null;
    if (this.what) {
      const B = BUILD[this.what];
      if (B.area) { const L = D && !D.pan ? this.areaTiles(D) : this.hover ? this.areaTiles({ x0: this.hover[0], y0: this.hover[1], x: this.hover[0], y: this.hover[1] }) : []; for (const [i, j, ok] of L) this.dia(v, i, j, 1, ok ? 0x9fe07a : COL.erase, ok ? .45 : .22, .8); if (D && L.length) tip = [`${B.name} ${L.filter(t => t[2]).length}칸`, D.x, D.y]; }
      else if (this.hover && !(D && D.pan)) { const why = this.ghost(v, this.what, ...this.anchor(...this.hover)); if (why) tip = [why, ...this.hover]; }
    } else if (D && !D.pan && D.far >= 8) {
      const col = COL[this.tool], a = this.toWorld(Math.min(D.x0, D.x), Math.min(D.y0, D.y)), b = this.toWorld(Math.max(D.x0, D.x), Math.max(D.y0, D.y)); v.fillStyle(col, .16); v.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); v.lineStyle(1, col, 1); v.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      const L = this.targets(D); this.lastReed = L.length > 0 && L.every(o => o.kind === 'reed'); for (const o of L) this.dia(v, o.i, o.j, o.w, col, .5, 1); tip = [L.length ? this.unit(L.length).slice(0, -1) : '없어요', D.x, D.y];
    } else if (this.hover && ['chop', 'mine', 'pick', 'erase'].includes(this.tool)) { const o = this.objAtScreen(...this.hover, o => this.tool === 'erase' ? sim.canErase(o) : sim.canMark(o, this.tool) && !o.mark); if (o) this.dia(v, o.i, o.j, o.w, COL[this.tool], .4, 1); }
    if (APP.focus) { const s = this.ppl.get(APP.focus.id); if (s && s.visible) { v.lineStyle(1, 0xffffff, .9); v.strokeEllipse(s.x, s.y, 20, 9); } }
    APP.ui.tip(tip); if (AUTO.active()) this.demo = AUTO.draw(this, v); else this.lesson(v);
  }
  lesson(v) {                                   // 첫 두 목표: 손이 끌리는 모습을 보여 줘요
    const G = GOALS[this.sim.goal]; this.demo = null; if (!G || this.dragging || this.sim.goal > 1 || this.tool !== G.tool || this.sim.obj.some(o => o.mark && GATHER[o.kind] && GATHER[o.kind].tool === G.tool)) return;
    const [ci, cj] = this.sim.camp, L = this.sim.obj.filter(o => this.sim.canMark(o, G.tool)).sort((a, b) => Math.hypot(a.i - ci, a.j - cj) - Math.hypot(b.i - ci, b.j - cj)).slice(0, 4); if (!L.length) return;
    const P = L.map(o => this.center(o)), x0 = Math.min(...P.map(p => p[0])) - 14, x1 = Math.max(...P.map(p => p[0])) + 14, y0 = Math.min(...P.map(p => p[1])) - (G.tool === 'chop' ? 34 : 12), y1 = Math.max(...P.map(p => p[1])) + 8, k = Phaser.Math.Easing.Sine.InOut(Math.min(1, (this.time.now % 2300) / 1500)), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    v.lineStyle(1, 0xffffff, .95); v.strokeRect(x0, y0, x - x0, y - y0); v.fillStyle(0xffffff, .12); v.fillRect(x0, y0, x - x0, y - y0); this.demo = [x, y];
  }
  guidePoint() { const G = GOALS[this.sim.goal]; if (!G || !(G.find || G.sail || G.at) || this.sim.trip) return null; const away = k => !this.sim.people.some(p => this.sim.isle(p) === k), o = G.sail || G.at && away(G.at) ? this.sim.ship() : G.at ? this.sim.obj.find(o => o.kind === G.take) : (q => q && SEA.isleAt(q.i, q.j) !== 'home' && away(SEA.isleAt(q.i, q.j)) ? this.sim.ship() : q)(this.sim.obj.find(o => o.kind === G.find)); if (!o) return null; const [x, y] = this.center(o); return [x, y - 30, o]; }

  sky() {                                       // 시간에 따라 세상에 곱하는 색
    const K = [[0, 0x46528f], [5, 0x46528f], [6.5, 0xffd9b8], [8, 0xffffff], [16.5, 0xffffff], [18.3, 0xffc596], [19.6, 0x7a76b0], [21, 0x46528f], [24, 0x46528f]], h = this.sim.hour; let a = K[0], b = K[1]; for (let q = 1; q < K.length; q++) if (h <= K[q][0]) { a = K[q - 1]; b = K[q]; break; }
    const t = (h - a[0]) / (b[0] - a[0]), ch = s => Math.round(((a[1] >> s) & 255) + (((b[1] >> s) & 255) - ((a[1] >> s) & 255)) * t); const w = this.chill || 0; this.skyCol = (Math.round(ch(16) * (1 - .10 * w)) << 16) | (Math.round(ch(8) * (1 - .05 * w)) << 8) | ch(0);      // 눈 온 날은 조금 푸르스름해요
    { const g = this.sim.cloud(); if (g > 0) { const m = (sh, v) => Math.round(((this.skyCol >> sh) & 255) * (1 - g * (1 - v))); this.skyCol = m(16, .68) << 16 | m(8, .76) << 8 | m(0, .86); } }      // 비구름이 끼면 흐려져요
    this.night.setTint(this.skyCol); this.dark = h < 5 || h > 21 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h > 18 ? (h - 18) / 3 : 0;
  }
  lamplight() {                                    // 밤: 어두운 색을 화면에 깔고, 불과 창문 둘레만 밝혀요
    const on = this.dark > 0; this.lit = this.sim.mills('light').length > 0 && this.sim.power().lit > 0; this.light.setVisible(on); this.night.setVisible(!on); if (!on) return;
    const cam = this.cameras.main, w = cam.width / cam.zoom + 4, h = cam.height / cam.zoom + 4, x0 = cam.scrollX + cam.width / 2 - w / 2, y0 = cam.scrollY + cam.height / 2 - h / 2, tex = this.textures.get('light'), c = tex.context, M = 160;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = css(this.skyCol); c.fillRect(0, 0, M, M); c.globalCompositeOperation = 'lighten';          // 불빛이 겹쳐도 가장 밝은 것만
   
    for (const s of this.spr.values()) { const o = s.o, L = o.done && { fire: [150, 6, 1], lamp: [this.lit ? 120 : 84, 14, this.lit ? 1 : .9], hut: [70, -4, .55], cote: [120, 6, .7] }[o.kind]; if (!L || (o.kind === 'hut' || o.kind === 'cote') && this.dark <= .35) continue; const r = L[0] * (o.kind === 'fire' ? 1 + Math.sin(this.time.now / 170) * .015 + Math.sin(this.time.now / 73) * .01 : 1), x = s.x - (o.kind === 'hut' ? 16 : 0), y = s.baseY - L[1]; if (x + r < x0 || x - r > x0 + w || y + r < y0 || y - r > y0 + h) continue;
      const a = L[2] * this.dark, g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,228,184,${a})`); g.addColorStop(.28, `rgba(255,206,146,${a * .9})`); g.addColorStop(.62, `rgba(222,158,112,${a * .5})`); g.addColorStop(1, 'rgba(150,110,120,0)'); c.setTransform(M / w, 0, 0, M / h * .72, (x - x0) * M / w, (y - y0) * M / h); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
    tex.refresh(); this.light.setPosition(x0 + w / 2, y0 + h / 2).setDisplaySize(w, h);
  }
  update(now, ms) {
    const dt = Math.min(.1, ms / 1000), sim = this.sim, cam = this.cameras.main;
    if (!this.paused && !APP.ui.modal) { this.acc += dt * this.speed; let n = 0; while (this.acc >= .05 && n++ < 12) { this.shipWas = new Map(sim.ships().map(f => [f.id, [f.i, f.j]])); sim.step(.05); this.acc -= .05; } if (n >= 12) this.acc = 0; }
    const E = sim.events.splice(0); for (const e of E) this.onEvent(e);
    const K = this.keys, on = (...k) => k.some(q => K[q].isDown), sp = 420 * dt; let dx = 0, dy = 0; if (on('A', 'LEFT')) dx += sp; if (on('D', 'RIGHT')) dx -= sp; if (on('W', 'UP')) dy += sp; if (on('S', 'DOWN')) dy -= sp; if (dx || dy) { AUTO.hold(4); this.pan(dx, dy); }
    if (this.fly) { const x = cam.scrollX + cam.width / 2, y = cam.scrollY + cam.height / 2, k = 1 - Math.exp(-dt * 6); cam.scrollX += (this.fly[0] - x) * k; cam.scrollY += (this.fly[1] - y) * k; this.keepIn(); if (Math.hypot(this.fly[0] - x, this.fly[1] - y) < 2) this.fly = null; }
    if (!this.fingers && Math.abs(this.even(this.zoom) - this.zoom) > .001 && now - this.zoomAt > 160) { const e = this.even(this.zoom), z = Phaser.Math.Linear(this.zoom, e, .25), at = this.zoomAt, m = this.zoomXY || []; this.zoomTo(Math.abs(z - e) < .01 ? e : z, ...m); this.zoomAt = at; }
    this.sky(); const mx = Math.round(cam.scrollX + cam.width / 2), my = Math.round(cam.scrollY + cam.height / 2); for (const q of [this.sea, this.glint, this.cloud, this.night]) q.setPosition(mx, my);      // 바다는 카메라를 따라다니고, 무늬는 제자리에 있어요
    this.glint.tilePositionX = mx + now / 260; this.glint.tilePositionY = my + Math.sin(now / 1900) * 3; this.sea.tilePositionX = mx - now / 900; this.sea.tilePositionY = my; this.cloud.tilePositionX = mx / 2 - now / 210; this.cloud.tilePositionY = my / 2 + now / 900;
    { const T = this.chased(); if (T && ['sail', 'angle', 'feast'].includes(T.phase) && !this.dragging) { const f = sim.shipOf(T), [x, y] = this.shipAt(f), k = 1 - Math.exp(-dt * 3.5); this.fly = null; cam.scrollX += (x - mx) * k; cam.scrollY += (y - (f.kind === 'yacht' ? 26 : 14) - my) * k; } } this.cloud.setAlpha((.20 + sim.cloud() * .25) * (1 - this.dark));
    this.foams.forEach((L, k) => { for (const f of L) f.setAlpha([.45, .1, 0][k] + Math.max(0, Math.sin(now / 1100 + k * 1.900)) * [.5, .55, .45][k]); }); this.lamplight();
    if (this._dirty) { this._dirty = false; this.textures.get('groundhome').refresh(); const F = this.frost.home; if (F && F.img && this.snowed) F.tex.refresh(); else if (F) F.stale = true; } if (this.snowed && this.frost.home && this.frost.home.stale && this.frost.home.img) { this.frost.home.stale = false; this.frost.home.tex.refresh(); }
    this.seasons(dt, now, mx, my); this.drawRain(dt, now, mx, my); this.peek = []; for (const s of this.spr.values()) if (s.o.kind === 'goat' || s.o.kind === 'fowl') this.peek.push([s.x, s.y]); for (const s of this.ppl.values()) if (s.visible && SEA.isleAt(s.p.i, s.p.j) === 'reed') this.peek.push([s.x, s.y]); for (const s of this.spr.values()) this.drawObj(s); for (const s of this.ppl.values()) this.drawPerson(s, dt); this.drawPets(); this.drawLea(dt);
    if (sim.built('fire') && Math.random() < dt * 2) { const f = sim.obj.find(o => o.kind === 'fire' && o.done), [x, y] = this.center(f); this.puff.emitParticleAt(x, y - 16, 1); }
    if (this.dark > .2 && Math.random() < dt * 1.6) for (const s of this.spr.values()) if (s.o.kind === 'hut' && s.o.done) this.puff.emitParticleAt(s.x + 1, s.baseY - 64, 1);
    AUTO.frame(dt); this.overlays(); APP.ui.frame(dt); ROOM.frame(dt);
  }
}
window.VIEW = { Island, toW, toT, HGT, COL };
})();
