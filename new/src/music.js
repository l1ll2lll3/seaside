// 바닷가 섬 새 판 — 배경 음악. 이 게임을 위해 새로 지은 곡이고, 소리 파일 없이 브라우저가 연주해요
// 낮 곡(사장조, 16마디)과 밤 곡(마단조, 8마디). 한 번 연주하면 조금 쉬어서 파도 소리가 들려요
(function () {
'use strict';
const KEY = 'seaside-new-music';
// 가락: [몇째 8분음표, 음 높이(미디 번호), 길이]
const DAY = { bpm: 74, rest: 9,
  chord: [[43, 59, 62, 67], [42, 57, 62, 66], [40, 59, 64, 67], [36, 60, 64, 67], [43, 59, 62, 67], [47, 59, 62, 66], [36, 60, 64, 67], [38, 57, 62, 66], [40, 59, 64, 67], [36, 60, 64, 67], [43, 59, 62, 67], [38, 57, 62, 66], [36, 60, 64, 67], [47, 59, 62, 66], [45, 57, 60, 64], [43, 59, 62, 67]],
  tune: [[[0, 71, 3], [3, 74, 1], [4, 76, 2], [6, 74, 2]], [[0, 69, 3], [3, 71, 1], [4, 69, 2], [6, 66, 2]], [[0, 67, 3], [3, 71, 1], [4, 76, 4]], [[0, 74, 2], [2, 72, 2], [4, 67, 4]], [[0, 71, 3], [3, 74, 1], [4, 79, 2], [6, 78, 1], [7, 76, 1]], [[0, 74, 4], [4, 71, 2], [6, 74, 2]], [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 71, 2]], [[0, 69, 6]],
    [[0, 79, 3], [3, 78, 1], [4, 76, 2], [6, 71, 2]], [[0, 72, 2], [2, 76, 2], [4, 79, 4]], [[0, 78, 1], [1, 79, 1], [2, 74, 4], [6, 71, 2]], [[0, 69, 3], [3, 71, 1], [4, 74, 4]], [[0, 76, 2], [2, 74, 2], [4, 72, 2], [6, 67, 2]], [[0, 71, 3], [3, 74, 1], [4, 66, 4]], [[0, 69, 2], [2, 72, 2], [4, 71, 2], [6, 69, 2]], [[0, 67, 8]]] };
const NIGHT = { bpm: 54, rest: 5,
  chord: [[40, 59, 64, 67], [36, 60, 64, 67], [43, 59, 62, 67], [38, 57, 62, 66], [40, 59, 64, 67], [45, 57, 60, 64], [36, 60, 64, 67], [47, 59, 62, 66]],
  tune: [[[0, 76, 4], [4, 79, 4]], [[0, 76, 6]], [[0, 74, 3], [3, 71, 5]], [[0, 69, 8]], [[0, 67, 2], [2, 71, 2], [4, 76, 4]], [[0, 72, 4], [4, 69, 4]], [[0, 67, 4], [4, 72, 4]], [[0, 71, 8]]] };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function rig(ctx, dest) {                       // 울림: 작은 메아리 하나
  const bus = ctx.createGain(), wet = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter(), send = ctx.createGain(); wet.delayTime.value = .37; back.gain.value = .34; soft.type = 'lowpass'; soft.frequency.value = 1700; send.gain.value = .32;
  bus.connect(dest); bus.connect(send); send.connect(wet); wet.connect(soft); soft.connect(back); back.connect(wet); soft.connect(dest); return bus;
}
function note(ctx, bus, t, len, v, attack, parts, wob) {
  const g = ctx.createGain(), end = t + len; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); if (attack < .02) g.gain.exponentialRampToValueAtTime(.0004, end); else { g.gain.setValueAtTime(v, Math.max(t + attack, end - .35)); g.gain.linearRampToValueAtTime(0, end); } g.connect(bus);
  for (const [f, a, type] of parts) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = f; q.gain.value = a; o.connect(q); q.connect(g); if (wob) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 4.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .005, t + .5); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(end + .05); } o.start(t); o.stop(end + .05); }
}
const pluck = (c, b, t, m, v, len) => note(c, b, t, len, v, .006, [[hz(m), 1], [hz(m) * 2, .22], [hz(m) * 3.01, .10], [hz(m) * 5.4, .035]]);      // 나무 실로폰처럼
const pipe = (c, b, t, m, v, len) => note(c, b, t, len, v, .07, [[hz(m), 1], [hz(m) * 2, .14], [hz(m) * 3, .06]], true);                        // 피리처럼
const pad = (c, b, t, m, v, len) => note(c, b, t, len, v, .7, [[hz(m) * .998, .6], [hz(m) * 1.003, .6], [hz(m) * 2, .10]]);                       // 바닥에 깔리는 소리
// 한 마디를 연주해요. turn: 몇 번째 되풀이인지 — 번갈아 악기를 바꾸고, 가끔 가락을 쉬어요
function bar(ctx, bus, t, song, n, turn) {
  const e = 30 / song.bpm, night = song === NIGHT, C = song.chord[n], hum = () => .92 + Math.random() * .16, late = () => Math.random() * .012; pad(ctx, bus, t, C[1], .040, e * 8 + .5); pad(ctx, bus, t, C[2], .034, e * 8 + .5); pad(ctx, bus, t, C[3], .026, e * 8 + .5);
  note(ctx, bus, t, e * (night ? 7 : 4), .11, .012, [[hz(C[0]), 1], [hz(C[0]) * 2, .3]]); if (!night) note(ctx, bus, t + e * 4, e * 3.500, .075, .012, [[hz(C[0]), 1], [hz(C[0]) * 2, .3]]);
  for (const [k, q] of night ? [[2, 1], [5, 3]] : n % 4 === 3 ? [[1, 1], [2, 2], [4, 3], [6, 2]] : [[1, 1], [2, 2], [3, 3], [5, 2], [6, 3]]) pluck(ctx, bus, t + e * k + late(), C[q], (night ? .040 : .046) * hum(), e * 4);
  if (turn % 3 === 2 && n < song.chord.length / 2) return;
  for (const [k, m, l] of song.tune[n]) { const at = t + e * k + late(); if (night) pluck(ctx, bus, at, m + 12, .060 * hum(), Math.max(1.800, e * l)); else if (turn % 3 === 1) pipe(ctx, bus, at, m, .085 * hum(), e * l * .96); else pluck(ctx, bus, at, m, .135 * hum(), Math.max(1.100, e * l * 1.2)); }
}
let on = localStorage.getItem(KEY) !== 'off', gain = null, bus = null, song = null, n = 0, turn = 0, next = 0;
function tick() {
  const c = SOUND.ctx(); if (!c || c.state !== 'running' || !on) return; if (!gain) { gain = c.createGain(); gain.gain.value = 1.25; gain.connect(SOUND.out()); bus = rig(c, gain); next = c.currentTime + 1.200; }
  if (next < c.currentTime) next = c.currentTime + .1;
  while (next < c.currentTime + 1) { const want = APP.view && APP.view.dark > .4 ? NIGHT : DAY; if (song !== want) { if (song) next += 1.500; song = want; n = 0; turn = 0; }
    bar(c, bus, next, song, n, turn); next += 240 / song.bpm; if (++n >= song.chord.length) { n = 0; turn++; next += song.rest; } }
}
setInterval(tick, 200);
window.MUSIC = { DAY, NIGHT, rig, bar, isOn: () => on, now: () => ({ on, night: song === NIGHT, n, turn }), toggle() { on = !on; localStorage.setItem(KEY, on ? 'on' : 'off'); SOUND.wake(); if (gain) { const c = SOUND.ctx(); gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(on ? 1.25 : 0, c.currentTime, .12); } if (on) { song = null; next = 0; tick(); } return on; } };
})();
