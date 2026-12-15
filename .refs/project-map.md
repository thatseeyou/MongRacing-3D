# Project Map
_갱신: 2026-12-15 (Northflank·Render 단일 포트 배포)_

## 한 줄 개요
夢 Racing 3D. 2D 원작의 권위 서버·공유 계약을 그대로 두고 Three.js 풀스크린 클라이언트를 얹은 8인 웹 레이싱. 실행법은 루트 README.

## 원본
| 경로 | 무엇의 원본 |
| --- | --- |
| `README.md` | 실행·조작·검증 명령 |
| `docs/deployment.md`, `Dockerfile`, `.dockerignore`, `render.yaml` | Northflank·Render 배포 절차와 인증, 공용 컨테이너 빌드, Render Blueprint |
| `docs/config/balance.v1.json`, `docs/config/courses/<courseId>.v1.json` | 밸런스·코스별 수치 단일 원본 (서버·클라이언트 공용). 코스 추가 시 `primitives.ts`의 `CourseIdSchema`와 `config.ts`의 `COURSES`에도 등록 |
| `packages/shared/src/` | 통신 스키마·설정 로더·코스 수식(곡률 포함)·`courses.ts` `getCourse(id)`(설정+샘플러+게이트 묶음)·횡이동·주행 물리(`driving.ts`: 엔진 속도·가장자리 감속·원심력·점프 판정) |

## 파일 인덱스
| 경로 | 역할 | 이럴 때 읽기 |
| --- | --- | --- |
| `apps/server/src/` | 권위 서버(방·경주·아이템). 경주 tick의 주행은 `Race`가 생성 시 받은 `Course`를 하위로 넘긴다. `races/handling.ts`(점프·엔진·원심력), 슬립스트림은 `races/slipstream.ts` | 규칙·프로토콜 수정 시 |
| `apps/web/src/net/`, `input/` | WS 세션·시계, 키 입력 (원작 재사용) | 연결·입력 수정 시 |
| `apps/web/src/game/` | `frame.ts` HUD 샘플, `prediction`·`interpolation`, `visuals.ts` 세션→렌더 어댑터, `runtime.ts` 루프 | 게임 상태가 화면에 가는 경로 수정 시 |
| `apps/web/src/render/` | `dream-scene.ts` 조립 파사드(`setCourse`), `space.ts` 코스별 `CourseSpace`((s,d)→3D 좌표), `elevation.ts` 구간 테마별 시각 고저, `theme.ts` 구간 팔레트, `post.ts` 후처리, `camera-rig.ts` | 3D 표현 수정 시 |
| `apps/web/src/render/realistic-assets.ts`, `apps/web/public/realistic/` | 실사 모드에서 로드하는 파노라마·표면 텍스처. 출처는 README. `film.ts`는 카메라 이동과 깊이를 반영한 후처리 | 실사 화면 조정 시 |
| `apps/web/src/render/world/` | 하늘·구름바다·부유물(코스 무관) + `course-set.ts`가 묶는 코스 의존 부품: 산·도로와 밑면 암반(`track.ts`·`sweep.ts`)·풍경 인스턴싱(`scenery.ts`)·게이트(`gates.ts`, 표식 `scroll.ts`)·장애물(배치 `obstacles.ts`, 모델 `obstacle-models.ts`)·랜드마크(`landmarks.ts`가 `portal.ts`·`lake.ts`·`bridge.ts` 조립). 형상 헬퍼는 `solids.ts`(lathe·튜브·바위·면 채색) | 배경·코스 미술 수정 시 |
| `apps/web/src/render/world/props/` | 인스턴싱되는 소품 모델, 종류별 파일: 집·등롱(`lantern.ts`, 종이등은 일주문·정자와 공유)·정자·섬·일주문(`arch.ts`)·구름·활엽수(`broadleaf.ts`)·대나무, 공용 기와지붕 `roof.ts`. 모두 `detailed` 플래그로 낮음 품질용 가벼운 형상을 낸다 | 소품 모양 수정·추가 시 |
| `apps/web/src/render/racers/` | 절차적 탈것(등록·조립 `vehicle-models`, 종류별 빌더 `vehicles/<id>.ts`, 가마꾼 `vehicles/porter`, 기와지붕 `vehicles/roof`)·바퀴(`wheels`)·탑승 자세(`rider`)·인물 부품(`figure`: 얼굴·몸통·손·신발)·캐릭터별 의상(`wardrobe`)과 머리 장식(`headdress`·`hair`, 명단·배색은 `apps/web/src/characters.ts`)·형상 헬퍼(`shapes`: lathe·주름·압출·튜브)·재질과 배칭(`rig-parts`), 이름표, 효과 오라, 액터 수명 | 탈것·레이서 표현 수정 시 |
| `apps/web/src/render/fx/` | 파티클·충격파·트레일, `hazards.ts` 먹물/도깨비불, `effects.ts` 이벤트→연출 | 아이템·피격 연출 수정 시 |
| `apps/web/src/app/`, `styles/` | React UI(홈·대기실·결과·HUD·미니맵), `courses.tsx` 코스 문구·구간 이름·코스 선택기, CSS | 화면 UI 수정 시 |
| `apps/web/src/audio/` | WebAudio 합성 효과음·음악·탈것별 주행음(`vehicle-sounds.ts`, 재생은 `drive.ts`) | 소리 수정 시 |
| `apps/server/test/`, `packages/shared/tests/`, `apps/web/test/` | 서버·공유 계약과 3D 모델 테스트 | 회귀 확인 시 |

## 알아둘 점
- 배포 진입점: `pnpm build` → Vite 웹 빌드와 esbuild 서버 번들 → 루트 `pnpm start` 또는 컨테이너에서 `main.mjs --web`. `apps/server/src/http/web.ts`가 정적 파일과 초대 URL을 처리하고 API와 WebSocket이 같은 포트를 쓴다. 허용 도메인은 `origins.ts`에서 결정한다. 개발 모드는 기존 Vite 프록시를 사용한다.
- 표시 흐름: 서버 snapshot → `net/session.ts` → `game/frame.ts`(예측·보간) → `game/visuals.ts`(`RacerVisual`/`VisualFrame`) → `render/dream-scene.ts`. render 계층은 세션을 모르고 `render/types.ts` 인터페이스만 받는다.
- 실사 전환: `app/RealisticToggle.tsx` → `settings/preferences.ts` → `game/runtime.ts` → `DreamScene.setRealism`. 코스의 `world/valley.ts`와 `world/props/woodland.ts`, 탈것의 `racers/realistic-rig.ts`와 `racers/vehicles/roadster.ts`가 실사 표현을 담당한다.
- 이벤트 흐름: `Session.subscribeEffects` → `DreamScene.event`(파티클·카메라 킥) / `audio.event`.
- 서버는 플레이어별 엔진 속도를 비공개로 들고 `vS`(실제 속도)만 노출한다. 클라이언트는 s를 `vS`로 외삽하고 횡이동만 예측한다(원심력·공중 포함).
- 코스 선택: 방장이 대기실에서 `room.course` → `RoomState.courseId` → 클라이언트는 이 값으로 `getCourse`/`DreamScene.setCourse`. 방이 없을 때(홈) 배경은 `COURSE_IDS[0]`.
- 구간 id(`village`, `maple-pass` 등)는 팔레트(`theme.ts`)·생태(`scenery.ts`)·부유물(`motes.ts`)·고저(`elevation.ts`)·이름(`courses.tsx`)의 키다. 새 구간 id는 이 다섯 곳에 모두 있어야 한다.
- 3D 좌표는 공유 x를 반전해 +d가 화면 오른쪽에 오게 한다(`space.ts`). 고저는 시각 전용이며 판정에 쓰지 않는다.
- `ASSET_MANIFEST_HASH`는 3D 전용 값(`asset-version.json`)이다. 2D 서버와 섞어 쓰면 로딩이 VERSION_MISMATCH로 거부된다.
