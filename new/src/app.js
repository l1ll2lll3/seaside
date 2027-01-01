// 바닷가 섬 — 휴대폰에 앱으로 설치하기. 보관함(sw.js)을 켜고, 게임이 다 켜지면 쓴 파일을 담아 두게 해요
(function () {
'use strict';
if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
addEventListener('load', async () => {
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const r = await navigator.serviceWorker.ready;
    const wait = setInterval(() => { if (!window.APP || !APP.view) return; clearInterval(wait); setTimeout(() => r.active.postMessage({ used: performance.getEntriesByType('resource').map(e => e.name.split('#')[0]).filter(u => !/\/sw\.js$/.test(u)) }), 3000); }, 1000);
  } catch (e) { }                                  // 보관함이 없어도 게임은 그대로 돼요
});
})();
