# 보험설계사 쪽집게 소셜 로그인 (Cloudflare Pages Function)

`dist/` 바깥에 있는 `oauth/_worker.js` 가 배포할 때 Cloudflare Pages Functions(advanced mode `_worker.js` → 배포 API의 `_worker.bundle`)로 올라가,
`https://sonhae-exam.pages.dev/api/auth/*` 요청만 처리합니다. 나머지 경로는 그대로 정적 파일(`env.ASSETS`)입니다.

## 주소
| 경로 | 하는 일 |
| --- | --- |
| `GET /api/auth/providers` | `{"kakao":true,"google":true,"naver":false}` — 키가 설정된 제공자 |
| `GET /api/auth/{kakao,google,naver}/start?agree=1` | state·PKCE 쿠키(10분)를 심고 제공자 로그인 화면으로 302 |
| `GET /api/auth/{kakao,google,naver}/callback` | code → 토큰 → 고유 ID 해시 → 세션 쿠키(`sonhae_sid`, 30일) → `/?oauth=ok&provider=…` |
| `GET /api/auth/me` | 세션 쿠키를 읽어 `{ok, provider, nick, uid, agreed}` 반환 |
| `POST /api/auth/logout` | 세션 쿠키 삭제 |

실패하면 `/?oauth_error=setup|cancel|state|failed&provider=…` 로 돌아가고, 화면(app)이 한국어 토스트를 띄웁니다.

## 기기에 남는 것
- 쿠키: `sonhae_oauth`(로그인 진행 10분, HttpOnly) · `sonhae_sid`(로그인 세션 30일, HttpOnly, HMAC 서명)
- 로그인 기록(`localStorage`): `sonhae_login.v1` `{mode:"social", provider, agreed, uid}` · `sonhae_user.v1` `{nick, provider, uid}`
- 제공자 고유 ID는 `SHA-256(JSON.stringify([provider, clientId, id]))` 해시로만 저장. 이메일·이름·토큰은 저장하지 않음.
- 표시 이름은 제공자가 닉네임을 주면 그 값, 없으면 `카카오 수험생`·`구글 수험생`·`네이버 수험생`.

## Cloudflare Pages 프로젝트 환경변수 (`sonhae-exam`)
- `AUTH_SECRET` (secret_text) — 세션·상태 쿠키 HMAC 키. vault `SONHAE_AUTH_SECRET`.
- `KAKAO_REST_API_KEY` / `KAKAO_CLIENT_SECRET` — 카카오 디벨로퍼스 앱 `1691375`(일하잡) REST API 키
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — GCP `focused-premise-466602-g0` 웹 클라이언트(일하잡 웹 로그인)
- `NAVER_CLIENT_ID` / `NAVER_CLIENT_SECRET` — 아직 없음. 넣으면 네이버 버튼이 바로 동작합니다.

## 제공자 콘솔에 등록된 리다이렉트 URI
- Google: `https://sonhae-exam.pages.dev/api/auth/google/callback` (2026-12-16 추가)
- 카카오: `https://sonhae-exam.pages.dev/api/auth/kakao/callback` (2026-12-16 추가, 플랫폼 키 > REST API 키 > 카카오 로그인 리다이렉트 URI)
- 네이버: 미등록 — 일하잡 앱(`_XXFufBk9Q_obrJ7Zfy9`)은 콜백 URL이 1개뿐이고 검수 중이라 건드리지 않음. 쪽집게 전용 네이버 앱을 만들어 `https://sonhae-exam.pages.dev/api/auth/naver/callback` 을 등록해야 합니다.

## 배포
`/workspace/tmp/sonhae-oauth/deploy.py` — `dist/` 전체(+`.well-known/assetlinks.json`)를 올리고 `oauth/_worker.js` 를 `_worker.bundle` 로 묶어 같이 배포합니다.
(Cloudflare 대시보드 Direct Upload 로는 Functions 가 올라가지 않아서 배포 API 로 직접 올립니다.)
