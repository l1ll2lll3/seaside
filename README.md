# 바닷가 섬

무인도에 떠밀려 온 한 사람이 나무를 베고 오두막을 지어 첫 밤을 버티고, 주민을 불러 마을을 일구는 픽셀 아트 생존·마을 게임이에요. 전쟁은 없어요. 첫 겨울을 버티면 봄이 오고, 그 뒤엔 여럿이 함께 풍차·항구·배를 지어 이웃 섬을 다니며 지도 조각을 모으고, 마지막 섬에 큰 등대를 밝히면 끝이에요.

**▶ 바로 하기: https://l1ll2lll3.github.io/seaside/**

(Claude 공개 페이지에서도 할 수 있어요: https://claude.ai/artifact/Boaw6MkNrheNHBtMq5CLi6)

휴대폰과 컴퓨터 브라우저 모두에서 돌아가요. 설치는 필요 없어요.

새 판과 3D 판은 휴대폰에 앱으로 설치할 수도 있어요. 크롬 메뉴에서 「홈 화면에 추가」를 누르고 「설치」를 골라요. 한 번 켠 뒤에는 인터넷이 없어도 열려요(`new/src/app.js`, `new/src/offline.js`).

| | |
| --- | --- |
| ![항구와 배](screenshots/harbor.png) | ![밤의 풍차와 전등](screenshots/windmill-night.png) |
| ![짓기 메뉴](screenshots/build-menu.png) | ![불 켠 큰 등대](screenshots/lighthouse.png) |

![유니티로 그린 3D 판](screenshots/3d.png)

## 무엇을 하나요

- **살아남기**: 나무 베기, 장작 패기, 모닥불, 낚시, 오두막에서 자기. 배고픔·목마름·기력을 챙겨요.
- **살림 늘리기**: 작업대에서 곡괭이·괭이·그물을 만들고, 돌과 금을 캐고, 밭에 당근을 키워요. 벤 숲의 그루터기 자리도 밭이 되고, 돌보지 않은 빈 밭은 다시 풀밭으로 돌아가요.
- **마을**: 주민을 불러 나무하기·낚시·농사·요리·사냥 같은 일을 맡기고, 식탁에 모여 같이 밥을 먹어요. 울타리로 늑대와 멧돼지를 막고, 닭장과 양어장도 지어요.
- **첫 겨울**: 가을 사흘 동안 식량과 장작을 모으고, 눈 내리는 닷새를 버티면 봄이에요.
- **큰 공사와 바다**: 풍차(빵과 전등), 항구, 배는 여럿이 동시에 망치질해야 지어져요. 배로 다른 섬과 물건을 바꾸고, 이웃 섬을 탐험해 지도 조각을 모아 큰 등대를 밝혀요.

자세한 규칙과 숫자는 [게임 백과](docs/game-guide.md)에 있어요. 게임 안의 📖 도감에서도 볼 수 있어요.

## 폴더

| 폴더 | 들어 있는 것 |
| --- | --- |
| `play/index.html` | 지금 판 게임. 파일 하나에 그림·소리·코드가 다 들어 있어요 |
| `play/tools/` | 일하는 동작 그림과 바다 타일을 Aseprite로 그리는 도구 |
| `play/CHANGES.md` | 풍차·항구·배, 섬 탐험, 등대 작업 메모 |
| `new/` | [Phaser](https://phaser.io) 4로 새로 만드는 중인 판. `new/index.html`을 열면 돼요. `src/sim.js`가 규칙, `src/view.js`가 화면, `src/ground.js`가 땅과 바다, `src/season.js`가 단풍과 눈, `src/ui.js`가 버튼과 안내, `src/auto.js`가 자동, `src/sound.js`와 `src/music.js`가 소리와 음악이에요. 오두막 안의 저녁은 `src/evening.js`가 누가 언제 무엇을 하는지 정하고 `src/room.js`가 그려요. [해 보기](https://l1ll2lll3.github.io/seaside/new/). 지금은 6장 「첫 겨울」까지예요(다리, 뗏목, 갈대섬·장터섬·바위섬, 한집에 들이는 2층 침대와 오두막 안의 저녁, 대장간과 계란 후라이, 치킨과 맥주, 포도밭, 바닷가와 먼바다 낚시, 그물, 쇠못으로 짓는 나룻배와 돛을 단 요트, 다 같이 가는 뱃놀이, 풍차 방아와 전등, 밀가루로 빵을 굽는 화덕과 하룻밤 익히는 양조장, 갈대섬에 풀어 키우는 염소와 치즈방, 양 목장과 이불을 뜨는 물레방, 이름과 버릇이 있는 짐승들, 창고의 쥐와 고양이(가까이서 보는 그림은 `src/craft.js`), 닭과 염소, 당근 주스, 사흘씩 도는 네 계절). 자연물과 건물 그림은 `tools/draw_art.py`가 그려요. 규칙 시험은 `node new/tools/test_sim.js`(나눠 돌리려면 `1/6`부터 `6/6`까지 붙여요) |
| `3d/` | 유니티로 그린 3D 판. [해 보기](https://l1ll2lll3.github.io/seaside/3d/). 이야기, 규칙, 단추는 `new/`의 파일을 그대로 읽어 쓰고 화면만 달라요. 그래서 `new/src/sim.js`나 `ui.js`를 고치면 3D 판에도 함께 들어가요. `src/feed.js`가 규칙의 모습을 유니티에 보내고, `src/view3d.js`가 카메라와 손이에요. 저장은 따로이고, 처음 열 때 새 판의 마을을 복사해 와요. `build/`와 `src/art.js`는 유니티가 만든 파일이에요 |
| `unity/` | 3D 판을 만드는 유니티 6000.6.1 프로젝트. 모형은 모두 `Assets/Scripts/Models.cs`가 빚어요. 메뉴 「바닷가 섬」에서 장면 차리기, 웹 판 만들기(`3d/build/`로 들어가요), 단추 그림 굽기, 앱 그림 굽기(`3d/icon/`)를 해요. 플레이를 누르면 node로 같은 규칙을 돌려서 마을이 저절로 살아요 |
| `learn/` | 자바스크립트 첫 줄부터 유니티까지 직접 고치고 실행하며 배우는 수업 39개. [배우러 가기](https://l1ll2lll3.github.io/seaside/learn/). 글은 `text/*.md`에 있고 `node learn/build.mjs`가 `lessons.js`와 내려받을 묶음을 만들어요. `course.js`가 화면, `lab.js`가 코드 실행과 채점, `unity/`가 수업에 쓰는 C#이에요. `testing.html`은 예전 자료(원래 게임으로 배우는 테스트), `original.html`은 개선 전 원본 게임이에요 |
| `docs/` | 게임 백과, 기획안, 베타 테스트 기록, 참고한 오픈 소스 |
| `screenshots/` | 이 소개 글의 화면 |

## 내 컴퓨터에서 하기

`play/index.html`을 브라우저로 열면 바로 돼요. 인터넷이 없어도 돌아가요.

- `?gfx=old`를 붙이면 예전 그림으로, `?sfx=old`를 붙이면 예전 효과음으로 해 볼 수 있어요.
- 저장은 브라우저(localStorage)에 돼요.

## 그림 다시 만들기

주인공·주민의 일하는 동작(도끼질, 곡괭이질, 괭이질, 낚시, 톱질, 장작 패기, 망치질, 포도주 담그기)과 바다 타일은 [Aseprite](https://www.aseprite.org/) 스크립트로 그려요.

```sh
cd play/tools
python3 build.py            # 없는 그림만 그리고, 시트를 뽑아 게임 파일에 넣어요
python3 build.py --redraw   # poses.lua로 전부 다시 그려요 (손으로 고친 것은 사라져요)
```

`ase/<이름>.aseprite`를 Aseprite에서 손으로 고친 뒤 `python3 build.py`를 돌리면, 고친 그림이 게임에 들어가요. 풍차·배·등대 같은 건물 그림은 게임 파일 안에만 들어 있어요. 그린 도구는 이 저장소에 없어요.

## 라이선스

[MIT](LICENSE). 게임 안에 들어간 [pixelfx](https://github.com/patch-gg/pixelfx)(그림 효과)와 [plinkfx](https://github.com/maximilianfeix/plinkfx)(효과음, 소리는 CC0)도 각자 MIT 라이선스이고, 저작권 표시는 게임 파일 안에 남아 있어요. 자세한 내용은 [NOTICE](NOTICE)에 있어요.
