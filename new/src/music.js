// 바닷가 섬 새 판 — 배경 음악. 이 게임을 위해 새로 지은 곡이고, 소리 파일 없이 브라우저가 연주해요
// 책을 읽을 때 틀어 두어도 방해되지 않게: 박자도 되풀이되는 가락도 없이, 느린 화음이 파도처럼 밀려왔다 가고 낮은 건반 소리가 드문드문 울려요
(function () {
'use strict';
const KEY = 'seaside-new-music', LEVEL = { low: .11, mid: .22, off: 0 }, NEXT = { low: 'mid', mid: 'off', off: 'low' }; // low는 파도 소리와 비슷한 크기
// 화음 하나가 한 물결이에요. [바닥에 깔리는 음들], [그 위에 드문드문 울릴 수 있는 음들] — 어느 것이 겹쳐도 부딪히지 않게 골랐어요
const DAY = { wave: 15, notes: 3, chord: [[[43, 55, 59, 62], [67, 69, 71, 74]], [[40, 52, 59, 62], [64, 67, 71, 74]], [[36, 52, 55, 62], [64, 67, 69, 74]], [[43, 55, 57, 62], [67, 69, 74, 76]], [[45, 52, 57, 60], [64, 67, 69, 72]], [[38, 50, 57, 62], [66, 69, 71, 74]]] };
const NIGHT = { wave: 19, notes: 2, chord: [[[40, 52, 55, 59], [64, 67, 71]], [[36, 48, 55, 59], [64, 67, 71]], [[45, 52, 57, 60], [64, 69, 72]], [[43, 50, 55, 59], [62, 67, 71]]] };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function rig(ctx, dest) {                       // 멀리서 들리는 듯한 울림: 높은 소리를 깎고 메아리를 길게
  const bus = ctx.createGain(), cut = ctx.createBiquadFilter(), send = ctx.createGain(); cut.type = 'lowpass'; cut.frequency.value = 1500; cut.Q.value = .3; send.gain.value = .5; bus.connect(cut); cut.connect(dest); cut.connect(send);
  for (const [t, f] of [[.43, .42], [.61, .38]]) { const d = ctx.createDelay(1), b = ctx.createGain(), l = ctx.createBiquadFilter(); d.delayTime.value = t; b.gain.value = f; l.type = 'lowpass'; l.frequency.value = 950; send.connect(d); d.connect(l); l.connect(b); b.connect(d); l.connect(dest); }
  return bus;
}
function swell(ctx, bus, t, len, m, v) {        // 천천히 차오르고 천천히 빠지는 소리
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .42); g.gain.linearRampToValueAtTime(0, t + len); g.connect(bus);
  for (const d of [-2.5, 2.5]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(m); o.detune.value = d; o.connect(g); o.start(t); o.stop(t + len + .05); }
}
function key(ctx, bus, t, m, v) {               // 부드럽게 누른 건반
  const g = ctx.createGain(), len = 4.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .035); g.gain.exponentialRampToValueAtTime(.0002, t + len); g.connect(bus);
  for (const [k, a] of [[1, 1], [2, .16], [3, .04]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.frequency.value = hz(m) * k; q.gain.value = a; o.connect(q); q.connect(g); o.start(t); o.stop(t + len + .05); }
}
let was = 0;
function wave(ctx, bus, t, song, n) {           // 한 물결. 다음 물결과 조금 겹쳐요
  const [low, top] = song.chord[n % song.chord.length], L = song.wave; low.forEach((m, k) => swell(ctx, bus, t + k * .5, L * 1.28, m, k ? .055 : .085));
  let at = 2 + Math.random() * 3; for (let k = 0; k < song.notes; k++) { if (Math.random() < .2) { at += 3; continue; } const pool = top.filter(m => m !== was); was = pool[Math.floor(Math.random() * pool.length)]; key(ctx, bus, t + at, was, .07 + Math.random() * .025); at += L / (song.notes + .6) + Math.random() * 1.800; }
}
let level = localStorage.getItem(KEY); if (!(level in LEVEL)) level = 'low'; let on = level !== 'off', gain = null, bus = null, song = null, n = 0, next = 0, soft = false;       // soft: 비 오는 날에는 빗소리가 들리게 줄여요
function begin(c) { soft = false; if (gain) { const old = gain; old.gain.cancelScheduledValues(c.currentTime); old.gain.setTargetAtTime(0, c.currentTime, .3); setTimeout(() => old.disconnect(), 2500); } gain = c.createGain(); gain.gain.setValueAtTime(0, c.currentTime); gain.gain.linearRampToValueAtTime(LEVEL[level], c.currentTime + 4); gain.connect(SOUND.out()); bus = rig(c, gain); song = null; n = 0; next = c.currentTime + .3; }     // 켤 때는 앞의 소리와 겹치지 않게 새로, 천천히 커져요
function tick() {
  const c = SOUND.ctx(); if (!c || c.state !== 'running' || !on) return; if (!gain) begin(c); const low = !!(APP.sim && APP.sim.rain() > .3); if (low !== soft) { soft = low; gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(LEVEL[level] * (low ? .4 : 1), c.currentTime, 2); } if (next < c.currentTime) next = c.currentTime + .1;
  while (next < c.currentTime + 1) { const want = APP.view && APP.view.dark > .4 ? NIGHT : DAY; if (song !== want) { song = want; n = 0; } wave(c, bus, next, song, n++); next += song.wave; }
}
setInterval(tick, 250);
window.MUSIC = { DAY, NIGHT, LEVEL, rig, wave, isOn: () => on, now: () => ({ on, night: song === NIGHT, n }), level: () => level, step() { const was = on; level = NEXT[level]; on = level !== 'off'; localStorage.setItem(KEY, level); SOUND.wake(); const c = SOUND.ctx(); if (c && on && was && gain) { gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(LEVEL[level], c.currentTime, .4); } else if (c && on) { begin(c); tick(); } else if (gain) { gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(0, c.currentTime, .25); } return on; } };
})();
