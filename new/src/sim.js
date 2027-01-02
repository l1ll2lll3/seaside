// 바닷가 섬 새 판 — 게임 규칙. 화면을 전혀 모르므로 브라우저 없이 node로도 돌아가요 (tools/test_sim.js).
(function (root) {
'use strict';
const N = 100, HOME = 60, C = (HOME - 1) / 2, WIDE = 6.2;      // 온 바다는 100×100칸. 우리 섬은 왼쪽 위 60×60, 갈대섬은 서쪽 바다에 있어요
const REED = { i: 20, j: 74, r: 8.4 }, ROCK = { i: 80, j: 20, r: 9 }, MARKET = { i: 77, j: 62, r: 6.6 }, FAR = { reed: REED, rock: ROCK, market: MARKET };
const isleAt = (i, j) => { if (i < 61 && j < 61) return 'home'; let b = 'reed', bd = 1e9; for (const k in FAR) { const d = Math.hypot(i - FAR[k].i, j - FAR[k].j); if (d < bd) { bd = d; b = k; } } return b; }, ISLES = { home: '우리 섬', sea: '먼바다', reed: '갈대섬', rock: '바위섬', market: '장터섬' };
const WATER = 0, GRASS = 1, FLOWER = 2, SAND = 3, DIRT = 4, TILL = 5, BROOK = 6;   // BROOK: 개울. 물이지만 다리를 놓을 수 있어요
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 모을 수 있는 것: 어느 도구로, 얼마나 걸리고, 무엇이 나오나 ----------
const GATHER = {
  tree:    { tool: 'chop', name: '나무',   beats: 5, beat: .6, gives: { log: 2 } },
  pine:    { tool: 'chop', name: '소나무', beats: 5, beat: .6, gives: { log: 2 } },
  bigpine: { tool: 'chop', name: '큰 소나무', beats: 9, beat: .6, gives: { log: 4 } },
  rock:    { tool: 'mine', name: '바위',   beats: 7, beat: .6, gives: { stone: 3 } },
  pebble:  { tool: 'mine', name: '돌멩이', beats: 2, beat: .5, gives: { stone: 1 } },
  reed:    { tool: 'chop', name: '갈대',   beats: 2, beat: .45, gives: {} },
  copper:  { tool: 'mine', name: '구리 바위', beats: 9, beat: .6, gives: { copper: 2 } },
  rubble:  { tool: 'mine', name: '돌무더기', beats: 4, beat: .5, gives: { stone: 1 } },
  bush:    { tool: 'pick', name: '열매 덤불', beats: 4, beat: .5, gives: { food: 3 } },
  crab:    { tool: 'pick', name: '게', beats: 3, beat: .5, gives: { crab: 1 } },
  clam:    { tool: 'pick', name: '조개', beats: 4, beat: .5, gives: { clam: 2 } },
  octo:    { tool: 'pick', name: '낙지', beats: 6, beat: .5, gives: { octo: 1 } },
};
// ---------- 지을 수 있는 것 ----------
const BUILD = {
  fire:  { name: '모닥불', w: 1, cost: { log: 3, stone: 2 }, beats: 6,  crew: 2, opens: 'fire', say: '저녁마다 둘러앉아 밥을 먹어요' },
  hut:   { name: '오두막', w: 2, cost: { log: 8 },           beats: 26, crew: 4, opens: 'hut', say: '한 채에 모두 모여 살아요. 2층 침대를 더 들이면 여섯 명까지 자요' },
  field: { name: '밭',     w: 1, cost: {},                   beats: 4,  crew: 1, opens: 'field', say: '끌면 여러 칸을 한 번에 일궈요', area: true },
  wheat: { name: '밀밭',   w: 1, cost: {},                   beats: 4,  crew: 1, needs: 'wheat', say: '풍차 방아로 빵을 만들어요', area: true },
  grape: { name: '포도밭', w: 1, cost: {},                   beats: 5,  crew: 1, needs: 'grape', say: '주스를 짜고 포도주를 담가요', area: true },
  store: { name: '창고',   w: 2, cost: { log: 6, stone: 4 }, beats: 24, crew: 4, opens: 'store', say: '하나만 있어도 넉넉해요. 밭이나 숲 가까이 하나 더 지으면 덜 걸어요' },
  dock:  { name: '낚시터', w: 1, cost: { log: 4 },           beats: 10, crew: 2, opens: 'dock', say: '손이 빈 사람이 물고기를 잡아요', water: true },
  net:   { name: '그물',   w: 1, cost: { log: 4 },           beats: 8,  crew: 2, opens: 'net', say: '저녁에 쳐 두고 아침에 둘이 당겨요', water: true },
  lamp:  { name: '등불',   w: 1, cost: { log: 1, stone: 1 }, beats: 4,  crew: 1, opens: 'raft', say: '밤을 밝혀요', many: true },
  bridge:{ name: '다리',   w: 1, cost: { log: 6 },           beats: 16, crew: 3, opens: 'bridge', say: '개울을 건너요', over: true },
  raft:  { name: '뗏목',   w: 1, cost: { log: 12 },          beats: 30, crew: 3, opens: 'raft', say: '바다를 건너 다른 섬에 가요', water: true },
  boat:  { name: '나룻배', w: 1, cost: { log: 18 },          beats: 80, crew: 4, needs: 'nail', say: '쇠못으로 이은 배예요. 뗏목보다 빨라요. 뗏목은 낚싯배로 남아요', water: true, verb: '만들' },
  yacht: { name: '요트',   w: 1, cost: { log: 14 },          beats: 70, crew: 4, hide: true, say: '돛을 달아 모두 함께 타요', water: true, verb: '만들' },
  bed:   { name: '꽃밭',   w: 1, cost: { log: 1 },           beats: 3,  crew: 1, needs: 'deco', say: '마을이 환해져요', many: true, deco: true },
  fence: { name: '울타리', w: 1, cost: { log: 1 },           beats: 3,  crew: 1, needs: 'deco', say: '끌면 여러 칸을 이어 세워요', area: true, deco: true },
  snowman: { name: '눈사람', w: 1, cost: {},                 beats: 12, crew: 3, when: 'winter', say: '봄이 오면 녹아요', many: true, deco: true, verb: '만들' },
  coop:  { name: '닭장',   w: 3, cost: { log: 12 },          beats: 40, crew: 4, needs: 'hen', say: '당근을 먹고 달걀을 낳아요' },
  pen:   { name: '염소 우리', w: 3, cost: { log: 16, stone: 4 }, beats: 50, crew: 4, needs: 'goat', say: '당근을 먹고 우유를 내줘요' },
  forge: { name: '대장간', w: 2, cost: { log: 14, stone: 12 }, beats: 60, crew: 4, opens: 'forge', say: '돌쇠가 쇠를 두드려 후라이팬과 연장을 만들어요' },
  oven:  { name: '화덕',   w: 2, cost: { log: 4, stone: 14 }, beats: 50, crew: 4, opens: 'oven', say: '풍차에서 빻은 밀가루를 반죽해서 빵을 구워요', verb: '쌓' },
  brewery: { name: '양조장', w: 2, cost: { log: 16, stone: 8 }, beats: 64, crew: 4, opens: 'brewery', say: '밀로 맥주를, 포도로 포도주를 담가 나무통에 익혀요' },
  ranch: { name: '양 목장', w: 3, cost: { log: 14 },        beats: 44, crew: 4, needs: 'sheep', say: '풀을 뜯고 털이 자라요. 먹이는 안 줘도 돼요' },
  loom:  { name: '물레방', w: 2, cost: { log: 14, stone: 4 }, beats: 56, crew: 4, opens: 'loom', say: '양털로 실을 자아 이불과 목도리를 떠요' },
  dairy: { name: '치즈방', w: 2, cost: { log: 10, stone: 8 }, beats: 56, crew: 4, opens: 'dairy', say: '우유를 데우고 굳혀 치즈를 만들어요. 이틀 밤 익혀요' },
  fold:  { name: '염소 쉼터', w: 2, cost: { log: 8 }, beats: 40, crew: 2, hide: true, say: '갈대섬 염소들이 비와 눈을 피하는 곳이에요' },
  cote:  { name: '양 우리', w: 6, cost: { log: 40, stone: 20 }, beats: 150, crew: 4, hide: true, say: '양 이백 마리가 함께 자는 큰 우리예요. 다락에는 건초가 가득해요' },
  well:  { name: '우물', w: 1, cost: { stone: 8, log: 4 }, beats: 34, crew: 2, hide: true, verb: '파', say: '갈대섬 짐승들이 목을 축이는 곳이에요' },
  arbor: { name: '원두막', w: 3, cost: { log: 14, stone: 4 }, beats: 54, crew: 4, opens: 'brewery', say: '여름엔 그늘에서 낮잠을 자고, 비 오는 날엔 둘러앉아 파전을 부쳐요' },
  mill:  { name: '풍차',   w: 2, cost: { log: 30, stone: 20 }, beats: 170, crew: 4, opens: 'mill', say: '다 같이 짓는 큰 건물이에요' },
};
const FOLK = {
  wreck: { name: '순이', look: 0, hello: '부서진 배 밑에 갇혀 있었어요. 고마워요! 저도 도울게요.' },
  lost1: { name: '바우', look: 1, hello: '개울에 막혀서 며칠을 버텼어요. 나는 목수예요. 짓는 일은 맡겨요!' },
  lost3: { name: '꽃님', look: 2, hello: '갈대가 길을 막아 나갈 수가 없었어요. 데리러 와 줘서 고마워요!' },
  lost2: { name: '돌쇠', look: 3, hello: '굴이 무너져서 꼼짝 못 했어요! 돌 캐는 일이라면 맡겨요.' },
};
const PREF = { any: '알아서', chop: '나무 먼저', mine: '돌 먼저', eat: '먹을거리 먼저', build: '짓기 먼저' };
const BASE_CAP = 40, STORE_CAP = 1000, GROW = 110, WALK = 3.1, EAT = 2;
// 배: 뗏목은 낚싯배로 남고, 나룻배가 섬 사이를 다녀요. 나룻배에 돛을 달면 요트가 돼요. 값은 1초에 가는 칸
const SHIP = { raft: 2.3, boat: 3.1, yacht: 4.2 }, isShip = o => !!o && !!SHIP[o.kind], PUSH = .84;        // PUSH: 이만큼 만들고 나면 바다로 밀어 넣어요
const HOLD = { log: 4, stone: 4, food: 6, copper: 4, wheat: 6, flour: 6, grill: 6, bread: 6, egg: 8, milk: 8, cheese: 4, gmeat: 6, wool: 5, juice: 10, beer: 6, grape: 6, gjuice: 6, wine: 6, mak: 6, crab: 4, clam: 6, octo: 2, chicken: 4 }, PACK = 20, LOAD = 400;    // PACK: 뗏목에 싣고 내리는 짐은 한 번에 스무 개씩, LOAD: 뗏목에 싣는 가장 많은 양
// 장터섬에서 바꾸는 것. n번을 한 배에 실을 수 있어요
// 요리: 창고에서 재료를 들고 가서, 거기서 만들고, 다시 창고로 날라요. 요리 하나는 두 끼예요
const RECIPE = { grill: { at: 'fire', k: 'food', s: 'fish', n: 4, make: 4, beats: 7, name: '생선 굽기' }, flour: { at: 'mill', k: 'wheat', n: 6, make: 6, beats: 8, name: '밀 빻기' }, bread: { at: 'oven', k: 'flour', n: 6, make: 6, beats: 11, name: '빵 만들기' }, juice: { at: 'mill', k: 'food', s: 'carrot', n: 20, make: 10, beats: 8, name: '당근 주스 짜기' }, beer: { at: 'brewery', k: 'wheat', n: 6, make: 6, beats: 14, name: '맥주 빚기' }, mak: { at: 'brewery', k: 'wheat', n: 6, make: 6, beats: 14, name: '막걸리 빚기' }, gjuice: { at: 'mill', k: 'grape', n: 6, make: 6, beats: 7, name: '포도 주스 짜기' }, knit: { at: 'loom', k: 'wool', n: 3, make: 1, beats: 20, name: '뜨개질' }, cheese: { at: 'dairy', k: 'milk', n: 6, make: 4, beats: 14, name: '치즈 만들기' }, wine: { at: 'brewery', k: 'grape', n: 6, make: 6, beats: 14, name: '포도주 담그기' } };
// 빵과 맥주는 여러 차례를 거쳐요. to: 몇 번째 손놀림까지인가.  화덕에 넣은 빵은 저 혼자 익고(BAKE초), 통에 부은 맥주는 하룻밤, 포도주는 이틀 밤 익어요
const STEPS = { oven: [{ to: 5, name: '반죽하기' }, { to: 8, name: '빵 빚기' }, { to: 11, name: '화덕에 넣기' }], brewery: [{ to: 5, name: '맥아 담그기' }, { to: 10, name: '맥아즙 끓이기' }, { to: 14, name: '통에 붓기' }], loom: [{ to: 5, name: '털 빗기' }, { to: 11, name: '실 잣기' }, { to: 20, name: '뜨기' }], dairy: [{ to: 5, name: '우유 데우기' }, { to: 10, name: '우유 굳히기' }, { to: 14, name: '베보에 짜기' }], wine: [{ to: 6, name: '포도 밟기' }, { to: 10, name: '즙 짜기' }, { to: 14, name: '통에 붓기' }], mak: [{ to: 5, name: '밀 찌기' }, { to: 10, name: '누룩 섞기' }, { to: 14, name: '통에 안치기' }] }, stepsOf = (o, r) => r === 'wine' || r === 'mak' ? STEPS[r] : STEPS[o.kind], BAKE = 14, CASKS = 4, AGE = { wine: 1, cheese: 1 }, FLOCK = 8, GROWN = 3, FLEECE = 4, WARM = ['quilt', 'scarf', 'sweater', 'hat'], GRAIN = 40, NIGHTS = { beer: [1, 3], wine: [2, 6], mak: [1, 2] }, RICH = 2;        // NIGHTS: 술을 익히는 가장 짧은 밤과 가장 긴 밤, RICH: 하룻밤 더 익힐 때마다 오르는 값
//        // AGE: 하룻밤보다 더 익는 밤, FLOCK: 갈대섬에서 사는 가장 많은 염소, GROWN: 새끼가 다 크는 날 수, FLEECE: 털이 다 자라는 날 수, WARM: 양털로 뜨는 것, GRAIN: 밀이 이만큼 있으면 닭에게도 줘요
// 밭에 심는 것. 아무것도 안 적힌 밭은 당근이에요. grow: 당근보다 몇 배 오래 걸리나
const CROP = { wheat: { k: 'wheat', grow: 1, name: '밀' }, grape: { k: 'grape', grow: 1.5, name: '포도' } }, isPlot = k => k === 'field' || !!CROP[k], growOf = o => GROW * (CROP[o.crop] ? CROP[o.crop].grow : 1);
// 짐승: 여물통의 당근을 먹고(eat), per초마다 하나씩 내줘요. 사람이 당근을 날라다 채우고, 모인 것을 창고로 날라요
const HERD = { coop: { gives: 'egg', eat: 2, per: 9, n: 3, name: '닭' }, pen: { gives: 'milk', eat: 5, per: 13, n: 2, name: '염소' } }, TROUGH = 20, FULL = 8;
const DISH = { chicken: '치킨', gmeat: '염소구이', cheese: '치즈', fry: '계란 후라이', beer: '맥주', wine: '포도주', mak: '막걸리', soup: '해물탕', crab: '게', clam: '조개', octo: '낙지', gjuice: '포도 주스', grill: '구운 생선', bread: '빵', egg: '달걀', milk: '우유', juice: '당근 주스', carrot: '당근', berry: '열매', fish: '생선' };
// 값: 당근 하나를 1로 쳐요. 주스는 당근 두 개로 만드는데 네 개 값이에요
const VALUE = { food: 1, log: 1, stone: 2, grill: 3, egg: 3, juice: 4, bread: 4, wheat: 1, flour: 2, milk: 6, wool: 5, cheese: 12, gmeat: 8, copper: 10, grape: 2, gjuice: 5, beer: 5, mak: 6, wine: 8, wegg: 10, live: 40 }, SELL = ['food', 'wegg', 'live', 'wheat', 'flour', 'juice', 'gjuice', 'beer', 'mak', 'wine', 'egg', 'milk', 'cheese', 'gmeat', 'wool', 'bread', 'grill', 'log', 'stone'], BUY = ['log', 'stone', 'copper'];
// 2층 침대와 대장간: 한 사람이 재료를 안고 가서(lug) 내려놓고, 거기서 만들어요
const LUG = { brood: { k: 'egg', n: 3, name: '달걀' }, bunk: { k: 'log', n: 4, name: '통나무' }, ore: { k: 'stone', n: 6, name: '돌' } }, BUNKS = 3, SMITH = '돌쇠';
const GEAR = { pan: { name: '후라이팬', beats: 18, say: '달걀이 사람 수만큼 있으면 저녁에 하나씩 부쳐 먹어요' }, hoe: { name: '괭이', beats: 16, say: '밭을 두 배 빨리 일궈요' }, homi: { name: '호미', beats: 14, say: '당근과 밀을 더 빨리 거둬요' }, nail: { name: '쇠못', beats: 16, say: '「짓기」에서 나룻배를 만들 수 있어요' } };
const ONCE = { wheat: { price: 40, name: '밀 씨앗', say: '「짓기」에서 밀밭을 일굴 수 있어요' }, hen: { price: 60, name: '닭 세 마리', say: '「짓기」에서 닭장을 지을 수 있어요' }, grape: { price: 60, name: '포도나무', say: '「짓기」에서 포도밭을 일굴 수 있어요' }, goat: { price: 120, name: '염소 두 마리', say: '「짓기」에서 염소 우리를 지을 수 있어요' }, sheep: { price: 100, name: '양 세 마리', say: '「짓기」에서 양 목장을 지을 수 있어요' }, kid: { price: 80, name: '풀어 키울 염소 두 마리', say: '배를 누르고 「갈대섬에 염소 풀기」를 골라요' }, ewe: { price: 160, name: '양 떼 열 마리', say: '곧장 갈대섬 풀밭으로 데려갈게요' }, dog: { price: 100, name: '보더콜리 한 마리', say: '양몰이를 기가 막히게 해요. 곧장 갈대섬으로 데려갈게요' }, cat: { price: 60, name: '고양이 한 마리', say: '창고의 쥐를 쫓아 줘요' }, cloth: { price: 80, name: '돛천', say: '나룻배를 누르면 돛을 달 수 있어요' }, deco: { price: 40, name: '꽃밭과 울타리', say: '「짓기」에서 마을을 꾸밀 수 있어요' } };
// 짐승의 버릇과 이름. 버릇은 눈에 보이는 몸짓으로만 나타나고, 새끼는 대개 어미의 빛깔과 버릇을 닮아요
const HABIT = { shy: { name: '겁쟁이', say: '해가 기울면 제일 먼저 집에 들어가요' }, brood: { name: '품기 대장', say: '동그란 것만 보면 일단 품어요. 돌멩이도요' }, glut: { name: '먹보', say: '먹을 것 앞을 좀처럼 안 떠나요' }, climb: { name: '오르기 선수', say: '틈만 나면 지붕에 올라가요' }, nap: { name: '잠꾸러기', say: '걷다가도 털썩 앉아 졸아요' }, tail: { name: '졸졸이', say: '늘 누군가의 뒤를 따라다녀요' } }, HABITS = Object.keys(HABIT);
const KIN = { coop: { n: 3, h: ['shy', 'brood', 'glut'], names: ['콩이', '보리', '깨순이', '꼬미', '알록이', '수수', '조롱이', '팥순이', '밤톨이'] }, pen: { n: 2, h: ['climb', 'glut'], names: ['쑥이', '냉이', '도라지', '고들이', '씀바귀', '민들레'] }, ranch: { n: 3, h: ['nap', 'tail', 'shy'], names: ['구름이', '솜이', '몽실이', '보슬이', '뭉치', '하품이', '포근이', '눈송이'] } }, RATS = 4;
// 거래 하나: '주는 것>받는 것'. 주는 것을 안 쓰면 먹을거리예요
function dealFor(id, more = 0) {
  if (id === 'logstone') id = 'log>stone'; const [g, r] = id.includes('>') ? id.split('>') : ['food', id], v = (VALUE[g] || 0) + more; if (!VALUE[g] || g === r) return null; if (ONCE[r]) return { id, give: { [g]: Math.ceil(ONCE[r].price / v) }, once: true, key: r, name: ONCE[r].name, say: ONCE[r].say };
  if (!BUY.includes(r)) return null; let n = g === 'live' || g === 'wegg' ? 1 : VALUE[g] === 1 ? 20 : 10; if (more) return { id, give: { [g]: n }, get: { [r]: Math.floor(n * v / VALUE[r]) } }; if (n === 1) { while (n * v % VALUE[r]) n++; return { id, give: { [g]: n }, get: { [r]: n * v / VALUE[r] } }; } while (n * v % VALUE[r]) n += 10; return { id, give: { [g]: n }, get: { [r]: n * v / VALUE[r] } };
}    // 한 사람이 한 번에 나르는 양
const ALIVE = new Set(['kid', 'fowl', 'ewe', 'dog']);      // 배에 타지만 창고에 내리지 않는 짐승
const DAY_SEC = 150, NIGHT_SEC = 20;          // 낮(6~20시)은 150초, 밤은 20초 만에 지나가요
// 계절: 6장부터 사흘씩 돌아와요. 봄에는 빨리 자라고, 가을에는 하나씩 더 거두고, 겨울에는 자라지 않고 배도 못 떠요
const SEASONS = ['autumn', 'winter', 'spring', 'summer'], SEASON = { autumn: '가을', winter: '겨울', spring: '봄', summer: '여름' }, SLEN = 3, WOOD = 3;      // SLEN: 한 계절의 날 수, WOOD: 겨울밤에 한 사람 몫의 장작
const SOLID_WALKABLE = new Set(['stump', 'field', 'yard', 'bridge', 'bed', 'fence']);

// ---------- 할 일 (위에서부터 하나씩) ----------
const toolOf = o => o.kind === 'field' ? 'pick' : GATHER[o.kind] ? GATHER[o.kind].tool : null, givesOf = o => o.kind === 'field' ? (CROP[o.crop] ? { [CROP[o.crop].k]: 2 } : { food: 2 }) : GATHER[o.kind] ? GATHER[o.kind].gives : {};
const GOALS = [
  { id: 'chop',  ch: 1, title: '나무 3그루 베기', how: '나무를 하나씩 눌러요. 「베기」로 끌면 한꺼번에 맡겨요. 베면 짐터로 날라요.', tool: 'chop', done: s => s.stat.tree >= 3, prog: s => [s.stat.tree, 3] },
  { id: 'mine',  ch: 1, title: '돌 4개 모으기', how: '돌멩이나 바위를 눌러요. 「캐기」로 끌어도 돼요.', tool: 'mine', done: s => s.stat.stone >= 4, prog: s => [s.stat.stone, 4] },
  { id: 'fire',  ch: 1, title: '모닥불 놓기', how: '「짓기」에서 모닥불을 골라 빈 땅에 놓아요.', tool: 'build', build: 'fire', done: s => s.built('fire') > 0 },
  { id: 'soon',  ch: 1, title: '난파선 살피기', how: '바닷가 난파선에서 누가 불러요. 그 사람을 눌러요.', find: 'wreck', done: s => s.found('wreck') },
  { id: 'berry', ch: 1, title: '열매 9개 따기', how: '열매 덤불을 누르거나 「따기」로 칠해요. 둘이 나눠 가요.', tool: 'pick', done: s => s.stat.berry >= 9, prog: s => [s.stat.berry, 9] },
  { id: 'hut',   ch: 2, title: '오두막 짓기', how: '「짓기」에서 오두막을 놓아요. 손이 빈 사람은 모두 와서 거들어요.', tool: 'build', build: 'hut', done: s => s.built('hut') > 0 },
  { id: 'field', ch: 2, title: '밭 6칸 일구기', how: '「짓기」에서 밭을 고르고, 땅을 네모나게 끌어요.', tool: 'build', build: 'field', done: s => s.fields() >= 6, prog: s => [s.fields(), 6] },
  { id: 'bridge', ch: 2, title: '개울에 다리 놓기', how: '남쪽 개울 건너에서 누가 손을 흔들어요. 「짓기」에서 다리를 골라 개울 위를 눌러요.', tool: 'build', build: 'bridge', done: s => s.built('bridge') > 0 || !s.brook() || s.found('lost1') },
  { id: 'bau',   ch: 2, title: '손을 흔드는 사람 찾기', how: '바우 같아요! 그 사람을 누르면 데리러 가요.', find: 'lost1', done: s => s.found('lost1') },
  { id: 'bunk',  ch: 2, title: '2층 침대 들이기', how: '셋이 되니 잘 자리가 모자라요. 오두막을 누르고 「2층 침대 들이기」를 골라요. 통나무 4개가 들어요.', bunk: true, done: s => s.snug(), prog: s => [s.beds(s.house()), s.people.length] },
  { id: 'store', ch: 2, title: '창고 짓기', how: '짐터에는 40개까지만 쌓여요. 창고를 하나 지으면 1000개까지 넉넉해요.', tool: 'build', build: 'store', done: s => s.built('store') > 0 },
  { id: 'raft',  ch: 3, title: '뗏목 엮기', how: '「짓기」에서 뗏목을 골라 땅에 붙은 바다 위를 눌러요.', tool: 'build', build: 'raft', done: s => s.built('raft') > 0 || s.found('lost3') },
  { id: 'sail',  ch: 3, title: '갈대섬으로 떠나기', how: '뗏목을 누르고 「갈대섬」을 골라요. 나와 바우가 타요.', sail: 'reed', done: s => s.found('lost3') || (s.ship() && s.ship().at === 'reed') },
  { id: 'flower', ch: 3, title: '갈대밭에서 꽃님 찾기', how: '갈대가 길을 막아요. 갈대를 눌러 베어 내고, 부르는 사람을 눌러요.', find: 'lost3', cut: 'reed', done: s => s.found('lost3') },
  { id: 'back',  ch: 3, title: '함께 집으로', how: '뗏목을 누르고 「집으로」를 골라요. 셋이 같이 타요.', sail: 'home', done: s => s.found('lost3') && !s.trip && s.people.every(p => isleAt(p.i, p.j) === 'home') },
  { id: 'dock',  ch: 4, title: '낚시터 놓기', how: '「짓기」에서 낚시터를 골라 물가에 놓아요.', tool: 'build', build: 'dock', done: s => s.built('dock') > 0 },
  { id: 'trade', ch: 4, title: '장터섬에서 바꾸기', how: '남는 것을 뗏목에 싣고 가서 바꿔요. 뗏목을 누르고 「장터섬」을 골라요.', sail: 'market', deal: true, done: s => (s.stat.deal || 0) > 0 },
  { id: 'rock',  ch: 4, title: '바위섬으로 떠나기', how: '동쪽 바위섬 굴에서 누가 두드리는 소리가 나요. 뗏목을 누르고 「바위섬」을 골라요.', sail: 'rock', done: s => (s.stat.copper || 0) >= 4 || (s.ship() && s.ship().at === 'rock') },
  { id: 'dol',   ch: 4, title: '무너진 굴에서 돌쇠 찾기', how: '돌무더기를 눌러 치우고, 부르는 사람을 눌러요.', find: 'lost2', cut: 'rubble', done: s => s.found('lost2') },
  { id: 'ore',   ch: 4, title: '구리 4개 캐기', how: '푸른 줄이 있는 바위가 구리예요. 캐면 뗏목에 실려요.', at: 'rock', take: 'copper', done: s => (s.stat.copper || 0) >= 4, prog: s => [s.stat.copper || 0, 4] },
  { id: 'back2', ch: 4, title: '함께 집으로', how: '뗏목을 누르고 「집으로」를 골라요.', sail: 'home', done: s => !s.trip && s.people.every(p => isleAt(p.i, p.j) === 'home') },
  { id: 'mill',  ch: 4, title: '다 같이 풍차 세우기', how: '통나무 30개, 돌 20개가 들어요. 놓기만 하면 네 사람이 함께 지어요.', tool: 'build', build: 'mill', done: s => s.built('mill') > 0 },
  { id: 'grill', ch: 5, title: '생선 굽기', how: '낚시터에서 잡은 생선을 모닥불에서 구워요. 손이 비면 저절로 해요.', done: s => (s.stat.grill || 0) > 0 },
  { id: 'net',   ch: 5, title: '그물 치기', how: '「짓기」에서 그물을 골라 바닷가 물 위에 놓아요. 저녁에 쳐 두면 아침에 둘이 당겨 올려요.', tool: 'build', build: 'net', done: s => s.built('net') > 0 },
  { id: 'seed',  ch: 5, title: '밀 씨앗 바꿔 오기', how: '뗏목을 누르고 「장터섬」에서 밀 씨앗을 골라요. 먹을거리 40개가 들어요.', sail: 'market', deal: 'wheat', done: s => !!s.got.wheat },
  { id: 'wheat', ch: 5, title: '밀밭 6칸 일구기', how: '「짓기」에서 밀밭을 고르고, 땅을 네모나게 끌어요.', tool: 'build', build: 'wheat', done: s => s.fields('wheat') >= 6, prog: s => [s.fields('wheat'), 6] },
  { id: 'flour', ch: 5, title: '풍차에 방아 달기', how: '풍차를 누르고 「방아」를 골라요. 바람이 세면 빨리 빻아요.', role: 'flour', done: s => s.obj.some(o => o.kind === 'mill' && o.role === 'flour') },
  { id: 'oven',  ch: 5, title: '화덕 쌓기', how: '풍차가 밀을 밀가루로 빻아요. 그 밀가루로 빵을 구울 화덕을 「짓기」에서 놓아요.', tool: 'build', build: 'oven', done: s => s.built('oven') > 0 },
  { id: 'bread', ch: 5, title: '빵 6개 굽기', how: '손이 빈 사람이 풍차에서 밀을 빻고, 화덕에서 반죽해 구워요. 화덕을 누르면 굽는 모습을 볼 수 있어요.', done: s => (s.stat.bread || 0) >= 6, prog: s => [s.stat.bread || 0, 6] },
  { id: 'beds',  ch: 5, title: '한집에서 모두 자기', how: '오두막을 더 짓지 않아도 돼요. 오두막을 누르고 2층 침대를 들이면 다섯이 한집에서 자요.', bunk: true, done: s => s.snug(), prog: s => [s.beds(s.house()), s.people.length] },
  { id: 'feast', ch: 5, title: '세 가지 오른 저녁상', how: '구운 생선, 빵, 당근처럼 세 가지가 오르면 다음 날 기운이 나요.', done: s => (s.stat.feast || 0) > 0 },
  { id: 'brewery', ch: 5, title: '양조장 짓기', how: '남는 밀로 맥주를 빚을 곳이에요. 「짓기」에서 양조장을 놓아요.', tool: 'build', build: 'brewery', done: s => s.built('brewery') > 0 },
  { id: 'beer',  ch: 5, title: '첫 맥주로 건배', how: '손이 빈 사람이 맥아를 담그고 끓여서 통에 부어요. 하룻밤 익으면 따라 마셔요. 사람 수만큼 모이면 저녁에 건배해요.', done: s => (s.stat.cheers || 0) > 0, prog: s => [s.res.beer, s.people.length] },
  { id: 'hen',   ch: 5, title: '닭 데려오기', how: '남는 당근을 싣고 장터섬에 가서 닭 세 마리와 바꿔요. 먹을거리 60개가 들어요.', sail: 'market', deal: 'hen', done: s => !!s.got.hen },
  { id: 'coop',  ch: 5, title: '닭장 짓기', how: '「짓기」에서 닭장을 놓아요. 손이 빈 사람이 당근을 주고 달걀을 거둬요.', tool: 'build', build: 'coop', done: s => s.built('coop') > 0 },
  { id: 'forge', ch: 5, title: '대장간 짓기', how: '돌 캐는 돌쇠가 쇠도 다룰 줄 안대요. 「짓기」에서 대장간을 놓아요.', tool: 'build', build: 'forge', done: s => s.built('forge') > 0 },
  { id: 'pan',   ch: 5, title: '후라이팬 만들기', how: '대장간을 누르고 「후라이팬」을 골라요. 돌쇠가 돌에서 쇠를 뽑아 두드려 만들어요.', gear: ['pan'], done: s => !!s.got.pan },
  { id: 'fry',   ch: 5, title: '다 같이 계란 후라이', how: '달걀이 사람 수만큼 모이면, 그날 저녁 오두막 화덕에서 한 사람에 하나씩 부쳐 먹어요.', done: s => (s.stat.fry || 0) > 0, prog: s => [s.res.egg, s.people.length] },
  { id: 'gear',  ch: 5, title: '괭이와 호미 만들기', how: '대장간을 누르고 골라요. 괭이는 밭 일구기를, 호미는 거두기를 빠르게 해요.', gear: ['hoe', 'homi'], done: s => !!s.got.hoe && !!s.got.homi, prog: s => [(s.got.hoe ? 1 : 0) + (s.got.homi ? 1 : 0), 2] },
  { id: 'nail',  ch: 5, title: '쇠못 벼리기', how: '대장간을 누르고 「쇠못」을 골라요. 못이 있으면 뗏목보다 튼튼한 배를 만들 수 있어요.', gear: ['nail'], done: s => !!s.got.nail },
  { id: 'boat',  ch: 5, title: '나룻배 만들기', how: '「짓기」에서 나룻배를 골라 땅에 붙은 바다 위를 눌러요. 뼈대를 세우고 판자를 댄 다음, 다 같이 바다로 밀어요. 뗏목은 낚싯배로 계속 써요.', tool: 'build', build: 'boat', done: s => s.built('boat') + s.built('yacht') > 0 },
  { id: 'chimac', ch: 5, title: '치킨에 맥주', how: '손이 빈 사람이 달걀 세 개를 닭장에 품게 해요. 닭이 늘면, 늘어난 만큼만 저녁에 튀겨요. 알 낳는 세 마리는 그대로예요.', done: s => (s.stat.chimac || 0) > 0, prog: s => [Math.min(1, s.res.chicken ? 1 : 0) + (s.res.beer >= s.people.length ? 1 : 0), 2] },
  { id: 'juice', ch: 5, title: '당근 주스 10개 짜기', how: '방아를 단 풍차에서 남는 당근을 짜요. 당근 두 개로 한 병인데 네 개 값을 받아요. 당근이 모자라면 밭을 더 일궈요.', done: s => (s.stat.juice || 0) >= 10, prog: s => [s.stat.juice || 0, 10] },
  { id: 'sell',  ch: 5, title: '장터에 주스 팔기', how: '배를 누르고 「장터섬」에서 주스를 골라요. 당근보다 훨씬 비싸게 받아요.', sail: 'market', deal: 'juice', done: s => (s.stat.sold || 0) > 0 },
  { id: 'cloth', ch: 5, title: '돛천 바꿔 오기', how: '나룻배를 누르고 「장터섬」에서 돛천을 골라요. 먹을거리 80개나 주스 20개가 들어요.', sail: 'market', deal: 'cloth', done: s => !!s.got.cloth },
  { id: 'yacht', ch: 5, title: '돛을 달아 요트로', how: '나룻배를 누르고 「돛 달기」를 골라요. 통나무 14개로 돛대와 갑판을 만들어요. 그동안은 뗏목을 타요.', refit: true, done: s => s.built('yacht') > 0 },
  { id: 'party', ch: 5, title: '다 같이 뱃놀이', how: '요트를 누르고 「다 같이 뱃놀이」를 골라요. 아무 때나 정해 두면 아침에 도시락을 싸서 모두 떠나요. 섬을 다 돌고 갈대섬에서 도시락을 먹어요.', party: true, done: s => (s.stat.party || 0) > 0 && !s.trip },
  { id: 'goat',  ch: 5, title: '풀어 키울 염소 구하기', how: '갈대섬에는 갈대와 풀이 잔뜩이에요. 장터에서 염소 두 마리를 바꿔 와요. 집에 염소 우리가 있으면 거기서 태어난 새끼 둘을 데려가도 돼요.', sail: 'market', deal: 'kid', done: s => s.hasKids() || s.flock().length > 0 },
  { id: 'settle', ch: 5, title: '갈대섬에 염소 풀기', how: '배를 누르고 「갈대섬에 염소 풀기」를 골라요. 쉼터를 지을 통나무 8개도 함께 실어요.', settle: true, done: s => s.flock().length > 0 && s.built('fold') > 0 && !s.trip && s.people.every(p => s.isle(p) === 'home') },
  { id: 'dairy', ch: 5, title: '치즈방 짓기', how: '염소젖을 그냥 두면 상해요. 「짓기」에서 치즈방을 놓아요.', tool: 'build', build: 'dairy', done: s => s.built('dairy') > 0 },
  { id: 'cheese', ch: 5, title: '첫 치즈', how: '며칠에 한 번 둘이 갈대섬에 건너가 젖을 짜 와요. 우유 6개가 모이면 치즈를 만들고, 이틀 밤 익혀요. 배를 눌러 바로 보낼 수도 있어요.', done: s => (s.stat.cheese || 0) > 0, prog: s => [Math.min(6, s.res.milk), 6] },
  { id: 'sheep', ch: 5, title: '양 데려오기', how: '곧 추워져요. 장터섬에서 먹을거리 100개로 양 세 마리를 바꿔 와요. 털로 이불과 목도리를 뜰 거예요.', sail: 'market', deal: 'sheep', done: s => !!s.got.sheep },
  { id: 'ranch', ch: 5, title: '양 목장 짓기', how: '「짓기」에서 양 목장을 놓아요. 양은 풀을 뜯어서 먹이를 안 줘도 돼요. 털은 나흘이면 다시 북슬북슬해져요.', tool: 'build', build: 'ranch', done: s => s.built('ranch') > 0 },
  { id: 'loom',  ch: 5, title: '물레방 짓기', how: '깎은 털을 빗고, 실을 잣고, 뜨개질할 곳이에요. 「짓기」에서 물레방을 놓아요.', tool: 'build', build: 'loom', done: s => s.built('loom') > 0 },
  { id: 'quilt', ch: 6, title: '이불 다섯 장 뜨기', how: '물레방에서 양털 세 뭉치로 이불 한 장을 떠요. 이불을 덮으면 겨울밤마다 장작이 한 사람에 하나씩 덜 들어요.', done: s => s.wintered() || s.season() === 'winter' || (s.got.quilt || 0) >= s.people.length, prog: s => [s.got.quilt || 0, s.people.length] },
  { id: 'wood',  ch: 6, title: '모닥불 옆에 장작 쌓기', how: '통나무가 있으면 손이 빈 사람이 불가로 날라요. 겨울밤마다 한 사람에 세 개씩 태워요.', tool: 'chop', done: s => s.wintered() || !!s.hearth() && s.wood() >= s.woodNeed(), prog: s => [s.wood(), s.woodNeed()] },
  { id: 'harvest', ch: 6, title: '가을걷이 40개', how: '가을에는 밭 한 칸에서 세 개씩 거둬요. 밭이 모자라면 더 일궈요.', done: s => s.wintered() || s.season() === 'winter' || (s.stat.harvest || 0) >= 40, prog: s => [s.stat.harvest || 0, 40] },
  { id: 'larder', ch: 6, title: '빵과 구운 생선 쌓기', how: '겨울에는 밭이 자라지 않아요. 밀을 거두고 낚시를 하면, 손이 빈 사람이 구워서 쌓아 둬요.', done: s => s.wintered() || s.season() === 'winter' || s.dishes() >= s.dishNeed(), prog: s => [s.dishes(), s.dishNeed()] },
  { id: 'snow',  ch: 6, title: '첫눈 기다리기', how: '가을은 사흘이에요. 겨울에는 배를 못 띄우니, 바꿀 것이 있으면 지금 장터에 다녀와요.', done: s => s.wintered() || s.season() === 'winter' },
  { id: 'snowman', ch: 6, title: '눈사람 만들기', how: '「짓기」에서 눈사람을 골라 눈밭에 놓아요. 겨울에만 만들 수 있어요.', tool: 'build', build: 'snowman', done: s => s.wintered() || (s.stat.snowman || 0) > 0 },
  { id: 'spring', ch: 6, title: '함께 봄 맞기', how: '밤마다 장작을 태우며 겨울을 나요. 낚시는 되지만 물고기가 천천히 물어요.', done: s => s.wintered() },
];
// 할 일 이름이 없던 옛 저장은 번호로 적혀 있어요. 그때의 차례
const WAS = 'chop mine fire soon berry hut field bridge bau store raft sail flower back dock trade rock dol ore back2 mill grill seed wheat flour bread feast beds wood harvest larder snow snowman spring'.split(' ');
const CH6 = GOALS.findIndex(g => g.ch === 6), MILL = GOALS.findIndex(g => g.id === 'mill'), BEER = GOALS.findIndex(g => g.id === 'beer'), OVEN = GOALS.findIndex(g => g.id === 'oven'), BREW = GOALS.findIndex(g => g.id === 'brewery'), CHIMAC = GOALS.findIndex(g => g.id === 'chimac');

const CHAPTERS = {
  1: { name: '1장 표류' },
  2: { name: '2장 정착', lines: ['순이와 함께 있으니 섬이 덜 쓸쓸해요. 이제 제대로 된 집과 밭을 만들어요.', '순이: "남쪽 개울 건너에서 바우 목소리를 들은 것 같아요."'] },
  3: { name: '3장 갈대섬', lines: ['바우: "서쪽 바다 갈대섬으로 꽃님이 떠밀려 가는 걸 봤어요."', '바우: "통나무가 있으면 내가 뗏목을 엮을게요. 같이 데리러 가요!"'] },
  5: { name: '5장 저녁상', lines: ['풍차가 돌기 시작했어요. 이제 다섯이 한 식구예요.', '순이: "날마다 당근만 먹었네요. 생선도 굽고, 빵도 만들어 볼까요?"', '돌쇠: "풍차에 방아를 달면 밀을 빻을 수 있어요."'] },
  6: { name: '6장 첫 겨울', lines: ['아침 바람이 차가워졌어요. 내일이면 가을이에요.', '바우: "가을 사흘 뒤면 눈이 와요. 겨울 사흘은 밭도 쉬고 배도 못 띄워요."', '순이: "장작이랑 먹을 것을 모아 두면 괜찮아요. 다섯이 함께 있으니까요."'] },
  4: { name: '4장 장터와 바위섬', lines: ['넷이 되니 섬이 작은 마을 같아요. 남는 것도 생겼어요.', '꽃님: "남쪽에 장이 서는 섬이 있어요. 남는 것을 싣고 가면 바꿔 줘요."', '바우: "돌쇠는 동쪽 바위섬으로 떠밀려 갔을 거예요. 뗏목이 있으니 가 볼 수 있어요!"'] },
};
const h3 = (a, b, c) => { const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return q - Math.floor(q); };
class Sim {
  constructor(seed = 7) {
    this.seed = seed; this.R = mulberry32(seed * 7919 + 13); this.nid = 1;
    this.t = 0; this.day = 1; this.hour = 7; this.goal = 0; this.ended = false;
    this.res = { log: 0, stone: 0, food: 6, copper: 0, wheat: 0, flour: 0, grill: 0, bread: 0, egg: 0, milk: 0, juice: 0, beer: 0, grape: 0, gjuice: 0, wine: 0, mak: 0, crab: 0, clam: 0, octo: 0, chicken: 0, cheese: 0, gmeat: 0, wool: 0, wegg: 0, live: 0, straw: 0, fowl: 0 }; this.larder = { carrot: 0, berry: 6, fish: 0 }; this.got = {};
    this.stat = { tree: 0, stone: 0, berry: 0, log: 0, food: 0, hungry: 0 };
    this.made = []; this.dawn = {}; this.trip = null; this.angling = null; this.obj = []; this.people = []; this.ewes = []; this.dog = null; this.events = []; this.occ = new Map(); this.map = [];
    this.makeIsland(seed);
    this.addPerson('나', -1, this.camp[0], this.camp[1]);
  }

  // ---------- 섬 ----------
  zone(i, j) { const r = Math.hypot(i - C, j - C), a = Math.atan2(j - C, i - C); if (r < 6) return 'camp'; if (Math.cos(a - 3.7) > .55) return 'forest'; if (Math.cos(a - 5.4) > .6) return 'hill'; if (Math.cos(a - 1.5) > .5) return 'meadow'; return 'open'; }
  // 섬 모양: 가운데에서 얼마나 먼지(해안의 굴곡까지), 개울은 어디를 지나는지. 씨앗이 같으면 늘 같아요
  shape(seed) {
    const R = mulberry32(seed), p1 = R() * 6, p2 = R() * 6, p3 = R() * 6;
    return { R, line: t => Math.round(2 * C + 14 + 1.7 * Math.sin(t * .27 + p3)), far: (i, j) => { const a = Math.atan2(j - C, i - C); return Math.hypot(i - C, j - C) + 1.7 * Math.sin(a * 3 + p1) + 1.1 * Math.sin(a * 5 + p2) + .5 * Math.sin(a * 11); } };
  }
  makeIsland(seed) {
    const { R, line, far } = this.shape(seed), m = this.map; this.camp = [Math.round(C), Math.round(C)];                 // 개울은 남쪽을 비스듬히 가로질러요
    for (let i = 0; i < N; i++) { m[i] = []; for (let j = 0; j < N; j++) { if (i >= HOME || j >= HOME) { m[i][j] = WATER; continue; }
      const d = far(i, j);
      m[i][j] = d > 18.4 + WIDE ? WATER : d > 16.2 + WIDE ? SAND : R() < (this.zone(i, j) === 'meadow' ? .3 : .05) ? FLOWER : GRASS;
      const q = i + j - line(i - j); if (m[i][j] !== WATER && (q === 0 || q === 1)) m[i][j] = BROOK;
    } }
    const south = (i, j) => i + j > line(i - j) + 1;
    const put = (kind, n, where, extra) => { for (let k = 0; k < 4000 && n > 0; k++) { const i = Math.floor(R() * HOME), j = Math.floor(R() * HOME); if (m[i][j] !== WATER && m[i][j] !== BROOK && Math.hypot(i - C, j - C) > 3 && !this.at(i, j) && where(this.zone(i, j), m[i][j], Math.hypot(i - C, j - C))) { this.add(kind, i, j, extra && extra()); n--; } } };
    const land = t => t === GRASS || t === FLOWER;
    this.add('yard', this.camp[0], this.camp[1]);        // 짐터: 창고가 생길 때까지 여기에 쌓아요
    // 첫 연습용: 모닥불 자리 바로 옆 나무 다섯 그루와 돌
    for (const [k, a, b] of [['tree', -4, 0], ['tree', -4, 2], ['pine', -5, 1], ['tree', -3, 3], ['pine', -5, 3], ['pebble', 3, -2], ['pebble', 4, -1], ['pebble', 3, 0], ['rock', 5, -3], ['pebble', 5, 0], ['bush', 1, 5], ['bush', 3, 5], ['bush', 2, 6], ['bush', 0, 6]]) this.add(k, this.camp[0] + a, this.camp[1] + b, k === 'bush' ? { ripe: true } : null);
    // 찾아야 할 사람 셋
    const spot = (ok, score) => { let best = null, bs = 1e9; for (let i = 1; i < HOME - 1; i++) for (let j = 1; j < HOME - 1; j++) if (m[i][j] !== WATER && m[i][j] !== BROOK && !this.at(i, j) && ok(this.zone(i, j), m[i][j], i, j)) { const s = score(i, j); if (s < bs) { bs = s; best = [i, j]; } } return best; };
    const w = spot((z, t, i, j) => t === SAND && !south(i, j), (i, j) => Math.abs(i - C - 20) + Math.abs(j - C + 9)); this.add('wreck', w[0], w[1]);
    const b = spot((z, t, i, j) => land(t) && south(i, j), (i, j) => Math.abs(i + j - 2 * C - 19) + Math.abs(i - j) * .7); this.add('lost1', b[0], b[1]);        // 바우: 개울 건너
    put('bigpine', 14, (z, t) => land(t) && z === 'forest'); put('pine', 64, (z, t) => land(t) && z === 'forest'); put('tree', 24, (z, t) => land(t) && z === 'forest');
    put('tree', 46, (z, t, r) => land(t) && (z === 'open' || z === 'meadow') && r > 7); put('pine', 16, (z, t) => land(t) && z === 'open');
    put('rock', 26, (z, t) => land(t) && z === 'hill'); put('rock', 8, (z, t) => land(t) && z === 'open'); put('pebble', 16, (z, t) => t === SAND); put('pebble', 14, (z, t) => land(t) && z === 'hill');
    put('bush', 14, (z, t) => land(t) && z === 'meadow', () => ({ ripe: true })); put('bush', 10, (z, t) => land(t) && z === 'open', () => ({ ripe: true }));
    // 아무도 갇히지 않게: 찾을 사람까지 길이 없으면 막는 나무를 치워요 (개울은 다리를 놓을 테니 건널 수 있다고 봐요)
    this.wade = true; for (const o of this.obj.filter(o => FOLK[o.kind])) while (!this.reach(this.camp, o)) { const g = this.obj.filter(q => GATHER[q.kind] && Math.hypot(q.i - o.i, q.j - o.j) < 20).sort((x, y) => Math.hypot(x.i - o.i, x.j - o.j) - Math.hypot(y.i - o.i, y.j - o.j))[0]; if (!g) break; this.drop(g); } this.wade = false;
    this.makeReed(mulberry32(seed * 31 + 5)); this.makeFar(); this.makeMarsh(); this.makeLea();
  }
  makeFar() {                                   // 바위섬(돌과 구리, 무너진 굴)과 장터섬
    const m = this.map, land = (A, R, sand) => { const p = R() * 6; for (let i = A.i - 12; i < A.i + 13; i++) for (let j = A.j - 12; j < A.j + 13; j++) { if (!m[i] || m[i][j] === undefined) continue; const d = Math.hypot(i - A.i, j - A.j) + .8 * Math.sin(Math.atan2(j - A.j, i - A.i) * 3 + p) + .4 * Math.sin(Math.atan2(j - A.j, i - A.i) * 7); if (d < A.r) m[i][j] = d > A.r - sand ? SAND : R() < .06 ? FLOWER : GRASS; } }, on = (i, j) => this.ground(i, j) !== WATER && !this.at(i, j);
    { const R = mulberry32(this.seed * 41 + 7), A = ROCK; land(A, R, 1.2); this.add('cave', A.i, A.j - 4); const alone = !this.people.some(p => p.name === '돌쇠') && !this.obj.some(o => o.kind === 'lost2'); if (alone) this.add('lost2', A.i, A.j - 2);
      for (let i = A.i - 11; i < A.i + 12; i++) for (let j = A.j - 11; j < A.j + 12; j++) { if (!on(i, j)) continue; const d = Math.hypot(i - A.i, j - A.j + 2), t = m[i][j], r = R(); if (alone && d > 1.2 && d < 3.2) this.add('rubble', i, j); else if (t === SAND) { if (r < .05) this.add('pebble', i, j); } else if (d > 3 && r < .32) this.add(r < .19 ? 'rock' : r < .26 ? 'copper' : r < .30 ? 'pebble' : 'pine', i, j); }
      for (let k = 0; this.obj.filter(o => o.kind === 'copper').length < 6 && k < 400; k++) { const i = A.i - 8 + Math.floor(R() * 17), j = A.j - 8 + Math.floor(R() * 17); if (on(i, j) && m[i][j] !== SAND) this.add('copper', i, j); } }
    { const R = mulberry32(this.seed * 43 + 3), A = MARKET; land(A, R, 1.5); this.add('stall', A.i - 1, A.j - 1); for (let i = A.i - 9; i < A.i + 10; i++) for (let j = A.j - 9; j < A.j + 10; j++) if (on(i, j) && m[i][j] !== SAND && Math.hypot(i - A.i, j - A.j) > 3 && R() < .16) this.add(R() < .5 ? 'tree' : 'bush', i, j, { ripe: true }); }
  }
  makeReed(R) {                                 // 갈대섬: 작은 섬 한가운데 꽃님이 갈대에 둘러싸여 있어요
    const m = this.map, p = R() * 6; for (let i = 0; i < N; i++) { m[i] = m[i] || []; for (let j = 0; j < N; j++) if (m[i][j] === undefined) m[i][j] = WATER; }
    const dist = (i, j) => Math.hypot(i - REED.i, j - REED.j), edge = (i, j) => dist(i, j) + .9 * Math.sin(Math.atan2(j - REED.j, i - REED.i) * 3 + p);
    for (let i = REED.i - 11; i < REED.i + 12; i++) for (let j = REED.j - 12; j < REED.j + 13; j++) { const d = edge(i, j); if (d < REED.r) m[i][j] = d > REED.r - 1.7 ? SAND : R() < .16 ? FLOWER : GRASS; }
    this.add('lost3', REED.i, REED.j);
    for (let i = REED.i - 11; i < REED.i + 12; i++) for (let j = REED.j - 12; j < REED.j + 13; j++) { const d = dist(i, j), t = m[i][j]; if (t === WATER || this.at(i, j)) continue; if (d > 1.5 && d < 3.5 || (d >= 3.5 && t !== SAND && R() < .34)) this.add('reed', i, j); else if (t !== SAND && d > 3.6 && R() < .30) this.add(R() < .62 ? 'bush' : R() < .6 ? 'tree' : 'pebble', i, j, { ripe: true }); }
  }
  brook() { return this.map.some(r => r.includes(BROOK)); }
  raft() { return this.obj.find(o => o.kind === 'raft' && o.done) || null; }
  ships() { return this.obj.filter(o => isShip(o) && o.done); }
  trips() { return this.trip ? this.angling ? [this.trip, this.angling] : [this.trip] : this.angling ? [this.angling] : []; }        // trip: 섬 사이를 다니는 배, angling: 배가 둘일 때 낚시하러 나간 뗏목
  shipOf(T) { return T && T.ship ? this.obj.find(o => o.id === T.ship && o.done) || null : this.ships()[0] || null; }
  tripOf(p) { return this.trips().find(T => T.crew.includes(p.id)) || null; }
  // 섬 사이를 다닐 배: 떠난 배, 다른 섬에 대어 둔 배, 아니면 가장 좋은 배
  ship() { if (this.trip) return this.shipOf(this.trip); const A = this.ships(), L = this.angling ? A.filter(f => f.id !== this.angling.ship) : A; return L.find(f => f.at !== 'home') || L.sort((a, b) => SHIP[b.kind] - SHIP[a.kind])[0] || A[0] || null; }
  fisher() { const f = this.raft(); return f && this.ships().length > 1 ? f : this.ship(); }        // 낚시하러 나갈 배
  // 큰 배는 뭍에 걸치지 않게 조금 떠서 대요. 그리는 자리만 옮기는 것이라 규칙의 자리는 그대로예요. [i, j, 바다 쪽 i, 바다 쪽 j]
  lie(f) {
    if (f.kind === 'raft' || !f.done) return null; const T = this.trips().find(T => this.shipOf(T) === f); if (T && (T.phase === 'angle' || T.phase === 'feast')) return null; let at = [f.i, f.j], k = 1; if (T && T.phase === 'sail') { const a = 1 - T.went / 1.6, b = T.to === 'sea' ? 0 : 1 - (T.far - T.went) / 1.6; k = clamp(Math.max(T.from === 'sea' ? 0 : a, b), 0, 1); if (!k) return null; at = a > b ? T.path[0] : T.path[T.path.length - 1]; }
    let x = 0, y = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = Math.round(at[0]) + a, j = Math.round(at[1]) + b; if ((a || b) && this.ground(i, j) !== WATER) { const d = a * a + b * b; x -= a / d; y -= b / d; } } const d = Math.hypot(x, y); if (d < .01) return null; x /= d; y /= d; const m = (f.kind === 'yacht' ? .8 : .3) * k; return [x * m, y * m, x, y];
  }
  endTrip(T) { if (this.trip === T) this.trip = null; else if (this.angling === T) this.angling = null; }
  add(kind, i, j, extra) { const o = Object.assign({ id: this.nid++, kind, i, j, w: (BUILD[kind] || {}).w || (kind === 'cave' || kind === 'stall' ? 2 : 1), hp: 0 }, extra); this.obj.push(o); this.setOcc(o); return o; }
  cells(o) { if (o.cells) return o.cells; const L = []; for (let a = 0; a < o.w; a++) for (let b = 0; b < o.w; b++) L.push([o.i + a, o.j + b]); return L; }      // 물건이 차지하는 칸. 다리는 길쭉해요
  setOcc(o) { if (!o.sailing && !LOOSE.has(o.kind)) for (const [i, j] of this.cells(o)) this.occ.set(i * 100 + j, o); }
  unOcc(o) { for (const [i, j] of this.cells(o)) if (this.occ.get(i * 100 + j) === o) this.occ.delete(i * 100 + j); }
  drop(o) { if (o.kind === 'lost3') this.open3 = true; this.obj.splice(this.obj.indexOf(o), 1); this.unOcc(o); this.ev('gone', { o }); }
  at(i, j) { return this.occ.get(i * 100 + j); }
  ground(i, j) { return this.map[i] === undefined || this.map[i][j] === undefined || this.map[i][j] === BROOK ? WATER : this.map[i][j]; }
  blocked(i, j, thru) { const o = this.at(i, j); if (this.ground(i, j) === WATER) return !(o && o.kind === 'bridge' && o.done) && !(this.wade && this.map[i] && this.map[i][j] === BROOK); if (thru === 'all' || o && o.kind === 'reed' && this.open3) return false; return !!o && !(thru && o.mark) && !SOLID_WALKABLE.has(o.kind) && !(BUILD[o.kind] && !o.done); }   // 짓는 중인 터는 지나갈 수 있어요
  ev(type, d = {}) { this.events.push(Object.assign({ type }, d)); }
  built(k) { return this.obj.filter(o => o.kind === k && o.done).length; }
  // ---------- 집: 오두막 한 채에 모두 모여 살아요. 침대가 가장 많은 집, 같으면 불에서 가까운 집 ----------
  beds(o) { return o ? 2 * (o.bunks || 1) : 0; }
  house() { let b = null, bs = -1e9; const h = this.home(); for (const o of this.obj) if (o.kind === 'hut' && o.done) { const v = this.beds(o) * 100 - Math.hypot(o.i - h[0], o.j - h[1]); if (v > bs) { bs = v; b = o; } } return b; }
  snug() { return this.beds(this.house()) >= this.people.length; }
  beddable() { return this.obj.filter(o => o.kind === 'hut' && o.done).reduce((n, o) => n + this.beds(o), 0); }        // 모든 오두막의 잠자리
  addBunk(o) { if (!o || o.kind !== 'hut' || !o.done || o.order || (o.bunks || 1) >= BUNKS) return false; o.order = true; this.wake(); this.ev('marked', { n: 1 }); return true; }
  oven() { return this.obj.find(o => o.kind === 'oven' && o.done) || null; }
  loom() { return this.obj.find(o => o.kind === 'loom' && o.done) || null; }
  ranch() { return this.obj.find(o => o.kind === 'ranch' && o.done) || null; }
  // 무엇을 뜰까: 이불부터 사람 수만큼, 그다음 목도리
  toKnit() { const n = this.people.length, on = k => this.people.filter(p => p.carry && p.carry.k === k).length; return (this.got.quilt || 0) + on('quilt') < n ? 'quilt' : ['scarf', 'sweater', 'hat'].find(k => (k === 'scarf' || this.ewes.length > 0 || this.people.some(p => p[k])) && this.people.filter(p => p[k]).length + on(k) < n) || ''; }
  lay(k) { if (k === 'quilt') this.got.quilt = (this.got.quilt || 0) + 1; else { const q = this.people.find(p => !p[k]); if (q) q[k] = true; this.ev('scarf', { p: q, k }); } if (k === 'quilt') this.ev('quilt', { n: this.got.quilt }); this.made.push({ quilt: '이불', scarf: '목도리', sweater: '스웨터', hat: '털모자' }[k]); }
  shearDay() { return this.season() === 'spring' && this.seasonDay() === 1 && !!this.year0; }
  dairy() { return this.obj.find(o => o.kind === 'dairy' && o.done) || null; }
  brewery() { return this.obj.find(o => o.kind === 'brewery' && o.done) || null; }
  // 술 익히기: 통마다 몇 밤을 익힐지 정해요. 오래 둔 술은 향이 깊어져 장터에서 더 쳐줘요
  nights(c) { return c.a || 1 + (AGE[c.k] || 0); }
  ripe(c) { return this.day >= c.day + this.nights(c); }
  ageOf(o, k) { const [a, b] = NIGHTS[k]; return clamp((o.age || {})[k] || a, a, b); }
  worth(k, n) { return VALUE[k] + RICH * (clamp(n, ...NIGHTS[k]) - NIGHTS[k][0]); }        // n밤 익힌 술 하나의 값
  rich(k) { const n = NIGHTS[k] && this.fine && this.res[k] > 0 ? this.fine[k] || 0 : 0; return Math.round(n * 2) / 2; }        // 창고에 있는 술이 보통보다 얼마나 더 비싼가
  setAge(o, k, n, c) { const R = NIGHTS[k]; if (!R || o.kind !== 'brewery') return false; n = clamp(Math.round(n), ...R); if (c) { if (!(o.casks || []).includes(c) || (c.k || 'beer') !== k) return false; c.a = n; } else o.age = { ...o.age, [k]: n }; this.wake(); return true; }
  // 지금 빚기: 넉넉하지 않아도 재료만 있으면 바로 시작해요
  brewLack(o, k) { const R = RECIPE[k]; if (!o || !o.done || o.kind !== 'brewery') return '양조장이 있어야 해요'; if (k === 'wine' && !this.got.grape) return '장터섬에서 포도나무를 데려와야 해요'; if (o.want === k || this.people.some(p => p.carry && p.carry.r === k || p.job && p.job.what === 'grab-' + k)) return '이미 준비하고 있어요'; if ((o.casks || []).length + this.people.filter(p => p.carry && ['beer', 'wine', 'mak'].includes(p.carry.r)).length >= CASKS) return '통이 꽉 찼어요. 하나 비면 담글 수 있어요'; const n = R.n - (this.res[R.k] || 0); return n > 0 ? `${k === 'wine' ? '포도가' : '밀이'} ${n}개 모자라요` : ''; }
  brewNow(o, k) { if (this.brewLack(o, k)) return false; o.want = k; this.wake(); this.ev('marked', { n: 1 }); return true; }
  ripeCask(o) { return (o.casks || []).find(c => this.ripe(c) && !this.full(c.k || 'beer')) || null; }
  inCasks(k) { return this.obj.reduce((m, o) => o.casks ? o.casks.reduce((n, c) => n + ((c.k || 'beer') === k ? c.n : 0), m) : m, 0); }
  // 화덕과 양조장이 지금 무엇을 하는 중인가: k는 몇 번째 차례(0 쉬는 중, 1~3 손으로, 4 익는 중, 5 다 됨), u는 그 차례가 얼마나 됐나
  craft(o) {
    if (o.kind === 'ranch') { const p = this.people.find(p => p.st === 'work' && p.job && p.job.o === o && p.job.what === 'shear'); return !o.done ? null : p ? { k: 1, u: Math.min(1, (p.beats + Math.min(1, p.t / (p.beat || 1))) / 10), name: '양털 깎기', p } : { k: 0, u: 0, name: '' }; }
    if (!STEPS[o.kind] || !o.done) return null; const p = this.people.find(p => p.st === 'work' && p.job && p.job.o === o && p.job.what === 'cook'); if (p) { const r = p.carry && p.carry.r, L = stepsOf(o, r), k = Math.max(0, L.findIndex(q => p.beats < q.to)), from = k ? L[k - 1].to : 0; return { k: k + 1, u: clamp((p.beats - from + Math.min(1, p.t / (p.beat || 1))) / (L[k].to - from), 0, 1), name: L[k].name, p, r }; }
    const t = this.people.find(p => p.st === 'work' && p.job && p.job.o === o && (p.job.what === 'take' || p.job.what === 'tap')); if (t) return { k: 5, u: Math.min(1, t.beats / 5), name: o.kind === 'oven' ? '빵 꺼내기' : o.kind === 'dairy' ? '치즈 꺼내기' : `${DISH[(this.ripeCask(o) || {}).k || 'beer']} 따르기`, p: t, r: (this.ripeCask(o) || {}).k };
    if (o.kind === 'oven') return !o.loaf ? { k: 0, u: 0, name: '' } : o.bake < BAKE ? { k: 4, u: o.bake / BAKE, name: '빵이 익어요' } : { k: 5, u: 0, name: '다 구워졌어요' };
    const c = this.ripeCask(o); return c ? { k: 5, u: 0, name: '다 익었어요', r: c.k } : o.casks && o.casks.length ? { k: 4, u: clamp(((this.hour + 18) % 24) / 24, 0, 1), name: o.kind === 'dairy' ? '시렁에서 익는 중' : '통에서 익는 중', r: o.casks[0].k } : { k: 0, u: 0, name: '' };
  }
  forge() { return this.obj.find(o => o.kind === 'forge' && o.done) || null; }
  smith() { return this.people.find(p => p.name === SMITH) || null; }
  makeGear(k) { const o = this.forge(); if (!o || !GEAR[k] || this.got[k] || o.make) return false; o.make = k; this.wake(); this.ev('marked', { n: 1 }); return true; }
  canRefit() { const o = this.obj.find(o => o.kind === 'boat' && o.done); if (!o) return '나룻배가 있어야 해요'; if (!this.got.cloth) return '장터섬에서 돛천을 바꿔 와야 해요'; if (this.trip || o.at !== 'home') return '나룻배가 돌아오면 달 수 있어요'; if (o.cargo) return '싣고 온 짐을 다 내리면 달 수 있어요'; return this.night ? '날이 밝으면 달아요' : ''; }
  refit() { if (this.canRefit()) return false; const o = this.obj.find(o => o.kind === 'boat' && o.done); this.release(o); Object.assign(o, { kind: 'yacht', done: false, paid: false, hp: 0 }); this.recall(); this.wake(); this.ev('refit', { o }); return true; }
  lugFor(r) { const o = this.obj.find(o => o.done && !o.lug && (r === 'bunk' ? o.order : r === 'brood' ? o.kind === 'coop' && !o.brood && !o.young && (o.extra || 0) < 4 && (this.stat.fry || 0) > 0 && this.res.egg >= 3 : o.make)); return o && !this.people.some(p => p.carry && p.carry.r === r || p.job && p.job.what === 'grab-' + r) ? o : null; }
  door(o) { return [o.i + 1, o.j + 2]; }
  depots() { const L = this.obj.filter(o => o.kind === 'store' && o.done); return (L.length ? L : this.obj.filter(o => o.kind === 'yard')).concat(this.ships().filter(f => f.at !== 'home' && !f.sailing)); }     // 짐을 내려놓는 곳: 창고들, 없으면 짐터
  depot() { return this.depots()[0] || null; }
  held(k) { return this.people.reduce((n, p) => n + (p.carry && p.carry.k === k && !p.carry.to ? p.carry.n : 0), 0); }      // 나르는 중인 것
  full(k) { return this.res[k] + this.held(k) >= this.cap(); }
  found(k) { return !this.obj.some(o => o.kind === k); }
  fields(crop) { return this.obj.filter(o => o.kind === 'field' && o.done && (crop === undefined || (o.crop || 'carrot') === crop)).length; }
  // 먹을거리 가운데 무엇이 몇 개인지. 모두 더하면 늘 먹을거리 수와 같아요
  pantry() { const L = this.larder; let d = this.res.food - L.carrot - L.berry - L.fish; if (d > 0) L.carrot += d; while (d < 0) { const k = Object.keys(L).sort((a, b) => L[b] - L[a])[0], n = Math.min(-d, Math.max(1, Math.ceil(L[k] / 3))); L[k] -= n; d += n; } return L; }
  // ---------- 계절 ----------
  yday() { return this.year0 && this.day >= this.year0 ? (this.day - this.year0) % (SLEN * 4) : SLEN * 4 - 1; }
  season() { return SEASONS[Math.floor(this.yday() / SLEN)]; }
  seasonDay() { return this.yday() % SLEN + 1; }
  wintered() { return (this.stat.winters || 0) > 0; }
  snow() { const s = this.season(), x = this.yday() % SLEN + ((this.hour + 18) % 24) / 24; return s === 'winter' ? clamp(x / .16, 0, 1) : s === 'spring' ? clamp(1 - x / .3, 0, 1) : 0; }        // 눈이 쌓인 정도. 첫날 아침에 쌓이고, 봄 첫날 낮에 녹아요
  hearth() { return this.obj.find(o => o.kind === 'fire' && o.done) || null; }
  wood() { const f = this.hearth(); return (f && f.wood) || 0; }
  woodNight() { return this.people.length * WOOD - Math.min(this.people.length, this.got.quilt || 0); }        // 이불을 덮은 사람은 하나씩 덜 때요
  woodNeed() { const burnt = this.hour >= 21.5 || this.hour < 6; return this.woodNight() * (this.season() === 'winter' ? SLEN + 1 - this.seasonDay() - (burnt ? 1 : 0) : SLEN); }
  woodLack() { const s = this.season(); if (!this.hearth() || s !== 'autumn' && s !== 'winter' && (GOALS[this.goal] || {}).id !== 'wood') return 0; return this.woodNeed() - this.wood() - this.people.reduce((n, p) => n + (p.carry && p.carry.r === 'wood' ? p.carry.n : p.job && p.job.what === 'grab-wood' ? HOLD.log : 0), 0); }
  meals() { return this.res.food + 2 * (this.res.grill + this.res.bread); }
  dishes() { return this.res.grill + this.res.bread + (this.res.cheese || 0); }
  dishNeed() { return this.people.length * 6; }
  turn(s) {                                     // 계절이 바뀌는 아침
    if (s === 'winter') { this.stopLoad(); for (const o of this.obj) if (o.kind === 'bush') { if (o.ripe) { this.release(o); o.ripe = false; o.mark = false; o.hp = 0; } o.back = Math.max(o.back || 0, this.t + 1); } }
    if (s === 'spring') { this.stat.winters = (this.stat.winters || 0) + 1; for (const o of this.obj) if (o.back && o.back < this.t + DAY_SEC) o.back = this.t + 20 + this.R() * DAY_SEC; }      // 겨우내 쉰 것들이 하나씩 돋아나요
    this.wake(); this.ev('season', { s });
  }
  // ---------- 풍차: 바람만큼 힘이 나고, 하나가 한 가지 일을 해요 ----------
  wind() { return Math.round(8 + 3 * Math.sin(this.t / 41) + 1.6 * Math.sin(this.t / 13 + 2)); }
  mills(role) { return this.obj.filter(o => o.kind === 'mill' && o.done && (!role || o.role === role)); }
  power() { const w = this.wind(), M = this.mills(), lamps = this.built('lamp'); let use = 0, left = lamps; for (const o of M) { if (o.role === 'flour') use += this.people.some(p => p.st === 'work' && p.job && p.job.what === 'cook' && p.job.o === o) ? Math.min(w, 6) : 0; else if (o.role === 'light') { const n = Math.min(w, left); use += n; left -= n; } } return { make: w * M.length, use, wind: w, lit: lamps - left, lamps }; }
  bright() { return this.mills('light').length > 0 && this.power().lit >= 3; }        // 전등이 셋 넘게 켜지면 저녁에 조금 더 일해요
  setRole(o, role) { if (o.kind !== 'mill' || !o.done) return false; o.role = o.role === role ? null : role; this.wake(); this.ev('role', { o }); return true; }
  cap() { return this.built('store') ? STORE_CAP : BASE_CAP; }        // 창고가 몇 채든 쌓이는 양은 같아요. 여러 채는 덜 걸으려고 지어요
  isDay() { return this.hour >= 6 && this.hour < 19; }

  addPerson(name, look, i, j) { const p = { id: this.nid++, name, look, i, j, path: [], st: 'idle', job: null, t: 0, wait: 0, dir: 1, front: true, pref: 'any', hungry: false, rested: false }; this.people.push(p); return p; }

  // ---------- 길 찾기: 한 번에 온 섬까지의 거리를 재요 ----------
  flood(si, sj, thru) {                         // thru: 베기로 한 나무는 곧 없어질 테니 지나가 봐요
    const D = new Float32Array(N * N).fill(1e9), P = new Int32Array(N * N).fill(-1), B = [[]]; const s = si * N + sj; D[s] = 0; B[0].push(s);
    for (let b = 0; b < B.length; b++) for (let q = 0; B[b] && q < B[b].length; q++) {
      const c = B[b][q]; if (D[c] < b) continue; const i = Math.floor(c / N), j = c % N;
      for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { if (!a && !e) continue; const x = i + a, y = j + e; if (x < 0 || y < 0 || x >= N || y >= N || this.blocked(x, y, thru)) continue; if (a && e && (this.blocked(i + a, j, thru) || this.blocked(i, j + e, thru))) continue;
        const d = b + (a && e ? 14 : 10), k = x * N + y; if (d < D[k]) { D[k] = d; P[k] = c; (B[d] = B[d] || []).push(k); } }
      }
    return { D, P };
  }
  pathTo(F, i, j) { const out = []; let c = i * N + j; while (c >= 0) { out.push([Math.floor(c / N), c % N]); c = F.P[c]; } return out.reverse(); }
  sides(o) { if (o.cells) { const out = []; for (const [i, j] of o.cells) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!o.cells.some(c => c[0] === i + a && c[1] === j + b)) out.push([i + a, j + b]); return out; } const out = [], w = o.w; for (let a = -1; a <= w; a++) for (let b = -1; b <= w; b++) if (a < 0 || b < 0 || a === w || b === w) { if (w === 1 || !((a < 0 || a === w) && (b < 0 || b === w))) out.push([o.i + a, o.j + b]); } return out; }
  bestSide(o, F, me, share) {
    let best = null, bd = 1e8;
    for (const [i, j] of this.sides(o)) { if (i < 0 || j < 0 || i >= N || j >= N || this.blocked(i, j)) continue; if (!share && this.people.some(p => p !== me && p.job && p.job.si === i && p.job.sj === j)) continue; const d = F.D[i * N + j] + ((i - o.i) * (j - o.j) && o.w === 1 ? 3 : 0) + (o.w > 1 && (i < o.i || j < o.j) ? 90 : 0);   // 큰 건물은 되도록 앞쪽에 서요
      if (d < bd) { bd = d; best = [i, j, F.D[i * N + j]]; } }
    return best;
  }
  reach(from, o) { const F = this.flood(from[0], from[1]); return this.sides(o).some(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && F.D[i * N + j] < 1e8); }

  // ---------- 플레이어가 하는 일: 땅에 칠하기, 놓기, 지우기 ----------
  canMark(o, tool) { if (o.kind === 'reed' && o.low > this.t) return false; if (o.kind === 'field') return tool === 'pick' && !!o.ripe; const G = GATHER[o.kind]; if (G) return G.tool === tool && !(o.kind === 'bush' && !o.ripe); return false; }
  mark(list) { let n = 0; for (const o of list) if (!o.mark) { o.mark = true; o.rush = this.day; o.stuck = false; n++; } if (n) { this.recall(); for (const p of this.people) if (p.st === 'play') this.free(p); this.wake(); this.ev('marked', { n }); } return n; }
  // 한 사람에게 콕 집어 시키기: 들고 있던 짐을 내려놓고 바로 가요
  order(p, o) {
    if (isleAt(o.i, o.j) !== this.isle(p) || p.st === 'aboard') return false;
    const tool = toolOf(o); if (FOLK[o.kind]) o.mark = true; else if (tool && this.canMark(o, tool)) { o.mark = true; o.rush = this.day; o.stuck = false; } else if (!(BUILD[o.kind] && !o.done) && !(o.kind === 'dock' && o.done)) return false;
    if (o.w === 1) for (const q of this.crewOf(o)) if (q !== p) this.free(q); p.want = o.id; if (p.late) { p.late = 0; p.inside = false; p.door = 0; } if (!this.night) { this.free(p); p.wait = .05; } this.ev('marked', { n: 1 }); return true;
  }
  find(o) { if (!FOLK[o.kind] || o.mark) return false; o.mark = true; this.wake(); this.ev('marked', { n: 1 }); return true; }
  erase(list) {
    let n = 0;
    for (const o of list.slice()) {
      if (o.kind === 'fold' || o.kind === 'goat' || o.kind === 'well' || o.kind === 'cote') continue; if (o.kind === 'yacht') { if (o.done) continue; if (o.paid) this.res.log = Math.max(this.res.log, Math.min(this.cap(), this.res.log + BUILD.yacht.cost.log)); this.release(o); Object.assign(o, { kind: 'boat', done: true, paid: true, hp: 0 }); this.ev('refit', { o }); n++; continue; }       // 돛 달기를 그만두면 나룻배로 남아요
      if (o.mark && !FOLK[o.kind]) { o.mark = false; n++; }
      else if (BUILD[o.kind] && (!o.done || o.kind === 'field' || o.kind === 'lamp' || BUILD[o.kind].deco)) { if (o.paid) for (const k in BUILD[o.kind].cost) this.res[k] = Math.min(this.cap(), this.res[k] + BUILD[o.kind].cost[k]); if (o.kind === 'field' && o.done) { this.map[o.i][o.j] = GRASS; this.ev('ground', { i: o.i, j: o.j }); } this.drop(o); n++; }
      else continue;
      for (const p of this.people) if (p.job && p.job.o === o) this.free(p);
    }
    return n;
  }
  canErase(o) { return (o.mark && !FOLK[o.kind]) || (!!BUILD[o.kind] && (!o.done || o.kind === 'field' || o.kind === 'lamp' || !!BUILD[o.kind].deco)); }
  // 다리: 누른 개울 칸에서 양쪽 땅까지 세 칸 안에 닿으면 놓을 수 있어요
  span(i, j) {
    let best = null; if (this.ground(i, j) !== WATER || isleAt(i, j) !== 'home') return null;
    for (const [a, b] of [[1, 0], [0, 1]]) { const L = [[i, j]]; let ok = true; for (const d of [1, -1]) for (let k = 1; ; k++) { const x = i + a * d * k, y = j + b * d * k; if (this.ground(x, y) !== WATER) { if (this.blocked(x, y)) ok = false; break; } if (L.length > 2) { ok = false; break; } d > 0 ? L.push([x, y]) : L.unshift([x, y]); } if (ok && L.every(([x, y]) => !this.at(x, y)) && L.some(([x, y]) => this.map[x][y] === BROOK) && (!best || L.length < best.cells.length)) best = { cells: L, way: a ? 'i' : 'j' }; }
    return best;
  }
  canPlace(kind, i, j) {
    const B = BUILD[kind], cold = this.season() === 'winter'; if (B.when && this.season() !== B.when) return '눈이 와야 만들 수 있어요'; if (cold && (isPlot(kind) || kind === 'bed')) return '땅이 얼었어요. 봄에 일궈요'; if (B.over) return this.span(i, j) ? '' : '개울 폭이 좁은 곳에 놓아요'; if (kind === 'raft' && this.obj.some(o => o.kind === 'raft')) return '뗏목은 하나면 돼요'; if (kind === 'boat' && this.obj.some(o => o.kind === 'boat' || o.kind === 'yacht')) return '나룻배는 한 척이면 돼요';
    for (let a = 0; a < B.w; a++) for (let b = 0; b < B.w; b++) { const o = this.at(i + a, j + b), g = this.ground(i + a, j + b);
      if (o && o.kind === 'yard') return '짐을 쌓는 자리예요'; if (o && o.kind !== 'stump') return '자리가 있어요';
      if (B.water) { if (g !== WATER) return '바닷가 물 위에 놓아요'; } else if (g === WATER) return '물 위에는 못 지어요';
      if ((isPlot(kind) || kind === 'bed') && g === SAND) return '모래에는 심을 수 없어요'; }
    if (B.water && !this.sides({ i, j, w: 1 }).some(([a, b]) => Math.abs(a - i) + Math.abs(b - j) === 1 && !this.blocked(a, b))) return '땅에 붙은 물에 놓아요';
    if (B.water && (i < 1 || j < 1 || i >= N - 1 || j >= N - 1)) return '너무 멀어요';
    if (B.water && (this.map[i][j] === BROOK || isleAt(i, j) !== 'home')) return '우리 섬 바닷가에 놓아요';
    if (SHIP[kind] && this.sides({ i, j, w: 1 }).filter(([a, b]) => this.ground(a, b) === WATER && this.map[a] && this.map[a][b] !== BROOK).length < 4) return '바다가 트인 곳에 놓아요'; if (SHIP[kind] && this.obj.some(o => (isShip(o) && (o.at || 'home') === 'home' || o.kind === 'dock' || o.kind === 'net') && Math.hypot(o.i - i, o.j - j) < (isShip(o) ? 4.5 : 3))) return '다른 배나 낚시터에서 조금 떨어진 곳에 놓아요';
    if (!B.water && isleAt(i, j) !== 'home') return '여기는 짓지 않고 둘러보기만 해요';
    return '';
  }
  place(kind, i, j) { if (this.canPlace(kind, i, j)) return null; const B = BUILD[kind]; for (let a = 0; a < B.w; a++) for (let b = 0; b < B.w; b++) { const s = this.at(i + a, j + b); if (s) this.drop(s); } const sp = B.over ? this.span(i, j) : null, o = sp ? this.add(kind, sp.cells[0][0], sp.cells[0][1], { done: false, paid: false, cells: sp.cells, way: sp.way }) : this.add(CROP[kind] ? 'field' : kind, i, j, CROP[kind] ? { done: false, paid: false, crop: kind } : { done: false, paid: false }); o.rush = this.day; this.recall(); this.wake(); this.ev('placed', { o }); return o; }
  wake() { for (const p of this.people) if (p.st === 'idle') p.wait = Math.min(p.wait, .15 + this.R() * .3); }
  lacks(o) { if (o.paid) return null; const out = {}; let any = false; for (const [k, n] of Object.entries(BUILD[o.kind].cost)) if (this.res[k] < n) { out[k] = n - this.res[k]; any = true; } return any ? out : null; }
  crewOf(o) { return this.people.filter(p => p.job && p.job.o === o); }

  // ---------- 헐기: 다 지은 건물도 치울 수 있어요. 재료 절반을 돌려받아요 ----------
  canRaze(o) { return !!BUILD[o.kind] && o.done && !BUILD[o.kind].deco && !SHIP[o.kind] && !['field', 'bridge', 'fold', 'well', 'cote'].includes(o.kind); }
  refund(o) { const out = {}; if (o.wood) out.log = o.wood; { const n = !['hut', 'forge'].includes(o.kind) ? 0 : (o.lug || 0) + (o.kind === 'hut' ? 2 * ((o.bunks || 1) - 1) : 0); if (n) out[o.kind === 'hut' ? 'log' : 'stone'] = n; } for (const [k, n] of Object.entries(BUILD[o.kind].cost)) if (n > 1) out[k] = (out[k] || 0) + Math.floor(n / 2); if (o.loaf) out.bread = o.loaf; for (const c of o.casks || []) out[c.k || 'beer'] = (out[c.k || 'beer'] || 0) + c.n; return out; }
  raze(o) {
    if (!this.canRaze(o) || this.night) return false; if (o.wools) this.got.wools = o.wools; if (o.herd) { const K = this.got.kin = this.got.kin || {}; (K[o.kind] = K[o.kind] || []).push(o.herd); }        // 양은 다시 지을 때까지 잘 맡겨 둬요
    const back = this.refund(o); this.release(o); this.drop(o); for (const k in back) this.res[k] = Math.max(this.res[k], Math.min(this.cap(), this.res[k] + back[k])); this.razed = this.razed || {}; this.razed[o.kind] = (this.razed[o.kind] || 0) + 1;
    this.addYard(); this.ev('razed', { o, back }); this.wake(); return true;
  }
  // 건물에 둘러싸여 갇혔으면: 가장 가까운 트인 곳까지 사이를 비집고 나와요 (물은 못 건너요)
  unstick(p) {
    if (this.isle(p) !== 'home' || this.night || this.t < (p.tried || 0)) return false; p.tried = this.t + 3; const OPEN = 80, size = F => F.D.reduce((n, d) => n + (d < 1e8), 0), at = [Math.round(p.i), Math.round(p.j)], F = this.flood(...at); if (size(F) >= OPEN) return false;
    const T = this.flood(at[0], at[1], 'all'), seen = new Set(), L = []; for (let c = 0; c < N * N; c++) if (T.D[c] < 1e8 && F.D[c] > 1e8 && !this.blocked(Math.floor(c / N), c % N)) L.push(c); L.sort((a, b) => T.D[a] - T.D[b]);
    for (const c of L) { if (seen.has(c)) continue; const R = this.flood(Math.floor(c / N), c % N); let n = 0; for (let k = 0; k < N * N; k++) if (R.D[k] < 1e8) { seen.add(k); n++; } if (n < OPEN) continue; p.job = null; p.path = this.pathTo(T, Math.floor(c / N), c % N); p.squeeze = true; p.st = 'walk'; p.t = 0; if ((this.at(...at) || {}).kind !== 'arbor') this.ev('squeeze', { p }); return true; } return false;
  }

  // ---------- 손이 빈 사람이 스스로 일을 골라요 ----------
  jobsFor(p) {
    const J = [], full = k => this.full(k); let waiting = true;
    const here = this.isle(p);
    for (const o of this.obj) {
      if (o.sailing || isleAt(o.i, o.j) !== here) continue;          // 바다 건너의 일은 거기 있는 사람이 해요
      const n = this.people.reduce((s, q) => s + (q.job && q.job.o === o ? 1 : 0), 0), B = BUILD[o.kind], G = GATHER[o.kind];
      if (FOLK[o.kind]) { if (o.mark && !n) J.push([o, 'find', -60]); }
      else if (G) { const own = !o.mark && SHORE[o.kind] && this.wantSea(o.kind); if ((o.mark || own) && !n && !full(Object.keys(G.gives)[0])) J.push([o, G.tool, own ? 240 : 60]); }
      else if (B && !o.done) { if (n < B.crew && (o.paid || (waiting && !this.lacks(o)))) J.push([o, 'build', o.kind === 'field' ? 40 : 0]); else if (!o.paid && !n && B.cost.log && this.lacks(o)) waiting = o.kind === 'mill' ? waiting : false; }   // 먼저 놓은 터가 재료를 먼저 써요
      else if (o.kind === 'field') { const k = CROP[o.crop] ? CROP[o.crop].k : 'food'; if (o.ripe && !n && !full(k) && (o.mark || !this.loading(k))) J.push([o, 'reap', o.mark ? -40 : 20]); }
      else if (HERD[o.kind]) { const k = HERD[o.kind].gives; if (!n && !full(k) && (o.out || 0) >= (this.hour > 16 ? 1 : 3)) J.push([o, 'collect', 60]); if (!n && (o.extra || 0) >= (this.fold() && !this.got.fowl ? 5 : 2) && this.hour > 12 && this.got.pan && this.res.chicken < 2 && !this.held('chicken')) J.push([o, 'catch', 50]); }
      else if (isShip(o)) { if (o.at === 'reed' && o.feed && this.rick() && n < 2) J.push([o, 'unhay', -20]); if (o.at === 'home' && this.trip && this.trip.phase === 'load' && o === this.ship() && n < 5) { const k = Object.keys(this.trip.deal.give).find(k => this.toPack(k) > 0 && this.res[k] > 0), d = k && (k === 'kid' && this.obj.find(q => q.kind === 'pen' && q.done) || k === 'fowl' && this.obj.find(q => q.kind === 'coop' && q.done) || k === 'ewe' && this.ranch() || this.packAt(o)); if (d) J.push([d, 'pack', -30]); } if (o.at === 'home' && n < 4 && !this.trips().some(T => this.shipOf(T) === o) && this.canUnload(o)) J.push([o, 'fetch', 0]); }
      else if (o.kind === 'hut') { if (o.order && o.lug && n < 2) J.push([o, 'bunk', 20]); }
      else if (o.kind === 'forge') { if (o.make && o.lug && !n && (p.name === SMITH || !this.smith())) J.push([o, 'forge', -20]); }
      else if (o.kind === 'oven') { if (o.loaf && o.bake >= BAKE && !n && !full('bread')) J.push([o, 'take', 10]); }
      else if (o.kind === 'ranch') { const m = (o.wools || []).filter(w => w >= FLEECE).length; if (m > n && n < (this.shearDay() ? 5 : 2) && this.season() !== 'winter' && !full('wool')) J.push([o, 'shear', this.shearDay() ? -20 : 50]); }
      else if (o.kind === 'cote') { if (this.mayClip()) { if (n < 4) J.push([o, 'clip', -20]); } if (this.tending && (o.wool || 0) >= (this.mayClip() ? 40 : 1) && this.people.filter(q => q.job && q.job.what === 'bale').length < Math.ceil(o.wool / 40)) J.push([o, 'bale', this.mayClip() ? 10 : -10]); }
      else if (o.kind === 'nest') { if (this.tending && !n && o.n > this.leave() && !full('wegg') && !this.fowls().some(f => f.sit === o.id || f.nest === o.id)) J.push([o, 'seek', 30]); }
      else if (o.kind === 'fowl') { if (this.tending && !n && !full('live') && this.forSale(o)) J.push([o, 'basket', 34]); }
      else if (o.kind === 'goat') { if (this.tending && !n && o.u >= 1 && this.grown(o)) { if (o.milk > 0 && !full('milk')) J.push([o, 'milk', 20]); else if (o.hair > 1) J.push([o, 'brush', 40]); else if (this.spareGoat() === o) J.push([o, 'cull', 80]); } }
      else if (o.kind === 'brewery' || o.kind === 'dairy') { if (!n && this.ripeCask(o)) J.push([o, 'tap', 30]); }
      else if (o.kind === 'net') { if (o.haul && n < 2 && this.hour < 16) J.push([o, 'pull', n ? -150 : -10]); else if (!o.haul && !o.set && !n && this.hour >= 15.5) J.push([o, 'cast', 30]); }
      else if (o.kind === 'dock') { const w = this.wantFish(); if (!n && (w || !full('food'))) J.push([o, 'fish', w ? 220 : 900]); }
    }
    if (here === 'home' && this.res.log > 0 && this.woodLack() > 0 && (waiting || this.season() === 'winter' && this.wood() < this.woodNight())) { const d = this.packAt(this.hearth()); if (d) J.push([d, 'grab-wood', 70]); }      // 겨울 장작: 통나무를 불가로 날라 쌓아요
    if (here === 'home') for (const r in LUG) { if (r === 'ore' && p.name !== SMITH && this.smith()) continue; const o = this.res[LUG[r].k] >= LUG[r].n && this.lugFor(r), d = o && this.packAt(o); if (d) J.push([d, 'grab-' + r, r === 'ore' ? -20 : 20]); }
    if (here === 'home') { const o = this.hungryPen(), d = o && this.packAt(o); if (d) J.push([d, 'grab-feed', 80]); }
    if (here === 'home') { const q = this.serveNext(), d = q && this.packAt(this.arbor()); if (d) J.push([d, 'grab-treat', -50]); }
    if (here === 'home') for (const r of Object.keys(RECIPE)) { const d = this.canCook(r) && this.packAt(this.stove(r)); if (d) J.push([d, 'grab-' + r, r === 'juice' ? 160 : (this.stove(r) || {}).want === r ? -10 : 90]); }
    const bonus = { chop: ['chop'], mine: ['mine'], eat: ['pick', 'reap', 'fish'], build: ['build'] }[p.pref] || [];
    return J.map(([o, what, s]) => [o, what, s - (bonus.includes(what) ? (what === 'fish' ? 860 : 250) : 0)]);
  }
  // 손에 든 것이 있으면: 가까이에 같은 것이 더 있고 들 수 있으면 마저 들고, 아니면 짐터나 창고로 날라요
  haul(p) {
    if (p.carry.to === 'raft' && !(this.trip && this.trip.phase === 'load')) delete p.carry.to; if (p.carry.r && !this.stove(p.carry.r, p.carry.at)) { delete p.carry.r; delete p.carry.to; } const c = p.carry, F = this.flood(Math.round(p.i), Math.round(p.j)); let best = null, bs = 70;
    if (c.k !== 'log' && !c.to) for (const [o, what] of this.jobsFor(p)) { const n = what === 'fish' || what === 'fetch' || what === 'pack' || what.startsWith('grab-') ? 0 : givesOf(o)[c.k] || 0; if (!n || c.n + n > HOLD[c.k]) continue; const s = this.bestSide(o, F, p); if (s && s[2] < bs) { bs = s[2]; best = { o, what, si: s[0], sj: s[1] }; } }
    if (!best) { let o = null, s = null; for (const d of c.to === 'raft' ? [this.ship()] : c.r ? [this.stove(c.r, c.at)] : this.depots()) { const q = this.bestSide(d, F, p, true); if (q && (!s || q[2] < s[2])) { o = d; s = q; } } o = o || this.depot(); if (!s || s[2] > 1e8) { if (this.unstick(p)) return; if (o && (p.lost = (p.lost || 0) + 1) < 20) { p.wait = 1; return; } this.unload(p, o || p); return; } best = { o, what: c.r === 'wood' ? 'stoke' : c.r === 'lay' ? 'lay' : c.r === 'feed' ? 'feed' : c.r === 'hay' ? 'hay' : c.r === 'treat' ? 'serve' : LUG[c.r] ? 'lug' : c.r ? 'cook' : 'store', si: s[0], sj: s[1] }; }
    p.lost = 0; p.job = best; p.path = this.pathTo(F, best.si, best.sj); p.st = 'walk'; p.t = 0; p.beats = 0;
  }
  take(p, k, n, s) { if (k === 'copper') this.stat.copper = (this.stat.copper || 0) + n; if (p.carry && p.carry.k === k) p.carry.n += n; else p.carry = { k, n }; if (s) p.carry.s = s; this.ev('take', { p, k, n }); }
  unload(p, o) { const c = p.carry; p.carry = null; if (c && WARM.includes(c.k)) return this.lay(c.k); if (c && isShip(o)) { o.cargo = o.cargo || {}; o.cargo[c.k] = (o.cargo[c.k] || 0) + c.n; this.ev('load', { p, o, k: c.k, n: c.n }); return; } if (c) this.gain(c.k, c.n, o, p, c.s); }
  // 장터로 보낼 짐: 창고에서 들고 나와 뗏목에 실어요
  wantFish() { return this.built('fire') > 0 && this.goal > MILL && this.pantry().fish < 4 && this.res.grill < this.people.length * (this.season() === 'autumn' ? 6 : 1); }
  hungryPen0(p) { const j = p.job; p.job = null; const o = this.hungryPen(); p.job = j; return o; }        // 나를 빼고 셈해요
  // 당근: 며칠 먹을 것을 남기고도 넉넉한가
  spare() { return Math.min(this.pantry().carrot, this.res.food - this.people.length * EAT * 3); }
  pressing() { return ['juice', 'sell'].includes((GOALS[this.goal] || {}).id) && this.res.juice < 30; }        // 할 일이 주스면 주스부터
  grain() { return this.res.wheat >= GRAIN && !this.loading('wheat'); }        // 닭에게 밀을 줄 만큼 넉넉한가
  hungryPen() { const root = this.spare() >= (this.pressing() ? 30 : 10), grain = this.grain(); if (!root && !grain) return null; let b = null, bf = TROUGH - 9; for (const o of this.obj) if (HERD[o.kind] && o.done && (root || o.kind === 'coop')) { const f = (o.feed || 0) + this.people.reduce((n, p) => n + (p.carry && p.carry.r === 'feed' && p.carry.at === o.id ? p.carry.n : 0), 0); if (f < bf) { bf = f; b = o; } } return b && this.people.filter(p => p.job && p.job.what === 'grab-feed').length < this.obj.filter(o => HERD[o.kind] && o.done).length ? b : null; }
  canCook(r) { const R = RECIPE[r], have = R.k === 'food' ? this.pantry()[R.s] : this.res[R.k] || 0; if (r === 'juice') return this.goal > MILL && this.spare() >= R.n * (this.pressing() ? 1 : 3) && this.res.juice < LOAD && !this.loading('food') && !!this.stove(r) && this.people.filter(p => p.carry && p.carry.r === r || p.job && p.job.what === 'grab-juice').length < 2 * this.mills('flour').length; const busy = this.people.some(p => p.carry && p.carry.r === r || p.job && p.job.what === 'grab-' + r), lots = this.res.wheat >= 120 && !this.loading('wheat'), n = this.people.length;        // 밀이 많으면 팔 것까지 넉넉히 만들어요
    if (r === 'flour') return this.goal >= OVEN && have >= R.n && !busy && !this.loading('wheat') && !!this.stove(r) && (this.res.flour || 0) < (lots ? 48 : 18) && (!!this.oven() || (this.res.flour || 0) < 6);
    if (r === 'bread') { const o = this.oven(); return !!o && have >= R.n && !busy && !o.loaf && !this.loading('flour') && this.res.bread < (lots ? 100 : Math.max(8, n * (this.season() === 'autumn' ? 6 : 3))); }
    if (r === 'mak') { const o = this.brewery(); return !!o && !!this.arbor() && have >= R.n && !busy && (o.casks || []).length < CASKS && !this.loading('wheat') && (o.want === r || this.res.mak + this.inCasks('mak') < n * 2); }
    if ((r === 'beer' || r === 'wine') && !busy && have >= R.n) { const o = this.brewery(); if (o && o.want === r && (o.casks || []).length < CASKS) return true; }
    if (r === 'beer') { const o = this.brewery(); return !!o && have >= R.n + (this.goal === BEER || this.goal === CHIMAC ? 0 : 12) && !busy && (o.casks || []).length < CASKS && !this.loading('wheat') && this.res.beer + this.inCasks('beer') < n * (lots ? 12 : 4); }
    if (r === 'wine') { const o = this.brewery(); return !!o && have >= R.n && !busy && (o.casks || []).length < CASKS && !this.inCasks('wine') && !this.loading('grape') && ((this.res.gjuice || 0) >= n || !this.stove('gjuice')) && (this.res.wine || 0) < n * 4; }        // 포도주 통은 한 번에 하나라 맥주 자리가 남아요
    if (r === 'knit') return !!this.loom() && !!this.house() && have >= R.n && !busy && !this.loading('wool') && !!this.toKnit();
    if (r === 'cheese') { const o = this.dairy(), G = (GOALS[this.goal] || {}).id; return !!o && have >= R.n + (G === 'cheese' ? 0 : n) && !busy && (o.casks || []).length < CASKS && !this.loading('milk') && (this.res.cheese || 0) + this.inCasks('cheese') < n * (have >= 60 ? 12 : 5); }
    if (r === 'gjuice') return this.goal >= BEER && have >= R.n && (this.res[r] || 0) < this.people.length * 4 && !!this.stove(r) && !this.people.some(p => p.carry && p.carry.r === r || p.job && p.job.what === 'grab-' + r); return have >= R.n && this.goal > MILL && (this.res[r] || 0) < Math.max(8, this.people.length * (this.season() === 'autumn' ? 6 : 3)) && !!this.stove(r) && !this.people.some(p => p.carry && p.carry.r === r || p.job && p.job.what === 'grab-' + r); }
  stove(r, at) { return r === 'wood' ? this.hearth() : r === 'lay' ? this.house() : r === 'hay' ? this.rick() : r === 'treat' ? this.arbor() : r === 'feed' || LUG[r] ? this.obj.find(o => o.id === at && o.done) : RECIPE[r].at === 'hut' ? this.house() : RECIPE[r].at === 'oven' ? this.oven() : RECIPE[r].at === 'brewery' ? this.brewery() : RECIPE[r].at === 'dairy' ? this.dairy() : RECIPE[r].at === 'loom' ? this.loom() : RECIPE[r].at === 'fire' ? this.obj.find(o => o.kind === 'fire' && o.done) : this.mills('flour')[0]; }
  toPack(k) { const f = this.ship(), T = this.trip; return T && T.deal ? T.deal.give[k] - ((f.cargo || {})[k] || 0) - this.people.reduce((n, p) => n + (p.carry && p.carry.to === 'raft' && p.carry.k === k ? p.carry.n : 0), 0) : 0; }
  packAt(f) { return this.depots().filter(d => !isShip(d)).sort((a, b) => Math.hypot(a.i - f.i, a.j - f.j) - Math.hypot(b.i - f.i, b.j - f.j))[0] || null; }
  // ---------- 쉬는 시간: 먹을 것과 잠자리가 넉넉하면, 오후 늦게 둘씩 돌아가며 바닷가에 앉아요 ----------
  easy() { return !!this.house() && this.snug() && this.res.food >= this.people.length * EAT * 3 && this.season() !== 'winter' && !this.night; }
  offDuty() { const L = this.people.filter(p => this.isle(p) === 'home' && p.st !== 'aboard'), n = L.length; return n < 3 ? [] : [L[this.day * 2 % n], L[(this.day * 2 + 1) % n]]; }
  mayRest(p, J) { return this.hour >= 15.5 && this.hour < 18 && p.restDay !== this.day && !this.trip && !this.angling && this.easy() && !J.some(j => j[0].mark || ['build', 'find', 'bunk', 'forge', 'grab-bunk', 'grab-ore', 'pull'].includes(j[1])) && this.offDuty().includes(p); }
  beach(p) {                                    // 앉을 자리: 집에서 멀지 않고, 낚시터와 그물에서 떨어진 모래밭
    const h = this.home(), F = this.flood(Math.round(p.i), Math.round(p.j)), L = []; for (let i = 1; i < HOME; i++) for (let j = 1; j < HOME; j++) { if (this.map[i][j] !== SAND || this.at(i, j) || F.D[i * N + j] > 1e8) continue; const w = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => [i + a, j + b]).find(([a, b]) => this.map[a] && this.map[a][b] === WATER && !this.at(a, b)); if (!w || this.obj.some(o => BUILD[o.kind] && BUILD[o.kind].water && Math.hypot(o.i - i, o.j - j) < 2.5) || this.people.some(q => q !== p && q.job && q.job.what === 'angle' && Math.hypot(q.job.si - i, q.job.sj - j) < 1.5)) continue; L.push([F.D[i * N + j] + Math.hypot(i - h[0], j - h[1]) * 6 + (w[0] > i || w[1] > j ? 0 : 60), i, j, w]); }
    L.sort((a, b) => a[0] - b[0]); return L.length ? [L[Math.floor(this.R() * Math.min(5, L.length))], F] : null;
  }
  rest(p) { p.restDay = this.day; const b = this.beach(p); if (!b) return false; const [[, i, j, w], F] = b; p.job = { o: { id: -1, kind: 'beach', i: w[0], j: w[1], w: 1 }, what: 'angle', si: i, sj: j }; p.path = this.pathTo(F, i, j); p.st = 'walk'; p.t = 0; p.beats = 0; this.ev('rest', { p }); return true; }
  recall() { for (const p of this.people) if (p.job && p.job.what === 'angle' || p.st === 'play') { this.free(p); p.wait = .05; } }        // 새로 맡긴 일이 있으면 바로 돌아와요
  // 먼바다 낚시: 이틀에 한 번, 쉴 차례인 둘이 뗏목을 타고 나가요
  seaDayOut() {
    if (this.wish || this.wet() || this.hour < 12.5 || this.hour >= 14 || this.day % 2 || this.outDay === this.day || this.people.length < 4 || this.angling || !this.easy()) return false; const G = GOALS[this.goal] || {}, f = this.fisher(), two = this.ships().length > 1;
    return !!f && f.at === 'home' && !f.cargo && !this.trip && !G.at && !G.cut && !G.find && !G.party && (two || !G.sail) && !this.partyDay() && !this.obj.some(o => o.mark || BUILD[o.kind] && !o.done && o.paid);
  }
  openSea(f) { const o2 = this.trips().map(T => T.path && T.to === 'sea' && this.shipOf(T) !== f ? T.path[T.path.length - 1] : null).filter(Boolean), want = f.kind === 'yacht' ? 15 : 11, wide = (i, j) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (!this.map[i + a] || this.map[i + a][j + b] !== WATER || this.at(i + a, j + b)) return false; return true; }, L = []; for (let i = 4; i < HOME - 3; i++) for (let j = 4; j < HOME - 3; j++) { const d = Math.hypot(i - f.i, j - f.j); if (d > 7 && d < 22 && !o2.some(q => Math.hypot(q[0] - i, q[1] - j) < 5) && wide(i, j)) L.push([Math.abs(d - want) + h3(i, j, this.day) * 3, i, j]); } L.sort((a, b) => a[0] - b[0]); return L.length ? [L[0][1], L[0][2]] : null; }
  // ---------- 염소 섬: 갈대섬에 풀어 키워요. 갈대와 풀을 뜯어 먹고, 봄가을에 새끼가 태어나요. 며칠에 한 번 둘이 건너가 젖을 짜고 털을 빗어 줘요 ----------
  // ---------- 이름과 버릇: 닭장의 세 마리, 우리의 염소, 목장의 양은 저마다 이름(n), 빛깔(c), 버릇(h)이 있어요 ----------
  cub(kind, k, ma) { const K = KIN[kind], used = new Set(this.obj.flatMap(o => (o.herd || []).map(q => q.n))), n = K.names.find(n => !used.has(n)) || K.names[k % K.names.length], a = h3(this.seed % 97, this.day, k + 3), b = h3(this.seed % 89, this.day, k + 17); return { n, c: ma && a > .25 ? ma.c : ma ? Math.floor(b * 3) : k % 3, h: ma && b > .33 ? ma.h : K.h[k % K.h.length], ma: ma ? ma.n : '' }; }
  tame(o, ma) { const K = KIN[o.kind], want = o.kind === 'ranch' ? (o.wools || []).length : K.n; o.herd = o.herd || []; while (o.herd.length < want) o.herd.push(this.cub(o.kind, o.herd.length, ma)); o.herd.length = want; return o.herd; }
  hen(o) { return (o.herd || []).find(q => q.h === 'brood') || (o.herd || [])[0]; }      // 알을 품는 어미
  call(q, name) { const n = String(name || '').replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ ]/g, '').trim().slice(0, 6); if (!n) return false; if (q.kind === 'goat') q.name = n; else q.n = n; this.ev('named', { n }); return true; }
  // ---------- 쥐와 고양이: 장터에 다녀온 배에서 쥐가 내려요. 창고의 밀과 치즈를 조금씩 먹는데, 바닥을 내지는 않아요. 고양이는 하루에 한 번 쥐를 쫓고 나머지는 자요 ----------
  barn() { return this.obj.find(o => o.kind === 'store' && o.done) || null; }
  stowaway(T) {
    if (this.got.cat && !this.cat) { const s = this.shore(this.shipOf(T)) || this.camp; this.cat = { n: '나비', i: s[0], j: s[1], path: [], st: 'sit', wait: 3, dir: [1, 0], glad: 0, hunted: this.day }; this.ev('catcome', { o: undefined }); return; }
    if (!this.barn() || !this.got.hen || (this.rats || 0) >= RATS || this.got.rat && h3(this.day, this.seed % 91, 5) < (this.cat ? .5 : .25)) return; const first = !this.got.rat; this.got.rat = true; this.rats = (this.rats || 0) + 1; this.ev('rat', { first, n: this.rats });
  }
  nibble() { if (!this.rats || !this.barn()) return; const n = Math.min(this.rats * 2, Math.max(0, this.res.wheat - 20)), c = !n && this.res.cheese > 2 ? 1 : 0; if (n) this.res.wheat -= n; if (c) this.res.cheese--; if (n || c) this.ev('nibble', { k: n ? 'wheat' : 'cheese', n: n || c }); if (!this.cat && this.day % 3 === 0) this.rats = Math.min(RATS, this.rats + 1); }
  ratSpots() {                                    // 창고 앞을 쪼르르 오가는 쥐들. 시각만 보고 정해요
    const o = this.barn(), out = []; if (!o || !this.rats) return out; const hunt = this.cat && this.cat.st === 'hunt'; for (let k = 0; k < this.rats; k++) { const z = this.t * (hunt ? .5 : .13) + k * .37, u = z - Math.floor(z); if (u > .6) continue; const q = u / .6, v = q < .4 ? q / .4 * .45 : q < .6 ? .45 : .45 + (q - .6) / .4 * .55, back = Math.floor(z) % 2, a = -.7 + (back ? 1 - v : v) * 2.6, go = q < .4 || q >= .6, d = back ? -1 : 1; out.push(k % 2 ? { i: o.i + 1.72, j: o.j + a, dir: [0, d], go } : { i: o.i + a, j: o.j + 1.72, dir: [d, 0], go }); } return out;
  }
  stroke() { const c = this.cat; if (!c) return false; c.glad = this.day; if (c.st === 'walk') c.path = []; c.st = 'sit'; c.wait = 4; this.ev('purr', {}); return true; }
  catGo(o, then) { const c = this.cat, F = this.flood(Math.round(c.i), Math.round(c.j)), L = this.sides(o).filter(([i, j]) => !this.blocked(i, j) && F.D[i * N + j] < 1e8).sort((a, b) => F.D[a[0] * N + a[1]] - F.D[b[0] * N + b[1]]); if (!L.length) return false; const q = L[Math.min(L.length - 1, then === 'hunt' ? 0 : Math.floor(h3(this.day, Math.floor(this.hour * 7), 2) * 3))]; c.path = this.pathTo(F, q[0], q[1]).slice(1); c.st = 'walk'; c.then = then; c.at = [o.i + (o.w - 1) / 2, o.j + (o.w - 1) / 2]; return true; }
  stepCat(dt) {
    const c = this.cat; if (!c) return; if (c.inn) { if (this.night) return; c.inn = false; c.st = 'groom'; c.wait = 4; const h = this.house(), q = h && this.sides(h).find(([i, j]) => !this.blocked(i, j)); if (q) [c.i, c.j] = q; }
    if (c.path.length) { const [a, b] = c.path[0], d = Math.hypot(a - c.i, b - c.j), go = dt * (c.then === 'hunt' ? 3 : 1.7); if (this.blocked(a, b)) { c.path = []; c.st = 'sit'; c.wait = 1; } else if (d <= go) { c.i = a; c.j = b; c.path.shift(); } else { c.dir = [(a - c.i) / d, (b - c.j) / d]; c.i += c.dir[0] * go; c.j += c.dir[1] * go; } if (c.path.length) return; }
    if (c.st === 'walk') { c.st = c.then || 'sit'; if (c.st === 'home') { c.inn = true; c.st = 'nap'; return; } const d = Math.hypot(c.at[0] - c.i, c.at[1] - c.j) || 1; c.dir = [(c.at[0] - c.i) / d, (c.at[1] - c.j) / d]; c.wait = { hunt: 5, nap: 16 + h3(this.day, Math.floor(this.hour), 9) * 14, groom: 6 }[c.st] || 5; }
    if (this.night) { const h = this.house(); if (!h) { c.st = 'nap'; return; } if (!this.catGo(h, 'home')) c.inn = true; return; }
    if ((c.wait -= dt) > 0) return; if (c.st === 'hunt') { c.hunted = this.day; c.st = 'sit'; c.wait = 3; if (this.rats) { this.rats--; this.stat.rats = (this.stat.rats || 0) + 1; this.ev('ratgone', { left: this.rats, o: this.barn() || undefined }); } return; }
    if (this.rats && c.hunted !== this.day && this.hour > 7.5 && this.hour < 17 && this.barn() && this.catGo(this.barn(), 'hunt')) return;
    const r = h3(this.day, Math.floor(this.hour * 5), 31), spots = this.obj.filter(o => o.done && ['fire', 'coop', 'pen', 'ranch', 'dock', 'oven', 'hut', 'store'].includes(o.kind) && isleAt(o.i, o.j) === 'home' && this.cells(o).every(([i, j]) => Math.hypot(i - this.camp[0], j - this.camp[1]) < 16)), o = spots[Math.floor(r * spots.length)]; if (!o || !this.catGo(o, r * 7 % 1 < .6 ? 'nap' : 'groom')) { c.st = 'sit'; c.wait = 5; }
  }
  flock() { return this.obj.filter(o => o.kind === 'goat'); }
  grown(o) { return this.day - o.born >= GROWN; }
  spareGoat() { const L = this.flock(); return L.length > 4 && !(this.tending && this.tending.meat) && (this.res.gmeat || 0) < 6 && L.find(o => !o.name && this.grown(o)) || null; }        // 이름이 있는 첫 두 마리는 늘 남겨요
  hasKids() { const f = this.ships().find(f => f.cargo && f.cargo.kid); return f ? 'ship' : this.built('pen') && !this.flock().length ? 'pen' : ''; }
  kidShip() { return this.ships().find(f => f.cargo && f.cargo.kid) || this.ship(); }        // 염소가 벌써 타고 있으면 그 배로 떠나요
  canSettle() {
    const f = this.kidShip(), at = this.hasKids(); if (!f) return '배가 있어야 해요'; if (this.flock().length) return '염소는 벌써 갈대섬에서 잘 지내요'; if (!this.found('lost3')) return '갈대섬에 먼저 다녀와야 해요'; if (!at) return '장터섬에서 염소를 바꿔 와야 해요'; if (this.season() === 'winter') return '겨울 바다는 거칠어서 못 떠나요. 봄에 떠나요';
    if (this.trip) return '배가 떠날 채비를 하고 있어요'; if (this.angling && this.angling.ship === f.id) return '배가 낚시하러 나갔어요. 곧 돌아와요'; if (this.ships().some(f => f.at !== 'home' && !(this.angling && this.angling.ship === f.id))) return '배가 우리 섬에 있어야 해요'; if (this.canUnload(f)) return '싣고 온 짐을 다 내리면 떠나요'; if (this.res.log < 8) return `쉼터를 지을 통나무가 ${8 - this.res.log}개 더 필요해요`; return this.night ? '날이 밝으면 떠나요' : '';
  }
  pioneer() {
    if (this.canSettle()) return false; const f = this.kidShip(); this.release(f); if (this.hasKids() === 'pen') this.res.kid = 2; const give = { log: 8 + ((f.cargo || {}).log || 0), kid: 2 }; this.wish = false; this.trip = { to: 'reed', ship: f.id, phase: 'load', herd: true, crew: this.crewFor('reed').map(p => p.id), t: 0, deal: { give, get: {} } }; this.wake(); this.ev('load', { deal: this.trip.deal }); return true;
  }
  free2(f) {                                    // 닿으면 염소를 풀고, 싣고 온 통나무로 쉼터를 지어요
    const c = f.cargo, home = [REED.i, REED.j], dry = (i, j) => isleAt(i, j) === 'reed' && this.ground(i, j) !== WATER, L = []; for (let i = REED.i - 9; i < REED.i + 9; i++) for (let j = REED.j - 9; j < REED.j + 9; j++) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => dry(i + a, j + b))) L.push([Math.hypot(i - home[0], j - home[1]) + Math.hypot(i - f.i, j - f.j) * .6 + [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([a, b]) => this.ground(i + a, j + b) === SAND).length * 2, i, j]); L.sort((a, b) => a[0] - b[0]);
    const S0 = this.shore(f), soft = (q, k) => !q || ['reed', 'stump', ...(k ? ['pebble', 'bush', 'tree', 'pine', 'rock'] : [])].includes(q.kind); for (const [k, [, i, j]] of S0 ? [0, 1].flatMap(k => L.map(q => [k, q])) : []) {
      const o = { i, j, w: 2 }, ring = this.sides(o).filter(([a, b]) => dry(a, b)); if (ring.length < 8 - k * 3 || ![...ring, ...this.cells(o)].every(([a, b]) => soft(this.at(a, b), k)) || Math.hypot(i + .5 - S0[0], j + .5 - S0[1]) < 3 - k) continue; const cut = [...ring, ...this.cells(o)].map(([a, b]) => this.at(a, b)).filter(Boolean); for (const q of cut) this.unOcc(q); const hut = Object.assign(o, { kind: 'fold' }); this.setOcc(hut); hut.done = true;        // 지어도 배까지 길이 이어지는 자리인지 미리 봐요
      const F = this.flood(S0[0], S0[1]), ok = ring.every(([a, b]) => F.D[a * N + b] < 1e8); this.unOcc(hut); for (const q of cut) this.setOcc(q); if (!ok) continue; for (const q of cut) this.drop(q); this.ev('placed', { o: this.add('fold', i, j, { done: false, paid: true }) }); break;
    }
    c.log = (c.log || 0) - 8; delete c.kid; for (const k in c) if (c[k] <= 0) delete c[k]; if (!Object.keys(c).length) f.cargo = null; const S = this.shore(f) || home, near = []; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (!this.blocked(S[0] + a, S[1] + b) && dry(S[0] + a, S[1] + b)) near.push([Math.hypot(a, b), S[0] + a, S[1] + b]); near.sort((a, b) => a[0] - b[0]);
    ['달래', '머루'].forEach((name, k) => { const q = near[Math.min(near.length - 1, 2 + k * 3)] || [0, ...home]; this.ev('kid', { o: this.add('goat', q[1], q[2], { name, c: k, h: k ? 'tail' : 'climb', born: -9, milk: 1, hair: 2, glad: 0, u: 1, fi: q[1], fj: q[2], wait: 1 + k }) }); }); this.ev('freed', { f });
  }
  tendToday() { const G = GOALS[this.goal] || {}, f = this.ship(), L = this.flock(); if (L.length && this.obj.some(o => (o.kind === 'fold' || o.kind === 'cote') && !o.done) && this.tendOn !== this.day && this.hour >= 7 && this.hour < 12 && !this.trip && f && f.at === 'home' && !this.canSail('reed')) return true; if (!L.length || this.tendOn === this.day || this.hour < 7.5 || this.hour >= 11 || this.people.length < 4 || this.season() === 'winter' || this.trip || this.wish || !f || f.at !== 'home' || f.cargo || G.sail || G.at || G.cut || G.find || G.party || G.settle || this.partyDay() && this.hour < 9.8 && this.season() !== 'winter') return false; const milk = L.reduce((n, o) => n + (this.grown(o) ? o.milk : 0), 0), bale = this.cote(); if (bale && (bale.wool > 0 || this.season() === 'spring' && this.woolly().length > 3)) return true; return G.id === 'cheese' && this.res.milk + this.held('milk') < 6 && !this.inCasks('cheese') ? milk > 1 : this.easy() && !this.partyDay() && this.day % 4 === 1 && milk + this.obj.reduce((n, o) => n + (o.kind === 'nest' ? Math.max(0, o.n - this.leave()) : o.kind === 'fowl' && this.forSale(o) ? 2 : 0), 0) >= 4; }
  tend() { if (!this.flock().length || this.canSail('reed')) return false; this.tendOn = this.day; return this.sail('reed'); }
  // ---------- 뱃놀이: 아침에 도시락을 싣고 모두 요트에 타요. 바위섬과 장터섬을 지나 먼바다에서 낚시하고(0), 갈대섬에 내려 도시락을 먹고(1), 바깥 바다로 돌아 나와 갑판에서 노을을 보고(2), 집으로 와요(3) ----------
  partyDay() { return this.day % 4 === 0 && (this.stat.party || 0) > 0 && this.built('yacht') > 0; }
  canParty() {
    const f = this.obj.find(o => o.kind === 'yacht' && o.done); if (!f) return '요트가 있어야 해요'; if (this.season() === 'winter') return '겨울 바다는 거칠어서 못 떠나요. 봄에 떠나요'; if (this.wet()) return '비가 와요. 오늘은 쉬고 날이 개면 떠나요'; if (this.trip) return '배가 떠날 채비를 하고 있어요'; if (this.angling) return '뗏목이 낚시하러 나갔어요. 돌아오면 함께 떠나요'; if (f.at !== 'home') return '요트가 우리 섬에 있어야 해요'; if (this.people.some(p => this.isle(p) !== 'home')) return '모두 우리 섬에 모이면 떠나요';
    if (this.night || this.hour < 6 || this.hour >= 11) return '섬을 다 돌고 노을에 돌아오려면 아침에 떠나요'; if (this.hour < 8.5) return '해가 조금 더 오르면 떠나요. 조금만 기다려요'; if (f.cargo) return '싣고 온 짐을 다 내리면 떠나요'; if (this.outDay === this.day) return '오늘은 벌써 바다에 다녀왔어요'; return '';
  }
  picnic() {                                     // 도시락 세 가지와 마실 것. 치킨은 노을 안주로 남겨요
    const n = this.people.length, out = {}, has = k => (this.res[k] || 0) >= n, sip = ['beer', 'gjuice', 'juice', 'wine', 'milk'].find(has); if (sip) out[sip] = n; if (this.res.chicken >= 2 && this.goal > CHIMAC) out.chicken = 2;
    const box = ['bread', 'cheese', 'grill', 'egg'].filter(has).slice(0, 3); for (const k of box) out[k] = n; if (!box.length && this.res.food >= n * 3) out.food = n; return out;
  }
  party() {
    if (this.canParty()) return false; const f = this.ship(), give = this.picnic(), any = Object.keys(give).length > 0; this.release(f); this.recall(); this.outDay = this.day; for (const p of this.people) p.restDay = this.day;
    this.wish = false; for (const p of this.people) if (p.job && p.st !== 'aboard') this.free(p);
    this.trip = { to: 'sea', ship: f.id, party: true, out: true, phase: any ? 'load' : 'board', crew: this.people.map(p => p.id), t: 0, stage: 0, seen: [] }; if (any) { const d = this.packAt(f) || f; this.trip.deal = { give, get: {} }; this.trip.packers = this.people.slice().sort((a, b) => !!a.carry - !!b.carry || Math.hypot(a.i - d.i, a.j - d.j) - Math.hypot(b.i - d.i, b.j - d.j)).slice(0, Math.max(2, this.people.length - 2)).map(p => p.id); } this.wake(); this.ev('party', { crew: this.people }); return true;
  }
  // 아무 때나 정해 두면 아침에 떠나요. 오늘이 늦었으면 내일이에요
  planParty() { const f = this.obj.find(o => o.kind === 'yacht' && o.done); if (!f || this.season() === 'winter' || this.trip && this.trip.party) return ''; if (this.party()) return 'now'; this.wish = true; return !this.wet() && !this.night && this.hour < 11 && this.hour >= 6 && this.outDay !== this.day ? 'today' : 'next'; }
  packing(p) { const T = this.trip; return !!T && !!T.party && T.phase === 'load' && T.packers.includes(p.id); }
  partying() { return !!this.trip && !!this.trip.party && this.trip.phase !== 'load'; }
  turnBack(T) {                                  // 「집으로」: 어디에 있든 바로 뱃머리를 돌려요
    if (!T || T.to === 'home' || !['angle', 'feast', ...(T.party ? ['sail', 'picnic'] : [])].includes(T.phase)) return false; const f = this.shipOf(T), crew = this.people.filter(p => T.crew.includes(p.id));
    if (!T.party) { T.t = 1e3; if (T.phase === 'angle') T.skip = true; return true; } if (T.phase === 'picnic') { T.home = true; this.pack(T); return true; } return this.leg(T, f, 3, crew);
  }
  // 넓은 바다 가운데 바라는 자리에서 가장 가까운 칸
  openAt(i, j) { for (const w of [3, 2, 1]) { let b = null, bd = 9; for (let a = Math.max(w, i - 9); a < N - w && a <= i + 9; a++) for (let c = Math.max(w, j - 9); c < N - w && c <= j + 9; c++) { const d = Math.hypot(a - i, c - j); if (d >= bd) continue; let ok = true; for (let x = -w; x <= w && ok; x++) for (let y = -w; y <= w && ok; y++) if (this.ground(a + x, c + y) !== WATER || this.at(a + x, c + y)) ok = false; if (ok) { bd = d; b = [a, c]; } } if (b) return b; } return null; }
  // 여러 곳을 차례로 지나는 바닷길. 이어진 모서리는 둥글려요
  tourPath(from, pts) {
    const R = []; let at = from.map(Math.round), joint = []; for (const q of pts) { if (!q) continue; const L = this.route(at, q); if (!L) return null; if (R.length) { joint.push(R.length - 1); L.shift(); } R.push(...L); at = q; } if (!R.length) return null; R[0] = from.slice();
    for (const k of joint.reverse()) { const c = R[k], a = R[k - 1], b = R[k + 1]; if (!a || !b) continue; const on = q => { const d = Math.hypot(q[0] - c[0], q[1] - c[1]), r = Math.min(4, d * .48); return d < .1 ? c : [c[0] + (q[0] - c[0]) * r / d, c[1] + (q[1] - c[1]) * r / d]; }, p = on(a), q = on(b), C = []; for (let n = 0; n <= 10; n++) { const t = n / 10, u = 1 - t; C.push([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]); } if (C.every(([x, y]) => this.ground(Math.round(x), Math.round(y)) === WATER)) R.splice(k, 1, ...C); } return R;
  }
  // 도시락 펼 자리: 갈대섬 풀밭에서 둘레가 트인 곳. 배를 댈 물가와 가까운 곳으로
  matSpot() {
    const ok = (i, j) => this.ground(i, j) === WATER && this.map[i][j] !== BROOK && !this.at(i, j) && !!this.shore({ i, j }), M = []; for (let i = 2; i < N - 2; i++) for (let j = HOME; j < N - 2; j++) if (isleAt(i, j) === 'reed' && ok(i, j)) M.push([i, j]); if (!M.length) return null; let best = null, bd = 1e9;
    for (let i = 3; i < N - 3; i++) for (let j = HOME; j < N - 3; j++) { if (!this.turf(i, j)) continue; let free = true; for (let a = -1; a <= 1 && free; a++) for (let b = -1; b <= 1 && free; b++) if (!this.turf(i + a, j + b) || this.blocked(i + a, j + b) || this.at(i + a, j + b)) free = false; if (!free) continue; let m = null, md = 1e9; for (const q of M) { const d = Math.hypot(q[0] - i, q[1] - j); if (d < md) { md = d; m = q; } } const e = Math.abs(md - 5) * 2 + Math.hypot(i - LEA.i, j - LEA.j) * .25; if (e >= bd) continue; const S = this.shore({ i: m[0], j: m[1] }), F = this.flood(i, j); if (S && !this.blocked(...S) && F.D[S[0] * N + S[1]] < 1e8) { bd = e; best = { mat: [i, j], moor: m }; } } return best;
  }
  // 한 구간을 떠나요. 갈 수 없는 곳은 건너뛰고 다음으로
  leg(T, f, stage, crew) {
    const at = [f.i, f.j], home = () => { const b = this.moor('home', f); return b ? [b] : null; }; let P = null, to = 'sea', by = 0; if (T.home) stage = 3;
    if (stage === 0) { P = this.tourPath(at, [this.openAt(80, 7), this.openAt(93, 20), this.openAt(90, 62), this.openAt(61, 86)]); by = 13.4; }
    else if (stage === 1) { const Q = this.matSpot(); if (Q) { T.mat = Q.mat; P = this.tourPath(at, [Q.moor]); to = 'reed'; by = this.hour + .6; } }
    else if (stage === 2) { const b = f.berth || [C, C], q = this.openSea({ kind: 'yacht', id: f.id, i: b[0], j: b[1] }), R = T.mat ? [this.openAt(42, 96), this.openAt(20, 97), this.openAt(6, 86), this.openAt(6, 62)] : []; if (q) P = this.tourPath(at, [...R, q]) || this.tourPath(at, [q]); by = 18.3; }
    else { const q = home(); P = q && this.tourPath(at, q); to = 'home'; by = this.hour + .5; }
    if (!P || P.length < 2) { if (stage < 3) return this.leg(T, f, stage + 1, crew); this.endTrip(T); f.sailing = false; for (const q of crew) this.ashore(q, f); this.ev('nosail'); return false; }
    const far = P.slice(1).reduce((n, q, k) => n + Math.hypot(q[0] - P[k][0], q[1] - P[k][1]), 0), sec = Math.max(1, (by - this.hour) * DAY_SEC / 14); if (f.at === 'home') f.berth = [f.i, f.j]; T.from = f.at; if (!f.sailing) this.unOcc(f); f.sailing = true;
    Object.assign(T, { to, stage, phase: 'sail', t: 0, hail: false, fast: false, path: P, leg: 0, far, went: 0, pace: clamp(far / SHIP[f.kind] / sec, 1, 2.3), dir: [P[1][0] - P[0][0], P[1][1] - P[0][1]] }); this.ev('cast', { to, T, f }); return true;
  }
  seat(k) { return [[-1, -1], [-1, 1], [1, -1], [-1, 0], [0, -1], [0, 1], [1, 0]][k % 7]; }
  unpack(T, f, crew) {                           // 갈대섬에 내려 풀밭에 자리를 펴요
    f.sailing = false; f.at = 'reed'; f.i = T.path[T.leg][0]; f.j = T.path[T.leg][1]; this.setOcc(f); T.phase = 'picnic'; T.t = 0; T.ate = 0; for (const p of crew) this.ashore(p, f); this.tally(T, f, crew); const c = f.cargo || {}; T.box = ['bread', 'cheese', 'grill', 'egg', 'food'].filter(k => c[k]); for (const k of T.box) delete c[k]; f.cargo = Object.keys(c).length ? c : null; if (!T.box.length) T.box = ['fish']; this.ev('picnic', { f, crew, box: T.box });
  }
  tally(T) { if (T.told) return; T.told = true; this.stat.party = (this.stat.party || 0) + 1; this.made.push('뱃놀이'); }
  pack(T) { T.phase = 'board'; T.t = 0; for (const p of this.people) if (T.crew.includes(p.id) && p.st !== 'aboard') this.free(p); }
  stepPicnic(T, f, crew) {
    const [mi, mj] = T.mat; for (const [k, p] of crew.entries()) { if (p.st === 'picnic') continue; if (p.st === 'aboard') { this.ashore(p, f); continue; } const F = this.flood(Math.round(p.i), Math.round(p.j)), S = this.seat(k), to = [mi + S[0], mj + S[1]], l = F.D[to[0] * N + to[1]] < 1e8; p.job = null; p.carry = null; p.path = l ? this.pathTo(F, ...to) : []; p.st = 'picnic'; p.t = 0; }
    const sat = crew.filter(p => !p.path.length); if (!T.laid && sat.length) { T.laid = true; this.ev('laid2', { i: mi, j: mj }); } if (sat.length === crew.length && crew.length) { if (!T.ate) { T.ate = 1; T.t = 0; } const d = this.dog; if (d && T.ate === 1 && T.t > 9 && near2(d, d, mi, mj) < 2.6) { T.ate = 2; d.glad = this.day; this.ev('treat', { d, p: crew[Math.min(1, crew.length - 1)] }); } }
    if (T.ate && T.t > 24 || this.hour > 16.8 || T.t > 60) this.pack(T);
  }
  toast2(T, f, crew) {                           // 해 질 녘, 갑판에서
    T.phase = 'feast'; T.t = 0; const c = f.cargo || {}; T.dish = ['chicken', 'cheese', 'grill', 'bread', 'egg'].find(k => c[k]) || 'fish'; T.sip = ['beer', 'gjuice', 'juice', 'wine', 'milk'].find(k => c[k]) || 'water'; f.cargo = null; if (T.sip === 'beer') this.stat.cheers = (this.stat.cheers || 0) + 1; this.tally(T); this.ev('feast', { crew, dish: T.dish, sip: T.sip, f });
  }
  think(p) {
    if (p.inside && !this.night) { p.inside = false; p.door = 0; } if (p.carry) return this.haul(p);
    let J = this.jobsFor(p); const lull = this.lull(p); if (lull) { J = J.filter(j => this.duty(p, j)); if (!J.length && this.lounge(p, lull)) return; } if (this.packing(p)) J = J.filter(j => j[1] === 'pack'); if (!p.want && this.mayRest(p, J) && this.rest(p)) return; if (!p.want && !lull && this.mayPlay(p, J) && this.play(p)) return; if (p.want) { const w = J.filter(j => j[0].id === p.want); p.want = 0; if (w.length) J = w; } if (!J.length) { if (this.unstick(p)) return; if (!lull && this.freeTime(p) && this.play(p)) return; p.wait = .8 + this.R() * .6; this.idle(p); return; }
    const F = this.flood(Math.round(p.i), Math.round(p.j)); let best = null, bs = 1e9, T = null; const later = o => { T = T || this.flood(Math.round(p.i), Math.round(p.j), true); const s = this.bestSide(o, T, p, true); return !!s && s[2] < 1e8; };   // 앞의 나무를 베면 닿는 곳은 막힌 게 아니에요
    for (const [o, what, base] of J) { const s = this.bestSide(o, F, p); if (!s || s[2] > 1e8) { if (o.mark || (BUILD[o.kind] && !o.done)) o.stuck = !this.crewOf(o).length && !later(o); continue; } o.stuck = false; const v = base + s[2]; if (v < bs) { bs = v; best = { o, what, si: s[0], sj: s[1] }; } }
    if (!best) { if (this.unstick(p)) return; p.wait = 1.2; this.idle(p); return; }
    const o = best.o; if (best.what === 'build' && !o.paid) { for (const [k, n] of Object.entries(BUILD[o.kind].cost)) this.res[k] -= n; o.paid = true; this.ev('paid', { o }); }
    p.job = best; p.path = this.pathTo(F, best.si, best.sj); p.st = 'walk'; p.t = 0; p.beats = 0;
  }
  idle(p) { if (p.st !== 'idle') { p.st = 'idle'; p.t = 0; } if (this.R() < .25) { const i = Math.round(p.i) + Math.floor(this.R() * 3) - 1, j = Math.round(p.j) + Math.floor(this.R() * 3) - 1; if (!this.blocked(i, j) && !(i !== Math.round(p.i) && j !== Math.round(p.j)) && Math.hypot(i - this.home()[0], j - this.home()[1]) < 14) p.path = [[i, j]]; } }
  free(p) { p.job = null; p.squeeze = false; p.st = 'idle'; p.t = 0; p.wait = .1 + this.R() * .15; p.path = []; }
  isle(p) { return isleAt(p.i, p.j); }
  homeOf(p) { if (this.isle(p) === 'home') return this.home(); const f = this.ships().find(f => f.at !== 'home' && !f.sailing && this.isle(f) === this.isle(p)) || this.ship(); return f && f.at !== 'home' ? this.shore(f) || [f.i, f.j] : [Math.round(p.i), Math.round(p.j)]; }
  shore(o) { return this.sides({ i: Math.round(o.i), j: Math.round(o.j), w: 1 }).filter(([a, b]) => Math.abs(a - o.i) + Math.abs(b - o.j) === 1 && this.ground(a, b) !== WATER)[0] || null; }
  home() { const f = this.obj.find(o => o.kind === 'fire' && o.done); return f ? [f.i, f.j] : this.camp; }
  speed(p) { return (p.hungry ? .6 : p.cold ? .75 : 1) * (p.rested ? 1.2 : 1) * (p.fed ? 1.12 : 1) * (this.season() === 'winter' ? 1 + (p.sweater ? .08 : 0) + (p.hat ? .04 : 0) : 1); }

  gain(k, n, o, p, s) { const c = this.cap(), was = this.res[k] || 0, L = k === 'food' ? this.pantry() : null; if (L) { const add = Math.max(0, Math.min(n, c - was)), swap = s === 'fish' ? Math.min(n - add, L.carrot) : 0; L[s || 'carrot'] += add + swap; L.carrot -= swap; }      // 꽉 차면 생선은 당근 자리에 넣어요
    this.res[k] = Math.max(was, Math.min(c, was + n)); if (this.stat[k] !== undefined) this.stat[k] += n; this.ev('gain', { k, n, o, p }); if (was < c && this.res[k] >= c) this.ev('full', { k }); }
  beat(p) {                                     // 한 번 휘두를 때마다
    const { o, what } = p.job; p.beats++; if (what === 'angle') { if (p.beats % 5 === 0) { this.take(p, 'food', 1, 'fish'); this.stat.angle = (this.stat.angle || 0) + 1; } if (this.hour > 18.4 || p.beats >= 25 || p.carry && p.carry.n >= 5) this.free(p); return; } if (what === 'stoke') { const c = p.carry; p.carry = null; if (c) { o.wood = (o.wood || 0) + c.n; this.ev('stoke', { p, o, n: c.n }); } this.free(p); p.wait = .05; return; }
    if (what === 'lug') { const c = p.carry; p.carry = null; if (c && c.r === 'brood') { o.brood = this.day; this.ev('brood', { o, p }); } else if (c) { o.lug = (o.lug || 0) + c.n; this.ev('lug', { p, o }); this.wake(); } this.free(p); p.wait = .05; return; }
    if (what === 'grab-treat') { this.fetchTreat(p); return; } if (what === 'serve') { this.serve(p, o); return; }
    if (what === 'grab-bunk' || what === 'grab-ore' || what === 'grab-brood') { const r = what.slice(5), L = LUG[r]; p.job = null; const q = this.lugFor(r); if (q && this.res[L.k] >= L.n) { this.res[L.k] -= L.n; p.carry = { k: L.k, n: L.n, r, at: q.id, to: 'stove' }; } this.free(p); p.wait = .05; return; }
    if (what === 'unhay') { const k = o.feed && Object.keys(o.feed)[0], h = this.rick(); if (k && h) { const n = Math.min(6, o.feed[k]); o.feed[k] -= n; if (!o.feed[k]) delete o.feed[k]; if (!Object.keys(o.feed).length) delete o.feed; p.carry = { k, n, r: 'hay', at: h.id, to: 'stove' }; } this.free(p); p.wait = .05; return; }
    if (what === 'hay') { const c = p.carry; p.carry = null; if (c) { o.n = (o.n || 0) + c.n; this.ev('haylaid', { p, o }); } this.free(p); p.wait = .05; return; }
    if (what === 'clip') { if (p.beats < 5) return; if (this.mayClip()) this.clipped(o, p); this.free(p); p.wait = .05; return; }
    if (what === 'bale') { if (p.beats < 2) return; const n = Math.min(40, o.wool || 0); o.wool = (o.wool || 0) - n; if (n) this.take(p, 'wool', n); this.free(p); p.wait = .05; return; }
    if (what === 'basket') { if (p.beats < 7) return; this.release(o); this.drop(o); this.sold = this.day; this.sale = (this.sale || 0) + 1; this.take(p, 'live', 1); this.ev('basket', { p, o }); return; }
    if (what === 'seek') { if (p.beats < 6) return; const n = o.n - this.leave(); this.release(o); if (n < o.n) o.n -= Math.max(0, n); else this.drop(o); if (n > 0) { this.take(p, 'wegg', n); this.stat.hunt = (this.stat.hunt || 0) + n; this.ev('foundegg', { p, n }); } return; }
    if (what === 'bunk') { this.ev('hit', { o, p, what: 'build' }); o.saw = (o.saw || 0) + 1; if (o.saw >= 20) { o.saw = 0; o.lug = 0; o.order = false; o.bunks = (o.bunks || 1) + 1; this.made.push('2층 침대'); this.release(o); this.ev('bunk', { o }); } return; }
    if (what === 'forge') { const G = GEAR[o.make]; if (!G) return this.free(p); o.beat = (o.beat || 0) + 1; this.ev('hit', { o, p, what: o.beat <= 6 ? 'smelt' : 'forge' }); if (o.beat >= G.beats) { const k = o.make; o.beat = 0; o.lug = 0; o.make = null; this.got[k] = true; this.made.push(G.name); this.release(o); this.ev('forged', { o, p, k }); } return; }
    if (what === 'feed') { const c = p.carry; p.carry = null; if (c) { o.feed = (o.feed || 0) + c.n; o.meal = c.k === 'wheat' ? 'wheat' : ''; this.ev('fed', { p, o }); } this.free(p); p.wait = .05; return; }
    if (what === 'grab-feed') { const q = this.hungryPen0(p); if (q && q.kind === 'coop' && this.grain()) { this.res.wheat -= 10; p.carry = { k: 'wheat', n: 10, r: 'feed', at: q.id, to: 'stove' }; } else if (q) { const n = Math.min(10, this.pantry().carrot); this.res.food -= n; this.larder.carrot -= n; p.carry = { k: 'food', n, s: 'carrot', r: 'feed', at: q.id, to: 'stove' }; } this.free(p); p.wait = .05; return; }
    if (what === 'catch') { if (p.beats < 3) return; if (o.extra >= 2) { o.extra -= 2; this.take(p, 'chicken', 2); } this.release(o); return; }
    if (what === 'collect') { if (p.beats < 3) return; const n = o.out || 0; o.out = 0; if (n) this.take(p, HERD[o.kind].gives, n); this.release(o); return; }
    if (what === 'grab-wood') { const n = Math.min(HOLD.log, this.res.log, this.woodLack() + HOLD.log); if (n > 0) { this.res.log -= n; p.carry = { k: 'log', n, r: 'wood', to: 'stove' }; } this.free(p); p.wait = .05; return; }
    if (what !== 'store' && what !== 'board' && what !== 'pack' && !what.startsWith('grab-')) { this.ev('hit', { o, p, what }); if (what !== 'cook') o.hp++; }
    if (what === 'find') { if (o.hp >= 3) { const F = FOLK[o.kind]; const q = { i: o.i, j: o.j }; this.release(o); this.drop(o); const n = this.addPerson(F.name, F.look, q.i, q.j); n.wait = 1.5; this.ev('joined', { p: n, say: F.hello }); } return; }
    if (what === 'build') { if (o.hp >= BUILD[o.kind].beats) this.finish(o); return; }
    if (what === 'reap') { const s = this.season(), n = s === 'autumn' ? 3 : 2; if (o.hp >= (s === 'winter' ? 6 : 3)) { o.hp = 0; o.ripe = false; o.mark = false; o.grow = 0; if (s === 'autumn') this.stat.harvest = (this.stat.harvest || 0) + n; if (CROP[o.crop]) { if (o.crop === 'wheat') this.res.straw = Math.min(200, (this.res.straw || 0) + n); this.take(p, CROP[o.crop].k, n); } else this.take(p, 'food', n, 'carrot'); this.release(o); } return; }
    if (what === 'cast') { if (p.beats >= 5) { o.hp = 0; o.set = true; this.ev('netset', { o, p }); this.release(o); } return; }
    if (what === 'pull') { if (o.hp > 3 && p.beats < 24 && this.crewOf(o).filter(q => q.st === 'work').length < 2 && this.people.filter(q => this.isle(q) === 'home' && q.st !== 'aboard').length > 1) o.hp--; if (o.hp >= 16) { const L = this.crewOf(o), n = o.haul || 0; o.hp = 0; o.haul = 0; this.stat.net = (this.stat.net || 0) + n; this.release(o); L.forEach((q, k) => this.take(q, 'food', Math.floor((n + k) / L.length), 'fish')); this.ev('netup', { o, p, n }); } return; }
    if (what === 'fish') { if (p.beats % 6 === 0) { o.hp = 0; this.take(p, 'food', 1, 'fish'); if (p.carry.n >= 4 || this.full('food') && !this.wantFish() || this.jobsFor(p).some(j => j[1] !== 'fish')) this.release(o); } return; }
    if (what.startsWith('grab-')) { const r = what.slice(5), R = RECIPE[r]; if (this.stove(r) && (R.k === 'food' ? this.pantry()[R.s] : this.res[R.k]) >= R.n) { this.res[R.k] -= R.n; if (R.s) this.larder[R.s] -= R.n; { const b = this.stove(r); if (b.want === r) b.want = null; } p.carry = { k: R.k, n: R.n, r, to: 'stove' }; if (R.s) p.carry.s = R.s; } this.free(p); p.wait = .05; return; }
    if (what === 'cook') { const r = p.carry && p.carry.r, R = RECIPE[r]; if (!R) return this.free(p); if (STEPS[o.kind]) { const k = stepsOf(o, r).findIndex(q => p.beats === q.to); if (k >= 0) this.ev('step', { o, p, k: k + 1 }); } if (p.beats < R.beats) return;
      if (r === 'knit') { const k = this.toKnit() || 'scarf'; p.carry = { k, n: 1, r: 'lay', to: 'stove' }; this.stat.knit = (this.stat.knit || 0) + 1; this.ev('knit', { p, o, k }); this.free(p); p.wait = .05; return; }
      if (r === 'bread') { p.carry = null; o.loaf = R.make; o.bake = 0; this.release(o); return; }        // 화덕에 넣고 나면 손이 비어요
      if (r === 'beer' || r === 'wine' || r === 'mak' || r === 'cheese') { p.carry = null; (o.casks = o.casks || []).push({ k: r, n: R.make, day: this.day, ...(NIGHTS[r] ? { a: this.ageOf(o, r) } : {}) }); this.release(o); return; }
      p.carry = { k: r, n: R.make }; this.stat[r] = (this.stat[r] || 0) + R.make; this.ev('cooked', { p, o, r, n: R.make }); this.free(p); p.wait = .05; return; }
    if (what === 'take') { if (!o.loaf) return this.free(p); if (p.beats < 5) return; const n = o.loaf; o.loaf = 0; o.bake = 0; p.carry = { k: 'bread', n }; this.stat.bread = (this.stat.bread || 0) + n; this.ev('cooked', { p, o, r: 'bread', n }); this.release(o); return; }
    if (what === 'tap') { const c = this.ripeCask(o); if (!c) return this.free(p); if (p.beats < 5) return; o.casks.splice(o.casks.indexOf(c), 1); const k = c.k || 'beer'; if (NIGHTS[k]) { const had = Math.max(0, this.res[k] || 0), up = this.worth(k, this.nights(c)) - VALUE[k], F = this.fine = this.fine || {}; F[k] = ((F[k] || 0) * had + up * c.n) / (had + c.n); } p.carry = { k, n: c.n }; this.stat[k] = (this.stat[k] || 0) + c.n; this.ev('cooked', { p, o, r: k, n: c.n }); this.release(o); return; }
    if (what === 'lay') { const c = p.carry; p.carry = null; if (c) this.lay(c.k); this.free(p); p.wait = .05; return; }
    if (what === 'shear') { if (p.beats < 10) return; const k = (o.wools || []).findIndex(w => w >= FLEECE); if (k >= 0) { o.wools[k] = 0; this.take(p, 'wool', 5); this.stat.wool = (this.stat.wool || 0) + 5; this.ev('shorn', { o, p, k }); } p.beats = 0; this.free(p); p.wait = .05; return; }
    if (what === 'milk') { if (p.beats < 6) return; const n = Math.min(HOLD.milk, o.milk * (o.glad >= this.day ? 3 : 2)); o.milk = 0; this.take(p, 'milk', n); this.ev('milked', { o, p, n }); this.release(o); return; }
    if (what === 'brush') { if (p.beats < 5) return; o.hair = 0; o.glad = this.day + 4; this.ev('brushed', { o, p }); this.release(o); return; }
    if (what === 'cull') { if (p.beats < 3 || !this.tending) return; this.tending.meat = true; this.release(o); this.drop(o); this.take(p, 'gmeat', 6); return; }
    if (what === 'board') { this.board(p, o); return; }
    if (what === 'pack') { const T = this.trip, k = T && T.phase === 'load' && Object.keys(T.deal.give).find(k => this.toPack(k) > 0 && this.res[k] > 0); if (k) { const n = Math.min(k === 'kid' || k === 'fowl' || k === 'ewe' ? 1 : PACK, this.toPack(k), this.res[k]); this.res[k] -= n; p.carry = { k, n, to: 'raft' }; this.ev('pack', { p, k, n }); } this.free(p); p.wait = .05; return; }
    if (what === 'fetch') { const k = Object.keys(o.cargo || {}).find(k => !ALIVE.has(k) && !this.full(k)); if (k) { const n = Math.min(PACK, o.cargo[k], this.cap() - this.res[k] - this.held(k)); o.cargo[k] -= n; if (!o.cargo[k]) delete o.cargo[k]; if (!Object.keys(o.cargo).length) o.cargo = null; this.take(p, k, n); } o.hp = 0; this.free(p); p.wait = .05; return; }
    if (what === 'store') { this.unload(p, o); this.free(p); return; }
    const G = GATHER[o.kind]; if (o.hp < G.beats) return;
    for (const [k, n] of Object.entries(G.gives)) this.take(p, k, n, o.kind === 'bush' ? 'berry' : undefined);
    this.release(o); o.mark = false; o.hp = 0;
    if (o.kind === 'bush') { o.ripe = false; o.back = this.t + (DAY_SEC + NIGHT_SEC) * 1.6; this.stat.berry += 3; }
    else { const tree = G.tool === 'chop', { i, j, kind } = o; if (tree && kind !== 'reed') this.stat.tree++; if (kind === 'reed' && this.open3) { this.crop(o); return; } this.drop(o); if (tree && kind !== 'reed') this.add('stump', i, j, { was: kind, back: this.t + (DAY_SEC + NIGHT_SEC) * 3.5 }); }
  }
  release(o) { for (const p of this.people) if (p.job && p.job.o === o) this.free(p); }
  finish(o) {
    o.done = true; o.hp = 0; this.release(o);
    if (o.kind === 'field') { o.grow = 0; o.ripe = false; this.map[o.i][o.j] = TILL; this.ev('ground', { i: o.i, j: o.j }); }
    if (this.blocked(o.i, o.j)) for (const p of this.people) if (this.at(Math.round(p.i), Math.round(p.j)) === o) { const s = this.sides(o).filter(([i, j]) => !this.blocked(i, j)).sort((a, b) => Math.hypot(a[0] - p.i, a[1] - p.j) - Math.hypot(b[0] - p.i, b[1] - p.j))[0]; if (s) { [p.i, p.j] = s; } }
    for (const p of this.people) if (p.st === 'walk' || p.path.length) { if (!p.squeeze && p.path.some(([i, j]) => this.at(i, j) === o) && this.blocked(o.i, o.j)) this.free(p); }
    if (o.kind === 'ranch') o.wools = this.got.wools || [FLEECE, FLEECE, FLEECE]; if (KIN[o.kind]) { const K = (this.got.kin || {})[o.kind]; if (K && K.length) o.herd = K.pop(); this.tame(o); }
    if (o.kind === 'snowman') this.stat.snowman = (this.stat.snowman || 0) + 1; if (isShip(o)) { o.at = 'home'; o.sailing = false; } if (o.kind === 'bridge') this.wake();
    if (o.kind === 'store') { const y = this.obj.find(q => q.kind === 'yard'); if (y) { this.release(y); this.drop(y); } }    // 쌓아 둔 것은 창고로
    if (!BUILD[o.kind].area) this.made.push(BUILD[o.kind].name); this.ev('built', { o });
  }

  // ---------- 하루: 저녁이면 불가에 모여 먹고, 자고, 아침에 일어나요 ----------
  goHome() {
    const used = new Set(), house = this.house(); this.night = 'gather'; for (const T of this.trips()) if (T.phase === 'board' || T.party && T.phase === 'load') { for (const p of this.people) if (p.st === 'aboard' && T.crew.includes(p.id)) this.ashore(p, this.shipOf(T)); if (T.deal && !T.party) T.phase = 'load'; else this.endTrip(T); }
    for (const p of this.people) { p.inside = false; p.door = 0; if (p.st === 'aboard') continue; const [hi, hj] = this.homeOf(p); p.job = null; p.path = []; const F = this.flood(Math.round(p.i), Math.round(p.j)); if (house && this.isle(p) === 'home' && this.goIn(p, house, F)) { p.st = 'home'; p.t = 0; continue; } let b = null, bd = 1e9; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const i = hi + a, j = hj + c, k = i * 100 + j; if ((!a && !c && this.isle(p) === 'home') || used.has(k) || i < 0 || j < 0 || i >= N || j >= N || F.D[i * N + j] > 1e8 || this.at(i, j)) continue; const d = Math.abs(Math.hypot(a, c) - 1.4) * 40 + F.D[i * N + j] * .05; if (d < bd) { bd = d; b = [i, j]; } } p.st = 'home'; p.t = 0; if (b) { used.add(b[0] * 100 + b[1]); p.path = this.pathTo(F, b[0], b[1]); } }
    this.ev('dusk');
  }
  // 오두막 문으로 걸어가요. 문 앞이 막혔으면 닿는 쪽으로
  goIn(p, o, F) { const [a, b] = this.door(o), s = F.D[a * N + b] < 1e8 ? [a, b] : this.bestSide(o, F, p, true); if (!s) return false; p.door = o.id; p.inside = false; p.path = this.pathTo(F, s[0], s[1]); return true; }
  indoors() { const h = this.house(); return h ? this.people.filter(p => p.inside && p.door === h.id) : []; }        // 집 안에 있는 사람들
  eveLen() { return this.watch && this.indoors().length ? (this.menu && this.menu.fry ? 58 : this.menu && (this.menu.chicken || this.menu.soup) ? 52 : 49) : 8; }      // 저녁의 길이(초). 집 안을 볼 때는 느긋하게 흘러요
  toBed() { if (this.night !== 'eat') return false; this.hour = Math.max(this.hour, 21.49); return true; }        // 「바로 자기」
  supper() { for (const p of this.people) if (p.carry && this.isle(p) === 'home' && p.st !== 'aboard') this.unload(p, this.depot() || p); const n = this.people.length, need = n * EAT, L = this.pantry(), menu = {}; let pts = 0; const dish = (k, m, keep = 0) => { const u = Math.min(this.res[k] || 0, m, (keep ? Math.floor : Math.ceil)((need - pts - keep) / 2)); if (u > 0) { this.res[k] -= u; menu[k] = (menu[k] || 0) + u; pts += u * 2; } };
    const pan = !!this.got.pan && !!this.house(), bird = pan && this.res.chicken >= 2 && !(this.wet() && this.stock()); if (bird) { this.res.chicken -= 2; menu.chicken = 2; pts += Math.min(need - 2, 6); }
    const broth = this.later() && !!this.house() && this.stock() && (this.wet() || this.season() === 'winter' && this.day % 2 === 0), roast = !bird && !broth && this.res.gmeat >= 2; if (roast) { this.res.gmeat -= 2; menu.gmeat = 2; pts += Math.min(need - 2, 6); }
    const soup = !bird && !roast && this.later() && !!this.house() && this.stock() && (this.season() === 'winter' || this.wet() || this.day % 2 === 0); if (soup) { this.stew = this.stock(); for (const k in this.stew) this.res[k] -= this.stew[k]; menu.soup = 3; pts += Math.min(need - 2, 6); this.stat.soup = (this.stat.soup || 0) + 1; }
    const fry = pan && !bird && !roast && !soup && this.res.egg >= n; if (fry) { this.res.egg -= n; menu.fry = n; pts += n; this.stat.fry = (this.stat.fry || 0) + 1; }       // 한 사람에 하나씩
    const raw = this.res.food > 0 ? 2 : 0; dish('grill', Math.ceil(n / 3), raw); dish('cheese', 1, raw); dish('bread', Math.ceil(n / 3), raw); if (!fry) dish('egg', Math.ceil(n / 3), raw); dish('cheese', Math.ceil(n / 3), raw); dish('milk', Math.ceil(n / 3), raw); while (pts < need && this.res.food > 0) { const k = ['carrot', 'berry', 'fish'].filter(k => L[k] > 0).sort((a, b) => (menu[a] || 0) - (menu[b] || 0) || L[b] - L[a])[0]; if (!k) break; L[k]--; this.res.food--; menu[k] = (menu[k] || 0) + 1; pts++; } for (const k of ['grill', 'bread', 'cheese', 'egg', 'milk']) if (k !== 'egg' || !fry) dish(k, 99); { const G = (GOALS[this.goal] || {}).id, A = ['beer', 'gjuice', 'wine'].filter(k => this.res[k] >= n), k = A.includes('beer') && (bird || G === 'beer') ? 'beer' : this.res.juice >= 20 ? [...A, 'juice'][this.day % (A.length + 1)] : A[this.day % Math.max(1, A.length)]; if (k) { const u = k === 'juice' ? Math.ceil(n / 2) : n; menu[k] = u; this.res[k] -= u; if (k === 'beer') { this.stat.cheers = (this.stat.cheers || 0) + 1; if (bird) this.stat.chimac = (this.stat.chimac || 0) + 1; } } }      // 주스는 배를 채우지는 않지만 한 가지로 쳐요
    const short = Math.max(0, need - pts), good = Object.keys(menu).length >= 3; for (const p of this.people) p.fed = good; if (good) this.stat.feast = (this.stat.feast || 0) + 1; this.menu = menu; const hungry = Math.ceil(short / EAT); this.people.forEach((p, k) => { p.hungry = k >= this.people.length - hungry; if (p.st !== 'aboard') { p.st = 'eat'; p.t = 0; } }); if (short) this.stat.hungry++; this.ev('supper', { need, short, hungry, menu, good }); if (this.season() === 'winter' && this.wood() > 0) this.ev('tale', { k: (this.stat.winters || 0) * SLEN + this.seasonDay() - 1 }); this.night = 'eat'; }
  // 겨울밤: 불가의 장작을 태워요. 모자라거나 밖에서 자면 다음 날 몸이 굳어 일이 느려요
  burn() { if (this.season() !== 'winter') return; const f = this.hearth(), need = Math.max(0, this.woodNight() - (this.menu && this.menu.soup ? this.people.length : 0)), n = Math.min(this.wood(), need), L = this.people.filter(p => p.st !== 'aboard'); if (n) f.wood -= n; const warm = L.length - Math.ceil((need - n) / Math.max(1, need / Math.max(1, L.length))); L.sort((a, b) => !!(b.inHut || b.inside) - !!(a.inHut || a.inside)).forEach((p, k) => { p.chill = !p.inHut && !p.inside || k >= warm; }); this.ev('burn', { n, need }); }
  morning() { this.day++; { const o = this.ranch(), q = this.season(); if (o && o.wools && q !== 'winter') { o.wools = o.wools.map(w => Math.min(FLEECE, w + 1)); if (this.shearDay()) { o.wools = o.wools.map(() => FLEECE); if (o.wools.length < 5) { o.wools.push(FLEECE); this.tame(o, o.herd && o.herd[this.day % o.herd.length]); } this.ev('shearday', { o, n: o.wools.length }); } } } { const L = this.flock(), q = this.season(); for (const o of L) if (this.grown(o)) { o.milk = Math.min(4, (o.milk || 0) + 1); o.hair = Math.min(4, (o.hair || 0) + 1); } if ((q === 'spring' || q === 'autumn') && this.year0 && this.seasonDay() === 1 && L.filter(o => this.grown(o)).length > 1 && L.length < this.roomy()) { const n = Math.min(2, this.roomy() - L.length); for (let k = 0; k < n; k++) { const m = L[k]; this.ev('kid', { o: this.add('goat', m.i, m.j, { ma: m.name || '', c: h3(this.day, k, 41) < .25 ? 2 : m.c || 0, h: h3(this.day, k, 43) < .6 ? m.h : 'nap', born: this.day, mom: m.id, milk: 0, hair: 0, glad: 0, u: 1, fi: m.i, fj: m.j, act: 'rest', home: 0, wait: 9 + k }) }); m.act = 'rest'; m.home = 0; m.wait = 14; } this.ev('kids', { n }); } } this.dawn = { ...this.stat }; this.made = []; this.nibble(); this.isleMorning(); this.leaMorning(); const inn = this.wet() ? new Map(this.people.filter(p => p.inside).map(p => [p.id, p.door])) : null, beds = this.beddable(); for (const o of this.obj) { if (o.kind === 'net' && o.set) { o.set = false; o.haul = { winter: 4, autumn: 12 }[this.season()] || 8; } if (o.kind === 'coop') { if (o.brood && this.day - o.brood >= 1) { o.brood = 0; o.young = this.day; this.ev('hatch', { o }); } else if (o.young && this.day - o.young >= 1) { o.young = 0; o.extra = (o.extra || 0) + 3; } } } for (const p of this.people) { p.inside = false; p.door = 0; } this.people.forEach((p, k) => { if (p.st === 'aboard') return; p.rested = !!p.inHut; p.cold = !!p.chill && !p.scarf; p.chill = false; this.free(p); p.wait = .2 + k * .25; if (inn && inn.has(p.id)) { p.inside = true; p.door = inn.get(p.id); p.st = 'sleep'; p.late = 7.4 + k * .4; } }); this.night = null; this.ev('morning', { day: this.day, rested: Math.min(beds, this.people.length), cold: this.people.filter(p => p.cold).length }); }
  clock(dt) {
    const was = this.hour; if (was < 18.9) this.dusk = this.cozy() ? 17.8 : 19; else if (!this.night && was < 19 && this.hour >= 18.9 && (this.bright() || this.partying())) this.dusk = 20.3; const D = this.dusk || 19, E = Math.max(20, D + .6); this.hour += this.hour >= 6 && this.hour < Math.max(20, D) ? dt * 14 / DAY_SEC : this.night === 'eat' && this.hour < 21.5 ? dt * (21.5 - E) / this.eveLen() : dt * 10 / NIGHT_SEC;
    if (was < D && this.hour >= D) this.goHome();
    if (was < E && this.hour >= E) this.supper();
    if (was < 21.5 && this.hour >= 21.5) { this.night = 'sleep'; const H = this.house(), huts = H ? [H, ...this.obj.filter(o => o.kind === 'hut' && o.done && o !== H)] : [], free = huts.map(o => this.beds(o)); for (const p of this.people) { if (p.st === 'aboard') continue; p.st = 'sleep'; p.t = 0; p.inHut = false; if (this.isle(p) !== 'home') continue; const k = free.findIndex(n => n > 0); if (k < 0) continue; free[k]--; p.inHut = true; if (p.door === huts[k].id) continue; if (!this.goIn(p, huts[k], this.flood(Math.round(p.i), Math.round(p.j)))) { p.door = huts[k].id; p.inside = true; } } this.burn(); this.ev('sleep'); }
    if (this.hour >= 24) this.hour -= 24;
    if (was < 6 && this.hour >= 6) this.morning();
  }

  // ---------- 바다 건너기: 걸어가서 타고, 실제로 바다를 지나, 내려요 ----------
  seaDay(to) { return !this.night && this.hour >= 6 && this.hour < (to === 'market' ? 15 : to === 'sea' ? 14.5 : 16.5); }          // 장터는 그날 돌아와야 해서 일찍 떠나요
  crewFor(to, k) { if (to === 'reed' && this.manyHands(k)) { const L = this.people.filter(p => this.isle(p) === 'home' && p.st !== 'aboard' && !(this.angling && this.angling.crew.includes(p.id))); return L.slice(0, clamp(L.length - 1, 2, 4)); } if (to === 'sea') { const busy = this.trip ? this.trip.crew : [], L = this.offDuty().filter(p => !busy.includes(p.id)); return L.length > 1 ? L : this.people.filter(p => this.isle(p) === 'home' && p.st !== 'aboard' && !busy.includes(p.id)).slice(0, 2); } const out = this.angling ? this.angling.crew : [], here = this.people.filter(p => this.isle(p) !== to && !out.includes(p.id)); if (to === 'home') return here; const two = here.filter(p => p.name === '나' || p.name === '바우'); return two.length > 1 ? two : here.slice(0, 2); }
  canSail(to) {
    if (to !== 'home' && this.rainKind() === 'storm' && this.rain() > .05) return '태풍이 불어요. 바다가 잔잔해지면 떠나요';
    const sea = to === 'sea', f = sea ? this.fisher() : this.ship(), n = f && BUILD[f.kind].name; if (!f) return '뗏목이 있어야 해요'; if (to !== 'home' && this.season() === 'winter' && !(to === 'reed' && this.still())) return '겨울 바다는 거칠어서 못 떠나요. 봄에 떠나요'; const T = this.trips().find(T => this.shipOf(T) === f);
    if (T) return T.party ? '모두 뱃놀이를 나가요' : T.out ? `${n}${n === '나룻배' ? '가' : '이'} 낚시하러 나갔어요. 곧 돌아와요` : '벌써 떠나는 중이에요'; if (this.trip && this.trip.party) return '모두 뱃놀이를 나가요'; if (to === 'market' && f.at !== 'home') return '배가 우리 섬에 돌아와야 짐을 실어요'; if (sea && f.at !== 'home') return `${n}${n === '나룻배' ? '가' : '이'} 우리 섬에 있어야 해요`; if (f.at === to) return `${n}${n === '나룻배' ? '는' : '은'} 지금 ${ISLES[to]}에 있어요`;
    if (!this.seaDay(to) && !(to === 'market' && !this.night)) return '밤바다는 위험해요. 해가 있을 때 떠나요'; if (to !== 'home' && (this.people.length < 2 || this.crewFor(to).length < 2)) return this.people.length < 2 ? '혼자서는 노를 저을 수 없어요' : '배를 탈 사람이 둘은 있어야 해요'; return '';
  }
  sail(to) { if (to === 'reed' && this.hasKids() === 'ship') return this.pioneer(); if (this.canSail(to)) return false; const sea = to === 'sea', two = sea && this.ships().length > 1, f = sea ? this.fisher() : this.ship(), crew = this.crewFor(to), T = { to, ship: f.id, phase: 'board', crew: crew.map(p => p.id), t: 0 }; this.release(f); if (two) this.angling = T; else this.trip = T; if (sea) { T.out = true; this.outDay = this.day; for (const p of crew) p.restDay = this.day; } this.ev('sail', { to, crew }); return true; }
  // 장터: 몇 배를 바꿀지 정하면, 짐을 싣고 → 건너가서 바꾸고 → 싣고 돌아와요
  dealOf(id) { return dealFor(id, this.rich(id.split('>')[0])); }
  dealMax(id) { const D = this.dealOf(id); if (!D) return 0; if (D.once) return this.got[D.key] || (D.key === 'ewe' || D.key === 'dog') && !this.cote() || Object.entries(D.give).some(([k, n]) => this.owned(k) < n) ? 0 : 1; const [k, n] = Object.entries(D.give)[0], keep = k === 'food' ? this.people.length * EAT : 0; return Math.max(0, Math.min(Math.floor(LOAD / n), Math.floor(LOAD / Object.values(D.get)[0]), Math.floor((this.owned(k) - keep) / n))); }
  trade(id, times) {
    const D = this.dealOf(id), n = Math.min(times, this.dealMax(id)); if (!D || n < 1 || this.canSail('market')) return false; const f = this.ship(); const mul = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v * n]));
    this.release(f); this.trip = { to: 'market', ship: f.id, phase: 'load', crew: this.crewFor('market').map(p => p.id), t: 0, deal: { id, give: mul(D.give), get: mul(D.get) } }; this.wake(); this.ev('load', { deal: this.trip.deal }); return true;
  }
  // 싣고 온 것 가운데 창고에 자리가 있어 내릴 수 있는 것이 있나. 자리가 없으면 실은 채로 떠나도 돼요
  // 뗏목에 싣는 동안에는 창고에 넉넉히 있는 것을 또 거두지 않고, 모두 싣기부터 해요
  loading(k) { const T = this.trip; return !!T && T.phase === 'load' && !!T.deal.give[k] && this.res[k] >= Math.max(1, this.toPack(k)); }
  canUnload(f = this.ship()) { return !!f && !!f.cargo && Object.keys(f.cargo).some(k => !ALIVE.has(k) && !this.full(k)); }
  owned(k) { const f = this.ship(); return (this.res[k] || 0) + (f && f.cargo && f.cargo[k] || 0); }
  stopLoad() { const T = this.trip, f = this.ship(); if (!T || T.phase !== 'load') return false; this.trip = null; this.unferry(T, f); if (T.party) { this.outDay = 0; for (const p of this.people) if (p.st === 'aboard' && T.crew.includes(p.id)) this.ashore(p, f); else if (p.job && p.job.what === 'board') this.free(p); } for (const p of this.people) if (p.carry && p.carry.to === 'raft') { delete p.carry.to; this.free(p); } this.wake(); return !!f; }          // 그만두면 실은 짐은 다시 내려요
  board(p, f) { p.job = null; p.path = []; p.st = 'aboard'; p.t = 0; p.moving = false; p.i = f.i; p.j = f.j; }
  ashore(p, f) { const s = this.shore(f), free = this.sides({ i: Math.round(f.i), j: Math.round(f.j), w: 1 }).filter(([a, b]) => !this.blocked(a, b)), q = free[this.people.indexOf(p) % Math.max(1, free.length)] || s; if (q) { p.i = q[0]; p.j = q[1]; } p.st = 'idle'; p.job = null; p.path = []; p.t = 0; p.wait = .5; if (this.night) { p.st = this.night === 'sleep' ? 'sleep' : 'eat'; p.inHut = false; } }
  route(a, b) {                                 // 땅과 낚시터에서 한 칸 떨어진 바닷길을 찾고, 곧은 줄로 편 다음, 굽이를 둥글려요
    const solid = (i, j) => { const o = this.at(i, j); return this.ground(i, j) !== WATER || !!o && !isShip(o); }, near = (i, j) => { for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (solid(i + x, j + y)) return true; return false; }, D = new Float32Array(N * N).fill(1e9), P = new Int32Array(N * N).fill(-1), B = [[a[0] * N + a[1]]]; D[a[0] * N + a[1]] = 0;
    for (let d = 0; d < B.length; d++) for (const c of B[d] || []) { if (D[c] < d) continue; const i = Math.floor(c / N), j = c % N; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { const u = i + x, v = j + y, k = u * N + v; if ((!x && !y) || u < 0 || v < 0 || u >= N || v >= N || this.ground(u, v) !== WATER || this.map[u][v] === BROOK) continue; const e = d + (x && y ? 14 : 10) + (near(u, v) ? 30 : 0) + (solid(u, v) ? 900 : 0); if (e < D[k]) { D[k] = e; P[k] = c; (B[e] = B[e] || []).push(k); } } }
    let c = b[0] * N + b[1]; if (D[c] > 1e8) return null; const L = []; while (c >= 0) { L.push([Math.floor(c / N), c % N]); c = P[c]; } L.reverse();
    const free = (x, y) => { const i = Math.round(x), j = Math.round(y); return !near(i, j) || !solid(i, j) && Math.min(Math.hypot(x - a[0], y - a[1]), Math.hypot(x - b[0], y - b[1])) < 2.6; };        // 떠나고 닿을 때만 물가에 붙어요
    const clear = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 3); for (let k = 1; k < n; k++) if (!free(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n)) return false; return true; }, out = [L[0]];
    for (let k = 0; k < L.length - 1;) { let m = k + 1; for (let q = L.length - 1; q > k + 1; q--) if (clear(L[k], L[q])) { m = q; break; } out.push(L[m]); k = m; }
    const R = [out[0]], on = (p, q, r) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * r / d, p[1] + (q[1] - p[1]) * r / d]; }, len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let k = 1; k < out.length - 1; k++) {  // 모서리를 곡선으로. 안쪽이 땅에 닿으면 덜 둥글려요
      const c = out[k]; let C = null; for (let r = Math.min(5, len(c, out[k - 1]) * .48, len(c, out[k + 1]) * .48); r > .2 && !C; r *= .7) { const p = on(c, out[k - 1], r), q = on(c, out[k + 1], r), T = []; for (let n = 0; n <= 10; n++) { const t = n / 10, u = 1 - t; T.push([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]); } if (T.every(t => free(...t))) C = T; }
      R.push(...(C || [c]));
    }
    R.push(out[out.length - 1]); return R;
  }
  moor(to, f = this.ship()) {                                    // 뗏목을 댈 물칸: 떠났던 자리, 아니면 저쪽 섬에서 가장 가까운 물가
    const ok = (i, j) => this.ground(i, j) === WATER && this.map[i][j] !== BROOK && !this.at(i, j) && this.shore({ i, j }) && this.sides({ i, j, w: 1 }).some(([a, b]) => !this.blocked(a, b)); if (to === 'home' && f.berth && ok(...f.berth)) return f.berth;
    const from = to === 'home' ? [f.i, f.j] : [C, C]; let best = null, bd = 1e9; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { if (isleAt(i, j) !== to) continue; const d = Math.hypot(i - from[0], j - from[1]); if (d < bd && ok(i, j)) { bd = d; best = [i, j]; } } return best;
  }
  launch(T, f, to, crew) {
    const m = to === 'sea' ? this.openSea(f) : this.moor(to, f), L = m && this.route([f.i, f.j], m); if (!L) { this.endTrip(T); for (const q of crew) this.ashore(q, f); this.ev('nosail'); return; }
    if (f.at === 'home') f.berth = [f.i, f.j]; T.from = f.at; this.unOcc(f); f.sailing = true; Object.assign(T, { to, phase: 'sail', hail: false, fast: false, path: L, leg: 0, far: L.slice(1).reduce((n, q, k) => n + Math.hypot(q[0] - L[k][0], q[1] - L[k][1]), 0), went: 0, dir: [L[1][0] - L[0][0], L[1][1] - L[0][1]] }); this.ev('cast', { to, T, f });
  }
  toBoard(p, f) { const F = this.flood(Math.round(p.i), Math.round(p.j)), s = this.bestSide(f, F, p, true); if (!s || s[2] > 1e8) return false; p.job = { o: f, what: 'board', si: s[0], sj: s[1] }; p.path = this.pathTo(F, s[0], s[1]); p.st = 'walk'; p.t = 0; p.beats = 0; return true; }
  stepTrip(T, dt) {
    const f = this.shipOf(T); if (!f) return this.endTrip(T); T.t += dt; const crew = this.people.filter(p => T.crew.includes(p.id));
    if (T.phase === 'load' && f.at !== 'home') { this.stopLoad(); return; }        // 배가 다른 섬에 있으면 짐을 실을 수 없어요
    if (T.party && T.phase === 'picnic') return this.stepPicnic(T, f, crew);
    if (T.party && T.phase === 'load') { T.packers = T.packers || T.crew.slice(0, 2); const more = Object.keys(T.deal.give).some(k => this.toPack(k) > 0 && this.res[k] > 0); for (const p of crew) if (!(T.packers.includes(p.id) && (p.carry || more)) && p.st !== 'aboard' && !(p.job && p.job.what === 'board')) this.toBoard(p, f); if (Object.keys(T.deal.give).every(k => ((f.cargo || {})[k] || 0) >= T.deal.give[k]) || this.hour > 10.9) { for (const p of this.people) if (p.carry && p.carry.to === 'raft') { delete p.carry.to; this.free(p); } T.phase = 'board'; T.t = 0; } return; }
    if (T.phase === 'load') { if (T.herd && this.season() === 'winter' && (!this.calm() || this.hour >= 11.5)) { this.stopLoad(); return; } if (Object.keys(T.deal.give).every(k => ((f.cargo || {})[k] || 0) >= T.deal.give[k]) && this.seaDay('market') && (!T.herd || this.hour < 11.5) && f.at === 'home') { T.phase = 'board'; T.t = 0; } return; }        // 염소를 풀러 갈 때는 쉼터까지 짓고 오게 오전에만 떠나요
    if (T.phase === 'deal') { if (T.t > 4.5) { { const c = { ...f.cargo }; for (const k in T.deal.give) c[k] = (c[k] || 0) - T.deal.give[k]; for (const k in T.deal.get) c[k] = (c[k] || 0) + T.deal.get[k]; for (const k in c) if (c[k] <= 0) delete c[k]; f.cargo = Object.keys(c).length ? c : null; } { const D = this.dealOf(T.deal.id); if (D && D.once) this.got[D.key] = true; if (D && D.key === 'kid') f.cargo = { ...f.cargo, kid: 2 }; } if (T.deal.give.juice) this.stat.sold = (this.stat.sold || 0) + T.deal.give.juice; this.stat.deal = (this.stat.deal || 0) + 1; this.ev('dealt', { deal: T.deal, f }); { const k = (this.dealOf(T.deal.id) || {}).key; if (k === 'ewe' || k === 'dog') { T.herd = k; T.deal = { give: {}, get: {} }; f.cargo = { ...f.cargo, [k]: k === 'ewe' ? 10 : 1 }; this.launch(T, f, 'reed', crew); return; } } this.launch(T, f, 'home', crew); } return; }
    if (T.phase === 'feast') { if (T.t > 20 || T.t > 12 && this.hour > 18.2 || T.t > 10 && this.hour > 19) this.leg(T, f, 3, crew); return; }        // 갑판에 둘러앉아 먹고 마셔요
    if (T.party && T.phase === 'angle' && T.t > 10) { if (T.stage === 0) this.leg(T, f, 1, crew); else this.toast2(T, f, crew); return; }
    if (T.phase === 'angle') { const n = Math.floor(T.t / (T.party ? 2.4 : 4)); if (n > (T.got || 0) && n <= 6) { T.got = n; this.ev('bite', { p: crew[n % crew.length], f }); } if (!T.party && (T.t > 26 || this.hour > 17)) this.launch(T, f, 'home', crew); return; }        // 먼바다에 떠서 큰 물고기를 낚아요
    if (T.phase === 'board') {
      for (const p of crew) if (p.st !== 'aboard' && !(p.job && p.job.what === 'board')) { const F = this.flood(Math.round(p.i), Math.round(p.j)), s = this.bestSide(f, F, p, true); if (!s || s[2] > 1e8) { if (T.t > 25) { this.endTrip(T); for (const q of crew) if (q.st === 'aboard') this.ashore(q, f); this.ev('nosail'); return; } continue; } p.job = { o: f, what: 'board', si: s[0], sj: s[1] }; p.path = this.pathTo(F, s[0], s[1]); p.st = 'walk'; p.t = 0; p.beats = 0; }
      if (crew.every(p => p.st === 'aboard')) { if (T.party) this.leg(T, f, f.at === 'reed' ? 2 : 0, crew); else this.launch(T, f, T.to, crew); }
      return;
    }
    const slow = Math.min(1, .25 + T.went * .3, .25 + (T.far - T.went) * .3); let left = SHIP[f.kind] * (T.pace || 1) * slow * dt * (T.fast ? 1 + 4 * clamp((T.far - T.went - 2) / 7, 0, 1) : 1);      // 빨리 가다가도 배를 댈 때는 천천히
    while (left > 0 && T.leg < T.path.length - 1) { const q = T.path[T.leg + 1], d = Math.hypot(q[0] - f.i, q[1] - f.j); if (d > .01) T.dir = [(q[0] - f.i) / d, (q[1] - f.j) / d]; if (d <= left) { f.i = q[0]; f.j = q[1]; left -= d; T.went += d; T.leg++; } else { f.i += T.dir[0] * left; f.j += T.dir[1] * left; T.went += left; left = 0; } }
    for (const p of crew) { p.i = f.i; p.j = f.j; }
    if (T.party && T.seen) for (const [k, q, d] of [['rock', ROCK, 15.5], ['market', MARKET, 14.5], ['reed', LEA, 15]]) { const id = k + (k === 'reed' ? T.stage : ''); if (T.to === 'sea' && !T.seen.includes(id) && (k !== 'reed' || T.stage === 2 && T.went > 14) && Math.hypot(f.i - q.i, f.j - q.j) < d) { T.seen.push(id); T.wave = this.t; this.ev('pass', { at: k, f, T }); } }
    if (T.to === 'home' && !T.hail && T.far - T.went < 9) { T.hail = true; const s = this.shore({ i: T.path[T.path.length - 1][0], j: T.path[T.path.length - 1][1] }); if (s && !this.night) for (const p of this.people) if (!crew.includes(p) && p.st !== 'aboard' && !p.carry && (!p.job || p.name === '순이')) { this.free(p); const F = this.flood(Math.round(p.i), Math.round(p.j)); if (F.D[s[0] * N + s[1]] < 1e8) { p.path = this.pathTo(F, s[0], s[1]).slice(0, -1); p.wait = 6; } } }       // 마을 사람들이 마중 나와요
    if (T.leg >= T.path.length - 1 && T.party && T.to === 'reed') return this.unpack(T, f, crew);
    if (T.leg >= T.path.length - 1 && T.party && T.stage === 2) { f.at = 'sea'; return this.toast2(T, f, crew); }
    if (T.leg >= T.path.length - 1 && T.to === 'sea') { f.at = 'sea'; T.phase = 'angle'; T.t = 0; T.got = 0; this.ev('atsea', { crew, f }); return; }
    if (T.leg >= T.path.length - 1) { f.sailing = false; f.at = T.to; f.i = T.path[T.leg][0]; f.j = T.path[T.leg][1]; this.setOcc(f); if (T.deal && T.to === 'market') { T.phase = 'deal'; T.t = 0; this.ev('market'); return; } this.endTrip(T); for (const p of crew) this.ashore(p, f); if (T.to === 'reed') { if (f.cargo && f.cargo.kid && !this.flock().length) { this.free2(f); this.mow(); } if (T.herd) this.ferried(T, f); if (this.flock().length || T.herd) this.tending = { day: this.day }; } if (T.to === 'home') { this.tending = null; if (f.feed) { for (const k in f.feed) this.res[k] = (this.res[k] || 0) + f.feed[k]; delete f.feed; } } if (T.out && T.got) { crew.forEach((p, k) => { const n = Math.floor((T.got * 2 + k) / crew.length); if (n && !p.carry) { p.carry = { k: 'food', n, s: 'fish' }; } }); this.stat.sea = (this.stat.sea || 0) + T.got * 2; } this.ev('landed', { to: T.to, crew, T, f, out: T.out, party: !!T.party, n: T.got ? T.got * 2 : 0 }); if (T.to === 'home' && T.deal && !T.herd) this.stowaway(T); this.wake(); }
  }

  // ---------- 매 순간 ----------
  step(dt) {
    this.t += dt; this.clock(dt); for (const T of this.trips()) this.stepTrip(T, dt);
    for (const p of this.people) this.stepPerson(p, dt); this.stepCat(dt); this.stepLea(dt); this.stepRest(dt);
    const now = this.season(), winter = now === 'winter'; if (this.szn !== now) { const was = this.szn; this.szn = now; if (was) this.turn(now); }
    for (const o of this.obj.slice()) {
      if (o.kind === 'goat' || o.kind === 'fowl') { this.stepBeast(o, dt); continue; } if (o.kind === 'reed') continue;
      if (o.loaf && o.bake < BAKE) { o.bake += dt; if (o.bake >= BAKE) { this.ev('baked', { o }); this.wake(); } continue; }
      if (winter && (o.kind === 'field' || o.back)) continue; if (o.kind === 'snowman' && !winter && this.snow() < .35) { this.release(o); this.drop(o); this.ev('melt'); continue; }
      if (HERD[o.kind] && o.done) { const H = HERD[o.kind]; if ((o.feed || 0) >= H.eat && (o.out || 0) < FULL && this.hour >= 6 && this.hour < 20) { o.lay = (o.lay || 0) + dt; if (o.lay >= H.per) { o.lay = 0; o.feed -= H.eat; o.out = (o.out || 0) + 1; this.ev('laid', { o, k: H.gives }); if (o.out === 3) this.wake(); } } continue; }
      if (o.kind === 'field' && o.done && !o.ripe && this.hour >= 6 && this.hour < 20) { o.grow += (now === 'spring' ? 1.5 : 1) * (this.rain() > .3 ? 1.6 : 1) * dt; if (o.grow >= growOf(o)) { o.ripe = true; this.wake(); this.ev('ripe', { o }); } }
      else if (o.back && this.t >= o.back) { if (o.kind === 'bush') { o.ripe = true; o.back = 0; this.ev('regrow', { o }); } else if (o.kind === 'stump' && !this.people.some(p => Math.abs(p.i - o.i) < 1.2 && Math.abs(p.j - o.j) < 1.2)) { const { i, j, was } = o; this.drop(o); this.ev('regrow', { o: this.add(was, i, j) }); } }
    }
    if (this.wish && this.season() === 'winter') this.wish = false; if (this.wish && !this.canParty()) this.party();
    if (this.partyDay() && this.hour >= 8.6 && this.hour < 9.8 && this.easy() && !this.obj.some(o => o.mark || BUILD[o.kind] && !o.done && o.paid)) this.party();
    if (this.tending && !this.trip) { const L = this.people.filter(p => this.isle(p) === 'reed' && p.st !== 'aboard'), f = this.ship(); if (!L.length || !f || f.at !== 'reed') this.tending = null; else if (!this.night && this.hour >= 6.5 && (this.hour >= 16 || L.every(p => p.st === 'idle' && !p.carry && p.t > 2.5 && !this.jobsFor(p).length)) && !this.canSail('home')) { this.ev('tended', {}); this.sail('home'); } }
    if (this.shearTrip()) { this.tendOn = this.day; if (this.sail('reed')) this.ev('shearing', { n: this.woolly().length, crew: this.people.filter(p => this.trip.crew.includes(p.id)) }); }
    if (!this.wet() && this.hayToday()) { if (this.ferry('hay')) this.ev('haytrip', { crew: this.people.filter(p => this.trip.crew.includes(p.id)) }); }
    if (!this.wet() && this.tendToday()) { this.tendOn = this.day; if (this.sail('reed')) this.ev('tending', { crew: this.people.filter(p => this.trip.crew.includes(p.id)) }); }
    if (this.seaDayOut()) { this.outDay = this.day; if (this.sail('sea')) this.ev('outing', { crew: this.people.filter(p => (this.angling || this.trip).crew.includes(p.id)) }); }
    const G = GOALS[this.goal]; if (G && G.done(this)) { this.goal++; this.ev('goal', { G, next: GOALS[this.goal] }); if (!GOALS[this.goal] && !this.ended) { this.ended = true; this.ev('end'); } }
    if (!this.year0 && this.goal >= CH6) { this.year0 = this.day + 1; this.ev('year'); }       // 5장까지 하면 다음 날부터 계절이 흘러요
  }
  face(p, x, y) { const dx = x - p.i, dy = y - p.j, sx = dx - dy, sy = dx + dy; if (Math.abs(sx) > .05) p.dir = sx > 0 ? 1 : -1; p.front = sy >= -.05; }
  stepPerson(p, dt) {
    p.t += dt; if (p.st === 'aboard') return; if (p.late) { if (this.wet() && !this.night && this.hour < p.late) { p.st = 'sleep'; p.moving = false; return; } p.late = 0; if (!this.night) { p.inside = false; p.door = 0; this.free(p); } }
    if (p.path.length) {
      let left = WALK * this.speed(p) * dt * (p.st === 'home' ? 1.5 : 1);
      while (left > 0 && p.path.length) { const [i, j] = p.path[0], d = Math.hypot(i - p.i, j - p.j); if (d > .02) this.face(p, i, j); if (d <= left) { p.i = i; p.j = j; left -= d; p.path.shift(); if (p.path.length && !p.squeeze && this.blocked(p.path[0][0], p.path[0][1])) { if (p.st === 'home') p.path = []; else this.free(p); return; } } else { p.i += (i - p.i) / d * left; p.j += (j - p.j) / d * left; left = 0; } }
      p.moving = true; if (p.path.length) return;
    }
    p.moving = false;
    if (p.st === 'walk') { if (!p.job || p.job.what !== 'angle' && !this.obj.includes(p.job.o)) return this.free(p); p.st = 'work'; p.t = 0; }
    if (p.st === 'work') {
      const { o, what } = p.job, G = GATHER[o.kind], beat = (what === 'store' || what === 'lug' || what === 'lay' || what === 'stoke' || what === 'feed' || what === 'board' || what === 'fetch' || what === 'pack' || what === 'unhay' || what === 'hay' || what.startsWith('grab-') ? .35 : what === 'cook' ? (o.kind === 'mill' ? .6 * 8 / Math.max(3, this.wind()) : .6) : what === 'angle' ? 2.1 : what === 'pull' ? .7 : what === 'fish' ? (this.season() === 'winter' ? 2.4 : 1.6) : what === 'find' ? .6 : G ? G.beat : .6) * (this.got.hoe && what === 'build' && o.kind === 'field' ? .5 : this.got.homi && what === 'reap' ? .6 : 1) / this.speed(p); this.face(p, o.i + (o.w - 1) / 2, o.j + (o.w - 1) / 2); p.beat = beat;
      if (p.t >= beat) { p.t -= beat; this.beat(p); }
      return;
    }
    if (p.door && !p.inside && this.night) { p.inside = true; p.inT = this.t; }
    if (p.st === 'picnic') { const T = this.tripOf(p); if (!T || T.phase !== 'picnic') { this.free(p); return; } this.face(p, ...T.mat); p.front = true; return; }
    if (p.st === 'lounge') return this.stepLounge(p, dt); if (p.st === 'play') return this.stepPlay(p);
    if (p.st === 'home' || p.st === 'eat') { const h = this.homeOf(p); this.face(p, h[0], h[1]); return; }
    if (p.st === 'idle' && !this.night) { p.wait -= dt; if (p.wait <= 0) this.think(p); }
  }
  doing(p) {                                    // 사람 칸에 적는 말
    if (p.late) return '빗소리 들으며 늦잠'; if (p.st === 'lounge') return this.lounging(p); if (p.st === 'play') return HOBBY[p.hob].name;
    if (p.st === 'sleep') return p.moving ? '옆 오두막으로 가요' : p.inHut ? '오두막에서 자요' : p.inside ? '오두막 바닥에서 자요' : '불가에서 자요'; if (p.st === 'eat') return '저녁 먹어요'; if (p.st === 'home') return p.inside ? '오두막에 있어요' : p.door ? '오두막으로 가요' : '불가로 가요';
    if (p.st === 'picnic') return p.moving ? '도시락 먹으러 가요' : '도시락을 먹어요'; if (p.st === 'aboard') { const T = this.tripOf(p), f = this.shipOf(T); return !T || !f ? '배에 탔어요' : T.phase === 'angle' ? '먼바다 낚시' : T.phase === 'feast' ? '뱃놀이' : T.phase === 'sail' ? (T.party ? '바람 쐬기' : f.kind === 'yacht' ? '돛 당기기' : '노 젓기') : `${BUILD[f.kind].name}에 탔어요`; }
    if (!p.job) return this.isle(p) !== 'home' ? `${ISLES[this.isle(p)]}에 있어요` : '할 일이 없어요'; const w = { chop: '나무 베기', mine: '돌 캐기', pick: { crab: '게 잡기', clam: '조개 캐기', octo: '낙지 잡기' }[p.job.o.kind] || '열매 따기', reap: `${CROP[p.job.o.crop] ? CROP[p.job.o.crop].name : '당근'} 거두기`, fish: '낚시', find: '사람 찾기', board: `${(BUILD[p.job.o.kind] || {}).name} 타러 가기`, fetch: '짐 내리기', pack: '짐 싣기', store: p.carry && { log: '통나무 나르기', stone: '돌 나르기', food: '먹을거리 나르기', copper: '구리 나르기', wheat: '밀 나르기', flour: '밀가루 나르기', grill: '구운 생선 나르기', bread: '빵 나르기', beer: '맥주 나르기', wine: '포도주 나르기', mak: '막걸리 나르기', crab: '게 나르기', clam: '조개 나르기', octo: '낙지 나르기', gjuice: '포도 주스 나르기', grape: '포도 나르기', chicken: '닭고기 나르기', cheese: '치즈 나르기', gmeat: '고기 나르기', wool: '양털 나르기', kid: '염소 데려가기', fowl: '닭 데려가기', ewe: '양 데려가기', straw: '밀짚 나르기', egg: '달걀 나르기', milk: '우유 나르기', juice: '주스 나르기' }[p.carry.k], cook: p.carry && p.carry.r === 'juice' ? '주스 짜기' : STEPS[p.job.o.kind] && this.craft(p.job.o) ? this.craft(p.job.o).name || RECIPE[p.carry.r].name : p.carry && p.carry.r !== 'grill' && RECIPE[p.carry.r] ? RECIPE[p.carry.r].name : '생선 굽기', collect: p.job.o.kind === 'pen' ? '우유 짜기' : '달걀 줍기', feed: '먹이 주기', serve: '상 차리기', 'grab-treat': '상 차리러', 'grab-mak': '밀 가지러', 'grab-feed': '먹이 가지러', 'grab-juice': '당근 가지러', 'grab-grill': '생선 가지러', 'grab-beer': '밀 가지러', 'grab-wine': '포도 가지러', 'grab-gjuice': '포도 가지러', 'grab-brood': '달걀 가지러', catch: '닭장 돌보기', cast: '그물 치기', pull: '그물 당기기', angle: '쉬면서 낚시', 'grab-bread': '밀가루 가지러', 'grab-flour': '밀 가지러', 'grab-cheese': '우유 가지러', seek: '토종 달걀 찾기', basket: '토종닭 담기', unhay: '밀짚 내리기', hay: '밀짚 쌓기', milk: '젖 짜기', brush: '털 빗기', cull: '염소 몰기', shear: '양털 깎기', clip: '양털 깎기', bale: '양털 묶기', lay: p.carry ? { scarf: '목도리', sweater: '스웨터', hat: '털모자' }[p.carry.k] ? { scarf: '목도리', sweater: '스웨터', hat: '털모자' }[p.carry.k] + ' 가져가기' : '이불 가져가기' : '', 'grab-knit': '양털 가지러', take: '빵 꺼내기', tap: p.job.what === 'tap' ? this.craft(p.job.o).name : '', 'grab-wood': '장작 가지러', stoke: '장작 쌓기', 'grab-bunk': '통나무 가지러', 'grab-ore': '쇳돌 가지러', lug: { ore: '쇳돌 나르기', brood: '달걀 품게 하기' }[p.carry && p.carry.r] || '통나무 나르기', bunk: '2층 침대 짜기', forge: (p.job.o.beat || 0) < 6 ? '쇠 녹이기' : '쇠 두드리기' }[p.job.what]; return p.job.what === 'build' && isShip(p.job.o) && p.job.o.kind !== 'raft' && p.job.o.hp > BUILD[p.job.o.kind].beats * PUSH ? '배를 바다로 밀기' : p.job.what === 'build' ? `${BUILD[p.job.o.kind].name} ${BUILD[p.job.o.kind].verb || '짓'}기` : w;
  }
  idleCount() { return this.night ? 0 : this.people.filter(p => !p.job && p.st !== 'aboard' && p.st !== 'picnic' && p.st !== 'lounge' && p.st !== 'play' && !p.late && p.t > 1.5).length; }

  // ---------- 저장 ----------
  save() { const { seed, nid, t, day, hour, goal, ended, res, stat, map, night, camp, razed, got, larder, dusk, menu, year0, szn, made, dawn, outDay, wish, tending, tendOn, cat, rats, marsh, sold, sale, fine, lea0, dog, leaPh, stray, pen, herdOn, clipOn, clipN, treat, crabT, seaT, stew } = this, keep = T => !T ? null : T.party && T.mat && T.phase === 'board' ? { ...T, phase: 'picnic', t: 99, ate: 2 } : T.phase !== 'board' ? T : T.deal ? { ...T, phase: 'load' } : null, trip = keep(this.trip), angling = keep(this.angling), sea = new Set([trip, angling].flatMap(T => T && T.phase !== 'load' && T.phase !== 'picnic' ? T.crew : [])); return JSON.stringify({ v: 5, gid: GOALS[goal] ? GOALS[goal].id : 'end', seed, nid, t, day, hour, goal, ended, res, stat, map, night, camp, razed, got, larder, dusk, menu, year0, szn, made, dawn, outDay, wish, tending, tendOn, cat, rats, marsh, sold, sale, fine, lea0, dog, leaPh, stray, pen, herdOn, clipOn, clipN, treat, crabT, seaT, stew, ewes: this.ewes.map(({ to, out, ...e }) => ({ ...e, x: +e.x.toFixed(2), y: +e.y.toFixed(2), dx: +e.dx.toFixed(2), dy: +e.dy.toFixed(2), t: +e.t.toFixed(1), w: +e.w.toFixed(3) })), trip, angling, obj: this.obj, people: this.people.map(p => { const at = sea.has(p.id); return Object.assign({}, p, { job: null, path: [], st: p.st === 'aboard' && !at ? 'idle' : night || at && p.st === 'aboard' ? p.st : 'idle' }); }) }); }
  static load(s) { const d = JSON.parse(s); if (![1, 2, 3, 4, 5].includes(d.v)) return null; const g = Object.create(Sim.prototype); Object.assign(g, d); delete g.v; delete g.gid; g.R = mulberry32(d.seed + Math.floor(d.t)); g.events = []; g.occ = new Map(); g.trip = g.trip || null; g.angling = g.angling || null; if (d.v < 3) g.widen(); for (const o of g.obj) g.setOcc(o); if (d.v < 3) g.settle(); g.addYard(); if (d.v === 1) g.makeReed(mulberry32(g.seed * 31 + 5)); g.got = g.got || {}; g.made = g.made || []; g.dawn = g.dawn || { ...g.stat }; if (g.night === 'sleep') for (const p of g.people) if (p.inHut && p.door === undefined) p.inside = true; if (g.night && g.night !== 'sleep' && g.house()) for (const p of g.people) if (p.door === undefined && p.st !== 'aboard' && g.isle(p) === 'home') { p.door = g.house().id; p.inside = true; p.path = []; } for (const k of ['copper', 'wheat', 'flour', 'grill', 'bread', 'egg', 'milk', 'juice', 'beer', 'grape', 'gjuice', 'wine', 'mak', 'crab', 'clam', 'octo', 'chicken', 'cheese', 'gmeat', 'wool', 'wegg', 'live']) g.res[k] = g.res[k] || 0; for (const o of g.obj) if (KIN[o.kind] && o.done) g.tame(o); else if (o.kind === 'goat' && o.c === undefined) { o.c = o.name === '머루' || !o.name && o.id % 3 === 1 ? 1 : 0; o.h = o.name === '달래' ? 'climb' : o.name ? 'tail' : 'nap'; } g.larder = g.larder || { carrot: g.res.food, berry: 0, fish: 0 }; if (d.v < 4) { g.makeFar(); g.catchUp(d); } else { const id = d.gid || (d.goal > WAS.indexOf('feast') && !d.year0 ? 'hen' : WAS[d.goal] || 'end'); g.goal = id === 'end' ? GOALS.length : id === 'beds' && d.year0 ? CH6 : Math.max(0, GOALS.findIndex(q => q.id === id)); } { const at = k => GOALS.findIndex(q => q.id === k); if (g.goal < CH6 && g.goal > OVEN && !g.oven()) g.goal = OVEN; else if (g.goal < CH6 && g.goal > BREW && !g.brewery()) g.goal = BREW; if (g.goal > at('nail') && g.goal < CH6 && !g.got.nail && !g.ships().some(f => f.kind !== 'raft')) g.goal = at('nail'); } if (GOALS[g.goal]) g.ended = false; for (const f of g.ships()) { if (!f.sailing) for (const p of g.people) if (p.st === 'idle' && Math.round(p.i) === f.i && Math.round(p.j) === f.j) g.ashore(p, f); } g.open3 = g.found('lost3'); if (g.res.straw === undefined) g.res.straw = Math.min(60, g.res.wheat); g.makeMarsh(); g.makeLea(); g.ewes = g.ewes || []; g.events = []; return g; }
  // 작은 섬이던 저장(1, 2)을 넓혀요: 모두 여덟 칸 옮기고, 옛 바닷가 바깥에 땅을 여섯 칸 덧붙여요. 지은 것과 심은 것은 그대로예요
  widen() {
    const K = 8, old = this.map, m = this.map = []; for (let i = 0; i < N; i++) { m[i] = []; for (let j = 0; j < N; j++) { const r = old[i - K]; m[i][j] = r && r[j - K] !== undefined ? r[j - K] : WATER; } }
    for (const o of this.obj) { o.i += K; o.j += K; if (o.cells) o.cells = o.cells.map(([i, j]) => [i + K, j + K]); if (o.berth) o.berth = null; } for (const p of this.people) { p.i += K; p.j += K; } this.camp = this.camp.map(q => q + K);
    const { line, far } = this.shape(this.seed), brook = m.some(r => r.includes(BROOK)), R = mulberry32(this.seed * 17 + 3), fresh = this.fresh = []; for (let i = 0; i < HOME; i++) for (let j = 0; j < HOME; j++) { const d = far(i, j), q = i + j - line(i - j), was = m[i][j]; if (was !== WATER && was !== SAND || d > 18.4 + WIDE || was === WATER && Math.hypot(i - C, j - C) < 12) continue; const land = d > 16.2 + WIDE ? SAND : R() < (this.zone(i, j) === 'meadow' ? .3 : .05) ? FLOWER : GRASS; if (was === WATER) { m[i][j] = brook && (q === 0 || q === 1) ? BROOK : land; if (m[i][j] !== BROOK) fresh.push([i, j]); } else if (land !== SAND) m[i][j] = land; }
  }
  // 물가에 있던 것은 새 물가로 옮기고, 새 땅에는 나무와 바위를 심어요
  settle() {
    const R = mulberry32(this.seed * 23 + 9), shore = (o, kind) => { this.unOcc(o); let b = null, bd = 1e9; const a = Math.atan2(o.j - C, o.i - C); for (let i = 1; i < HOME; i++) for (let j = 1; j < HOME; j++) { const da = Math.abs(Math.atan2(Math.sin(Math.atan2(j - C, i - C) - a), Math.cos(Math.atan2(j - C, i - C) - a))), d = da * 40 + Math.hypot(i - o.i, j - o.j); if (d < bd && this.ground(i, j) === WATER && this.map[i][j] === WATER && !this.at(i, j) && this.sides({ i, j, w: 1 }).some(([x, y]) => Math.abs(x - i) + Math.abs(y - j) === 1 && !this.blocked(x, y)) && this.sides({ i, j, w: 1 }).filter(([x, y]) => this.map[x] && this.map[x][y] === WATER).length >= (kind === 'raft' ? 4 : 1)) { bd = d; b = [i, j]; } } if (b) { o.i = b[0]; o.j = b[1]; } this.setOcc(o); };
    if (this.trip) { const f = this.raft(), to = this.trip.to; this.trip = null; if (f) { f.sailing = false; f.at = to; const q = to === 'home' ? null : this.moor(to); if (q) { f.i = q[0]; f.j = q[1]; } this.setOcc(f); } }        // 바다 위에 있었으면 가던 곳에 내려요
    for (const o of this.obj) if (o.kind === 'dock' || o.kind === 'raft' && (o.at || 'home') === 'home') shore(o, o.kind); const f = this.raft(); for (const p of this.people) if (p.st === 'aboard' && f) this.ashore(p, f);
    const free = this.fresh.filter(([i, j]) => !this.at(i, j) && !this.people.some(p => Math.hypot(p.i - i, p.j - j) < 1.5)), door = ([i, j]) => this.obj.some(o => BUILD[o.kind] && o.w > 1 && i >= o.i - 1 && j >= o.j - 1 && i <= o.i + 2 && j <= o.j + 2); delete this.fresh;
    for (const [i, j] of free) { if (door([i, j])) continue; const z = this.zone(i, j), t = this.map[i][j], r = R(); let k = null; if (t === SAND) k = r < .05 ? 'pebble' : null; else if (z === 'forest') k = r < .05 ? 'bigpine' : r < .21 ? 'pine' : r < .30 ? 'tree' : null; else if (z === 'hill') k = r < .13 ? 'rock' : r < .19 ? 'pebble' : null; else if (z === 'meadow') k = r < .06 ? 'tree' : r < .12 ? 'bush' : null; else k = r < .10 ? 'tree' : r < .13 ? 'pine' : r < .155 ? 'rock' : r < .18 ? 'bush' : null; if (k) this.add(k, i, j, k === 'bush' ? { ripe: true } : null); }
  }
  // 할 일이 늘어난 판에서: 이미 한 일은 건너뛰고 그다음부터 이어요
  catchUp(d) { const was = { 1: 'chop mine fire soon berry hut field bau store dol dock mill', 2: 'chop mine fire soon berry hut field bridge bau store raft sail flower back dock mill' }[d.v === 1 ? 1 : 2].split(' '), did = new Set(was.slice(0, d.goal)); if (did.has('store')) did.add('bunk'); this.goal = 0; while (GOALS[this.goal] && (did.has(GOALS[this.goal].id) && GOALS[this.goal].id !== 'dol' || GOALS[this.goal].done(this))) this.goal++; this.ended = !GOALS[this.goal]; }
  // 짐터가 없던 옛 저장: 모닥불 가까운 빈자리에 만들어요
  addYard() { if (this.depot()) return; const [ci, cj] = this.camp; let b = null, bd = 1e9; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { const d = Math.hypot(i - ci, j - cj); if (d < bd && this.ground(i, j) !== WATER && !this.at(i, j)) { bd = d; b = [i, j]; } } if (b) this.add('yard', b[0], b[1]); }
}
// ---------- 갈대섬의 하루: 웅덩이와 늪, 우거진 갈대, 풀어 키우는 염소와 닭. 가만히 보고만 있어도 좋은 곳이에요 ----------
// act: 지금 하는 몸짓. 길(path)을 따라 한 칸씩 걸어가 닿으면 then을 시작하고, wait초 동안 해요
const FOWL = 10, FERRY = { cote: { name: '양 우리 짓기', give: () => ({ log: 40, stone: 20 }) }, wools: { name: '목장 양 데려가기', give: s => ({ ewe: s.fewer() }) }, fowl: { name: '닭 풀기', give: () => ({ fowl: 3 }) }, well: { name: '우물 파기', give: () => ({ stone: 8, log: 4 }) }, hay: { name: '겨울 먹이 나르기', give: s => { const a = Math.min(24, s.res.straw || 0), b = Math.min(12, Math.max(0, s.res.wheat - 20)), L = {}; if (a) L.straw = a; if (b) L.wheat = b; return L; } } }, LOOSE = new Set(['goat', 'fowl', 'nest', 'crab', 'clam', 'octo']), SPROUT = .5;      // LOOSE: 칸을 차지하지 않는 것, SPROUT: 뜯긴 갈대가 다시 다 자라는 날 수
const four = (i, j) => [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]], BOX = 12, atReed = (i, j) => isleAt(i, j) === 'reed';
const LIFE = {
  // ---------- 땅: 웅덩이 둘, 물가의 늪 갈대, 수련 ----------
  lush(i, j) { const s = this.seed % 50, v = Math.sin(i * .9 + s) + Math.sin(j * .8 - s * 1.7) + Math.sin((i + j) * .55 + s * .6) * .8; return v > -.2 || this.marshy(i, j); },        // 갈대가 무리 지어 자라는 자리. 사이사이는 풀밭으로 남아요
  marshy(i, j) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.map[i + a] && this.map[i + a][j + b] === BROOK) return true; return false; },
  lot(fn) { for (let i = REED.i - BOX; i <= REED.i + BOX; i++) for (let j = REED.j - BOX; j <= REED.j + BOX; j++) if (atReed(i, j) && this.map[i] && this.map[i][j] !== undefined && !this.lea(i, j)) fn(i, j); },
  joined(solid) { const L = []; this.lot((i, j) => { if (this.ground(i, j) !== WATER && !(solid && this.blocked(i, j))) L.push(i * 100 + j); }); if (!L.length) return true; const want = new Set(L), Q = [L[0]]; want.delete(L[0]); while (Q.length) { const c = Q.pop(); for (const [a, b] of four(Math.floor(c / 100), c % 100)) { const k = a * 100 + b; if (want.delete(k)) Q.push(k); } } return !want.size; },
  makeMarsh() {
    if (this.marsh) return; this.marsh = 1; const S = this.seed % 97, keep = this.people.filter(p => this.isle(p) === 'reed').map(p => [p.i, p.j]), soft = ['reed', 'bush', 'tree', 'pebble', 'stump', 'pine', 'rock'], done = [];
    for (const o of this.obj) if (atReed(o.i, o.j) && !soft.includes(o.kind) && !LOOSE.has(o.kind)) { for (const c of this.cells(o)) keep.push(c); if (isShip(o)) { const s = this.shore(o); if (s) keep.push(s); } }
    const firm = ['bush', 'tree', 'pine', 'rock']; for (const [r, kind] of [[2.15, 1], [1.5, 1], [1.15, 1]]) {      // 덤불과 나무는 그대로 두고, 갈대와 풀밭만 물에 잠겨요
      const C2 = []; this.lot((i, j) => { const d = Math.hypot(i - REED.i, j - REED.j); if (d > 3.8 + r * .2 && d < 5.6 && !done.some(q => Math.hypot(q[0] - i, q[1] - j) < 5.5)) C2.push([h3(i, j, S), i, j]); }); C2.sort((a, b) => a[0] - b[0]);
      for (const [, ci, cj] of C2) {
        const L = []; this.lot((i, j) => { const a = Math.atan2(j - cj, i - ci); if (Math.hypot(i - ci, j - cj) < r * (1 + .16 * Math.sin(a * 2 + S) + .1 * Math.sin(a * 3))) L.push([i, j]); });
        if (!L.every(([i, j]) => this.ground(i, j) !== WATER && this.map[i][j] !== SAND && !keep.some(q => Math.hypot(q[0] - i, q[1] - j) < 2.1) && (!this.at(i, j) || soft.includes(this.at(i, j).kind) && !(kind && firm.includes(this.at(i, j).kind)) && !this.at(i, j).mark))) continue;
        const was = L.map(([i, j]) => this.map[i][j]); for (const [i, j] of L) this.map[i][j] = BROOK; if (!this.joined()) { L.forEach(([i, j], k) => { this.map[i][j] = was[k]; }); continue; }
        for (const [i, j] of L) { const o = this.at(i, j); if (o) this.drop(o); } done.push([ci, cj]);
        for (const [i, j] of L) { const edge = four(i, j).some(([a, b]) => this.ground(a, b) !== WATER); if (edge && h3(i, j, S + 1) < .42) this.add('reed', i, j, { wet: 1 }); else if (h3(i, j, S + 2) < (edge ? .3 : .55)) this.add('lily', i, j); } break;
      }
    }
    for (const o of this.obj) if (o.kind === 'goat' && this.ground(o.i, o.j) === WATER) { const q = this.trail(o, () => true, true); if (q) { o.i = o.fi = q.i; o.j = o.fj = q.j; o.u = 1; } }
    if (this.found('lost3')) { this.mow(); this.sprout(1e3); } else this.lot((i, j) => { if (this.marshy(i, j) && this.ground(i, j) !== WATER && this.map[i][j] !== SAND && !this.at(i, j) && h3(i, j, S + 4) < .6 && !keep.some(q => Math.hypot(q[0] - i, q[1] - j) < 1.5)) this.add('reed', i, j); });
  },
  // 갈대가 돋아요. 쉼터와 우물 둘레, 배 대는 곳은 비워 둬요. 꽃님을 찾은 뒤로는 갈대를 헤치고 지나다닐 수 있어서 길이 막히지 않아요
  glade(i, j) { return this.obj.some(o => (o.kind === 'fold' && Math.hypot(o.i + .5 - i, o.j + .5 - j) < 3.1 || (o.kind === 'well' || o.kind === 'hay' || o.kind === 'lost3') && (Math.hypot(o.i - i, o.j - j) < 1.6 || Math.abs(i - o.i - j + o.j) < 2 && i + j > o.i + o.j && i + j < o.i + o.j + 5) || o.kind === 'fold' && Math.abs(i - o.i - j + o.j) < 3 && i + j > o.i + o.j && i + j < o.i + o.j + 7 || isShip(o) && Math.hypot(o.i - i, o.j - j) < 2.4) && atReed(o.i, o.j)); },
  mow() { for (const o of this.obj.filter(o => o.kind === 'reed' && atReed(o.i, o.j) && !o.wet && this.glade(o.i, o.j))) { this.release(o); this.drop(o); } },        // 쉼터와 우물 앞은 틔워 둬요
  sprout(n) { if (!this.found('lost3')) return; const L = []; this.lot((i, j) => { const g = this.ground(i, j); if (g !== WATER && g !== SAND && !this.at(i, j) && this.lush(i, j) && h3(i, j, 77) < .74 && !this.glade(i, j)) L.push([h3(i, j, this.day), i, j]); }); L.sort((a, b) => a[0] - b[0]); for (const [, i, j] of L.slice(0, n)) { const o = this.add('reed', i, j, n > 99 ? {} : { low: this.t + (DAY_SEC + NIGHT_SEC) * SPROUT, len: SPROUT }); if (n <= 99) this.ev('regrow', { o }); } },
  reedUp(o) { return o.low > this.t ? clamp(1 - (o.low - this.t) / ((DAY_SEC + NIGHT_SEC) * (o.len || SPROUT)), 0, 1) : 1; },      // 갈대가 자란 정도 0~1
  crop(q) { q.low = this.t + (DAY_SEC + NIGHT_SEC) * SPROUT; q.len = SPROUT; },

  // ---------- 짐승의 걸음 ----------
  fowls() { return this.obj.filter(o => o.kind === 'fowl'); }, well() { return this.obj.find(o => o.kind === 'well' && o.done) || null; }, rick() { return this.obj.find(o => o.kind === 'hay') || null; }, fold() { return this.obj.find(o => o.kind === 'fold' && o.done) || null; },
  canStand(i, j) { return atReed(i, j) && !this.lea(i, j) && this.ground(i, j) !== WATER && !this.blocked(i, j); },
  // 가까운 칸부터 살펴, 마음에 드는 첫 칸과 거기까지의 길. loose: 막힌 데서도 찾아 나와요
  trail(o, want, loose, far = 200) {
    const P = new Map([[o.i * 100 + o.j, -1]]), Q = [[o.i, o.j]], f = Math.floor(this.R() * 4); for (let q = 0; q < Q.length && q < far; q++) { const [i, j] = Q[q]; if (this.canStand(i, j) && want(i, j)) { const path = []; let c = i * 100 + j; while (P.get(c) !== -1) { path.push([Math.floor(c / 100), c % 100]); c = P.get(c); } return { i, j, path: path.reverse() }; } const N4 = four(i, j); for (let k = 0; k < 4; k++) { const [a, b] = N4[(k + f) % 4], c = a * 100 + b; if (!P.has(c) && (this.canStand(a, b) || loose && atReed(a, b))) { P.set(c, i * 100 + j); Q.push([a, b]); } } } return null;
  },
  herd4(i, j, me) { return this.obj.some(q => q !== me && (q.kind === 'goat' || q.kind === 'fowl' && me.kind === 'fowl') && !q.on && (q.path && q.path.length ? q.path[q.path.length - 1][0] === i && q.path[q.path.length - 1][1] === j : q.i === i && q.j === j)); },
  // 마음에 드는 칸으로 가서 then을 sec초 동안. look: 거기서 바라볼 칸
  goDo(o, want, then, sec, look, far) { const r = this.trail(o, (i, j) => !this.herd4(i, j, o) && want(i, j), false, far); if (!r) return false; o.path = r.path; o.then = then; o.sec = sec; o.look = look || null; o.act = r.path.length ? 'walk' : o.act; if (!r.path.length) this.arrive(o); return true; },
  turnTo(o, i, j) { const a = i - o.i, b = j - o.j, d = Math.hypot(a, b); if (d > .01) o.face = [a / d, b / d]; },
  arrive(o) {
    o.act = o.then || 'stand'; o.then = ''; o.wait = o.sec || 3; o.eat = o.act === 'graze' || o.act === 'hay' ? o.wait : 0; if (o.look) this.turnTo(o, ...o.look); o.look = null;
    if (o.act === 'graze') { const q = [this.at(o.i, o.j), ...four(o.i, o.j).map(([i, j]) => this.at(i, j))].find(q => q && q.kind === 'reed' && !q.mark && this.reedUp(q) > .6); if (q) { this.crop(q); if (q.i !== o.i || q.j !== o.j) this.turnTo(o, q.i, q.j); this.ev('graze', { o, q }); } }
    else if (o.act === 'drink') { o.sip = this.sipNo(); this.ev('sip', { o }); } else if (o.act === 'hay') { const h = this.rick(); if (h) h.n = Math.max(0, h.n - .25); }
    else if (o.act === 'lay') { let n = this.obj.find(q => q.kind === 'nest' && q.i === o.i && q.j === o.j); if (!n) { n = this.add('nest', o.i, o.j, { n: 0, day: this.day }); this.ev('nest', { o: n }); } o.nest = n.id; }
  },
  leave() { return this.fowls().length < this.roomy('fowl') - 3 ? 2 : 0; },        // 닭이 적을 때는 둥지마다 두 알씩 남겨 둬요. 그래야 병아리가 나와요
  // 토종닭: 닭이 넉넉하면 이름 없는 다 큰 닭을 하루에 두 마리까지 산 채로 바구니에 담아 가요. 이름을 지은 닭, 수탉, 알 품는 닭은 데려가지 않아요
  forSale(o) { const L = this.fowls().filter(q => this.grown(q)); if (this.sold !== this.day) this.sale = 0; return L.length + this.sale > 6 && this.sale < 2 && L.length > 5 && !o.name && !o.cock && !o.sit && !o.on && this.grown(o) && !L.some(q => q.nest && q === o) && !this.fowls().some(q => q.mom === o.id && !this.grown(q)); },
  sipNo() { return this.day * 3 + (this.hour < 10.5 ? 0 : this.hour < 14.5 ? 1 : 2); },
  water(i, j) { const w = this.well(); if (w && Math.abs(w.i - i) + Math.abs(w.j - j) === 1) return [w.i, w.j]; return four(i, j).find(([a, b]) => this.map[a] && this.map[a][b] === BROOK) || null; },
  sipGo(o) { const w = this.well(), pick = w && this.R() < .7; return this.goDo(o, (i, j) => pick ? Math.abs(w.i - i) + Math.abs(w.j - j) === 1 : !!this.water(i, j), 'drink', 4 + this.R() * 3) && (() => { const e = o.path.length ? o.path[o.path.length - 1] : [o.i, o.j], q = pick ? [w.i, w.j] : this.water(...e); if (o.path.length) o.look = q; else if (q) this.turnTo(o, ...q); return true; })(); },
  stepBeast(o, dt) {
    const hen = o.kind === 'fowl'; if (o.u === undefined) { o.u = 1; o.fi = o.i; o.fj = o.j; }
    if (o.on) { const h = this.obj.find(q => q.id === o.on); if (!h || h.up || this.late(o) || (o.wait -= dt) <= 0 || this.crewOf(h).length) { o.on = 0; o.act = 'peck'; o.wait = 1 + this.R() * 2; const r = this.trail(o, (i, j) => !this.herd4(i, j, o)); if (r) { o.path = r.path; o.then = 'peck'; o.sec = 3; } } else { o.i = h.i; o.j = h.j; o.fi = h.fi; o.fj = h.fj; o.u = h.u; o.face = h.face; } return; }
    if (o.u < 1) { o.u = Math.min(1, o.u + dt * (hen ? 1.15 : this.grown(o) ? .8 : 1.05)); if (o.u < 1) return; }
    if (this.crewOf(o).length) { o.path = []; o.then = ''; o.up = 0; o.eat = 0; o.nest = 0; o.act = 'stand'; o.wait = 1.5; return; }        // 사람이 돌보는 짐승은 얌전히 서 있어요
    if (o.up) { if (this.late(o) || this.t > o.up) { o.up = 0; o.wait = 1; } return; }
    if (o.path && o.path.length) { const [i, j] = o.path.shift(); if (!this.canStand(i, j)) { o.path = []; o.then = ''; o.act = 'stand'; o.wait = .5; return; } o.fi = o.i; o.fj = o.j; o.face = [i - o.i, j - o.j]; o.i = i; o.j = j; o.u = 0; o.act = 'walk'; return; }
    if (o.then) return this.arrive(o); if (o.eat > 0) o.eat -= dt; if ((o.wait = (o.wait || 0) - dt) > 0) return; o.eat = 0; if (o.act === 'lay') this.laid(o); hen ? this.henMind(o) : this.goatMind(o);
  },
  late(o) { const h = this.hour; if (o.kind === 'goat' && this.resting()) return true; return !!this.night || h < 6 || h >= (o.h === 'shy' ? 16.6 : 17.3) + (o.id % 5) * .12; },
  kidOf(o) { return !this.grown(o) && o.mom && this.obj.find(q => q.id === o.mom) || null; },
  // 해가 기울면 쉼터로 모여요. 염소는 둘레에 나란히 눕고, 닭은 지붕에 올라가고, 어린것은 어미 곁에서 자요
  bed(o) {
    const F = this.fold(), hen = o.kind === 'fowl', ma = this.kidOf(o), near = (i, j, q, d) => Math.max(Math.abs(q.i - i), Math.abs(q.j - j)) <= d; o.perch = o.perch || 0;
    if (o.home === this.day) { o.act = o.perch ? 'roost' : 'sleep'; o.wait = 2; return; } const to = (want, far) => this.goDo(o, want, 'sleep', 2, null, far); o.home = this.day; if (o.sit) { o.act = 'brood'; o.wait = 4; o.home = 0; return; }
    if (ma && to((i, j) => near(i, j, ma.path && ma.path.length ? { i: ma.path[ma.path.length - 1][0], j: ma.path[ma.path.length - 1][1] } : ma, 1))) return; if (!F) { o.act = 'sleep'; o.wait = 2; return; }
    const ring = new Set(this.sides(F).map(([i, j]) => i * 100 + j)); if (hen && !this.fowls().some(q => q.mom === o.id && !this.grown(q))) { const used = new Set(this.fowls().map(q => q.perch)); let k = 1; while (used.has(k)) k++; o.perch = k; if (!this.goDo(o, (i, j) => ring.has(i * 100 + j), 'roost', 2)) { const r = this.trail(o, (i, j) => ring.has(i * 100 + j)); if (r) { o.path = r.path; o.then = 'roost'; o.sec = 2; } } return; }
    if (!to((i, j) => ring.has(i * 100 + j)) && !to((i, j) => near(i, j, F, 3))) { o.act = 'sleep'; o.wait = 2; }
  },
  wakeUp(o) { if (!o.perch && o.act !== 'sleep') return false; o.home = 0; if (o.perch) { const first = o.cock && this.hour < 7.2; o.perch = 0; o.act = first ? 'crow' : 'stand'; if (first) { o.perch = 1; o.crowed = this.day; o.wait = 4; this.ev('crow', { o }); return true; } o.wait = .5 + this.R() * 3; return true; } o.act = 'rest'; o.wait = 1 + this.R() * 7; return true; },
  goatMind(o) {
    if (this.late(o)) return this.bed(o); if (this.wakeUp(o)) return; const r = this.R(), big = this.grown(o), ma = this.kidOf(o), cold = this.season() === 'winter', noon = this.hour > 11 && this.hour < 15.5, hay = this.rick(), sec = (a, b) => a + this.R() * b, open = (i, j) => { const q = this.at(i, j); return !q || q.kind !== 'reed'; }, beside = q => (i, j) => Math.abs(q.i - i) + Math.abs(q.j - j) === 1 && open(i, j);
    if (!big) { if (ma && !ma.up && !(ma.path || []).length && r < .3 && this.goDo(o, (i, j) => Math.abs(ma.i - i) + Math.abs(ma.j - j) === 1, 'nurse', 7, [ma.i, ma.j])) { ma.act = 'stand'; ma.then = ''; ma.eat = 0; ma.wait = Math.max(ma.wait || 0, 11); return; } if (r < .62) { o.act = 'hop'; o.wait = sec(3, 3); return; } if (ma && r < .85 && this.goDo(o, (i, j) => Math.hypot(ma.i - i, ma.j - j) < 1.5, r < .74 ? 'rest' : 'stand', sec(4, 5))) return; }
    if (o.sip !== this.sipNo() && this.R() < .5 && this.sipGo(o)) return; if (cold && hay && hay.n > 0 && this.R() < .6 && this.goDo(o, (i, j) => Math.max(Math.abs(hay.i - i), Math.abs(hay.j - j)) === 1, 'hay', sec(6, 5), [hay.i, hay.j])) return;
    if (big && o.h === 'climb' && r < .3 && this.fold() && Math.hypot(this.fold().i + .5 - o.i, this.fold().j + .5 - o.j) < 5) { o.up = this.t + 12; o.eat = 0; o.act = 'stand'; return; }
    if (big && r < .1) { const q = this.flock().find(q => q !== o && this.grown(q) && !q.up && !(q.path || []).length && ['stand', 'graze', 'rest'].includes(q.act) && Math.hypot(q.i - o.i, q.j - o.j) < 5); if (q && this.goDo(o, beside(q), 'butt', 5, [q.i, q.j])) { q.then = ''; q.act = 'butt'; q.eat = 0; q.wait = 5 + o.path.length * 1.4; q.pal = o.id; this.turnTo(q, ...(o.path.length ? o.path[o.path.length - 1] : [o.i, o.j])); return; } }
    if (o.h === 'tail' && r < .45) { const q = this.flock().find(q => q !== o && q.name) || this.flock().find(q => q !== o); if (q && this.goDo(o, (i, j) => Math.hypot(q.i - i, q.j - j) < 1.5, 'stand', sec(2, 3))) return; }
    if (this.R() < (noon ? .6 : .22) * (o.h === 'nap' ? 1.5 : 1)) { const q = this.flock().find(q => q !== o && ['rest', 'doze'].includes(q.act)); if (this.goDo(o, q && this.R() < .7 ? beside(q) : open, this.R() < (o.h === 'nap' ? .6 : .3) ? 'doze' : 'rest', sec(11, 12))) return; }
    const k = Math.floor(this.R() * 6), pick = (i, j) => Math.abs(i - o.i) + Math.abs(j - o.j) >= k && open(i, j) && four(i, j).some(([a, b]) => { const q = this.at(a, b); return q && q.kind === 'reed' && this.reedUp(q) > .6; }); if (this.goDo(o, pick, 'graze', sec(4, 5), null, 110)) return; if (!this.goDo(o, (i, j) => Math.abs(i - o.i) + Math.abs(j - o.j) >= 2, 'stand', 2)) { o.act = 'stand'; o.wait = 3; }
  },
  henMind(o) {
    if (this.late(o)) return this.bed(o); if (this.wakeUp(o)) return; const r = this.R(), big = this.grown(o), ma = this.kidOf(o), sec = (a, b) => a + this.R() * b, hop = n => (i, j) => Math.abs(i - o.i) + Math.abs(j - o.j) >= n;
    if (ma) { if (!this.goDo(o, (i, j) => Math.hypot(ma.i - i, ma.j - j) < 1.5, r < .75 ? 'peck' : 'rest', sec(1.5, 2))) { const t = this.trail(o, (i, j) => Math.hypot(ma.i - i, ma.j - j) < 1.5); if (t && t.path.length) { o.path = t.path; o.then = 'peck'; o.sec = 2; } else { o.act = 'peck'; o.wait = 2; } } return; }
    if (o.sit) { const n = this.obj.find(q => q.id === o.sit); if (n) { if (o.i === n.i && o.j === n.j) { o.act = 'brood'; o.wait = 5; return; } const t = this.trail(o, (i, j) => i === n.i && j === n.j); if (t) { o.path = t.path; o.then = 'brood'; o.sec = 5; return; } } o.sit = 0; }
    if (o.egg && this.hour > 7 && this.hour < 15 && r < .5) { o.egg = 0; const L = this.obj.filter(q => q.kind === 'nest' && q.n < 4 && !this.fowls().some(f => f.sit === q.id)), spot = (i, j) => L.some(q => q.i === i && q.j === j); if (L.length && (L.length > 3 || this.R() < .6) && this.goDo(o, spot, 'lay', 9) || this.goDo(o, (i, j) => { const q = this.at(i, j); return q && q.kind === 'reed' && hop(3)(i, j) && !this.obj.some(e => e.kind === 'nest' && Math.hypot(e.i - i, e.j - j) < 2.5); }, 'lay', 9)) return; }
    if (o.sip !== this.sipNo() && this.R() < .4 && this.sipGo(o)) return; const hay = this.rick(); if (this.season() === 'winter' && hay && hay.n > 0 && r < .45 && this.goDo(o, (i, j) => Math.max(Math.abs(hay.i - i), Math.abs(hay.j - j)) <= 2, 'peck', sec(4, 4), [hay.i, hay.j])) return;
    const G = this.flock(), g = G.length && G[Math.floor(this.R() * G.length)]; if (g && !g.up && r < .5) {
      if (big && Math.hypot(g.i - o.i, g.j - o.j) < 1.6 && ['graze', 'rest', 'doze', 'stand', 'hay'].includes(g.act) && this.grown(g) && this.R() < .55 && !this.fowls().some(q => q.on === g.id)) { o.on = g.id; o.act = 'ride'; o.wait = sec(11, 12); this.ev('ride', { o, g }); return; }
      if (this.goDo(o, (i, j) => Math.hypot(g.i - i, g.j - j) < 1.5, 'peck', sec(3, 3), [g.i, g.j])) return; }
    if (r < .62) { o.act = 'dust'; o.wait = sec(5, 4); this.ev('dust', { o }); return; } if (r < .74) { o.act = 'rest'; o.wait = sec(6, 7); return; } if (!this.goDo(o, hop(1 + Math.floor(this.R() * 4)), 'peck', sec(2.5, 4), null, 60)) { o.act = 'peck'; o.wait = 3; }
  },
  laid(o) { const n = this.obj.find(q => q.id === o.nest); o.nest = 0; o.act = 'stand'; if (!n || n.n >= 4) return; n.n++; if (n.n === 1) n.day = this.day; this.stat.wild = (this.stat.wild || 0) + 1; this.ev('wildegg', { o: n }); },
  // 아침마다: 갈대가 돋고, 닭이 알을 낳을 날을 정하고, 알을 품고, 병아리가 나와요. 염소가 많을수록 벌레가 많이 튀어나와 알이 늘고, 붐비면 덜 낳아요
  isleMorning() {
    const q = this.season(), cold = q === 'winter', F = this.fowls(), G = this.flock(), room = this.roomy('fowl'); if (!cold) this.sprout(q === 'spring' || q === 'summer' ? 16 : 9); if (!F.length) return;
    for (const n of this.obj.filter(o => o.kind === 'nest')) { const ma = F.find(f => f.sit === n.id); if (ma && this.day - ma.since >= 1 && !cold) { const k = Math.min(n.n, 3, Math.max(0, room - this.fowls().length)); this.drop(n); ma.sit = 0; ma.brood = this.day; for (let e = 0; e < k; e++) { const c = this.add('fowl', n.i, n.j, { c: h3(this.day, e, 61) < .6 ? ma.c : Math.floor(h3(this.day, e, 62) * 3), h: h3(this.day, e, 63) < .6 ? ma.h : KIN.coop.h[e % 3], ma: ma.name || '', mom: ma.id, born: this.day, u: 1, fi: n.i, fj: n.j, face: [0, 1], act: 'rest', wait: 2 + e }); this.ev('kid', { o: c }); } if (k) this.ev('chicks', { n: k, o: ma }); } else if (ma && cold) ma.sit = 0; else if (!ma && (cold || this.day - n.day > 5)) this.drop(n); }
    if (cold) return; const hens = F.filter(f => !f.cock && this.grown(f)); for (const f of hens) if (!f.sit && h3(this.day, f.id, 51) < (F.length >= room ? .35 : .55 + Math.min(8, G.length) * .04)) f.egg = 1;
    if (F.length < room && !hens.some(f => f.sit)) { const n = this.obj.find(o => o.kind === 'nest' && o.n >= 2 && o.day < this.day), h = hens.find(f => f.h === 'brood') || hens[this.day % Math.max(1, hens.length)]; if (n && h) { h.sit = n.id; h.since = this.day; h.egg = 0; } }
  },
  roomy(k) { return (k === 'fowl' ? FOWL : FLOCK) + (this.well() ? 2 : 0); },        // 우물이 있으면 둘씩 더 살 수 있어요

  // ---------- 배로 실어 가기: 닭, 우물 지을 돌, 겨울 먹이 ----------
  calm() { return this.season() === 'winter' && this.seasonDay() === 2 && this.flock().length > 0; },        // 겨울 가운데 날은 바다가 잔잔해서 갈대섬까지는 다녀올 수 있어요
  canFerry(k) {
    if (k === 'cote' || k === 'wools') return this.fold() ? this.canLea(k) : '염소 쉼터를 먼저 지어요';
    if (!this.fold()) return '염소 쉼터를 먼저 지어요'; const f = this.ship(), why = this.canSail('reed'), cold = this.season() === 'winter'; if (k === 'hay' && cold && !this.calm()) return '겨울 가운데 날 바다가 잔잔해지면 떠나요'; if (k === 'fowl' && (this.fowls().length || this.got.fowl)) return '닭은 벌써 갈대섬에서 잘 지내요'; if (k === 'well' && this.obj.some(o => o.kind === 'well')) return '우물이 벌써 있어요'; if (k !== 'hay' && cold) return '봄이 오면 떠나요';
    if (k === 'hay' && !cold && this.season() !== 'autumn') return '가을에 실어 가요'; if (why) return why; if (f.at !== 'home') return '배가 우리 섬에 돌아오면 실어요'; if (f.cargo) return '싣고 온 짐을 다 내리면 떠나요'; if (k === 'hay' && cold && this.hour > 10.5) return '오늘은 늦었어요. 아침 일찍 떠나야 해요';
    if (k === 'fowl') { const c = this.obj.find(o => o.kind === 'coop' && o.done); return !c ? '닭장에서 늘어난 닭을 데려가요. 닭장을 먼저 지어요' : (c.extra || 0) < 3 ? `닭장에서 닭이 ${3 - (c.extra || 0)}마리 더 늘면 데려갈 수 있어요` : ''; } if (k === 'well') { const L = [['stone', 8, '돌'], ['log', 4, '통나무']].filter(([r, n]) => this.res[r] < n); return L.length ? L.map(([r, n, t]) => `${t} ${n - this.res[r]}개`).join(', ') + '가 더 필요해요' : ''; } return Object.keys(FERRY.hay.give(this)).length ? '' : '밀을 거두면 밀짚이 나와요. 밀밭을 먼저 거둬요';
  },
  ferry(k) { if (this.canFerry(k)) return false; const f = this.ship(), give = FERRY[k].give(this); this.release(f); if (k === 'fowl') { const c = this.obj.find(o => o.kind === 'coop' && o.done); c.extra -= 3; this.res.fowl = 3; } this.wish = false; this.tendOn = this.day; this.trip = { to: 'reed', ship: f.id, phase: 'load', herd: k, crew: this.crewFor('reed', k).map(p => p.id), t: 0, deal: { give, get: {} } }; if (k === 'wools') this.lend(this.trip); this.wake(); this.ev('load', { deal: this.trip.deal }); return true; },
  // 그만두면 닭은 닭장으로 돌아가요
  unferry(T, f) { if (T.herd === 'wools') return this.unlend(T, f); if (T.herd !== 'fowl') return; const c = this.obj.find(o => o.kind === 'coop' && o.done); for (const p of this.people) if (p.carry && p.carry.k === 'fowl') { p.carry = null; this.free(p); } if (f && f.cargo) { delete f.cargo.fowl; if (!Object.keys(f.cargo).length) f.cargo = null; } this.res.fowl = 0; if (c) c.extra = (c.extra || 0) + 3; else this.got.fowlback = 3; },
  ferried(T, f) {                               // 갈대섬에 닿았을 때
    const k = T.herd, c = f.cargo || {}, S = this.shore(f) || [REED.i, REED.j]; if (k === 'ewe' || k === 'dog') { delete c[k]; f.cargo = Object.keys(c).length ? c : null; this.landLea(T, f); return; } if (!FERRY[k]) return; for (const r in T.deal.give) { c[r] = (c[r] || 0) - T.deal.give[r]; if (c[r] <= 0) delete c[r]; } f.cargo = Object.keys(c).length ? c : null;
    if (this.landLea(T, f)) return; if (k === 'fowl') { this.got.fowl = true; ['대장이', '꼬순이', '얼룩이'].forEach((name, n) => { const o = { kind: 'fowl', i: S[0], j: S[1], id: -1 }, r = this.trail(o, (i, j) => Math.hypot(i - S[0], j - S[1]) >= 1 + n * .6 && !this.herd4(i, j, o)) || { i: S[0], j: S[1] }; this.ev('kid', { o: this.add('fowl', r.i, r.j, { name, c: [1, 0, 2][n], h: ['shy', 'brood', 'glut'][n], cock: n ? 0 : 1, born: -9, u: 1, fi: r.i, fj: r.j, face: [0, 1], act: 'stand', wait: 1 + n }) }); }); this.ev('fowlfree', { f }); }
    else if (k === 'well') { const q = this.site(f, 3); if (q) this.ev('placed', { o: this.add('well', q[0], q[1], { done: false, paid: true }) }); } else { if (!this.rick()) { const q = this.site(f, 2); if (q) this.ev('placed', { o: this.add('hay', q[0], q[1], { n: 0 }) }); } f.feed = { ...T.deal.give }; } this.mow();
  },
  site(f, gap) {                                // 쉼터 가까이, 아무 길도 막지 않는 한 칸
    const F = this.fold(), S = this.shore(f) || [REED.i, REED.j], L = []; if (!F) return null; this.lot((i, j) => { const d = Math.hypot(i - F.i - .5, j - F.j - .5), q = this.at(i, j); if (d >= gap - .3 && d < 6.5 && this.ground(i, j) !== WATER && (!q || ['reed', 'stump', 'pebble', 'bush'].includes(q.kind)) && Math.hypot(i - S[0], j - S[1]) > 1.6 && !this.obj.some(o => ['well', 'hay'].includes(o.kind) && Math.hypot(o.i - i, o.j - j) < 2.2) && !this.sides(F).some(([a, b]) => a === i && b === j) && !this.marshy(i, j) && four(i, j).every(([a, b]) => this.ground(a, b) !== WATER)) L.push([d + (i + j < F.i + F.j + 1 ? 1.2 : 0) + (Math.abs(i - F.i - j + F.j) < 3 ? 1.5 : 0) + (q ? .4 : 0), i, j]); }); L.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of L) { const q = this.at(i, j); if (q) this.unOcc(q); const t = { i, j, w: 1, kind: 'hay', id: -5 }; this.setOcc(t); const D = this.flood(S[0], S[1]).D, ok = [...four(i, j), ...this.sides(F)].filter(([a, b]) => D[a * N + b] < 1e8).length >= 10; this.unOcc(t); if (q) this.setOcc(q); if (!ok) continue; for (const [a, b] of [[i, j], ...four(i, j)]) { const r = this.at(a, b); if (r && (r === q || r.kind === 'reed')) this.drop(r); } return [i, j]; } return null;
  },
  // 저절로 가는 날: 가을 마지막 날과, 겨울의 잔잔한 날 아침에 먹이를 실어 가요
  hayToday() { const G = GOALS[this.goal] || {}, q = this.season(); if (this.wish || this.partyDay() && this.hour < 9.8 && q !== 'winter' || !this.flock().length || this.tendOn === this.day || this.hour < 7 || this.hour > 10 || this.people.length < 4 || !(q === 'autumn' && this.seasonDay() === SLEN && !!this.year0 || this.calm()) || G.sail || G.find || G.party || G.cut) return false; const h = this.rick(); return !(h && h.n > 26) && !this.canFerry('hay'); },
  // 보고 있으면 떠오르는 말: [짐승, 글]
  moods() {
    const L = [], j = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0 ? a : b), say = { graze: '갈대를 오물오물 뜯어요', rest: '다리를 접고 앉아 되새김질해요', doze: '햇볕에 꾸벅꾸벅 졸아요', hop: '폴짝폴짝 뛰어요. 까닭은 없어요', nurse: '엄마 젖을 먹어요. 꼬리가 바빠요', butt: '친구와 이마를 맞대고 밀어요. 장난이에요', hay: '밀짚을 한입 가득 물었어요', sleep: '새근새근 자요' }, hen = { peck: '벌레를 콕콕 쪼아요', rest: '볕이 드는 자리에 폭 앉았어요', dust: '흙 목욕을 해요. 먼지가 폴폴 나요', lay: '갈대 속에 숨어 알을 낳아요', brood: '알을 품고 꼼짝도 안 해요', ride: '염소 등에 올라타고 산책해요', roost: '쉼터 지붕에서 몸을 부풀리고 자요', crow: '아침이 왔다고 목청껏 알려요', sleep: '엄마 곁에 꼭 붙어 자요' };
    for (const o of this.obj) { const h = o.kind === 'fowl'; if (!h && o.kind !== 'goat') continue; const big = this.grown(o), n = o.name || (o.ma && !big ? o.ma + '의 ' : '') + (h ? big ? o.cock ? '수탉' : '암탉' : '병아리' : big ? '염소' : '새끼 염소'), t = o.up ? '쉼터 지붕에서 섬을 내려다봐요' : o.act === 'drink' ? (this.well() && Math.abs(this.well().i - o.i) + Math.abs(this.well().j - o.j) === 1 ? '우물가에서 물을 홀짝여요' : '웅덩이에서 물을 홀짝여요') : (h ? hen : say)[o.act]; if (t) L.push([o, `${j(n, '이', '가')} ${t}`]); } return L.concat(this.leaMoods());
  },
};
for (const k in LIFE) Object.defineProperty(Sim.prototype, k, { value: LIFE[k], writable: true, configurable: true });
// ---------- 양 떼와 보더콜리: 갈대섬 동쪽에 붙은 넓은 풀밭이에요. 양은 많아서 물건 목록(obj)에 넣지 않고 따로 가볍게 셈해요 ----------
// 양 하나: x, y 자리 · dx, dy 보는 쪽 · m 몸짓 · t 남은 시간 · w 털(0~1) · b 태어난 날 · c 빛깔 · g 몰이에 들었나 · n 이름 · mom 어미
const EWES = 200, LEA = { i: 31, j: 84, a: 16, b: 11 }, COTE = { i: 25, j: 82 }, FLEECED = 2, near2 = (a, b, x, y) => Math.hypot(a.x - x, a.y - y);      // FLEECED: 한 마리에서 나오는 양털
const PASTURE = {
  // ---------- 땅 ----------
  leaf(i, j) { const s = this.seed % 50, a = Math.atan2((j - LEA.j) / LEA.b, (i - LEA.i) / LEA.a); return Math.hypot((i - LEA.i) / LEA.a, (j - LEA.j) / LEA.b) + .045 * Math.sin(a * 3 + s) + .025 * Math.sin(a * 5 + s * 2); },
  lea(i, j) { return i > 12 && i < 47 && j > 70 && j < 97 && this.leaf(i, j) < 1 && Math.hypot(i - REED.i, j - REED.j) > 9.3; },
  makeLea() {
    if (this.lea0) return; this.lea0 = 1; const S = this.seed % 83, ships = this.obj.filter(o => isShip(o) && isleAt(o.i, o.j) === 'reed'), new1 = [];
    for (let i = 12; i < 47; i++) for (let j = 66; j < 97; j++) {
      const f = this.leaf(i, j), t = this.map[i][j], d = Math.hypot(i - REED.i, j - REED.j); if (f >= 1 || t !== WATER && t !== SAND || ships.some(o => Math.hypot(o.i - i, o.j - j) < 2.6)) continue;
      if (t === SAND) { if (f < .88) this.map[i][j] = GRASS; continue; } if (this.at(i, j)) continue; this.map[i][j] = f > .87 && d > 10.2 ? SAND : h3(i, j, S) < .13 ? FLOWER : GRASS; new1.push([i, j, f]);
    }
    const yard = (i, j) => i > COTE.i - 2 && i < COTE.i + 10 && j > COTE.j - 2 && j < COTE.j + 7; for (const [i, j, f] of new1) { const r = h3(i, j, S + 9); if (this.map[i][j] === SAND) { if (r < .04) this.add('pebble', i, j); } else if (f > .66 && !yard(i, j) && r < .045) this.add(r < .03 ? 'tree' : 'bush', i, j, { ripe: true }); }        // 가장자리에 그늘 나무 몇 그루. 가운데는 탁 트인 풀밭이에요
  },
  cote() { return this.obj.find(o => o.kind === 'cote' && o.done) || null; },
  doorway() { const o = this.cote(); return o ? [o.i + o.w - .3, o.j + 2.5] : null; },        // 양들이 드나드는 큰 문
  turf(i, j) { return this.lea(i, j) && this.ground(i, j) !== WATER && !this.blocked(i, j); },
  onTurf(x, y) { if (this.turf(Math.round(x), Math.round(y))) return true; const D = this.doorway(); return !!D && Math.abs(y - D[1]) < .95 && x > D[0] - .5 && x < D[0] + 1.3; },
  // 어느 칸에서든 그 자리까지 몇 걸음인지. 우리와 나무를 돌아서 가요
  tide(L) { const F = new Int16Array(N * N).fill(-1), Q = []; for (const [i, j] of L) if (this.turf(i, j)) { F[i * N + j] = 0; Q.push(i * N + j); } for (let q = 0; q < Q.length; q++) { const c = Q[q], i = Math.floor(c / N), j = c % N; for (const [a, b] of four(i, j)) { const k = a * N + b; if (F[k] < 0 && this.turf(a, b)) { F[k] = F[c] + 1; Q.push(k); } } } return F; },
  downhill(F, x, y) {
    const i = Math.round(x), j = Math.round(y), at = (a, b) => { const v = F[a * N + b]; return v === undefined || v < 0 ? 1e4 : v; }; let b = at(i, j), to = null; if (b === 1e4) { for (let r = 1; r < 6 && !to; r++) for (let p = -r; p <= r; p++) for (let q = -r; q <= r; q++) if (at(i + p, j + q) < b) { b = at(i + p, j + q); to = [i + p, j + q]; } } else for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { if (!p && !q || p && q && (at(i + p, j) === 1e4 || at(i, j + q) === 1e4)) continue; const v = at(i + p, j + q) + (p && q ? .1 : 0); if (v < b) { b = v; to = [i + p, j + q]; } }
    if (!to) return null; const d = Math.hypot(to[0] - x, to[1] - y) || 1; return [(to[0] - x) / d, (to[1] - y) / d];
  },
  tideTo(key, L) { const M = this._tide = this._tide || new Map(), q = M.get(key); if (q && this.t - q.t < 4 && this.t >= q.t) return q.F; const F = this.tide(L); M.set(key, { t: this.t, F }); if (M.size > 24) M.delete(M.keys().next().value); return F; },
  homeTide() { const o = this.cote(); return this.tideTo('door', [[o.i + o.w, o.j + 2], [o.i + o.w, o.j + 3]]); },
  go(e, vx, vy, sp, dt) {
    const d = Math.hypot(vx, vy); if (d < .001) return false; vx /= d; vy /= d; const k = Math.min(1, dt * 9); e.dx += (vx - e.dx) * k; e.dy += (vy - e.dy) * k; const s = sp * dt, a = e.x + vx * s, b = e.y + vy * s;
    if (this.onTurf(a, b)) { e.x = a; e.y = b; return true; } if (this.onTurf(a, e.y) && Math.abs(vx) > .1) { e.x += Math.sign(vx) * s; return true; } if (this.onTurf(e.x, b) && Math.abs(vy) > .1) { e.y += Math.sign(vy) * s; return true; } if (!this.onTurf(e.x, e.y)) { e.x = a; e.y = b; return true; } return false;
  },

  // ---------- 하루: 아침에 문이 열리면 쏟아져 나오고, 낮에는 무리 지어 풀을 뜯고, 해가 기울면 개가 몰아요 ----------
  clipDay() { return this.season() === 'winter' && this.seasonDay() === SLEN && !!this.cote() && this.woolly().length > 0; },        // 겨울 마지막 날: 곧 봄이라 깎아도 춥지 않아요
  grownE(e) { return this.day - e.b >= GROWN; },
  woolly() { return (this.ewes || []).filter(e => e.w >= .95 && this.grownE(e)); },
  leaPhase() { const h = this.hour, cold = this.season() === 'winter'; if (cold && this.seasonDay() === SLEN && this.cote()) return 'in'; return this.night || h < (cold ? 8.5 : 6.5) ? 'in' : h >= (cold ? 15.5 : 16.8) ? 'call' : 'out'; },
  addEwe(x, y, extra) { const e = Object.assign({ id: this.nid++, x, y, dx: 1, dy: 0, m: 'graze', t: 1 + this.R() * 3, w: 1, b: -9, c: h3(this.nid, 3, 7) < .1 ? 2 : h3(this.nid, 3, 7) < .22 ? 1 : 0, g: 0 }, extra); this.ewes.push(e); return e; },
  bands() { return clamp(Math.ceil(this.ewes.length / 30), 1, 6); },
  // 무리마다 풀을 뜯을 자리. 두어 시간마다 다른 데로 천천히 옮겨 가요
  swards() {
    const n = this.bands(), slot = this.day * 10 + Math.floor(this.hour / 2.4), key = slot + ':' + n; if (this._sw && this._sw.key === key) return this._sw.L; const o = this.cote(), C2 = [], L = []; for (let i = 14; i < 47; i++) for (let j = 72; j < 97; j++) if (this.turf(i, j) && this.leaf(i, j) < .74 && !(o && i > o.i - 2 && i < o.i + o.w + 2 && j > o.j - 2 && j < o.j + o.w + 1)) C2.push([i, j]);
    for (let g = 0; g < n && C2.length; g++) { let b = null, bs = -1; for (let k = 0; k < 9; k++) { const q = C2[Math.floor(h3(slot, g, k + 2) * C2.length)], v = Math.min(9, ...L.map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))) + h3(slot, g, k + 40) * 3; if (v > bs) { bs = v; b = q; } } L.push(b); } this._sw = { key, L }; return L;
  },
  place2(e, k) { const L = this.swards(), n = L.length; if (!n) return [e.x, e.y]; const c = L[k % n], m = Math.floor(k / n), a = m * 2.4 + k % n, r = .62 * Math.sqrt(m + .4), x = c[0] + Math.cos(a) * r, y = c[1] + Math.sin(a) * r; return this.turf(Math.round(x), Math.round(y)) ? [x, y, c] : [c[0] + Math.cos(a) * .4, c[1] + Math.sin(a) * .4, c]; },
  stepLea(dt) {
    const E = this.ewes, d = this.dog; if (!E || !E.length && !d) return; const o = this.cote(); if (!o) return; const ph = this.leaPhase(), D = this.doorway(); if (ph !== this.leaPh) { const was = this.leaPh; this.leaPh = ph; this._sw = null;
      if (ph === 'call') { for (const e of E) e.g = 0; const K = E.filter(e => e.m !== 'in'), lambs = K.filter(e => !this.grownE(e)), P = lambs.length ? lambs : K; this.stray = P.length > 5 ? P[Math.floor(h3(this.day, 8, 3) * P.length)].id : 0; if (d) d.to = null; if (K.length) { this.herdOn = this.day; this.ev('herding', { n: K.length }); } }
      if (ph === 'out') { let k = 0; for (const e of E) { e.g = 0; if (e.m === 'in') { e.t = .8 + Math.min(.09 * k, 12 * k / E.length); k++; } } if (was === 'in' && k) this.ev('letout', { n: k }); } }
    if (this.night === 'sleep' && d) for (const e of E) if (e.m !== 'in') { e.m = 'in'; e.g = 0; }
    for (let k = 0; k < E.length; k++) this.stepEwe(E[k], k, ph, D, dt); this.shove(dt); if (d) this.stepDog(d, ph, D, dt);
    if (ph === 'call' || this.night) { if (this.pen !== this.day && this.herdOn === this.day && E.length && E.every(e => e.m === 'in')) { this.pen = this.day; this.ev('penned', { n: E.length }); } }
  },
  stepEwe(e, k, ph, D, dt) {
    const big = this.grownE(e), r = () => this.R();
    if (e.m === 'in') { e.x = D[0]; e.y = D[1]; if (ph !== 'out' || (e.t -= dt) > 0) return; e.y = D[1] + (k % 5 - 2) * .22; e.m = 'walk'; e.t = 30; e.dx = 1; e.dy = 0; e.out = .9; }
    if (e.out > 0) { e.out -= dt; this.go(e, 1, 0, 1.5, dt); return; }        // 문 밖으로 몇 걸음 쏟아져 나와요
    if (ph !== 'out') {
      const dog = !!this.dog, late = this.hour >= 19.2 || !!this.night; if (!e.g && (dog ? late : h3(this.day, e.id, 4) < .7 && this.hour > 17 + h3(this.day, e.id, 5) * 1.6)) e.g = 1;      // 개가 없으면 제멋대로 들어가고, 몇은 밖에서 자요
      if (e.g) { const a = D[0] + .45 - e.x, b = D[1] - e.y; if (Math.hypot(a, b) < .75) { e.m = 'in'; e.g = 0; e.t = 0; return; } const v = Math.hypot(a, b) < 1.7 ? [a, b] : this.downhill(this.homeTide(), e.x, e.y) || [a, b], push = dog && near2(this.dog, this.dog, e.x, e.y) < 3.2; e.m = 'run'; const w = Math.sin(this.t * 1.7 + e.id) * .25; this.go(e, v[0] - v[1] * w, v[1] + v[0] * w, (dog ? 1.9 : .9) + (push ? .9 : 0) + (late && dog ? 1.2 : 0) + e.id % 7 * .05, dt); return; }
      if (this.night) { e.m = 'sleep'; return; }
    }
    const T = this.trip, mat = T && T.party && T.phase === 'picnic' && T.mat; if (mat) { const a = e.x - mat[0], b = e.y - mat[1], l = Math.hypot(a, b); if (l < 2.5) { e.m = 'walk'; e.to = null; e.t = 1.5; const w = e.id % 2 ? .5 : -.5; this.go(e, a - b * w + .01, b + a * w, 1.1, dt); return; } }        // 돗자리 둘레는 비켜 줘요
    if (e.m === 'walk' || e.m === 'run' || e.m === 'hop') {
      const q = e.to || (e.to = this.place2(e, k)), a = q[0] - e.x, b = q[1] - e.y, l = Math.hypot(a, b); if (l < .2 || (e.t -= dt) <= 0) { e.to = null; e.m = 'graze'; e.t = 2 + r() * 5; return; }
      const v = l > 2.6 && q[2] ? this.downhill(this.tideTo(q[2].join(), [q[2]]), e.x, e.y) || [a, b] : [a, b]; if (!this.go(e, v[0], v[1], e.m === 'hop' ? 1.5 : l > 5 ? .95 : big ? .5 : .8, dt) && r() < dt * 2) { e.to = null; e.m = 'graze'; e.t = 2 + r() * 3; } return;
    }
    if ((e.t -= dt) > 0) return; e.to = null; const q = this.place2(e, k), far = Math.hypot(q[0] - e.x, q[1] - e.y), z = r(), noon = this.hour > 11 && this.hour < 15; if (far > 2.3) { e.m = 'walk'; e.to = q; e.t = 40; return; }
    if (!big && z < .5) { const ma = this.ewes.find(m => m.id === e.mom && m.m !== 'in'); e.m = 'hop'; const c = ma && r() < .6 ? ma : e, a = r() * 6.3; e.to = [c.x + Math.cos(a) * 1.1, c.y + Math.sin(a) * 1.1]; e.t = 3; if (!this.onTurf(...e.to)) e.to = null; return; }
    if (z < (noon ? .3 : .5)) { e.m = 'graze'; e.t = 3 + r() * 6; } else if (z < (noon ? .5 : .82)) { const a = r() * 6.3; e.m = 'walk'; e.to = [e.x + Math.cos(a) * .9, e.y + Math.sin(a) * .9]; e.t = 4; if (!this.onTurf(...e.to)) { e.to = null; e.m = 'graze'; } } else { e.m = 'rest'; e.t = 7 + r() * 12; }
  },
  // 서로 겹치지 않게 살짝 밀어요. 가까운 칸끼리만 봐서 이백 마리도 가벼워요
  shove(dt) {
    this._sh = (this._sh || 0) + 1; if (this._sh % 2) return; const M = new Map(), E = this.ewes; for (const e of E) { if (e.m === 'in') continue; const k = Math.floor(e.x) * 200 + Math.floor(e.y); let L = M.get(k); if (!L) M.set(k, L = []); L.push(e); }
    for (const [k, L] of M) for (const s of [0, 1, 199, 200, 201]) { const P = M.get(k + s); if (!P) continue; for (const e of L) for (const q of P) { if (e === q || !s && e.id > q.id) continue; const a = q.x - e.x, b = q.y - e.y, d = Math.hypot(a, b), want = e.m === 'run' || q.m === 'run' ? .4 : .55; if (d >= want) continue; const p = Math.min(.05, (want - d) * .28), u = d > .01 ? a / d : .7, v = d > .01 ? b / d : .7, c = e.m === 'rest' || e.m === 'sleep' ? 0 : p, f = q.m === 'rest' || q.m === 'sleep' ? 0 : p; if (c && this.onTurf(e.x - u * c, e.y - v * c)) { e.x -= u * c; e.y -= v * c; } if (f && this.onTurf(q.x + u * f, q.y + v * f)) { q.x += u * f; q.y += v * f; } } }
  },

  // ---------- 보더콜리 ----------
  trot(d, sp, dt, stop = .3) { const q = d.to; if (!q) return true; const a = q[0] - d.x, b = q[1] - d.y, l = Math.hypot(a, b); if (l < stop) { d.to = null; return true; } const c = [Math.round(q[0]), Math.round(q[1])], v = l > 1.8 && this.turf(...c) ? this.downhill(this.tideTo('d' + c, [c]), d.x, d.y) || [a, b] : [a, b]; if (!this.go(d, v[0], v[1], Math.min(sp, .8 + l * 2.5), dt)) { d.to = null; return true; } return false; },
  stepDog(d, ph, D, dt) {
    const E = this.ewes, T = this.trip, tour = T && T.party && ph === 'out' && T;
    if (tour && T.phase === 'picnic') { const q = [T.mat[0] + 1.1, T.mat[1] + 1.1]; if (near2(d, d, ...q) > .5) { d.to = q; d.m = 'run'; d.hi = 0; if (!this.trot(d, 5.2, dt)) return; } d.to = null; d.m = 'sit'; this.turnE(d, ...T.mat); if (!T.met) { T.met = true; this.ev('woof', { d }); } d.hi = .2; d.seen = this.day; return; }        // 도시락 냄새를 맡고 달려와 앉아요
    if (tour && T.phase === 'sail') { const f = this.shipOf(T); if (f && near2(d, d, f.i, f.j) < 24) { d.look = (d.look || 0) - dt; if (d.look <= 0) { d.look = .7; let b = null, bd = 1e9; for (let i = LEA.i - 18; i <= LEA.i + 18; i++) for (let j = LEA.j - 14; j <= LEA.j + 14; j++) if (this.turf(i, j) && !this.blocked(i, j)) { const e = Math.hypot(i - f.i, j - f.j); if (e < bd) { bd = e; b = [i, j]; } } d.goal = b; d.bark = (d.bark || 0) + 1; if (d.bark % 4 === 1) this.ev('woof', { d }); } if (d.goal) { if (near2(d, d, ...d.goal) < .6) { d.to = null; d.m = 'sit'; d.hi = .2; this.turnE(d, f.i, f.j); } else { d.to = d.goal.slice(); d.m = 'run'; d.hi = 0; this.trot(d, 5.4, dt); } return; } } }        // 배를 따라 물가를 달려요 if ((d.hi = (d.hi || 0) - dt) > 0 && ph !== 'call') { d.m = 'sit'; return; }
    if (ph === 'call') {
      if (d.m === 'in') { d.x = D[0] + 1; d.y = D[1]; } const out = E.filter(e => e.m !== 'in'), loose = out.filter(e => !e.g), H = this.homeTide(), deep = e => { const v = H[Math.round(e.x) * N + Math.round(e.y)]; return v < 0 ? 99 : v; }; if (!out.length) return this.guard(d, D, dt);
      for (const e of loose) { const l = near2(d, d, e.x, e.y), own = e.id === this.stray; if (l < (own ? 1.5 : 2.7)) { e.g = 1; if (own && loose.length === 1) this.ev('stray', { e }); } else if (!own && out.some(q => q.g && Math.abs(q.x - e.x) < 1.1 && Math.abs(q.y - e.y) < 1.1) && this.R() < dt * 1.5) e.g = 1; }
      d.eye = (d.eye || 0) - dt; let s = E.find(e => e.id === d.on && e.m !== 'in' && (!e.g || !loose.length)); if (!s || d.eye <= 0) { const P = loose.length ? loose : out; s = P.reduce((a, b) => deep(b) > deep(a) ? b : a); d.on = s.id; d.eye = 1.2; }
      const v = this.downhill(H, s.x, s.y) || [D[0] - s.x, D[1] - s.y], w = loose.length ? 0 : Math.sin(this.t * 2.4) * 1.7, b = loose.length ? 1.2 : 1.5; let q = [s.x - v[0] * b - v[1] * w, s.y - v[1] * b + v[0] * w]; if (!this.onTurf(...q)) q = [s.x, s.y]; d.to = q; d.m = 'run'; if (this.trot(d, loose.length ? 5.4 : 3.4, dt, .25)) { d.m = 'crouch'; this.turnE(d, s.x, s.y); } return;
    }
    if (ph === 'in') { if (this.night === 'sleep' && d.m !== 'nap') { d.x = D[0] + 1.1; d.y = D[1] + 1.5; d.to = null; d.m = 'nap'; d.dx = 1; d.dy = 0; } return this.guard(d, D, dt); }
    // 낮: 언덕에 엎드려 지켜보다가, 가끔 자리를 옮기고, 사람이 오면 반기러 가요
    if (d.to) { d.m = 'trot'; if (!this.trot(d, 2.6, dt)) return; d.m = d.then || 'watch'; d.t = 6 + this.R() * 10; if (d.then === 'greet') { d.t = 4; this.ev('greet', { d }); } const L = this.swards(); if (L.length && d.m === 'watch') this.turnE(d, ...L[d.band % L.length || 0]); return; }
    if ((d.t = (d.t || 0) - dt) > 0) return; const L = this.swards(), g = Math.floor(this.R() * Math.max(1, L.length)), p = this.people.find(p => this.isle(p) === 'reed' && p.st !== 'aboard' && this.lea(Math.round(p.i), Math.round(p.j))), noon = this.hour > 11 && this.hour < 14.5; d.band = g;
    if (p && d.seen !== this.day) { d.seen = this.day; d.to = [p.i + .8, p.j + .5]; d.then = 'greet'; return; } const c = L[g] || [D[0] + 4, D[1]], a = this.R() * 6.3; d.then = noon && this.R() < .6 ? 'nap' : 'watch'; const q = [c[0] + Math.cos(a) * 3.3, c[1] + Math.sin(a) * 3.3]; d.to = this.onTurf(...q) ? q : null; if (!d.to) d.t = .3;
  },
  turnE(d, x, y) { const a = x - d.x, b = y - d.y, l = Math.hypot(a, b); if (l > .05) { d.dx = a / l; d.dy = b / l; } },
  guard(d, D, dt) { if (d.m === 'nap') return; const q = [D[0] + 1.1, D[1] + 1.5]; if (near2(d, d, ...q) > .5) { d.to = q; d.m = 'trot'; this.trot(d, 2.8, dt); return; } d.to = null; d.m = this.night === 'sleep' ? 'nap' : 'sit'; d.dx = 1; d.dy = 0; },        // 문 옆에 앉아 밤새 지켜요
  petDog() { const d = this.dog; if (!d) return false; d.hi = 4; d.to = null; d.glad = this.day; this.ev('woof', { d }); return true; },

  // ---------- 아침: 털이 자라고, 봄 사흘 동안 새끼가 태어나요. 해마다 두 배쯤 늘어요 ----------
  leaMorning() {
    const E = this.ewes; if (!E || !E.length) return; const q = this.season(); if (q !== 'winter') for (const e of E) e.w = Math.min(1, e.w + .125); if (q !== 'spring' || !this.year0) return;
    const L = E.filter(e => this.grownE(e) && e.id % SLEN === this.seasonDay() - 1).slice(0, Math.max(0, EWES - E.length)); for (const m of L) this.addEwe(m.x, m.y, { b: this.day, mom: m.id, w: .2, c: h3(this.day, m.id, 6) < .8 ? m.c : 0, m: 'in' }); if (L.length) this.ev('lambs', { n: L.length, all: E.length });
  },
  // ---------- 배와 장터 ----------
  manyHands(k) { return k === 'cote' || this.obj.some(o => o.kind === 'cote' && !o.done) || this.clipDay(); },        // 큰 일은 넷이 가요
  still() { return this.calm() || this.clipDay(); },        // 겨울에도 바다가 잔잔한 날
  fewer() { const r = this.ranch(); return r ? Math.max(0, (r.wools || []).length - 3) : 0; },        // 마을 목장에서 데려갈 수 있는 양. 세 마리는 남겨요
  canLea(k) {
    if (k === 'cote') { if (this.obj.some(o => o.kind === 'cote')) return '양 우리가 벌써 있어요'; } else { if (!this.cote()) return '갈대섬에 양 우리를 먼저 지어요'; if (!this.fewer()) return '마을 목장에는 세 마리를 남겨 둬요'; if ((this.ewes || []).length >= EWES) return '풀밭이 꽉 찼어요'; }
    if (this.season() === 'winter') return '봄이 오면 떠나요'; const f = this.ship(), why = this.canSail('reed'); if (why) return why; if (f.at !== 'home') return '배가 우리 섬에 돌아오면 실어요'; if (f.cargo) return '싣고 온 짐을 다 내리면 떠나요'; if (k === 'wools') return '';
    const L = [['log', '통나무'], ['stone', '돌']].filter(([r]) => this.res[r] < BUILD.cote.cost[r]); return L.length ? L.map(([r, t]) => `${t} ${BUILD.cote.cost[r] - this.res[r]}개`).join(', ') + '가 더 필요해요' : '';
  },
  lend(T) { const r = this.ranch(), n = this.fewer(); T.pals = { wools: r.wools.splice(3), herd: (r.herd || []).splice(3) }; this.res.ewe = n; },
  unlend(T, f) { const r = this.ranch(); for (const p of this.people) if (p.carry && p.carry.k === 'ewe') { p.carry = null; this.free(p); } if (f && f.cargo) { delete f.cargo.ewe; if (!Object.keys(f.cargo).length) f.cargo = null; } this.res.ewe = 0; if (r && T.pals) { r.wools.push(...T.pals.wools); r.herd = (r.herd || []).concat(T.pals.herd); } },
  landLea(T, f) {                               // 양, 개, 우리 지을 재료를 싣고 갈대섬에 닿았을 때
    const k = T.herd; if (!['cote', 'wools', 'ewe', 'dog'].includes(k)) return false; this.ewes = this.ewes || [];
    if (k === 'cote') { for (let i = COTE.i - 1; i <= COTE.i + 9; i++) for (let j = COTE.j - 1; j <= COTE.j + 6; j++) { const q = this.at(i, j); if (q && GATHER[q.kind]) this.drop(q); } this.ev('placed', { o: this.add('cote', COTE.i, COTE.j, { done: false, paid: true }) }); }
    else { const D = this.doorway(), at = n => { const a = n * 2.4, r = .5 * Math.sqrt(n + 1); return [D[0] + 4 + Math.cos(a) * r, D[1] + Math.sin(a) * r]; }; if (k === 'dog') { this.dog = { n: '바람이', x: D[0] + 2, y: D[1] + .5, dx: 1, dy: 0, m: 'sit', t: 3, hi: 3, seen: this.day }; this.ev('dogcome', { d: this.dog }); } else { const P = T.pals, n = P ? P.wools.length : 10; for (let q = 0; q < n && this.ewes.length < EWES; q++) this.addEwe(...at(q), P && P.herd[q] ? { n: P.herd[q].n, c: P.herd[q].c || 0, w: Math.min(1, P.wools[q] / FLEECE) } : {}); this.ev('flockin', { n, all: this.ewes.length }); } this.leaPh = this.leaPhase() === 'call' ? 'call' : this.leaPh; }
    return true;
  },
  shearTrip() { if (!this.clipDay() || this.tendOn === this.day || this.hour < 6.8 || this.hour > 10 || this.trip || this.people.length < 3) return false; const f = this.ship(); return !!f && f.at === 'home' && !this.canSail('reed'); },
  mayClip() { return !!this.tending && (this.clipDay() || this.season() === 'spring') && this.woolly().length > 0; },        // 다 못 깎은 양은 봄에 마저 깎아요
  clipped(o, p) { const L = this.woolly(); if (this.clipOn !== this.day) { this.clipOn = this.day; this.clipN = Math.max(1, Math.ceil(L.length / 32)); } const M = L.slice(0, this.clipN); for (const e of M) e.w = 0; o.wool = (o.wool || 0) + M.length * FLEECED; this.stat.wool = (this.stat.wool || 0) + M.length * FLEECED; this.ev('clipped', { o, p, n: M.length, left: L.length - M.length }); },
  leaMoods() {
    const L = [], j = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0 ? a : b), d = this.dog, E = (this.ewes || []).filter(e => e.m !== 'in'), say = { graze: '풀을 사각사각 뜯어요', rest: '폭신한 풀밭에 앉아 되새김질해요', hop: '깡충깡충 뛰어요. 온 풀밭이 놀이터예요', walk: '느릿느릿 자리를 옮겨요', run: '우리로 종종종 뛰어가요', sleep: '별을 보며 잠들었어요' };
    if (d) { const t = { watch: '엎드려서 양들을 지켜봐요. 눈은 안 깜빡여요', nap: '한쪽 귀만 세우고 자요', run: '크게 돌며 양을 몰아요', crouch: '몸을 낮추고 양을 지그시 바라봐요', trot: '풀밭을 한 바퀴 둘러봐요', sit: '문 옆에 앉아 우리를 지켜요', greet: '꼬리를 흔들며 반겨요' }[d.m]; if (t) L.push([d, `${j(d.n, '이', '가')} ${t}`]); }
    for (let k = 0; k < Math.min(9, E.length); k++) { const e = E[Math.floor(h3(this.day, k, 15) * E.length)]; if (say[e.m]) L.push([e, `${j(e.n || (this.grownE(e) ? '양' : '새끼 양'), '이', '가')} ${say[e.m]}`]); } return L;
  },
};
for (const k in PASTURE) Object.defineProperty(Sim.prototype, k, { value: PASTURE[k], writable: true, configurable: true });
const open = (s, k) => BUILD[k].hide ? false : BUILD[k].when ? s.season() === BUILD[k].when : BUILD[k].needs ? !!s.got[BUILD[k].needs] : GOALS.findIndex(g => g.id === BUILD[k].opens) <= s.goal;
// ---------- 쉬는 날: 비 오는 날의 늦잠과 파전, 여름 낮잠, 그리고 저마다 좋아하는 일. 먹을 것과 잘 곳이 있으면 나머지는 하고 싶은 걸 해요 ----------
const SHORE = { crab: { max: 3, every: 24, gap: 6, salt: 0 }, clam: { max: 3, every: 30, gap: 4, salt: 31 }, octo: { max: 1, every: 80, gap: 6, salt: 67 } };      // every: 다음 것이 나올 때까지(초)
// 비의 종류: k 빗발, gale 바람, bolt 번개가 치는 사이(초). 장대비와 태풍에는 밖에 못 나가 집 안에서 쉬어요
const RAINS = { mist: { name: '이슬비', say: '이슬비 내리는', k: .2, gale: 0 }, rain: { name: '비', say: '비 오는', k: .48, gale: .08 }, pour: { name: '장대비', say: '장대비 쏟아지는', k: .82, gale: .3, bolt: 17 }, storm: { name: '태풍', say: '태풍 부는', k: 1, gale: 1, bolt: 9 } };
const HOBBY = { sky: { name: '누워서 하늘 보기', sec: 20 }, shell: { name: '조개껍데기 줍기', sec: 18 }, carve: { name: '나무 깎기', sec: 20 }, flute: { name: '풀피리 불기', sec: 20 }, skip: { name: '물수제비 뜨기', sec: 20 } }, LOVES = { '나': 'sky', '순이': 'shell', '바우': 'carve', '꽃님': 'flute', '돌쇠': 'skip' };
const PAN = 9, JEON = { pans: 2, eat: 2 * PAN, end: 2 * PAN + 24 }, PUNCH = { eat: 2, end: 15 }, PLACES = [[1, 0], [0, 1], [0, 0], [2, 0], [0, 2], [2, 1]];        // PAN: 파전 한 장을 부치는 초, PLACES: 원두막에서 앉는 자리
const REST = {
  later() { return this.wintered() || this.goal > CHIMAC; },
  arbor() { return this.obj.find(o => o.kind === 'arbor' && o.done) || null; },
  // 비는 첫 겨울을 난 뒤부터, 겨울이 아닌 계절마다 하루. 뱃놀이 날과 양털 깎는 날은 비켜 가요
  wet(day = this.day) { if (!this.wintered() || !this.year0 || day < this.year0) return false; const y = (day - this.year0) % (SLEN * 4), q = Math.floor(y / SLEN), first = day - y % SLEN; if (q === 1) return false; const a = Math.floor(h3(this.seed % 97, first, 6) * SLEN); for (let n = 0; n < SLEN; n++) { const k = (a + n) % SLEN; if ((first + k) % 4 === 0 || k === 0) continue; return y % SLEN === k; } return false; },
  rain() { const h = this.hour; return h < 6 ? this.wet(this.day + 1) ? clamp((h - 4) / 2, 0, 1) : 0 : this.wet() ? clamp(1 - (h - 16.6), 0, 1) : 0; },        // 빗발의 세기 0~1. 새벽에 내리기 시작해 저녁 무렵 개요
  // 그날의 비: 이슬비와 보통 비가 흔하고, 장대비는 가끔, 태풍은 여름과 가을에만 드물게 와요
  rainKind(day = this.hour < 6 ? this.day + 1 : this.day) { if (!this.wet(day)) return ''; const q = Math.floor(((day - this.year0) % (SLEN * 4)) / SLEN), r = h3(this.seed % 89, day, 11); return q === 2 ? r < .5 ? 'mist' : r < .88 ? 'rain' : 'pour' : r < .18 ? 'storm' : r < .44 ? 'pour' : r < .74 ? 'rain' : 'mist'; },
  pour() { const K = RAINS[this.rainKind()]; return K ? this.rain() * K.k * (K.gale > .2 ? .9 + .1 * Math.sin(this.t * .7) * Math.sin(this.t * .23) : 1) : 0; },        // 눈에 보이는 빗발 0~1
  gale() { const K = RAINS[this.rainKind()]; return K ? this.rain() * K.gale * (.8 + .2 * Math.sin(this.t * .9) * Math.sin(this.t * .31)) : 0; },
  rough() { return ['pour', 'storm'].includes(this.rainKind()); },
  nook() { return this.resting() && this.rough() ? null : this.arbor(); },        // 쉬러 갈 원두막. 비가 세면 집으로 가요
  cloud() { const h = this.hour, on = this.wet(this.day + 1), of = d => ({ mist: .5, rain: .7, pour: .95, storm: 1.15 })[this.rainKind(d)] || 0; return Math.max(this.rain() * of(), h < 6 ? on ? .6 * of(this.day + 1) : 0 : on && h > 15 ? Math.min(.7, (h - 15) / 4) * of(this.day + 1) : 0); },
  bow() { return this.wet() && this.hour > 16.9 && this.hour < 19 ? clamp(Math.min(this.hour - 16.9, 19 - this.hour) * 2, 0, 1) : 0; },        // 비 갠 저녁의 무지개
  resting() { return !this.night && this.hour < 17.4 && this.wet(); },
  siesta() { return !this.night && this.hour >= 13 && this.hour < 15.4 && this.wintered() && this.season() === 'summer' && !this.wet() && !this.trip && !this.wish && !!this.arbor() && this.easy(); },
  cozy() { return this.season() === 'winter' && this.wintered() && !!this.house() && this.snug() && !this.trip && !this.tending && this.wood() >= this.woodNight(); },        // 겨울에는 일찍 들어와 불가에 둘러앉아요
  lull(p) { return this.isle(p) !== 'home' ? '' : this.resting() ? 'rain' : this.siesta() ? 'hot' : ''; },
  duty(p, [o, what]) { return o.id === p.want || o.rush === this.day && (!!o.mark || !!BUILD[o.kind] && !o.done) || ['find', 'grab-treat', 'pack', 'fetch'].includes(what) || this.hour < 10.4 && ['grab-feed', 'collect', 'take'].includes(what); },        // 쉬는 날에도 하는 일: 짐승 밥 주기와, 그날 콕 집어 맡긴 일
  lounge(p, why) {
    const a = this.nook(), F = this.flood(Math.round(p.i), Math.round(p.j)); p.door = 0; if (!a) { const h = this.house(); if (why !== 'rain' || !h || !this.goIn(p, h, F)) return false; p.st = 'lounge'; p.t = 0; p.mat = 0; return true; }
    const S = PLACES[this.people.indexOf(p) % PLACES.length], to = [a.i + S[0], a.j + S[1]]; if (Math.round(p.i) === to[0] && Math.round(p.j) === to[1]) p.path = [to]; else { let b = null, bd = 1e8; for (const [i, j] of this.sides(a)) { if (i < 0 || j < 0 || i >= N || j >= N || this.blocked(i, j)) continue; const d = F.D[i * N + j] + Math.hypot(i - to[0], j - to[1]) * 30; if (d < bd) { bd = d; b = [i, j]; } } if (!b) return false; p.path = [...this.pathTo(F, ...b), to]; p.squeeze = true; }
    p.st = 'lounge'; p.t = 0; p.mat = a.id; return true;
  },
  stepLounge(p, dt) {
    const a = p.mat && this.nook(); if (p.door && !p.inside) p.inside = true; if (a) { this.face(p, a.i + 1, a.j + 1); p.front = true; } p.wait -= dt; if (p.wait > 0) return; p.wait = .8 + this.R() * .4;
    const up = () => { p.inside = false; p.door = 0; p.mat = 0; this.free(p); }; if (!this.lull(p) || p.mat && !a || !p.mat && this.nook() || p.want || this.jobsFor(p).some(j => this.duty(p, j))) up();
  },
  // 앉아 있는 모습: cook 부치기, drink 마시기, toast 건배, eat 먹기, nap 낮잠, look 비 구경
  ease(p) {
    const q = this.treat, a = q && q.day === this.day && q.t >= 0, k = this.people.indexOf(p); if (a) { const L = q.kind === 'jeon' ? JEON : PUNCH; if (q.t < L.eat) return k === q.cook ? 'cook' : 'look'; if (q.t < L.eat + 2.6 && q.sip) return 'toast'; if (q.t < L.end) return (Math.floor(q.t / 2.3) + k) % 3 === 0 && q.sip ? 'drink' : 'eat'; }
    return this.siesta() ? 'nap' : this.hour > 15 && k % 2 ? 'nap' : 'look';
  },
  lounging(p) { if (p.moving) return p.mat ? '원두막으로 가요' : '비 피해 들어가요'; const q = this.treat || {}; if (!p.mat && !(q.home && q.day === this.day && q.t >= 0)) return this.rough() ? '집에서 빗소리 듣기' : '집에서 비 구경'; return { cook: q.kind === 'jeon' ? '파전 부치기' : '화채 담기', drink: q.sip ? `${DISH[q.sip]} 한 모금` : '', toast: '다 같이 건배', eat: q.kind === 'jeon' ? '파전 먹기' : q.kind === 'punch' ? '열매 화채 먹기' : '새참 먹기', nap: '원두막에서 낮잠', look: this.resting() ? '비 구경' : '그늘에서 쉬기' }[this.ease(p)]; },
  // 상에 올릴 것을 정해요. 밀가루가 없으면 있는 것으로 먹어요
  plan3(kind) {
    const n = this.people.length, L = this.pantry(), need = [], add = (k, m, s) => need.push({ k, n: m, ...(s ? { s } : {}) }), sip = kind === 'punch' ? '' : ['mak', 'beer', 'gjuice', 'juice'].find(k => (this.res[k] || 0) >= n) || ''; let sea = '';
    if (kind === 'jeon' && this.res.flour < 4) kind = 'snack'; if (kind === 'jeon') { add('flour', 4); if (this.res.crab >= 5) { add('crab', 2); sea = 'crab'; } else if (this.res.clam >= 5) { add('clam', 2); sea = 'clam'; } else if (L.fish >= 4) { add('food', 2, 'fish'); sea = 'fish'; } if (this.res.egg >= 2) add('egg', 2); } else { const s = L.berry >= n ? 'berry' : L.carrot >= n ? 'carrot' : ''; if (!s || this.res.food < n * 4) return null; if (kind === 'punch' && s !== 'berry') kind = 'snack'; add('food', n, s); } if (sip) add(sip, n);
    return { day: this.day, kind, need, sip, sea, t: -1, wait: 0, cook: Math.max(0, this.people.findIndex(p => p.name === '순이')) };
  },
  serveNext() { const q = this.treat; return q && q.day === this.day && q.t === -1 && !q.home && this.arbor() && !this.night ? q.need.find(x => !x.by) || null : null; },
  fetchTreat(p) { const x = this.serveNext(), ok = x && (x.s ? this.pantry()[x.s] : this.res[x.k] || 0) >= x.n; if (x) x.by = p.id; if (ok) { this.res[x.k] -= x.n; if (x.s) this.larder[x.s] -= x.n; p.carry = { k: x.k, n: x.n, r: 'treat', to: 'stove', ...(x.s ? { s: x.s } : {}) }; } else if (x) x.in = true; this.free(p); p.wait = .05; },
  serve(p, o) { const c = p.carry, x = c && this.treat && this.treat.need.find(x => x.k === c.k && !x.in); p.carry = null; if (x) { x.in = true; this.ev('serve', { p, o, k: c.k }); } this.free(p); p.wait = .05; },
  stepRest(dt) {
    const home = this.resting() && this.rough(), a = home ? this.house() : this.arbor(), h = this.hour, rain = this.resting(), hot = this.siesta(), K = RAINS[this.rainKind()]; if (K && K.bolt && this.rain() > .6 && (this.boltT = (this.boltT === undefined ? 4 : this.boltT) - dt) <= 0) { const r = h3(this.day, Math.floor(this.t), 5); this.boltT = K.bolt * (.6 + r * .9); this.ev('bolt', { k: h3(this.day, Math.floor(this.t), 9), far: h3(this.day, Math.floor(this.t), 13) }); } if (this.wasWet !== undefined && this.wasWet !== (this.rain() > .5)) this.ev(this.wasWet ? 'clear' : 'rain'); this.wasWet = this.rain() > .5;
    if (!this.night && h > 16 && h < 18.5 && this.gray !== this.day && this.wet(this.day + 1)) { this.gray = this.day; this.ev('gray'); }
    if (!this.night && a && (rain && h > 10.2 && h < 14 || hot && h < 14.2) && (!this.treat || this.treat.day !== this.day) && this.people.filter(p => p.st === 'lounge' && !p.moving).length > 1) { this.treat = this.plan3(rain ? 'jeon' : 'punch') || { day: this.day, kind: 'none', need: [], t: -2 }; if (home) { const q = this.treat; q.home = true; for (const x of q.need) { x.in = true; x.by = -1; this.res[x.k] -= x.n; if (x.s) this.larder[x.s] -= x.n; } } this.wake(); }        // 집 안에는 부엌이 있어서 바로 차려요
    const q = this.treat; if (q && q.day === this.day && a && !!q.home === home) {
      if (q.t === -1) { q.wait += dt; const on = this.people.filter(p => p.st === 'lounge' && !p.moving).length; if (q.need.every(x => x.in) && (on === this.people.length || q.wait > 14) && on > 1 || q.wait > 40) { q.t = 0; this.ev('treat3', { o: a, kind: q.kind }); } }
      else if (q.t >= 0) { const L = q.kind === 'jeon' ? JEON : PUNCH, was = q.t; q.t += dt; const hit = (x, k) => { if (was < x && q.t >= x) this.ev('jeon', { o: a, k }); }; if (q.kind === 'jeon') for (let n = 0; n < JEON.pans; n++) { hit(n * PAN + .4, 'pour'); hit(n * PAN + 5, 'flip'); hit((n + 1) * PAN - .5, 'plate'); } hit(L.eat + .8, 'toast'); if (was < L.end && q.t >= L.end) { q.t = -2; for (const p of this.people) p.fed = true; if (q.kind === 'jeon') this.stat.jeon = (this.stat.jeon || 0) + 1; this.ev('treated', { o: a }); } if (this.night) q.t = -2; }
    }
    // 바닷가 먹을거리: 게와 조개, 낙지가 모래밭에 나와요. 잡으면 한참 뒤에 다른 데서 나와요
    if (this.later() && !this.night) { const T = this.seaT = this.seaT || { crab: this.crabT || 0 }; for (const kind in SHORE) if (this.t >= (T[kind] || 0)) { T[kind] = this.t + SHORE[kind].every; this.wash(kind); } }
  },
  wash(kind) {
    const S = SHORE[kind], out = this.obj.filter(o => SHORE[o.kind]); const near = this.obj.filter(o => !LOOSE.has(o.kind) && BUILD[o.kind]); if (out.filter(o => o.kind === kind).length >= S.max) return; const [ci, cj] = this.home(), L = [];
    for (let i = 1; i < HOME; i++) for (let j = 1; j < HOME; j++) if (this.map[i][j] === SAND && !this.at(i, j) && four(i, j).some(([a, b]) => this.map[a] && this.map[a][b] === WATER) && !near.some(o => Math.abs(o.i + (o.w - 1) / 2 - i) < 2.2 && Math.abs(o.j + (o.w - 1) / 2 - j) < 2.2) && !out.some(o => Math.hypot(o.i - i, o.j - j) < (o.kind === kind ? S.gap : 2))) L.push([h3(i, j, Math.floor(this.t) + S.salt) * 14 + Math.hypot(i - ci, j - cj), i, j]);
    L.sort((x, y) => x[0] - y[0]); if (L.length) this.ev('shore', { o: this.add(kind, L[0][1], L[0][2]) });
  },
  wantSea(k) { return this.later() && !!this.house() && (this.res[k] || 0) + this.held(k) < (k === 'octo' ? 3 : this.people.length * 2); },
  // 해물탕 한 솥에 넣을 것: 있는 대로 골고루, 모자라면 많은 것을 더. 셋이 안 되면 끓이지 않아요
  stock() {
    const r = this.res, q = { crab: Math.min(r.crab, 2), clam: Math.min(r.clam, 4), octo: Math.min(r.octo, 1) }; for (const k of ['crab', 'octo']) while (q.crab + q.clam + q.octo < 3 && q[k] < r[k]) q[k]++;
    return q.crab + q.clam + q.octo < 3 ? null : q;
  },
  // 저마다 좋아하는 일: 맡긴 일이 없고 먹을 것이 넉넉한 늦은 오후에 한 번씩
  mayPlay(p, J) { return this.wintered() && this.hour >= 15.4 && this.hour < 17.8 && p.playDay !== this.day && !this.trip && this.isle(p) === 'home' && this.easy() && !J.some(j => j[0].mark || ['build', 'find', 'bunk', 'forge', 'grab-bunk', 'grab-ore', 'pull', 'reap', 'grab-feed'].includes(j[1])); },
  // 먹을 것과 잠잘 곳이 넉넉하고 할 일도 없으면, 아무 때나 좋아하는 일을 해요
  freeTime(p) { return this.wintered() && this.hour >= 8 && this.hour < 17.8 && !this.trip && this.isle(p) === 'home' && this.easy(); },
  play(p) {
    const first = p.playDay !== this.day; p.playDay = this.day; const k = LOVES[p.name] || 'sky'; let to = null, F = null, see = null; if (k === 'skip' || k === 'shell') { const b = this.beach(p); if (!b) return false; F = b[1]; to = [b[0][1], b[0][2]]; see = b[0][3]; }
    else { F = this.flood(Math.round(p.i), Math.round(p.j)); const h = this.home(), L = []; for (let i = h[0] - 9; i <= h[0] + 9; i++) for (let j = h[1] - 9; j <= h[1] + 9; j++) { const d = Math.hypot(i - h[0], j - h[1]), g = this.map[i] && this.map[i][j]; if (d < 2.5 || this.at(i, j) || g !== GRASS && g !== FLOWER || F.D[i * N + j] > 1e8 || this.people.some(q => q !== p && q.st === 'play' && Math.hypot(q.to3[0] - i, q.to3[1] - j) < 2)) continue; const tree = four(i, j).some(([a, b]) => (this.at(a, b) || {}).kind === 'tree'); L.push([Math.abs(d - (k === 'carve' ? 3 : 6)) + (g === FLOWER ? -2 : 0) + (k === 'flute' && tree ? -4 : 0) + h3(i, j, this.day) * 3, i, j]); } L.sort((a, b) => a[0] - b[0]); if (!L.length) return false; to = [L[0][1], L[0][2]]; }
    p.path = this.pathTo(F, ...to); p.st = 'play'; p.hob = k; p.to3 = to; p.see = see; p.t = 0; p.hit3 = 0; if (first) this.ev('play', { p, k }); return true;
  },
  stepPlay(p) { if (p.hit3 === 0) { p.hit3 = 1; p.t = 0; } if (p.see) this.face(p, ...p.see); else p.front = true; if (p.t > HOBBY[p.hob].sec || this.hour > 18.6) return this.free(p); const n = Math.floor(p.t / 2.6) + 1; if (n > p.hit3) { p.hit3 = n; this.ev('hob', { p, k: p.hob, see: p.see }); } },
};
for (const k in REST) Object.defineProperty(Sim.prototype, k, { value: REST[k], writable: true, configurable: true });
root.SEA = { Sim, SHORE, RAINS, HOBBY, JEON, PUNCH, PAN, ISLE_AT: FAR, toolOf, givesOf, open, isleAt, ISLES, CHAPTERS, HOME, REED, BROOK, N, GATHER, BUILD, FOLK, GOALS, PREF, WATER, GRASS, FLOWER, SAND, DIRT, TILL, GROW, EAT, LUG, BUNKS, SHIP, isShip, PUSH, GEAR, SMITH, RECIPE, STEPS, BAKE, CASKS, NIGHTS, FLOCK, FOWL, EWES, LEA, FERRY, FLEECE, DISH, HERD, HABIT, HABITS, KIN, CROP, toward: to => to === 'sea' ? '먼바다로' : ISLES[to] + '으로', growOf, isPlot, TROUGH, SELL, BUY, ONCE, VALUE, LOAD, FAR, SEASON, SLEN, DAY_SEC, NIGHT_SEC, clamp };
if (typeof module !== 'undefined') module.exports = root.SEA;
})(typeof window !== 'undefined' ? window : globalThis);
