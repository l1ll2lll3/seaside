// 바닷가 섬 3D 판 — 저장을 불러오고, 유니티를 켜고, 둘을 이어요
(function () {
'use strict';
const { Sim } = SEA, Q = new URLSearchParams(location.search), card = document.getElementById('card'), phone = matchMedia('(pointer: coarse)').matches;
window.APP = { sim: null, view: null, ui: UI, sound: SOUND, art: ART, dpr: Math.min(phone ? 1.5 : 2, window.devicePixelRatio || 1), focus: null, loaded: false };
try { const s = !Q.has('new') && localStorage.getItem(SAVE_KEY); if (s) { APP.sim = Sim.load(s); APP.loaded = !!APP.sim; } } catch (e) { APP.sim = null; }
if (!APP.sim) APP.sim = new Sim(+Q.get('seed') || 1 + Math.floor(Math.random() * 9999));
// 첫 카드의 글만 3D 판에 맞게 바꿔요
const paper = UI.card; UI.card = function (html, ...rest) { return paper.call(this, html.replace('새 판 · 만드는 중', window.BROUGHT ? '3D 판 · 새 판의 마을을 그대로 옮겨 왔어요. 새 판의 저장은 따로 남아 있어요' : '3D 판'), ...rest); };
const V = new VIEW3.Island3D(); V.init(); let up = false, dead = false;
const fail = (t, e) => { if (dead) return; dead = true; if (e) console.error(e); card.innerHTML = `<h2>게임을 열지 못했어요</h2><p>${t}</p><p><a href="../new/">가벼운 새 판으로 하기</a></p>`; document.getElementById('modal').hidden = false; };
window.SEASIDE = {                               // 유니티(unity/Assets/Plugins/Seaside.jslib)가 부르는 세 마디
  ready() { V.create(); up = true; },
  tick(F, ms) { if (!up || dead) return; try { V.tick(F, ms); } catch (e) { up = false; fail('규칙을 돌리다 멈췄어요. 새로 고침하면 마지막 저장부터 이어져요.', e); } },
  take() { return up ? V.feed.take() : ''; },
};
const bar = document.querySelector('#load i'), canvas = document.getElementById('unity'), test = document.createElement('canvas').getContext('webgl2');
if (!test) return fail('이 브라우저는 3D 화면(WebGL 2)을 열 수 없어요.');
const lose = test.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
canvas.addEventListener('webglcontextlost', () => fail('그림을 그리는 장치가 멈췄어요. 새로 고침하면 마지막 저장부터 이어져요.'));
const s = document.createElement('script'); s.src = UNITY.loader; s.onerror = () => fail('인터넷이 끊겼어요. 새로 고침해 주세요.');
s.onload = () => createUnityInstance(canvas, { arguments: [], dataUrl: UNITY.dataUrl, frameworkUrl: UNITY.frameworkUrl, codeUrl: UNITY.codeUrl, streamingAssetsUrl: 'StreamingAssets', companyName: 'seaside', productName: 'seaside-3d', productVersion: '1', devicePixelRatio: APP.dpr, matchWebGLToCanvasSize: true, showBanner: (m, t) => { if (t === 'error') fail('유니티를 켜다 멈췄어요.', m); else console.warn(m); } }, p => { bar.style.width = Math.max(4, p * 100) + '%'; }).then(u => { window.UNITY_APP = u; }).catch(e => fail('유니티를 켜다 멈췄어요. 새로 고침해 주세요.', e));
s.src && document.body.append(s);
})();
