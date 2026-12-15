# Northflank와 Render에 배포하기

두 플랫폼에서 저장소 루트의 [Dockerfile](../Dockerfile)을 사용한다. 한 서비스에서 게임 화면, 초대 링크, API, WebSocket을 함께 제공한다. 브라우저는 접속한 사이트의 `/api`와 `/ws`로 연결한다. 별도 프런트엔드 서비스나 데이터베이스가 필요 없다.

**각 사이트의 방은 독립적이다.** 한 방에서 함께 달릴 때는 방장이 복사한 초대 링크를 그대로 사용한다. 각 배포의 인스턴스는 1개로 유지한다. 재시작, 재배포, 절전 시 해당 사이트의 방과 진행 중인 경기 정보가 사라질 수 있다.

## 계정과 인증

| 대상 | 준비할 항목 |
| --- | --- |
| GitHub | `thatseeyou/MongRacing-3D` 저장소의 `main`에 배포할 코드가 올라 있어야 한다. 각 호스팅 서비스의 GitHub 앱에 이 저장소 접근을 허용한다. 조직 정책에 따라 관리자 승인이 필요할 수 있다. |
| Northflank | 팀에서 프로젝트와 서비스를 만들 권한, [GitHub 연결](https://northflank.com/docs/v1/application/getting-started/link-your-git-account). [무료 Sandbox](https://northflank.com/pricing)에도 계정 확인용 결제 수단이 필요하다. |
| Render | 워크스페이스에서 Blueprint와 웹 서비스를 만들 권한, [GitHub 연결](https://render.com/docs/git-provider). 생성 전 Free 플랜을 확인한다. |

이 가이드는 호스팅 대시보드에서 GitHub 앱을 승인하는 방식이다. 게임이 읽어야 할 비밀값은 없다. GitHub 개인 토큰, SSH 개인 키, 호스팅 API 키, 계정 비밀번호를 코드·환경 변수·채팅에 넣지 않는다. 플레이어 재접속 토큰은 게임 서버가 생성한다.

## Northflank

1. [대시보드](https://app.northflank.com/)에서 Sandbox 프로젝트를 만든다. 한국 사용자 중심이면 선택 가능한 아시아 리전을 우선 검토한다.
2. **Create new → Service → Combined**에서 저장소와 `main` 브랜치를 선택한다.
3. **Build options**에서 Dockerfile을 선택하고 파일 경로는 `Dockerfile`, 빌드 컨텍스트는 저장소 루트로 둔다. 시작 명령은 이미지 기본값을 사용한다.
4. **Networking**에서 내부 포트 `10000`을 **Public · HTTP/1.1**로 노출한다. HTTPS 인증서와 공개 주소는 플랫폼이 제공한다. WebSocket도 이 포트를 사용한다.
5. 무료 범위의 인스턴스 1개를 선택한다. HTTP 상태 확인은 포트 `10000`의 `/healthz`로 설정한다. 서비스 생성 후 공개 주소에서 게임을 연다.

[Combined 서비스 공식 안내](https://northflank.com/docs/v1/application/getting-started/build-and-deploy-your-code) · [포트 설정](https://northflank.com/docs/v1/application/network/configure-ports) · [자동 제공 환경 변수](https://northflank.com/docs/v1/application/secure/inject-secrets)

## Render

1. [대시보드](https://dashboard.render.com/)에서 **New → Blueprint**를 선택하고 저장소를 연결한다.
2. `main` 브랜치와 루트 [render.yaml](../render.yaml)을 선택한다. 미리보기에서 Docker 웹 서비스 1개, Free, Singapore, 상태 확인 경로 `/healthz`를 확인하고 적용한다.
3. 빌드와 배포가 끝나면 할당된 `https://….onrender.com` 주소에서 게임을 연다. 별도 Build Command나 Start Command는 필요 없다.

기본 설정에서 두 플랫폼 모두 연결한 브랜치의 새 커밋을 자동 배포한다. 경주가 진행되는 동안에는 배포를 피한다. [Render 무료 서비스](https://render.com/docs/free)는 15분 동안 들어오는 요청과 WebSocket 메시지가 없으면 절전하며 다음 접속 때 약 1분이 걸릴 수 있다. [전송량](https://render.com/docs/outbound-bandwidth)에는 게임 데이터도 포함된다.

[Blueprint 공식 안내](https://render.com/docs/infrastructure-as-code) · [설정 형식](https://render.com/docs/blueprint-spec) · [자동 제공 환경 변수](https://render.com/docs/environment-variables)

## 실행 환경 변수

두 플랫폼의 기본 주소에서는 직접 입력할 값이 없다. 로컬 개발용 `.env`는 컨테이너에 복사되지 않는다.

| 변수 | 동작 |
| --- | --- |
| `HOST`, `PORT` | 이미지 기본값은 `0.0.0.0`과 `10000`이다. 플랫폼이 지정한 포트가 우선한다. |
| `NF_HOSTS` | Northflank가 넣은 공개 호스트 목록을 HTTPS 출처로 등록한다. |
| `RENDER_EXTERNAL_URL` | Render가 넣은 기본 HTTPS 주소를 등록한다. |
| `ALLOWED_ORIGINS` | 지정하면 자동 목록 전체를 대체한다. 사용자 도메인을 쓰면서 기본 주소도 유지하려면 두 주소를 모두 넣는다. 예시는 `https://game.example.com,https://my-game.onrender.com`이다. 경로와 와일드카드는 허용하지 않는다. |
| `TRUSTED_PROXY_IPS` | 기본값은 비어 있다. 전달 헤더를 덮어쓰는 신뢰 가능한 프록시의 IP를 확인한 경우에만 지정한다. 기본 설정에서는 같은 프록시를 거친 접속이 방 생성·입장 횟수 제한을 공유할 수 있다. |

## 확인 방법

저장소 루트에서 다음 명령으로 같은 이미지를 로컬에서 실행할 수 있다. Podman 사용 시 `docker`를 `podman`으로 바꾼다.

```sh
docker build -t mong-racing-3d .
docker run --rm -p 127.0.0.1:10000:10000 mong-racing-3d
```

1. [로컬 게임](http://127.0.0.1:10000) 또는 배포 주소에서 `/healthz`가 HTTP 200을 반환하는지 확인한다. `/readyz`는 방이 가득 차도 503을 반환하므로 재시작 판단에는 `/healthz`를 쓴다.
2. 방을 만들고 새 시크릿 창에서 초대 링크를 연다. 새로고침 후 다른 이름으로 참가하고 양쪽에서 준비한 뒤 경주를 시작한다.
3. 실사 3D를 켜고 주행을 확인한다. 방 생성에 `INVALID_ORIGIN`이 뜨거나 `/ws`가 403이면 접속 주소의 스킴과 호스트가 허용 목록과 일치하는지 확인한다. 주소를 바꿨다면 서비스의 환경 변수 반영 후 재배포한다.
4. 공개 모드에서 `/metricsz`는 노출하지 않는다. 서버 지표는 플랫폼의 런타임 로그에서 `server.metrics`로 확인한다.
