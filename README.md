# 夢 Racing 3D

꿈속의 세 갈래 길(청운길·죽림 고갯길·달빛 호숫길)을 최대 8명이 함께 달리는 풀스크린 3D 웹 파티 레이싱. 2D 원작(`../MongRacing`)의 권위 서버·공유 계약·게임 규칙을 그대로 쓰고, 클라이언트를 Three.js 3D로 새로 만들었다.

## 실행

Node.js 24.18.0, pnpm 11.12.0.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

[http://127.0.0.1:5273](http://127.0.0.1:5273)에 접속한다. Vite와 게임 서버는 `0.0.0.0`에서 listen하므로 같은 네트워크의 다른 PC는 `http://<이 PC의 LAN IP>:5273`으로 접속한다. `ALLOWED_ORIGINS`를 지정하지 않으면 서버가 이 PC의 LAN IPv4 주소들을 Origin 허용 목록에 자동으로 넣는다. Vite가 `/api`, `/ws`를 게임 서버 `127.0.0.1:3101`로 전달한다. 2D 원작(5173/3001)과 동시에 실행할 수 있도록 포트를 분리했다. 서버 포트를 바꾸면 `.env`(`.env.example` 참고)와 `API_PORT` 환경 변수를 함께 맞춘다.

방 만들기 → 초대 링크 복사 → 친구가 링크로 입장 → 각자 준비 완료 → 방장의 함께 출발. 혼자면 연습 시작.

## 인터넷 배포

[Northflank·Render 배포와 인증 안내](docs/deployment.md)를 참고한다. 두 플랫폼에서 같은 루트 `Dockerfile`로 빌드하고 Render에서는 `render.yaml`을 Blueprint로 사용할 수 있다. 각 서버는 방을 메모리에 보관하므로 같은 경주에 참여할 때는 같은 사이트의 초대 링크를 사용한다.

## 조작

| 키 | 동작 |
| --- | --- |
| ← → / A D | 조향 (전진은 자동 순항) |
| ↑ ↓ / W S | 가속 / 감속 (떼면 순항속도로 복귀) |
| Space | 점프 (장애물·먹물·다른 레이서를 넘음, 공중에서는 조향 불가) |
| B | 아이템 사용 |
| Esc | 설정 |
| M | 음소거 |

## 3D 표현

- 구름바다 위에 떠 있는 도로 리본, 시각 전용 고저(다리 아치·구름 정원 상승). 판정은 서버의 `(s, d)` 평면 그대로다.
- 청운길에는 수레 자국이 난 황톳길, 죽림 고갯길에는 자갈길, 달빛 호숫길에는 청회색 판석길이 이어진다.
- 구간별 팔레트(새벽 마을 → 분홍 꽃다리 → 안개 대나무숲 → 별·오로라 구름 정원)가 하늘·안개·조명·부유물에 연속 혼합된다.
- 블룸, 속도 방사 블러, 색수차, 비네트, 피격·획득 플래시 후처리.
- 절차적 10종 탈것과 탑승자, 순풍 트레일, 부적 보호막, 구름, 먹물 웅덩이 셰이더, 추적 도깨비불, 결승 포털과 불꽃놀이.
- 음원 파일 없이 WebAudio로 합성한 효과음·탈것 10종의 주행음·5음계 생성 음악.
- 설정의 그림 품질 "낮음"은 그림자를 끄고 풍경 밀도·파티클·해상도를 줄인다.

### 실사 3D

홈·대기실·주행 화면 상단의 **실사 3D** 버튼으로 전환한다. 기본값은 꺼짐이며 이 브라우저에 선택을 저장한다. 첫 전환 때 게임 서버에서 약 5 MiB의 시각 자료를 불러온다. 준비 중에 다시 누르면 전환을 취소할 수 있다.

- 자동차는 로드스터로 바뀌고 탑승자는 캐릭터별 의상 색에 맞춘 헬멧을 쓴다. 선택 메뉴의 썸네일은 캐릭터 식별을 위해 기본 모델을 유지한다.
- 세 코스 모두 산악 지대의 주간 조명을 쓰며 노면과 지형은 코스별로 달라진다. 판정·아이템·다른 참가자의 화면에는 영향을 주지 않는다.
- 설정의 **움직임 줄이기**로 실사 모드의 카메라 모션 블러를 끌 수 있다.

`apps/web/public/realistic/`의 자료는 [Poly Haven의 CC0 에셋](https://polyhaven.com/license)을 WebP로 변환한 것이다. 배경과 반사에는 [Alps Field](https://polyhaven.com/a/alps_field)를 사용한다. 노면은 [Gravel Road](https://polyhaven.com/a/gravel_road), [Stony Dirt Path](https://polyhaven.com/a/stony_dirt_path), [Stone Pavers](https://polyhaven.com/a/stone_pavers)를 사용한다. 길가와 나무에는 [Grass Path 2](https://polyhaven.com/a/grass_path_2), [Shrub 01](https://polyhaven.com/a/shrub_01), 목재에는 [Weathered Planks](https://polyhaven.com/a/weathered_planks)를 사용한다.

## 검증과 빌드

```bash
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test`는 다인 경주, 아이템, 재접속, 결승 판정, 배포 경로와 웹의 탈것 모델을 검증한다. `pnpm build`는 `apps/web/dist/`와 `apps/server/dist/main.mjs`를 생성한다. 이후 루트에서 `pnpm start`로 웹과 서버를 한 포트에 띄울 수 있다. 서버만 실행할 때는 `pnpm --filter @mong-racing/server start`를 사용한다.
