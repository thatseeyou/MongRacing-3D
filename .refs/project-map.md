# Project Map
_갱신: 2026-11-07_

## 한 줄 개요
夢 Racing 3D. 2D 원작의 권위 서버·공유 계약을 그대로 두고 Three.js 풀스크린 클라이언트를 얹은 8인 웹 레이싱. 실행법은 루트 README.

## 원본
| 경로 | 무엇의 원본 |
| --- | --- |
| `README.md` | 실행·조작·검증 명령 |
| `docs/config/*.json` | 밸런스·코스 수치 단일 원본 (서버·클라이언트 공용) |
| `packages/shared/src/` | 통신 스키마·설정 로더·코스 수식(곡률 포함)·횡이동·주행 물리(`driving.ts`: 엔진 속도·가장자리 감속·원심력·점프 판정) |

## 파일 인덱스
| 경로 | 역할 | 이럴 때 읽기 |
| --- | --- | --- |
| `apps/server/src/` | 권위 서버(방·경주·아이템). 경주 tick의 주행은 `races/handling.ts`(점프·엔진·원심력), 슬립스트림은 `races/slipstream.ts` | 규칙·프로토콜 수정 시 |
| `apps/web/src/net/`, `input/` | WS 세션·시계, 키 입력 (원작 재사용) | 연결·입력 수정 시 |
| `apps/web/src/game/` | `frame.ts` HUD 샘플, `prediction`·`interpolation`, `visuals.ts` 세션→렌더 어댑터, `runtime.ts` 루프 | 게임 상태가 화면에 가는 경로 수정 시 |
| `apps/web/src/render/` | `dream-scene.ts` 조립 파사드, `space.ts` (s,d)→3D 좌표·시각 고저, `theme.ts` 구간 팔레트, `post.ts` 후처리, `camera-rig.ts` | 3D 표현 수정 시 |
| `apps/web/src/render/world/` | 하늘·구름바다·산·도로(`sweep.ts`)·풍경 인스턴싱·게이트·장애물·랜드마크·부유물 | 배경·코스 미술 수정 시 |
| `apps/web/src/render/racers/` | 절차적 탈것·탑승자(`rig-parts`), 이름표, 효과 오라, 액터 수명 | 탈것·레이서 표현 수정 시 |
| `apps/web/src/render/fx/` | 파티클·충격파·트레일, `hazards.ts` 먹물/도깨비불, `effects.ts` 이벤트→연출 | 아이템·피격 연출 수정 시 |
| `apps/web/src/app/`, `styles/` | React UI(홈·대기실·결과·HUD·미니맵), CSS | 화면 UI 수정 시 |
| `apps/web/src/audio/` | WebAudio 합성 효과음·음악·엔진음 | 소리 수정 시 |
| `apps/server/test/`, `packages/shared/tests/` | 원작 단위·통합 테스트 | 회귀 확인 시 |

## 알아둘 점
- 표시 흐름: 서버 snapshot → `net/session.ts` → `game/frame.ts`(예측·보간) → `game/visuals.ts`(`RacerVisual`/`VisualFrame`) → `render/dream-scene.ts`. render 계층은 세션을 모르고 `render/types.ts` 인터페이스만 받는다.
- 이벤트 흐름: `Session.subscribeEffects` → `DreamScene.event`(파티클·카메라 킥) / `audio.event`.
- 서버는 플레이어별 엔진 속도를 비공개로 들고 `vS`(실제 속도)만 노출한다. 클라이언트는 s를 `vS`로 외삽하고 횡이동만 예측한다(원심력·공중 포함).
- 3D 좌표는 공유 x를 반전해 +d가 화면 오른쪽에 오게 한다(`space.ts`). 고저는 시각 전용이며 판정에 쓰지 않는다.
- `ASSET_MANIFEST_HASH`는 3D 전용 값(`asset-version.json`)이다. 2D 서버와 섞어 쓰면 로딩이 VERSION_MISMATCH로 거부된다.
