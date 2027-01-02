// 바닷가 섬 새 판 — 효과음과 파도. 소리 파일 없이 그 자리에서 만들어요
(function () {
'use strict';
let AC = null, out = null, on = localStorage.getItem('seaside-new-sound') !== 'off'; const last = {};
function wake() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } out = AC.createGain(); out.gain.value = on ? .5 : 0; out.connect(AC.destination); sea(); } if (AC.state === 'suspended') AC.resume(); }
function buf(sec) { const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function sea() { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain(); s.buffer = buf(4); s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .05; l.frequency.value = .11; lg.gain.value = .03; l.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(out); s.start(); l.start(); }
function tone(f, len, v, type = 'triangle', to = f, when = 0) { const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02); }
function thud(f, len, v, q = 1) { const t = AC.currentTime, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = thud.b || (thud.b = buf(.4)); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t); s.stop(t + len); }
const S = {
  chop: (v, r) => { thud(900 * r, .09, .7 * v, 1.2); tone(170 * r, .09, .3 * v, 'triangle', 90); }, mine: (v, r) => { tone(1500 * r, .07, .13 * v, 'square', 1100); thud(2600 * r, .05, .4 * v, 2); },
  knock: (v, r) => { tone(330 * r, .06, .3 * v, 'triangle', 210); thud(1300 * r, .05, .4 * v); }, dig: (v, r) => thud(420 * r, .12, .7 * v, .8), pick: (v, r) => thud(3200 * r, .07, .25 * v, .8),
  get: (v, r) => { tone(620 * r, .09, .16 * v); tone(930 * r, .12, .14 * v, 'triangle', 930 * r, .06); }, mark: () => { tone(520, .06, .14); tone(700, .09, .14, 'triangle', 700, .05); }, put: () => { thud(500, .12, .6); tone(240, .1, .2, 'triangle', 170); }, no: () => tone(220, .13, .13, 'triangle', 160), tap: () => tone(760, .04, .08),
  done: () => [523, 659, 784].forEach((f, k) => tone(f, .28, .17, 'triangle', f, k * .08)), join: () => [440, 554, 659, 880].forEach((f, k) => tone(f, .3, .16, 'triangle', f, k * .1)), goal: () => [659, 784, 1047].forEach((f, k) => tone(f, .34, .13, 'sine', f, .12 + k * .1)),
  clang: (v, r) => { tone(1750 * r, .22, .11 * v, 'triangle', 1700 * r); tone(2630 * r, .16, .06 * v, 'sine'); thud(3000, .03, .25 * v, 2); }, clink: (v, r) => { tone(2350 * r, .2, .05 * v, 'sine'); tone(3120 * r, .16, .035 * v, 'sine', 3120 * r, .03); },
  sizzle: (v, r) => thud(5200 * r, .3, .09 * v, .6), crack: (v, r) => { thud(2400 * r, .04, .3 * v, 1.5); thud(1500 * r, .05, .2 * v, 1); },
  baa: (v, r) => { for (let k = 0; k < 7; k++) tone((430 - k * 9) * r * (k % 2 ? 1.07 : 1), .075, .055 * v, 'sawtooth', 400 * r, k * .065); }, maa: (v, r) => { for (let k = 0; k < 5; k++) tone((690 - k * 14) * r * (k % 2 ? 1.08 : 1), .06, .045 * v, 'sawtooth', 640 * r, k * .055); },
  cluck: (v, r) => [0, .17, .31].forEach((w, k) => tone((k === 2 ? 620 : 470) * r, .07, .08 * v, 'triangle', (k === 2 ? 800 : 380) * r, w)), cheep: (v, r) => [0, .13, .24].forEach(w => tone(2300 * r, .06, .05 * v, 'sine', 3100 * r, w)),
  crow: (v, r) => [[520, 700, .16, 0], [700, 720, .13, .19], [760, 980, .2, .34], [980, 560, .62, .55]].forEach(([a, b, l, w]) => tone(a * r, l, .075 * v, 'sawtooth', b * r, w)), sip: (v, r) => [0, .16, .3].forEach(w => tone(900 * r, .05, .06 * v, 'sine', 1500 * r, w)),
  gull: (v, r) => [0, .24, .46].forEach(w => tone(1250 * r, .2, .05 * v, 'sawtooth', 760 * r, w)),
  woof: (v, r) => [0, .17].forEach(w => { tone(330 * r, .1, .12 * v, 'sawtooth', 190 * r, w); tone(520 * r, .07, .06 * v, 'triangle', 260 * r, w); }), meow: (v, r) => { tone(560 * r, .16, .09 * v, 'triangle', 900 * r); tone(900 * r, .3, .09 * v, 'triangle', 480 * r, .15); }, purr: () => { for (let k = 0; k < 14; k++) tone(92 + k % 2 * 14, .07, .12, 'triangle', 70, k * .075); },
  skip: (v, r) => { thud(1900 * r, .05, .3 * v, 1.4); tone(880 * r, .07, .07 * v, 'sine', 1320 * r); }, flip: (v, r) => { thud(700 * r, .16, .35 * v, .7); thud(5200 * r, .34, .2 * v, .5); }, drip: (v, r) => tone(1100 * r, .07, .05 * v, 'sine', 1900 * r),
  flute: (v, r) => { const L = [[587, 659, 784], [784, 659, 587], [659, 784, 880], [587, 494, 587]][Math.floor(Math.random() * 4)]; L.forEach((f, k) => { tone(f, .62, .05 * v, 'sine', f * 1.004, k * .42); tone(f * 2, .4, .009 * v, 'sine', f * 2, k * .42); }); },
  sail: () => [392, 523, 587, 784].forEach((f, k) => tone(f, .55, .11, 'triangle', f, k * .2)),
  end: () => [392, 523, 659, 784, 1047].forEach((f, k) => tone(f, .7, .16, 'triangle', f, k * .16)), night: () => [440, 349, 294].forEach((f, k) => tone(f, .7, .09, 'sine', f, k * .24)), dawn: () => [392, 494, 587].forEach((f, k) => tone(f, .5, .09, 'sine', f, k * .16)),
};
// 비: 지붕과 풀잎에 내리는 고른 소리. 세기에 따라 천천히 커지고 작아져요
let wet = null, wetAt = -1; function rain(v) {
  if (!AC || AC.state !== 'running' || !wet && v <= 0) return; if (!wet) { wet = AC.createGain(); wet.gain.value = 0; wet.connect(out); for (const [type, f, a] of [['bandpass', 3000, .09], ['bandpass', 620, .24]]) { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = buf(3.3); s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = .5; g.gain.value = a; s.connect(b); b.connect(g); g.connect(wet); s.start(); } }
  if (Math.abs(v - wetAt) > .02) { wetAt = v; wet.gain.setTargetAtTime(v * .15, AC.currentTime, .9); } if (v > .3 && Math.random() < .03) play('drip', .15 + Math.random() * .25);
}
function play(k, v = 1) { if (!AC || !on || AC.state !== 'running') return; const n = performance.now(); if (n - (last[k] || 0) < 55) return; last[k] = n; S[k](v, .93 + Math.random() * .14); }
function near(k, x, y) { const V = APP.view; if (!V) return; const [px, py] = V.toScreen(x, y), d = Math.hypot(px - innerWidth / 2, py - innerHeight / 2) / Math.max(innerWidth, innerHeight); const v = SEA.clamp(1.15 - d * 1.5, 0, 1); if (v > .05) play(k, v * .7); }
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });   // 다른 창을 보는 동안은 조용히
window.SOUND = { wake, play, near, rain, ctx: () => AC, out: () => out, isOn: () => on, toggle() { on = !on; localStorage.setItem('seaside-new-sound', on ? 'on' : 'off'); wake(); if (out) out.gain.value = on ? .5 : 0; return on; } };
})();
