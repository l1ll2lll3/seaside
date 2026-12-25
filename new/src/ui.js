// 바닷가 섬 새 판 — 버튼, 안내, 사람 칸, 저장. 글자는 모두 HTML이라 어느 화면에서나 또렷해요
(function () {
'use strict';
const { Sim, BUILD, GATHER, FOLK, GOALS, PREF, CHAPTERS } = SEA, SAVE = 'seaside-new-save';
const $ = s => document.querySelector(s), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const RES = { log: '통나무', stone: '돌', food: '먹을거리', copper: '구리', wheat: '밀', grill: '구운 생선', bread: '빵' }, MORE = ['copper', 'wheat', 'grill', 'bread'], ICON = { log: 0, stone: 3, food: 14, grill: 2, bread: 9, fish: 1, carrot: 10, berry: 5, chop: 7, mine: 8, pick: 5 };
const TOOLS = [['hand', '손'], ['chop', '베기'], ['mine', '캐기'], ['pick', '따기'], ['build', '짓기'], ['erase', '지우기']];
const HINT = { chop: ['벨 나무를 끌어서 칠해요', '한 그루만 눌러도 돼요'], mine: ['캘 바위와 돌멩이를 끌어서 칠해요', '하나만 눌러도 돼요'], pick: ['익은 열매와 다 자란 당근을 칠해요', '당근은 칠하지 않아도 손이 비면 거둬요'], erase: ['지울 표시나 터, 밭을 끌어서 칠해요', '다 지은 건물은 하나씩 눌러서 헐어요'] };
const art = (key, fr, k = 2, cls = '') => { const S = APP.art[key]; return `<i class="art ${cls}" style="width:${S.w * k}px;height:${S.h * k}px;background-image:url(${S.img.src});background-size:${S.w * S.n * k}px ${S.h * k}px;background-position:-${fr * S.w * k}px 0"></i>`; };
const item = (k, s = 2) => k === 'chop' || k === 'mine' || k === 'copper' || k === 'wheat' ? art('tools', { chop: 0, mine: 1, copper: 2, wheat: 3 }[k], s) : art('items', ICON[k], s);
const need = L => Object.entries(L).map(([k, n]) => `${RES[k]} ${n}개`).join(', ');
const ui = {
  modal: true, labels: new Map(), tick: 0, need, faces: new Map(),
  ready() {
    if (this.up) { this.people(true); this.pick('hand'); this.goal(); return; } this.up = true;
    $('#res').innerHTML = Object.keys(RES).map(k => `<div data-k="${k}" title="${RES[k]}"${MORE.includes(k) ? ' hidden' : ''}>${item(k, 1.5)}<b>0</b></div>`).join('') + '<div id="power" hidden><svg viewBox="0 0 16 16"><path d="M9 1L3 9h4l-1 6 7-9H9z"/></svg><b></b></div>'; $('#res').onclick = () => { if (!this.modal) this.stock(); };
    const bar = $('#tools'); for (const [k, name] of TOOLS) { const b = el('button', '', (k === 'build' ? `<i class="art" style="width:39px;height:36px;margin-top:-4px;background:url(${APP.art.hut.img.src}) -117px -2px/195px 45px"></i>` : ICON[k] !== undefined ? item(k) : k === 'hand' ? '<svg viewBox="0 0 24 24"><path d="M9 11V5a1.6 1.6 0 0 1 3.200 0v5l5 1.200c1.200.3 1.900 1.300 1.700 2.500L18 19.500c-.2 1-1 1.500-2 1.500h-4.500c-.8 0-1.500-.4-2-1L5 14.600c-.9-1.300.7-2.900 2-2L9 14z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>') + `<span>${name}</span>`); b.dataset.k = k; b.onclick = () => { APP.sound.wake(); APP.sound.play('tap'); AUTO.hold(12); this.pick(k); }; bar.append(b); }
    $('#speed').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; APP.sound.wake(); APP.sound.play('tap'); this.setSpeed(+b.dataset.s); });
    $('#menuBtn').onclick = () => this.menu(); $('#finish').onclick = () => { const T = APP.sim.trip; if (!AUTO.active() && T && T.phase === 'sail' && APP.view.tool === 'hand') { T.fast = true; APP.view.follow = true; } else if (AUTO.on && (AUTO.active() || APP.view.tool === 'hand')) AUTO.stop(); else if (AUTO.on) AUTO.resume(); else this.pick('hand'); }; $('#autoBtn').onclick = () => { APP.sound.wake(); APP.sound.play('tap'); AUTO.toggle(); }; $('#goal').onclick = () => { AUTO.hold(8); this.goalGo(); }; $('#arrow').onclick = () => { AUTO.hold(8); this.goalGo(); }; $('#idle').onclick = () => { const p = APP.sim.people.find(p => !p.job); if (p) this.personPop(p); };
    addEventListener('keydown', e => { if (this.modal) { if (e.key === 'Escape' && this.canClose) this.close(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; const n = +e.key; if (n >= 1 && n <= TOOLS.length) { AUTO.hold(12); this.pick(TOOLS[n - 1][0]); } else if (e.key === 'Escape') { if (AUTO.active()) AUTO.stop(); this.pick('hand'); } else if (e.key === ' ') { e.preventDefault(); this.setSpeed(APP.view.paused ? this.sp || 1 : 0); } });
    addEventListener('visibilitychange', () => { if (document.hidden) this.save(); }); addEventListener('pagehide', () => this.save());
    this.pick('hand'); this.people(true); this.goal(); this.setSpeed(1); this.title();
  },
  setSpeed(s) { const v = APP.view; v.paused = !s; if (s) { v.speed = s; this.sp = s; } for (const b of $('#speed').children) b.classList.toggle('on', +b.dataset.s === s); },

  // ---------- 도구 ----------
  unlocked() { return Object.keys(BUILD).filter(k => SEA.open(APP.sim, k)); },
  pick(k) {
    const v = APP.view; this.closePop(); $('#tray').hidden = true;
    if (k === 'build') { if (this.cur === 'build' && !v.what) { k = 'hand'; } else { this.cur = 'build'; v.setTool('hand'); this.tray(); this.sync(); return; } }
    this.cur = k; v.setTool(k); this.sync();
  },
  tray() {
    const T = $('#tray'), s = APP.sim, open = this.unlocked(); T.innerHTML = ''; T.hidden = false; const G = GOALS[s.goal];
    if (!open.length) T.append(el('p', 'none', '아직 지을 것이 없어요. 위의 할 일을 먼저 해 보세요.'));
    for (const k of open) { const B = BUILD[k], key = { dock: 'pier', field: 'crop', wheat: 'crop' }[k] || k, S = APP.art[key], fr = { hut: 3, mill: 3, store: 1, dock: 1, fire: 2, lamp: 1, field: 3, bridge: 1, raft: 1, fence: 5, wheat: 6 }[k], z = Math.min(1.5, 50 / S.h, 56 / S.w);
      const b = el('button', G && G.build === k ? 'want' : '', `<div class="pic">${art(key, fr, z, z < 1 ? 'soft' : '')}</div><b>${B.name}</b><div class="cost">${Object.entries(B.cost).map(([r, n]) => `<span class="${s.res[r] < n ? 'short' : ''}">${item(r, 1)}${n}</span>`).join('') || '<span>재료 없이</span>'}</div><small>${B.say}</small>`); b.onclick = () => { APP.sound.play('tap'); AUTO.hold(15); T.hidden = true; this.cur = 'build'; APP.view.setTool('place', k); this.sync(); }; T.append(b); }
    const w = T.querySelector('.want'); if (w) T.scrollLeft = w.offsetLeft - T.clientWidth / 2 + w.offsetWidth / 2;
  },
  sync() {
    const v = APP.view, cur = AUTO.active() ? AUTO.tool() : this.cur, idleHand = AUTO.on && !AUTO.active() && v.tool === 'hand' && !v.what && $('#tray').hidden; for (const b of $('#tools').children) b.classList.toggle('on', b.dataset.k === cur); const s0 = APP.sim.trip, H = $('#hint'); let t = null; H.classList.toggle('auto', AUTO.on); $('#finish').textContent = !AUTO.active() && s0 && s0.phase === 'sail' && v.tool === 'hand' ? '빨리 가기' : AUTO.active() || idleHand ? '끄기' : '다 했어요';
    if (AUTO.active()) t = AUTO.msg; else if (s0 && s0.phase === 'sail') t = [s0.to === 'home' ? '집으로 가고 있어요' : `${SEA.ISLES[s0.to]}으로 가고 있어요`, '마을 사람들은 하던 일을 계속해요']; else if (idleHand) t = ['직접 하는 동안 기다려요', '손을 떼면 자동이 이어서 해요']; else if (v.what) { const B = BUILD[v.what]; t = B.area ? ['밭으로 만들 땅을 네모나게 끌어요', '한 번에 여러 칸이 돼요'] : B.water ? ['땅에 붙은 물 위를 눌러요', '초록이면 놓을 수 있어요'] : [`${B.name} 놓을 땅을 눌러요`, B.many ? '여러 개를 이어서 놓아도 돼요' : '초록이면 놓을 수 있어요']; } else t = HINT[v.tool];
    H.hidden = !t; if (t) { $('#hint b').textContent = t[0]; $('#hint span').textContent = t[1]; }
  },

  // ---------- 할 일 ----------
  goal() {
    const s = APP.sim, G = GOALS[s.goal], box = $('#goal'); box.hidden = !G; if (!G) return; $('#goal b').textContent = G.title; $('#goal p').textContent = G.how; const P = G.prog && G.prog(s); $('#goal em').textContent = P ? `${Math.min(P[0], P[1])}/${P[1]}` : CHAPTERS[G.ch].name; $('#goal u').hidden = !G.find;
    for (const b of $('#tools').children) b.classList.toggle('want', b.dataset.k === G.tool && !(G.tool === 'build' && s.obj.some(o => o.kind === G.build) && G.build !== 'field'));
  },
  goalGo() { const p = APP.view.guidePoint(); const g0 = GOALS[APP.sim.goal]; if (p) { APP.view.goSee(p[0], p[1] + 20); if (g0 && (g0.sail || p[2].kind === 'raft')) this.raftPop(); return; } const G = GOALS[APP.sim.goal]; if (G && G.role) { const o = APP.sim.mills()[0]; if (o) { const [x, y] = APP.view.center(o); APP.view.goSee(x, y - 30); this.millPop(o); } return; } if (G && G.sail) { this.raftPop(); return; } if (G && G.tool) this.pick(G.tool); },
  // 뗏목으로 어디에 갈지, 장터에서 무엇을 바꿀지
  dealCard() {
    const s = APP.sim, show = o => Object.entries(o).map(([k, n]) => `${item(k, 1.5)}<b>${n}</b>`).join(' '), rows = SEA.DEALS.filter(D => !(D.once && s.got[D.id])).map(D => { const m = s.dealMax(D.id), L = D.once ? [1] : [...new Set([1, Math.ceil(m / 2), m])].filter(n => n > 0); return `<div class="deal"><span>${show(D.give)}</span><i>→</i><span>${D.get ? show(D.get) : `<b>${D.name}</b>`}</span><em>${m ? L.map(n => `<button data-d="${D.id}" data-n="${n}">${D.once ? '바꾸기' : `${Object.values(D.get)[0] * n}개`}</button>`).join('') : D.once ? '아직 모자라요' : '남는 게 모자라요'}</em></div>`; }).join('');
    this.card(`<h2>장터섬에서 바꾸기</h2><p class="sub">사람들이 짐을 뗏목에 싣고, 둘이 건너가서 바꿔 와요. 한 배에 ${SEA.LOAD}개까지 실어요. 저녁에 먹을 것은 남겨 둬요.${s.seaDay('market') ? '' : ' 오늘은 늦어서 짐만 싣고 내일 떠나요.'}</p>${rows}`, [['닫기', () => this.close(), 1]], true);
    for (const b of document.querySelectorAll('.deal button')) b.onclick = () => { if (s.trade(b.dataset.d, +b.dataset.n)) { APP.sound.play('mark'); this.close(); this.toast('짐을 뗏목에 실어요. 다 실으면 떠나요'); const [x, y] = APP.view.center(s.raft()); APP.view.goSee(x, y); } };
  },
  // 창고에 있는 것 모두, 어제 저녁상, 풍차의 힘
  stock() {
    const s = APP.sim, L = s.pantry(), row = (k, n, t) => `<div>${item(k, 1.5)}<span>${t}</span><b>${n}</b></div>`, W = s.power(), M = s.menu && Object.keys(s.menu).length ? Object.keys(s.menu).map(k => SEA.DISH[k]).join(', ') : '';
    this.card(`<h2>창고에 있는 것</h2><p class="sub">종류마다 ${s.cap()}개까지 쌓여요.</p><div class="stock">${row('log', s.res.log, '통나무')}${row('stone', s.res.stone, '돌')}${row('copper', s.res.copper, '구리')}${row('wheat', s.res.wheat, '밀')}${row('carrot', L.carrot, '당근')}${row('berry', L.berry, '열매')}${row('fish', L.fish, '생선')}${row('grill', s.res.grill, '구운 생선 · 두 끼')}${row('bread', s.res.bread, '빵 · 두 끼')}</div>${M ? `<p>어제 저녁상: ${M}${s.people.some(p => p.fed) ? '. 다들 기운이 나요!' : ''}</p>` : ''}${s.mills().length ? `<p>풍차: 지금 바람으로 힘 ${W.make}, 쓰는 힘 ${W.use}</p>` : ''}<p class="sub">저녁상에 세 가지가 오르면 다음 날 일이 빨라요.</p>`, [['닫기', () => this.close(), 1]], true);
  },
  millPop(o, sure) {
    const s = APP.sim, W = s.power(), P = $('#pop'); if (sure) return this.buildPop(o, true); this.closePop(); P.hidden = false; const say = o.role === 'flour' ? '방아를 돌려요. 바람이 세면 빨리 빻아요.' : o.role === 'light' ? `등불 ${W.lit}/${W.lamps}개를 밝혀요. 셋 넘게 켜지면 저녁에 더 일해요.` : '무엇을 할지 골라요. 풍차 하나가 한 가지를 해요.';
    P.innerHTML = `<b>풍차</b><p>${say} <b class="go">만드는 힘 ${W.make} · 쓰는 힘 ${W.use}</b></p>`; const R = el('div', 'prefs'); for (const [k, t] of [['flour', '방아'], ['light', '전등']]) { const b = el('button', o.role === k ? 'on' : '', t); b.onclick = () => { s.setRole(o, k); this.closePop(); this.toast(!o.role ? '풍차가 쉬어요' : k === 'flour' ? (s.got.wheat ? '방아를 달았어요. 밀을 가져오면 빵이 돼요' : '방아를 달았어요. 밀 씨앗은 장터섬에서 바꿔 와요') : W.lamps ? '전등을 켰어요. 밤이 환해져요' : '전등을 켰어요. 「짓기」에서 등불을 놓아요'); }; R.append(b); } const a = el('button', '', '헐기'), c = el('button', '', '닫기'); a.onclick = () => this.buildPop(o, true); c.onclick = () => this.closePop(); R.append(a, c); P.append(R);
  },
  buildPop(o, sure) {                           // 지은 것을 눌렀을 때: 무엇인지, 그리고 헐기
    if (o.kind === 'mill' && !sure) return this.millPop(o); const s = APP.sim, B = BUILD[o.kind]; this.closePop(); const P = $('#pop'), back = Object.entries(s.refund(o)).map(([k, n]) => `${RES[k]} ${n}개`).join(', '); P.hidden = false;
    P.innerHTML = `<b>${B.name}</b><p>${sure ? `정말 헐까요? ${back ? `${back}를 돌려받아요.` : ''}${o.kind === 'store' ? ` 쌓을 자리가 80개 줄어요.` : ''}` : B.say}</p>`; const R = el('div', 'prefs'), a = el('button', sure ? 'on' : '', '헐기'), b = el('button', '', sure ? '그만두기' : '닫기'); b.onclick = () => this.closePop();
    a.onclick = () => { if (s.night) { this.closePop(); return this.toast('밤에는 못 헐어요. 아침에 해요'); } if (!sure) { APP.sound.play('tap'); return this.buildPop(o, true); } this.closePop(); if (s.obj.includes(o) && s.raze(o)) this.toast(`${B.name}을(를) 헐었어요`.replace('을(를)', (B.name.charCodeAt(B.name.length - 1) - 0xac00) % 28 ? '을' : '를')); }; R.append(a, b); P.append(R);
  },
  raftPop() {                                   // 뗏목을 눌렀을 때: 어디로 갈지
    const s = APP.sim, f = s.raft(); if (!f) return; const T = s.trip; this.closePop(); const P = $('#pop'), R = el('div', 'prefs'), add = (t, fn, main, off) => { const b = el('button', main ? 'on' : '', t); b.disabled = !!off; b.onclick = fn; R.append(b); }, cargo = f.cargo ? Object.entries(f.cargo).map(([k, c]) => `${RES[k]} ${c}`).join(', ') : ''; let t = '';
    if (T && T.phase !== 'load') return this.toast(T.phase === 'board' ? '모두 타면 떠나요' : T.phase === 'deal' ? '장터에서 바꾸는 중이에요' : '바다를 건너는 중이에요');
    const go = to => () => { this.closePop(); if (s.sail(to)) { APP.sound.play('mark'); this.toast('모두 뗏목에 타면 떠나요'); } else this.toast(s.canSail(to)); };
    if (T) { t = `짐을 싣고 있어요 (${cargo || '아직 없음'} / ${Object.entries(T.deal.give).map(([k, n]) => `${RES[k]} ${n}`).join(', ')})${s.seaDay('market') ? '' : ' · 아침에 떠나요'}`; add('그만두기', () => { this.closePop(); s.stopLoad(); this.toast('실은 짐을 다시 내려요'); }); }
    else if (f.at !== 'home') { const why = s.canSail('home'); t = why || `모두 ${s.crewFor('home').length}명이 함께 타고 돌아가요.${cargo ? ` 실은 것: ${cargo}` : ''}`; add('함께 집으로', go('home'), 1, why); }
    else { const why = s.canSail('reed'), G = GOALS[s.goal], open = id => s.goal >= GOALS.findIndex(g => g.id === id), who = s.crewFor('reed').map(p => p.name).join(', '); t = why || `${cargo ? `실은 것: ${cargo}. ${s.canUnload() ? '손이 빈 사람이 내리고 있어요.' : '창고가 꽉 차서 못 내려요. 실은 채로 떠나도 돼요.'} ` : ''}어디로 갈까요? ${who} 둘이 타고, 마을 사람들은 하던 일을 계속해요.`; add('갈대섬', go('reed'), G && G.sail === 'reed', why); if (open('rock')) add('바위섬 · 돌과 구리', go('rock'), G && (G.sail === 'rock' || G.at === 'rock'), why); if (open('trade')) add('장터섬 · 바꾸기', () => { this.closePop(); this.dealCard(); }, G && G.sail === 'market', s.canSail('market')); }
    P.innerHTML = `<b>뗏목</b><p>${t}</p>`; P.hidden = false; add('닫기', () => this.closePop()); P.append(R);
  },

  // ---------- 사람 칸 ----------
  people(all) {
    const box = $('#people'), s = APP.sim; if (all) { box.innerHTML = ''; this.faces.clear(); }
    for (const p of s.people) { let f = this.faces.get(p.id); if (!f) { const S = p.look < 0 ? 'pfront' : 'vfront'; f = el('button', '', `<div class="face">${art(S, p.look < 0 ? 0 : p.look * 13, 2)}</div><div class="who"><b>${p.name}</b><span></span></div>`); f.onclick = () => { APP.sound.play('tap'); APP.focus === p ? this.closePop() : this.personPop(p); }; box.append(f); this.faces.set(p.id, f); }
      const t = s.doing(p), sp = f.querySelector('span'); if (sp.textContent !== t) sp.textContent = t; f.classList.toggle('rest', !p.job && !s.night); f.classList.toggle('hungry', p.hungry); f.classList.toggle('on', APP.focus === p); }
    const n = s.idleCount(), I = $('#idle'); const stop = ['log', 'stone', 'food'].find(r => s.full(r) && s.obj.some(o => (o.mark || o.ripe && o.kind === 'field') && SEA.givesOf(o)[r])); I.hidden = n === 0 || (!stop && (s.goal < 1 || AUTO.on)); if (n) I.textContent = stop ? this.fullText(stop) : `손이 빈 사람 ${n}명 · 일을 더 칠해 주세요`;
  },
  fullText(r) { return `${RES[r]} ${APP.sim.cap()}개가 꽉 차서 쉬어요 · 창고를 ${APP.sim.built('store') ? '하나 더 ' : ''}지어요`; },
  personPop(p) {
    this.closePop(); APP.focus = p; const [x, y] = VIEW.toW(p.i, p.j); APP.view.goSee(x, y); const P = $('#pop'); P.hidden = false; P.innerHTML = `<b>${p.name}</b><p>${p.hungry ? '배가 고파서 일이 느려요.' : p.rested ? '푹 자서 일이 빨라요.' : ''} <b class="go">나무나 돌을 누르면 이 사람이 바로 가요.</b></p>`; const R = el('div', 'prefs');
    for (const k in PREF) { const b = el('button', p.pref === k ? 'on' : '', PREF[k]); b.onclick = () => { p.pref = k; APP.sound.play('mark'); if (p.job && p.job.what !== 'find' && p.st === 'walk') APP.sim.free(p); APP.sim.wake(); this.toast(k === 'any' ? `${p.name}: 가까운 일부터 해요` : `${p.name}: ${PREF[k]} 해요`); this.closePop(); }; R.append(b); } P.append(R); this.people();
  },
  closePop() { $('#pop').hidden = true; APP.focus = null; },
  about(o) { const s = APP.sim, G = GATHER[o.kind], B = BUILD[o.kind]; let t; if (G) t = o.mark ? `${G.name} · 맡겨 둔 일이에요` : o.kind === 'bush' && !o.ripe ? '열매 덤불 · 며칠 뒤 다시 열려요' : `${G.name} · 「${TOOLS.find(t => t[0] === G.tool)[1]}」로 맡겨요`; else if (B) t = o.kind === 'field' && o.done ? (o.ripe ? `${o.crop === 'wheat' ? '밀이' : '당근이'} 다 자랐어요` : `${o.crop === 'wheat' ? '밀이' : '당근이'} 자라는 중 · ${Math.round(o.grow / SEA.GROW * 100)}%`) : o.done ? `${B.name} · ${B.say}` : s.lacks(o) ? `${B.name} 터 · ${need(s.lacks(o))} 더 필요해요` : `${B.name} 터 · 짓는 중`; else if (o.kind === 'cave') t = '무너진 굴이에요'; else if (o.kind === 'stall') t = '장터 가게 · 뗏목에 싣고 온 것을 바꿔 줘요'; else if (o.kind === 'yard') t = '짐터 · 창고를 지을 때까지 모은 것을 여기에 쌓아요'; else if (o.kind === 'stump') t = '그루터기 · 며칠 뒤 다시 자라요'; if (t) this.toast(t); },

  // ---------- 알림과 표시 ----------
  toast(t) { const T = $('#toast'); T.textContent = t; T.classList.remove('show'); void T.offsetWidth; T.classList.add('show'); },
  tip(t) { const T = $('#tip'); T.hidden = !t; if (t) { T.textContent = t[0]; const w = T.offsetWidth; T.style.transform = `translate(${Math.round(SEA.clamp(t[1] - w / 2, 6, innerWidth - w - 6))}px,${Math.round(Math.max(6, t[2] - 44))}px)`; } },
  fly(k, n, x, y) { if (x < -40 || y < -40 || x > innerWidth + 40 || y > innerHeight + 40) return; const f = el('div', 'fly', `${item(k, 1.5)}+${n}`), r = $(`#res [data-k=${k}]`).getBoundingClientRect(); f.style.left = x + 'px'; f.style.top = y + 'px'; document.body.append(f); const a = f.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-130%) scale(1.1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-140%) scale(1)', opacity: 1, offset: .5 }, { transform: `translate(${r.left + 14 - x}px,${r.top + 10 - y}px) scale(.7)`, opacity: .3 }], { duration: 950, easing: 'ease-in-out' }); a.onfinish = () => f.remove(); },
  onEvent(e) {
    const s = APP.sim;
    if (e.type === 'cast' || e.type === 'landed') this.sync();
    if (e.type === 'market') { this.sync(); this.say('장수', '어서 와요! 뭘 싣고 왔나 볼까요?'); } else if (e.type === 'dealt') { const g = e.deal.get, D = s.dealOf(e.deal.id); this.say('장수', D.once ? `${D.name}, 여기 있어요. ${D.say}!` : `좋은 물건이네요! ${Object.entries(g).map(([k, n]) => `${RES[k]} ${n}개`).join(', ')} 받아 가요.`); }
    if (e.type === 'cast') this.toast(e.to === 'home' ? '집으로 돌아가요' : `${SEA.ISLES[e.to]}으로 떠나요`); else if (e.type === 'nosail') this.toast('뗏목까지 갈 수 없어요. 바닷가에 길이 있는지 봐요');
    else if (e.type === 'landed') { const q = s.people.find(p => p.name === '순이'); if (e.to !== 'home') this.toast(`${SEA.ISLES[e.to]}에 닿았어요`); else if (q && !e.crew.includes(q)) this.say('순이', !s.got.met1 && e.crew.some(p => p.name === '꽃님') ? (s.got.met1 = 1, '모두 무사히 왔네요! 어서 와요, 꽃님.') : !s.got.met2 && e.crew.some(p => p.name === '돌쇠') ? (s.got.met2 = 1, '돌쇠까지! 이제 다섯이 다 모였어요.') : '어서 와요! 짐은 저희가 내릴게요.'); this.save(); }
    else if (e.type === 'joined') { this.people(); this.say(e.p.name, e.say); }
    else if (e.type === 'goal') { this.goal(); const c = $('#goal'); c.classList.remove('new'); void c.offsetWidth; c.classList.add('new'); if (e.next && e.next.ch > e.G.ch) setTimeout(() => this.chapter(e.next.ch), 1700); else if (e.next) this.toast(`해냈어요 · ${e.G.title}`); this.save(); }
    else if (e.type === 'built') { if (e.o.kind === 'store') this.toast(`이제 종류마다 ${s.cap()}개까지 쌓여요. 가까운 창고로 날라요`); else if (e.o.kind === 'dock') this.toast('할 일이 없을 때 여기서 물고기를 잡아요'); }
    else if (e.type === 'ripe') { if (performance.now() - (this.ripeAt || -1e9) > 20000) { this.ripeAt = performance.now(); this.toast(s.full('food') ? this.fullText('food') : `${e.o.crop === 'wheat' ? '밀이' : '당근이'} 다 자랐어요. 손이 빈 사람이 거둬요`); } }
    else if (e.type === 'full') this.toast(this.fullText(e.k));
    else if (e.type === 'dusk') { this.toast(s.built('fire') ? '저녁이에요. 모두 모닥불로 모여요' : '해가 져요. 오늘은 여기까지'); APP.sound.play('night'); }
    else if (e.type === 'squeeze') this.toast(`${e.p.name}: 건물 사이를 비집고 나와요`);
    else if (e.type === 'supper') this.toast(e.short ? `먹을거리가 ${e.short}개 모자라요. ${e.hungry}명은 내일 일이 느려요` : `저녁상: ${Object.keys(e.menu).map(k => SEA.DISH[k]).join(', ')}${e.good ? ' · 내일 기운이 나요' : ''}`);
    else if (e.type === 'morning') { this.toast(`${e.day}일째 아침${e.rested ? ` · ${e.rested}명이 오두막에서 푹 잤어요` : ''}`); APP.sound.play('dawn'); this.save(); }
    else if (e.type === 'end') setTimeout(() => this.ending(), 1600);
  },
  say(name, t) { const S = $('#say'); S.innerHTML = `<b>${name}</b>${t}`; S.hidden = false; clearTimeout(this.sayT); this.sayT = setTimeout(() => S.hidden = true, 5200); },
  label(id, html, x, y, cls) { let L = this.labels.get(id); if (!L) { L = { e: el('div', 'label'), h: '' }; $('#labels').append(L.e); this.labels.set(id, L); } L.seen = true; if (L.h !== html) { L.h = html; L.e.innerHTML = html; } if (L.c !== cls) { L.c = cls; L.e.className = 'label ' + (cls || ''); } L.e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`; },
  frame() {
    const v = APP.view, s = APP.sim; for (const L of this.labels.values()) L.seen = false;
    for (const q of v.spr.values()) { const o = q.o, B = BUILD[o.kind], isSite = B && !o.done && o.kind !== 'field' && o.kind !== 'lamp'; if (o.sailing) continue; if (!isSite && !FOLK[o.kind] && !o.stuck) continue; const [cx, cy] = v.center(o), [x, y] = v.toScreen(cx, cy - (isSite && o.kind === 'mill' ? (o.hp < B.beats * .5 ? 40 : 84) : FOLK[o.kind] ? 30 : isSite && o.w > 1 ? 34 : 18)); if (x < -80 || y < -40 || x > innerWidth + 80 || y > innerHeight + 80) continue;
      if (FOLK[o.kind]) this.label(o.id, o.mark ? '가고 있어요' : o.kind === 'wreck' ? '살려 줘요!' : (o.kind === 'lost3' || o.kind === 'lost2') && !s.people.some(p => SEA.isleAt(p.i, p.j) === SEA.isleAt(o.i, o.j)) ? '저 여기 있어요!' : '여기요!', x, y, 'call');
      else if (o.stuck && (o.mark || o.paid || !s.lacks(o))) this.label(o.id, '갈 길이 막혔어요', x, y, 'bad');
      else if (isSite) { const lack = s.lacks(o), n = s.crewOf(o).length; this.label(o.id, lack ? `<b>${B.name}</b>${Object.entries(lack).map(([k, c]) => item(k, 1) + c).join(' ')} 더 필요` : `<b>${B.name}</b>일손 ${n}/${B.crew}<div class="prog"><i style="width:${Math.round(o.hp / B.beats * 100)}%"></i></div>`, x, y, 'site'); } }
    for (const [id, name, C] of [['ripe', '당근', 'carrot'], ['ripew', '밀', 'wheat']]) { const R = s.obj.filter(o => o.kind === 'field' && o.ripe && (o.crop || 'carrot') === C); if (R.length) { const ci = R.reduce((n, o) => n + o.i, 0) / R.length, cj = R.reduce((n, o) => n + o.j, 0) / R.length, o = R.reduce((a, b) => Math.hypot(b.i - ci, b.j - cj) < Math.hypot(a.i - ci, a.j - cj) ? b : a), [cx, cy] = v.center(o), [x, y] = v.toScreen(cx, cy - 16); this.label(id, `<b>${name} ${R.length}칸</b>${s.full(C === 'wheat' ? 'wheat' : 'food') ? '넣을 자리가 없어요' : R.some(o => s.crewOf(o).length) ? '거두는 중' : s.night ? '아침에 거둬요' : '다 자랐어요'}`, x, y, ''); } }
    for (const [id, L] of this.labels) if (!L.seen) { L.e.remove(); this.labels.delete(id); }
    const G = v.guidePoint(), A = $('#arrow'); let show = false; if (G && !G[2].mark) { const [x, y] = v.toScreen(G[0], G[1] + 20), m = 46, top = 150, bot = innerHeight - 170; if (x < 10 || x > innerWidth - 10 || y < 60 || y > innerHeight - 90) { show = true; const cx = innerWidth / 2, cy = (top + bot) / 2, k = Math.min((innerWidth / 2 - m) / Math.max(1, Math.abs(x - cx)), (bot - top) / 2 / Math.max(1, Math.abs(y - cy))); A.style.transform = `translate(${cx + (x - cx) * k}px,${cy + (y - cy) * k}px)`; A.firstElementChild.style.transform = `rotate(${Math.atan2(y - cy, x - cx)}rad)`; } } A.hidden = !show || this.modal;
    const D = $('#demo'); if (v.demo && !this.modal) { const [x, y] = v.toScreen(...v.demo); D.hidden = false; D.style.transform = `translate(${x - 8}px,${y - 4}px)`; } else D.hidden = true;
    if ((this.tick = (this.tick + 1) % 12) === 0) { const c = s.cap(); for (const k in RES) { const e = $(`#res [data-k=${k}] b`), t = String(s.res[k] || 0); if (MORE.includes(k)) e.parentElement.hidden = !s.res[k]; if (e.textContent !== t) { e.textContent = t; const d = e.parentElement; d.classList.remove('up'); void d.offsetWidth; d.classList.add('up'); } e.parentElement.classList.toggle('full', s.res[k] >= c); }
      const h = Math.floor(s.hour), nt = h < 6 || h >= 19; $('#clock b').textContent = `${s.day}일째`; $('#clock span').textContent = nt ? '밤' : h < 11 ? '아침' : h < 16 ? '낮' : '저녁 무렵'; $('#clock i').style.width = SEA.clamp((s.hour - 6) / 14 * 100, 0, 100) + '%'; { const W = s.power(), on = s.mills().some(o => o.role), e = $('#power'); e.hidden = !on; if (on) { const t = `${W.use}/${W.make}`; if (e.lastChild.textContent !== t) e.lastChild.textContent = t; e.title = `풍차가 만드는 힘 ${W.make}, 쓰는 힘 ${W.use}`; } } this.people(); this.goal(); if (!$('#tray').hidden) for (const [n, b] of [...$('#tray').querySelectorAll('button')].entries()) { const B = BUILD[this.unlocked()[n]]; if (B) [...b.querySelectorAll('.cost span')].forEach((sp, q) => { const r = Object.keys(B.cost)[q]; if (r) sp.classList.toggle('short', s.res[r] < B.cost[r]); }); } }
    if (performance.now() - (this.saved || 0) > 10000 && !this.modal) this.save();
  },

  // ---------- 카드 ----------
  card(html, buttons, canClose) { const M = $('#modal'); this.modal = true; this.canClose = canClose; M.hidden = false; M.classList.remove('low'); const c = $('#card'); c.innerHTML = html; const r = el('div', 'row'); for (const [t, fn, main] of buttons) { const b = el('button', main ? 'main' : '', t); b.onclick = () => { APP.sound.wake(); APP.sound.play('tap'); fn(); }; r.append(b); } c.append(r); const m = c.querySelector('.main'); if (m) m.focus({ preventScroll: true }); },
  chapter(n) { const D = CHAPTERS[n]; if (!D || !D.lines || this.modal) return; this.closePop(); this.card(`<h2>${D.name}</h2>${D.lines.map(t => `<p>${t}</p>`).join('')}`, [['계속하기', () => this.close(), 1]], true); $('#modal').classList.add('low'); APP.sound.play('goal'); if (AUTO.on) { clearTimeout(this.chT); this.chT = setTimeout(() => { if (this.modal && AUTO.on) this.close(); }, 5200); } },
  close() { $('#modal').hidden = true; this.modal = false; },
  title() {
    const has = !!APP.loaded; this.card(`<h1>바닷가 섬</h1><p class="sub">새 판 · 만드는 중</p>${has ? `<p>${APP.sim.day}일째, ${APP.sim.people.length}명이 함께 지내고 있어요.</p>` : '<p>폭풍에 배가 부서졌어요. 같은 배에 탔던 순이, 바우, 꽃님, 돌쇠는 보이지 않아요. 그런데 멀리서 누가 부르는 소리가 들려요.</p>'}<p class="how"><b>나무, 돌, 열매를 그냥 누르세요.</b> 손이 빈 사람이 가서 짐터로 날라 와요. 여러 개는 아래 도구로 끌어서 한꺼번에 맡겨요.</p>`,
      has ? [['이어하기', () => this.close(), 1], ['처음부터', () => this.fresh()]] : [['시작하기', () => this.close(), 1], ['자동으로 보기', () => { this.close(); AUTO.start(); }]]);
  },
  menu() { const t = APP.view.touch; this.card(`<h2>쉬어 가기</h2><ul>${(t ? ['한 손가락으로 끌면 칠하고, 두 손가락으로 섬을 움직이거나 키워요.', '「손」일 때는 한 손가락으로 섬을 움직여요.'] : ['끌면 칠하고, 오른쪽 버튼으로 끌면 섬이 움직여요. W A S D로도 돼요.', '바퀴로 키우고 줄여요. 숫자 1~6은 도구, 스페이스는 멈춤이에요.']).concat(['「손」에서 나무, 돌, 열매를 누르면 맡겨지고, 다시 누르면 취소돼요.', '사람을 누른 다음 할 곳을 누르면 그 사람이 바로 가요.', '위의 「자동」을 누르면 할 일을 저절로 해요. 그동안 직접 해도 되고, 다시 누르면 꺼져요.', '저장은 저절로 돼요.']).map(x => `<li>${x}</li>`).join('')}</ul>`, [['계속하기', () => this.close(), 1], [APP.sound.isOn() ? '소리 끄기' : '소리 켜기', () => { APP.sound.toggle(); this.menu(); }], [{ low: '음악: 작게', mid: '음악: 보통', off: '음악: 끔' }[MUSIC.level()], () => { MUSIC.step(); this.menu(); }], ['처음부터', () => this.card('<h2>처음부터 할까요?</h2><p>지금 섬은 지워져요.</p>', [['그만두기', () => this.menu(), 1], ['지우고 새로 시작', () => this.fresh()]], true)]], true); },
  ending() { const s = APP.sim; APP.sound.play('end'); const m = s.obj.find(o => o.kind === 'fire' && o.done); if (m) { const [x, y] = VIEW.toW(m.i, m.j); APP.view.goSee(x, y + innerHeight * .16 / APP.view.zoom); } this.card(`<h2>다섯이 둘러앉은 저녁</h2><div class="crowd">${s.people.map(p => art(p.look < 0 ? 'pfront' : 'vfront', p.look < 0 ? 0 : p.look * 13, 3)).join('')}</div><p>${s.menu ? Object.keys(s.menu).map(k => SEA.DISH[k]).join(', ') : '따뜻한 저녁'}. 섬에 온 지 ${s.day}일째, 같은 배를 탔던 ${s.people.length}명이 한 상에 앉았어요.</p><p class="sub">바람이 차가워지기 시작했어요. 다음 장 「첫 겨울」은 만드는 중이에요.</p>`, [['계속 가꾸기', () => this.close(), 1], ['처음부터', () => this.fresh()]]); $('#modal').classList.add('low'); this.save(); },
  fresh() { AUTO.stop(true); try { localStorage.removeItem(SAVE); } catch (e) {} APP.loaded = false; APP.sim = new Sim(1 + Math.floor(Math.random() * 9999)); this.closePop(); for (const L of this.labels.values()) L.e.remove(); this.labels.clear(); this.faces.clear(); this.close(); APP.view.scene.restart(); this.sp = 1; for (const b of $('#speed').children) b.classList.toggle('on', b.dataset.s === '1'); },
  save() { try { localStorage.setItem(SAVE, APP.sim.save()); this.saved = performance.now(); } catch (e) {} },
};
window.UI = ui; window.SAVE_KEY = SAVE;
})();
