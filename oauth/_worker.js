/* 보험설계사 쪽집게 (sonhae-exam.pages.dev) — Cloudflare Pages Functions (advanced mode _worker.js)
 *
 *  - /api/auth/*      소셜 로그인(카카오 · Google · 네이버) OAuth 2.0 · 세션 · 회원 탈퇴
 *  - /api/user/*      로그인 사용자별 학습 기록(시험 진도·오답·사주·타로) 동기화 · 이용 기록
 *  - /api/metrics/*   익명 일별 지표(방문자·전면광고 재생/완료) — 개인정보 미저장, daily_metrics 카운터
 *  - /api/admin/*     관리자 인증 · 가입자/이용 통계 JSON (아이디·비밀번호 1차 → 3×3 패턴 2차, 2026-12-25)
 *  - /admin           관리자 페이지 (관리자 쿠키 없으면 로그인·패턴 게이트)
 *  - 그 밖의 경로     기존 정적 파일을 env.ASSETS 로 그대로 넘김
 *
 * Pages 프로젝트 환경변수(설정 > 변수 및 보안 비밀):
 *   AUTH_SECRET            (필수, 세션·상태·관리자 쿠키 서명용 랜덤 키)
 *   KAKAO_REST_API_KEY / KAKAO_CLIENT_SECRET      (카카오 REST API 키 · 클라이언트 시크릿)
 *   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET       (Google OAuth 웹 클라이언트)
 *   NAVER_CLIENT_ID / NAVER_CLIENT_SECRET         (네이버 로그인 앱 — 준비되면 넣으면 바로 동작)
 *   ADMIN_PASSWORD_HASH    (선택, 기본값은 쪽집게 숨은 관리자와 같은 SHA-256 해시)
 * Pages Functions 바인딩:
 *   DB (D1: sonhae-exam-db — users / user_state / events / withdrawn)
 *
 * 제공자 콘솔에 등록해야 하는 리다이렉트 URI:
 *   https://sonhae-exam.pages.dev/api/auth/kakao/callback
 *   https://sonhae-exam.pages.dev/api/auth/google/callback
 *   https://sonhae-exam.pages.dev/api/auth/naver/callback
 */

const APP_ORIGIN = "https://sonhae-exam.pages.dev";
const OAUTH_COOKIE = "sonhae_oauth";
const SESSION_COOKIE = "sonhae_sid";
const ADMIN_COOKIE = "sonhae_admin";
const OAUTH_TTL_MS = 10 * 60 * 1000;
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const ADMIN_SECONDS = 12 * 60 * 60;
/* 앱의 숨은 관리자 모드(● 관리자)는 기기에 고정되므로, 서버 비밀번호 검증을 통과한 기기에는
 * remember:true 로 30일짜리 sonhae_admin 쿠키를 발급한다. 사용할 때마다 /api/admin/refresh 로 연장된다. */
const ADMIN_REMEMBER_SECONDS = 30 * 24 * 60 * 60;
const MAX_STATE_BYTES = 200000;
const MAX_EVENT_DETAIL = 2000;
const EVENT_KINDS = ["exam_result", "drill_result", "part_result", "saju", "tarot", "photo_explain", "photo_explain_db"];
/* 쪽집게 숨은 관리자(2026-12-07)와 같은 계정 — 비밀번호 평문은 어디에도 두지 않는다. */
const ADMIN_ID_DEFAULT = "ilhajob79";
const ADMIN_HASH_DEFAULT = "51711ab93caeb3f244f5614c83aa488610abf156924dc2df27db992da24b92ec";
/* 관리자 2차 인증 — 3×3 패턴 (2026-12-25)
 *  - 아이디·비밀번호(1차) 통과 뒤에는 서명된 단기 pending 쿠키(sonhae_admp2 · 10분)만 발급한다.
 *    관리자 세션(sonhae_admin)은 패턴까지 통과해야 발급한다.
 *  - 패턴은 D1 admin_pattern 에 salt + HMAC-SHA256(AUTH_SECRET, salt:pattern) 해시로만 저장한다(평문·프론트 비교 없음).
 *  - 같은 IP 에서 연속 5회 실패하면 15분 잠근다(admin_auth_guard). */
const ADMIN_PENDING_COOKIE = "sonhae_admp2";
const ADMIN_PENDING_SECONDS = 10 * 60;
const ADMIN_PATTERN_MIN_POINTS = 4;
const ADMIN_MAX_FAILS = 5;
const ADMIN_LOCK_MS = 15 * 60 * 1000;
const ADMIN_NODES = 9;
let ADMIN_SECURITY_READY = false;
const ADMIN_GUARD_MEM = new Map();   /* D1 미연결 환경 폴백 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

const PROVIDERS = {
  kakao: {
    id: "KAKAO_REST_API_KEY", secret: "KAKAO_CLIENT_SECRET", pkce: true, scope: "",
    authorize: "https://kauth.kakao.com/oauth/authorize",
    token: "https://kauth.kakao.com/oauth/token",
    user: "https://kapi.kakao.com/v2/user/me",
  },
  naver: {
    id: "NAVER_CLIENT_ID", secret: "NAVER_CLIENT_SECRET", pkce: false, scope: "",
    authorize: "https://nid.naver.com/oauth2.0/authorize",
    token: "https://nid.naver.com/oauth2.0/token",
    user: "https://openapi.naver.com/v1/nid/me",
  },
  google: {
    id: "GOOGLE_CLIENT_ID", secret: "GOOGLE_CLIENT_SECRET", pkce: true, scope: "openid",
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    user: "https://openidconnect.googleapis.com/v1/userinfo",
  },
};
const DEFAULT_NICK = { kakao: "카카오 수험생", naver: "네이버 수험생", google: "구글 수험생" };

const enc = new TextEncoder();
const dec = new TextDecoder();

/* ---------- base64url / hex ---------- */
function b64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(str) {
  const norm = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm + "===".slice((norm.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function hex(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}
function randomToken(n) {
  const b = new Uint8Array(n || 32);
  crypto.getRandomValues(b);
  return hex(b);
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/* ---------- crypto ---------- */
async function sha256(str) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(str)));
}
function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function sign(payload, secret) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return body + "." + b64url(sig);
}
async function unsign(token, secret) {
  if (!secret || !token || token.length > 4096) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot), sig = token.slice(dot + 1);
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    return JSON.parse(dec.decode(fromB64url(body)));
  } catch (e) {
    return null;
  }
}

/* ---------- cookies ---------- */
function readCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const s = part.trim();
    if (s.startsWith(name + "=")) return s.slice(name.length + 1);
  }
  return "";
}
function cookieHeader(name, value, path, maxAge) {
  return name + "=" + value + "; Path=" + path + "; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
}
function clearCookie(name, path) {
  return cookieHeader(name, "", path, 0);
}

/* ---------- responses ---------- */
const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};
function redirect(location, cookies) {
  const headers = new Headers(BASE_HEADERS);
  headers.set("Location", location);
  for (const c of cookies || []) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}
function json(obj, cookies, status) {
  const headers = new Headers(BASE_HEADERS);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const c of cookies || []) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(obj), { status: status || 200, headers });
}
function html(body, cookies, status) {
  const headers = new Headers(BASE_HEADERS);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Content-Security-Policy",
    "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'");
  headers.set("X-Frame-Options", "DENY");
  for (const c of cookies || []) headers.append("Set-Cookie", c);
  return new Response(body, { status: status || 200, headers });
}
async function readJson(request) {
  try {
    const text = await request.text();
    if (!text) return null;
    if (text.length > MAX_STATE_BYTES + 20000) return { __tooLarge: true };
    const o = JSON.parse(text);
    return (o && typeof o === "object") ? o : null;
  } catch (e) {
    return null;
  }
}

/* ---------- time helpers ---------- */
function isoNow() { return new Date().toISOString(); }
function kstDay(ms) {
  return new Date((typeof ms === "number" ? ms : Date.parse(ms || 0)) + KST_OFFSET_MS).toISOString().slice(0, 10);
}
function kstDayStart(offsetDays) {
  const now = Date.now() + KST_OFFSET_MS;
  const d = new Date(now);
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (offsetDays || 0)) - KST_OFFSET_MS;
  return new Date(start).toISOString();
}
/* KST 날짜 문자열(YYYY-MM-DD) 도우미 — 주별(월~일)·월별 추이 버킷용 (2026-12-23) */
function kstWeekStartDay(day) {
  const d = new Date(Date.parse(day + "T00:00:00+09:00") + KST_OFFSET_MS);
  const dow = (d.getUTCDay() + 6) % 7; /* 0=월요일 */
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow)).toISOString().slice(0, 10);
}
function addDaysDay(day, delta) {
  return new Date(Date.parse(day + "T00:00:00Z") + delta * 86400000).toISOString().slice(0, 10);
}
function kstDayIso(day) {
  return new Date(Date.parse(day + "T00:00:00+09:00")).toISOString();
}
/* 이달 예상 수익(추정) 단가 — 실제 수익은 Google AdMob 콘솔 공식 집계 기준 (2026-12-24 보정)
 *  - 전면광고 완료(daily_metrics.ad_done) 1회 ≈ 6원
 *  - 보상형 광고 완료(daily_metrics.reward_exam_done + reward_photo_done) 1회 ≈ 15원
 *  - 시험 채점(exam_result)·사진 해설(photo_explain/photo_explain_db) 이벤트는
 *    광고를 끝까지 본 횟수가 아니므로(채점만 해도 기록됨) 수익 추정에 쓰지 않는다.
 *  - 보상형 완료 카운터는 2026-12-24 08:45(웹 v20261224a 배포)부터 집계된다. */
const EST_KRW = { interstitial: 6, rewarded: 15 };
const REWARD_METRIC_KEYS = ["reward_exam_done", "reward_photo_done"];
const REWARD_TRACK_SINCE = "2026-12-24";
/* 회원별 광고 집계(user_ad_metrics) — 로그인 세션(sonhae_sid)이 확인된 광고 이벤트만 uid 해시별로 1씩 누적.
 * 2026-12-24: 완료(ad_done·reward_exam_done·reward_photo_done).
 * 2026-12-26: 미로드·시작(ad_noload·reward_noload·ad_start·reward_start)도 추가 — /admin 회원 행의 `미로드 N`(오프라인·광고차단 구분)용. */
const USER_AD_METRIC_KEYS = ["ad_done", "reward_exam_done", "reward_photo_done", "ad_noload", "reward_noload", "ad_start", "reward_start"];
/* 기본 닉네임(카카오 수험생 등) — /admin 가입자 목록에서 가입 순서 번호를 붙여 구분한다 */
const DEFAULT_NICK_BASES = Object.values(DEFAULT_NICK).concat(["수험생"]);

/* ---------- D1 helpers (DB 바인딩이 없어도 사이트가 죽지 않게 null 반환) ---------- */
async function dbRun(env, sql, params) {
  if (!env || !env.DB) return null;
  try { return await env.DB.prepare(sql).bind(...(params || [])).run(); } catch (e) { return null; }
}
async function dbFirst(env, sql, params) {
  if (!env || !env.DB) return null;
  try { return await env.DB.prepare(sql).bind(...(params || [])).first(); } catch (e) { return null; }
}
async function dbAll(env, sql, params) {
  if (!env || !env.DB) return [];
  try {
    const r = await env.DB.prepare(sql).bind(...(params || [])).all();
    return (r && r.results) || [];
  } catch (e) { return []; }
}
function dbReady(env) { return !!(env && env.DB); }

/* ---------- provider config ---------- */
function providerConfig(provider, env) {
  const p = PROVIDERS[provider];
  if (!p) return null;
  const id = String((env && env[p.id]) || "").trim();
  const secret = String((env && env[p.secret]) || "").trim();
  if (!id || !secret) return null;
  return { id, secret, redirect: APP_ORIGIN + "/api/auth/" + provider + "/callback" };
}
function cleanNick(v) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
}
function parseProfile(provider, data) {
  if (!data || typeof data !== "object") return null;
  if (provider === "kakao") {
    const id = typeof data.id === "number" && Number.isSafeInteger(data.id) && data.id > 0 ? String(data.id) : "";
    const nick = (data.kakao_account && data.kakao_account.profile && data.kakao_account.profile.nickname) ||
      (data.properties && data.properties.nickname) || "";
    return { id, nick };
  }
  if (provider === "naver") {
    if (data.resultcode !== "00" || !data.response) return null;
    return { id: data.response.id ? String(data.response.id) : "", nick: data.response.nickname || data.response.name || "" };
  }
  if (provider === "google") {
    return { id: typeof data.sub === "string" ? data.sub : "", nick: data.name || "" };
  }
  return null;
}

/* ---------- session helpers ---------- */
async function sessionFromRequest(request, env) {
  if (!env || !env.AUTH_SECRET) return null;
  const s = await unsign(readCookie(request, SESSION_COOKIE), env.AUTH_SECRET);
  if (!s || !s.p || !s.u || !s.e || Date.now() > s.e) return null;
  return s;
}
/* ---------- 접속 환경(앱/웹) 기록 (2026-12-25) ----------
 * 프런트가 /api/auth/me?platform= · /api/metrics/hit · /api/user/event · /api/user/state 본문에
 * platform: "app" | "web" 을 보내면(앱 = window.AndroidAd 브리지 있음) 회원별 최근 접속 환경을
 * users.last_platform 에 저장한다. 기존 회원처럼 값이 없으면 NULL → 관리자 화면 '미확인'. */
let PLATFORM_COL_READY = false;
async function ensurePlatformColumn(env) {
  if (PLATFORM_COL_READY || !dbReady(env)) return;
  try { await dbRun(env, "ALTER TABLE users ADD COLUMN last_platform TEXT"); } catch (e) {}
  PLATFORM_COL_READY = true;
}
function cleanPlatform(v) {
  const p = typeof v === "string" ? v.trim().toLowerCase() : "";
  return (p === "app" || p === "web") ? p : "";
}
async function saveLastPlatform(env, uid, platform) {
  if (!uid || !platform || !dbReady(env)) return;
  await ensurePlatformColumn(env);
  try { await dbRun(env, "UPDATE users SET last_platform = ? WHERE uid = ?", [platform, uid]); } catch (e) {}
}

/* 로그인 세션이 실제 회원(또는 탈퇴하지 않은 회원)인지 확인하며, 필요하면 지난 쿠키 로그인을 회원으로 승격한다. */
async function currentUser(request, env) {
  const s = await sessionFromRequest(request, env);
  if (!s) return null;
  if (!dbReady(env)) return { uid: s.u, provider: s.p, nick: s.n || DEFAULT_NICK[s.p] || "수험생", agreed: s.a === 1, created_at: null, last_seen_at: null };
  let row = await dbFirst(env, "SELECT uid, provider, nick, agreed, created_at, last_seen_at, visit_count FROM users WHERE uid = ?", [s.u]);
  if (!row) {
    const tomb = await dbFirst(env, "SELECT uid FROM withdrawn WHERE uid = ?", [s.u]);
    if (tomb) return null;
    const now = isoNow();
    const nick = cleanNick(s.n) || DEFAULT_NICK[s.p] || "수험생";
    await dbRun(env,
      "INSERT OR IGNORE INTO users (uid, provider, nick, agreed, created_at, last_seen_at, visit_count) VALUES (?,?,?,?,?,?,1)",
      [s.u, s.p, nick, s.a === 1 ? 1 : 0, now, now]);
    row = await dbFirst(env, "SELECT uid, provider, nick, agreed, created_at, last_seen_at, visit_count FROM users WHERE uid = ?", [s.u]);
  }
  if (!row) return null;
  const now = isoNow();
  const lastMs = Date.parse(row.last_seen_at || 0) || 0;
  if (Date.now() - lastMs > 60000) {
    await dbRun(env, "UPDATE users SET last_seen_at = ?, visit_count = visit_count + 1 WHERE uid = ?", [now, s.u]);
    row.last_seen_at = now;
  }
  return row;
}

/* ---------- auth handlers ---------- */
async function start(provider, url, env) {
  const p = PROVIDERS[provider];
  const clear = clearCookie(OAUTH_COOKIE, "/api/auth");
  const back = (reason) => redirect(APP_ORIGIN + "/?oauth_error=" + reason + "&provider=" + provider, [clear]);
  const c = providerConfig(provider, env);
  if (!c || !env.AUTH_SECRET) return back("setup");

  const state = randomToken(32);
  const verifier = p.pkce ? randomToken(32) : "";
  const agree = url.searchParams.get("agree") === "1" ? 1 : 0;

  const ap = new URLSearchParams({
    response_type: "code",
    client_id: c.id,
    redirect_uri: c.redirect,
    state: state,
  });
  if (p.scope) ap.set("scope", p.scope);
  if (p.pkce) {
    ap.set("code_challenge", b64url(await sha256(verifier)));
    ap.set("code_challenge_method", "S256");
  }
  const flow = await sign({ s: state, v: verifier, p: provider, a: agree, e: Date.now() + OAUTH_TTL_MS }, env.AUTH_SECRET);
  return redirect(p.authorize + "?" + ap.toString(), [cookieHeader(OAUTH_COOKIE, flow, "/api/auth", OAUTH_TTL_MS / 1000)]);
}

async function callback(provider, url, request, env) {
  const p = PROVIDERS[provider];
  const clear = clearCookie(OAUTH_COOKIE, "/api/auth");
  const fail = (reason) => redirect(APP_ORIGIN + "/?oauth_error=" + reason + "&provider=" + provider, [clear]);

  const c = providerConfig(provider, env);
  if (!c || !env.AUTH_SECRET) return fail("setup");

  const flow = await unsign(readCookie(request, OAUTH_COOKIE), env.AUTH_SECRET);
  const states = url.searchParams.getAll("state");
  if (!flow || flow.p !== provider || !flow.e || Date.now() > flow.e) return fail("state");
  if (states.length !== 1 || !safeEqual(states[0], flow.s)) return fail("state");
  if (url.searchParams.get("error")) return fail("cancel");
  const codes = url.searchParams.getAll("code");
  if (codes.length !== 1 || !codes[0] || codes[0].length > 4096) return fail("failed");

  let profile = null;
  try {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code: codes[0],
      redirect_uri: c.redirect,
      client_id: c.id,
      client_secret: c.secret,
    });
    if (p.pkce && flow.v) body.set("code_verifier", flow.v);
    if (provider === "naver") body.set("state", states[0]);

    const tr = await fetch(p.token, {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        "Accept": "application/json",
      },
      body: body.toString(),
    });
    if (!tr.ok) return fail("failed");
    const tj = await tr.json();
    if (!tj || typeof tj.access_token !== "string" || !tj.access_token) return fail("failed");

    const ur = await fetch(p.user, {
      method: "GET",
      redirect: "manual",
      headers: { "Authorization": "Bearer " + tj.access_token, "Accept": "application/json" },
    });
    if (!ur.ok) return fail("failed");
    profile = parseProfile(provider, await ur.json());
  } catch (e) {
    return fail("failed");
  }
  if (!profile || !profile.id) return fail("failed");

  /* 제공자 고유 ID 는 일방향 해시로만 보관한다 (이메일·이름·토큰은 저장하지 않음). */
  const uid = hex(await sha256(JSON.stringify([provider, c.id, profile.id])));
  const nick = cleanNick(profile.nick) || DEFAULT_NICK[provider] || "수험생";
  const agreed = flow.a === 1 ? 1 : 0;

  if (dbReady(env)) {
    const now = isoNow();
    /* 탈퇴했던 사람이 다시 로그인하면 새 가입으로 본다 (이전 데이터는 이미 삭제됨). */
    await dbRun(env, "DELETE FROM withdrawn WHERE uid = ?", [uid]);
    await dbRun(env,
      "INSERT INTO users (uid, provider, nick, agreed, created_at, last_seen_at, visit_count) VALUES (?,?,?,?,?,?,1) " +
      "ON CONFLICT(uid) DO UPDATE SET provider = excluded.provider, nick = excluded.nick, agreed = excluded.agreed, " +
      "last_seen_at = excluded.last_seen_at, visit_count = users.visit_count + 1",
      [uid, provider, nick, agreed, now, now]);
  }

  const sid = await sign(
    { p: provider, u: uid, n: nick, a: agreed, e: Date.now() + SESSION_SECONDS * 1000 },
    env.AUTH_SECRET
  );
  const q = new URLSearchParams({ oauth: "ok", provider: provider });
  return redirect(APP_ORIGIN + "/?" + q.toString(), [clear, cookieHeader(SESSION_COOKIE, sid, "/", SESSION_SECONDS)]);
}

async function me(request, env) {
  if (!env.AUTH_SECRET) return json({ ok: false });
  const s = await sessionFromRequest(request, env);
  if (!s) return json({ ok: false });
  const row = await currentUser(request, env);
  if (!row) return json({ ok: false, withdrawn: true }, [clearCookie(SESSION_COOKIE, "/")]);
  /* 접속 환경(앱/웹) — 프런트가 보낸 ?platform= 값을 그대로 검증해 회원별 최근 접속 환경으로 저장 */
  const platform = cleanPlatform(new URL(request.url).searchParams.get("platform"));
  if (platform) await saveLastPlatform(env, s.u, platform);
  return json({
    ok: true,
    provider: row.provider || s.p,
    nick: row.nick || s.n || DEFAULT_NICK[s.p] || "수험생",
    uid: s.u,
    agreed: s.a === 1,
    createdAt: row.created_at || null,
    lastSeenAt: row.last_seen_at || null,
  });
}

function logout() {
  return json({ ok: true }, [clearCookie(SESSION_COOKIE, "/")]);
}

async function withdraw(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok: false, error: "login_required" }, null, 401);
  const s = await sessionFromRequest(request, env);
  const uid = u.uid || (s && s.u);
  if (dbReady(env)) {
    const now = isoNow();
    await ensureMetricsTable(env);
    await dbRun(env, "DELETE FROM user_state WHERE uid = ?", [uid]);
    await dbRun(env, "DELETE FROM events WHERE uid = ?", [uid]);
    await dbRun(env, "DELETE FROM photo_explain_usage WHERE uid = ?", [uid]);
    await dbRun(env, "DELETE FROM user_ad_metrics WHERE uid = ?", [uid]);
    await dbRun(env, "DELETE FROM users WHERE uid = ?", [uid]);
    /* 같은 쿠키로 다시 들어와도 회원이 되살아나지 않도록 탈퇴 표시만 남긴다 (개인정보 없음). */
    await dbRun(env, "INSERT INTO withdrawn (uid, withdrawn_at) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET withdrawn_at = excluded.withdrawn_at", [uid, now]);
  }
  return json({ ok: true, deleted: true }, [clearCookie(SESSION_COOKIE, "/")]);
}

function providersStatus(env) {
  const out = {};
  for (const k of Object.keys(PROVIDERS)) out[k] = !!(providerConfig(k, env) && env.AUTH_SECRET);
  return json(out);
}

/* ---------- user data (per-user sync) ---------- */
async function getState(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok: false, error: "login_required" }, null, 401);
  const row = dbReady(env)
    ? await dbFirst(env, "SELECT data, updated_at FROM user_state WHERE uid = ?", [u.uid])
    : null;
  let state = null;
  if (row && row.data) { try { state = JSON.parse(row.data); } catch (e) { state = null; } }
  return json({ ok: true, uid: u.uid, state: state, updatedAt: row ? row.updated_at : null });
}

async function postState(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok: false, error: "login_required" }, null, 401);
  const body = await readJson(request);
  if (body && body.__tooLarge) return json({ ok: false, error: "too_large" }, null, 413);
  if (!body || !body.keys || typeof body.keys !== "object") return json({ ok: false, error: "bad_request" }, null, 400);
  const platform = cleanPlatform(body.platform);
  const cleaned = {};
  let count = 0;
  for (const k of Object.keys(body.keys)) {
    if (typeof k !== "string" || k.length > 120) continue;
    if (!(k.indexOf("sonhae_") === 0 || k.indexOf("partExam.v1.") === 0)) continue;
    if (k === "sonhae_login.v1" || k === "sonhae_login.prev.v1" || k === "sonhae_sync.v1" || k === "sonhae_reward.v1" || k === "sonhae_ignore_metrics") continue;
    const v = body.keys[k];
    if (typeof v !== "string" || v.length > 120000) continue;
    cleaned[k] = v;
    count++;
    if (count > 300) break;
  }
  const data = JSON.stringify({ keys: cleaned, savedAt: isoNow() });
  if (data.length > MAX_STATE_BYTES) return json({ ok: false, error: "too_large" }, null, 413);
  const now = isoNow();
  if (dbReady(env)) {
    await dbRun(env,
      "INSERT INTO user_state (uid, data, updated_at) VALUES (?,?,?) ON CONFLICT(uid) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      [u.uid, data, now]);
    await dbRun(env, "UPDATE users SET last_seen_at = ? WHERE uid = ?", [now, u.uid]);
    if (platform) await saveLastPlatform(env, u.uid, platform);
  }
  return json({ ok: true, updatedAt: now });
}

async function postEvent(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok: false, error: "login_required" }, null, 401);
  const body = await readJson(request);
  if (!body || EVENT_KINDS.indexOf(body.kind) < 0) return json({ ok: false, error: "bad_request" }, null, 400);
  /* 관리자 본인 기기·브라우저의 이용 기록은 통계(events)에서 제외한다.
   * 학습·운세 결과 표시와 개인 기록 sync(/api/user/state)는 그대로 유지된다. */
  const adminSess = await adminSession(request, env);
  if (adminSess || ignoreMetricsRequested(request, body)) return json({ ok: true, stored: false, ignored: "admin" });
  const platform = cleanPlatform(body.platform);
  let detail = "";
  if (body.detail != null) {
    detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    if (detail.length > MAX_EVENT_DETAIL) detail = detail.slice(0, MAX_EVENT_DETAIL);
  }
  const now = isoNow();
  if (dbReady(env)) {
    /* 2026-12-26: 같은 채점 결과(exam_result · detail.resultId)는 회원당 1회만 저장 — 결과 시트 재열람·중복 전송 방지. */
    if (body.kind === "exam_result" && detail) {
      try {
        const d = JSON.parse(detail);
        const rid = d && typeof d.resultId === "string" ? d.resultId : "";
        if (rid && rid.length <= 80) {
          const dup = await dbFirst(env, "SELECT id FROM events WHERE uid = ? AND kind = 'exam_result' AND json_extract(detail, '$.resultId') = ? LIMIT 1", [u.uid, rid]);
          if (dup) return json({ ok: true, stored: false, duplicate: true });
        }
      } catch (e) {}
    }
    await dbRun(env, "INSERT INTO events (uid, kind, detail, created_at) VALUES (?,?,?,?)", [u.uid, body.kind, detail, now]);
    await dbRun(env, "UPDATE users SET last_seen_at = ? WHERE uid = ?", [now, u.uid]);
    if (platform) await saveLastPlatform(env, u.uid, platform);
  }
  return json({ ok: true, stored: true });
}

/* ---------- 익명 일별 지표 (daily_metrics) ----------
 *  개인정보(IP·이메일·전화번호·기기 식별자)는 받지도 저장하지도 않는다.
 *  KST 날짜별 anonymous counter 만 1씩 증가한다. */
/* 2026-12-24: 미로드·스킵 진단 카운터 추가 — ad_noload(전면 미로드·실패·타임아웃·즉시닫힘) ·
 * reward_start(보상형 실제 재생 시작) · reward_noload(보상형 미로드·표시 실패) · reward_early(보상형 중도 닫김).
 * 기존 완료·수익 카운터(ad_done·reward_exam_done·reward_photo_done)는 그대로 유지한다. */
const METRIC_KEYS = ["uv_total", "pv_total", "ad_start", "ad_done", "ad_fallback", "reward_exam_done", "reward_photo_done", "ad_noload", "reward_start", "reward_noload", "reward_early"];
let METRICS_TABLE_READY = false;
async function ensureMetricsTable(env) {
  if (METRICS_TABLE_READY || !dbReady(env)) return;
  const r1 = await dbRun(env,
    "CREATE TABLE IF NOT EXISTS daily_metrics (day TEXT NOT NULL, metric TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric))");
  /* 회원별 광고 완료 횟수(2026-12-24) — uid 는 기존 회원 식별 해시 그대로, 새 개인정보 없음 */
  const r2 = await dbRun(env,
    "CREATE TABLE IF NOT EXISTS user_ad_metrics (uid TEXT NOT NULL, metric TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY (uid, metric))");
  if (r1 && r2) METRICS_TABLE_READY = true;
}
/* 관리자 본인 기기·브라우저의 집계 제외 (2026-12-23)
 *  - 유효한 관리자 세션 쿠키(sonhae_admin)가 있거나
 *  - 요청 헤더 X-Sonhae-Ignore-Metrics: 1 또는 본문 ignore_metrics=true/1 플래그가 있으면
 *    daily_metrics·events 를 올리지 않고 ignored:"admin" 으로 응답한다. (개인정보 저장 없음) */
function ignoreMetricsRequested(request, body) {
  const h = request.headers.get("X-Sonhae-Ignore-Metrics");
  if (h && (h.trim() === "1" || h.trim().toLowerCase() === "true")) return true;
  if (body && (body.ignore_metrics === 1 || body.ignore_metrics === true || body.ignoreMetrics === 1 || body.ignoreMetrics === true)) return true;
  return false;
}
/* 자동화·테스트·검색 봇 UA 는 방문자 집계에서 제외 (2026-12-23)
 *  - HeadlessChrome / Playwright / Puppeteer / Lighthouse / Selenium / WebDriver / 크롤러·봇.
 *  - 앱 WebView UA(SonhaeAndroid/x.y.z) 와 일반 모바일 브라우저 UA 는 그대로 집계한다. */
const BOT_UA_RE = /HeadlessChrome|Playwright|Puppeteer|Lighthouse|PhantomJS|Selenium|WebDriver|googlebot|bingbot|yandexbot|duckduckbot|baiduspider|applebot|slurp|crawler|spider|yeti\/|\bbot\b|bot\//i;
function isBotUserAgent(request) {
  const ua = request.headers.get("user-agent") || "";
  return BOT_UA_RE.test(ua);
}
async function metricsHit(request, env) {
  const body = await readJson(request);
  const metric = body && typeof body.metric === "string" ? body.metric : "";
  const platform = cleanPlatform(body && body.platform);
  if (METRIC_KEYS.indexOf(metric) < 0) return json({ ok: false, error: "bad_request" }, null, 400);
  if (isBotUserAgent(request)) return json({ ok: true, stored: false, ignored: "bot" });
  const adminSess = await adminSession(request, env);
  if (adminSess || ignoreMetricsRequested(request, body)) return json({ ok: true, stored: false, ignored: "admin" });
  if (!dbReady(env)) return json({ ok: true, stored: false });
  await ensureMetricsTable(env);
  const r = await dbRun(env,
    "INSERT INTO daily_metrics (day, metric, count) VALUES (?,?,1) ON CONFLICT(day, metric) DO UPDATE SET count = count + 1",
    [kstDay(Date.now()), metric]);
  /* 회원별 광고 완료 횟수 — 로그인 세션 쿠키가 유효하고 실제 회원일 때만 uid 해시별로 +1.
   * 본문에 uid 를 넣어 보내도 신뢰하지 않는다(세션만 사용). 비로그인·익명 광고는 daily_metrics 에만 집계. */
  let userAttributed = false;
  if (USER_AD_METRIC_KEYS.indexOf(metric) >= 0) {
    const sess = await sessionFromRequest(request, env);
    if (sess && sess.u) {
      const owner = await dbFirst(env, "SELECT uid FROM users WHERE uid = ?", [sess.u]);
      if (owner) {
        const ur = await dbRun(env,
          "INSERT INTO user_ad_metrics (uid, metric, count, updated_at) VALUES (?,?,1,?) ON CONFLICT(uid, metric) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at",
          [sess.u, metric, isoNow()]);
        userAttributed = !!ur;
      }
    }
  }
  /* 로그인 세션이 있으면 방문·광고 지표를 보낸 프런트의 접속 환경(앱/웹)도 최근 접속 환경으로 기록 */
  if (platform) {
    const sessP = await sessionFromRequest(request, env);
    if (sessP && sessP.u) await saveLastPlatform(env, sessP.u, platform);
  }
  return json({ ok: true, stored: !!r, userAttributed: userAttributed });
}

/* ---------- AI 사진 해설 (POST /api/photo-explain, 2026-12-23 · 1.1.0) ----------
 *  - 로그인한 회원만 호출할 수 있다(서버에서 강제 · 1인 하루 횟수 제한 · 서비스 전체 상한).
 *  - 사진 · 판독문 · 해설은 요청 메모리에서 OpenAI로 중계만 하고 저장하지 않는다.
 *    D1에는 일일 이용 횟수(uid · 날짜 · 횟수)만, events 에는 신뢰도 · 응답 시간만 남긴다.
 *  - 환경변수: OPENAI_API_KEY(secret), PHOTO_EXPLAIN_ENABLED=1, PHOTO_EXPLAIN_MODEL(gpt-5.4-mini),
 *    PHOTO_EXPLAIN_REASONING(low), PHOTO_EXPLAIN_MAX_TOKENS(1500), PHOTO_EXPLAIN_DETAIL(auto),
 *    PHOTO_DAILY_USER_LIMIT(20), PHOTO_DAILY_CAP(300)
 */
const PHOTO_MAX_BODY = 1600000;          /* 요청 본문(JSON) 최대 길이 */
const PHOTO_MAX_BYTES = 1048576;         /* 디코딩한 이미지 최대 1MB */
const PHOTO_USER_LIMIT_DEFAULT = 20;     /* 1인 하루 이용 횟수 */
const PHOTO_CAP_DEFAULT = 300;           /* 서비스 전체 하루 상한 */
const PHOTO_TIMEOUT_MS = 25000;
const PHOTO_DISCLAIMER = "AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다.";
let PHOTO_TABLE_READY = false;

async function ensurePhotoTable(env) {
  if (PHOTO_TABLE_READY || !dbReady(env)) return;
  const r = await dbRun(env,
    "CREATE TABLE IF NOT EXISTS photo_explain_usage (uid TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY (uid, day))");
  if (r) PHOTO_TABLE_READY = true;
}

const PHOTO_SYSTEM_PROMPT = [
  "너는 대한민국 손해보험·생명보험 설계사 자격시험(손해보험설계사) 문제를 풀이하는 AI 해설가다.",
  "아래 규칙을 반드시 지킨다.",
  "",
  "1. 사진에 보이는 글자만 근거로 문제와 보기를 판독한다. 사진에 여러 문제가 보이면 가장 위에 있는 문제 하나만 다룬다.",
  "2. 글자가 흐리거나 가려져 확실하지 않으면 confidence를 \"low\"로 두고, 추측을 사실처럼 쓰지 않는다. 문제·보기를 판독할 수 없으면 predicted_answer를 \"판독불가\"로 한다.",
  "2-1. 사진이 시험 문제가 아니거나(앱 대시보드·통계·설정 화면, 글자 없는 사진 등) 문제 지문과 보기 ①~⑤를 판독할 수 없으면 predicted_answer를 \"판독불가\", confidence를 \"low\"로 하고, question_summary에는 사진에서 확인되는 것과 문제가 보이지 않는다는 점을 한 줄(60자 이내)로만 적는다. 이때 core_explanation은 판독할 수 없는 이유만 1~2문장으로 짧게 쓰고, wrong_choices와 key_points는 빈 배열([])로 둔다(장문 해설·정답 추측 금지).",
  "3. predicted_answer에는 보기 번호 하나만 적는다(예: \"③\").",
  "4. core_explanation은 왜 그 답인지 단계별로 설명한다. ① 문제의 쟁점 → ② 적용되는 약관·법조문·수치 → ③ 보기 대입 → ④ 결론 순서로, 수험생이 이해할 수 있는 쉬운 말로 350~700자. 시험 기준과 일반 상식이 다르면 시험 기준을 우선한다.",
  "5. wrong_choices에는 정답이 아닌 보기 각각을 choice(\"①\" 등)와 reason(왜 틀렸는지 1~2문장)으로 적는다. 사진에서 확인할 수 없는 보기는 넣지 않는다.",
  "6. key_points에는 꼭 외워야 할 핵심 조문·수치·암기 포인트를 2~5개 적는다.",
  "7. 교재 원문을 길게 옮기지 않고, 해설은 네가 새로 쓴다. 문제 원문·교재 내용을 재배포하는 용도로 쓰지 않는다.",
  "8. disclaimer에는 \"AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다.\" 문장을 포함한다.",
  "9. 모든 출력은 한국어. 지정한 JSON 스키마만 출력한다.",
  "10. 보험 시험 기준에서 계약 후 알릴 의무(위험변경·증가 통지의무)는 보험회사가 위험을 다시 판단해야 할 만큼 위험이 커지는 변경(피보험자의 직업·직무 변경, 이륜자동차·원동기장치자전거의 지속적 사용, 위험한 취미·용도 변경 등)으로 판단하고, 주소 변경·보험료 납입방법 변경·보험수익자 변경처럼 계약 관리·절차에 관한 사항과 구별한다."
].join("\n");
const PHOTO_USER_PROMPT = "첨부한 사진의 문제를 풀고 상세 해설을 JSON으로 출력해 주세요. predicted_answer에는 보기 번호 하나만 적어 주세요.";
const PHOTO_SCHEMA = {
  name: "photo_explain",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["question_summary", "predicted_answer", "confidence", "core_explanation", "wrong_choices", "key_points", "disclaimer"],
    properties: {
      question_summary: { type: "string", description: "핵심 질문 한 줄 요약(80자 이내)" },
      predicted_answer: { type: "string", description: "보기 번호 하나(예: ③). 판독 불가면 판독불가" },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      core_explanation: { type: "string", description: "단계별 상세 설명(350~700자)" },
      wrong_choices: {
        type: "array", description: "정답이 아닌 보기별 오답 이유. 판독 불가면 빈 배열",
        items: {
          type: "object", additionalProperties: false,
          required: ["choice", "reason"],
          properties: { choice: { type: "string" }, reason: { type: "string" } }
        }
      },
      key_points: { type: "array", items: { type: "string" }, description: "암기 포인트 2~5개. 판독 불가면 빈 배열" },
      disclaimer: { type: "string" }
    }
  }
};

function photoClip(v, max) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
}
function sanitizePhotoResult(out) {
  const confidence = out && (out.confidence === "high" || out.confidence === "medium" || out.confidence === "low") ? out.confidence : "low";
  const wrong = [];
  if (out && Array.isArray(out.wrong_choices)) {
    for (const w of out.wrong_choices) {
      if (!w || typeof w !== "object" || wrong.length >= 4) continue;
      const choice = photoClip(w.choice, 24), reason = photoClip(w.reason, 300);
      if (!choice || !reason) continue;
      wrong.push({ choice, reason });
    }
  }
  const points = [];
  if (out && Array.isArray(out.key_points)) {
    for (const k of out.key_points) {
      if (points.length >= 5) break;
      const t = photoClip(k, 200);
      if (t) points.push(t);
    }
  }
  return {
    question_summary: photoClip(out && out.question_summary, 160),
    predicted_answer: photoClip(out && out.predicted_answer, 12) || "판독불가",
    confidence,
    core_explanation: photoClip(out && out.core_explanation, 1600),
    wrong_choices: wrong,
    key_points: points,
    disclaimer: photoClip(out && out.disclaimer, 240) || PHOTO_DISCLAIMER
  };
}

async function photoExplain(request, env) {
  /* 인증: 일반 회원은 OAuth 세션(sonhae_sid), 관리자는 서버가 비밀번호로 검증해 발급한
   * 관리자 세션 쿠키(sonhae_admin)로 통과한다. 클라이언트 플래그만으로는 절대 우회할 수 없다.
   * 관리자 세션은 로그인 요구·일일 횟수 제한·전체 상한·이용 기록 기록을 적용하지 않는다. */
  const adminSess = await adminSession(request, env);
  const u = adminSess ? null : await currentUser(request, env);
  if (!adminSess && !u) return json({ ok: false, error: "login_required" }, null, 401);
  if (String(env.PHOTO_EXPLAIN_ENABLED || "0") !== "1") return json({ ok: false, error: "disabled" }, null, 503);
  const key = String(env.OPENAI_API_KEY || "").trim();
  if (!key) return json({ ok: false, error: "not_configured" }, null, 503);
  if (!adminSess && !dbReady(env)) return json({ ok: false, error: "not_configured" }, null, 503);

  const clen = Number(request.headers.get("content-length") || 0);
  if (clen > PHOTO_MAX_BODY) return json({ ok: false, error: "image_too_large" }, null, 413);
  let raw = "";
  try { raw = await request.text(); } catch (e) { raw = ""; }
  if (raw.length > PHOTO_MAX_BODY) return json({ ok: false, error: "image_too_large" }, null, 413);
  let body = null;
  try { body = JSON.parse(raw); } catch (e) { body = null; }
  const img = body && typeof body.image === "string" ? body.image : "";
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(img);
  if (!m) return json({ ok: false, error: "invalid_image" }, null, 400);
  const bytes = Math.floor(m[2].length * 3 / 4) - (m[2].endsWith("==") ? 2 : m[2].endsWith("=") ? 1 : 0);
  if (bytes > PHOTO_MAX_BYTES) return json({ ok: false, error: "image_too_large" }, null, 413);

  /* D1 일일 한도 — 사진·문제 원문은 절대 저장하지 않는다 (uid·날짜·횟수만). 관리자 세션은 한도 없음 */
  if (!adminSess) {
    await ensurePhotoTable(env);
    const day = kstDay(Date.now());
    const cap = Number(env.PHOTO_DAILY_CAP || PHOTO_CAP_DEFAULT) || PHOTO_CAP_DEFAULT;
    const limit = Number(env.PHOTO_DAILY_USER_LIMIT || PHOTO_USER_LIMIT_DEFAULT) || PHOTO_USER_LIMIT_DEFAULT;
    const total = await dbFirst(env, "SELECT COALESCE(SUM(count),0) AS n FROM photo_explain_usage WHERE day = ?", [day]);
    if (Number(total && total.n) >= cap) return json({ ok: false, error: "daily_cap" }, null, 429);
    const mine = await dbFirst(env, "SELECT count FROM photo_explain_usage WHERE uid = ? AND day = ?", [u.uid, day]);
    if (Number(mine && mine.count) >= limit) {
      return json({ ok: false, error: "limit_reached", limit, resetAt: new Date(Date.parse(kstDayStart(0)) + 86400000).toISOString() }, null, 429);
    }
    await dbRun(env,
      "INSERT INTO photo_explain_usage (uid, day, count, updated_at) VALUES (?,?,1,?) " +
      "ON CONFLICT(uid, day) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at",
      [u.uid, day, isoNow()]);
  }

  /* OpenAI 호출 — 이미지·결과를 로그/DB/캐시에 남기지 않는다 */
  const started = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PHOTO_TIMEOUT_MS);
  let data = null;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: ctl.signal,
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: String(env.PHOTO_EXPLAIN_MODEL || "gpt-5.4-mini"),
        reasoning_effort: String(env.PHOTO_EXPLAIN_REASONING || "low"),
        max_completion_tokens: Number(env.PHOTO_EXPLAIN_MAX_TOKENS || 1500),
        store: false,
        response_format: { type: "json_schema", json_schema: PHOTO_SCHEMA },
        messages: [
          { role: "system", content: PHOTO_SYSTEM_PROMPT },
          { role: "user", content: [
            { type: "text", text: PHOTO_USER_PROMPT },
            { type: "image_url", image_url: { url: img, detail: String(env.PHOTO_EXPLAIN_DETAIL || "auto") } }
          ] }
        ]
      })
    });
    if (!res.ok) {
      clearTimeout(timer);
      return json({ ok: false, error: res.status === 429 ? "ai_busy" : "ai_error" }, null, 502);
    }
    data = await res.json();
  } catch (e) {
    clearTimeout(timer);
    return json({ ok: false, error: ctl.signal.aborted ? "ai_timeout" : "ai_error" }, null, ctl.signal.aborted ? 504 : 502);
  }
  clearTimeout(timer);

  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  let out = null;
  try { out = JSON.parse(content); } catch (e) { out = null; }
  if (!out || typeof out !== "object") return json({ ok: false, error: "ai_bad_output" }, null, 502);

  const ms = Date.now() - started;
  const result = sanitizePhotoResult(out);

  /* 이용 기록에는 신뢰도·응답 시간만 남긴다 (문제·해설·사진 없음). 관리자 세션·집계 제외 대상은 남기지 않는다. */
  try {
    if (!adminSess && u && !ignoreMetricsRequested(request, body)) {
      await dbRun(env, "INSERT INTO events (uid, kind, detail, created_at) VALUES (?,?,?,?)",
        [u.uid, "photo_explain", JSON.stringify({ confidence: result.confidence, ms }), isoNow()]);
      await dbRun(env, "UPDATE users SET last_seen_at = ? WHERE uid = ?", [isoNow(), u.uid]);
    }
  } catch (e) {}

  return json(Object.assign({ ok: true, elapsed_ms: ms }, result));
}

/* ---------- admin ---------- */
async function ensureAdminSecurityTables(env) {
  if (ADMIN_SECURITY_READY || !dbReady(env)) return dbReady(env);
  const r1 = await dbRun(env, "CREATE TABLE IF NOT EXISTS admin_pattern (id TEXT PRIMARY KEY, hash TEXT NOT NULL, salt TEXT NOT NULL, updated_at TEXT NOT NULL)");
  const r2 = await dbRun(env, "CREATE TABLE IF NOT EXISTS admin_auth_guard (k TEXT PRIMARY KEY, fails INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)");
  if (r1 && r2) ADMIN_SECURITY_READY = true;
  return !!(r1 && r2);
}
function adminIdWanted(env) { return String(env.ADMIN_ID || ADMIN_ID_DEFAULT); }
function adminClientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}
/* 3×3 패턴 검증: 4~9개의 서로 다른 칸(0~8) 번호를 "0-4-8-2" 형태로 정규화. 형식이 틀리면 null */
function normalizePattern(p) {
  if (!Array.isArray(p) || p.length < ADMIN_PATTERN_MIN_POINTS || p.length > ADMIN_NODES) return null;
  const seen = {};
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const v = p[i];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= ADMIN_NODES) return null;
    if (seen[v]) return null;
    seen[v] = 1; out.push(v);
  }
  return out.join("-");
}
/* 패턴은 평문으로 저장하지 않는다 — salt + 서버 비밀키(AUTH_SECRET) HMAC-SHA256 해시 */
async function hashAdminPattern(patternStr, salt, env) {
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(String(env.AUTH_SECRET || "")),
    enc.encode("sonhae-admin-pattern:v1:" + salt + ":" + patternStr)));
  return hex(sig);
}
async function adminPatternRow(env, id) {
  if (!dbReady(env)) return null;
  await ensureAdminSecurityTables(env);
  return await dbFirst(env, "SELECT id, hash, salt, updated_at FROM admin_pattern WHERE id = ?", [id]);
}
/* 실패 횟수·잠금 — IP 별로 D1 admin_auth_guard 에 저장(연속 5회 실패 → 15분 잠금) */
async function guardRead(env, ip) {
  let rec;
  if (dbReady(env)) {
    await ensureAdminSecurityTables(env);
    const row = await dbFirst(env, "SELECT fails, locked_until FROM admin_auth_guard WHERE k = ?", ["ip:" + ip]);
    rec = row ? { fails: Number(row.fails) || 0, until: Number(row.locked_until) || 0 } : { fails: 0, until: 0 };
  } else {
    rec = ADMIN_GUARD_MEM.get(ip) || { fails: 0, until: 0 };
  }
  if (rec.until && Date.now() >= rec.until) rec = { fails: 0, until: 0 };
  return rec;
}
async function guardWrite(env, ip, rec) {
  if (dbReady(env)) {
    await dbRun(env, "INSERT INTO admin_auth_guard (k, fails, locked_until, updated_at) VALUES (?,?,?,?) ON CONFLICT(k) DO UPDATE SET fails = excluded.fails, locked_until = excluded.locked_until, updated_at = excluded.updated_at",
      ["ip:" + ip, rec.fails, rec.until, isoNow()]);
  } else {
    ADMIN_GUARD_MEM.set(ip, rec);
  }
}
async function guardClear(env, ip) {
  if (dbReady(env)) await dbRun(env, "DELETE FROM admin_auth_guard WHERE k = ?", ["ip:" + ip]);
  else ADMIN_GUARD_MEM.delete(ip);
}
async function guardFail(env, ip) {
  const rec = await guardRead(env, ip);
  rec.fails += 1;
  if (rec.fails >= ADMIN_MAX_FAILS) rec.until = Date.now() + ADMIN_LOCK_MS;
  await guardWrite(env, ip, rec);
  return { fails: rec.fails, until: rec.until, remaining: Math.max(0, ADMIN_MAX_FAILS - rec.fails) };
}
function adminLockedResponse(until) {
  const retryAfterSec = Math.max(1, Math.ceil((until - Date.now()) / 1000));
  return json({ ok: false, error: "locked", lockedUntil: new Date(until).toISOString(), retryAfterSec: retryAfterSec }, null, 429);
}
function adminSession(request, env) {
  if (!env || !env.AUTH_SECRET) return Promise.resolve(null);
  return unsign(readCookie(request, ADMIN_COOKIE), env.AUTH_SECRET).then((s) => {
    if (!s || s.a !== 1 || !s.e || Date.now() > s.e) return null;
    return s;
  });
}
/* 1차(아이디·비밀번호)만 통과한 상태의 단기 서명 쿠키 — 관리자 API 권한이 없다 */
async function adminPendingSession(request, env) {
  if (!env || !env.AUTH_SECRET) return null;
  const s = await unsign(readCookie(request, ADMIN_PENDING_COOKIE), env.AUTH_SECRET);
  if (!s || s.p !== 1 || !s.e || Date.now() > s.e) return null;
  return s;
}
async function issueAdminCookie(env, remember) {
  const ttl = remember ? ADMIN_REMEMBER_SECONDS : ADMIN_SECONDS;
  const token = await sign({ a: 1, e: Date.now() + ttl * 1000, rem: remember ? 1 : 0 }, env.AUTH_SECRET);
  return { token, ttl, expiresAt: new Date(Date.now() + ttl * 1000).toISOString() };
}
/* 1단계 — 아이디·비밀번호 확인. 성공해도 sonhae_admin 은 발급하지 않고 패턴 단계(pending)로 넘긴다. */
async function adminLogin(request, env) {
  if (!env.AUTH_SECRET) return json({ ok: false, error: "setup" }, null, 503);
  const ip = adminClientIp(request);
  const g = await guardRead(env, ip);
  if (g.until && Date.now() < g.until) return adminLockedResponse(g.until);
  const body = await readJson(request);
  const id = body && typeof body.id === "string" ? body.id.trim() : "";
  const pw = body && typeof body.password === "string" ? body.password : "";
  const wantId = adminIdWanted(env);
  const wantHash = String(env.ADMIN_PASSWORD_HASH || ADMIN_HASH_DEFAULT).toLowerCase();
  const gotHash = pw ? hex(await sha256(pw)) : "";
  if (!id || !pw || !safeEqual(id, wantId) || !safeEqual(gotHash, wantHash)) {
    const f = await guardFail(env, ip);
    if (f.until) return adminLockedResponse(f.until);
    return json({ ok: false, error: "invalid", remaining: f.remaining }, null, 401);
  }
  /* remember:true — 앱의 숨은 관리자 모드에서 보낸 요청. 패턴까지 통과하면 30일 세션으로 발급한다. */
  const remember = !!(body && (body.remember === true || body.remember === 1 || body.remember === "1"));
  const row = await adminPatternRow(env, wantId);
  const ttl = ADMIN_PENDING_SECONDS;
  const token = await sign({ p: 1, e: Date.now() + ttl * 1000, rem: remember ? 1 : 0 }, env.AUTH_SECRET);
  return json({ ok: true, stage: "pattern", needsSetup: !row, remember: remember },
    [cookieHeader(ADMIN_PENDING_COOKIE, token, "/", ttl)]);
}
/* 2단계(등록된 경우) — 3×3 패턴을 서버에서 검증하고, 맞으면 sonhae_admin 세션을 발급한다. */
async function adminPatternVerify(request, env) {
  if (!env.AUTH_SECRET) return json({ ok: false, error: "setup" }, null, 503);
  const pend = await adminPendingSession(request, env);
  if (!pend) return json({ ok: false, error: "login_required" }, null, 401);
  const ip = adminClientIp(request);
  const g = await guardRead(env, ip);
  if (g.until && Date.now() < g.until) return adminLockedResponse(g.until);
  const body = await readJson(request);
  const pat = normalizePattern(body && body.pattern);
  if (!pat) return json({ ok: false, error: "bad_pattern", minPoints: ADMIN_PATTERN_MIN_POINTS }, null, 400);
  const wantId = adminIdWanted(env);
  const row = await adminPatternRow(env, wantId);
  if (!row) return json({ ok: false, error: "pattern_not_set", needsSetup: true }, null, 409);
  const got = await hashAdminPattern(pat, row.salt, env);
  if (!safeEqual(got, String(row.hash).toLowerCase())) {
    const f = await guardFail(env, ip);
    if (f.until) return adminLockedResponse(f.until);
    return json({ ok: false, error: "wrong_pattern", remaining: f.remaining }, null, 401);
  }
  await guardClear(env, ip);
  const remember = pend.rem === 1;
  const sess = await issueAdminCookie(env, remember);
  return json({ ok: true, stage: "done", remember: remember, expiresAt: sess.expiresAt },
    [cookieHeader(ADMIN_COOKIE, sess.token, "/", sess.ttl), clearCookie(ADMIN_PENDING_COOKIE, "/")]);
}
/* 2단계(최초 1회 등록) — 등록된 패턴이 없을 때만, 1차 통과 직후 2회 입력(확인 포함)으로 저장한다. */
async function adminPatternSetup(request, env) {
  if (!env.AUTH_SECRET) return json({ ok: false, error: "setup" }, null, 503);
  const pend = await adminPendingSession(request, env);
  if (!pend) return json({ ok: false, error: "login_required" }, null, 401);
  if (!dbReady(env)) return json({ ok: false, error: "db_not_configured" }, null, 503);
  const wantId = adminIdWanted(env);
  const existing = await adminPatternRow(env, wantId);
  if (existing) return json({ ok: false, error: "already_registered" }, null, 409);
  const body = await readJson(request);
  const pat = normalizePattern(body && body.pattern);
  const conf = normalizePattern(body && body.confirm);
  if (!pat || !conf) return json({ ok: false, error: "bad_pattern", minPoints: ADMIN_PATTERN_MIN_POINTS }, null, 400);
  if (pat !== conf) return json({ ok: false, error: "pattern_mismatch" }, null, 400);
  const salt = randomToken(16);
  const hash = await hashAdminPattern(pat, salt, env);
  const saved = await dbRun(env, "INSERT INTO admin_pattern (id, hash, salt, updated_at) VALUES (?,?,?,?)", [wantId, hash, salt, isoNow()]);
  if (!saved) return json({ ok: false, error: "save_failed" }, null, 500);
  await guardClear(env, adminClientIp(request));
  const remember = pend.rem === 1;
  const sess = await issueAdminCookie(env, remember);
  return json({ ok: true, stage: "done", registered: true, remember: remember, expiresAt: sess.expiresAt },
    [cookieHeader(ADMIN_COOKIE, sess.token, "/", sess.ttl), clearCookie(ADMIN_PENDING_COOKIE, "/")]);
}
function adminPatternCancel() {
  return json({ ok: true }, [clearCookie(ADMIN_PENDING_COOKIE, "/")]);
}
/* 관리자 세션 슬라이딩 연장 — 유효한 sonhae_admin 쿠키가 있을 때만 같은 등급(12시간/기억 30일)으로 재발급 */
async function adminRefresh(request, env) {
  if (!env.AUTH_SECRET) return json({ ok: false, error: "setup" }, null, 503);
  const s = await adminSession(request, env);
  if (!s) return json({ ok: false, error: "admin_required" }, null, 401);
  const remember = s.rem === 1;
  const ttl = remember ? ADMIN_REMEMBER_SECONDS : ADMIN_SECONDS;
  const token = await sign({ a: 1, e: Date.now() + ttl * 1000, rem: remember ? 1 : 0 }, env.AUTH_SECRET);
  return json({ ok: true, remember, expiresAt: new Date(Date.now() + ttl * 1000).toISOString() }, [cookieHeader(ADMIN_COOKIE, token, "/", ttl)]);
}
function adminLogout() {
  return json({ ok: true }, [clearCookie(ADMIN_COOKIE, "/")]);
}

let ADMIN_STATS_CACHE = { at: 0, data: null };
const ADMIN_STATS_TTL_MS = 15000;   /* 짧은 인메모리 캐시 — 새로고침(?refresh=1)은 우회 */
/* 2026-12-26: 시험 채점(exam_result) 중복 제거 키 — 새 기록은 detail.resultId, 과거 기록(결과 ID 없음)은 회차·과목·모드·점수 조합.
 * 같은 결과 시트를 다시 열어 보낸 중복 exam_result 를 관리자 통계에서 1회만 세기 위해 사용한다. */
const EXAM_DEDUP_SQL_KEY = "COALESCE(json_extract(detail,'$.resultId'), 'l:'||COALESCE(json_extract(detail,'$.round'),'')||':'||COALESCE(json_extract(detail,'$.track'),'')||':'||COALESCE(json_extract(detail,'$.mode'),'')||':'||COALESCE(json_extract(detail,'$.sScore'),'')||':'||COALESCE(json_extract(detail,'$.tScore'),''))";
function examDedupKey(detail) {
  try {
    const d = typeof detail === "string" ? JSON.parse(detail) : detail;
    if (d && typeof d === "object") {
      if (typeof d.resultId === "string" && d.resultId) return d.resultId;
      const v = (x) => (x == null ? "" : String(x));
      return "l:" + v(d.round) + ":" + v(d.track) + ":" + v(d.mode) + ":" + v(d.sScore) + ":" + v(d.tScore);
    }
  } catch (e) {}
  return "l:::::";
}
/* ================= 시험 점수 분류 · 학습 푸시 엔진 (2026-12-26) =================
 *  - 분류: 실제 합격 기준 그대로 — 손해보험·생명보험은 손해(생명)·제3보험 각 60점 이상(하나라도 60점 미만이면 과락),
 *          변액보험은 70점 이상. 합격컷 +8점 미만(60~68 / 70~78)은 '아슬아슬', 그 이상은 '안정 합격'(푸시 보류).
 *  - 발송 규칙: 마지막 시험 응시(가장 최근 exam_result) 시점 기준 다음 시험일 사이클당 최대 2회
 *      1차 = 응시 + 24시간 뒤(야간 21:00~08:00 KST 제외)
 *      2차 = 다음 시험일 3일 전 10:00 KST(1차와 최소 24시간 간격, 야간 제외)
 *    시험일이 지나면 남은 푸시는 보내지 않는다. 새 exam_result 가 쌓이면 새 사이클(다시 최대 2회)로 재계산.
 *  - 광고·결제·유료 유도 문구 0건. 명시적으로 알림을 허용(enabled=1)한 기기 토큰에만 발송(opt-out 가능).
 *  - FCM_SERVICE_ACCOUNT(서비스 계정 JSON) 환경변수가 있을 때만 실제 FCM HTTP v1 발송, 없으면 dry-run 으로 push_log 에 기록. */
const PUSH_QUIET_START_HOUR = 21;   /* KST 21:00 ~ 다음날 08:00 발송 금지 */
const PUSH_QUIET_END_HOUR = 8;
const PUSH_BORDER_MARGIN = 8;       /* 합격컷 +8점 미만 → 아슬아슬 */
const PUSH_STEP1_DELAY_MS = 24 * 60 * 60 * 1000;
const PUSH_STEP2_DAYS_BEFORE = 3;
const PUSH_MAX_PER_CYCLE = 2;

/* 시험 일정 — 2026-12-26 확인된 공식 일정만 입력한다(확인 못 한 회차는 넣지 않음).
 *  - damage: 손해보험협회 모집종사자 공지 '2027년 1분기(1~3월) 자격시험 일정(안)'(2026-12-23 게시) + 2026-12-29·30
 *  - life: 생명보험협회 자격시험센터 2027년 1월 PBT(1/11~14)·IBT(1/15, 1/18~22) 시험일정 (2026-12-26 확인)
 *  - variable: 생명보험협회 자격시험센터 변액보험(IBT) 2026년 12월 시험일정(12/28~30). 2027년 일정은 아직 공고 전이라 비움.
 *  일정이 새로 나오면 이 배열만 고치거나 Pages 환경변수 EXAM_SCHEDULE_JSON 으로 덮어쓴다. */
const EXAM_SCHEDULE_DEFAULT = {
  updatedAt: "2026-12-26",
  source: {
    damage: "손해보험협회 모집종사자 공지 2027년 1분기 설계사 자격시험 일정(안, 2026-12-23) + 2026-12-29·30",
    life: "생명보험협회 자격시험센터 2027년 1월 PBT·IBT 시험일정 (2026-12-26 확인)",
    variable: "생명보험협회 자격시험센터 변액보험(IBT) 2026년 12월 시험일정 (2027년 일정은 공고 전)",
  },
  damage: [
    "2026-12-29", "2026-12-30",
    "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15",
    "2027-01-18", "2027-01-19", "2027-01-20", "2027-01-21", "2027-01-22", "2027-01-26", "2027-01-27", "2027-01-28",
    "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-11", "2027-02-12", "2027-02-15", "2027-02-16", "2027-02-17",
    "2027-02-18", "2027-02-19", "2027-02-22", "2027-02-23", "2027-02-24", "2027-02-25", "2027-02-26",
    "2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12", "2027-03-15", "2027-03-16", "2027-03-17",
    "2027-03-18", "2027-03-19", "2027-03-23", "2027-03-24", "2027-03-25", "2027-03-26", "2027-03-30",
  ],
  life: [
    "2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15",
    "2027-01-18", "2027-01-19", "2027-01-20", "2027-01-21", "2027-01-22",
  ],
  variable: ["2026-12-28", "2026-12-29", "2026-12-30"],
};
function examSchedule(env) {
  try {
    if (env && env.EXAM_SCHEDULE_JSON) {
      const o = JSON.parse(env.EXAM_SCHEDULE_JSON);
      if (o && Array.isArray(o.damage) && Array.isArray(o.life) && Array.isArray(o.variable)) return o;
    }
  } catch (e) {}
  return EXAM_SCHEDULE_DEFAULT;
}
const TRACK_LABEL = { damage: "손해보험", life: "생명보험", variable: "변액보험" };
function parseExamDetail(detail) {
  try { const d = typeof detail === "string" ? JSON.parse(detail) : detail; return d && typeof d === "object" ? d : null; } catch (e) { return null; }
}
const _numOrNull = (v) => (typeof v === "number" && Number.isFinite(v)) ? v : (typeof v === "string" && v.trim() !== "" && Number.isFinite(+v) ? +v : null);
/* exam_result detail → 채점 분류. 점수가 없으면 status:"unknown" */
function classifyExamDetail(detail) {
  const d = parseExamDetail(detail);
  if (!d) return null;
  const rawTrack = String(d.track || "").toLowerCase();
  const track = rawTrack === "life" ? "life" : rawTrack === "variable" ? "variable" : ((rawTrack === "damage" || rawTrack === "sonhae") ? "damage" : "");
  if (!track) return null;
  const mode = typeof d.mode === "string" ? d.mode : "";
  const modeLabel = mode === "exam" ? "실전" : mode === "learn" ? "학습" : mode === "ox" ? "OX" : mode === "part" ? "영역" : mode;
  const round = Number.isFinite(+d.round) ? +d.round : null;
  const right = _numOrNull(d.right), total = _numOrNull(d.total);
  let sScore = _numOrNull(d.sScore), tScore = _numOrNull(d.tScore);
  if (sScore == null && right != null && total != null && total > 0) sScore = Math.round(right * 100 / total); /* 변액 학습 모드처럼 점수 대신 정답 수만 오는 기록 */
  const passCut = track === "variable" ? 70 : 60;
  const borderCut = passCut + PUSH_BORDER_MARGIN;
  const primaryName = track === "life" ? "생명보험" : "손해보험";
  const base = { track, trackLabel: TRACK_LABEL[track], round, mode, modeLabel, right, total, passCut, borderCut, resultId: typeof d.resultId === "string" ? d.resultId : "" };
  if (track === "variable") {
    if (sScore == null) return Object.assign(base, { sScore: null, tScore: null, score: null, sumScore: null, avgScore: null, ok: false, status: "unknown", statusLabel: "채점 없음", failedSubjects: [] });
    const ok = sScore >= passCut;
    const status = !ok ? "fail" : (sScore < borderCut ? "border" : "pass");
    return Object.assign(base, {
      sScore, tScore: null, score: sScore, sumScore: sScore, avgScore: sScore, ok, status,
      statusLabel: status === "fail" ? "불합격" : status === "border" ? "아슬아슬" : "안정 합격",
      failedSubjects: ok ? [] : [{ name: "변액보험", score: sScore }],
    });
  }
  if (sScore == null || tScore == null) return Object.assign(base, { sScore, tScore, score: null, sumScore: null, avgScore: null, ok: false, status: "unknown", statusLabel: "채점 없음", failedSubjects: [] });
  const failedSubjects = [];
  if (sScore < passCut) failedSubjects.push({ name: primaryName, score: sScore });
  if (tScore < passCut) failedSubjects.push({ name: "제3보험", score: tScore });
  const score = Math.min(sScore, tScore);
  const ok = sScore >= passCut && tScore >= passCut;
  const status = !ok ? "fail" : (score < borderCut ? "border" : "pass");
  return Object.assign(base, {
    sScore, tScore, score, sumScore: sScore + tScore, avgScore: Math.round((sScore + tScore) / 2), ok, status,
    statusLabel: status === "fail" ? "과락" : status === "border" ? "아슬아슬" : "안정 합격", failedSubjects,
  });
}
function kstHourOf(ms) { return new Date(ms + KST_OFFSET_MS).getUTCHours(); }
function kstAt(day, hour, minute) {
  return Date.parse(day + "T" + String(hour).padStart(2, "0") + ":" + String(minute || 0).padStart(2, "0") + ":00+09:00");
}
function isQuietHourKst(ms) {
  const h = kstHourOf(ms);
  return h >= PUSH_QUIET_START_HOUR || h < PUSH_QUIET_END_HOUR;
}
/* 야간(21:00~08:00 KST)이면 받을 수 있는 가장 가까운 발송 시각(08:00 KST)으로 미룬다 */
function nextAllowedSendTime(ms) {
  const h = kstHourOf(ms);
  if (h >= PUSH_QUIET_START_HOUR) return kstAt(addDaysDay(kstDay(ms), 1), PUSH_QUIET_END_HOUR, 0);
  if (h < PUSH_QUIET_END_HOUR) return kstAt(kstDay(ms), PUSH_QUIET_END_HOUR, 0);
  return ms;
}
function examDateLabel(day) {
  const p = String(day || "").split("-");
  if (p.length !== 3) return "";
  const dow = ["일", "월", "화", "수", "목", "금", "토"][new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()];
  return (+p[1]) + "월 " + (+p[2]) + "일(" + dow + ")";
}
function nextExamDateFor(track, afterDay, schedule, override) {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override) && override >= afterDay) return override;
  const list = (schedule && schedule[track]) || [];
  for (const d of list) if (typeof d === "string" && d > afterDay) return d;
  return null;
}
/* 푸시 문구 — 시험일정 + 본인 마지막 학습 결과 리마인드만. 광고·결제·유료 유도 0건. */
function buildPushMessage(cls, opts) {
  const step = opts.step;
  const examLabel = opts.examDate ? examDateLabel(opts.examDate) : "";
  const roundText = cls.round ? " " + cls.round + "회" : "";
  const subjectName = cls.track === "variable" ? "변액보험" : (cls.track === "life" ? "생명보험" : (cls.mode === "learn" ? "손해보험" : "손해보험"));
  const failedText = cls.failedSubjects && cls.failedSubjects.length ? cls.failedSubjects.map((f) => f.name + " " + f.score + "점").join(" · ") : (cls.score + "점");
  let title, body;
  if (step === 1) {
    title = "쪽집게 학습 리마인드";
    if (cls.status === "fail") {
      body = "마지막 " + subjectName + roundText + " 모의고사가 " + (cls.track === "variable" ? cls.score + "점으로 불합격" : failedText + "으로 과락") + "이에요." +
        (examLabel ? " 다음 시험(" + examLabel + ") 전까지" : "") + " 오답 5문제만 다시 잡아봐요!";
    } else {
      body = "마지막 " + subjectName + roundText + " 점수가 " + cls.score + "점으로 아슬아슬해요!" +
        (examLabel ? " 다음 시험(" + examLabel + ") 전에" : "") + " 1회 더 풀면 훨씬 든든해요.";
    }
  } else {
    const dLeft = opts.daysLeft;
    title = examLabel ? "시험 D-" + dLeft + " · 쪽집게" : "쪽집게 학습 리마인드";
    if (cls.status === "fail") {
      body = (examLabel ? examLabel + " 시험까지 " + dLeft + "일 남았어요. " : "") + "마지막 " + subjectName + " 모의고사는 " + cls.score + "점(" + cls.statusLabel + "). 오늘 오답부터 다시 잡아봐요!";
    } else {
      body = (examLabel ? examLabel + " 시험까지 " + dLeft + "일. " : "") + "마지막 점수 " + cls.score + "점, 아슬아슬했죠. 오늘 1회 더 풀면 훨씬 든든해요!";
    }
  }
  return { title, body };
}
/* 한 회원의 마지막 시험 결과 + 기기 토큰 + 발송 기록 → 발송 계획(최대 2단계). DB 없이 계산만 하는 함수. */
function buildPushPlan(opts) {
  const now = opts.nowMs;
  const uid = opts.uid || "";
  const tokens = opts.tokens || [];
  const schedule = opts.schedule || EXAM_SCHEDULE_DEFAULT;
  const out = { uid, status: "none", suppressed: "", exam: null, examDate: null, cycleKey: null, steps: [], activeStep: null, stepToSend: null, tokensEnabled: 0, tokensTotal: tokens.length };
  if (!opts.lastExam || !opts.lastExam.ts) { out.suppressed = "no_exam"; return out; }
  const cls = classifyExamDetail(opts.lastExam.detail);
  if (!cls) { out.suppressed = "no_exam"; return out; }
  out.exam = cls;
  out.lastExamAt = opts.lastExam.ts;
  const enabled = tokens.filter((t) => t && Number(t.enabled) === 1 && typeof t.token === "string" && t.token);
  out.tokensEnabled = enabled.length;
  if (cls.status === "pass") { out.status = "pass"; out.suppressed = "stable_pass"; return out; }
  if (cls.status !== "fail" && cls.status !== "border") { out.status = "unknown"; out.suppressed = "unknown"; return out; }
  const attemptMs = Date.parse(opts.lastExam.ts);
  if (!Number.isFinite(attemptMs)) { out.suppressed = "bad_time"; return out; }
  const attemptDay = kstDay(attemptMs);
  const override = (enabled.find((t) => t.exam_date && /^\d{4}-\d{2}-\d{2}$/.test(t.exam_date)) || {}).exam_date || null;
  const examDate = nextExamDateFor(cls.track, attemptDay, schedule, override);
  out.examDate = examDate || null;
  out.cycleKey = cls.track + ":" + (cls.resultId || ("t" + attemptMs)) + ":" + (examDate || "na");
  const today = kstDay(now);
  if (examDate && today > examDate) { out.status = "expired"; out.suppressed = "exam_passed"; return out; }
  const sentSet = new Set((opts.sentSteps || []).map((s) => String(s.cycle_key || s.cycleKey || "") + "#" + String(s.step)));
  const examDayEnd = examDate ? kstAt(addDaysDay(examDate, 1), 0, 0) : null;
  const step1Due = nextAllowedSendTime(attemptMs + PUSH_STEP1_DELAY_MS);
  let step2Due = null;
  if (examDate) {
    const base = kstAt(addDaysDay(examDate, -PUSH_STEP2_DAYS_BEFORE), 10, 0);
    step2Due = Math.max(base, step1Due + 24 * 60 * 60 * 1000);
    if (step2Due > examDayEnd) step2Due = null;
  }
  const makeStep = (step, dueMs) => {
    if (dueMs == null) return null;
    const sent = sentSet.has(out.cycleKey + "#" + step);
    const daysLeft = examDate ? Math.max(0, Math.round((kstAt(examDate, 0, 0) - kstAt(today, 0, 0)) / 86400000)) : null;
    const msg = buildPushMessage(cls, { step, examDate: examDate || null, daysLeft: daysLeft == null ? 0 : daysLeft });
    let state;
    if (sent) state = "sent";
    else if (examDate && today > examDate) state = "expired";
    else if (now < dueMs) state = "scheduled";
    else if (examDayEnd != null && now >= examDayEnd) state = "expired";
    else if (isQuietHourKst(now)) state = "quiet_wait";
    else state = "due";
    return { step, dueAt: new Date(dueMs).toISOString(), dueAtKst: kstDay(dueMs) + " " + String(new Date(dueMs + KST_OFFSET_MS).getUTCHours()).padStart(2, "0") + ":" + String(new Date(dueMs + KST_OFFSET_MS).getUTCMinutes()).padStart(2, "0"), state, title: msg.title, body: msg.body, daysLeft };
  };
  const step1 = makeStep(1, step1Due);
  const step2 = makeStep(2, step2Due);
  if (step1) out.steps.push(step1);
  if (step2) out.steps.push(step2);
  /* 1차를 아직 안 보냈는데 이미 2차 시점이 지났으면 1차 대신 2차만 보낸다 */
  if (step2 && step2.state === "due" && step1 && step1.state === "due") step1.state = "superseded";
  if (!enabled.length) {
    out.status = "optout";
    out.suppressed = "no_enabled_token";
    for (const s of out.steps) if (s.state === "due" || s.state === "quiet_wait") s.state = "optout";
    return out;
  }
  const due = out.steps.find((s) => s.state === "due");
  if (due) { out.activeStep = due.step; out.status = "due"; out.stepToSend = due; return out; }
  const future = out.steps.find((s) => s.state === "scheduled" || s.state === "quiet_wait");
  if (future) { out.status = future.state === "quiet_wait" ? "quiet_wait" : "scheduled"; out.suppressed = future.state === "quiet_wait" ? "quiet_hours" : "not_yet"; return out; }
  out.status = "done";
  out.suppressed = "all_steps_done";
  return out;
}
let PUSH_TABLES_READY = false;
async function ensurePushTables(env) {
  if (PUSH_TABLES_READY || !dbReady(env)) return;
  const r1 = await dbRun(env, "CREATE TABLE IF NOT EXISTS push_tokens (uid TEXT NOT NULL, token TEXT NOT NULL, platform TEXT NOT NULL DEFAULT 'android', enabled INTEGER NOT NULL DEFAULT 1, exam_date TEXT, exam_track TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (uid, token))");
  const r2 = await dbRun(env, "CREATE TABLE IF NOT EXISTS push_log (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, cycle_key TEXT NOT NULL, step INTEGER NOT NULL, sent_at TEXT NOT NULL, status TEXT NOT NULL, payload TEXT, UNIQUE(uid, cycle_key, step))");
  if (r1 && r2) PUSH_TABLES_READY = true;
}
async function collectPushPlans(env, nowMs) {
  await ensurePushTables(env);
  const schedule = examSchedule(env);
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const [tokenRows, examRows, logRows, userRows] = await Promise.all([
    dbAll(env, "SELECT uid, token, platform, enabled, exam_date, exam_track, updated_at FROM push_tokens"),
    dbAll(env, "SELECT uid, detail, created_at FROM events WHERE kind = 'exam_result' AND json_valid(detail) ORDER BY id DESC LIMIT 3000"),
    dbAll(env, "SELECT uid, cycle_key, step, sent_at, status FROM push_log WHERE status IN ('sent','dry')"),
    dbAll(env, "SELECT uid, nick, provider FROM users"),
  ]);
  const tokensByUid = {}, lastByUid = {}, sentByUid = {}, nickByUid = {};
  for (const r of (userRows || [])) nickByUid[r.uid] = r.nick || "";
  for (const t of (tokenRows || [])) (tokensByUid[t.uid] || (tokensByUid[t.uid] = [])).push(t);
  for (const r of (examRows || [])) if (!lastByUid[r.uid]) lastByUid[r.uid] = { ts: r.created_at, detail: r.detail };
  for (const l of (logRows || [])) (sentByUid[l.uid] || (sentByUid[l.uid] = [])).push(l);
  const uids = new Set([...Object.keys(tokensByUid), ...Object.keys(lastByUid)]);
  const plans = [];
  for (const uid of uids) {
    const plan = buildPushPlan({ uid, lastExam: lastByUid[uid] || null, tokens: tokensByUid[uid] || [], sentSteps: sentByUid[uid] || [], nowMs: now, schedule });
    plan.tokens = tokensByUid[uid] || [];
    plan.nick = nickByUid[uid] || "";
    plans.push(plan);
  }
  const rank = { due: 0, quiet_wait: 1, scheduled: 2, optout: 3, done: 4, expired: 5, pass: 6, unknown: 7, none: 8 };
  plans.sort((a, b) => (rank[a.status] == null ? 9 : rank[a.status]) - (rank[b.status] == null ? 9 : rank[b.status]) || String(b.lastExamAt || "").localeCompare(String(a.lastExamAt || "")));
  return plans;
}
/* ---------- FCM HTTP v1 (FCM_SERVICE_ACCOUNT 가 있을 때만 실제 발송) ---------- */
function fromB64(str) {
  const bin = atob(String(str || "").replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
let FCM_TOKEN_CACHE = { key: "", token: "", exp: 0 };
async function fcmAccessToken(sa) {
  const cacheKey = String(sa.client_email || "") + "|" + String(sa.project_id || "");
  if (FCM_TOKEN_CACHE.key === cacheKey && FCM_TOKEN_CACHE.token && Date.now() < FCM_TOKEN_CACHE.exp - 60000) return FCM_TOKEN_CACHE.token;
  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const nowSec = Math.floor(Date.now() / 1000);
  const header = b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = b64url(enc.encode(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: tokenUri, iat: nowSec, exp: nowSec + 3600 })));
  const pem = String(sa.private_key || "").replace(/\\n/g, "\n");
  const m = /-----BEGIN PRIVATE KEY-----([\s\S]+?)-----END PRIVATE KEY-----/.exec(pem);
  if (!m) throw new Error("bad_service_account_key");
  const key = await crypto.subtle.importKey("pkcs8", fromB64(m[1]), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(header + "." + claim)));
  const assertion = header + "." + claim + "." + b64url(sig);
  const res = await fetch(tokenUri, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=" + encodeURIComponent(assertion) });
  const data = await res.json();
  if (!res.ok || !data || !data.access_token) throw new Error("fcm_token_failed");
  FCM_TOKEN_CACHE = { key: cacheKey, token: data.access_token, exp: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
  return data.access_token;
}
async function sendFcmMessage(sa, token, message) {
  const access = await fcmAccessToken(sa);
  const url = "https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(sa.project_id) + "/messages:send";
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, notification: { title: message.title, body: message.body }, data: message.data || {}, android: { priority: "high", notification: { channel_id: "sonhae_study" } } } }),
  });
  if (res.ok) return { ok: true };
  let errText = "";
  try { errText = await res.text(); } catch (e) {}
  const unregister = res.status === 404 || /UNREGISTERED|NOT_FOUND|INVALID_ARGUMENT/i.test(errText);
  return { ok: false, status: res.status, unregister, error: errText.slice(0, 300) };
}
/* 실제 발송기 — 야간(21:00~08:00 KST)이면 아무것도 보내지 않는다. FCM_SERVICE_ACCOUNT 없으면 dry-run 기록. */
async function dispatchPushes(env, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  if (isQuietHourKst(now)) return { ok: true, quiet: true, processed: 0, results: [] };
  const plans = await collectPushPlans(env, now);
  let sa = null;
  try { if (env.FCM_SERVICE_ACCOUNT) sa = JSON.parse(env.FCM_SERVICE_ACCOUNT); } catch (e) { sa = null; }
  const results = [];
  for (const plan of plans) {
    if (!plan.activeStep || !plan.stepToSend) continue;
    const msg = plan.stepToSend;
    const tokens = (plan.tokens || []).filter((t) => Number(t.enabled) === 1 && t.token);
    let status = "dry";
    if (sa) {
      let okCount = 0, failCount = 0;
      for (const t of tokens) {
        try {
          const r = await sendFcmMessage(sa, t.token, { title: msg.title, body: msg.body, data: { kind: "study_reminder", step: String(msg.step), examDate: String(plan.examDate || ""), status: plan.exam.status } });
          if (r.ok) okCount++;
          else {
            failCount++;
            if (r.unregister) await dbRun(env, "UPDATE push_tokens SET enabled = 0, updated_at = ? WHERE uid = ? AND token = ?", [isoNow(), plan.uid, t.token]);
          }
        } catch (e) { failCount++; }
      }
      status = okCount > 0 ? "sent" : "error";
    }
    const payload = JSON.stringify({ title: msg.title, body: msg.body, step: msg.step, examDate: plan.examDate, examStatus: plan.exam.status, score: plan.exam.score, tokens: tokens.length, dryRun: !sa });
    await dbRun(env, "INSERT OR IGNORE INTO push_log (uid, cycle_key, step, sent_at, status, payload) VALUES (?,?,?,?,?,?)", [plan.uid, plan.cycleKey, msg.step, new Date(now).toISOString(), status, payload]);
    results.push({ uid: plan.uid, uid8: String(plan.uid).slice(0, 8), cycleKey: plan.cycleKey, step: msg.step, status, title: msg.title, body: msg.body });
  }
  return { ok: true, quiet: false, serviceAccount: !!sa, processed: results.length, results };
}
/* ---------- 푸시 토큰 등록·해제 (로그인 회원) ---------- */
async function pushRegister(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok: false, error: "login_required" }, null, 401);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "bad_request" }, null, 400);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < 10 || token.length > 4096) return json({ ok: false, error: "bad_token" }, null, 400);
  const platform = typeof body.platform === "string" && /^(android|web|ios)$/i.test(body.platform.trim()) ? body.platform.trim().toLowerCase() : "android";
  const examDate = typeof body.examDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.examDate.trim()) ? body.examDate.trim() : null;
  const examTrack = ["damage", "life", "variable"].includes(body.examTrack) ? body.examTrack : null;
  if (!dbReady(env)) return json({ ok: false, error: "not_configured" }, null, 503);
  await ensurePushTables(env);
  const now = isoNow();
  const r = await dbRun(env, "INSERT INTO push_tokens (uid, token, platform, enabled, exam_date, exam_track, updated_at) VALUES (?,?,?,1,?,?,?) ON CONFLICT(uid, token) DO UPDATE SET platform = excluded.platform, enabled = 1, exam_date = excluded.exam_date, exam_track = excluded.exam_track, updated_at = excluded.updated_at", [u.uid, token, platform, examDate, examTrack, now]);
  return json({ ok: !!r, registered: !!r, updatedAt: now });
}
async function pushOptout(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok: false, error: "login_required" }, null, 401);
  const body = await readJson(request);
  if (!dbReady(env)) return json({ ok: false, error: "not_configured" }, null, 503);
  await ensurePushTables(env);
  const now = isoNow();
  const token = body && typeof body.token === "string" ? body.token.trim() : "";
  const r = token
    ? await dbRun(env, "UPDATE push_tokens SET enabled = 0, updated_at = ? WHERE uid = ? AND token = ?", [now, u.uid, token])
    : await dbRun(env, "UPDATE push_tokens SET enabled = 0, updated_at = ? WHERE uid = ?", [now, u.uid]);
  return json({ ok: true, optout: true, updatedAt: now, changed: r ? (r.meta && r.meta.changes != null ? r.meta.changes : null) : null });
}
/* ---------- 관리자 푸시 미리보기(dry-run) · 발송 처리 ---------- */
async function adminPushPreview(request, env) {
  const sess = await adminSession(request, env);
  if (!sess) return json({ ok: false, error: "admin_required" }, null, 401);
  if (!dbReady(env)) return json({ ok: false, error: "db_not_configured" }, null, 503);
  const now = Date.now();
  const plans = await collectPushPlans(env, now);
  return json({
    ok: true, now: new Date(now).toISOString(), nowKst: kstDay(now) + " " + String(new Date(now + KST_OFFSET_MS).getUTCHours()).padStart(2, "0") + ":" + String(new Date(now + KST_OFFSET_MS).getUTCMinutes()).padStart(2, "0"),
    quietHours: isQuietHourKst(now), fcmConfigured: !!env.FCM_SERVICE_ACCOUNT, schedule: examSchedule(env),
    rules: { maxPerCycle: PUSH_MAX_PER_CYCLE, step1DelayHours: 24, step2DaysBefore: PUSH_STEP2_DAYS_BEFORE, quietStart: PUSH_QUIET_START_HOUR, quietEnd: PUSH_QUIET_END_HOUR, passCut: { damage: 60, life: 60, variable: 70 }, borderMargin: PUSH_BORDER_MARGIN },
    items: plans.map((p) => ({
      uid8: String(p.uid).slice(0, 8), nick: p.nick, status: p.status, suppressed: p.suppressed, examDate: p.examDate, cycleKey: p.cycleKey,
      lastExamAt: p.lastExamAt || null, exam: p.exam, tokensTotal: p.tokensTotal, tokensEnabled: p.tokensEnabled, activeStep: p.activeStep, steps: p.steps,
    })),
  });
}
async function adminPushDispatch(request, env) {
  const sess = await adminSession(request, env);
  const keyHeader = request.headers.get("X-Push-Dispatch-Key") || "";
  const keyOk = !!(env.PUSH_DISPATCH_KEY && keyHeader && safeEqual(keyHeader, String(env.PUSH_DISPATCH_KEY)));
  if (!sess && !keyOk) return json({ ok: false, error: "admin_required" }, null, 401);
  if (!dbReady(env)) return json({ ok: false, error: "db_not_configured" }, null, 503);
  const body = await readJson(request);
  const at = body && typeof body.at === "string" && Number.isFinite(Date.parse(body.at)) ? Date.parse(body.at) : Date.now();
  const result = await dispatchPushes(env, at);
  return json(result);
}

async function adminStats(request, env) {
  const sess = await adminSession(request, env);
  if (!sess) return json({ ok: false, error: "admin_required" }, null, 401);
  if (!dbReady(env)) return json({ ok: false, error: "db_not_configured" }, null, 503);
  let force = false;
  try { force = new URL(request.url).searchParams.get("refresh") === "1"; } catch (e) {}
  if (!force && ADMIN_STATS_CACHE.data && Date.now() - ADMIN_STATS_CACHE.at < ADMIN_STATS_TTL_MS) {
    return json(Object.assign({}, ADMIN_STATS_CACHE.data, { cached: true, cacheAgeMs: Date.now() - ADMIN_STATS_CACHE.at }));
  }
  const now = isoNow();
  await ensureMetricsTable(env);
  await ensurePlatformColumn(env);
  const todayStart = kstDayStart(0);
  const start14 = kstDayStart(13);
  const todayK = kstDay(Date.now());
  const daysList = [];
  for (let i = 13; i >= 0; i--) daysList.push(kstDay(Date.parse(kstDayStart(i)) + 1000));
  const dayIndex = {};
  const days = daysList.map((d, i) => { const o = { day: d, newUsers: 0, active: 0, exams: 0, saju: 0, tarot: 0, uv: 0, adStart: 0, adDone: 0 }; dayIndex[d] = i; return o; });

  /* 주별 8주 · 월별 12개월 추이 — KST 월~일 주 / 달력월 합산 (2026-12-23) */
  const curWeekMon = kstWeekStartDay(todayK);
  const weeksList = [];
  for (let i = 7; i >= 0; i--) weeksList.push(addDaysDay(curWeekMon, -7 * i));
  const weeks = weeksList.map((d) => ({ key: d, label: (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), uv: 0, exams: 0, newUsers: 0 }));
  const monthsList = [];
  {
    const y = +todayK.slice(0, 4), m = +todayK.slice(5, 7);
    for (let i = 11; i >= 0; i--) monthsList.push(new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
  }
  const months = monthsList.map((k) => ({ key: k, label: (+k.slice(5, 7)) + "월", uv: 0, exams: 0, newUsers: 0 }));
  const weekIdx = {}, monthIdx = {};
  weeks.forEach((w, i) => { weekIdx[w.key] = i; });
  months.forEach((m, i) => { monthIdx[m.key] = i; });
  const firstMonthDay = monthsList[0] + "-01";
  const firstMonthIso = kstDayIso(firstMonthDay);
  const monthK = todayK.slice(0, 7);
  const monthStartIso = kstDayIso(monthK + "-01");

  /* 모든 읽기 쿼리를 한 번에 병렬 실행 — 직렬 20여 회 D1 왕복을 1회 왕복 시간으로 줄인다 (2026-12-23) */
  const [
    userAggRows, stateUsersRow, kindRows, metricRows, userRows14, ev14, met14,
    metAgg, examSeriesRows, newUserAgg, metricMonthRows, userRows, cntRows, evRows, userAdRows,
    examTotalRow, examTodayRow, examPerUserRows, variableUsage, examHistoryRows
  ] = await Promise.all([
    dbAll(env, "SELECT provider, COUNT(*) AS n, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_today, SUM(CASE WHEN last_seen_at >= ? THEN 1 ELSE 0 END) AS active_today FROM users GROUP BY provider", [todayStart, todayStart]),
    dbFirst(env, "SELECT COUNT(*) AS n FROM user_state"),
    dbAll(env, "SELECT kind, COUNT(*) AS n, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS today FROM events GROUP BY kind", [todayStart]),
    dbAll(env, "SELECT metric, SUM(count) AS n, SUM(CASE WHEN day = ? THEN count ELSE 0 END) AS today FROM daily_metrics GROUP BY metric", [todayK]),
    dbAll(env, "SELECT created_at, last_seen_at FROM users WHERE created_at >= ? OR last_seen_at >= ?", [start14, start14]),
    dbAll(env, "SELECT kind, created_at FROM events WHERE created_at >= ? AND kind IN ('saju','tarot')", [start14]),
    dbAll(env, "SELECT day, metric, count FROM daily_metrics WHERE day >= ?", [daysList[0]]),
    dbAll(env, "SELECT day, SUM(count) AS n FROM daily_metrics WHERE day >= ? AND metric = 'uv_total' GROUP BY day", [firstMonthDay]),
    dbAll(env, "SELECT uid, detail, created_at FROM events WHERE kind = 'exam_result' AND json_valid(detail) AND created_at >= ? ORDER BY id ASC", [firstMonthIso]),
    dbAll(env, "SELECT created_at FROM users WHERE created_at >= ?", [firstMonthIso]),
    dbAll(env, "SELECT metric, SUM(count) AS n FROM daily_metrics WHERE day >= ? AND metric IN ('ad_done','reward_exam_done','reward_photo_done') GROUP BY metric", [monthK + "-01"]),
    dbAll(env, "SELECT u.uid, u.provider, u.nick, u.agreed, u.created_at, u.last_seen_at, u.visit_count, u.last_platform, s.updated_at AS state_updated_at, length(s.data) AS state_bytes " +
      "FROM users u LEFT JOIN user_state s ON s.uid = u.uid ORDER BY u.last_seen_at DESC LIMIT 500"),
    dbAll(env, "SELECT uid, kind, COUNT(*) AS n FROM events GROUP BY uid, kind"),
    dbAll(env, "SELECT uid, kind, detail, created_at FROM events ORDER BY id DESC LIMIT 60"),
    dbAll(env, "SELECT uid, metric, SUM(count) AS n FROM user_ad_metrics GROUP BY uid, metric"),
    dbFirst(env, "SELECT COUNT(*) AS n FROM (SELECT 1 FROM events WHERE kind = 'exam_result' AND json_valid(detail) GROUP BY uid, " + EXAM_DEDUP_SQL_KEY + ")"),
    dbFirst(env, "SELECT COUNT(*) AS n FROM (SELECT 1 FROM events WHERE kind = 'exam_result' AND json_valid(detail) AND created_at >= ? GROUP BY uid, " + EXAM_DEDUP_SQL_KEY + ")", [todayStart]),
    dbAll(env, "SELECT uid, COUNT(*) AS n FROM events WHERE kind = 'exam_result' AND json_valid(detail) GROUP BY uid, " + EXAM_DEDUP_SQL_KEY),
    // Scope the breakdown to variable insurance. Deduplicate replays per member and attempt.
    dbAll(env, `SELECT mode, COUNT(*) AS n, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS today
      FROM (SELECT mode, MIN(created_at) AS created_at FROM
        (SELECT id, uid, created_at, kind, json_extract(data,'$.mode') AS mode,
          json_extract(data,'$.track') AS track, json_extract(data,'$.resultId') AS attempt
         FROM (SELECT id, uid, created_at, kind, CASE WHEN json_valid(detail) THEN detail ELSE '{}' END AS data
           FROM events WHERE kind IN ('exam_result','drill_result','part_result')))
        WHERE track = 'variable' AND ((kind='exam_result' AND mode IN ('exam','learn')) OR
          (kind='drill_result' AND mode='ox') OR (kind='part_result' AND mode='part'))
        GROUP BY uid, mode, COALESCE(NULLIF(attempt,''),id))
      GROUP BY mode`, [todayStart]),
    /* 2026-12-26: 회원별 최근 시험 기록(최근순) — 같은 결과 ID(없으면 회차·과목·모드·점수 조합) 중복은 1회만, 회원당 최근 15건 */
    dbAll(env, "SELECT uid, detail, created_at FROM events WHERE kind = 'exam_result' AND json_valid(detail) ORDER BY id DESC LIMIT 3000")
  ]);

  let totalUserCount = 0, newTodayCount = 0, activeTodayCount = 0;
  const providers = { kakao: 0, google: 0, naver: 0, other: 0 };
  for (const r of (userAggRows || [])) {
    const n = Number(r.n) || 0;
    totalUserCount += n; newTodayCount += Number(r.new_today) || 0; activeTodayCount += Number(r.active_today) || 0;
    if (providers[r.provider] != null) providers[r.provider] = n;
    else providers.other += n;
  }
  const totalUsers = { n: totalUserCount };
  const newToday = { n: newTodayCount };
  const activeToday = { n: activeTodayCount };
  const stateUsers = stateUsersRow || { n: 0 };

  const totals = { exam_result: 0, drill_result: 0, part_result: 0, saju: 0, tarot: 0, photo_explain: 0, photo_explain_db: 0 };
  const todays = { exam_result: 0, drill_result: 0, part_result: 0, saju: 0, tarot: 0, photo_explain: 0, photo_explain_db: 0 };
  for (const r of (kindRows || [])) {
    if (totals[r.kind] != null) { totals[r.kind] = Number(r.n) || 0; todays[r.kind] = Number(r.today) || 0; }
  }
  /* 2026-12-26: 시험 채점은 같은 결과 ID(resultId, 과거 기록은 회차·점수 조합) 중복을 1회만 센다 */
  totals.exam_result = Number(examTotalRow && examTotalRow.n) || 0;
  todays.exam_result = Number(examTodayRow && examTodayRow.n) || 0;

  /* 익명 일별 지표 — 오늘/누적 */
  const metricTotals = { uv_total: 0, pv_total: 0, ad_start: 0, ad_done: 0, ad_fallback: 0, reward_exam_done: 0, reward_photo_done: 0, ad_noload: 0, reward_start: 0, reward_noload: 0, reward_early: 0 };
  const metricTodays = { uv_total: 0, pv_total: 0, ad_start: 0, ad_done: 0, ad_fallback: 0, reward_exam_done: 0, reward_photo_done: 0, ad_noload: 0, reward_start: 0, reward_noload: 0, reward_early: 0 };
  for (const r of (metricRows || [])) {
    if (metricTotals[r.metric] != null) { metricTotals[r.metric] = Number(r.n) || 0; metricTodays[r.metric] = Number(r.today) || 0; }
  }

  /* 최근 14일 추이 — KST 날짜로 버킷 */
  for (const r of (userRows14 || [])) {
    if (r.created_at >= start14) { const i = dayIndex[kstDay(r.created_at)]; if (i != null) days[i].newUsers++; }
    if (r.last_seen_at >= start14) { const i = dayIndex[kstDay(r.last_seen_at)]; if (i != null) days[i].active++; }
  }
  for (const r of (ev14 || [])) {
    const i = dayIndex[kstDay(r.created_at)];
    if (i == null) continue;
    if (r.kind === "saju") days[i].saju++;
    else if (r.kind === "tarot") days[i].tarot++;
  }
  /* 2026-12-26: 시험 채점 추이(14일·주·월) — 결과 ID(없으면 회차·점수 조합) 중복은 첫 1회만 센다 */
  {
    const examSeen = new Set();
    for (const r of (examSeriesRows || [])) {
      const dk = String(r.uid || "") + "|" + examDedupKey(r.detail);
      if (examSeen.has(dk)) continue;
      examSeen.add(dk);
      const day = kstDay(r.created_at);
      const di = dayIndex[day]; if (di != null) days[di].exams++;
      const wi = weekIdx[kstWeekStartDay(day)]; if (wi != null) weeks[wi].exams++;
      const mi = monthIdx[day.slice(0, 7)]; if (mi != null) months[mi].exams++;
    }
  }
  for (const r of (met14 || [])) {
    const i = dayIndex[r.day];
    if (i == null) continue;
    if (r.metric === "uv_total") days[i].uv = Number(r.count) || 0;
    else if (r.metric === "ad_start") days[i].adStart = Number(r.count) || 0;
    else if (r.metric === "ad_done") days[i].adDone = Number(r.count) || 0;
  }

  /* 주별 8주 · 월별 12개월 버킷 */
  for (const r of (metAgg || [])) {
    const n = Number(r.n) || 0;
    const wi = weekIdx[kstWeekStartDay(r.day)];
    if (wi != null) weeks[wi].uv += n;
    const mi = monthIdx[String(r.day || "").slice(0, 7)];
    if (mi != null) months[mi].uv += n;
  }
  for (const r of (newUserAgg || [])) {
    const day = kstDay(r.created_at);
    const wi = weekIdx[kstWeekStartDay(day)];
    if (wi != null) weeks[wi].newUsers++;
    const mi = monthIdx[day.slice(0, 7)];
    if (mi != null) months[mi].newUsers++;
  }

  /* 이달 예상 수익(추정) — KST 이번 달 '실제 광고 완료' 카운터 × 추정 단가 (2026-12-24 보정)
   *  - 전면광고 완료(ad_done) × 6원
   *  - 보상형 광고 완료(reward_exam_done + reward_photo_done) × 15원
   *  - 시험 채점·사진 해설 이벤트 횟수는 수익 계산에 쓰지 않는다(광고 미시청 건 포함). */
  const monthMetrics = { ad_done: 0, reward_exam_done: 0, reward_photo_done: 0 };
  for (const r of (metricMonthRows || [])) if (monthMetrics[r.metric] != null) monthMetrics[r.metric] = Number(r.n) || 0;
  const estMonth = { adDone: monthMetrics.ad_done, rewardExamDone: monthMetrics.reward_exam_done, rewardPhotoDone: monthMetrics.reward_photo_done };
  estMonth.rewardDone = estMonth.rewardExamDone + estMonth.rewardPhotoDone;
  estMonth.total = Math.round(estMonth.adDone * EST_KRW.interstitial + estMonth.rewardDone * EST_KRW.rewarded);
  const estToday = { adDone: metricTodays.ad_done || 0, rewardExamDone: metricTodays.reward_exam_done || 0, rewardPhotoDone: metricTodays.reward_photo_done || 0 };
  estToday.rewardDone = estToday.rewardExamDone + estToday.rewardPhotoDone;
  estToday.total = Math.round(estToday.adDone * EST_KRW.interstitial + estToday.rewardDone * EST_KRW.rewarded);

  const perUid = {};
  for (const r of (cntRows || [])) {
    const o = perUid[r.uid] || (perUid[r.uid] = {});
    o[r.kind] = Number(r.n) || 0;
  }
  /* 회원별 광고 집계 — user_ad_metrics 를 uid·metric 으로 묶어 합산(없는 과거분은 0)
   * 2026-12-26: 완료(ad_done·reward_*)에 미로드(ad_noload·reward_noload)와 시작(ad_start·reward_start) 칼럼을 추가. */
  const adsByUid = {};
  for (const r of (userAdRows || [])) {
    const o = adsByUid[r.uid] || (adsByUid[r.uid] = { adDone: 0, rewardExamDone: 0, rewardPhotoDone: 0, adNoload: 0, rewardNoload: 0, adStart: 0, rewardStart: 0 });
    const n = Number(r.n) || 0;
    if (r.metric === "ad_done") o.adDone = n;
    else if (r.metric === "reward_exam_done") o.rewardExamDone = n;
    else if (r.metric === "reward_photo_done") o.rewardPhotoDone = n;
    else if (r.metric === "ad_noload") o.adNoload = n;
    else if (r.metric === "reward_noload") o.rewardNoload = n;
    else if (r.metric === "ad_start") o.adStart = n;
    else if (r.metric === "reward_start") o.rewardStart = n;
  }
  /* 2026-12-26: 회원별 시험 채점 횟수 — 같은 결과 ID(없으면 회차·점수 조합) 중복을 한 번만 센다.
     examPerUserRows 는 (uid·중복 제거 키) 그룹당 1행이므로 행 수가 회원별 고유 채점 횟수다. */
  const examByUid = {};
  for (const r of (examPerUserRows || [])) examByUid[r.uid] = (examByUid[r.uid] || 0) + 1;
  /* 2026-12-26: 회원별 최근 시험 기록 — 일시·과목/트랙·회차·모드·점수·합격/아슬아슬/과락 상태 (회원당 최근 15건) */
  const examHistByUid = {};
  {
    const seenByUid = {};
    for (const r of (examHistoryRows || [])) {
      const uid = r.uid;
      const list = examHistByUid[uid] || (examHistByUid[uid] = []);
      if (list.length >= 15) continue;
      const k = examDedupKey(r.detail);
      const seen = seenByUid[uid] || (seenByUid[uid] = new Set());
      if (seen.has(k)) continue;
      seen.add(k);
      const cls = classifyExamDetail(r.detail);
      if (!cls) continue;
      list.push(Object.assign({ ts: r.created_at }, cls));
    }
  }
  const users = (userRows || []).map((r) => {
    const c = perUid[r.uid] || {};
    const a = adsByUid[r.uid] || {};
    return {
      uid: r.uid, uid8: String(r.uid || "").slice(0, 8),
      provider: r.provider, nick: r.nick, agreed: !!r.agreed,
      createdAt: r.created_at, lastSeenAt: r.last_seen_at, visitCount: Number(r.visit_count) || 1,
      lastPlatform: (r.last_platform === "app" || r.last_platform === "web") ? r.last_platform : null,
      exam: examByUid[r.uid] || 0, drill: c.drill_result || 0, part: c.part_result || 0,
      examHistory: examHistByUid[r.uid] || [],
      saju: c.saju || 0, tarot: c.tarot || 0,
      adDone: a.adDone || 0, rewardExamDone: a.rewardExamDone || 0, rewardPhotoDone: a.rewardPhotoDone || 0,
      rewardDone: (a.rewardExamDone || 0) + (a.rewardPhotoDone || 0),
      adNoload: a.adNoload || 0, rewardNoload: a.rewardNoload || 0, adStart: a.adStart || 0, rewardStart: a.rewardStart || 0,
      adNoloadTotal: (a.adNoload || 0) + (a.rewardNoload || 0),
      stateUpdatedAt: r.state_updated_at || null, stateBytes: Number(r.state_bytes) || 0,
    };
  });
  /* 기본 닉네임(카카오 수험생 등)은 가입 순서(created_at ASC)대로 1·2·3 번호를 붙인다.
   * 목록 정렬(최근 접속순)과 무관하게 같은 가입일 기준으로 번호가 고정된다. 실제 닉네임은 그대로. */
  const baseOrder = DEFAULT_NICK_BASES.slice();
  const joinOrder = users.slice().sort((a, b) => {
    const ta = String(a.createdAt || ""), tb = String(b.createdAt || "");
    if (ta !== tb) return ta < tb ? -1 : 1;
    return String(a.uid || "") < String(b.uid || "") ? -1 : 1;
  });
  const nickSeq = {};
  for (const u of joinOrder) {
    const base = String(u.nick || "").trim() || "수험생";
    if (baseOrder.indexOf(base) >= 0) {
      nickSeq[base] = (nickSeq[base] || 0) + 1;
      u.displayNick = base + " " + nickSeq[base];
    } else {
      u.displayNick = base;
    }
  }
  const nickOf = {};
  for (const u of users) nickOf[u.uid] = u.displayNick || u.nick;
  const events = (evRows || []).map((r) => ({ ts: r.created_at, uid8: String(r.uid || "").slice(0, 8), nick: nickOf[r.uid] || "", kind: r.kind, detail: r.detail || "" }));

  const payload = {
    ok: true, generatedAt: now,
    summary: {
      users: Number(totalUsers.n) || 0, newToday: Number(newToday.n) || 0, activeToday: Number(activeToday.n) || 0,
      stateUsers: Number(stateUsers.n) || 0,
      variable: Object.fromEntries((variableUsage || []).map(r => [r.mode, {today:Number(r.today)||0, total:Number(r.n)||0}])),
      examTotal: totals.exam_result, examToday: todays.exam_result,
      drillTotal: totals.drill_result, drillToday: todays.drill_result,
      partTotal: totals.part_result, partToday: todays.part_result,
      sajuTotal: totals.saju, sajuToday: todays.saju,
      tarotTotal: totals.tarot, tarotToday: todays.tarot,
      photoTotal: totals.photo_explain, photoToday: todays.photo_explain,
      photoDbTotal: totals.photo_explain_db, photoDbToday: todays.photo_explain_db,
      uvTotal: metricTotals.uv_total, uvToday: metricTodays.uv_total,
      pvTotal: metricTotals.pv_total, pvToday: metricTodays.pv_total,
      adStartTotal: metricTotals.ad_start, adStartToday: metricTodays.ad_start,
      adDoneTotal: metricTotals.ad_done, adDoneToday: metricTodays.ad_done,
      adFallbackTotal: metricTotals.ad_fallback, adFallbackToday: metricTodays.ad_fallback,
      rewardExamDoneTotal: metricTotals.reward_exam_done, rewardExamDoneToday: metricTodays.reward_exam_done,
      rewardPhotoDoneTotal: metricTotals.reward_photo_done, rewardPhotoDoneToday: metricTodays.reward_photo_done,
      rewardDoneTotal: metricTotals.reward_exam_done + metricTotals.reward_photo_done, rewardDoneToday: metricTodays.reward_exam_done + metricTodays.reward_photo_done,
      adNoloadTotal: metricTotals.ad_noload, adNoloadToday: metricTodays.ad_noload,
      rewardStartTotal: metricTotals.reward_start, rewardStartToday: metricTodays.reward_start,
      rewardNoloadTotal: metricTotals.reward_noload, rewardNoloadToday: metricTodays.reward_noload,
      rewardEarlyTotal: metricTotals.reward_early, rewardEarlyToday: metricTodays.reward_early,
      rewardTrackSince: REWARD_TRACK_SINCE,
      estMonthKrw: estMonth.total, estTodayKrw: estToday.total,
      estMonth: estMonth, estToday: estToday, estRates: EST_KRW,
    },
    providers: providers,
    days: days,
    weeks: weeks,
    months: months,
    users: users,
    events: events,
  };
  ADMIN_STATS_CACHE = { at: Date.now(), data: payload };
  return json(payload);
}

/* ---------- 관리자 로그인 게이트(아이디·비밀번호 → 3×3 패턴) — 2026-12-25 ----------
 * 1차 통과 뒤 서버가 내려주는 stage:"pattern" 에 따라 같은 화면에서 패턴 단계로 전환한다.
 * 패턴 정답은 이 HTML/JS 어디에도 없다 — 그린 순서를 /api/admin/pattern/verify·setup 으로 보내 서버가 검증한다. */
const ADMIN_GATE_CSS =
  "#gateLogin[hidden],#gatePattern[hidden]{display:none}" +
  ".pat-box{display:flex;justify-content:center;margin:4px 0 10px}" +
  ".pat-pad{width:min(300px,74vw);height:auto;aspect-ratio:1/1;display:block;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:18px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;cursor:pointer}" +
  ".login .pat-hint{font-size:11px;font-weight:700;color:#94A3B8;text-align:center;margin:-2px 0 10px;line-height:1.5;word-break:keep-all}";
function adminGateScript(boot) {
  return `<script>(function(){
var BOOT = ${JSON.stringify(boot || {})};
var MIN = 4;
var MODE = null, STEP = 1, FIRST = null, BUSY = false, PAD = null, LOCK_TIMER = null;
var NODES = [[50,50],[150,50],[250,50],[50,150],[150,150],[250,150],[50,250],[150,250],[250,250]];
function $(id){ return document.getElementById(id); }
function setErr(msg){ var e = $("pErr"); if(e) e.textContent = msg || ""; }
function fmtLeft(sec){ sec = Math.max(1, Math.floor(sec)); return sec < 60 ? (sec + "초") : (Math.ceil(sec / 60) + "분"); }

function makePad(host, onDone){
  var seq = [], drawing = false, last = null, locked = false;
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 300 300");
  svg.setAttribute("class", "pat-pad");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "3x3 패턴 입력");
  host.appendChild(svg);
  function at(e){
    var r = svg.getBoundingClientRect() || { left: 0, top: 0, width: 1, height: 1 };
    var w = r.width || 1, h = r.height || 1;
    return { x: (e.clientX - r.left) / w * 300, y: (e.clientY - r.top) / h * 300 };
  }
  function addAlong(prev, cur){
    var a = prev || cur;
    var dx = cur.x - a.x, dy = cur.y - a.y;
    var len2 = dx * dx + dy * dy;
    var hits = [];
    for (var i = 0; i < 9; i++) {
      if (seq.indexOf(i) >= 0) continue;
      var t = len2 ? ((NODES[i][0] - a.x) * dx + (NODES[i][1] - a.y) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      var d = Math.sqrt(Math.pow(NODES[i][0] - (a.x + t * dx), 2) + Math.pow(NODES[i][1] - (a.y + t * dy), 2));
      if (d <= 30) hits.push({ i: i, t: t });
    }
    hits.sort(function(p, q){ return p.t - q.t; });
    for (var k = 0; k < hits.length; k++) if (seq.indexOf(hits[k].i) < 0) seq.push(hits[k].i);
  }
  function draw(cur){
    var s = "";
    if (seq.length) {
      var pts = [];
      for (var i = 0; i < seq.length; i++) pts.push(NODES[seq[i]][0] + "," + NODES[seq[i]][1]);
      if (cur) pts.push(cur.x.toFixed(1) + "," + cur.y.toFixed(1));
      s += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="#0EA5E9" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    for (var j = 0; j < 9; j++) {
      var on = seq.indexOf(j) >= 0;
      s += '<circle cx="' + NODES[j][0] + '" cy="' + NODES[j][1] + '" r="' + (on ? 17 : 11) + '" fill="' + (on ? "#0EA5E9" : "#CBD5E1") + '"/>';
    }
    svg.innerHTML = s;
  }
  function down(e){
    if (locked) return;
    e.preventDefault();
    drawing = true; seq = [];
    last = at(e);
    addAlong(last, last);
    draw(last);
    try { svg.setPointerCapture(e.pointerId); } catch (x) {}
  }
  function move(e){
    if (!drawing || locked) return;
    e.preventDefault();
    var p = at(e);
    addAlong(last, p);
    last = p;
    draw(p);
  }
  function up(e){
    if (!drawing) return;
    drawing = false;
    try { svg.releasePointerCapture(e.pointerId); } catch (x) {}
    var out = seq.slice();
    draw(null);
    setTimeout(function(){ if (!drawing) { seq = []; draw(null); } }, 220);
    onDone(out);
  }
  function cancel(){
    drawing = false; seq = []; last = null;
    draw(null);
  }
  svg.addEventListener("pointerdown", down);
  svg.addEventListener("pointermove", move);
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", cancel);
  draw(null);
  return {
    clear: cancel,
    lock: function(v){ locked = !!v; cancel(); }
  };
}

function showScreen(mode){
  MODE = mode;
  $("gateLogin").hidden = mode !== "login";
  $("gatePattern").hidden = mode === "login";
  if (mode === "login") {
    var i = $("aid"); if (i) try { i.focus(); } catch (e) {}
    return;
  }
  STEP = 1; FIRST = null; BUSY = false; setErr("");
  var setup = mode === "setup";
  $("pTitle").textContent = setup ? "관리자 패턴 등록" : "2차 인증 · 관리자 패턴";
  $("pDesc").innerHTML = setup
    ? "처음 한 번만 등록합니다. <b>3×3 패턴</b>을 4점 이상 이어 그려 주세요.<br>같은 패턴을 한 번 더 그려 확인합니다."
    : "아이디·비밀번호 확인 완료.<br>등록한 <b>3×3 패턴</b>을 4점 이상 이어 그려 주세요.";
  if (PAD) { PAD.lock(false); PAD.clear(); }
}

function startLock(sec, errEl){
  if (LOCK_TIMER) clearInterval(LOCK_TIMER);
  if (PAD && MODE && MODE !== "login") PAD.lock(true);
  var left = Math.max(1, Math.floor(sec));
  function paint(){ errEl.textContent = "연속 5회 실패로 잠겼습니다. " + fmtLeft(left) + " 뒤 다시 시도해 주세요."; }
  paint();
  LOCK_TIMER = setInterval(function(){
    left -= 1;
    if (left <= 0) {
      clearInterval(LOCK_TIMER); LOCK_TIMER = null;
      if (PAD && MODE && MODE !== "login") PAD.lock(false);
      errEl.textContent = "잠금이 풀렸습니다. 다시 시도해 주세요.";
      return;
    }
    paint();
  }, 1000);
}

function handleSeq(seq){
  if (BUSY || !MODE || MODE === "login") return;
  if (seq.length < MIN) { setErr("패턴은 4점 이상 이어서 그려 주세요."); return; }
  if (MODE === "setup" && STEP === 1) {
    FIRST = seq.slice(); STEP = 2; setErr("");
    $("pDesc").innerHTML = "한 번 더 같은 패턴을 그려 확인해 주세요.";
    return;
  }
  if (MODE === "setup") {
    if (seq.join("-") !== FIRST.join("-")) {
      STEP = 1; FIRST = null; setErr("두 패턴이 서로 다릅니다. 처음부터 다시 그려 주세요.");
      $("pDesc").innerHTML = "처음 그릴 패턴을 다시 그려 주세요.";
      return;
    }
    submit("/api/admin/pattern/setup", { pattern: FIRST, confirm: seq });
    return;
  }
  submit("/api/admin/pattern/verify", { pattern: seq });
}

function submit(url, payload){
  BUSY = true; setErr("");
  fetch(url, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
    .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(d){ return d || {}; }); })
    .then(function(d){
      if (d.ok) { location.reload(); return; }
      BUSY = false;
      if (d.error === "locked") { startLock(d.retryAfterSec || 900, $("pErr")); return; }
      if (d.error === "wrong_pattern") { setErr("패턴이 맞지 않습니다." + (d.remaining > 0 ? " 남은 시도 " + d.remaining + "회" : "")); return; }
      if (d.error === "login_required") { setErr("시간이 지났습니다. 아이디·비밀번호부터 다시 입력해 주세요."); setTimeout(function(){ location.reload(); }, 900); return; }
      if (d.error === "already_registered" || d.error === "pattern_not_set") { location.reload(); return; }
      if (d.error === "bad_pattern" || d.error === "pattern_mismatch") { setErr("패턴은 4점 이상 이어서 그려 주세요."); return; }
      if (d.error === "db_not_configured" || d.error === "save_failed") { setErr("서버 저장에 실패했습니다. 잠시 후 다시 시도해 주세요."); return; }
      setErr("확인에 실패했습니다. 다시 시도해 주세요.");
    }, function(){ BUSY = false; setErr("네트워크 오류가 났어요. 다시 시도해 주세요."); });
}

function go(){
  var id = $("aid").value.trim(), pw = $("apw").value;
  var e = $("aerr"); e.textContent = "";
  if (!id || !pw) { e.textContent = "아이디와 비밀번호를 모두 입력해 주세요."; return; }
  var b = $("ago"); b.disabled = true; b.textContent = "확인 중…";
  fetch("/api/admin/login", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, password: pw }) })
    .then(function(r){ return r.json().catch(function(){ return {}; }); })
    .then(function(d){
      d = d || {};
      if (d.ok && d.stage === "pattern") {
        b.disabled = false; b.textContent = "로그인";
        $("apw").value = "";
        showScreen(d.needsSetup ? "setup" : "verify");
        return;
      }
      if (d.ok) { location.reload(); return; }
      b.disabled = false; b.textContent = "로그인";
      if (d.error === "locked") { startLock(d.retryAfterSec || 900, $("aerr")); return; }
      e.textContent = "아이디 또는 비밀번호가 맞지 않습니다.";
      $("apw").value = "";
    }, function(){ b.disabled = false; b.textContent = "로그인"; e.textContent = "네트워크 오류가 났어요. 다시 시도해 주세요."; });
}

function boot(){
  PAD = makePad($("patPad"), handleSeq);
  var b = $("ago"); if (b) b.onclick = go;
  ["aid","apw"].forEach(function(id){ var el = $(id); if (el) el.addEventListener("keydown", function(ev){ if (ev.key === "Enter") { ev.preventDefault(); go(); } }); });
  var back = $("pBack"); if (back) back.onclick = function(){
    try { fetch("/api/admin/pattern/cancel", { method: "POST", credentials: "same-origin", cache: "no-store" }).catch(function(){}).then(function(){ location.reload(); }); } catch (x) { location.reload(); }
  };
  var m = BOOT.mode || "login";
  showScreen(m === "verify" || m === "setup" ? m : "login");
  if (BOOT.lockedSec > 0) startLock(BOOT.lockedSec, $("aerr"));
}
boot();
})();</script>`;
}
function adminGatePage(head, mode, opts) {
  const boot = { mode: mode || "login", lockedSec: (opts && opts.lockedSec) || 0 };
  return head +
    '<div class="wrap"><div class="login card">' +
    '<div id="gateLogin"' + (boot.mode === "login" ? "" : " hidden") + '>' +
    '<h1>관리자 로그인</h1>' +
    '<p>보험설계사 쪽집게 관리자 대시보드입니다.<br>아이디·비밀번호 확인 뒤 <b>관리자 패턴</b>(2차 인증)까지 확인합니다.</p>' +
    '<label class="fld"><span>아이디</span><input id="aid" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="관리자 아이디"></label>' +
    '<label class="fld"><span>비밀번호</span><input id="apw" type="password" autocomplete="current-password" placeholder="비밀번호"></label>' +
    '<div class="err" id="aerr"></div>' +
    '<button class="btn pri" id="ago" style="width:100%;height:46px;font-size:14px">로그인</button>' +
    '</div>' +
    '<div id="gatePattern" hidden>' +
    '<h1 id="pTitle">2차 인증 · 관리자 패턴</h1>' +
    '<p id="pDesc">아이디·비밀번호 확인 완료.<br>등록한 <b>3×3 패턴</b>을 4점 이상 이어 그려 주세요.</p>' +
    '<div class="pat-box"><div id="patPad"></div></div>' +
    '<div class="err" id="pErr"></div>' +
    '<button class="btn" id="pBack" type="button" style="width:100%;height:42px">← 아이디·비밀번호로 돌아가기</button>' +
    '</div>' +
    '<p style="margin-top:12px"><a class="btn" href="/">← 앱으로 돌아가기</a></p></div></div>' +
    adminGateScript(boot) + '</body></html>';
}
/* ---------- admin page (서버에서 인증 확인 후에만 대시보드 HTML) ---------- */
function adminPage(mode, opts) {
  const head = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="noindex,nofollow"><title>보험설계사 쪽집게 · 관리자</title>' +
    '<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">' +
    '<style>' +
    "*,*:before,*:after{box-sizing:border-box}html,body{max-width:100%;width:100%;overflow-x:hidden;overflow-x:clip}html{overscroll-behavior-y:auto}body{overscroll-behavior-y:auto}" +
    "body{margin:0;background:#F1F5F9;color:#0F172A;font-family:Pretendard,-apple-system,BlinkMacSystemFont,\"Apple SD Gothic Neo\",\"Malgun Gothic\",sans-serif;letter-spacing:-.02em}" +
    "img{max-width:100%}" +
    ".wrap{width:100%;max-width:1120px;min-width:0;margin:0 auto;padding:18px 14px 76px}" +
    ".top{display:flex;align-items:center;gap:12px;margin-bottom:14px;max-width:100%;min-width:0}" +
    ".brand{display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto}" +
    ".brand img{width:36px;height:36px;border-radius:11px;flex:0 0 auto}" +
    ".brand .tt{min-width:0;max-width:100%;overflow:hidden}.brand .ttl{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%}" +
    ".brand .ttl b{font-size:17px;font-weight:900;letter-spacing:-.03em;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}" +
    ".brand .badge{display:inline-block;font-size:10px;font-weight:900;color:#0369A1;background:#E0F2FE;border:1px solid #BAE6FD;border-radius:99px;padding:2px 7px;line-height:1.25;white-space:nowrap}" +
    ".brand .sub{display:block;font-size:11px;color:#64748B;font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".topbtns{display:flex;gap:6px;align-items:center;flex:0 0 auto;max-width:100%;min-width:0}" +
    ".btn{display:inline-flex;align-items:center;justify-content:center;border:1px solid #D5DFEA;background:#fff;border-radius:10px;padding:0 12px;height:36px;font-size:12.5px;font-weight:800;color:#334155;cursor:pointer;text-decoration:none;white-space:nowrap;font-family:inherit;line-height:1;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}" +
    ".btn:active{background:#F1F5F9}" +
    ".btn.pri{background:#0F172A;color:#fff;border-color:#0F172A}" +
    ".card{background:#fff;border:1px solid #E5ECF4;border-radius:16px;padding:15px;box-shadow:0 3px 12px rgba(15,23,42,.045);width:100%;max-width:100%;min-width:0}" +
    ".login{max-width:380px;margin:9vh auto 0}.login h1{margin:0 0 4px;font-size:21px;font-weight:800}" +
    ".login p{margin:0 0 16px;font-size:12.5px;color:#64748B;line-height:1.6}" +
    ".fld{display:block;margin-bottom:11px}.fld span{display:block;font-size:11.5px;font-weight:800;color:#475569;margin-bottom:5px}" +
    ".fld input{width:100%;height:46px;border:1.4px solid #CBD5E1;border-radius:12px;padding:0 13px;font-size:15px;font-weight:700}" +
    ".err{min-height:18px;color:#DC2626;font-size:12px;font-weight:800;margin-bottom:8px}" +
    ".stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin-bottom:6px;width:100%;max-width:100%;min-width:0}" +
    ".st{position:relative;background:#fff;border:1px solid #E5ECF4;border-radius:14px;padding:13px 13px 11px;box-shadow:0 2px 8px rgba(15,23,42,.035);overflow:hidden;min-width:0;max-width:100%}" +
    ".st:before{content:\"\";position:absolute;left:0;right:0;top:0;height:3px;background:#E2E8F0}" +
    ".st.c-sky:before{background:#0EA5E9}.st.c-mint:before{background:#10B981}.st.c-violet:before{background:#7C3AED}.st.c-amber:before{background:#F59E0B}" +
    ".st small{display:block;font-size:11.5px;font-weight:800;color:#64748B;line-height:1.3}" +
    ".st b{display:block;font-size:23px;font-weight:900;line-height:1.12;margin-top:5px;font-variant-numeric:tabular-nums;letter-spacing:-.04em;overflow-wrap:anywhere;min-width:0}" +
    ".st b.adpair{display:flex;align-items:baseline;gap:4px;font-size:21px}.st b.adpair em{font-style:normal}" +
    ".st i{display:block;font-style:normal;font-size:10.5px;font-weight:700;color:#64748B;margin-top:4px;line-height:1.45;word-break:keep-all}" +
    ".st.sk b{width:72%;height:22px;border-radius:6px;background:#E2E8F0;animation:skp 1.1s ease-in-out infinite}.st.sk i{color:#CBD5E1}@keyframes skp{50%{opacity:.45}}" +
    ".st.wide{grid-column:1/-1}" +
    ".st .rvb{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;padding:9px 10px;border:1px solid #E2E8F0;border-radius:10px;background:#F8FAFC;font-size:12px;font-weight:800;color:#334155;line-height:1.4}" +
    ".st .rvb .it{display:block;flex:1 1 140px;min-width:0}" +
    ".st .rvb .it em{display:block;font-style:normal;font-size:11px;font-weight:800;color:#64748B;margin-bottom:1px}" +
    ".st .rvb .it b{display:block;margin:0;font-size:12.5px;font-weight:900;letter-spacing:-.02em;color:#0F172A;overflow-wrap:anywhere}" +
    ".st .rvb .it .eq{color:#059669}" +
    ".st .rvw{margin-top:7px;padding:6px 9px;border:1px solid #FDE68A;border-radius:8px;background:#FFFBEB;font-size:10.5px;font-weight:700;color:#92400E;line-height:1.45;word-break:keep-all}" +
    ".st .rvl{display:inline-flex;align-items:center;justify-content:center;margin-top:8px;height:32px;padding:0 12px;border-radius:9px;background:#0F172A;color:#fff;font-size:12px;font-weight:800;text-decoration:none;white-space:nowrap}" +
    ".st .dgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:7px}" +
    ".st .dt{min-width:0;padding:6px 9px 7px;border:1px solid #E2E8F0;border-radius:10px;background:#F8FAFC}" +
    ".st .dt em{display:block;font-style:normal;font-size:10.5px;font-weight:800;color:#64748B;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".st .dt b{display:inline-block;margin:2px 0 0;font-size:20px;font-weight:900;line-height:1.1;letter-spacing:-.03em;color:#0F172A;vertical-align:baseline;overflow-wrap:normal}" +
    ".st .dt i{display:inline-block;margin:0 0 0 5px;font-style:normal;font-size:10px;font-weight:800;color:#94A3B8;line-height:1.2;vertical-align:baseline;white-space:nowrap}" +
    ".st .dcap{margin-top:5px;font-size:10px;font-weight:700;color:#94A3B8;line-height:1.35;word-break:keep-all}" +
    ".note{font-size:10.5px;font-weight:700;color:#7C8798;margin:2px 2px 12px;line-height:1.5;word-break:keep-all;max-width:100%;overflow-wrap:anywhere}" +
    ".grid2{display:grid;grid-template-columns:1.25fr .75fr;gap:12px;margin-bottom:12px;width:100%;max-width:100%;min-width:0}" +
    ".h{font-size:13px;font-weight:800;margin:0 0 10px;display:flex;align-items:center;gap:8px;max-width:100%;min-width:0}.h small{font-size:11px;color:#64748B;font-weight:700;min-width:0}" +
    ".seg{display:inline-flex;margin-left:auto;background:#EEF2F7;border-radius:9px;padding:2px;gap:2px}.seg button{border:0;background:transparent;font-family:inherit;font-size:11px;font-weight:800;color:#64748B;padding:5px 10px;border-radius:7px;cursor:pointer;line-height:1}.seg button.on{background:#fff;color:#0F172A;box-shadow:0 1px 4px rgba(15,23,42,.14)}.seg button:focus-visible{outline:2px solid #0EA5E9;outline-offset:1px}" +
    ".bars{display:flex;align-items:flex-end;gap:3px;height:116px;padding-top:2px;width:100%;max-width:100%;min-width:0;overflow:hidden}" +
    ".col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;min-width:0}" +
    ".col .bar{width:100%;max-width:18px;background:#0EA5E9;border-radius:4px 4px 2px 2px;min-height:2px;transition:height .3s}" +
    ".col .bar.exam{background:#7C3AED}.col .bar.new{background:#F59E0B}" +
    ".col .lb{font-size:8.5px;color:#94A3B8;font-weight:700;white-space:nowrap;line-height:1.2;height:11px}" +
    ".col .lb.hide{visibility:hidden}" +
    ".col.btn{border:0;background:transparent;padding:0;font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;border-radius:8px}" +
    ".col:focus-visible{outline:2px solid #0EA5E9;outline-offset:1px}" +
    ".col.sel{background:rgba(14,165,233,.12);box-shadow:0 0 0 2px #0EA5E9}" +
    ".col.sel .bar{filter:saturate(1.25) brightness(1.05)}" +
    ".col.sel .lb{color:#0F172A}" +
    ".chDetail{margin-top:8px;padding:8px 10px;border-radius:10px;background:#F1F5F9;color:#334155;font-size:12.5px;font-weight:700;line-height:1.55;letter-spacing:-.01em;min-height:35px;word-break:keep-all;overflow-wrap:anywhere}" +
    ".chDetail b{color:#0369A1;font-weight:800}" +
    ".chDetail.on{background:#E0F2FE;color:#0F172A;box-shadow:inset 0 0 0 1px #7DD3FC}" +
    ".cols{display:flex;gap:4px;max-width:100%;min-width:0}.cols .c{flex:1;min-width:0;text-align:center;font-size:10px;font-weight:800;color:#64748B;padding:7px 2px;background:#F8FAFC;border-radius:8px;overflow:hidden;white-space:nowrap;letter-spacing:-.02em}.cols .c b{display:block;font-size:14px;color:#0F172A;overflow-wrap:anywhere}" +
    ".tbl{width:100%;max-width:100%;border-collapse:collapse;font-size:12px}.tbl th{text-align:left;padding:8px 6px;font-size:10.5px;color:#64748B;border-bottom:1px solid #E2E8F0;white-space:nowrap}" +
    ".tbl td{padding:8px 6px;border-bottom:1px solid #F1F5F9;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px}" +
    ".u-mob{display:none}.um-s{list-style:none;cursor:pointer;-webkit-tap-highlight-color:transparent;display:block}.um-s::-webkit-details-marker{display:none}" +
    ".um-l1{display:flex;align-items:center;gap:6px;min-width:0}.um-nick{flex:1 1 auto;min-width:0;font-size:14px;font-weight:900;color:#0F172A;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".um-seen{flex:0 0 auto;font-size:10px;font-weight:800;color:#94A3B8;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    ".um-arrow{flex:0 0 auto;width:14px;text-align:center;font-size:11px;line-height:1;color:#94A3B8;transition:transform .15s}details.um[open] .um-arrow{transform:rotate(180deg)}" +
    ".um-l2{display:block;margin-top:5px;font-size:11.5px;font-weight:800;color:#475569;line-height:1.4;word-break:keep-all;overflow-wrap:anywhere}" +
    ".um-ad{display:flex;align-items:center;gap:5px;margin-top:5px;font-size:11px;font-weight:800;color:#475569;line-height:1.3;white-space:nowrap}.um-ad .lb{font-size:9.5px;font-weight:800;color:#94A3B8;letter-spacing:-.01em}.um-ad .chip{padding:2px 7px;border-radius:99px;background:#F1F5F9;border:1px solid #E2E8F0;color:#475569;font-variant-numeric:tabular-nums}.um-ad .chip b{font-weight:900;color:#0F172A}.um-ad .chip.rw{background:#ECFDF5;border-color:#A7F3D0;color:#047857}.um-ad .chip.rw b{color:#047857}.um-ad .chip.nl{background:#FFF7ED;border-color:#FED7AA;color:#9A3412}.um-ad .chip.nl b{color:#9A3412}" +
    ".um-d{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px;margin-top:9px;padding:9px 10px;border-radius:11px;background:#F8FAFC;border:1px solid #E2E8F0}" +
    ".um-d>div{min-width:0}.um-d i{display:block;font-style:normal;font-size:9.5px;font-weight:800;color:#94A3B8;letter-spacing:-.01em}.um-d b{display:block;margin-top:1px;font-size:11.5px;font-weight:800;color:#334155;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}" +
    ".tbl tr:hover td{background:#F8FAFC}.pill{display:inline-block;padding:2px 7px;border-radius:99px;font-size:10px;font-weight:900;white-space:nowrap;flex:0 0 auto;line-height:1.35}" +
    ".k{background:#FEE500;color:#3C1E1E}.g{background:#E0F2FE;color:#0369A1}.n{background:#DCFCE7;color:#166534}.o{background:#E2E8F0;color:#334155}" +
    ".num{font-variant-numeric:tabular-nums}.muted{color:#94A3B8;font-weight:700}" +
    ".plb{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:99px;font-size:9.5px;font-weight:900;line-height:1.5;vertical-align:middle;white-space:nowrap}.plb-app{background:#DCFCE7;color:#166534;border:1px solid #A7F3D0}.plb-web{background:#E2E8F0;color:#475569;border:1px solid #CBD5E1}.plb-unk{background:#F8FAFC;color:#94A3B8;border:1px solid #E2E8F0}" +
    ".search{width:240px;height:34px;border:1px solid #CBD5E1;border-radius:10px;padding:0 10px;font-size:12px;font-weight:700;margin-left:auto}" +
    ".scroll{max-width:100%;min-width:0;max-height:420px;overflow-x:auto;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:auto}" +
    ".ev{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 10px;padding:9px 0;border-bottom:1px solid #F1F5F9;font-size:12px;font-weight:700;color:#334155;min-width:0;max-width:100%}" +
    ".ev .ev-main{flex:1 1 auto;min-width:0;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;line-height:1.4}" +
    ".ev time{flex:0 0 auto;margin-left:auto;color:#94A3B8;font-weight:700;font-size:10.5px;white-space:nowrap;font-variant-numeric:tabular-nums}" +
    ".ev .ev-sum{flex:1 1 100%;min-width:0;font-size:11.5px;font-weight:700;color:#64748B;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;line-height:1.45}" +
    ".ev.muted{display:block}" +
    "@media(max-width:820px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.grid2{grid-template-columns:1fr}}" +
    "@media(min-width:821px){.st.wide.rw{display:grid;grid-template-columns:auto auto 1fr;align-items:center;gap:4px 14px}.st.wide.rw small{grid-column:1}.st.wide.rw b{grid-column:2;margin-top:0}.st.wide.rw i{grid-column:3;margin-top:0}}" +
    "@media(min-width:761px){.st.diag .dt{display:flex;align-items:baseline;gap:8px;padding:7px 11px}.st.diag .dt em{flex:0 0 auto;font-size:11px}.st.diag .dt b{margin-top:0;font-size:21px}.st.diag .dt i{margin-left:auto;font-size:10.5px}}" +
    "@media(max-width:760px){.wrap{padding:14px 12px 76px}.top{flex-wrap:wrap;gap:10px;margin-bottom:12px}.brand{flex:1 1 100%}.topbtns{flex:1 1 100%}.topbtns .btn{flex:1 1 0;height:36px;padding:0 6px;font-size:12.5px}.stats{gap:8px}.st{padding:12px 12px 10px}.st small{font-size:11px}.st b{font-size:22px}.st b.adpair{font-size:20px}.st i{font-size:10px}.card{padding:13px}.h{flex-wrap:wrap;gap:4px 8px}.search{width:100%;margin-left:0}.bars{height:116px;gap:2px}.col .bar{max-width:14px}" +
    ".tbl thead{display:none}.tbl,.tbl tbody,.tbl tr,.tbl td{display:block;width:100%}" +
    ".tbl tr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px 8px;padding:11px 2px;border-bottom:1px solid #E2E8F0;width:100%;max-width:100%;min-width:0}" +
    ".tbl td{max-width:none;overflow:visible;text-overflow:clip;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;border:0;padding:0;font-size:11.5px;line-height:1.35;min-width:0}" +
    ".tbl td::before{content:attr(data-l);display:block;font-size:9.5px;font-weight:800;color:#94A3B8;margin-bottom:1px;letter-spacing:-.01em}" +
    ".tbl td.u-nick{grid-column:span 2;font-size:13px;color:#0F172A}.tbl td.u-nick::before{display:none}" +
    ".tbl td.u-join{grid-column:span 2}.tbl tr:hover td{background:transparent}" +
    ".tbl tr.u-row{display:block;width:100%;max-width:100%;padding:11px 2px;border-bottom:1px solid #E2E8F0}" +
    ".tbl tr.u-row>td:not(.u-mob){display:none}" +
    ".tbl tr.u-row>td.u-mob{display:block;width:100%;max-width:none;padding:0;border:0;font-size:12px;line-height:1.35;white-space:normal;overflow:visible;text-overflow:clip}" +
    ".tbl tr.u-row>td.u-mob::before{display:none}" +
    ".scroll{max-height:none;overflow:visible;overflow-x:visible;overflow-y:visible;-webkit-overflow-scrolling:auto;overscroll-behavior-y:auto}}" +
    ".tbl tr.u-row{cursor:pointer}" +
    ".xb{display:inline-block;padding:1px 6px;border-radius:99px;font-size:10px;font-weight:900;line-height:1.5;white-space:nowrap;border:1px solid transparent}.xb-fail{background:#FEE2E2;color:#B91C1C;border-color:#FECACA}.xb-border{background:#FEF3C7;color:#92400E;border-color:#FDE68A}.xb-pass{background:#DCFCE7;color:#166534;border-color:#A7F3D0}.xb-unk{background:#F1F5F9;color:#64748B;border-color:#E2E8F0}" +
    ".xcell{font-size:11.5px;font-weight:800;color:#334155;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    ".tbl tr.u-x{display:none}.tbl tr.u-x.open{display:table-row}.tbl tr.u-x>td{padding:0 0 10px;border-bottom:1px solid #E2E8F0;max-width:none;white-space:normal}" +
    ".xh{display:flex;flex-direction:column;gap:5px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:11px;padding:9px 10px}" +
    ".xi{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 8px;font-size:11.5px;font-weight:800;color:#334155;line-height:1.4}" +
    ".xi .xd{font-size:10.5px;font-weight:800;color:#94A3B8;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    ".xi .xs{font-variant-numeric:tabular-nums}.xi .xb{margin-left:auto}" +
    ".xh-empty{font-size:11px;font-weight:700;color:#94A3B8}" +
    ".um-d .xhm{grid-column:1/-1;min-width:0}.um-d .xhm>i{display:block;font-style:normal;font-size:9.5px;font-weight:800;color:#94A3B8;margin-bottom:4px}" +
    ".plist{display:flex;flex-direction:column;gap:8px}" +
    ".pitem{border:1px solid #E2E8F0;border-radius:11px;padding:9px 10px;background:#F8FAFC;font-size:11.5px;font-weight:800;color:#334155;line-height:1.45}" +
    ".pitem .ph{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;margin-bottom:4px}.pitem .ph b{font-size:12.5px;color:#0F172A}" +
    ".pitem .pst{font-size:10px;font-weight:900;padding:1px 7px;border-radius:99px;border:1px solid #E2E8F0;background:#fff;color:#475569;white-space:nowrap}" +
    ".pitem .pst-due{background:#FEE2E2;color:#B91C1C;border-color:#FECACA}.pitem .pst-scheduled,.pitem .pst-quiet_wait{background:#FEF3C7;color:#92400E;border-color:#FDE68A}.pitem .pst-done,.pitem .pst-pass{background:#DCFCE7;color:#166534;border-color:#A7F3D0}.pitem .pst-expired,.pitem .pst-optout{background:#F1F5F9;color:#64748B}" +
    ".pitem .pstep{margin-top:5px;padding-top:5px;border-top:1px dashed #E2E8F0;font-size:11px;font-weight:700;color:#475569}.pitem .pstep b{color:#0F172A}" +
    ".pitem .pstep .pq{margin-left:6px;font-size:9.5px;font-weight:900;padding:1px 6px;border-radius:99px;background:#E2E8F0;color:#475569}.pitem .pstep .pq-due{background:#FEE2E2;color:#B91C1C}.pitem .pstep .pq-sent{background:#DCFCE7;color:#166534}" +
    "@media(max-width:760px){.tbl tr.u-x,.tbl tr.u-x.open{display:none!important}.tbl tr.u-row{cursor:default}}" +
    ADMIN_GATE_CSS +
    '</style></head><body>';
  if (mode !== "dashboard") return adminGatePage(head, mode, opts);
    return head +
    "<div class=\"wrap\">" +
    "<div class=\"top\">" +
    "<div class=\"brand\"><img src=\"/icons/icon-192.png\" alt=\"\"><div class=\"tt\">" +
    "<div class=\"ttl\"><b>보험설계사 쪽집게</b><span class=\"badge\">관리자</span></div>" +
    "<span class=\"sub\">가입자 · 방문자 · 광고 · 이용 현황</span></div></div>" +
    "<div class=\"topbtns\"><a class=\"btn\" href=\"/\" target=\"_blank\" rel=\"noopener\">앱 열기</a>" +
    "<button class=\"btn\" id=\"arefresh\" type=\"button\">새로고침</button><button class=\"btn\" id=\"aout\" type=\"button\">로그아웃</button></div>" +
    "</div>" +
    "<p class=\"note\" id=\"ignoreNote\"></p>" +
    "<div class=\"stats\" id=\"statCards\"></div>" +
    "<p class=\"note\">전체 방문자 · 전면광고 재생/완료 · 보상형 광고 완료는 로그인 없이도 익명으로 집계합니다(IP·개인정보 미저장). 광고 클릭과 실제 수익금은 서버에서 추적하지 않으며, 공식 클릭·수익금은 Google AdMob 콘솔 기준입니다. 오늘 예상 수익(추정)은 오늘의 실제 광고 완료 횟수 기준 — 전면광고 완료 1회 6원 · 보상형 광고 완료 1회 15원(모의고사 상세 해설·사진 해설)으로 계산하며, 단가는 추정치입니다. 카드 안 '누적 집계'는 이번 달 누적(전면·보상형) 추정치입니다. 시험 채점·사진 해설 횟수는 광고 완료가 아니므로 수익 계산에 넣지 않으며, 보상형 완료 집계는 2026-12-24 08:45(웹 v20261224a 배포) 이후부터 시작되어 그 이전 기간·이전 시청 건은 포함되지 않습니다. 회원별 광고 횟수(전면 N · 보상 N)는 이 업데이트 이후 로그인한 회원이 광고를 끝까지 본 경우부터 회원별로 집계되며, 그 이전에 본 광고는 0으로 표시됩니다. 실제 수익은 Google AdMob 콘솔 기준입니다. 광고 미로드(전면광고 미로드·실패·타임아웃 · 보상형 미로드)·보상형 시작·중도 닫김 진단 카운터는 2026-12-24(v20261224d) 배포 이후부터 집계합니다. 전면광고 미로드에는 브릿지가 광고 없이 호출 직후(0.8초 안) 닫힘을 알린 경우도 포함합니다. 회원별 `미로드 N`은 전면·보상형 미로드를 합한 횟수(2026-12-26 이후 로그인 회원 귀속)이고, 2026-12-26부터 같은 채점 결과를 다시 열어 보낸 중복 시험 기록은 `시험` 횟수에서 1회만 셉니다(과거 중복 기록도 결과 ID가 없으면 회차·과목·모드·점수 조합으로 1회만 집계).</p>" +
    "<div class=\"grid2\">" +
    "<div class=\"card\"><h2 class=\"h\"><span id=\"chTitle\">최근 14일 추이</span> <small><span style=\"color:#0EA5E9\">■</span> 방문자 <span style=\"color:#7C3AED\">■</span> 시험 채점 <span style=\"color:#F59E0B\">■</span> 신규 가입</small><span class=\"seg\" id=\"chSeg\" role=\"tablist\" aria-label=\"추이 기간\"><button type=\"button\" data-m=\"d\" class=\"on\" aria-pressed=\"true\">일</button><button type=\"button\" data-m=\"w\" aria-pressed=\"false\">주</button><button type=\"button\" data-m=\"m\" aria-pressed=\"false\">월</button></span></h2><div class=\"bars\" id=\"chart\"></div><div class=\"chDetail\" id=\"chDetail\" aria-live=\"polite\">막대를 누르면 그 날짜의 정확한 수치가 보입니다.</div></div>" +
    "<div class=\"card\"><h2 class=\"h\">가입 경로</h2><div class=\"cols\" id=\"provs\"></div>" +
    "<h2 class=\"h\" style=\"margin-top:14px\">오늘 이용</h2><div class=\"cols\" id=\"todayUse\"></div></div>" +
    "</div>" +
    "<div class=\"card\" style=\"margin-bottom:14px\"><h2 class=\"h\">가입자 목록 <small id=\"uCount\"></small><input class=\"search\" id=\"usearch\" type=\"search\" placeholder=\"닉네임 · 경로 검색\"></h2>" +
    "<div class=\"scroll\"><table class=\"tbl\"><thead><tr><th>닉네임</th><th>경로</th><th>가입일시</th><th>최근 접속</th><th>접속</th><th>시험</th><th>시험점수</th><th>OX</th><th>파트</th><th>사주</th><th>타로</th><th>광고</th><th>기록</th></tr></thead><tbody id=\"uBody\"><tr><td colspan=\"13\" class=\"muted\">불러오는 중…</td></tr></tbody></table></div></div>" +
    "<div class=\"card\" style=\"margin-bottom:14px\"><h2 class=\"h\">학습 푸시 미리보기 <small id=\"pushSum\"></small><button class=\"btn\" id=\"pushGo\" type=\"button\" style=\"margin-left:auto\">발송 처리 (서버)</button></h2><div id=\"pushList\" class=\"plist\"><div class=\"muted\">불러오는 중…</div></div><p class=\"note\" style=\"margin:8px 2px 0\">마지막 시험 결과가 과락·아슬아슬일 때만, 시험 응시 기준 사이클당 최대 2회(응시 +24시간 → 다음 시험 3일 전), 야간(21:00~08:00 KST) 발송 금지. 시험일이 지나면 중단하고, 새로 시험을 풀면 새 사이클로 다시 계산합니다. 알림을 허용한 기기 토큰에만 발송하며 광고·결제 문구는 없습니다. FCM_SERVICE_ACCOUNT 가 없으면 실제 발송 대신 dry-run 으로 기록합니다.</p></div>" +
    "<div class=\"card\"><h2 class=\"h\">최근 이용 기록</h2><div class=\"scroll\" id=\"evList\"></div></div>" +
    "<p style=\"font-size:11px;color:#94A3B8;font-weight:700;margin-top:14px\" id=\"genAt\"></p>" +
    "</div>" +
    '<script>' +
    "(function(){" +
    "var DATA=null;var CHM='d';var $=function(id){return document.getElementById(id);};" +
    "try{localStorage.setItem(\"sonhae_ignore_metrics\",\"1\");var ig=$(\"ignoreNote\");if(ig){ig.textContent=\"이 브라우저는 관리자 본인 기기로 집계에서 제외됩니다(방문자·광고·사주·타로·시험 기록 미저장). \";var iga=document.createElement(\"a\");iga.href=\"#\";iga.style.color=\"#0369A1\";iga.style.textDecoration=\"underline\";iga.textContent=\"집계 제외 해제\";iga.onclick=function(ev){ev.preventDefault();try{localStorage.removeItem(\"sonhae_ignore_metrics\");}catch(e){}ig.textContent=\"이 기기의 집계 제외를 해제했습니다. (관리자 화면을 다시 열면 다시 제외됩니다.)\";return false;};ig.appendChild(iga);}}catch(e){}" +
    "function esc(s){return String(s==null?\"\":s).replace(/[&<>\"]/g,function(c){return {\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",\"\\\"\":\"&quot;\"}[c];});}" +
    "function dt(s){if(!s)return \"-\";var d=new Date(s);if(isNaN(d))return \"-\";var p=function(n){return (n<10?\"0\":\"\")+n;};return d.getFullYear()+\".\"+p(d.getMonth()+1)+\".\"+p(d.getDate())+\" \"+p(d.getHours())+\":\"+p(d.getMinutes());}" +
    "var num=function(v){return Number(v||0).toLocaleString();};" +
    "var PK={kakao:\"k\",google:\"g\",naver:\"n\"};var PN={kakao:\"카카오\",google:\"구글\",naver:\"네이버\"};" +
    "var KN={exam_result:\"시험 채점\",drill_result:\"OX 세트\",part_result:\"파트 세트\",saju:\"사주\",tarot:\"타로\",photo_explain:\"AI 사진 해설\",photo_explain_db:\"기출 DB 해설\"};" +
    "var CHSEL=-1;var CHHINT='막대를 누르면 그 날짜의 정확한 수치가 보입니다.';" +
    "function chRows(){if(CHM==='w')return {rows:DATA.weeks||[],tit:'최근 8주 추이'};if(CHM==='m')return {rows:DATA.months||[],tit:'최근 12개월 추이'};return {rows:DATA.days||[],tit:'최근 14일 추이'};}" +
    "function chDow(d){try{var t=new Date(Date.parse(d+'T00:00:00Z'));if(isNaN(t))return '';return ['일','월','화','수','목','금','토'][t.getUTCDay()];}catch(e){return '';}}" +
    "function chEnd(d,n){try{return new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);}catch(e){return '';}}" +
    "function chName(x){var key=x.day||x.key||'';if(CHM==='w'){var e=key?chEnd(key,6):'';return key+(e?' ~ '+e:'')+' 주간';}if(CHM==='m')return key+'월';var dw=chDow(x.day);return x.day+(dw?' ('+dw+')':'');}" +
    "function chLine(x){return '<b>'+esc(chName(x))+'</b> · 방문자 '+num(x.uv||0)+'명 · 시험 채점 '+num(x.exams||0)+'회 · 신규 가입 '+num(x.newUsers||0)+'명';}" +
    "function chPaint(){var el=$(\"chDetail\");if(!el)return;var rows=chRows().rows;if(CHSEL<0||CHSEL>=rows.length){CHSEL=-1;el.className=\"chDetail\";el.textContent=CHHINT;return;}el.className=\"chDetail on\";el.innerHTML=chLine(rows[CHSEL]);}" +
    "function chPick(i,toggle){var rows=chRows().rows;if(i<0||i>=rows.length)return;CHSEL=(toggle&&CHSEL===i)?-1:i;var cols=$(\"chart\").querySelectorAll('.col');Array.prototype.forEach.call(cols,function(c,k){var on=(k===CHSEL);c.classList.toggle('sel',on);c.setAttribute('aria-pressed',on?'true':'false');});chPaint();}" +
    "function renderChart(){if(!DATA)return;var o=chRows(),rows=o.rows;CHSEL=-1;$(\"chTitle\").textContent=o.tit;" +
    "var maxE=1;rows.forEach(function(x){maxE=Math.max(maxE,x.uv||0,x.exams||0,x.newUsers||0);});" +
    "$(\"chart\").innerHTML=rows.map(function(x,i){" +
    "var hu=Math.round((x.uv||0)/maxE*44), he=Math.round((x.exams||0)/maxE*26), hn=Math.round((x.newUsers||0)/maxE*15);" +
    "var lb=CHM==='d'?x.day.slice(5).replace(\"-\",\"/\"):(x.label||x.key||'');" +
    "var tip=(x.key||x.day)+(CHM==='w'?' 주':'')+' · 방문 '+(x.uv||0)+' · 시험 '+(x.exams||0)+' · 신규 '+(x.newUsers||0);" +
    "var aria=chName(x)+' · 방문자 '+(x.uv||0)+'명 · 시험 채점 '+(x.exams||0)+'회 · 신규 가입 '+(x.newUsers||0)+'명';" +
    "return '<button type=\"button\" class=\"col btn\" data-i=\"'+i+'\" aria-pressed=\"false\" aria-label=\"'+esc(aria)+'\" title=\"'+esc(tip)+'\"><div class=\"bar\" style=\"height:'+hu+'px\"></div><div class=\"bar exam\" style=\"height:'+he+'px\"></div><div class=\"bar new\" style=\"height:'+hn+'px\"></div><div class=\"lb'+(CHM==='d'&&i%2===1?' hide':'')+'\">'+lb+'</div></button>';" +
    "}).join(\"\");chPaint();}" +
    "function render(d){DATA=d;var s=d.summary;try{if(!d.cached)localStorage.setItem(\"sonhae_admin_stats.v1\",JSON.stringify(d));}catch(e){}" +
    "var rate=(s.adStartTotal||0)>0?Math.round((s.adDoneTotal||0)/Math.max(1,s.adStartTotal||0)*100):0;" +
    "var tm=s.estToday||{};var adN=Number(tm.adDone||0),rwN=Number(tm.rewardDone||0);var rates=s.estRates||{};var adRate=Number(rates.interstitial||6),rwRate=Number(rates.rewarded||15);var adKrw=Math.round(adN*adRate),rwKrw=Math.round(rwN*rwRate);var mm=s.estMonth||{};var mAdN=Number(mm.adDone||0),mRwN=Number(mm.rewardDone||0);var mTotal=Math.round(Number(mm.total!=null?mm.total:(mAdN*adRate+mRwN*rwRate)));" +
    "var revHtml='<div class=\"rvb\"><div class=\"it\"><em>오늘 전면광고</em><b>'+num(adN)+'회 × '+num(adRate)+'원 = <span class=\"eq\">'+num(adKrw)+'원</span></b></div><div class=\"it\"><em>오늘 보상형 광고</em><b>'+num(rwN)+'회 × '+num(rwRate)+'원 = <span class=\"eq\">'+num(rwKrw)+'원</span></b></div><div class=\"it\"><em>누적 집계(전면 '+num(mAdN)+' · 보상형 '+num(mRwN)+')</em><b>₩'+num(mTotal)+'</b></div></div><div class=\"rvw\">2026-12-24 08:45 이전 보상형 광고는 미집계 → 이달 공식 수익은 AdMob 콘솔 기준</div><a class=\"rvl\" href=\"https://apps.admob.com\" target=\"_blank\" rel=\"noopener noreferrer\">AdMob 콘솔 바로가기</a>';" +
    "var diagHtml='<div class=\"dgrid\"><div class=\"dt\"><em>전면 미로드</em><b>'+num(s.adNoloadToday||0)+'</b><i>전체 '+num(s.adNoloadTotal||0)+'</i></div><div class=\"dt\"><em>보상형 시작</em><b>'+num(s.rewardStartToday||0)+'</b><i>전체 '+num(s.rewardStartTotal||0)+'</i></div><div class=\"dt\"><em>보상형 미로드</em><b>'+num(s.rewardNoloadToday||0)+'</b><i>전체 '+num(s.rewardNoloadTotal||0)+'</i></div><div class=\"dt\"><em>보상형 중도 닫힘</em><b>'+num(s.rewardEarlyToday||0)+'</b><i>전체 '+num(s.rewardEarlyTotal||0)+'</i></div></div><div class=\"dcap\">미로드 = 로드 실패·0.8초 내 즉시 닫힘</div>';" +
    "function vc(k){var x=(s.variable||{})[k]||{};return num(x.today||0)+\" / \"+num(x.total||0);}" +
    "var cards=[" +
    " [\"총 가입자\",num(s.users),\"오늘 신규 \"+(s.newToday||0)+\"명\",\"c-violet\"]," +
    " [\"오늘 전체 방문자\",num(s.uvToday),\"비로그인 포함 · 전체 \"+num(s.uvTotal)+\"명\",\"c-sky\"]," +
    " [\"오늘 접속\",num(s.activeToday),\"로그인 기준 · 최근 24시간\",\"c-mint\"]," +
    " [\"전면광고 재생 / 완료\",\"<span class=\\\"adpairv\\\"><em>\"+(s.adStartToday||0)+\"</em> / <em>\"+(s.adDoneToday||0)+\"</em></span>\",\"오늘 재생 / 완료 · 전체 \"+(s.adStartTotal||0)+\" / \"+(s.adDoneTotal||0)+((s.adStartTotal||0)>0?\" (\"+rate+\"%)\":\"\"),\"c-amber\"]," +
    " [\"보상형 광고 완료\",\"<span class=\\\"adpairv\\\"><em>\"+num(s.rewardDoneToday||0)+\"</em> / <em>\"+num(s.rewardDoneTotal||0)+\"</em></span>\",\"오늘 / 전체 · 모의고사 \"+num(s.rewardExamDoneTotal||0)+\" · 사진 \"+num(s.rewardPhotoDoneTotal||0)+\" · 08:45 이후 집계\",\"c-mint\",\"wide rw\"]," +
    " [\"광고 미로드 (전면 / 보상형) · 오늘\",\"\",diagHtml,\"c-amber\",\"wide diag\",true]," +
    " [\"시험 채점\",num(s.examToday||0),\"전체 \"+num(s.examTotal)+\"회\",\"c-sky\"]," +
    " [\"변액보험 · 오늘 / 누적\",\"실전 \"+vc(\"exam\"),\"학습 \"+vc(\"learn\")+\" · OX \"+vc(\"ox\")+\" · 영역 \"+vc(\"part\"),\"c-mint\",\"wide\"]," +
    " [\"오늘의 운세\",num((s.sajuToday||0)+(s.tarotToday||0)),\"전체 \"+num((s.sajuTotal||0)+(s.tarotTotal||0))+\" · 사주 \"+(s.sajuTotal||0)+\" · 타로 \"+(s.tarotTotal||0),\"c-violet\"]," +
    " [\"사주 조회\",num(s.sajuToday||0),\"전체 \"+num(s.sajuTotal)+\"회\",\"c-violet\"]," +
    " [\"타로 조회\",num(s.tarotToday||0),\"전체 \"+num(s.tarotTotal)+\"회\",\"c-violet\"]," +
    " [\"기출 DB 해설\",num(s.photoDbToday||0),\"전체 \"+num(s.photoDbTotal)+\" · 기기 OCR 매칭\",\"c-mint\"]," +
    " [\"AI 사진 해설\",num(s.photoToday||0),\"전체 \"+num(s.photoTotal)+\" · 상세 해설\",\"c-violet\"]," +
    " [\"OX·파트 세트\",num((s.drillToday||0)+(s.partToday||0)),\"전체 \"+num((s.drillTotal||0)+(s.partTotal||0))+\"회\",\"c-mint\"]," +
    " [\"기록 동기화\",num(s.stateUsers),\"서버에 저장된 사용자\",\"c-mint\"]," +
    " [\"오늘 예상 수익 (추정)\",\"₩\"+num(s.estTodayKrw||0),revHtml,\"c-mint\",\"wide rev\",true]" +
    "];" +
    "$(\"statCards\").innerHTML=cards.map(function(c){return '<div class=\"st '+c[3]+(c[4]?' '+c[4]:'')+'\"><small>'+esc(c[0])+'</small>'+(c[1]?'<b>'+c[1]+'</b>':'')+(c[5]?c[2]:'<i>'+esc(c[2])+'</i>')+'</div>';}).join(\"\");" +
    "renderChart();" +
    "var pv=d.providers;$(\"provs\").innerHTML=[\"kakao\",\"google\",\"naver\",\"other\"].map(function(k){return '<div class=\"c\">'+(({kakao:\"카카오\",google:\"구글\",naver:\"네이버\",other:\"기타\"})[k])+'<b>'+pv[k]+'</b></div>';}).join(\"\");" +
    "$(\"todayUse\").innerHTML=[[\"방문\",s.uvToday||0],[\"시험\",s.examToday||0],[\"사주\",s.sajuToday||0],[\"타로\",s.tarotToday||0],[\"전면 완료\",s.adDoneToday||0],[\"보상 완료\",s.rewardDoneToday||0]].map(function(c){return '<div class=\"c\">'+c[0]+'<b>'+c[1]+'</b></div>';}).join(\"\");" +
    "$(\"uCount\").textContent=\"총 \"+d.users.length+\"명\";renderUsers();" +
    "var PARTN=[\"손해보험\",\"공통·법규\",\"제3보험\",\"생명보험\"];" +
    "function evSum(e){var d=null;try{d=e.detail?JSON.parse(e.detail):null;}catch(x){d=null;}if(!d||typeof d!==\"object\")return \"\";" +
    "if(d.track===\"variable\"){var m={exam:\"실전\",learn:\"학습\",ox:\"OX\",part:\"영역\"}[d.mode]||\"연습\";return \"변액보험 \"+m+\" \"+(+d.round||0)+\"회 · \"+(d.sScore!=null?Number(d.sScore)+\"점\":Number(d.right)+\"/\"+Number(d.total)+\" 정답\");}" +
    "if(e.kind===\"exam_result\"){var t=d.track===\"life\"?\"생명보험\":\"손해보험\",s=t+(d.round?\" \"+d.round+\"회차\":\"\");if(d.mode)s+=\" · \"+(d.mode===\"exam\"?\"실전 모드\":\"학습 모드\");if(d.sScore!=null&&d.tScore!=null)s+=\" · \"+d.sScore+\"점 / \"+d.tScore+\"점\";return s;}" +
    "if(e.kind===\"drill_result\"){var m=d.mode===\"blank\"?\"핵심카드\":\"OX\";return m+(d.total!=null&&d.right!=null?\" \"+d.right+\"/\"+d.total+\" 정답\":\"\");}" +
    "if(e.kind===\"part_result\"){var pn=PARTN[d.part]||\"파트\";return pn+(d.set!=null?\" \"+(d.set+1)+\"세트\":\"\");}" +
    "if(e.kind===\"saju\")return \"사주팔자 풀이\";if(e.kind===\"tarot\")return \"타로 3장 운세\";" +
    "if(e.kind===\"photo_explain\"){var cf=d.confidence===\"high\"?\"신뢰도 높음\":d.confidence===\"medium\"?\"신뢰도 보통\":\"신뢰도 낮음\";return \"사진 AI 해설 · \"+cf+(d.ms!=null?\" · \"+(d.ms/1000).toFixed(1)+\"초\":\"\");}" +
    "if(e.kind===\"photo_explain_db\"){return \"기출 DB 일치 · 정확도 높음\"+(d.ms!=null?\" · \"+(d.ms/1000).toFixed(1)+\"초\":\"\");}return \"\";}" +
    "$(\"evList\").innerHTML=d.events.length?d.events.map(function(e){var sm=evSum(e);return '<div class=\"ev\"><span class=\"ev-main\">'+esc((e.nick||e.uid8||\"수험생\")+' · '+(KN[e.kind]||e.kind))+'</span><time>'+dt(e.ts)+'</time>'+(sm?'<span class=\"ev-sum\">'+esc(sm)+'</span>':'')+'</div>';}).join(\"\"):'<div class=\"ev muted\">아직 기록이 없습니다</div>';" +
    "$(\"genAt\").textContent=\"마지막 갱신 \"+dt(d.generatedAt)+\" · 30초마다 자동 갱신\";}" +
    "function plb(u){var p=u&&u.lastPlatform;if(p===\"app\")return '<span class=\"plb plb-app\">앱</span>';if(p===\"web\")return '<span class=\"plb plb-web\">웹</span>';return '<span class=\"plb plb-unk\">미확인</span>';}" +
    "function xb(e){if(!e)return \"\";var c=e.status===\"fail\"?\"xb-fail\":e.status===\"border\"?\"xb-border\":e.status===\"pass\"?\"xb-pass\":\"xb-unk\";return '<span class=\"xb '+c+'\">'+esc(e.statusLabel||\"\")+'</span>';}" +
    "function xscore(e){if(!e)return \"\";if(e.track===\"variable\"){var v=(e.sScore!=null?e.sScore+\"점\":\"\")+(e.right!=null&&e.total!=null?\" · 정답 \"+e.right+\"/\"+e.total:\"\");return v||\"-\";}var s=[];if(e.sScore!=null)s.push((e.track===\"life\"?\"생명 \":\"손해 \")+e.sScore);if(e.tScore!=null)s.push(\"제3 \"+e.tScore);if(e.right!=null&&e.total!=null)s.push(\"정답 \"+e.right+\"/\"+e.total);return s.join(\" · \");}" +
    "function xdt(s){var d=new Date(s);if(isNaN(d))return \"\";var p=function(n){return (n<10?\"0\":\"\")+n;};return p(d.getMonth()+1)+\".\"+p(d.getDate())+\" \"+p(d.getHours())+\":\"+p(d.getMinutes());}" +
    "function xhist(u){var h=(u&&u.examHistory)||[];if(!h.length)return '<div class=\"xh\"><div class=\"xh-empty\">아직 시험 점수 기록이 없습니다</div></div>';return '<div class=\"xh\">'+h.map(function(e){return '<div class=\"xi\"><span class=\"xd\">'+xdt(e.ts)+'</span><span class=\"xt\">'+esc(e.trackLabel+(e.round?\" \"+e.round+\"회\":\"\")+\" · \"+(e.modeLabel||\"\"))+'</span><span class=\"xs\">'+esc(xscore(e)+(e.avgScore!=null&&e.track!==\"variable\"?\" · 평균 \"+e.avgScore:\"\"))+'</span>'+xb(e)+'</div>';}).join(\"\")+'</div>';}" +
    "function xlatest(u){var h=(u&&u.examHistory)||[];if(!h.length)return \"-\";var e=h[0];return '<span class=\"xcell\">'+(e.score!=null?e.score+\"점 \":\"\")+xb(e)+'</span>';}" +
    "function renderUsers(){if(!DATA)return;var q=($(\"usearch\").value||\"\").trim().toLowerCase();" +
    "var rows=DATA.users.filter(function(u){return !q||((u.displayNick||u.nick||\"\")).toLowerCase().indexOf(q)>=0||(PN[u.provider]||u.provider||\"\").toLowerCase().indexOf(q)>=0||(u.uid8||\"\").indexOf(q)>=0;});" +
    "$(\"uBody\").innerHTML=rows.length?rows.map(function(u){var seen=dt(u.lastSeenAt),seenS=seen.length>10?seen.slice(5):seen,joinS=dt(u.createdAt),recS=u.stateUpdatedAt?Math.max(1,Math.round(u.stateBytes/1024))+\"KB\":\"-\",prov=esc(PN[u.provider]||u.provider),pcls=PK[u.provider]||\"o\",nick=esc(u.displayNick||u.nick||\"수험생\"),sum=[\"접속 \"+(u.visitCount||0),\"시험 \"+(u.exam||0)];if(u.drill>0)sum.push(\"OX \"+u.drill);if(u.part>0)sum.push(\"파트 \"+u.part);if(u.saju>0)sum.push(\"사주 \"+u.saju);if(u.tarot>0)sum.push(\"타로 \"+u.tarot);var uh=xhist(u);return '<tr class=\"u-row\"><td class=\"u-nick\" data-l=\"닉네임\">'+nick+'</td><td data-l=\"경로\"><span class=\"pill '+pcls+'\">'+prov+'</span></td><td class=\"num u-join\" data-l=\"가입일시\">'+joinS+'</td><td class=\"num\" data-l=\"최근 접속\">'+seen+plb(u)+'</td><td class=\"num\" data-l=\"접속\">'+u.visitCount+'</td><td class=\"num\" data-l=\"시험\">'+u.exam+'</td><td class=\"num u-examcell\" data-l=\"시험점수\">'+xlatest(u)+'</td><td class=\"num\" data-l=\"OX\">'+u.drill+'</td><td class=\"num\" data-l=\"파트\">'+u.part+'</td><td class=\"num\" data-l=\"사주\">'+u.saju+'</td><td class=\"num\" data-l=\"타로\">'+u.tarot+'</td><td class=\"num u-ad\" data-l=\"광고\">전면 '+(u.adDone||0)+' · 보상 '+(u.rewardDone||0)+' · 미로드 '+(u.adNoloadTotal||0)+'</td><td class=\"num\" data-l=\"기록\">'+recS+'</td><td class=\"u-mob\" colspan=\"13\"><details class=\"um\"><summary class=\"um-s\"><span class=\"um-l1\"><span class=\"pill '+pcls+'\">'+prov+'</span><b class=\"um-nick\">'+nick+'</b><span class=\"um-arrow\" aria-hidden=\"true\">⌄</span></span><span class=\"um-l2\"><span class=\"um-seen\">최근 접속 '+esc(seenS)+'</span>'+plb(u)+' · '+esc(sum.join(\" · \"))+'</span><span class=\"um-ad\"><span class=\"lb\">광고</span><span class=\"chip\">전면 <b>'+num(u.adDone||0)+'</b></span><span class=\"chip rw\">보상 <b>'+num(u.rewardDone||0)+'</b></span><span class=\"chip nl\">미로드 <b>'+num(u.adNoloadTotal||0)+'</b></span></span></summary><div class=\"um-d\"><div><i>가입일시</i><b>'+esc(joinS)+'</b></div><div><i>OX</i><b>'+(u.drill||0)+'</b></div><div><i>파트</i><b>'+(u.part||0)+'</b></div><div><i>사주</i><b>'+(u.saju||0)+'</b></div><div><i>타로</i><b>'+(u.tarot||0)+'</b></div><div><i>기록</i><b>'+esc(recS)+'</b></div><div class=\"xhm\"><i>시험 점수</i>'+uh+'</div></div></details></td></tr><tr class=\"u-x\" data-x=\"'+esc(u.uid8||\"\")+'\"><td colspan=\"13\">'+uh+'</td></tr>';}).join(\"\"):'<tr><td colspan=\"13\" class=\"muted\">표시할 가입자가 없습니다</td></tr>';}" +
    "var CACHE_KEY=\"sonhae_admin_stats.v1\";function cacheGet(){try{var o=JSON.parse(localStorage.getItem(CACHE_KEY)||\"null\");return (o&&o.ok)?o:null;}catch(e){return null;}}" +
    "function skeleton(){var h=\"\";for(var i=0;i<8;i++)h+='<div class=\"st sk\"><small>&nbsp;</small><b></b><i>&nbsp;</i></div>';$(\"statCards\").innerHTML=h;}" +
    "function load(force){var url=\"/api/admin/stats\"+(force?\"?refresh=1\":\"\");fetch(url,{credentials:\"same-origin\",cache:\"no-store\"}).then(function(r){if(r.status===401){location.reload();return null;}return r.json();}).then(function(d){if(d&&d.ok)render(d);else if(d&&d.error===\"db_not_configured\"){$(\"statCards\").innerHTML='<div class=\"st\"><b>DB 미연결</b><i>D1 바인딩을 확인해 주세요</i></div>';}}).catch(function(){});}" +
    "var seg=$(\"chSeg\");if(seg){seg.addEventListener(\"click\",function(ev){var b=ev.target&&ev.target.closest?ev.target.closest('button[data-m]'):null;if(!b)return;CHM=b.getAttribute('data-m')||'d';Array.prototype.forEach.call(seg.querySelectorAll('button'),function(x){var on=(x===b);x.classList.toggle('on',on);x.setAttribute('aria-pressed',on?'true':'false');});renderChart();});}" +
    "var chEl=$(\"chart\");if(chEl){chEl.addEventListener(\"click\",function(ev){var c=ev.target&&ev.target.closest?ev.target.closest('.col[data-i]'):null;if(!c||!chEl.contains(c))return;var i=parseInt(c.getAttribute('data-i'),10);if(isNaN(i))return;chPick(i,true);});chEl.addEventListener(\"keydown\",function(ev){var c=ev.target&&ev.target.closest?ev.target.closest('.col[data-i]'):null;if(!c)return;var k=ev.key;if(k!=='ArrowLeft'&&k!=='ArrowRight'&&k!=='Home'&&k!=='End')return;ev.preventDefault();var cols=chEl.querySelectorAll('.col[data-i]');if(!cols.length)return;var i=parseInt(c.getAttribute('data-i'),10)||0;var j=k==='Home'?0:k==='End'?cols.length-1:k==='ArrowLeft'?Math.max(0,i-1):Math.min(cols.length-1,i+1);var nx=cols[j];if(nx){chPick(j,false);nx.focus();}});}" +
    "$(\"usearch\").addEventListener(\"input\",renderUsers);$(\"arefresh\").onclick=function(){load(true);};" +
    "var PST={due:\"발송 대기\",quiet_wait:\"야간 대기(08시 후)\",scheduled:\"예약됨\",optout:\"알림 꺼짐\",done:\"2회 소진\",expired:\"시험 지남(중단)\",pass:\"안정 합격(보류)\",unknown:\"채점 없음\",none:\"기록 없음\"};" +
    "var PSTATE={due:\"지금 발송\",quiet_wait:\"야간 대기\",scheduled:\"예약\",sent:\"발송됨\",expired:\"중단\",superseded:\"생략\",optout:\"알림 꺼짐\"};" +
    "function pstep(s){var c=s.state===\"fail\"?\"xb-fail\":\"\";return '<div class=\"pstep\">'+(s.step===1?\"1차\":\"2차\")+' · '+esc(s.dueAtKst)+' <span class=\"pq pq-'+s.state+'\">'+esc(PSTATE[s.state]||s.state)+'</span><br>'+esc(s.title)+' — '+esc(s.body)+'</div>';}" +
    "function renderPush(d){var el=$(\"pushList\");if(!d||!d.ok){if(el)el.innerHTML='<div class=\"muted\">불러오지 못했습니다</div>';return;}var dueN=d.items.filter(function(p){return p.status===\"due\";}).length;$(\"pushSum\").textContent=\"발송 대기 \"+dueN+\"명 · \"+(d.fcmConfigured?\"FCM 연결됨\":\"FCM 미설정(dry-run)\")+(d.quietHours?\" · 지금은 야간 금지 시간\":\"\");el.innerHTML=d.items.length?d.items.map(function(p){var ex=p.exam;var badge=ex&&ex.status?('<span class=\"xb '+(ex.status===\"fail\"?\"xb-fail\":ex.status===\"border\"?\"xb-border\":ex.status===\"pass\"?\"xb-pass\":\"xb-unk\")+'\">'+esc(ex.statusLabel||\"\")+'</span>'):\"\";var t=ex?(esc(ex.trackLabel)+(ex.round?\" \"+ex.round+\"회\":\"\")+\" · \"+(ex.score!=null?esc(String(ex.score))+\"점\":\"\")):\"시험 기록 없음\";var steps=(p.steps||[]).map(pstep).join(\"\")||('<div class=\"pstep\">보낼 푸시가 없습니다'+(p.suppressed?\" (\"+esc(p.suppressed)+\")\":\"\")+'</div>');return '<div class=\"pitem\"><div class=\"ph\"><b>'+esc(p.nick||p.uid8)+'</b>'+badge+'<span class=\"pst pst-'+p.status+'\">'+esc(PST[p.status]||p.status)+'</span><span class=\"muted\">'+t+(p.examDate?\" · 다음 시험 \"+esc(p.examDate):\"\")+\" · 토큰 \"+p.tokensEnabled+\"/\"+p.tokensTotal+'</span></div>'+steps+'</div>';}).join(\"\"):'<div class=\"muted\">푸시 토큰이 등록된 회원이 없습니다</div>';}" +
    "function loadPush(){fetch(\"/api/admin/push/preview\",{credentials:\"same-origin\",cache:\"no-store\"}).then(function(r){return r.json();}).then(renderPush).catch(function(){var el=$(\"pushList\");if(el)el.innerHTML='<div class=\"muted\">불러오지 못했습니다</div>';});}" +
    "$(\"pushGo\").onclick=function(){if(!confirm(\"서버에서 지금 발송 대기 푸시를 처리할까요? (FCM 미설정이면 dry-run 으로 기록)\"))return;fetch(\"/api/admin/push/dispatch\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:\"{}\"}).then(function(r){return r.json();}).then(function(d){alert(d&&d.ok?(\"처리 \"+d.processed+\"건\"+(d.quiet?\" (야간 금지 시간)\":\"\")+(d.serviceAccount?\"\":\" · dry-run\")):\"실패\");loadPush();}).catch(function(){alert(\"실패\");});};" +
    "$(\"uBody\").addEventListener(\"click\",function(ev){if(window.innerWidth<=760)return;var tr=ev.target&&ev.target.closest?ev.target.closest(\"tr.u-row\"):null;if(!tr)return;var nx=tr.nextElementSibling;if(nx&&nx.classList.contains(\"u-x\")){nx.classList.toggle(\"open\");}});" +
    "$(\"aout\").onclick=function(){fetch(\"/api/admin/logout\",{method:\"POST\",credentials:\"same-origin\"}).then(function(){location.reload();});};" +
    "var cached=cacheGet();if(cached){render(cached);$(\"genAt\").textContent=\"저장된 값을 먼저 표시 · 최신 데이터 불러오는 중…\";}else{skeleton();}load(false);setInterval(function(){load(false);},30000);loadPush();setInterval(function(){loadPush();},60000);" +
    "})();" +
    '</script></body></html>';
}

/* ---------- router ---------- */
async function handleAuth(request, env, url) {
  const parts = url.pathname.split("/").filter(Boolean); /* api, auth, ... */
  const route = parts.slice(2).join("/");

  if (request.method === "GET" && route === "providers") return providersStatus(env);
  if (request.method === "GET" && route === "me") return me(request, env);
  if (request.method === "POST" && route === "logout") return logout();
  if (request.method === "POST" && route === "withdraw") return withdraw(request, env);

  const m = /^(kakao|naver|google)\/(start|callback)$/.exec(route);
  if (request.method === "GET" && m) {
    const provider = m[1], action = m[2];
    try {
      if (action === "start") return await start(provider, url, env);
      return await callback(provider, url, request, env);
    } catch (e) {
      return redirect(APP_ORIGIN + "/?oauth_error=failed&provider=" + provider, [clearCookie(OAUTH_COOKIE, "/api/auth")]);
    }
  }
  return json({ ok: false, error: "not_found" }, null, 404);
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  if (path === "/api/auth" || path.startsWith("/api/auth/")) return handleAuth(request, env, url);

  if (path === "/api/user/state") {
    if (request.method === "GET") return getState(request, env);
    if (request.method === "POST") return postState(request, env);
    return json({ ok: false, error: "method_not_allowed" }, null, 405);
  }
  if (path === "/api/user/event") {
    if (request.method === "POST") return postEvent(request, env);
    return json({ ok: false, error: "method_not_allowed" }, null, 405);
  }
  if (path === "/api/metrics/hit") {
    if (request.method === "POST") return metricsHit(request, env);
    return json({ ok: false, method_not_allowed: true, error: "method_not_allowed" }, null, 405);
  }
  if (path === "/api/photo-explain") {
    if (request.method === "POST") return photoExplain(request, env);
    return json({ ok: false, error: "method_not_allowed" }, null, 405);
  }
  if (path === "/api/admin/login" && request.method === "POST") return adminLogin(request, env);
  if (path === "/api/admin/pattern/verify" && request.method === "POST") return adminPatternVerify(request, env);
  if (path === "/api/admin/pattern/setup" && request.method === "POST") return adminPatternSetup(request, env);
  if (path === "/api/admin/pattern/cancel" && request.method === "POST") return adminPatternCancel();
  if (path === "/api/admin/refresh" && request.method === "POST") return adminRefresh(request, env);
  if (path === "/api/admin/logout" && request.method === "POST") return adminLogout();
  if (path === "/api/admin/stats" && request.method === "GET") return adminStats(request, env);
  if (path === "/api/admin/push/preview" && request.method === "GET") return adminPushPreview(request, env);
  if (path === "/api/admin/push/dispatch" && request.method === "POST") return adminPushDispatch(request, env);
  if (path === "/api/push/register" && request.method === "POST") return pushRegister(request, env);
  if (path === "/api/push/optout" && request.method === "POST") return pushOptout(request, env);
  if (path === "/api/admin/me" && request.method === "GET") {
    const s = await adminSession(request, env);
    if (s) return json({ ok: true, stage: "done" });
    const pend = await adminPendingSession(request, env);
    if (pend) {
      const row = await adminPatternRow(env, adminIdWanted(env));
      return json({ ok: false, stage: "pattern", needsSetup: !row });
    }
    return json({ ok: false });
  }
  return json({ ok: false, error: "not_found" }, null, 404);
}

/* ---------- 일반 웹 브라우저 차단 — Google Play 앱 설치 안내(화이트·쿨그레이 미니멀) ----------
   - 안드로이드 앱 WebView 1.0.0~1.1.2 은 모두 UA 끝에 "SonhaeAndroid/x.y.z" 를 붙이고 window.AndroidAd 브리지를 노출한다.
   - 2026-12-26 보강: 앱 WebView 안의 서비스 워커(sw.js)가 fetch 로 보내는 요청은 WebSettings.setUserAgentString 이
     적용되지 않아 기본 Android WebView UA('; wv) … Version/4.0')로 나간다 → UA 만으로는 앱을 못 알아본다.
     그래서 앱 판별 신호를 셋으로 늘린다(아래 isAppWebView).
   - 일반 웹 통과 예외: /admin 에서 로그인한 관리자(서명 쿠키 sonhae_admin) · ?admin=1(30일 쿠키 sonhae_webpass=1).
   - /privacy.html · /app-ads.txt · /api/* · 이미지/JS/CSS/음성/JSON 등 정적 파일은 라우팅 자체가 다르므로 그대로 통과. */
const WEB_APPS_GO = "https://play.google.com/store/apps/details?id=com.ilhajob.sonhae";
function isAppWebView(request) {
  const ua = request.headers.get("user-agent") || "";
  /* ① WebView 가 직접 보내는 탐색·서브리소스 요청 — UA 끝 SonhaeAndroid/x.y.z */
  if (/SonhaeAndroid\/\d/i.test(ua)) return true;
  /* ② 안드로이드 WebView 가 모든 요청에 자동으로 붙이는 패키지 헤더. 일반 브라우저 주소창·다른 앱 WebView
     (패키지명이 다름)·XMLHttpRequest 로는 이 값을 만들 수 없다. */
  if ((request.headers.get("x-requested-with") || "").trim().toLowerCase() === "com.ilhajob.sonhae") return true;
  /* ③ 앱 WebView 안 서비스 워커가 붙이는 표식(sw.js 의 X-Sonhae-App: 1). WebView 기본 UA('; wv)'/'Version/4.0')
     와 함께일 때만 통과 — 일반 브라우저(SW UA 에 wv 없음)는 sw.js 가 이 표식을 붙이지 않고, 설령 임의로 붙여도
     UA 가 일반 브라우저면 차단된다. */
  if ((request.headers.get("x-sonhae-app") || "").trim() === "1" && /;\s*wv\)|\bwv\b|Version\/4\.0/i.test(ua)) return true;
  return false;
}
function hasWebpassCookie(request) {
  const c = request.headers.get("cookie") || "";
  return /(?:^|;\s*)sonhae_webpass=1(?:;|$)/.test(c);
}
/* 앱 WebView 안에서 이 차단 화면이 잘못 떴을 때의 자가 복구 스크립트. 일반 웹 브라우저에서는 절대 동작하지 않는다.
   - window.AndroidAd / window.AndroidOcr 브리지(앱만 노출) 또는 navigator.userAgent 의 SonhaeAndroid/ 로만 앱이라고 판정.
   - Cache Storage(차단 화면·구버전 캐시)를 비우고 서비스 워커 등록을 해제한 뒤 "/" 로 다시 연다.
     서비스 워커가 해제되면 다음 탐색은 WebView 자신의 UA(SonhaeAndroid/…)로 서버에 직접 가므로 앱 본문을 받는다.
   - 15초 안에 같은 복구를 두 번 하지 않는다(무한 새로고침 방지). */
const SITE_BLOCK_RECOVER =
  '<script>(function(){' +
  'var app=false;' +
  'try{if(window.AndroidAd||window.AndroidOcr)app=true;}catch(e){}' +
  'if(/SonhaeAndroid\\/\\d/i.test(navigator.userAgent||""))app=true;' +
  'if(!app)return;' +
  'try{var K="sonhae_app_recover_at",now=Date.now(),last=0;' +
  'try{last=Number(sessionStorage.getItem(K)||0);}catch(e){}' +
  'if(last&&now-last<15000)return;' +
  'try{sessionStorage.setItem(K,String(now));}catch(e){}' +
  'var jobs=[];' +
  'try{if(window.caches&&caches.keys)jobs.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));}).catch(function(){}));}catch(e){}' +
  'try{if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations)jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister();}));}).catch(function(){}));}catch(e){}' +
  'Promise.all(jobs).then(function(){location.replace("/");},function(){location.replace("/");});' +
  '}catch(e){}})();</scr' + 'ipt>';
/* 차단 응답에는 X-Sonhae-Blocked: 1 표식을 붙인다 — sw.js 가 이 표식이 있는 응답을 절대 앱 화면으로 쓰거나
   Cache Storage 에 저장하지 않도록(2026-12-26 사고: 차단 화면이 서비스 워커 캐시에 덮어써져 앱이 고착). */
function webBlockedResponse() {
  const res = html(webBlockedPage());
  const headers = new Headers(res.headers);
  headers.set("X-Sonhae-Blocked", "1");
  headers.set("Cache-Control", "no-store, max-age=0");
  return new Response(res.body, { status: res.status, headers });
}
function webBlockedPage() {
  const playIcon = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 3.2c0-.9 1-1.5 1.8-1L19.6 11c.7.4.7 1.5 0 1.9L5.8 21.8c-.8.5-1.8-.1-1.8-1V3.2Z"/></svg>';
  return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="robots" content="noindex,nofollow"><title>보험설계사 쪽집게 · 앱 설치 안내</title>' +
    '<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">' +
    '<style>' +
    "*,*:before,*:after{box-sizing:border-box}" +
    "html,body{margin:0;padding:0;width:100%;max-width:100%;overflow-x:hidden;overflow-x:clip;background:#F3F5F9;color:#0F172A;-webkit-text-size-adjust:100%}" +
    "body{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;font-family:Pretendard,-apple-system,BlinkMacSystemFont,\"Apple SD Gothic Neo\",\"Malgun Gothic\",sans-serif;letter-spacing:-.02em}" +
    ".wrap{width:100%;max-width:440px;padding:28px 20px calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:18px}" +
    ".card{width:100%;background:#fff;border:1px solid #E4E9F1;border-radius:24px;padding:34px 22px 26px;text-align:center;box-shadow:0 10px 30px rgba(15,23,42,.05)}" +
    ".ic{width:88px;height:88px;border-radius:23px;display:block;margin:0 auto 16px;box-shadow:0 8px 22px rgba(15,23,42,.12)}" +
    "h1{margin:0;font-size:22px;font-weight:900;letter-spacing:-.04em}" +
    ".lead{margin:10px 0 0;font-size:14.5px;line-height:1.68;color:#5B6577;font-weight:600;word-break:keep-all}" +
    ".play{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:58px;margin-top:24px;padding:0 14px;border-radius:16px;background:#111827;color:#fff;text-decoration:none;font-size:16px;font-weight:900;letter-spacing:-.03em;box-shadow:0 8px 20px rgba(17,24,39,.2)}" +
    ".play:active{transform:translateY(1px);background:#1F2937}.play svg{flex:0 0 auto}" +
    ".hint{margin:12px 0 0;font-size:11.5px;color:#94A3B8;font-weight:700}" +
    ".foot{display:flex;align-items:center;gap:10px;font-size:12px;font-weight:700;color:#8A94A6}" +
    ".foot a{color:#64748B;text-decoration:none;padding:6px 4px}.foot i{width:1px;height:10px;background:#CBD5E1}" +
    "@media(max-width:359px){.card{padding:28px 16px 22px}.play{font-size:15px}}" +
    '</style></head><body>' +
    '<main class="wrap">' +
    '<section class="card">' +
    '<img class="ic" src="/icons/icon-192.png" alt="보험설계사 쪽집게 앱 아이콘">' +
    '<h1>보험설계사 쪽집게</h1>' +
    '<p class="lead">기출문제 풀이·오답노트·AI 사진 해설은<br>Google Play 공식 앱에서 무료로 이용할 수 있어요.</p>' +
    '<a class="play" id="playInstall" href="' + WEB_APPS_GO + '" target="_blank" rel="noopener">' + playIcon + '<span>Google Play에서 무료 설치</span></a>' +
    '<p class="hint">이미 앱을 설치하셨다면 앱을 열어 주세요.</p>' +
    '</section>' +
    '<nav class="foot"><a href="/privacy.html">개인정보처리방침</a></nav>' +
    '</main>' + SITE_BLOCK_RECOVER + '</body></html>';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env, url);
    if (url.pathname === "/admin" || url.pathname === "/admin/" || url.pathname === "/admin.html") {
      const sess = await adminSession(request, env);
      if (sess) return html(adminPage("dashboard"));
      const g = await guardRead(env, adminClientIp(request));
      const lockedSec = (g.until && g.until > Date.now()) ? Math.ceil((g.until - Date.now()) / 1000) : 0;
      const pend = await adminPendingSession(request, env);
      if (pend) {
        const row = await adminPatternRow(env, adminIdWanted(env));
        return html(adminPage(row ? "verify" : "setup", { lockedSec: lockedSec }));
      }
      return html(adminPage("login", { lockedSec: lockedSec }));
    }
    /* 일반 웹 브라우저는 앱 첫 화면(/)·index.html 대신 앱 설치 안내만 본다. 앱 WebView·관리자는 통과. */
    if ((url.pathname === "/" || url.pathname === "/index.html") && (request.method === "GET" || request.method === "HEAD")) {
      const adminParam = url.searchParams.get("admin") === "1";
      if (!isAppWebView(request) && !hasWebpassCookie(request) && !adminParam) {
        const sess = await adminSession(request, env);
        if (!sess) return webBlockedResponse();
      }
      const res = await env.ASSETS.fetch(request);
      /* 2026-12-23: 첫 화면 HTML 은 HTTP 캐시에 남기지 않는다(no-store).
         실기기 WebView 가 구버전 HTML 을 붙들지 않도록, 캐시는 서비스 워커(Cache Storage)가 관리한다. */
      const headers = new Headers(res.headers);
      headers.set("Cache-Control", "no-store, max-age=0");
      if (adminParam) {
        headers.append("Set-Cookie", "sonhae_webpass=1; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax; Secure");
      }
      return new Response(res.body, { status: res.status, headers });
    }
    /* 2026-12-23: 파트 풀이 스크립트도 HTTP 캐시 고착을 막는다(?v= 쿼리와 함께 no-store). */
    if (url.pathname === "/part-study.js" && (request.method === "GET" || request.method === "HEAD")) {
      const res = await env.ASSETS.fetch(request);
      const headers = new Headers(res.headers);
      headers.set("Cache-Control", "no-store, max-age=0");
      return new Response(res.body, { status: res.status, headers });
    }
    return env.ASSETS.fetch(request);
  },
};
