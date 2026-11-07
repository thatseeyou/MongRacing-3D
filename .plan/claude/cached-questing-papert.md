# 주행 깊이 추가: 가감속·원심력·슬립스트림·점프·가장자리 감속·커브 코스

## Context
현재 게임은 전진 속도가 상수(12 m/s)이고 조작은 좌우뿐이다. 판정은 평면 `(s, d)`에서만 일어나 코스 커브는 **시각 장식일 뿐 플레이에 영향이 없다**. 그래서 지루하다.
목표: ↑↓ 가감속, 커브 원심력(감속·라인 선택이 필요해짐), 슬립스트림, Space 점프로 장애물 넘기, 장애물·가장자리 감속을 넣고 코스를 커브 위주로 다시 짠다.

사용자 결정
- 운전 기술 = **원심력+감속**, **슬립스트림**
- ↑↓ = **자동 순항 + 가감속** (키 없으면 순항속도로 복귀)
- 아이템 사용 키 Space → **B** (Space는 점프)

가정 (명시)
- 권위 서버 구조 유지. 새 물리는 서버가 판정하고, 클라이언트는 기존처럼 횡이동만 예측한다(s는 서버 `vS` 외삽).
- 점프 중: 조향 불가(횡속도 유지), 장애물·먹물·다른 레이서 접촉 무시. 도깨비불(유도)은 맞는다.
- 출발 시 엔진 속도 = 순항속도(기존 테스트의 즉시 속도 가정 유지).
- 버전: `configVersion` → `balance-2.0.0`, `courseVersion` → `course-2.0.0`. 이관 코드 없음(최종 상태만).
- 오디오 신규 효과음은 범위 밖.

## 설계

### 1. 설정 `docs/config/balance.v1.json` + `packages/shared/src/config.ts` 스키마
- `movement`에 추가: `topSpeedRatio 1.5`, `brakeSpeedRatio 0.4`, `accelMps2 6`, `brakeMps2 14`, `coastMps2 3`, `driftScale 0.8`, `edgeZoneM 0.4`, `edgeSpeedRatio 0.55`, `edgeDecelMps2 14`. `baseSpeedMps`는 순항속도 의미로 유지.
  - 비율 기반이라 테스트의 `RaceRules.speedMps` 오버라이드(180, 240 등)에도 일관되게 스케일된다.
- 신규 `jump: { airTicks 18, cooldownTicks 30 }`, `slipstream: { rangeM 8, lateralM 1.2, chargeTicks 30, bonusRatio 0.2 }`.
- `damage.obstacleSpeedCut 0.45` (충돌 시 엔진 속도에 곱함, 다시 가속해야 함). 기존 slow/protect 유지.
- `race.hardLimitTicks` 5400 → 6300 (감속 구간 증가 보정).
- 수치는 초기값, 플레이테스트로 조정.

### 2. 공유 물리 `packages/shared/src/`
- `course.ts`: `CourseSampler.curvatureAt(s)` 추가 — 인접 heading 키의 기울기(rad/m). 선형 보간이라 구간별 상수.
- 신규 `driving.ts` (순수 함수, 서버·클라 공용):
  - `nextEngineSpeed(v, throttle, dt, cruise, cfg)` — ↑ top까지 accel, ↓ min까지 brake, 중립은 순항으로 복귀(아래면 accel, 위면 coast).
  - `applyEdge(v, d, width, dt, cruise, cfg)` — `|d| ≥ bound − edgeZoneM`이면 `edgeSpeedRatio·cruise`로 감속.
  - `driftVelocity(curvature, speed, cfg)` = `−curvature·speed²·driftScale` (heading 증가 커브는 +d로 도니 바깥은 −d; 구현 시 `space.ts` 좌표로 부호 검증).
- `movement.ts` `moveLateral`에 `drift`(기본 0)·`airborne`(기본 false) 인자 추가: 공중이면 `vD` 갱신 생략, 위치 이동에 `vD + drift` 사용, 경계 클램프는 그대로.
- `primitives.ts`/`protocol.ts`: `InputMessage`에 `throttle: AxisSchema`, `jump: z.boolean()` 추가.
- `models.ts` `RacerView`에 `airUntilTick`, `jumpReadyTick` (Tick), `draftCharge` (0..1) 추가.

### 3. 서버 `apps/server/src/races/`
- `race.ts`
  - `Input`에 `throttle`, `jumpRequested`(래치: `jump`가 true로 오면 소비될 때까지 유지). `inputAxis` → `input(memberId, intent: {axis, throttle, jump}, seq, at)`로 교체. `practice.ts`, `transport/socket.ts` 호출부 수정.
  - 플레이어별 엔진 속도 `Map`(뷰에 노출 안 함). `move()`는 신규 `handling.ts`에 위임하고 75행의 상수 `vS` 재계산 제거.
  - step 끝에서 이번 tick `HIT{cause:'obstacle'}` 이벤트를 보고 해당 엔진 속도 × `obstacleSpeedCut` (이벤트 스트림으로만 결합).
- 신규 `handling.ts`: `drive(player, input, engine, tick, dt, cruise)` — 점프 시작(지상·쿨다운 통과 시), 엔진 속도 → 가장자리 감속 → `vS = (engine + draftCharge·bonusRatio·cruise)·speedFactor`, `s` 전진, `moveLateral(…, drift, airborne)`.
- 신규 `slipstream.ts`: `updateDraft(players, dt)` — 앞 `rangeM` 이내·`|Δd| ≤ lateralM`인 지상 레이서가 있으면 충전, 없으면 2배 속도로 감쇠.
- `contact.ts`: 공중 레이서 제외.
- `items/party.ts` `damage()`: 공중이면 먹물·장애물 `ground.entries` 호출 자체를 건너뜀(착지 후 재충돌 방지는 기존 contact set 로직이 처리).
- `items/effects.ts` `clearEffects`: `airUntilTick`, `draftCharge` 초기화. `createPlayer` 신규 필드 초기값.

### 4. 코스 `docs/config/course.v1.json`
- 길이 1800 m·4구간 유지, heading 키를 60~120 m 간격 ±30~120° 스윙으로 재작성: 마을 S자 연속, 꽃다리(9 m 폭)는 완만한 S, 대나무숲에 헤어핀급 연속 커브, 구름정원은 고속 S자 후 직선 결승.
- 장애물 재배치: 커브 안쪽 라인(apex) 위주로 둬 "라인 vs 점프" 선택을 만든다. 결승 전 80 m 금지 규칙 준수.
- 신규 테스트로 자기교차 방지: 호 길이 60 m 이상 떨어진 중심선 점끼리 거리 > 양쪽 폭/2 합 + 여유.
- `render/world/scenery.ts`·`mountains.ts`: 원거리 풍경(측면 오프셋 14~164 m)이 굽은 도로 다른 구간을 덮지 않도록 도로 근접 후보를 버리는 필터 추가(`render/space.ts`에 `nearRoad(point, margin)` 헬퍼, 중심선 샘플 기반).

### 5. 클라이언트 `apps/web/src/`
- `input/keyboard.ts`: `throttle`(ArrowUp/W, ArrowDown/S), Space → `jump` 콜백(엣지), KeyB → `useItem`.
- `game/runtime.ts`: 점프 래치 — 누르면 다음 `sendInput`에 `jump: true` 한 번 실어 보냄. `net/session.ts` `input(axis, throttle, jump)`.
- `game/prediction.ts`: `moveLateral`에 `driftVelocity(curvatureAt(s), player.vS)`와 공중 여부(`airUntilTick` vs 추정 tick) 전달. 재조정 루프도 동일.
- `render/types.ts` `RacerVisual`에 `air: number`(0..1 점프 진행), `draft: boolean`. `game/visuals.ts`에서 채움.
- `render/racers/racer-actor.ts`: 점프 포물선 높이(`sin(π·air)·1.6`), 슬립스트림 충전 시 기존 `Trail` 재사용(다른 색).
- `game/item-feedback.ts` `effectLabels`: `점프`, `슬립스트림` 라벨.
- 안내 문구: `app/App.tsx` 카운트다운 힌트, `app/Settings.tsx` 조작법, `README.md` 조작 표 (↑↓/W S 가감속, Space 점프, B 아이템).

### 6. 문서
- `.refs/project-map.md`: shared 행에 "주행 물리(`driving.ts`)", 서버 행에 `handling`/`slipstream` 한 줄.

## 테스트
- `packages/shared/tests/`: `driving` 단위(가속·감속·순항 복귀, 가장자리 감속, drift 부호·크기), `curvatureAt`, 코스 자기교차, 입력 계약(throttle/jump 수락·잘못된 값 거부), 버전 문자열, snapshot 픽스처 신규 필드.
- `apps/server/test/`: ↑ 유지 시 중립보다 멀리 감, ↓ 시 덜 감, 점프로 장애물 통과 시 HIT 없음, 장애물 충돌 시 엔진 속도 절감, 앞 레이서 뒤에서 draftCharge 증가·속도 상승, 가장자리 감속.
- 기존 테스트의 `inputAxis` 호출부는 `input`으로 교체. drift·가장자리로 기대값이 바뀌는 테스트는 원인을 확인한 뒤 수정(예: 고속 테스트는 `obstacles: []`처럼 직선 가정이 필요하면 근거를 주석 없이 테스트명에 반영).

## 검증
1. `npm run typecheck`
2. `npm test`
3. `npm run build`
4. 실제 플레이는 사용자에게 요청: `npm run dev` → 연습 시작 → ↑↓ 체감, 커브에서 바깥 밀림, Space로 장애물 넘기, 가장자리·장애물 감속, 2인 방에서 슬립스트림 확인. 수치 조정 피드백을 받아 `balance.v1.json`만 고치는 루프.
