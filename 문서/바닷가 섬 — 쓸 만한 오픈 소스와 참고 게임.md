# 바닷가 섬 — 쓸 만한 오픈 소스와 참고 게임

Dec 10, 2026 · @hello world

## 요약

게임에 바로 넣을 것은 [pixelfx](https://github.com/patch-gg/pixelfx)(그림 효과)와 [plinkfx](https://github.com/maximilianfeix/plinkfx)(효과음) 두 가지다. 둘 다 코드만 게임 파일에 복사하면 되고, 인터넷 연결 없이 돌아간다.

- **pixelfx:** 픽셀아트 시각 효과 244개, MIT 라이선스. 이미지 파일 없이 코드로 캔버스에 그린다. 모닥불 네 단계, 비, 물보라, 줍기 반짝임에 쓴다.
- **plinkfx:** 코드로 만드는 게임 효과음 160여 개. 소리는 CC0, 코드는 MIT. 도끼질, 줍기, 발소리, 문, 단계 완료 소리에 쓴다.
- 배경 소리(파도, 바람, 새)와 오르골 음악은 지금처럼 직접 만든 것을 유지한다.
- 첫 작업으로 **모닥불 네 단계와 비 효과**를 pixelfx로 바꾸는 것을 추천한다.
- 외부 주소에서 스크립트를 불러오는 방식(esm.sh)은 공개 페이지에서 막혀 있으므로 쓰지 않는다.

## 시나리오 참고용 게임

세 게임은 코드를 가져다 쓰기보다 기획 아이디어를 얻는 용도다.

| 게임 | 내용 | 바닷가 섬에 가져올 아이디어 |
| --- | --- | --- |
| [Schiffbruch](https://www.github.com/guckstift/schiffbruch) | 외딴 섬에 표류해 물과 먹을 것을 찾고, 쉼터를 짓고, 구조선에 신호를 보내는 생존 게임. C++ 원작을 JavaScript(Canvas 2D, WebAudio)로 옮겼고 저장은 브라우저에 한다. | 봉화를 올려 배를 부르는 "구조 신호" 엔딩 |
| [Craftlander](https://www.moddb.com/games/craftlander) | 섬으로 항해하고, 자원을 모으고, 배를 고쳐 다른 섬으로 가는 반복 구조. 코드 전체가 MIT. | 섬마다 다른 자원과 배 수리로 다음 섬을 여는 흐름 (배 만들기 설계 때) |
| [Idle Island](https://sessokosga.itch.io/idle-island/devlog/897247/version-v01) | 섬을 관리하는 방치형 생존 게임. 주민에게 나무·돌 모으기, 집 짓기를 맡긴다. | 보고만 있어도 되는 자동 모드 다듬기 |

## 그림 자료 (CC0)

개간·밭·농장 작업에 쓸 후보는 pixel32의 밭과 오두막 타일이다. 도트 그림체라 지금 스프라이트와 가장 잘 어울린다.

| 자료 | 내용 | 맞는 정도 |
| --- | --- | --- |
| [Pixel farm and shack](https://opengameart.org/content/pixel-farm-and-shack) (pixel32) | 농사용 아이소메트릭 도트 타일: 작물, 밭 타일, 오두막. 출처 표시는 선택. | 높음: 농장 작업 때 사용 |
| [Isometric Miniature Farm](https://opengameart.org/node/142159) (Kenney) | 농장용 아이소메트릭·탑다운 타일과 소품 60개. | 낮음: 매끈한 미니어처 그림체라 도트와 섞으면 티가 남 |

## 음악 (CC0)

배경음악은 지금의 오르골 음악을 유지하고, 들어 보고 정말 마음에 드는 한 곡만 더한다. 지금 음악은 코드로 만들어 용량이 거의 0이지만, 음악 파일은 게임 용량을 크게 늘린다.

- [Buzzy Bits](https://dylanntaylor.itch.io/buzzy-bits) (Dylann Taylor): 아늑한 게임, 픽셀아트, 정원·생물 키우기 게임용 반복 음악. CC0이고 AI를 쓰지 않았다.
- [CC0 Calm / Relaxing Music](https://opengameart.org/node/73274): 차분하고 편안한 분위기의 CC0 음악 모음.

## 검토했지만 지금은 안 맞는 것

세 도구 모두 좋은 도구지만 지금 방향(2D 도트, 브라우저 하나로 도는 게임)과 맞지 않는다.

| 도구 | 내용 | 안 맞는 이유 | 쓸 수 있는 경우 |
| --- | --- | --- | --- |
| [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | AI 이미지 확대 | 픽셀 경계를 부드럽게 만들어 도트 느낌이 뭉개진다. 파이썬과 AI 모델이 필요해 브라우저에서 못 돌린다. | 인트로·홍보용 사진이나 손그림을 키울 때 |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | 내 컴퓨터에서 그림 AI 돌리기 (GPL-3.0, 모델 라이선스는 따로) | AI 픽셀아트는 픽셀 크기와 색이 들쭉날쭉해 손으로 다시 찍어야 한다. 좋은 그래픽카드가 필요하다. | 인트로·홍보 그림, 새 캐릭터 밑그림 |
| [three.js](https://github.com/mrdoob/three.js) | 브라우저 3D (MIT) | 지금 게임은 2D 도트를 비스듬히 쌓은 방식이라 사실상 새로 만들어야 한다. | 3D판을 따로 만들거나 항해 장면 같은 별도 화면 |

## 우선순위

| 순위 | 자료 | 쓰임 | 시점 |
| --- | --- | --- | --- |
| 1 | pixelfx | 불·비·물 효과 | 바로 |
| 1 | plinkfx | 효과음 | 바로 |
| 2 | Pixel farm and shack | 개간·밭 그림 | 농장 작업 때 |
| 3 | Craftlander | 배·다른 섬 설계 참고 | 배 작업 때 |
| 3 | Schiffbruch | 구조 신호 엔딩 아이디어 | 엔딩 작업 때 |
| 선택 | Buzzy Bits 등 | 배경음악 후보 | 들어 본 뒤 |

## 출처

- [plinkfx](https://github.com/maximilianfeix/plinkfx) (2026-11-12 저장본 기준. 페이지 안에서도 소리 개수와 재생기 크기 표기가 서로 다름)
- [pixelfx](https://github.com/patch-gg/pixelfx) (2026-11-04 저장본 기준)
- [Schiffbruch](https://www.github.com/guckstift/schiffbruch)
- [Craftlander](https://www.moddb.com/games/craftlander)
- [Idle Island](https://sessokosga.itch.io/idle-island/devlog/897247/version-v01)
- [Pixel farm and shack](https://opengameart.org/content/pixel-farm-and-shack)
- [Isometric Miniature Farm](https://opengameart.org/node/142159)
- [Buzzy Bits](https://dylanntaylor.itch.io/buzzy-bits)
- [CC0 Calm / Relaxing Music](https://opengameart.org/node/73274)
