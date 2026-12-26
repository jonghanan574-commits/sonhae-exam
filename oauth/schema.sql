-- 보험설계사 쪽집게 D1 (sonhae-exam-db) 스키마 · 2026-12-22
--   wrangler d1 execute sonhae-exam-db --remote --file=oauth/schema.sql
--   또는 Cloudflare API POST /accounts/{account_id}/d1/database/{database_id}/query 로 문장별 실행
-- 데이터베이스: sonhae-exam-db (2387a0d7-edc2-4710-a044-fa0b6a833436)

CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,              -- SHA-256(JSON.stringify([provider, clientId, providerUserId])) — 원본 식별자·이메일 저장 안 함
  provider TEXT NOT NULL,            -- kakao | google | naver
  nick TEXT NOT NULL DEFAULT '',     -- 제공자 표시 닉네임(최대 20자)
  agreed INTEGER NOT NULL DEFAULT 0, -- 약관·개인정보처리방침 동의 여부
  created_at TEXT NOT NULL,          -- 가입 일시 (UTC ISO)
  last_seen_at TEXT NOT NULL,        -- 최근 접속 일시 (UTC ISO)
  visit_count INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS user_state (
  uid TEXT PRIMARY KEY,
  data TEXT NOT NULL,                -- JSON: {"keys":{"sonhae_exam50.v20261202":"…","sonhae_saju.v1":"…",…},"savedAt":"…"}
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL,
  kind TEXT NOT NULL,                -- exam_result | drill_result | part_result | saju | tarot
  detail TEXT,
  created_at TEXT NOT NULL
);

-- 회원 탈퇴 후 같은 쿠키로 계정이 되살아나지 않도록 남기는 표시(개인정보 없음, uid 해시만)
CREATE TABLE IF NOT EXISTS withdrawn (
  uid TEXT PRIMARY KEY,
  withdrawn_at TEXT NOT NULL
);

-- 익명 일별 지표 (2026-12-22): IP·이메일·전화·기기 식별자 없이 KST 날짜별 카운터만 저장
--   metric: uv_total(하루 첫 방문 1회, 로그인·비로그인) | pv_total | ad_start | ad_done | ad_fallback
CREATE TABLE IF NOT EXISTS daily_metrics (
  day TEXT NOT NULL,                 -- KST YYYY-MM-DD
  metric TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric)
);

-- 회원별 광고 완료 횟수 (2026-12-24): 로그인 세션(uid 해시)이 확인된 광고 완료만 1씩 누적.
--   metric: ad_done(전면완료) | reward_exam_done(모의고사 보상형완료) | reward_photo_done(사진 보상형완료)
--           | ad_noload(전면 미로드) | reward_noload(보상형 미로드) | ad_start(시작) | reward_start(보상형 시작) — 미로드·시작은 2026-12-26 추가
--   비로그인·익명 광고는 daily_metrics 에만 집계하며, 이 테이블 생성 이전의 과거 광고는 회원별 0으로 표시된다.
CREATE TABLE IF NOT EXISTS user_ad_metrics (
  uid TEXT NOT NULL,                 -- users.uid 와 같은 SHA-256 해시 (새 개인정보 없음)
  metric TEXT NOT NULL,              -- ad_done | reward_exam_done | reward_photo_done
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (uid, metric)
);

-- AI 사진 해설 일일 이용 횟수 (2026-12-23 · 1.1.0): 사진·문제 원문·해설은 저장하지 않는다.
CREATE TABLE IF NOT EXISTS photo_explain_usage (
  uid TEXT NOT NULL,
  day TEXT NOT NULL,                 -- KST YYYY-MM-DD
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (uid, day)
);

-- 관리자 2차 인증 3×3 패턴 (2026-12-25) — 평문 없이 salt + HMAC-SHA256(AUTH_SECRET, salt:pattern) 해시만 저장
--   id: 관리자 아이디(ADMIN_ID, 기본 ilhajob79). 최초 1회 1차 통과 뒤 2회 입력(확인)으로 등록된다.
CREATE TABLE IF NOT EXISTS admin_pattern (
  id TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 관리자 로그인 실패 횟수·잠금 (2026-12-25) — k = 'ip:<CF-Connecting-IP>'. 연속 5회 실패 → 15분 잠금.
CREATE TABLE IF NOT EXISTS admin_auth_guard (
  k TEXT PRIMARY KEY,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_uid ON events(uid);
CREATE INDEX IF NOT EXISTS idx_events_kind ON events(kind, created_at);
CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at);
CREATE INDEX IF NOT EXISTS idx_users_seen ON users(last_seen_at);

-- 학습 푸시 엔진 (2026-12-26) — 명시적으로 알림을 허용한 기기 토큰에만 발송, 광고·결제·유료 유도 문구 0건
--   token: FCM 등록 토큰(원문). uid 는 users.uid 와 같은 SHA-256 해시. enabled=0 이면 opt-out.
--   exam_date(선택): 수험생이 지정한 응시 예정일(YYYY-MM-DD, KST). 없으면 확인된 공식 시험일정(EXAM_SCHEDULE_DEFAULT) 사용.
CREATE TABLE IF NOT EXISTS push_tokens (
  uid TEXT NOT NULL,
  token TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'android',
  enabled INTEGER NOT NULL DEFAULT 1,
  exam_date TEXT,
  exam_track TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (uid, token)
);

-- 발송 기록 — 시험 응시(사이클)당 최대 2회(step 1·2). UNIQUE(uid, cycle_key, step) 로 중복 발송을 막는다.
--   status: sent(실제 FCM 발송) | dry(FCM_SERVICE_ACCOUNT 미설정 모의 기록) | error
CREATE TABLE IF NOT EXISTS push_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid TEXT NOT NULL,
  cycle_key TEXT NOT NULL,
  step INTEGER NOT NULL,
  sent_at TEXT NOT NULL,
  status TEXT NOT NULL,
  payload TEXT,
  UNIQUE(uid, cycle_key, step)
);
