// 바닷가 섬 — 섬 구경하기: 단추를 모두 치우고, 카메라가 갈대섬의 염소와 닭을 느릿느릿 따라다녀요. 2D와 3D가 함께 써요
(function () {
'use strict';
const $ = s => document.querySelector(s), box = document.createElement('div'); box.id = 'calm'; box.hidden = true; box.innerHTML = '<p></p><small>화면을 누르면 마을로 돌아가요</small>'; document.body.append(box);
const line = box.querySelector('p'), small = box.querySelector('small'), STAY = 11;
const LULL = { autumn: '갈대가 바람에 사르르 누웠다 일어나요', winter: '눈이 갈대 위에 소복소복 내려앉아요', spring: '웅덩이에 수련이 새잎을 띄웠어요', summer: '물 위로 햇빛이 반짝반짝 부서져요' };
const CALM = {
  on: false, who: null, t: 0, hush: 3, last: [],
  can() { return !!APP.sim && (APP.sim.flock().length > 0 || (APP.sim.ewes || []).length > 0); },
  start(o) {
    if (this.on || !this.can()) return; const v = APP.view, c = v.toWorld(innerWidth / 2, innerHeight / 2); this.on = true; this.sim = APP.sim; this.back = { zoom: v.zoom, x: c[0], y: c[1] }; APP.ui.closePop(); APP.ui.pick('hand'); $('#tray').hidden = true; v.follow = false; v.dragging = null;
    document.body.classList.add('calm'); box.hidden = false; line.textContent = ''; small.classList.remove('gone'); setTimeout(() => small.classList.add('gone'), 5000); this.last = []; this.at = null; this.next(o && (o.x !== undefined || ['goat', 'fowl'].includes(o.kind)) ? o : null); if (APP.view.paused) APP.ui.setSpeed(1);
  },
  stop() { if (!this.on) return; this.on = false; box.hidden = true; document.body.classList.remove('calm'); const v = APP.view; v.zoomTo(this.back.zoom); v.fly = [this.back.x, this.back.y]; AUTO.hold(3); },
  // 볼거리를 골라요: 방금 본 짐승은 빼고, 걷는 것보다 무언가 하고 있는 쪽을요. 가끔은 섬 전체를 봐요
  next(o) {
    const s = APP.sim, L = s.moods().filter(([q]) => !this.last.includes(q === s.dog ? 'dog' : q.id)), rare = new Set(['ride', 'butt', 'nurse', 'hop', 'crow', 'drink', 'dust', 'lay', 'brood', 'hay']); this.t = STAY; if (!o && this.last.length && Math.random() < .17) { this.who = null; this.text = s.night || s.hour > 18 ? '섬이 조용해졌어요. 파도 소리만 들려요' : LULL[s.season()]; this.t = 9; this.last = this.last.slice(-1); return this.say(); }
    if (!o && s.dog && s.leaPh === 'call' && s.ewes.some(e => e.m !== 'in') && Math.random() < .7) o = s.dog;        // 해 질 녘에는 양 모는 개를 따라가요
    if (!o && L.length) { const W = L.map(([q]) => q === s.dog || rare.has(q.act) || q.m === 'run' || q.up || q.on ? 4 : 1); let r = Math.random() * W.reduce((a, b) => a + b, 0), k = 0; while (k < L.length - 1 && (r -= W[k]) > 0) k++; o = L[k][0]; } if (!o) { const A = s.flock().concat(s.fowls()); o = A[Math.floor(Math.random() * A.length)]; }
    this.who = o; if (o) { this.last.push(o === s.dog ? 'dog' : o.id); if (this.last.length > 4) this.last.shift(); } this.text = ''; this.say();
  },
  say() { const m = this.who && APP.sim.moods().find(([q]) => q === this.who), t = this.who ? m ? m[1] : '' : this.text; if (t && t !== line.textContent) { line.classList.remove('in'); void line.offsetWidth; line.textContent = t; line.classList.add('in'); } else if (!t && this.who && !line.textContent) line.textContent = '갈대섬이에요. 서두를 일은 하나도 없어요'; },
  spot(o) { if (o.x !== undefined) return VIEW.toW(o.x, o.y); const u = o.u === undefined ? 1 : o.u, f = o.up && APP.sim.fold(); return f ? VIEW.toW(f.i + .5, f.j + .5) : VIEW.toW(o.fi + (o.i - o.fi) * u, o.fj + (o.j - o.fj) * u); },
  // 짐승 소리: 화면 가까이에 있을 때 가끔, 작게
  voices(dt) {
    if ((this.hush -= dt) > 0 || APP.view.paused || APP.ui.modal || ROOM.open) return; this.hush = this.on ? 3 + Math.random() * 5 : 7 + Math.random() * 9; const s = APP.sim; if (s.night) return; const E = (s.ewes || []).filter(e => e.m !== 'in' && e.m !== 'sleep'), L = s.flock().concat(s.fowls()).filter(o => !['sleep', 'roost', 'doze'].includes(o.act)).concat(E.slice(0, 12)); if (!L.length) return; const o = L[Math.floor(Math.random() * L.length)], [x, y] = this.spot(o);
    APP.sound.near(o.x !== undefined ? s.grownE(o) ? 'baa' : 'maa' : o.kind === 'goat' ? s.grown(o) ? 'baa' : 'maa' : s.grown(o) ? 'cluck' : 'cheep', x, y);
  },
  frame(dt) {
    this.voices(dt); if (!this.on) return; const v = APP.view, s = APP.sim; if (this.sim !== s || APP.ui.modal || !this.can()) return this.stop(); v.follow = false; if ((this.t -= dt) <= 0 || this.who && (this.who.x !== undefined ? this.who !== s.dog && (!s.ewes.includes(this.who) || this.who.m === 'in' && this.t < STAY - 3) : !s.obj.includes(this.who))) this.next(); else this.say();
    const now = performance.now() / 1000, far = !this.who, [tx, ty] = far ? VIEW.toW(...(s.ewes && s.ewes.length ? [27, 80] : [SEA.REED.i, SEA.REED.j])) : this.spot(this.who), gx = tx + Math.sin(now * .13) * 14, gy = ty - 6 + Math.cos(now * .10) * 7;
    if (!this.at) this.at = [gx, gy]; const k = 1 - Math.exp(-dt * .9); this.at[0] += (gx - this.at[0]) * k; this.at[1] += (gy - this.at[1]) * k; v.fly = [...this.at];
    const z = v.fitZoom() * (far ? s.ewes && s.ewes.length ? .7 : .86 : innerWidth < 600 ? 1.5 : 1.55); if (Math.abs(z - v.zoom) > .02) { const q = v.zoom + (z - v.zoom) * (1 - Math.exp(-dt * .8)); v.zoomTo(q); if (v.zoomAt !== undefined) v.zoomAt = performance.now(); }
  },
};
box.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); box.addEventListener('click', e => { e.stopPropagation(); CALM.stop(); }); addEventListener('keydown', e => { if (e.key === 'Escape') CALM.stop(); });
window.CALM = CALM;
})();
