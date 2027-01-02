// 바닷가 섬 — 오두막 안의 저녁. 누가 언제 어디서 무엇을 하는지를 시각만 보고 정해요
// 화면을 몰라서 새 판(room.js)과 3D 판(3d/src/feed.js)이 함께 써요. 방은 가로 8칸(x), 세로 7칸(y)이고 뒷벽은 x=0과 y=0이에요
(function (root) {
'use strict';
const SEA = root.SEA || require('./sim.js'), W = 8, D = 7, STEP = 2.5, clamp = SEA.clamp;      // STEP: 집 안에서 걷는 빠르기(1초에 몇 칸)
// 식탁을 빙 도는 길. 모든 자리는 이 네모 위의 한 점(gate)에서 드나들어요
const X0 = 1.75, X1 = 7.25, Y0 = 2.05, Y1 = 6.05, RW = X1 - X0, RH = Y1 - Y0, RING = 2 * (RW + RH), CORNER = [0, RW, RW + RH, 2 * RW + RH];
const onRing = (x, y) => y <= Y0 + .01 ? x - X0 : x >= X1 - .01 ? RW + y - Y0 : y >= Y1 - .01 ? RW + RH + X1 - x : 2 * RW + RH + Y1 - y;
const ringAt = s => { s = (s % RING + RING) % RING; return s < RW ? [X0 + s, Y0] : s < RW + RH ? [X1, Y0 + s - RW] : s < 2 * RW + RH ? [X1 - (s - RW - RH), Y1] : [X0, Y1 - (s - 2 * RW - RH)]; };
const P = (x, y, gx, gy, dx, dy, h = 0) => ({ x, y, g: [gx, gy], dir: [dx, dy], h });
const DOOR = P(7.2, .6, 7.25, Y0, 0, 1), HEARTH = P(3.3, 1.45, 3.3, Y0, 0, -1), SIDE = P(4.72, 1.25, 4.72, Y0, -1, 0), COUNTER = P(5.5, 1.25, 5.5, Y0, 0, -1), BARREL = P(6.35, 1.25, 6.35, Y0, 0, -1);
const SEATS = [P(4.5, 2.72, 4.5, Y0, 0, 1, .3), P(3.5, 2.72, 3.5, Y0, 0, 1, .3), P(5.5, 2.72, 5.5, Y0, 0, 1, .3), P(2.35, 3.7, X0, 3.7, 1, 0, .3), P(6.65, 3.7, X1, 3.7, -1, 0, .3), P(4.5, 4.72, 4.5, Y1, 0, -1, .3)];
const PLATE = [[4.5, 3.4], [3.5, 3.4], [5.5, 3.4], [3.05, 3.75], [5.95, 3.75], [4.5, 4.05]];        // 저마다의 접시 자리
const BUNK = [1.25, 3.4, 5.55], LEVEL = [.42, 1.38];        // 2층 침대 세 개의 가운데 y, 아래층과 위층의 높이
const bedAt = k => P(.55, BUNK[k >> 1], X0, Math.max(Y0, BUNK[k >> 1]), 0, 1, LEVEL[k & 1]), FLOOR = [P(3.1, 5.75, 3.1, Y1, 0, 1, .04), P(6.1, 5.75, 6.1, Y1, 0, 1, .04)];
function polyline(from, to) {                   // 지금 있는 자리에서 다음 자리까지: 길로 나가서, 가까운 쪽으로 돌아, 들어가요
  const L = [[from.x, from.y]]; if (from.g) L.push(from.g); const a = onRing(...(from.g || [from.x, from.y])), b = onRing(...to.g); let d = ((b - a) % RING + RING) % RING; const back = d > RING / 2; if (back) d -= RING;
  const C = CORNER.map(c => back ? (((a - c) % RING) + RING) % RING : ((c - a) % RING + RING) % RING).map((q, k) => [q, CORNER[k]]).filter(([q]) => q > .01 && q < Math.abs(d) - .01).sort((p, q) => p[0] - q[0]); for (const [, c] of C) L.push(ringAt(c)); L.push(to.g, [to.x, to.y]); return L;
}
function along(L, far) { for (let k = 1; k < L.length; k++) { const a = L[k - 1], b = L[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-4) continue; if (far < d) { const q = { x: a[0] + (b[0] - a[0]) * far / d, y: a[1] + (b[1] - a[1]) * far / d, dir: [(b[0] - a[0]) / d, (b[1] - a[1]) / d] }; if (k === 1 && L.length > 2) q.g = L[1]; else if (k === L.length - 1) q.g = L[k - 1]; return q; } far -= d; } return null; }
// 차례표(언제, 어디로, 무엇을)를 따라 지금 자리를 셈해요
function walk(list, t) {
  let at = list[0].at, t0 = list[0].t, cur = list[0], L = null, pos = null; for (let k = 1; k <= list.length; k++) { const n = list[k], end = n && n.t <= t ? n.t : t; pos = L ? along(L, Math.max(0, end - t0) * STEP) : null; if (!n || n.t > t) break; L = polyline(pos || at, n.at); at = n.at; t0 = n.t; cur = n; pos = null; }
  return pos ? { x: pos.x, y: pos.y, h: 0, dir: pos.dir, pose: 'walk', carry: cur.carry || '', item: cur } : { x: at.x, y: at.y, h: at.h, dir: at.dir, pose: cur.pose || 'stand', carry: '', item: cur };
}

// ---------- 오가는 말 ----------
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0 ? a : b), DRINK = { juice: '당근 주스', milk: '우유', water: '물', beer: '맥주', wine: '포도주', gjuice: '포도 주스', mak: '막걸리' }, pour0 = M => ['mak', 'beer', 'wine', 'gjuice', 'juice', 'milk'].find(k => M[k]) || 'water';
const TALE = [['순이', '할머니가 그러셨어요. 첫눈 오는 밤에 빈 소원은 봄에 이루어진대요.'], ['돌쇠', '굴속에서는 혼자라 그렇게 추웠는데, 오늘은 불도 있고 다들 있으니 하나도 안 추워요.'], ['꽃님', '갈대섬에 있을 때 밤마다 먼 바다에서 불빛을 봤어요. 우리 말고 또 누가 있는 걸까요?'], ['바우', '봄이 오면 더 큰 배를 만들고 싶어요. 이번에는 안 부서지는 걸로요.'], ['순이', '작년 겨울 생각나요? 이제는 눈이 와도 하나도 겁이 안 나요.'], ['돌쇠', '돌을 높이 쌓고 그 위에 불을 켜면 먼 배에서도 보일까요?']];
// 그날 있었던 일에서 고르는 이야기. [누가, 말, 그럴 만한가]. 앞의 것일수록 그날만의 일이에요
const GEARS = ['괭이', '호미', '후라이팬', '쇠못'];
const NEWS = (s, d, M) => [
  ['순이', '국물에 게 맛이 다 우러났어요. 뚝배기 바닥이 보일 때까지 먹을래요.', M.soup], ['돌쇠', '게 다리 속살은 이렇게 쏙 빼 먹는 거예요. 봐요, 쏙!', M.soup], ['바우', '크, 시원하다! 뜨거운데 왜 시원하다고 하는지 모르겠어요.', M.soup], ['꽃님', '게가 옆으로 달아나는데 저도 옆으로 뛰어야 잡히더라고요.', M.soup || d.crab > 0],
  ['순이', '오늘 파전, 두 번 다 한 번에 뒤집었어요. 이건 자랑해도 되죠?', d.jeon > 0], ['바우', '비 오는 날이 이렇게 좋은 줄 예전에는 몰랐어요.', d.jeon > 0 || s.wet()], ['돌쇠', '오늘 한 일: 늦잠, 파전, 낮잠. 아주 꽉 찬 하루였어요.', d.jeon > 0], ['꽃님', '비에 씻긴 섬에서 흙냄새가 나요. 창문 조금만 열어 둘까요?', s.wet()],
  ['돌쇠', '물수제비를 다섯 번 튕겼어요. 본 사람은 없지만 진짜예요.', s.people.some(p => p.name === '돌쇠' && p.playDay === s.day)], ['바우', '나무를 깎다 보니 새가 나왔어요. 만들려던 건 배였는데요.', s.people.some(p => p.name === '바우' && p.playDay === s.day)], ['꽃님', '풀피리를 불었더니 새가 대답했어요. 두 번이나요.', s.people.some(p => p.name === '꽃님' && p.playDay === s.day)], ['순이', '예쁜 조개를 주웠어요. 귀에 대면 바다가 들려요.', s.people.some(p => p.name === '순이' && p.playDay === s.day)],
  ['순이', '아직도 바닥이 흔들리는 것 같아요. 다들 안 그래요?', s.made.includes('뱃놀이')], ['꽃님', '돌아오는 길에 본 노을, 꿈에도 나올 것 같아요.', s.made.includes('뱃놀이')], ['바우', '오늘 배가 처음 물에 닿을 때, 솔직히 눈을 감았어요.', s.made.includes('나룻배')], ['돌쇠', '못 하나하나 내가 두드린 거예요. 그 배, 쉽게 안 부서져요.', s.made.includes('나룻배')],
  ['순이', `${josa((s.cat || { n: '나비' }).n, '이', '가')} 또 제 자리에 앉아 있어요. 비켜 달라고 했더니 하품만 해요.`, !!s.cat], ['바우', `${josa((s.cat || { n: '나비' }).n, '이', '가')} 오늘 쥐를 쫓아냈어요! 한 시간 일하고 종일 자네요. 부러워요.`, d.rats > 0], ['꽃님', '창고에서 바스락 소리가 나요. 장터에 고양이를 파는 사람이 있던데…', s.rats > 0 && !s.cat], ['돌쇠', '밀자루에 작은 이빨 자국이 있었어요. 쥐가 꼭 망치질한 것처럼 반듯하게 갉았더군요.', s.rats > 0 && !s.cat],
  ...s.obj.filter(o => o.herd && o.done).flatMap(o => o.herd.map(q => [['순이', '바우', '꽃님', '돌쇠'][q.n.charCodeAt(0) % 4], { shy: `${q.n} 말이에요, 해가 기울자마자 혼자 집에 들어가 있더라고요.`, brood: `${josa(q.n, '이', '가')} 오늘은 조약돌을 품고 있었어요. 꺼내려니까 화를 내요.`, glut: `${josa(q.n, '은', '는')} 밥 주는 발소리를 알아들어요. 제가 가면 벌써 와 있어요.`, climb: `${josa(q.n, '이', '가')} 또 지붕에 올라갔어요. 어떻게 올라가는지 아무도 못 봤대요.`, nap: `${josa(q.n, '은', '는')} 서서 졸다가 그대로 주저앉았어요. 한참 웃었네요.`, tail: `${josa(q.n, '이', '가')} 오늘도 친구 뒤만 졸졸 따라다녔어요.` }[q.h], (q.n.charCodeAt(0) + s.day) % 4 === 0])),
  ['순이', '털 깎은 양이 부끄러운지 쉼터 뒤에 숨어 있었어요. 너무 귀여워요.', d.wool > 0], ['돌쇠', '양털 깎는 가위는 내가 갈았어요. 한 번에 사악, 기분 좋죠?', d.wool > 0], ['꽃님', '이불 한 장에 코가 몇 개인지 알아요? 세다가 세 번이나 잠들었어요.', d.knit > 0], ['바우', '이 목도리, 누가 떠 준 거예요? 코끝까지 따뜻해요.', s.people.some(p => p.name === '바우' && p.scarf) && s.season() !== 'summer'], ['순이', '새 이불은 햇볕 냄새가 나요. 오늘은 일찍 잘래요.', s.got.quilt > 0 && d.knit > 0], ['돌쇠', '이불을 덮으니 장작이 덜 들어요. 굴속에서 떨던 때가 거짓말 같아요.', s.got.quilt > 2 && s.season() === 'winter'],
  ['순이', '갈대섬 닭은 알을 꼭꼭 숨겨 놔요. 찾으면 보물찾기에서 이긴 기분이에요.', d.hunt > 0], ['꽃님', '풀어 키운 닭의 알은 노른자가 주황빛이에요. 장터 장수가 눈을 동그랗게 뜨던걸요.', d.hunt > 0], ['바우', '얼룩이가 염소 등에 올라탄 거 봤어요? 염소는 아무렇지도 않던데요.', s.fowls().length > 0 && s.day % 2 === 0], ['돌쇠', '갈대섬 우물은 돌을 둥글게 맞추는 게 어려웠어요. 그래도 물맛은 최고예요.', !!s.well() && s.day % 3 === 1], ['꽃님', '갈대섬에 가면 아무것도 안 하고 앉아 있게 돼요. 염소들이 그러고 있거든요.', s.flock().length > 0 && s.day % 3 === 2], ['순이', '눈 오는 날 밀짚을 내려놓으니까 염소들이 줄을 서서 기다렸어요.', s.season() === 'winter' && !!s.rick() && s.rick().n > 5],
  ['순이', '염소젖 짤 때 콧노래를 부르면 더 잘 나와요. 진짜예요.', d.milk > 0 && s.flock().length], ['꽃님', '갈대섬이 이렇게 북적일 줄은 몰랐어요. 거기 혼자 있을 때는 바람 소리뿐이었는데.', s.flock().length > 2], ['바우', `${s.flock().length}마리가 쉼터에 옹기종기 모여 자는 걸 보니 하나 더 크게 지을 걸 그랬어요.`, s.flock().length > 4], ['순이', '달래가 내 소매를 씹었어요. 봐요, 구멍 났잖아요!', s.flock().some(o => o.name) && s.day % 3 === 0], ['돌쇠', '치즈는 겉은 단단한데 속은 부드러워요. 꼭 누구 같네요.', M.cheese], ['꽃님', '빵에 치즈를 얹어서 불에 살짝 녹여 봐요. 쭉 늘어나요!', M.cheese && M.bread], ['바우', '치즈 한 입, 포도주 한 모금. 오늘은 내가 왕이에요.', M.cheese && M.wine], ['돌쇠', '고기 굽는 냄새에 낮부터 배가 고팠어요.', M.gmeat],
  ['돌쇠', '다리는 누가 먹을래요? 아무도 말 안 하면 내가 먹어요.', M.chicken], ['순이', '바삭 소리 들었어요? 옆 섬까지 들렸을 거예요.', M.chicken], ['바우', '크, 이 맛에 하루 종일 나무를 베는 거죠.', M.beer], ['꽃님', '볼이 조금 따뜻해졌어요. 한 잔만 마셨는데요.', M.beer || M.wine], ['순이', '포도 주스 마시면 혀가 보라색이 돼요. 봐요, 메롱!', M.gjuice], ['꽃님', '포도주에서 지난여름 냄새가 나요.', M.wine], ['돌쇠', '포도 밟은 발이 아직도 보라색이에요. 이거 언제 지워져요?', d.wine > 0 || M.wine],
  ['바우', `먼바다에서 ${d.sea}마리를 낚았어요. 놓친 건 이만했어요, 정말로!`, d.sea > 0], ['순이', '뗏목 위에서 발을 담그고 있으면 아무 생각도 안 나요. 물고기가 물어도 몰라요.', d.sea > 0], ['돌쇠', '바닷가에 앉아만 있었는데 하루가 다 갔어요. 가끔은 이런 날도 있어야죠.', d.angle > 0], ['꽃님', `낚싯대 드리우고 ${d.angle}마리 잡았어요. 반은 졸다가요.`, d.angle > 1], ['순이', `아침에 그물을 당겼더니 ${d.net}마리나 들었어요! 팔이 아직 뻐근해요.`, d.net > 0],
  ['돌쇠', '이 후라이팬, 내가 두드린 거예요. 자루가 조금 삐뚤어도 잘 구워지죠?', M.fry && s.stat.fry < 3], ['순이', '각자 하나씩이라니! 노른자는 아껴 뒀다가 마지막에 먹을래요.', M.fry], ['바우', '가장자리가 바삭한 게 내 거예요. 아무도 손대지 말아요.', M.fry], ['꽃님', '아침에 닭장에서 꺼낸 달걀이에요. 아직 따뜻했어요.', M.fry],
  ['바우', `오늘 ${josa(s.made[s.made.length - 1] || '', '을', '를')} 다 만들었어요. 내일 낮에 다시 봐요, 꽤 튼튼해요.`, s.made.length && !['뱃놀이', '나룻배', '화덕', '염소 쉼터', '이불', '목도리'].includes(s.made[s.made.length - 1]) && !GEARS.includes(s.made[s.made.length - 1])], ['돌쇠', `${josa(s.made[s.made.length - 1] || '', '이', '가')} 손에 잘 맞던가요? 날은 내가 더 갈아 둘게요.`, GEARS.includes(s.made[s.made.length - 1])],
  ['바우', `나무를 ${d.tree}그루나 벴더니 어깨가 뻐근해요. 그래도 쌓인 걸 보면 든든해요.`, d.tree >= 4], ['돌쇠', `오늘 캔 돌이 ${d.stone}개예요. 그중 하나는 꼭 거북이처럼 생겼어요.`, d.stone >= 6], ['꽃님', '장터 장수가 우리 당근이 제일 달다고 했어요. 정말이에요!', d.deal > 0], ['순이', `열매를 ${d.berry}개 땄는데… 사실 두 개는 따면서 먹었어요.`, d.berry >= 3], ['순이', '화덕에서 막 꺼낸 빵이에요. 두드리면 통통 소리가 나요.', M.bread], ['돌쇠', '반죽은 돌 다루는 것보다 어려워요. 자꾸 손에 붙어서.', M.bread && d.bread > 0], ['꽃님', '빵 굽는 날은 온 섬에서 좋은 냄새가 나요. 갈매기도 모여들었어요.', d.bread > 0], ['바우', `통 ${Math.max(1, (s.brewery() && s.brewery().casks || []).length)}개가 지금도 뽀글거리고 있어요. 귀를 대면 들려요.`, s.brewery() && s.brewery().casks && s.brewery().casks.length], ['돌쇠', '화덕 벽돌 하나하나 내가 골랐어요. 오래 쓸 거예요.', s.made.includes('화덕')], ['꽃님', '생선 가시 조심해요. 천천히 먹어요, 밤은 길어요.', M.grill],
  ['순이', '눈 밟는 소리 들었어요? 꼭 누가 뒤에서 따라오는 것 같아요.', s.season() === 'winter'], ['꽃님', '창밖에 꽃잎이 날려요. 내일은 문을 열어 두고 일해요.', s.season() === 'spring'], ['바우', '곧 눈이 와요. 지붕 틈은 내가 낮에 다 막아 뒀어요.', s.season() === 'autumn' && s.year0], ['꽃님', '오늘 바다가 거울 같았어요. 이런 밤에는 별이 물에도 떠요.', s.season() === 'summer'],
  ['순이', '우리 배가 부서지던 날 생각나요? 그때는 이렇게 웃으며 밥 먹을 줄 몰랐어요.', s.people.length > 2], ['바우', '이 식탁, 다리 하나가 짧아요. 내일 꼭 고칠게요. 어제도 그랬지만요.', 1], ['꽃님', '갈대로 방석을 엮고 있어요. 다 되면 하나씩 줄게요.', 1], ['돌쇠', '가만히 들어 봐요. 파도가 숨 쉬는 것 같죠?', 1], ['순이', '내일은 제가 불 당번 할게요. 오늘은 너무 많이 태웠어요.', 1], ['바우', '설거지는 제일 늦게 먹은 사람이 하기로 했죠? 다들 왜 갑자기 빨라져요.', 1], ['돌쇠', '배부르고 등 따뜻하고. 더 바랄 게 없어요.', 1], ['꽃님', '창가에 조개껍데기를 올려 뒀어요. 누가 제일 먼저 알아채나 봤는데 아무도 모르네요.', 1],
];
function talk(s, L, T, M) {
  const has = n => L.some(p => p.name === n), out = [], day = {}; for (const k in s.stat) day[k] = s.stat[k] - (s.dawn[k] || 0); const say = (t, name, text) => out.push({ t, name, text }), cook = L[s.day % L.length], R = Math.abs(Math.imul(s.seed + 11, s.day * 7919 + 31));
  if (!Object.keys(M).length) { const q = L.find(p => p.name !== '나') || L[0]; say(2, q.name, '오늘은 상에 올릴 게 없네요. 내일은 먹을 것부터 구해요.'); return out; }
  if (M.fry) { const c = cook.name; say(1, c, c === '나' ? '다들 모여 봐요. 오늘은 계란 후라이예요!' : '오늘은 계란 후라이예요! 한 사람에 하나씩이에요.'); const o = L.filter(p => p !== cook && p.name !== '나'), q = o[R % Math.max(1, o.length)]; if (q) say(T.a * .5, q.name, ['지글지글 소리만 들어도 배고파요.', '노른자는 터뜨리지 말아 줘요!', '하얀 데가 부풀어요. 지금 뒤집… 아니, 그대로가 좋아요.'][R % 3]); }
  else if (cook.name !== '나') say(1.5, cook.name, M.soup ? '게가 빨개졌어요! 파만 송송 넣으면 끝이에요.' : M.chicken ? '겉은 바삭, 속은 촉촉하게. 거의 다 됐어요!' : M.gmeat ? '소금만 살짝 뿌려서 천천히 돌려 가며 구워요. 기름이 지글지글!' : M.grill ? '생선이 노릇노릇해요. 조금만 기다려요.' : M.bread ? '빵을 불에 살짝 데울게요. 겉이 바삭해져요.' : M.carrot ? '당근을 얇게 썰어 구우면 더 달아요.' : '열매가 잘 익었어요. 하나 집어 먹고 싶은 걸 참았어요.');
  const D = pour0(M), host = L.find(p => p.name === ['순이', '바우', '꽃님', '돌쇠'][s.day % 4]) || L.find(p => p.name !== '나') || L[0]; say(T.b, host.name, M.chicken && D === 'beer' ? '치킨에는 역시 맥주죠! 다들 잔 들어요, 건배!' : D === 'beer' ? '우리가 기른 밀로 빚은 맥주예요. 거품 넘쳐요, 건배!' : D === 'wine' ? '포도주는 천천히 마셔요. 좋은 하루였어요, 건배!' : D === 'water' ? '물잔이면 어때요. 오늘도 수고했어요, 건배!' : `${josa(DRINK[D], '으로', '로')} 건배! 오늘도 다들 수고했어요.`.replace('주스으로', '주스로'));
  const tale = s.season() === 'winter' && s.wood() > 0 ? TALE[((s.stat.winters || 0) * SEA.SLEN + s.seasonDay() - 1) % TALE.length] : null, pool = NEWS(s, day, M).filter(q => q[2] && has(q[0])), fresh = pool.filter(q => q[2] !== 1), calm = pool.filter(q => q[2] === 1), L3 = []; if (tale && has(tale[0])) L3.push(tale);
  const take = (A, n) => { const q = A.splice(n % Math.max(1, A.length), 1)[0]; if (q && L3.every(z => z[0] !== q[0] || z[1] !== q[1])) L3.push(q); }; if (fresh.length) { const last = L3.length ? L3[0][0] : '', A = fresh.filter(q => q[0] !== last), q = A[R % Math.max(1, A.length)]; if (q) take(fresh, fresh.indexOf(q)); } while (L3.length < 3 && (calm.length || fresh.length)) { const last = L3.length ? L3[L3.length - 1][0] : '', A = L3.length < 2 && fresh.some(q => q[0] !== last) ? fresh : calm.length ? calm : fresh, k = A.findIndex((q, z) => q[0] !== last && z >= R % A.length); take(A, k < 0 ? Math.max(0, A.findIndex(q => q[0] !== last)) : k); }
  L3.forEach((q, k) => say(T.c - 4 + k * 4.2, q[0], q[1])); return out;
}

// ---------- 한 장면 ----------
function times(s) { const M = s.menu || {}, a = M.fry ? 20 : M.chicken || M.soup ? 14 : 11; return { a, b: a + 4.4, c: a + 19.5, d: a + 28.4, end: a + 38 }; }        // a 요리 끝, b 건배, c 이야기, d 잠자리로
function scene(s) {
  const house = s.house(); if (!house) return null; const night = s.night, L = night ? s.people.filter(p => p.door === house.id && p.st !== 'aboard') : [], h = s.hour, M = night === 'gather' || !s.menu ? {} : s.menu, T = times(night === 'gather' ? {} : s), D0 = s.dusk || 19, E = Math.max(20, D0 + .6), perHour = SEA.DAY_SEC / 14;
  const t = !night ? -99 : night === 'gather' ? -(E - h) * perHour : night === 'eat' ? clamp((h - E) / (21.5 - E), 0, 1) * (T.end - .01) : T.end + ((h + 24 - 21.5) % 24) / 10 * SEA.NIGHT_SEC;
  const S = { on: true, t, T, menu: M, night, bunks: house.bunks || 1, work: house.order ? (house.lug ? 1 : 0) : -1, people: [], dishes: [], mugs: [], drink: pour0(M), bird: !!M.chicken, pan: null, fire: night ? 1 : .12, lamp: night ? 1 : 0, day: !night, line: null, title: '', sub: '', cam: { x: 4, y: 3.3, h: .6, z: 1 }, season: s.season(), hour: h };
  if (!night && s.wet()) {                      // 비 오는 날: 늦잠 자는 사람은 침대에, 비 구경하는 사람은 식탁에
    const In = s.people.filter(p => p.inside && p.door === house.id); In.forEach(p => { const k = s.people.indexOf(p), lie = !!p.late, q = lie ? k < 2 * S.bunks ? bedAt(k) : FLOOR[k % 2] : SEATS[k % 6]; S.people.push({ p, k: k % 6, x: q.x, y: q.y, h: q.h, dir: q.dir, pose: lie ? 'lie' : 'sit', carry: null, up: lie && k & 1 }); });
    if (In.length) { S.fire = .6; S.lamp = .35; const late = In.some(p => p.late); [S.title, S.sub] = [late ? '비 오는 아침' : '비 오는 날', late ? '빗소리를 들으며 늦잠을 자요' : '안에서 비 구경을 하며 쉬어요']; return S; }
  }
  if (!night) { S.title = '오두막 안'; S.sub = s.people.some(p => s.isle(p) === 'home') ? '낮에는 모두 밖에서 일해요' : '비어 있어요'; return S; }
  const n = L.length, food = Object.keys(M).length > 0, cook = food ? s.day % n : -1, helper = n > 1 && food ? (s.day + 1) % n : -1, pour = n > 2 && food ? (s.day + 2) % n : cook, done = t > T.d;
  L.forEach((p, k) => { if (!p.inside) return;
    const tin = Math.min(t, night === 'sleep' ? -5 : t - (s.t - (p.inT === undefined ? -99 : p.inT))), seat = SEATS[k % 6], list = [{ t: tin, at: DOOR }], go = (w, at, pose, carry) => list.push({ t: Math.max(w, list[list.length - 1].t + .01), at, pose, carry });
    if (night !== 'gather' && tin < 0) go(tin, seat, 'sit'); const t0 = Math.max(tin, .1);
    if (k === cook) { go(t0, HEARTH, 'cook'); go(T.a, seat, 'sit', 'plate'); } else if (k === helper) { go(t0, M.fry ? SIDE : COUNTER, M.fry ? 'hold' : 'work'); go(T.a + .7, seat, 'sit', 'plate'); } else go(tin, seat, 'sit');
    if (k === pour) { if (k !== cook) { go(T.a - 2.2, BARREL, 'work'); go(T.a + .4, seat, 'sit', 'mug'); } }
    if (night === 'sleep' || done) { const bed = p.inHut === false && night === 'sleep' ? null : k < 2 * S.bunks ? bedAt(k) : null; go(T.d + k * 1.15, bed || (s.beddable() > k ? DOOR : FLOOR[k % 2]), bed || s.beddable() <= k ? 'lie' : 'gone'); }
    const q = walk(list, t); if (q.pose === 'gone') return; const seated = q.item.pose === 'sit' && q.pose === 'sit'; let pose = q.pose; if (seated) pose = !food ? 'sit' : t < T.b ? 'sit' : t < T.b + 2.6 ? 'toast' : t < T.c - 4 ? 'eat' : 'talk';
    S.people.push({ p, k, x: q.x, y: q.y, h: q.h, dir: q.dir, pose, carry: q.carry, up: q.item.pose === 'lie' && k & 1 });
  });
  if (s.cat && s.cat.inn) {                     // 고양이: 불가에 앉아 있다가, 상이 차려지면 식탁 밑으로 와서 조르고, 다시 불가에서 자요
    const A = [[2.35, 1.1], [X0, Y0], [X0, 5.6], [3, 5.6]], len = [0]; for (let k = 1; k < 4; k++) len[k] = len[k - 1] + Math.hypot(A[k][0] - A[k - 1][0], A[k][1] - A[k - 1][1]); const far = food ? clamp((t - T.b - 2) * 1.7, 0, len[3]) - clamp((t - T.d + 3) * 1.7, 0, len[3]) : 0, out = t < T.d - 3, k = far <= 0 ? 0 : Math.min(2, len.findIndex((q, z) => far <= len[z + 1])), u = far <= 0 ? 0 : (far - len[k]) / (len[k + 1] - len[k]), go = far > 0 && far < len[3], dx = A[k + 1][0] - A[k][0], dy = A[k + 1][1] - A[k][1], m = Math.hypot(dx, dy) * (out ? 1 : -1);
    S.cat = { x: A[k][0] + dx * u, y: A[k][1] + dy * u, dir: go ? [dx / m, dy / m] : far > 0 ? [.7, -.7] : [.8, -.6], st: go ? 'walk' : far > 0 ? 'sit' : t > T.d ? 'nap' : t % 9 < 3 ? 'groom' : 'sit' };
  }
  if (!S.people.length) { S.title = '오두막 안'; S.sub = night === 'sleep' ? '' : '모두 집으로 오고 있어요'; S.lamp = night === 'sleep' ? 0 : 1; return S; }
  const served = t >= T.a + 2.6 && t < T.end - 2, left = clamp(1 - (t - T.b - 2.6) / (T.c - T.b + 1), 0, 1);        // left: 상에 남은 양
  if (food && served) { let c = 0; for (const k of ['soup', 'chicken', 'gmeat', 'grill', 'cheese', 'bread', 'egg', 'carrot', 'berry', 'fish']) if (M[k] && c < 4) S.dishes.push({ k, x: [4, 5, 3.55, 5.5][c], y: [3.72, 3.72, 3.85, 3.85][c++], left }); }
  if (food && t >= T.a + 2.6 && t < T.end - 2) for (let k = 0; k < n; k++) S.mugs.push({ k, x: PLATE[k][0] + (k < 3 ? .3 : 0), y: PLATE[k][1] + (k > 2 && k < 5 ? .28 : 0), egg: M.fry ? clamp(1 - (t - T.b - 3 - k * .3) / 6.5, 0, 1) : -1, left });
  // 후라이팬: 한 사람에 하나씩, 차례로 톡 깨서 익히고 접시에 담아요
  if (M.fry && t > 0 && t < T.a) { const t0 = 3.8, c = (T.a - .8 - t0) / n, q = (t - t0) / c, i = Math.floor(q); S.pan = q < 0 ? { i: 0, n, u: 0, heat: t / t0, done: 0 } : i < n ? { i, n, u: q - i, heat: 1, done: i } : { i: n, n, u: 1, heat: 1, done: n }; if (S.pan.u > .9) S.pan.done = Math.min(n, i + 1); }
  else if (M.fry && t >= T.a) S.pan = { i: n, n, u: 1, heat: 0, done: n };
  S.lamp = t < T.end - 1.2 ? 1 : clamp((T.end - t) / 1.2, 0, 1); S.fire = t < T.d ? 1 : clamp(1 - (t - T.d) / 12, .28, 1);
  const near = (x, y, h, z) => { S.cam = { x, y, h, z }; }; if (M.fry && t > 2.5 && t < T.a - .6) near(3.5, 1, .55, 1.75); else if ((M.chicken || M.soup) && t > 2.5 && t < T.a - .4) near(3.6, 1.2, .55, 1.5); else if (food && t > T.a + 2.4 && t < T.d + .6) near(4.4, 3.3, .6, 1.32);
  const U = S.pan, name = L[Math.max(0, cook)].name; if (night === 'gather') [S.title, S.sub] = ['해 질 무렵', s.cozy() ? '겨울에는 일찍 들어와 불가에서 몸을 녹여요' : '하나둘 집으로 들어와요'];
  else if (night === 'sleep') [S.title, S.sub] = ['깊은 밤', s.season() === 'winter' ? '눈은 소리 없이 쌓이고, 불씨가 방을 데워요' : '파도 소리만 들려요'];
  else if (!food) [S.title, S.sub] = ['빈 상', '오늘은 먹을 것이 없어요'];
  else if (t < T.a) [S.title, S.sub] = M.fry ? ['계란 후라이', U.u === 0 && !U.i ? `${josa(name, '이', '가')} 팬을 뜨겁게 달궈요` : U.i >= n ? '모두 접시에 담았어요' : U.u < .14 ? '달걀을 톡 깨요' : U.u < .42 ? '흰자가 하얗게 익어요' : U.u < .8 ? '가장자리가 바삭해져요' : `접시에 담아요 · ${Math.min(n, U.i + 1)}/${n}`] : [M.soup ? '게국 끓이기' : M.chicken ? '치킨 튀기기' : M.gmeat ? '염소구이' : '저녁 준비', `${josa(name, '이', '가')} ${M.soup ? t < 5.5 ? '가마솥에 게를 넣어요' : t < 9 ? '파를 송송 썰어 넣어요' : '보글보글, 국물이 우러나요' : M.chicken ? '닭을 노릇노릇 튀겨요' : M.gmeat ? '염소고기를 숯불에 구워요' : M.grill ? '생선을 구워요' : M.bread ? '빵을 데워요' : M.carrot ? '당근을 구워요' : '열매를 씻어요'}`.replace('나이 ', '내가 ').replace('나가 ', '내가 ')];
  else if (t < T.b) [S.title, S.sub] = ['저녁상', '상을 차리고 잔을 채워요']; else if (t < T.b + 2.6) [S.title, S.sub] = ['건배', S.bird && S.drink === 'beer' ? '치킨에 맥주' : `${DRINK[S.drink]} 한 잔씩`]; else if (t < T.c - 4) [S.title, S.sub] = ['저녁상', M.fry ? '계란 후라이를 하나씩 맛있게 먹어요' : Object.keys(M).filter(k => SEA.DISH[k]).map(k => SEA.DISH[k]).join(', ')];
  else if (t < T.d) [S.title, S.sub] = ['두런두런', '오늘 있었던 일을 나눠요']; else [S.title, S.sub] = ['잘 자요', s.beds(house) >= n ? '저마다 침대로 올라가요' : s.beddable() >= n ? '몇 명은 옆 오두막으로 자러 가요' : '몇 명은 바닥에 이불을 깔아요'];
  if (S.sub.startsWith('나가 ')) S.sub = '내가 ' + S.sub.slice(3);
  if (night === 'eat') { const Z = talk(s, L, T, M); for (const z of Z) if (t >= z.t && t < z.t + 3.9) { const q = S.people.find(o => o.p.name === z.name); if (q) S.line = { ...z, who: q }; } }
  return S;
}
root.EVENING = { scene, times, W, D, PLATE, BUNK, LEVEL, DRINK, TALE }; if (typeof module !== 'undefined') module.exports = root.EVENING;
})(typeof window !== 'undefined' ? window : globalThis);
