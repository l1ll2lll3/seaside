// 바닷가 섬 새 판 — 그림을 읽고, 저장을 불러오고, Phaser를 켜요
(function () {
'use strict';
const { Sim } = SEA, Q = new URLSearchParams(location.search);
window.APP = { sim: null, view: null, ui: UI, sound: SOUND, art: ART, dpr: Math.min(2, window.devicePixelRatio || 1), focus: null, loaded: false };
try { const s = !Q.has('new') && localStorage.getItem(SAVE_KEY); if (s) { APP.sim = Sim.load(s); APP.loaded = !!APP.sim; } } catch (e) { APP.sim = null; }
if (!APP.sim) APP.sim = new Sim(+Q.get('seed') || 1 + Math.floor(Math.random() * 9999));
Promise.all(Object.values(ART).map(S => new Promise((ok, no) => { S.img = new Image(); S.img.onload = ok; S.img.onerror = no; S.img.src = 'data:image/png;base64,' + S.src; delete S.src; }))).then(() => {
  const d = APP.dpr, size = () => [Math.max(1, Math.round(innerWidth * d)), Math.max(1, Math.round(innerHeight * d))], [w, h] = size();
  APP.game = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', width: w, height: h, scale: { mode: Phaser.Scale.NONE, zoom: 1 / d }, pixelArt: true, roundPixels: false, banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false }, scene: VIEW.Island });
  addEventListener('resize', () => { const [a, b] = size(); APP.game.scale.resize(a, b); });
}).catch(e => { document.getElementById('card').innerHTML = '<h2>게임을 열지 못했어요</h2><p>브라우저를 새로 고쳐 주세요.</p>'; console.error(e); });
})();
