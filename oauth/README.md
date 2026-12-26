# 보험설계사 쪽집게 — 소셜 로그인 · 기록 동기화 · 관리자 · 광고 훅 (2026-12-22)

`dist/` 바깥에 있는 `oauth/_worker.js` 가 배포할 때 Cloudflare Pages Functions(advanced mode `_worker.js` → 배포 API의 `_worker.bundle`)로 올라간다.
`https://sonhae-exam.pages.dev/api/*` 와 `/admin` 요청을 처리하고, 나머지 경로는 그대로 정적 파일(`env.ASSETS`)이다.

## Cloudflare Pages 프로젝트 (`sonhae-exam`)
- account `3aa1808ce48fe353550932178ebaf9b4` / project `sonhae-exam` / `https://sonhae-exam.pages.dev`
- Functions: `uses_functions: true` (advanced mode `_worker.bundle`). Direct Upload API 로 배포 (`wrangler` 미설치).
- D1 바인딩 `DB` → **`sonhae-exam-db`** (`2387a0d7-edc2-4710-a044-fa0b6a833436`, 2026-12-22 생성)
  - 테이블: `users`(uid·provider·nick·agreed·created_at·last_seen_at·visit_count), `user_state`(uid·data·updated_at), `events`(id·uid·kind·detail·created_at), `withdrawn`(uid·withdrawn_at — 탈퇴 표시만, 개인정보 없음), `daily_metrics`(day·metric·count), `user_ad_metrics`(uid·metric·count·updated_at — 회원별 광고 완료 횟수, 2026-12-24 자동 생성), `photo_explain_usage`(uid·day·count·updated_at — AI 사진 해설 일일 횟수만) — 전체 스키마는 `oauth/schema.sql`
- 환경변수(secret 은 대시보드에서만 보임, vault 에도 있음):
  - `AUTH_SECRET` (secret) — 세션·OAuth 상태·관리자 쿠키 HMAC 키. vault `SONHAE_AUTH_SECRET`
  - `KAKAO_REST_API_KEY` / `KAKAO_CLIENT_SECRET` — 카카오 디벨로퍼스 앱 `1691375`(일하잡) — 일하잡과 공유
  - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — GCP `focused-premise-466602-g0` 웹 클라이언트 — 일하잡과 공유
  - `NAVER_CLIENT_ID`(plain) / `NAVER_CLIENT_SECRET`(secret) — **2026-12-22 반영 완료**. 쪽집게 전용 네이버 앱 `보험설계사 쪽집게`(일하잡 앱과 별도). vault `NAVER_CLIENT_ID`·`NAVER_CLIENT_SECRET`. 네이버 로그인 API는 '개발 중' 상태라 **검수 승인 전에는 등록자 네이버 계정으로만 로그인**된다.
  - (선택) `ADMIN_ID` / `ADMIN_PASSWORD_HASH` — 기본값은 쪽집게 숨은 관리자 `ilhajob79` / SHA-256 해시(코드 내장, 평문 없음)
  - **AI 사진 해설(2026-12-23 · 1.1.0)**: `OPENAI_API_KEY`(secret, vault `OPENAI_API_KEY` — `wrangler pages secret put OPENAI_API_KEY --project-name sonhae-exam`로 등록), `PHOTO_EXPLAIN_ENABLED=1`, `PHOTO_EXPLAIN_MODEL=gpt-5.4-mini`, `PHOTO_EXPLAIN_REASONING=low`, `PHOTO_EXPLAIN_MAX_TOKENS=1500`, `PHOTO_EXPLAIN_DETAIL=auto`, `PHOTO_DAILY_USER_LIMIT=20`, `PHOTO_DAILY_CAP=300`(plain). `photo_explain_usage`(uid·day·count·updated_at) 테이블은 최초 요청 시 자동 생성.

### 제공자 콘솔 리다이렉트 URI
- Google: `https://sonhae-exam.pages.dev/api/auth/google/callback` (등록됨, 2026-12-16)
- 카카오: `https://sonhae-exam.pages.dev/api/auth/kakao/callback` (등록됨, 2026-12-16)
- 네이버: `https://sonhae-exam.pages.dev/api/auth/naver/callback` (PC 웹·모바일 웹 등록됨, 2026-12-22)

## API
| 경로 | 하는 일 |
| --- | --- |
| `GET /api/auth/providers` | `{"kakao":true,"google":true,"naver":false}` — 키가 설정된 제공자 |
| `GET /api/auth/{kakao,google,naver}/start?agree=1` | state·PKCE 쿠키(10분)를 심고 제공자 로그인 화면으로 302 |
| `GET /api/auth/{kakao,google,naver}/callback` | code → 토큰 → 고유 ID SHA-256 해시 → users upsert → 세션 쿠키(`sonhae_sid`, 30일) → `/?oauth=ok&provider=…` |
| `GET /api/auth/me` | 세션 확인 → `{ok, provider, nick, uid, agreed, createdAt, lastSeenAt}`. 회원이 없으면 `{ok:false}`(탈퇴 추적이면 `withdrawn:true`) |
| `POST /api/auth/logout` | 세션 쿠키 삭제 |
| `POST /api/auth/withdraw` | **회원 탈퇴** — `user_state`·`events`·`users` 즉시 삭제 후 `withdrawn` 표시, 쿠키 삭제. `{ok:true, deleted:true}` |
| `GET /api/user/state` | 로그인 사용자의 서버 학습 기록 `{ok, uid, state:{keys, savedAt}, updatedAt}` |
| `POST /api/user/state` | `{keys:{…}}` 저장(최대 200KB, `sonhae_*`·`partExam.v1.*` 만) → `{ok, updatedAt}` |
| `POST /api/user/event` | 이용 기록 — `kind`: `exam_result`·`drill_result`·`part_result`·`saju`·`tarot`. 관리자 쿠키·`X-Sonhae-Ignore-Metrics: 1`·`ignore_metrics` 플래그면 저장 없이 `{ok:true, stored:false, ignored:"admin"}` |
| `POST /api/metrics/hit` | 익명 일별 지표(`daily_metrics`) — `metric`: `uv_total`·`pv_total`·`ad_start`·`ad_done`·`ad_fallback`·`reward_exam_done`·`reward_photo_done`·`ad_noload`·`reward_start`·`reward_noload`·`reward_early`. 광고 완료(`ad_done`·`reward_exam_done`·`reward_photo_done`)와 미로드·시작(`ad_noload`·`reward_noload`·`ad_start`·`reward_start`, 2026-12-26 추가)은 유효한 로그인 세션(`sonhae_sid`)이 있고 실제 회원일 때 `user_ad_metrics`(uid 해시별)에도 +1(`userAttributed:true`). 관리자 쿠키/제외 플래그면 `{ok:true, stored:false, ignored:"admin"}` |

### 오늘 예상 수익(추정) 계산식 (2026-12-24 보정)
- `/admin`의 `오늘 예상 수익 (추정)` 메인 숫자 = **오늘의 실제 광고 완료 카운터** 기준: 전면광고 완료(`daily_metrics.ad_done`) × 6원 + 보상형 광고 완료(`reward_exam_done` + `reward_photo_done`) × 15원.
- `reward_exam_done`: 모의고사 상세 해설 보상형 광고를 끝까지 본 순간(`__sonhaeRewardedResult('exam_result', earned=true, …)`) 클라이언트가 기록.
- `reward_photo_done`: 사진 해설 보상형 광고를 끝까지 본 순간(`peOnRewarded(earned=true)`) 클라이언트가 기록.
- `exam_result`·`photo_explain`·`photo_explain_db` 이벤트(채점·해설 이용 기록)는 광고 미시청 건까지 포함되므로 수익 계산에 쓰지 않는다. 보상형 완료 집계는 2026-12-24(sw v20261224a)부터 시작되어 그 이전 기간은 포함되지 않는다.
- `/admin` 통계 카드(15장): `보상형 광고 완료`(오늘 / 누적, 부제 `모의고사 N · 사진 N · 08:45 이후 집계`) · `광고 미로드 (전면 / 보상형) · 오늘`(광고 미로드·스킵 진단) · `오늘 예상 수익 (추정)`은 `grid-column:1/-1` 전체 폭 wide 카드(나머지 12장은 2열/4열 정렬 — 반쪽 빈자리 없음). 수익 카드 메인 숫자는 오늘 합계(`estTodayKrw`)이고, 안에 `오늘 전면광고 N회 × 6원 = N원` · `오늘 보상형 광고 N회 × 15원 = N원` · `누적 집계(전면 N · 보상형 N): ₩N`(이번 달 누적 추정치) · `2026-12-24 08:45 이전 보상형 광고는 미집계 → 이달 공식 수익은 AdMob 콘솔 기준` 안내 · `AdMob 콘솔 바로가기`(https://apps.admob.com) 링크를 표시한다 (2026-12-24).
| `POST /api/admin/login` | `{id, password, remember?}` → SHA-256 비교. 성공해도 `sonhae_admin` 은 발급하지 않고 **패턴(2차 인증) 대기 쿠키 `sonhae_admp2`(10분)** 만 발급하며 `{ok:true, stage:"pattern", needsSetup, remember}` 를 반환한다. 연속 5회 실패(비밀번호·패턴 합산, IP별) → 15분 잠금(429 `locked`, `retryAfterSec`) |
| `POST /api/admin/pattern/setup` | `{pattern:[0~8,…], confirm:[…]}` — `sonhae_admp2` 필요. **최초 1회 등록**: 등록된 패턴이 없을 때만, 4점 이상·중복 없음·2회 입력 일치를 확인해 D1 `admin_pattern` 에 salt + HMAC-SHA256(AUTH_SECRET) 해시로 저장하고 `sonhae_admin` 쿠키(기본 12시간, `remember` 30일) 발급. 이미 있으면 409 `already_registered` |
| `POST /api/admin/pattern/verify` | `{pattern:[0~8,…]}` — `sonhae_admp2` 필요. 그린 순서를 서버에서 해시 비교하고 맞으면 `sonhae_admin` 발급·pending 삭제. 틀리면 401 `wrong_pattern` + `remaining`, 5회째 429 `locked`(15분). 1차 통과만으로는 관리자 API·대시보드 접근 불가 |
| `POST /api/admin/pattern/cancel` | 패턴 대기 쿠키 `sonhae_admp2` 삭제(아이디·비밀번호 화면으로 돌아가기) |
| `POST /api/admin/refresh` | 유효한 `sonhae_admin` 쿠키가 있을 때만 같은 등급(12시간/30일)으로 재발급(슬라이딩 연장). 없으면 401 `admin_required` |
| `POST /api/admin/logout` | 관리자 쿠키 삭제 |
| `GET /api/admin/me` | `sonhae_admin` 유효 → `{ok:true, stage:"done"}` · 패턴 대기 중이면 `{ok:false, stage:"pattern", needsSetup}` · 아니면 `{ok:false}` |
| `GET /api/admin/stats` | 관리자 전용 — 가입자 수·오늘 신규/접속·경로별·시험/사주/타로 누적·오늘·14일 추이·가입자 목록(회원별 `adDone`·`rewardExamDone`·`rewardPhotoDone`·`rewardDone`, 기본 닉네임은 가입순 `displayNick` 예: `카카오 수험생 1`)·최근 기록 |
| `GET /admin` | 관리자 페이지. `sonhae_admin` 쿠키 없으면 로그인 화면(아이디·비밀번호 → 3×3 패턴 단계), 로그인 후 대시보드 HTML |
| `POST /api/photo-explain` | **AI 사진 해설(1.1.0)** — 로그인 필수(OAuth 세션 또는 서버 검증 관리자 세션 `sonhae_admin`). `{image:"data:image/jpeg;base64,…"}`(≤1MB) → OpenAI `gpt-5.4-mini`(reasoning low)로 문제를 분석해 `question_summary`·`predicted_answer`·`confidence`·`core_explanation`·`wrong_choices[{choice,reason}]`·`key_points`·`disclaimer`를 반환. **사진·문제 원문·해설은 서버에 저장하지 않는다**(메모리 중계 후 폐기). 일반 회원은 D1 `photo_explain_usage`에 일일 횟수만(1인 20회·전체 300회 상한, 429 `limit_reached`/`daily_cap`), `events`에는 `photo_explain`으로 `{confidence, ms}`만 기록. **관리자 세션은 로그인 요구·일일 한도·이용 기록 없이 통과**(클라이언트 플래그 아님 · 서버가 비밀번호로 발급한 쿠키만). 401 `login_required` · 413 `image_too_large` · 400 `invalid_image` · 503 `disabled`/`not_configured` · 504 `ai_timeout` · 502 `ai_error`/`ai_bad_output` |

## 광고 미로드·스킵 진단 (2026-12-24 · sw v20261224d)
- **점수 보기 직전 전면광고 복원**: 회차 전체 채점 결과(`showResult`)는 결과 시트를 열기 직전에 `adGateOnce("exam_result", "exam_result:" + rid, …)`로 전면광고 1회 — 결과 ID(채점마다 새로 생기는 `resultId`)당 1회, 본 결과 ID는 기기 `localStorage.sonhae_exam_result_seen.v1`에 기억한다. 미로드·실패·타임아웃이어도 20초 안전장치가 결과 시트를 연다. 과목별 풀이(과목 연습) 결과·일반 웹(브릿지 없음)·관리자 모드(`lgIsAdmin`)는 광고 없이 바로 연다.
- **이탈 전면광고(exam_exit) 제거**: 결과 화면을 떠날 때 전면광고를 따로 띄우지 않는다(한 결과에 전면광고 2번 없음). 보상형 상세 해설(`showRewarded('exam_result')`)은 선택형 그대로.
- **추가 카운터**(`daily_metrics`, 익명): `ad_noload`(전면 미로드·실패·타임아웃 + 호출 뒤 0.8초 안 즉시 닫힘 콜백) · `reward_start`(보상형 `showRewarded()===true` 실제 재생 시작) · `reward_noload`(보상형 `showRewarded()===false`·표시 실패 `shown=false`) · `reward_early`(보상형 `earned=false && shown=true` 중도 닫김). `ad_done`은 실제로 표시된 전면광고(즉시 닫힘 제외)만 센다.
- **`/admin` 표시**: wide 카드 `광고 미로드 (전면 / 보상형) · 오늘` — 2026-12-24(sw v20261224e)부터 4개 지표(`전면 미로드`·`보상형 시작`·`보상형 미로드`·`보상형 중도 닫힘`)를 2×2 타일 그리드로 압축(각 타일: 짧은 라벨 + 오늘 큰 숫자 + `누적 N` 작은 보조), 하단 한 줄 캡션 `미로드 = 로드 실패·0.8초 내 즉시 닫힘`. `summary` 필드: `adNoloadToday/Total`·`rewardStartToday/Total`·`rewardNoloadToday/Total`·`rewardEarlyToday/Total`.
- 이 카운터는 2026-12-24(v20261224d) 배포 이후부터 집계되며 수익 추정(`ad_done`·`reward_exam_done`·`reward_photo_done`)에는 쓰지 않는다.

## 관리자 2차 인증 — 3×3 패턴 (2026-12-25)
- **흐름**: `/admin` (또는 앱 숨은 관리자 시트) → ① 아이디·비밀번호(1차) → ② 3×3 패턴(2차, 4점 이상, 터치/드래그 `pointer` 이벤트) → 그때만 `sonhae_admin` 쿠키 발급. 1차만 통과하면 `sonhae_admp2`(10분, 서명) 쿠키만 생기고 `/api/admin/stats`·대시보드·사진 해설 관리자 우회는 모두 401 이다.
- **서버 검증**: 패턴 정답은 HTML/JS 어디에도 없다. D1 `admin_pattern`(id=`ADMIN_ID`)에 `salt`(랜덤 16바이트) + `HMAC-SHA256(AUTH_SECRET, "sonhae-admin-pattern:v1:"+salt+":"+pattern)` 해시만 저장하고 Worker 가 직접 비교한다. 패턴 문자열은 `"0-1-2-5"` 처럼 칸 번호(0~8) 순서다.
- **최초 1회 등록**: `admin_pattern` 에 행이 없으면 1차 통과 직후 `/admin` 이 등록 화면(`관리자 패턴 등록`)으로 전환한다. 같은 패턴을 두 번 그려(4점 이상·중복 없음·2회 일치) `POST /api/admin/pattern/setup` 으로 저장하고 바로 관리자 세션을 받는다. 이미 등록돼 있으면 setup 은 409 `already_registered`.
- **실패 잠금**: IP(`CF-Connecting-IP`)별로 D1 `admin_auth_guard`(`k='ip:…'`)에 실패 횟수를 저장한다. 비밀번호 또는 패턴이 연속 5회 틀리면 15분 잠금(429 `locked` + `retryAfterSec`), 성공하면 카운터 초기화. 다른 IP 는 영향 없다.
- **앱 숨은 관리자 시트(`dist/index.html`)**: 로고 5연타 → 아이디·비밀번호 로컬 해시 대조 → `/api/admin/login {remember:true}` → `stage:"pattern"` 이면 시트 안에 같은 3×3 패드 표시 → `/api/admin/pattern/(setup|verify)` → 통과 시 `sonhae_admin`(30일·remember) 발급.
- **기존 세션 호환**: `sonhae_admin` 토큰 형식(`{a:1,e,rem}`)은 그대로라 이미 발급된 대표님 기기의 관리자 세션은 로그아웃되지 않는다.
- **일반 웹 설치 안내 페이지 푸터**: `개인정보처리방침` 링크만 남기고 `관리자` 링크(`/admin`)는 제거했다(외부인에게 경로 노출 안 함). `/admin` 직접 접속은 그대로 동작한다.
- **테이블**: `admin_pattern`(id, hash, salt, updated_at) · `admin_auth_guard`(k, fails, locked_until, updated_at) — `oauth/schema.sql` 참고(최초 요청 시 `CREATE TABLE IF NOT EXISTS` 로 자동 생성).
- **검증 테스트**: `tests/admin-pattern.test.mjs` (패턴 등록·검증·5회 잠금·remember·기존 세션 호환·푸터 링크 0건).

## /admin 가입자 목록 — 회원별 광고 횟수·기본 닉네임 번호 (2026-12-24)
- 각 회원 행(모바일 요약 2번째 소줄·데스크톱 `광고` 열)에 **`전면 N · 보상 N`** (전면광고 완료·보상형 광고 완료 횟수) 표시. 값은 `user_ad_metrics`(로그인 세션 uid 해시별)에서 읽으며, 이 업데이트 이전에 본 광고는 0으로 표시된다.
- 귀속 규칙: `/api/metrics/hit`의 `ad_done`·`reward_exam_done`·`reward_photo_done`만, 유효한 `sonhae_sid` 세션의 회원 uid로 +1. 본문의 uid 등 추가 필드는 무시, 비로그인·관리자·봇은 미귀속. 회원 탈퇴 시 `user_ad_metrics`도 삭제.
- 기본 닉네임(`카카오 수험생`·`구글 수험생`·`네이버 수험생`·`수험생`)은 **가입 순서(`created_at ASC`)**대로 같은 기본 닉네임 안에서 `카카오 수험생 1`, `카카오 수험생 2` … 로 표시(`displayNick`). 목록이 최근 접속순이어도 번호는 가입순으로 고정. 실제 닉네임(`안종한` 등)은 그대로.
- `오늘 이용` 6칸 마지막 라벨은 `보상 완료`(1줄 고정, `white-space:nowrap`)로 바꿔 `보상형 완 / 료` 두 줄 꺾임 제거.

## 2026-12-25 수정 메모
- **/admin 지표 카드 순서**: 2×2 지표 카드(시험 채점·오늘의 운세·사주 조회·타로 조회·기출 DB 해설·AI 사진 해설·OX·파트 세트)는 **상단 큰 숫자=오늘**, 하단 작은 글씨=`전체 N`(예: `전체 20회`, `전체 1 · 사주 1 · 타로 0`, `전체 0 · 기기 OCR 매칭`). 광고 미로드 4타일·전면/보상형 부제도 `누적`→`전체`로 통일. `기록 동기화`(오늘 지표 없음)와 `오늘 예상 수익`(이달 누적 집계)는 그대로.
- **가입자 목록 모바일 배지**: `.pill`에 `white-space:nowrap;flex:0 0 auto` — 390px에서 `카카오`가 두 줄로 꺾이지 않는다. 모바일 요약 1줄은 `[경로 배지] 닉네임 ⌄`, 2줄에 `최근 접속 시각 · 앱/웹 · 접속·시험·OX…` — 닉네임이 잘리지 않는다.
- **쪽집게(웹) 뒤로가기·영상**: 풀이 중 `<`·브라우저 뒤로가기·Android back → 기존 확인 모달 → `나가기`는 홈이 아니라 **들어왔던 목록**(회차 목록의 과목·탭·회차 범위 그대로, OX·핵심카드는 세트 선택, 파트는 세트 지도)으로 복귀. 오답노트 필터 시트도 히스토리 한 단계로 닫힘. sw v20261225b.
- **쪽집게(웹) 홈 히어로·배경 모션(12:50)**: 이어 풀기 카드를 **'오늘의 합격 루틴'** 카드로 — ① 상단 좌측 다음 시험 D-Day 배지(KST 자동 계산, 12/29·12/30 손보 → 오늘 `손보 D-4`, 시험일 `손보 D-DAY`, 지나면 `2027년 1분기 대비`) ② 상태별 문구(진도 0~1% & 진행 중 회차 0문항 → `첫 모의고사 도전` / `손해보험 1회부터 가볍게 시작해요` / `시작하기`; 기록 있음 → `이어 풀기` / `{회차}회 · {문항}번부터` / `이어서 풀기`) ③ 우상단 미니 3D 합격 방패 SVG(아이콘만 `translateY` 5.6초 둥실) ④ 오답 5개 이상이면 `약점 복습 N문제` 한 줄 칩(오답노트 wrong 탭으로 이동). ⑤ 홈 상단에만 은은한 오로라(스카이블루·민트·라벤더 radial-gradient) + 반투명 원형 3개(9~12초, transform/opacity만) — `#scrHome .t-amb`(홈 밖 화면은 `display:none`, 스플래시·로그인·영상·시트가 덮으면 `animation-play-state:paused`, `prefers-reduced-motion` 이면 `animation:none`). 헤더 `.h-top`은 반투명+blur로 오로라가 비친다. 문제 풀이·오답노트·실전·영상·OX·관리자 화면에는 모션 0. sw v20261225c.
- **쪽집게(웹) 열공 캐릭터·테두리 0 오로라 확장(13:00)**: ① 홈 `#tRoutine` 우측 방패 SVG → **머리띠 매고 책상에서 연필 들고 열공하는 3D 캐릭터** `dist/study-char.webp`(112px, 360px 이하는 104px·제목 23px). 카드 텍스트 오른쪽·하단 정렬(`.t-r-main`/`.t-r-copy`/`.t-hero-art`), 이미지 `mix-blend-mode:multiply`로 흰 배경 제거, 캐릭터만 `tStudySway` 3.5s(translate/rotate/scale) 살랑살랑 까딱 + 그림자 `tHeroSh` + 반짝임 `tSpk` 2개. `prefers-reduced-motion`·덮개 화면에서는 정지. ② 홈 오로라 원형 테두리(`.t-amb .o1/.o2/.o3` border) **전부 제거** → 테두리 없는 반투명 radial-gradient 도형만. 오답노트 `복습` 배너·필터칩·목록 카드·합격통계 배너·홈 하단 카드의 1px 테두리도 제거(부드러운 shadow/파스텔 radial-gradient로 대체). ③ **테두리 0 파스텔 오로라(`tAurA` 11s·`tAurB` 13.5s, ::before/::after, z-index:-1)** 를 시험·풀이 화면을 뺀 모든 탭·목록 화면에 확장 — `#scrNotes`·`#scrStats`(배경 #F2F4F6, 앱바 반투명+blur)·`#scrExams`(생명보험 트랙 색 구분)·`#scrDrill.pick-mode`(OX 과목 선택 때만)·`#scrParts.pe-map`(파트 세트 지도 때만)·`#login::after`(내 정보). `#scrSolve`·`#vod`·`#lifeVod`·OX 문제 카드·파트 풀이는 움직임 0%·정적 화이트/쿨그레이 유지. sw v20261225d(`/study-char.webp` CORE_ASSETS 추가).

## 관리자 본인 기기 집계 제외 (2026-12-23)
- `/admin`을 로그인 상태로 열면 브라우저 `localStorage.sonhae_ignore_metrics = "1"` 설정(로그아웃 후 유지). 관리자 페이지의 1줄 안내에서 해제 가능.
- 프론트: 플래그가 `1`이면 `metricHit`(`/api/metrics/hit`)·`adTrack`(`/api/user/event`) 모두 요청을 보내지 않음. 학습 기록 sync(`/api/user/state`)는 그대로 동작.
- 서버: 유효한 `sonhae_admin` 쿠키 또는 헤더 `X-Sonhae-Ignore-Metrics: 1` / 본문 `ignore_metrics` 플래그가 있으면 `daily_metrics`·`events` 저장을 건너뛰고 `{ok:true, stored:false, ignored:"admin"}` 반환.
- 과거에 이미 쌓인 `daily_metrics`·`events` 수치는 건드리지 않음.

## 기기에 남는 것
- 쿠키: `sonhae_oauth`(로그인 진행 10분, HttpOnly) · `sonhae_sid`(로그인 세션 30일, HttpOnly, HMAC 서명) · `sonhae_admp2`(관리자 1차 통과 뒤 패턴 입력 전까지 10분, HttpOnly, 서명 — 관리자 권한 없음) · `sonhae_admin`(패턴까지 통과 후 발급, 기본 12시간, 앱 관리자 모드 `remember:true`는 30일)
- `localStorage`: `sonhae_login.v1` `{mode:"social", provider, agreed, uid}` · `sonhae_user.v1` `{nick, provider, uid}` · `sonhae_sync.v1` `{uid, updatedAt}` · 학습 기록 `sonhae_*` / `partExam.v1.*` · `sonhae_review.v1`(리뷰 1회 표시) · `sonhae_exam_result_seen.v1`(점수 직전 전면광고를 이미 본 결과 ID 목록, 최근 60개 · 동기화 제외)
- 제공자 고유 ID는 `SHA-256(JSON.stringify([provider, clientId, id]))` 해시로만 저장. **이메일·이름·토큰은 저장하지 않음**(닉네임만 표시용으로 저장).

## 기록 동기화 (프론트 `SonhaeSync`)
- 소셜 로그인 후 `GET /api/user/state` → 서버 기록을 기기에 적용(회차별 답안은 더 많이 푼 쪽을 병합), 없으면 기기 기록을 서버로 업로드.
- `localStorage.setItem/removeItem` 을 감지(`sonhae_*`·`partExam.v1.*`, 로그인·메타 제외)해 1.2초 디바운스로 `POST /api/user/state`. `pagehide`/`visibilitychange` 시 flush.
- 부팅 시 `GET /api/auth/me` 로 30일 세션을 확인해 로그인 화면 없이 이어서 시작한다(2026-12-26 부터는 세션이 없어도 로그인 화면을 자동으로 띄우지 않고 게스트로 홈을 바로 보여 준다 — 아래 「첫 화면 홈 바로 진입」 참고).

## AdMob 광고 훅 (웹 + 안드로이드 WebView 브릿지)
- 설정: 루트 `ads-config.json`, `dist/index.html` 의 `<meta name="admob-*">` 와 `window.SONHAE_AD_CONFIG`.
  - 앱 ID `ca-app-pub-8027085294061970~5869813195`
  - 전면 `채점_사주타로_전면` — `ca-app-pub-8027085294061970/8455100583`
  - 배너 `하단_고정_배너` — `ca-app-pub-8027085294061970/6031108065`
- 브릿지 계약 (안드로이드 `.aab` 쪽에서 구현):
  - `window.AndroidAd.showInterstitial(reason)` — reason `exam_result`(시험 채점 결과) · `drill_result`(OX 세트) · `part_result`(파트 세트) · `saju` · `tarot`. 광고 닫히면 `window.__sonhaeAdClosed(reason)` 호출(또는 Promise 반환). 20초 안전 타임아웃 있음.
  - `window.AndroidAd.requestReview()` — 시험 결과 합격 기준(손해·제3 각 60점 이상, OX·파트 60% 이상) 충족 시 기기당 1회 호출. Google Play In-App Review API 연결.
  - `window.AndroidAd.showBanner(unitId)`와 `hideBanner()`로 탭 화면과 풀이 화면의 표시 상태를 전환한다. Android가 배너 위치와 여백을 관리하며 웹에서는 하단 공간을 따로 확보하지 않는다.
  - 브릿지가 없는 웹에서는 모두 오류 없이 통과(즉시 결과 열림, 배너 숨김).
- 호출 지점: `showResult()`(회차 전체 채점 결과 시트 열기 직전 — `exam_result`, 결과 ID당 1회) · `dlFinishGrade()`(OX 세트 결과) · `part-study.js move('result')`(파트 세트 결과) · `rwGo()`(사주·타로 결과 보기 — 기존 `AndroidReward.showRewarded` 보다 `AndroidAd.showInterstitial` 우선). 결과 화면을 떠날 때의 전면광고(`exam_exit`)는 2026-12-24 제거.

## 배포
- 배포 스크립트: `/workspace/scratch/sonhae-auth/deploy.py` (dist 전체 해시 → `check-missing` → 변경분만 업로드 → `upsert-hashes` → manifest + `_worker.bundle` 로 deployments 생성, branch `main`).
- Cloudflare 대시보드 Direct Upload 로는 Functions 가 올라가지 않아 배포 API 로 직접 올린다.

## 네이버 로그인 연동 (2026-12-22)
- 네이버 개발자센터에 쪽집게 전용 앱 `보험설계사 쪽집게` 등록(사용자 폰에서 등록 — 원격 브라우저는 네이버 로그인 환경 차단).
- Cloudflare Pages `sonhae-exam` production·preview 환경변수에 `NAVER_CLIENT_ID`·`NAVER_CLIENT_SECRET` 추가 후 재배포(deployment `9241b0f1-6c50-4502-a245-1ea76b8c96c7`).
- 확인: `/api/auth/providers` → `{"kakao":true,"naver":true,"google":true}` · `/api/auth/naver/start?agree=1` → `nid.naver.com/oauth2.0/authorize?...&redirect_uri=https%3A%2F%2Fsonhae-exam.pages.dev%2Fapi%2Fauth%2Fnaver%2Fcallback`(네이버 로그인 화면 "보험설계사 쪽집게 로그인 중").
- 남은 것: 검수 요청(앱 로고 이미지 첨부 후).

## 변경 파일 (2026-12-22)
- `oauth/_worker.js` — 위 API·`/admin`·D1 연동 전체
- `dist/index.html` — AdMob 훅·배너·동기화(`SonhaeSync`)·회원 탈퇴 UI·세션 자동 복원·약관/개인정보처리방침 갱신
- `dist/part-study.js` — 파트 세트 결과 전에 전면광고 게이트
- `dist/sw.js` — 캐시 `sonhae-cbt-v20261222a`(이전 강의 캐시 `v20261221f-core` 재사용), `/account-delete.html` 추가
- `dist/privacy.html` · `dist/account-delete.html` — 개인정보처리방침(AdMob·탈퇴·보관기간), 계정 삭제 안내
- `ads-config.json`, `scripts/patch_20261222_auth_admin_ads.py` — 광고 설정·패치 기록


## 2026-12-26 수정 — 광고 미로드 재시도 · 미로드 회원별 집계 · 시험 채점 중복 제거 (sw v20261226a)
- **미로드 즉시 통과 완화**: `dist/index.html`의 `adGate`는 전면광고 호출 직후 0.8초 안에 닫힘 콜백이 오거나(즉시 닫힘 = 미로드) `showInterstitial()`이 false·예외면 바로 결과를 열지 않고, `광고를 불러오는 중이에요...` 안내(toast) 뒤 1.5초 있다가 `showInterstitial`을 **1회 더** 시도한다(`AD_RETRY_MAX=1`, `AD_RETRY_DELAY_MS=1500`). 두 번 모두 실패하면 그때 `ad_noload` 1회를 기록하고 결과를 연다. 20초 안전 타임아웃은 그대로라 무한 대기·영구 잠금은 없다(`ad_start`는 게이트당 1회, 성공 시 `ad_done` 1회).
- **회원별 `미로드 N`**: `USER_AD_METRIC_KEYS`에 `ad_noload`·`reward_noload`·`ad_start`·`reward_start`를 추가해 로그인 세션 uid 기준으로 `user_ad_metrics`에 귀속. `/admin` 가입자 목록 각 회원 행(데스크톱 광고 열 = `전면 N · 보상 N · 미로드 N`, 모바일 = `미로드 N` 주황 칩)에 표시. `summary`/`users[]` 응답에 `adNoload`·`rewardNoload`·`adStart`·`rewardStart`·`adNoloadTotal` 필드 추가(미로드 N = adNoload + rewardNoload).
- **`시험 N` 중복 제거**: 결과 시트를 다시 열어도 `exam_result`는 결과 ID(`resultId`)당 1회만 전송한다. 클라이언트가 detail에 `resultId`를 넣고 `localStorage.sonhae_exam_result_tracked.v1`(동기화 제외)로 기억한다. Worker `POST /api/user/event`도 같은 uid·`detail.resultId` 중복이면 저장하지 않고 `{ok:true, stored:false, duplicate:true}`를 돌려준다. `/api/admin/stats`는 시험 채점(오늘·전체·회원별·14일/주/월 추이)을 결과 ID로 중복 제거해 세고, 결과 ID가 없는 과거 기록은 `회차·과목·모드·점수` 조합으로 1회만 센다.
- **안드로이드(새 APK 필요분)**: `android-app/.../AndroidAdBridge.java`의 `onAdFailedToLoad`가 3초→6초→12초(최대 3회) 백오프로 전면광고를 자동 재로드한다. 이 Java 변경은 다음 APK 빌드(1.1.3 등)부터 적용되며, 이번 웹 배포에는 포함되지 않는다(웹 재시도·미로드 기록·집계는 즉시 반영).

## 2026-12-26 긴급 수정 — 앱 WebView 에서 웹 차단 화면이 뜨던 사고 (sw v20261226v5)

### 증상·원인
- 공식 앱(`com.ilhajob.sonhae`, 1.1.2)을 열면 첫 화면은 정상으로 뜨지만, 그 뒤 다시 들어가면 `webBlockedPage()`(Google Play 설치 안내)가 떴다.
- **근본 원인**: Android WebView 의 `WebSettings.setUserAgentString("… SonhaeAndroid/1.1.2")` 는 WebView 자신이 보내는 탐색·서브리소스에만 적용되고, **앱 WebView 안의 서비스 워커(sw.js)가 `fetch()` 로 보내는 요청에는 적용되지 않는다** — 그 요청은 WebView 기본 UA(`…; wv) … Version/4.0 …`)로 나가서 `SonhaeAndroid/` 토큰이 없다.
  - `oauth/_worker.js` 의 `isAppWebView()` 는 UA 의 `SonhaeAndroid/` 만 봤으므로 이 요청을 일반 웹으로 판정 → `webBlockedPage()`(HTTP 200) 반환.
  - `dist/sw.js` 의 `networkFirst` `valid(res)` 가 `status 200 && type basic` 만 확인해 그 차단 화면을 통과 → 앱 화면으로 내보내고 `CORE` 캐시(`/`·install 시드의 `/index.html`)에 덮어써 고착(차단 화면은 앱 JS 를 실행하지 않으니 스스로 풀리지 못함).
  - 서비스 워커가 활성화(`skipWaiting`+`clients.claim`)된 다음 탐색부터 발생하므로 "처음엔 되고 다시 들어가면 차단"으로 보인다.
- `GET /index.html` 은 Pages 가 `/` 로 308 리다이렉트하는데, 이전 `CORE_ASSETS` 시드는 `cache.add("/index.html")` 로 UA 없는(표식 없는) 요청을 보내 차단 화면이 시드될 수 있었다.

### 수정 (일반 웹 차단은 그대로 유지)
- `oauth/_worker.js`
  - 차단 응답에 `X-Sonhae-Blocked: 1` 헤더 추가(`webBlockedResponse()`), `Cache-Control: no-store, max-age=0`.
  - `isAppWebView()` 판별 보강: ① UA `SonhaeAndroid/` ② WebView 가 모든 요청에 붙이는 `X-Requested-With: com.ilhajob.sonhae` ③ `X-Sonhae-App: 1` + WebView 기본 UA(`; wv)`/`Version/4.0`) — ③은 앱 WebView 의 `sw.js` 만 붙인다(일반 브라우저 SW UA 에는 `wv` 가 없다).
  - `webBlockedPage()` 에 자가 복구 스크립트(`SITE_BLOCK_RECOVER`): `window.AndroidAd`/`AndroidOcr` 또는 UA `SonhaeAndroid/` 일 때만 Cache Storage·SW 등록을 비우고 `"/"` 로 다시 연다(15초 재발 방지). 일반 웹 브라우저에서는 아무것도 하지 않는다.
- `dist/sw.js` (`VERSION = "sonhae-cbt-v20261226v5"`)
  - `APP_WEBVIEW`(SW 자신의 UA 에 `SonhaeAndroid/`·`wv`·`Version/4.0` 이 있을 때)일 때만 `appAwareFetch()` 가 `X-Sonhae-App: 1` 을 붙인다.
  - `valid(res)` 에서 차단 응답(`X-Sonhae-Blocked`)을 제외 → 절대 내보내거나 캐시에 저장하지 않는다. 앱 WebView 가 차단 응답을 받으면 저장된 앱 본문으로 열고, 없으면 복구 페이지(`appRecoverResponse()`). 일반 브라우저 서비스 워커는 차단 화면을 그대로 보여 주고(캐시본으로 우회 불가), 캐시에는 저장하지 않는다.
  - install 시드: `cache.add()` → `seedCoreAsset()` (앱 표식 부착·차단 응답 거부). `CORE_ASSETS` 의 첫 항목을 `"/"` 로 바꾸고 시드 때 `"/"` 와 `"/index.html"` 두 키로 저장(308 회피).
  - `activate`: `purgeBlockedFromCore()` 로 이전에 캐시에 섞인 차단 화면(표식 헤더가 없어도 본문의 `Google Play에서 무료 설치` 로 판별) 삭제.
- 테스트: `tests/web-block.test.mjs` 48건(표식 헤더·판별 헤더·복구 스크립트 vm 실행), `tests/web-block-sw.test.mjs` 22건(실제 sw.js 를 Node 가짜 SW 전역에서 실행 + 실제 워커 차단 로직으로 통합 검증). 기존 `worker-auth-admin` 266 · `worker-photo-admin` 38 · `admin-pattern` 75 · `exam-result-ad` 147 · `photo-explain-ad-start` 51 · `splash-sw-reload` 43 · `ox-bank` 22 · `ocr-match` 5 · `platform-flag` 10 모두 PASS.

## 2026-12-26 첫 화면 홈 바로 진입 — 로그인 벽 제거·반만 잠그기 유지 (sw v20261226v6)

- **첫 진입**: 앱을 열면(로그인 전 `!lgSigned()`) 로그인 화면(`#login`)으로 덮지 않고 바로 홈(#scrHome — 기출·모의고사·OX 문제 풀기)이 보인다. `lgBoot()` 의 자동 `lgShow(false)`(그리고 `FORCE_LOGIN_BOOT` 강제 진입, 2026-12-16)을 제거하고, 서버 세션 확인 `GET /api/auth/me?platform=…` 결과가 없거나 실패하면 `lgBootGuest()` 로 기기 로그인 기록(`sonhae_login.v1`)만 정리하고 홈을 그대로 둔다. 세션이 살아 있으면 예전처럼 `lgEnter("social", …)` 로 로그인 화면 없이 이어서 시작한다.
- **반만 잠그기는 그대로**: `lgGate()`("기록·오답 저장을 위해 3초 로그인해 주세요" 토스트 + `lgShow(true)` 로그인 화면·닫기 ✕ 복귀)가 시험 제출·채점(`submitRound`, `showResult`, 학습 모드 마지막 문제 결과), 실전 모드 진입(`qExam`, `data-g="exam"`, 밴드 41·변액 7, `openQ` 의 `isExam`), 오답노트 탭(`goTab("notes")`), 영상 해설 재생(`[data-vod]`, `playVariable`), 사주·타로 결과(`sjGo`, `rw_tarot`), 사진 AI 해설(`peOpen`), 보상형 광고 전에 그대로 걸린다.
- **건드리지 않은 것**: 로그인 화면 닫기 ✕·약관 미체크 기본값·광고(AdMob) 트리거·관리자 `/admin` 3×3 패턴 인증·`isAppWebView` 3중 판별·`webBlockedResponse()`(X-Sonhae-Blocked)·`sw.js` 캐시 오염 방지(`seedCoreAsset`·`purgeBlockedFromCore`)·일반 웹 차단.
- **sw.js**: `VERSION = "sonhae-cbt-v20261226v6"`, `PREVIOUS_LESSONS = "sonhae-cbt-v20261226v5-core"`.
- **검증**: node 단위 테스트 11종 전부 PASS(admin-pattern 75 · exam-result-ad 147 · ocr-match 5 · ox-bank 23 · photo-explain-ad-start 51 · platform-flag 10 · splash-sw-reload 43 · web-block-sw 22 · web-block 48 · worker-auth-admin 266 · worker-photo-admin 38). Playwright: `tests/intro-browser.cjs`(첫 진입 홈·오프라인·감속 모션) PASS, `exams-browser`·`solve-back`·`tarot-browser`·`variable-integration` PASS. 새 검증 스크립트 `scratch/sonhae-auth/first-screen-verify.py` 44건 PASS(첫 진입 홈·문제 풀기·게이트 4종+`lgGate`·서버 세션 자동 로그인·남은 기록 정리).

## 관리자 회원별 시험점수 · 학습 푸시 엔진 (2026-12-26)
- **관리자 시험점수**: `GET /api/admin/stats` 의 각 회원(`users[]`)에 `examHistory`(최근 15건, 같은 `resultId`/회차·과목·모드·점수 조합 중복은 1회) 추가 — `{ts, track(손해보험/생명보험/변액보험), round, modeLabel(실전/학습), sScore, tScore, score, avgScore, right, total, status(fail/border/pass/unknown), statusLabel(과락·불합격/아슬아슬/안정 합격), failedSubjects[]}`. `/admin` 가입자 목록에 `시험점수` 열(최근 결과 배지)이 생기고, **회원 줄을 누르면** 최근 회차별 점수·과목·합격/과락 배지가 펼쳐진다(모바일은 기존 `⌄` 요약을 펼치면 같은 목록).
- **분류 기준(실제 합격 기준)**: 손해보험·생명보험은 손해(생명)·제3보험 각 60점 이상(하나라도 60점 미만 → 과락), 변액보험은 70점 이상. 합격컷 +8점 미만(60~68 / 70~78)은 `아슬아슬`, 그 이상은 `안정 합격`(푸시 보류).
- **푸시 규칙**: 마지막 시험 응시(가장 최근 `exam_result`) 기준 다음 시험일 사이클당 최대 2회 — 1차 `응시 +24시간`(야간 21:00~08:00 KST 이면 08:00 으로 이동), 2차 `다음 시험일 3일 전 10:00 KST`(1차와 최소 24시간 간격). 시험일이 지나면 중단, 새 `exam_result` 가 쌓이면 새 사이클(다시 최대 2회)로 재계산. 야간(21:00~08:00 KST)에는 dispatch 자체가 아무것도 보내지 않는다. 광고·결제·유료 유도 문구 0건 — 시험일정 + 본인 마지막 학습 결과 리마인드만.
- **시험 일정**: `oauth/_worker.js` 의 `EXAM_SCHEDULE_DEFAULT` (2026-12-26 확인분만). 손해보험 2026-12-29·30 + 2027년 1분기 일정(안, 2026-12-23 공지, 월 15회·총 45회), 생명보험 2027년 1월 PBT(1/11~14)·IBT(1/15, 1/18~22), 변액보험 2026-12-28~30(2027년 일정은 공고 전이라 비움). Pages 환경변수 `EXAM_SCHEDULE_JSON` 으로 덮어쓸 수 있다. 수험생이 `exam_date`(YYYY-MM-DD)를 보내면 그 날짜를 우선한다.
- **API**
  - `POST /api/push/register` (로그인 회원) `{token, platform?, examDate?, examTrack?}` → `push_tokens` upsert(enabled=1). `POST /api/push/optout` `{token?}` → enabled=0 (토큰이 없으면 이 회원의 모든 기기).
  - `GET /api/admin/push/preview` (관리자) → 발송 대기·예약·야간 대기·opt-out·중단·보류 대상과 1·2차 문구 미리보기(dry-run), `fcmConfigured`.
  - `POST /api/admin/push/dispatch` (관리자 세션 또는 `X-Push-Dispatch-Key` = `PUSH_DISPATCH_KEY`) → 지금 발송 가능한 대상만 처리. `FCM_SERVICE_ACCOUNT`(서비스 계정 JSON)가 있으면 FCM HTTP v1 로 실제 발송(`push_log.status='sent'`), 없으면 `dry` 로 기록. 야간이면 `{quiet:true, processed:0}`.
- **DB**: `push_tokens(uid, token, platform, enabled, exam_date, exam_track, updated_at)` · `push_log(id, uid, cycle_key, step, sent_at, status, payload, UNIQUE(uid, cycle_key, step))` — `oauth/schema.sql` 참고, 최초 요청 시 `CREATE TABLE IF NOT EXISTS` 로도 생성된다(원격 D1 적용 완료).
- **테스트**: `tests/exam-push.test.mjs` (분류·최대 2회·야간 금지·시험일 경과 중단·재응시 재시작·opt-out·관리자 중복 제거·미리보기·dispatch dry-run·대시보드 스크립트 문법).
- **FCM 발송 준비(남은 1회 작업)**: Firebase 프로젝트에서 Android 앱(`com.ilhajob.sonhae`) 등록 → `google-services.json` 을 `android-app/app/` 에 넣고 Gradle 에 `com.google.gms.google-services` 플러그인·`firebase-messaging` 의존성 추가 → `FirebaseMessagingService` 가 받은 토큰을 WebView `window.AndroidPush` 브리지로 넘겨 웹이 `POST /api/push/register` 호출 → 서비스 계정 키(JSON)를 Pages 시크릿 `FCM_SERVICE_ACCOUNT` 에 등록. `google-services.json`·서비스 계정 키가 생기기 전에는 가짜 파일·키를 만들지 않는다.

## FCM 실제 발송 연결 · /admin 14일 추이 막대 상세 (2026-12-27)

- **Firebase 프로젝트**: 기존 무료 Spark 프로젝트 `Ilhajob Mobile`(`ilhajob-mobile`, project_number `814557866842`)에 Android 앱 `com.ilhajob.sonhae`(앱 ID `1:814557866842:android:f3e869252b8a6aa06f2163`)를 추가 등록했다(같은 프로젝트에 `jp.sonpo.study`도 등록 — 일본판과 공유). `google-services.json`은 `android-app/app/google-services.json`.
- **Pages 시크릿**: `FCM_SERVICE_ACCOUNT`(프로젝트 `firebase-adminsdk-fbsvc@ilhajob-mobile.iam.gserviceaccount.com` 서비스 계정 JSON, `wrangler pages secret put FCM_SERVICE_ACCOUNT --project-name sonhae-exam`) 등록 → 이 배포에서 라이브 `/api/admin/push/preview` 의 `fcmConfigured: true` 확인. OAuth 토큰 교환 후 FCM HTTP v1 `messages:send` 에 가짜 토큰을 보내 `400 INVALID_ARGUMENT`(인증 통과) 응답까지 확인했다. 비공개 키 원본은 `/workspace/keys/firebase-fcm-ilhajob-mobile.json`(0600, 저장소 밖)에만 있고 채팅·로그·git 에는 없다.
- **Android 앱 1.1.3 (versionCode 8)**: Gradle 에 `com.google.gms.google-services` 4.4.2 · `com.google.firebase:firebase-messaging:25.1.3` 추가. `SonhaeFcmService`(FCM 수신·포그라운드 알림 표시), `SonhaePush`(토큰 보관, 알림 채널 `sonhae_study`, Android 13+ `POST_NOTIFICATIONS` 런타임 요청, 알림이 허용된 기기만 토큰 전달), `PushBridge`(`window.AndroidPush.getToken()`/`isEnabled()`). Manifest: `SonhaeFcmService`(MESSAGING_EVENT), `default_notification_channel_id=sonhae_study`.
- **웹 토큰 훅**: `dist/index.html` 끝에 `window.__sonhaePushToken(token)` 추가 — 앱이 토큰을 얻거나 갱신하면 `POST /api/push/register`(로그인 세션 필요, `{token, platform:"android"}`)로 등록한다. 앱은 홈 페이지 로드 완료(`onPageFinished`)·권한 허용 직후·포그라운드 복귀 때 토큰을 전달한다.
- **검증**: `:app:compileDebugJavaWithJavac` · `:app:bundleRelease :app:assembleRelease` 성공(서명 APK/AAB, `google_app_id=1:814557866842:android:f3e869252b8a6aa06f2163` 내장 확인). 전체 node 테스트 PASS(`exam-push` 126건 포함).
- **/admin 최근 14일 추이 막대 클릭 수치**: 카드 안에 `#chDetail` 요약 바 추가, 각 막대를 버튼(`.col.btn`)으로 바꿔 클릭/터치 시 `날짜 · 방문자 N명 · 시험 채점 N회 · 신규 가입 N명`(주: `YYYY-MM-DD ~ YYYY-MM-DD 주간`, 월: `YYYY-MM월`) 표시, 선택 막대 하이라이트(`.col.sel`), 키보드 Enter/Space·←/→·Home/End, 같은 막대 재클릭 시 선택 해제, 기간(일/주/월) 전환 시 선택 초기화. `dist/sw.js` VERSION `sonhae-cbt-v20261227v2`.
- **라이브 검증(Playwright, 25/25 PASS)**: 14일 막대 클릭 값이 `/api/admin/stats` 실제 값과 일치, 주·월 모드, 키보드 이동, 모바일 390×844 터치 표시, 페이지 오류 0. 캡처 `downloads/쪽집게_관리자_그래프클릭_20261227.png`.
