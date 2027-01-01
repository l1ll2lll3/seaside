// 유니티 편집기에서 플레이할 때 쓰는 규칙. 웹 판과 같은 sim.js와 auto.js를 돌려서, 마을이 저절로 살아가는 모습을 보내요
// 쓰는 법: Link.cs가 켜요. 저장 파일(json)의 자리를 주면 그 마을에서 시작해요
const fs = require('fs'), path = require('path'), at = p => path.join(__dirname, '../..', p);
const SEA = require(at('new/src/sim.js')); globalThis.SEA = SEA; globalThis.EVENING = require(at('new/src/evening.js')); const AUTO = require(at('new/src/auto.js')), { Feed, LEN, STEP } = require(at('3d/src/feed.js'));
const file = process.argv[2]; let sim = file && fs.existsSync(file) ? SEA.Sim.load(fs.readFileSync(file, 'utf8')) : new SEA.Sim(7); const speed = +process.env.SPEED || 1, auto = process.env.AUTO !== '0';
const feed = new Feed(), F = new Float32Array(LEN); feed.reset(sim); let acc = 0, rest = 1, ci = sim.home()[0], cj = sim.home()[1];
require('readline').createInterface({ input: process.stdin }).on('line', l => {
  const dt = Math.min(.25, (+l || 0) / 1000); acc += dt * speed; while (acc >= STEP) { feed.before(); sim.step(STEP); acc -= STEP; }
  if (auto && (rest -= dt * speed) < 0) { rest = 2; let a = AUTO.plan(sim); if (a && a.quiet) { AUTO.apply(sim, a); a = a.quiet; } if (a && a.type !== 'wait') AUTO.apply(sim, a); }
  for (const e of sim.events.splice(0)) feed.event(e);
  const T = sim.trips().find(T => ['sail', 'angle', 'feast'].includes(T.phase)), f = T && sim.shipOf(T), [ti, tj] = f ? [f.i, f.j] : sim.home(), k = 1 - Math.exp(-dt * 2); ci += (ti - ci) * k; cj += (tj - cj) * k;
  const room = sim.night && sim.indoors().length && process.env.ROOM !== '0' ? globalThis.EVENING.scene(sim) : null; sim.watch = true;        // 저녁이면 집 안을 보여 줘요
  feed.frame(F, { ci: room ? 203 : ci, cj: room ? 202.5 : cj, dist: 34, pitch: 38, fov: 26, rate: speed, focus: 0, width: 1200, room }, acc);
  const t = feed.take(); if (t) console.log(t); console.log('F|' + Array.from(F, v => Math.round(v * 1000) / 1000).join(','));
});
