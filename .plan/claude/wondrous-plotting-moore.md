# 夢 Racing 3D 제작 과정 학습 사이트

## Context
초보 개발자가 이 프로젝트(8인 웹 3D 레이싱: 권위 서버 + 공유 계약 + Three.js 클라이언트)를 따라가며 **게임 개발 전 과정**(기획 → 구조 → 공유 계약 → 서버 → 네트워크 → 3D 렌더링 → UI·사운드 → 테스트·빌드)을 배우는 정적 사이트를 만든다. 커밋 히스토리·개발 연대기는 다루지 않고 "현재 코드가 왜 이렇게 생겼는가"를 설명한다.

결정 사항(사용자 확인): 위치는 **프로젝트 `.human/`**, 형식은 **정적 HTML 여러 페이지**(빌드 없이 브라우저로 바로 열림).
가정: 본문은 한국어(프로젝트 문서·주석이 한국어). 외부 CDN 없이 오프라인으로 열려야 하므로 다이어그램은 인라인 SVG 또는 HTML/CSS 박스로 그린다.

## 산출물 구조 — `.human/making-of/`
```
index.html                 사이트 소개·읽는 법·게임 개요·실행법·챕터 지도
glossary.html              용어집 (권위 서버, tick, 스냅샷, 예측/보간, (s,d) 좌표, 셰이더 …)
assets/style.css           공통 스타일 (라이트/다크, 코드블록, 콜아웃, 다이어그램 박스, 이전/다음 내비)
01-planning.html           기획: 규칙·조작·코스·구간, 수치를 JSON 설정으로 분리 (README, docs/config/*)
02-architecture.html       모노레포: pnpm workspace, apps/server·apps/web·packages/shared, TS·Vite, 권위 서버 모델
03-shared-contract.html    공유 계약: protocol/primitives 스키마, config 로더, course 수식·(s,d) 좌표, movement·driving 물리
04-server.html             서버: transport(socket/peer), rooms, race tick, handling·slipstream·contact, items, standings, origins
05-netcode.html            클라이언트 네트워크: net/session·clock, input/keyboard, game/prediction·interpolation·frame·runtime
06-3d-world.html           Three.js 기초와 세계: stage·camera-rig·space((s,d)→3D)·sweep 도로·world/*·theme·elevation
07-racers-fx.html          절차적 탈것·탑승자(racers/*), 파티클·셰이더·hazards, post 후처리, visuals 어댑터
08-ui-audio.html           React UI(App·useRoom·HUD·Minimap·Settings·courses), WebAudio 합성(audio/*)
09-test-build.html         vitest 테스트·harness, typecheck·build, LAN 실행·Origin 허용, 다음 학습 과제
```

## 페이지 공통 규약 (모든 서브에이전트 프롬프트에 그대로 전달)
- 대상: 초보 개발자. 각 페이지 구성 = 이 장에서 배울 것 → 개념 설명(비유 허용) → 실제 코드 발췌 → "왜 이렇게 했나" → 해 볼 만한 실습 1~3개 → 요약.
- 코드 발췌는 **실제 소스에서 그대로 복사**(축약 시 `// …` 표기), 발췌 위에 저장소 상대 경로 표시. 없는 API를 지어내지 않는다.
- 공통 골격: `<link rel="stylesheet" href="assets/style.css">`, 상단 사이트 내비(전 챕터 링크), 하단 이전/다음 링크. 이 골격은 메인이 `index.html`과 함께 먼저 만들어 서브에이전트가 복사해 쓴다.
- 외부 리소스 금지(CDN·폰트·이미지 URL). 다이어그램은 인라인 SVG/CSS.
- 각 페이지 첫 등장 전문 용어는 `glossary.html#<id>`로 링크.

## 실행 단계
1. **메인(직접)** — `assets/style.css`, `index.html`, 빈 골격 템플릿(내비·이전/다음 포함)을 만든다. 디자인 품질을 위해 `frontend-design` skill을 로드해 스타일을 잡는다.
2. **서브에이전트 5개 병렬** (general-purpose, 한 메시지에서 동시 실행, 각자 배타적 파일 소유):
   - A: `01-planning`, `02-architecture` — README, package.json, pnpm-workspace.yaml, docs/config/*, tsconfig, vite.config
   - B: `03-shared-contract`, `glossary` — packages/shared/src/*, packages/shared/tests/*
   - C: `04-server`, `09-test-build` — apps/server/src/**, apps/server/test/**
   - D: `05-netcode`, `08-ui-audio` — apps/web/src/net·input·game·app·audio·settings
   - E: `06-3d-world`, `07-racers-fx` — apps/web/src/render/**
   - 각 에이전트에 `.refs/project-map.md`의 "알아둘 점"(표시 흐름·이벤트 흐름·좌표 규칙)을 함께 넘겨 장 사이 설명이 일관되게 한다. 용어집 id 목록은 B가 쓰기 전에 메인이 미리 정해 전달한다.
3. **메인 통합 검증** — 아래 Verification 수행, 깨진 링크·용어집 앵커 누락·장 간 모순만 메인이 수정.

## Verification
- 링크 검사: 모든 `href`(상대 경로·`#앵커`)가 실제 파일/id로 해석되는지 스크립트로 확인.
- 코드 발췌 대조: 각 페이지의 `<pre>` 발췌 중 표본을 원본 파일과 grep으로 대조.
- 외부 리소스 없음: `http://`·`https://` 참조 grep (README 링크 텍스트 제외).
- 렌더 확인: `playwright-cli` skill로 headless 브라우저에서 index와 챕터 2~3개를 열어 스크린샷(라이트/다크, 400px 폭)으로 레이아웃 확인.
- git commit은 하지 않는다. `.refs/project-map.md`는 코드 구조 변경이 아니므로 갱신하지 않는다.
