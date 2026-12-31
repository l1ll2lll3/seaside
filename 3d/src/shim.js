// 바닷가 섬 3D 판 — 새 판의 view.js(누르고 끌고 맡기는 손 조작)를 고치지 않고 그대로 물려받으려고,
// 그 파일이 찾는 Phaser의 작은 셈 몇 가지만 여기서 채워요. 그림은 유니티가 그려요
(function () {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
window.Phaser = { Scene: class { constructor() {} }, Math: { Clamp: clamp, Linear: (a, b, t) => a + (b - a) * t, Vector2: class { constructor(x, y) { this.x = x; this.y = y; } }, Easing: { Sine: { InOut: t => t === 0 ? 0 : t === 1 ? 1 : .5 * (1 - Math.cos(Math.PI * t)) } } } };
// 저장: 새 판의 마을은 건드리지 않고 3D 판 자리에 따로 둬요. 처음 열면 새 판의 마을을 복사해 와서 이어요
const FROM = 'seaside-new-save', TO = 'seaside-3d-save', S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem;
try { if (get.call(localStorage, TO) === null && !get.call(localStorage, TO + '-own')) { const v = get.call(localStorage, FROM); if (v) { set.call(localStorage, TO, v); window.BROUGHT = true; } } } catch (e) {}
S.getItem = function (k) { return get.call(this, k === FROM ? TO : k); };
S.setItem = function (k, v) { return set.call(this, k === FROM ? TO : k, v); };
S.removeItem = function (k) { if (k === FROM) { set.call(this, TO + '-own', '1'); k = TO; } return del.call(this, k); };
})();
