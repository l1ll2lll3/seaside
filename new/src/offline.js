// 바닷가 섬 — 앱으로 설치하면 쓰는 보관함. new/sw.js와 3d/sw.js가 불러요
// 인터넷이 되면 늘 새 것부터 받고, 안 되면 지난번에 받아 둔 것으로 열어요. 마을 저장(localStorage)은 건드리지 않아요
'use strict';
const HOME = new URL('./', self.registration.scope).href, ROOT = new URL('../', HOME).href, BOX = 'seaside-app-' + self.APP_NAME, OPT = { ignoreVary: true };
const HASHED = /\/build\/[0-9a-f]{10}\.[\w.]+$/;      // 내용이 바뀌면 이름도 바뀌는 큰 파일: 한 번 받으면 다시 안 받아요
const font = u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u), ours = u => u.startsWith(ROOT), fixed = u => HASHED.test(u) || u.startsWith('https://fonts.gstatic.com/');
let away = false;                                    // 이번에 열 때 인터넷이 없었나. 옛 파일과 새 파일이 섞이지 않게, 그렇다면 끝까지 받아 둔 것만 써요

const get = (u, how) => fetch(u, font(u) ? { mode: 'cors', credentials: 'omit' } : { cache: how, credentials: 'same-origin' });
const keep = async (u, r) => { if (r.ok) { const c = r.clone(); await (await caches.open(BOX)).put(u, c).catch(() => {}); } return r; };
const kept = async u => (await caches.open(BOX)).match(u, OPT);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range')) return; const u = q.url.split('#')[0];
  if (q.mode === 'navigate') { if (u.split('?')[0] === HOME || u.split('?')[0] === HOME + 'index.html') e.respondWith(door(e)); return; }
  if (!ours(u) && !font(u)) return; e.respondWith(file(e, u));
});
async function door(e) {                             // 첫 화면: 4초 안에 답이 없으면 받아 둔 것으로 열어요
  const old = await kept(HOME), net = get(HOME, 'no-cache'); net.catch(() => {});
  try { const r = await (old ? Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]) : net); if (!r.ok && old) throw 0; away = false; e.waitUntil(keep(HOME, r.clone())); return r; } catch (x) { if (!old) return Response.error(); away = true; return old; }
}
async function file(e, u) {
  if (away || fixed(u)) { const old = await kept(u); if (old) return old; }
  try { const r = await get(u, 'no-cache'); if (!away) e.waitUntil(keep(u, r.clone())); return r; } catch (x) { return await kept(u) || Response.error(); }
}
// 게임이 다 켜지면 쓴 파일의 이름을 보내 줘요. 아직 없는 것을 담고, 지난 판의 큰 파일은 버려요
self.addEventListener('message', e => { const L = e.data && e.data.used; if (Array.isArray(L) && !away) e.waitUntil(store([HOME, ...L])); });
async function store(L) {
  const box = await caches.open(BOX), want = new Set(L.filter(u => ours(u) || font(u)));
  for (const u of want) if (!await box.match(u, OPT)) try { await keep(u, await get(u, 'default')); } catch (x) { }
  if ([...want].some(u => HASHED.test(u))) for (const q of await box.keys()) if (HASHED.test(q.url) && !want.has(q.url)) await box.delete(q);
}
