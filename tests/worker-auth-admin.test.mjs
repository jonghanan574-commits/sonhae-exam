/* 보험설계사 쪽집게 — oauth/_worker.js 로컬 검증 (2026-12-22)
 * node:sqlite 로 D1 바인딩을 흉내 내 소셜 로그인 콜백 → 세션 → 기록 동기화 → 이용 기록 →
 * 관리자 로그인/통계 → 회원 탈퇴까지 실제 요청으로 검증한다.
 * 실행: node --experimental-sqlite --no-warnings tests/worker-auth-admin.test.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerPath = path.join(here, "..", "oauth", "_worker.js");
let src = fs.readFileSync(workerPath, "utf8").replace("export default {", "const __exportDefault = {");
const { fetch: workerFetch } = new Function(src + "\nreturn { fetch: __exportDefault.fetch };")();

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log("  ok  " + label); }
  else { fail++; console.log("FAIL  " + label + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 400) : "")); }
}
function eq(a, b, label) { ok(a === b, label, { got: a, want: b }); }

/* ---------- D1 mock (node:sqlite) ---------- */
const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE users (uid TEXT PRIMARY KEY, provider TEXT NOT NULL, nick TEXT NOT NULL DEFAULT '', agreed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, visit_count INTEGER NOT NULL DEFAULT 1);
CREATE TABLE user_state (uid TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL);
CREATE TABLE withdrawn (uid TEXT PRIMARY KEY, withdrawn_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS daily_metrics (day TEXT NOT NULL, metric TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric));
`);
const D1 = {
  prepare(sql) {
    let params = [];
    return {
      bind(...a) { params = a; return this; },
      async run() { db.prepare(sql).run(...params); return { success: true }; },
      async first() { return db.prepare(sql).get(...params) || null; },
      async all() { return { success: true, results: db.prepare(sql).all(...params) }; },
    };
  },
};
const ADMIN_PW = "test-admin-pw-123";
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const env = {
  AUTH_SECRET: "unit-test-secret-unit-test-secret-1234567890",
  GOOGLE_CLIENT_ID: "g-client-id", GOOGLE_CLIENT_SECRET: "g-client-secret",
  KAKAO_REST_API_KEY: "k-rest-key", KAKAO_CLIENT_SECRET: "k-secret",
  ADMIN_PASSWORD_HASH: sha(ADMIN_PW),
  DB: D1,
  ASSETS: { async fetch(req) { return new Response("ASSET:" + new URL(req.url).pathname, { status: 200, headers: { "content-type": "text/plain" } }); } },
};
const ORIGIN = "https://sonhae-exam.pages.dev";
const req = (p, opts = {}) => new Request(ORIGIN + p, opts);
const bodyText = async (res) => await res.text();
const jsonBody = async (res) => { try { return JSON.parse(await res.text()); } catch (e) { return null; } };
function cookiesOf(res) {
  const out = {};
  const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const c of list) { const kv = c.split(";")[0]; const i = kv.indexOf("="); out[kv.slice(0, i)] = kv.slice(i + 1); }
  return out;
}
const PATTERN = [0, 1, 2, 5];
/* 아이디·비밀번호(1차) → 3×3 패턴(2차) 전체 흐름을 통과해 sonhae_admin 쿠키를 받는다. */
async function adminLoginCookie(opts = {}) {
  const ip = opts.ip || "198.51.100.10";
  const base = Object.assign({ "CF-Connecting-IP": ip }, opts.headers || {});
  const login = await workerFetch(req("/api/admin/login", {
    method: "POST", headers: base,
    body: JSON.stringify({ id: "ilhajob79", password: opts.password || ADMIN_PW, remember: !!opts.remember }),
  }), env);
  const d = await jsonBody(login);
  if (!d || !d.ok || d.stage !== "pattern") return { cookie: "", pending: "", login: d, error: d };
  const pending = "sonhae_admp2=" + cookiesOf(login).sonhae_admp2;
  const url = d.needsSetup ? "/api/admin/pattern/setup" : "/api/admin/pattern/verify";
  const payload = d.needsSetup
    ? { pattern: opts.pattern || PATTERN, confirm: opts.pattern || PATTERN }
    : { pattern: opts.pattern || PATTERN };
  const res = await workerFetch(req(url, {
    method: "POST", headers: Object.assign({}, base, { Cookie: pending }), body: JSON.stringify(payload),
  }), env);
  const dd = await jsonBody(res);
  const c = cookiesOf(res).sonhae_admin;
  return { cookie: c ? "sonhae_admin=" + c : "", pending, login: d, error: dd, res };
}
function cookieHeaderOf(res, prev = "") {
  const out = cookiesOf(res);
  const parts = [];
  for (const k of Object.keys(out)) parts.push(k + "=" + out[k]);
  if (!parts.length) return prev;
  return parts.join("; ");
}

/* ---------- 0. static / providers ---------- */
console.log("[0] providers · static");
{
  const r = await workerFetch(req("/api/auth/providers"), env);
  const d = await jsonBody(r);
  eq(d && d.kakao, true, "kakao enabled");
  eq(d && d.google, true, "google enabled");
  eq(d && d.naver, false, "naver not configured");
  const st = await workerFetch(req("/"), env);
  ok((await bodyText(st)).includes("Google Play에서 무료 설치"), "general browser GET / → install landing");
  const stApp = await workerFetch(req("/", { headers: { "user-agent": "Mozilla/5.0 SonhaeAndroid/1.1.1" } }), env);
  eq(await bodyText(stApp), "ASSET:/", "app WebView GET / → static pass-through");
  const nf = await workerFetch(req("/api/nope"), env);
  eq(nf.status, 404, "unknown api 404");
}

/* ---------- 1. OAuth google start/callback (fetch stubbed for provider) ---------- */
console.log("[1] google oauth");
const realFetch = globalThis.fetch;
let sessionCookie = "";
let uid1 = "";
{
  const r1 = await workerFetch(req("/api/auth/google/start?agree=1"), env);
  eq(r1.status, 302, "start 302");
  const loc = new URL(r1.headers.get("location"));
  eq(loc.hostname, "accounts.google.com", "start goes to google");
  eq(loc.searchParams.get("client_id"), "g-client-id", "client_id");
  eq(loc.searchParams.get("redirect_uri"), ORIGIN + "/api/auth/google/callback", "redirect_uri");
  const state = loc.searchParams.get("state");
  ok(!!state && state.length > 20, "state issued");
  const oauthCookie = "sonhae_oauth=" + cookiesOf(r1).sonhae_oauth;
  ok(cookiesOf(r1).sonhae_oauth && cookiesOf(r1).sonhae_oauth.length > 10, "oauth state cookie set");

  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith("https://oauth2.googleapis.com/token")) {
      const b = String(opts.body);
      ok(b.includes("code=the-code") && b.includes("code_verifier="), "token request carries code+pkce verifier");
      return new Response(JSON.stringify({ access_token: "at-123", token_type: "Bearer" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (String(url).startsWith("https://openidconnect.googleapis.com/v1/userinfo")) {
      ok((opts.headers.Authorization || "").includes("Bearer at-123"), "userinfo uses access token");
      return new Response(JSON.stringify({ sub: "google-sub-001", name: "테스터" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected fetch " + url);
  };
  const r2 = await workerFetch(req("/api/auth/google/callback?code=the-code&state=" + encodeURIComponent(state), { headers: { Cookie: oauthCookie } }), env);
  eq(r2.status, 302, "callback 302");
  ok(r2.headers.get("location").includes("oauth=ok"), "callback redirects oauth=ok", r2.headers.get("location"));
  const c = cookiesOf(r2);
  ok(!!c.sonhae_sid, "session cookie set");
  sessionCookie = cookieHeaderOf(r2);
  const row = db.prepare("SELECT * FROM users").get();
  eq(row && row.provider, "google", "users row created");
  eq(row.nick, "테스터", "nick stored");
  uid1 = row.uid;
  ok(uid1.length === 64, "uid is sha256 hex");
  ok(!JSON.stringify(row).includes("google-sub-001"), "raw provider id not stored");

  // state mismatch is rejected
  const r3 = await workerFetch(req("/api/auth/google/callback?code=x&state=bad", { headers: { Cookie: oauthCookie } }), env);
  ok(r3.headers.get("location").includes("oauth_error=state"), "state mismatch rejected");
  globalThis.fetch = realFetch;
}

/* ---------- 2. me · logout · me ---------- */
console.log("[2] session");
{
  const r = await workerFetch(req("/api/auth/me", { headers: { Cookie: sessionCookie } }), env);
  const d = await jsonBody(r);
  eq(d.ok, true, "me ok");
  eq(d.provider, "google", "me provider");
  eq(d.nick, "테스터", "me nick");
  eq(d.uid, uid1, "me uid");
  const anon = await jsonBody(await workerFetch(req("/api/auth/me"), env));
  eq(anon.ok, false, "me without cookie is not ok");
}

/* ---------- 3. state sync ---------- */
console.log("[3] state sync");
{
  const big = JSON.stringify({ rounds: { 1: { answers: [1, 2], submitted: true } }, last: 1, lastQ: 1 });
  const post = await workerFetch(req("/api/user/state", {
    method: "POST", headers: { Cookie: sessionCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ keys: { "sonhae_exam50.v20261202": big, "sonhae_saju.v1": "{\"y\":1990}", "sonhae_reward.v1": "x", "sonhae_login.v1": "no", "evil_key": "no", "partExam.v1.0": "{\"0\":{\"done\":true}}" } }),
  }), env);
  const pd = await jsonBody(post);
  eq(pd.ok, true, "state post ok");
  ok(!!pd.updatedAt, "state post returns updatedAt");
  const get = await jsonBody(await workerFetch(req("/api/user/state", { headers: { Cookie: sessionCookie } }), env));
  eq(get.ok, true, "state get ok");
  const keys = get.state && get.state.keys;
  ok(keys && keys["sonhae_exam50.v20261202"] === big, "exam state round-trip");
  ok(keys && keys["sonhae_saju.v1"] === "{\"y\":1990}", "saju state round-trip");
  ok(keys && keys["partExam.v1.0"] === "{\"0\":{\"done\":true}}", "partExam round-trip");
  ok(keys && !("sonhae_reward.v1" in keys) && !("sonhae_login.v1" in keys) && !("evil_key" in keys), "excluded keys filtered");
  const anon = await workerFetch(req("/api/user/state"), env);
  eq(anon.status, 401, "state requires login");
  const tooBig = await workerFetch(req("/api/user/state", { method: "POST", headers: { Cookie: sessionCookie } , body: JSON.stringify({ keys: { "sonhae_x": "a".repeat(150000), "sonhae_y": "b".repeat(100000) } }) }), env);
  eq(tooBig.status, 413, "oversized state rejected");
}

/* ---------- 4. events ---------- */
console.log("[4] events");
{
  const post = await workerFetch(req("/api/user/event", { method: "POST", headers: { Cookie: sessionCookie }, body: JSON.stringify({ kind: "exam_result", detail: { round: 1, ok: true } }) }), env);
  eq((await jsonBody(post)).ok, true, "event exam_result ok");
  await workerFetch(req("/api/user/event", { method: "POST", headers: { Cookie: sessionCookie }, body: JSON.stringify({ kind: "saju" }) }), env);
  await workerFetch(req("/api/user/event", { method: "POST", headers: { Cookie: sessionCookie }, body: JSON.stringify({ kind: "tarot" }) }), env);
  const bad = await workerFetch(req("/api/user/event", { method: "POST", headers: { Cookie: sessionCookie }, body: JSON.stringify({ kind: "hack" }) }), env);
  eq(bad.status, 400, "unknown event kind rejected");
  eq(db.prepare("SELECT COUNT(*) AS n FROM events").get().n, 3, "3 events stored");
}

/* ---------- 4b. anonymous daily metrics ---------- */
console.log("[4b] metrics");
{
  const hit = (metric, extra) => workerFetch(req("/api/metrics/hit", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ metric }, extra || {})),
  }), env);
  eq((await jsonBody(await hit("uv_total"))).ok, true, "uv_total ok (no login)");
  await hit("ad_start"); await hit("ad_start"); await hit("ad_done"); await hit("ad_fallback");
  await hit("reward_exam_done"); await hit("reward_exam_done"); await hit("reward_photo_done");
  /* 2026-12-24: 미로드·스킵 진단 카운터 */
  await hit("ad_noload"); await hit("ad_noload"); await hit("reward_start"); await hit("reward_start"); await hit("reward_noload"); await hit("reward_early");
  const intr = await hit("ad_done", { uid: "secret-uid", ip: "1.2.3.4", email: "a@b.c", device: "dev-1" });
  eq((await jsonBody(intr)).ok, true, "metric ignores extra fields");
  eq((await hit("hack")).status, 400, "unknown metric rejected");
  eq((await workerFetch(req("/api/metrics/hit"), env)).status, 405, "GET metrics rejected");
  const rows = db.prepare("SELECT metric, count FROM daily_metrics ORDER BY metric").all();
  const m = Object.fromEntries(rows.map(r => [r.metric, r.count]));
  eq(m.uv_total, 1, "uv_total=1");
  eq(m.ad_start, 2, "ad_start=2");
  eq(m.ad_done, 2, "ad_done=2");
  eq(m.ad_fallback, 1, "ad_fallback=1");
  eq(m.reward_exam_done, 2, "reward_exam_done=2");
  eq(m.reward_photo_done, 1, "reward_photo_done=1");
  eq(m.ad_noload, 2, "ad_noload=2");
  eq(m.reward_start, 2, "reward_start=2");
  eq(m.reward_noload, 1, "reward_noload=1");
  eq(m.reward_early, 1, "reward_early=1");
  eq(Object.keys(db.prepare("SELECT * FROM daily_metrics").get()).sort().join(","), "count,day,metric", "daily_metrics has no personal columns");
  ok(!JSON.stringify(db.prepare("SELECT * FROM daily_metrics").all()).includes("1.2.3.4"), "no ip stored");
}

/* ---------- 5. admin ---------- */
console.log("[5] admin");
{
  const pageAnon = await workerFetch(req("/admin"), env);
  const htmlAnon = await bodyText(pageAnon);
  ok(pageAnon.status === 200 && htmlAnon.includes("관리자 로그인") && !htmlAnon.includes("가입자 목록") && !htmlAnon.includes("전체 방문자"), "admin page shows login form when not authed");
  const noStats = await workerFetch(req("/api/admin/stats"), env);
  eq(noStats.status, 401, "admin stats blocked without cookie");
  const wrong = await workerFetch(req("/api/admin/login", { method: "POST", body: JSON.stringify({ id: "ilhajob79", password: "wrong" }) }), env);
  eq(wrong.status, 401, "wrong admin password rejected");
  const login = await workerFetch(req("/api/admin/login", { method: "POST", body: JSON.stringify({ id: "ilhajob79", password: ADMIN_PW }) }), env);
  const loginD = await jsonBody(login);
  ok(loginD && loginD.ok === true && loginD.stage === "pattern" && loginD.needsSetup === true, "admin password ok → pattern step (first-run setup)", loginD);
  ok(!cookiesOf(login).sonhae_admin && !!cookiesOf(login).sonhae_admp2, "no admin session before pattern (pending cookie only)");
  const pendCookie = "sonhae_admp2=" + cookiesOf(login).sonhae_admp2;
  const noStatsPending = await workerFetch(req("/api/admin/stats", { headers: { Cookie: pendCookie } }), env);
  eq(noStatsPending.status, 401, "stage-1 only (pending cookie) → stats 401");
  const pendPage = await bodyText(await workerFetch(req("/admin", { headers: { Cookie: pendCookie } }), env));
  ok(pendPage.includes("관리자 패턴 등록") && !pendPage.includes("가입자 목록"), "pending cookie → /admin shows pattern setup, not dashboard");
  const setupRes = await workerFetch(req("/api/admin/pattern/setup", { method: "POST", headers: { Cookie: pendCookie }, body: JSON.stringify({ pattern: PATTERN, confirm: PATTERN }) }), env);
  const setupD = await jsonBody(setupRes);
  ok(setupD && setupD.ok === true && setupD.registered === true, "pattern setup ok (등록)", setupD);
  const adminCookie = "sonhae_admin=" + cookiesOf(setupRes).sonhae_admin;
  ok(!!cookiesOf(setupRes).sonhae_admin && !cookiesOf(setupRes).sonhae_admp2?.length, "admin cookie set after pattern (pending cleared)");
  const page = await bodyText(await workerFetch(req("/admin", { headers: { Cookie: adminCookie } }), env));
  ok(page.includes("가입자 목록") && page.includes("최근 14일 추이"), "admin page shows dashboard when authed");
  ok(page.includes("오늘 전체 방문자") && page.includes("전면광고 재생 / 완료"), "admin page has visitor + interstitial cards");
  ok(page.includes("보상형 광고 완료"), "admin page has rewarded-completion card");
  ok(page.includes("공식 클릭·수익금은 Google AdMob 콘솔 기준"), "admin page notes AdMob console for clicks/revenue");
  ok(page.includes("실제 광고 완료 횟수 기준") && page.includes("시험 채점·사진 해설 횟수는 광고 완료가 아니므로"), "admin page explains estimate basis (actual ad completions only)");
  ok(page.includes("grid-column:1/-1") && page.includes("wide rw") && page.includes("wide rev"), "admin page has wide rewarded + revenue cards (no half-empty slot)");
  ok(page.includes("08:45 이후 집계") && page.includes("2026-12-24 08:45 이전 보상형 광고는 미집계 → 이달 공식 수익은 AdMob 콘솔 기준"), "admin page shows 08:45 rewarded tracking start");
  ok(page.includes("AdMob 콘솔 바로가기") && page.includes("https://apps.admob.com") && page.includes("_blank") && page.includes("noopener noreferrer"), "admin page links to AdMob console (new tab, safe rel)");
  ok(page.includes("광고 미로드 (전면 / 보상형) · 오늘") && page.includes("diagHtml") && page.includes("wide diag"), "admin page has ad noload/skip diagnostics wide card");
  ok(page.includes("전면 미로드") && page.includes("보상형 시작") && page.includes("보상형 미로드") && page.includes("보상형 중도 닫힘"), "admin page diagnostics card lists 전면 미로드·보상형 시작·미로드·중도 닫힘");
  ok(page.includes("dgrid") && page.includes("grid-template-columns:repeat(2,minmax(0,1fr))") && page.includes("class=\"dt\"") && page.includes("dcap"), "admin page diagnostics card uses 2x2 tile grid");
  ok(page.includes("s.adNoloadToday") && page.includes("s.adNoloadTotal") && page.includes("s.rewardStartToday") && page.includes("s.rewardNoloadToday") && page.includes("s.rewardEarlyToday"), "admin page reads new summary metric fields");
  ok(page.includes("v20261224d) 배포 이후부터 집계") && page.includes("0.8초 안"), "admin page notes v20261224d diagnostics start + fast-close rule");
  {
    const sc = page.slice(page.indexOf("<script>") + 8, page.lastIndexOf("</script>"));
    let synOk = true, synErr = "";
    try { new Function(sc); } catch (e) { synOk = false; synErr = e.message; }
    ok(synOk, "admin dashboard script parses as valid JS", synErr);
  }
  ok(page.includes("오늘 예상 수익 (추정)") && !page.includes("이달 예상 수익 (추정)"), "admin revenue card titled today estimate");
  ok(page.includes('num(s.estTodayKrw||0)') && page.includes("오늘 전면광고</em>") && page.includes("오늘 보상형 광고</em>") && page.includes("누적 집계(전면 "), "admin page shows today breakdown + cumulative estimate");
  ok(page.includes("@media(max-width:760px)") && page.includes("white-space:nowrap"), "admin page has mobile header css");
  ok(page.includes("<th>광고</th>") && page.includes('data-l=\"광고\"'), "admin page has 광고 column (desktop + mobile)");
  ok(page.includes("보상 완료") && !page.includes('보상형 완료\",s.rewardDoneToday'), "today-use 6th cell label is single-line 보상 완료");
  ok(page.includes("overflow:hidden;white-space:nowrap;letter-spacing:-.02em"), "today-use cells never wrap labels");
  ok(page.includes('um-ad\"><span class=\"lb\">광고</span>') && page.includes('전면 <b>') && page.includes('보상 <b>'), "user row has ad count chips (전면 N · 보상 N)");
  ok(page.includes("displayNick||u.nick"), "admin page renders numbered display nick");
  ok(page.includes("회원별 광고 횟수(전면 N · 보상 N)는 이 업데이트 이후") && page.includes("그 이전에 본 광고는 0으로 표시됩니다"), "admin page notes per-user ad counts start now (past = 0)");
  const stats = await jsonBody(await workerFetch(req("/api/admin/stats", { headers: { Cookie: adminCookie } }), env));
  eq(stats.ok, true, "stats ok");
  eq(stats.summary.users, 1, "stats users=1");
  eq(stats.summary.uvToday, 1, "stats uvToday=1");
  eq(stats.summary.uvTotal, 1, "stats uvTotal=1");
  eq(stats.summary.adStartToday, 2, "stats adStartToday=2");
  eq(stats.summary.adStartTotal, 2, "stats adStartTotal=2");
  eq(stats.summary.adDoneToday, 2, "stats adDoneToday=2");
  eq(stats.summary.adDoneTotal, 2, "stats adDoneTotal=2");
  eq(stats.summary.adFallbackToday, 1, "stats adFallbackToday=1");
  eq(stats.summary.rewardExamDoneTotal, 2, "stats rewardExamDoneTotal=2");
  eq(stats.summary.rewardPhotoDoneTotal, 1, "stats rewardPhotoDoneTotal=1");
  eq(stats.summary.rewardDoneTotal, 3, "stats rewardDoneTotal=3");
  eq(stats.summary.rewardDoneToday, 3, "stats rewardDoneToday=3");
  eq(stats.summary.adNoloadTotal, 2, "stats adNoloadTotal=2");
  eq(stats.summary.adNoloadToday, 2, "stats adNoloadToday=2");
  eq(stats.summary.rewardStartTotal, 2, "stats rewardStartTotal=2");
  eq(stats.summary.rewardStartToday, 2, "stats rewardStartToday=2");
  eq(stats.summary.rewardNoloadTotal, 1, "stats rewardNoloadTotal=1");
  eq(stats.summary.rewardNoloadToday, 1, "stats rewardNoloadToday=1");
  eq(stats.summary.rewardEarlyTotal, 1, "stats rewardEarlyTotal=1");
  eq(stats.summary.rewardEarlyToday, 1, "stats rewardEarlyToday=1");
  /* 수익 추정은 실제 광고 완료만 반영: 전면 2×6 + 보상형 3×15 = 57원 (exam_result 이벤트 1건은 미포함) */
  eq(stats.summary.estMonthKrw, 57, "estMonthKrw=57 (ad_done 2×6 + reward 3×15, no exam_result)");
  eq(stats.summary.estTodayKrw, 57, "estTodayKrw=57");
  eq(stats.summary.estMonth.adDone, 2, "estMonth.adDone=2");
  eq(stats.summary.estMonth.rewardExamDone, 2, "estMonth.rewardExamDone=2");
  eq(stats.summary.estMonth.rewardPhotoDone, 1, "estMonth.rewardPhotoDone=1");
  eq(stats.summary.estMonth.rewardDone, 3, "estMonth.rewardDone=3");
  eq(stats.summary.estMonth.total, 57, "estMonth.total=57");
  eq(stats.summary.estRates.interstitial, 6, "estRates.interstitial=6");
  eq(stats.summary.estRates.rewarded, 15, "estRates.rewarded=15");
  eq(stats.days[13].uv, 1, "today uv=1 in series");
  eq(stats.days[13].adStart, 2, "today adStart=2 in series");
  eq(stats.days[13].adDone, 2, "today adDone=2 in series");
  eq(stats.providers.google, 1, "stats provider google=1");
  eq(stats.summary.examTotal, 1, "stats examTotal=1");
  eq(stats.summary.examToday, 1, "stats examToday=1");
  eq(stats.summary.sajuTotal, 1, "stats sajuTotal=1");
  eq(stats.summary.tarotTotal, 1, "stats tarotTotal=1");
  eq(stats.summary.stateUsers, 1, "stats stateUsers=1");
  eq(stats.days.length, 14, "stats 14 day series");
  eq(stats.days[13].newUsers, 1, "today newUsers=1 in series");
  eq(stats.days[13].exams, 1, "today exams=1 in series");
  eq(stats.users.length, 1, "users list length 1");
  eq(stats.users[0].exam, 1, "users[0].exam=1");
  eq(stats.users[0].saju, 1, "users[0].saju=1");
  ok(stats.users[0].stateBytes > 0, "users[0].stateBytes>0");
  eq(stats.events.length, 3, "events list length 3");
  const out = await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie } }), env);
  ok(cookiesOf(out).sonhae_admin === "", "admin logout clears cookie");
}

/* ---------- 5b. admin self-exclusion (metrics + events) ---------- */
console.log("[5b] admin self-exclusion");
{
  const adminCookie = (await adminLoginCookie()).cookie;
  const bothCookies = sessionCookie + "; " + adminCookie;
  const pageAuthed = await bodyText(await workerFetch(req("/admin", { headers: { Cookie: adminCookie } }), env));
  ok(pageAuthed.includes("sonhae_ignore_metrics") && pageAuthed.includes("ignoreNote"), "authed admin page sets sonhae_ignore_metrics flag");
  const pageLogin = await bodyText(await workerFetch(req("/admin"), env));
  ok(!pageLogin.includes("sonhae_ignore_metrics"), "admin login page does not set ignore flag");

  const snap = () => Object.fromEntries(db.prepare("SELECT metric, count FROM daily_metrics ORDER BY metric").all().map(r => [r.metric, r.count]));
  const evCount = () => db.prepare("SELECT COUNT(*) AS n FROM events").get().n;
  const before = snap();
  const evBefore = evCount();

  const hitWith = (metric, headers, extra) => workerFetch(req("/api/metrics/hit", {
    method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers),
    body: JSON.stringify(Object.assign({ metric }, extra || {})),
  }), env);
  const eventWith = (kind, headers, extra) => workerFetch(req("/api/user/event", {
    method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers),
    body: JSON.stringify(Object.assign({ kind }, extra || {})),
  }), env);

  /* 1) 관리자 쿠키 → metrics/hit 미집계 */
  for (const mk of ["uv_total", "pv_total", "ad_start", "ad_done", "ad_fallback", "reward_exam_done", "reward_photo_done", "ad_noload", "reward_start", "reward_noload", "reward_early"]) {
    const r = await hitWith(mk, { Cookie: adminCookie });
    const d = await jsonBody(r);
    ok(r.status === 200 && d && d.ok === true && d.stored === false && d.ignored === "admin", "admin cookie metrics " + mk + " ignored", d);
  }
  /* 2) 관리자 쿠키 + 로그인 세션 → user/event 미집계 (사주·타로·시험·OX·파트) */
  for (const kind of ["saju", "tarot", "exam_result", "drill_result", "part_result"]) {
    const r = await eventWith(kind, { Cookie: bothCookies });
    const d = await jsonBody(r);
    ok(r.status === 200 && d && d.ok === true && d.stored === false && d.ignored === "admin", "admin cookie event " + kind + " ignored", d);
  }
  /* 3) 헤더 플래그(비관리자 세션) → 미집계 */
  const hm = await jsonBody(await hitWith("ad_start", { Cookie: sessionCookie, "X-Sonhae-Ignore-Metrics": "1" }));
  ok(hm && hm.ok === true && hm.stored === false && hm.ignored === "admin", "header flag metrics ignored", hm);
  const he = await jsonBody(await eventWith("saju", { Cookie: sessionCookie, "X-Sonhae-Ignore-Metrics": "1" }));
  ok(he && he.ok === true && he.stored === false && he.ignored === "admin", "header flag event ignored", he);
  /* 4) 바디 플래그 → 미집계 */
  const bm = await jsonBody(await hitWith("uv_total", { Cookie: sessionCookie }, { ignore_metrics: true }));
  ok(bm && bm.ok === true && bm.stored === false && bm.ignored === "admin", "body flag metrics ignored", bm);
  const be = await jsonBody(await eventWith("tarot", { Cookie: sessionCookie }, { ignore_metrics: 1 }));
  ok(be && be.ok === true && be.stored === false && be.ignored === "admin", "body flag event ignored", be);

  /* 5) 카운터·이벤트 수 변화 없음 + 관리자 통계에도 그대로 */
  eq(JSON.stringify(snap()), JSON.stringify(before), "daily_metrics unchanged by ignored hits");
  eq(evCount(), evBefore, "events unchanged by ignored events");
  const st = await jsonBody(await workerFetch(req("/api/admin/stats", { headers: { Cookie: adminCookie } }), env));
  eq(st.summary.uvTotal, 1, "stats uvTotal still 1");
  eq(st.summary.adStartTotal, 2, "stats adStartTotal still 2");
  eq(st.summary.sajuTotal, 1, "stats sajuTotal still 1");
  eq(st.summary.tarotTotal, 1, "stats tarotTotal still 1");
  eq(st.summary.examTotal, 1, "stats examTotal still 1");
  eq(st.summary.drillTotal, 0, "stats drillTotal still 0");
  eq(st.summary.partTotal, 0, "stats partTotal still 0");

  /* 6) 일반(비관리자) 요청은 그대로 집계 */
  const normal = await jsonBody(await eventWith("saju", { Cookie: sessionCookie }));
  ok(normal && normal.ok === true && normal.stored === true, "normal event still stored", normal);
  eq(evCount(), evBefore + 1, "events +1 for normal user");
  const nm = await jsonBody(await hitWith("uv_total", { Cookie: sessionCookie }));
  ok(nm && nm.ok === true && nm.stored === true, "normal metric still stored", nm);
  eq(snap().uv_total, before.uv_total + 1, "uv_total +1 for normal user");

  /* 7) 개인 기록 sync(/api/user/state)는 관리자 쿠키가 있어도 정상 동작 */
  const sp = await jsonBody(await workerFetch(req("/api/user/state", {
    method: "POST", headers: { Cookie: bothCookies, "Content-Type": "application/json" },
    body: JSON.stringify({ keys: { "sonhae_saju.v1": "{\"admin\":true}" } }),
  }), env));
  ok(sp && sp.ok === true, "state sync works with admin cookie", sp);
  const sg = await jsonBody(await workerFetch(req("/api/user/state", { headers: { Cookie: bothCookies } }), env));
  ok(sg && sg.ok === true && sg.state && sg.state.keys && sg.state.keys["sonhae_saju.v1"] === "{\"admin\":true}", "state round-trip with admin cookie", sg && sg.state);

  await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie } }), env);
}

/* ---------- 5c. 회원별 광고 완료 횟수 (user_ad_metrics) ---------- */
console.log("[5c] per-user ad completion counts");
{
  const adminCookie = (await adminLoginCookie()).cookie;
  const hitWith = (metric, headers, extra) => workerFetch(req("/api/metrics/hit", {
    method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers),
    body: JSON.stringify(Object.assign({ metric }, extra || {})),
  }), env);

  /* 로그인 회원(sessionCookie)이 광고를 끝까지 본 경우 uid 해시별 +1 */
  const a1 = await jsonBody(await hitWith("ad_done", { Cookie: sessionCookie }));
  ok(a1 && a1.ok === true && a1.stored === true && a1.userAttributed === true, "logged-in ad_done attributed to user", a1);
  await hitWith("ad_done", { Cookie: sessionCookie });
  await hitWith("reward_exam_done", { Cookie: sessionCookie });
  await hitWith("reward_photo_done", { Cookie: sessionCookie });
  await hitWith("reward_photo_done", { Cookie: sessionCookie });
  const a2 = await jsonBody(await hitWith("reward_photo_done", { Cookie: sessionCookie }, { uid: "spoof-uid", ip: "1.2.3.4", email: "x@y.z" }));
  ok(a2 && a2.userAttributed === true, "spoofed body uid ignored (session uid only)", a2);
  /* 비광고 지표·비로그인 광고는 회원별 카운트에 안 들어감 */
  const uv = await jsonBody(await hitWith("uv_total", { Cookie: sessionCookie }));
  ok(uv && uv.stored === true && uv.userAttributed === false, "non-ad metric not attributed to user", uv);
  const anonAd = await jsonBody(await hitWith("ad_done", {}));
  ok(anonAd && anonAd.stored === true && anonAd.userAttributed === false, "anonymous ad not attributed", anonAd);
  /* 봇·관리자 쿠키 제외는 회원별 카운트에도 적용 */
  const admAd = await jsonBody(await hitWith("reward_exam_done", { Cookie: sessionCookie + "; " + adminCookie }));
  ok(admAd && admAd.stored === false && admAd.ignored === "admin" && !admAd.userAttributed, "admin cookie ad ignored for per-user too", admAd);

  const rows = db.prepare("SELECT metric, count FROM user_ad_metrics WHERE uid = ? ORDER BY metric").all(uid1);
  const m = Object.fromEntries(rows.map(r => [r.metric, r.count]));
  eq(m.ad_done, 2, "user_ad_metrics ad_done=2 (logged-in only; 1 anon excluded)");
  eq(m.reward_exam_done, 1, "user_ad_metrics reward_exam_done=1");
  eq(m.reward_photo_done, 3, "user_ad_metrics reward_photo_done=3");
  eq(db.prepare("SELECT COUNT(*) AS n FROM user_ad_metrics").get().n, 3, "only session uid attributed (3 metric rows)");
  eq(db.prepare("SELECT COUNT(DISTINCT uid) AS n FROM user_ad_metrics").get().n, 1, "spoof uid not stored");
  ok(!JSON.stringify(db.prepare("SELECT * FROM user_ad_metrics").all()).includes("1.2.3.4") && !JSON.stringify(db.prepare("SELECT * FROM user_ad_metrics").all()).includes("x@y.z"), "no ip/email in user_ad_metrics");
  eq(Object.keys(db.prepare("SELECT * FROM user_ad_metrics").get()).sort().join(","), "count,metric,uid,updated_at", "user_ad_metrics columns");

  /* 관리자 통계: 회원 행 광고 횟수 + 일별 합계 증가 */
  const st = await jsonBody(await workerFetch(req("/api/admin/stats?refresh=1", { headers: { Cookie: adminCookie } }), env));
  eq(st.users.length, 1, "users length 1");
  eq(st.users[0].adDone, 2, "users[0].adDone=2");
  eq(st.users[0].rewardExamDone, 1, "users[0].rewardExamDone=1");
  eq(st.users[0].rewardPhotoDone, 3, "users[0].rewardPhotoDone=3");
  eq(st.users[0].rewardDone, 4, "users[0].rewardDone=4");
  eq(st.users[0].displayNick, "테스터", "real nick kept as-is");
  eq(st.summary.adDoneTotal, 5, "summary adDoneTotal=5 (2 before + 2 logged-in + 1 anon)");
  eq(st.summary.rewardExamDoneTotal, 3, "summary rewardExamDoneTotal=3");
  eq(st.summary.rewardPhotoDoneTotal, 4, "summary rewardPhotoDoneTotal=4");
  eq(st.summary.rewardDoneTotal, 7, "summary rewardDoneTotal=7");
  eq(st.summary.estMonthKrw, 135, "estMonthKrw=135 (5×6 + 7×15)");
  await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie } }), env);
}

/* ---------- 5d. 미로드·시작 회원별 귀속 + exam_result 중복 제거 (2026-12-26) ---------- */
console.log("[5d] per-user noload/start metrics + exam_result dedupe");
{
  const adminCookie = (await adminLoginCookie()).cookie;
  const hitWith = (metric, headers) => workerFetch(req("/api/metrics/hit", {
    method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers),
    body: JSON.stringify({ metric }),
  }), env);
  const a = await jsonBody(await hitWith("ad_noload", { Cookie: sessionCookie }));
  ok(a && a.userAttributed === true, "logged-in ad_noload attributed", a);
  await hitWith("ad_noload", { Cookie: sessionCookie });
  await hitWith("reward_noload", { Cookie: sessionCookie });
  await hitWith("ad_start", { Cookie: sessionCookie });
  await hitWith("reward_start", { Cookie: sessionCookie });
  const anonNl = await jsonBody(await hitWith("ad_noload", {}));
  ok(anonNl && anonNl.userAttributed === false, "anonymous ad_noload not attributed", anonNl);
  const rows = db.prepare("SELECT metric, count FROM user_ad_metrics WHERE uid = ? AND metric IN ('ad_noload','reward_noload','ad_start','reward_start') ORDER BY metric").all(uid1);
  const m = Object.fromEntries(rows.map(r => [r.metric, r.count]));
  eq(m.ad_noload, 2, "user_ad_metrics ad_noload=2");
  eq(m.reward_noload, 1, "user_ad_metrics reward_noload=1");
  eq(m.ad_start, 1, "user_ad_metrics ad_start=1");
  eq(m.reward_start, 1, "user_ad_metrics reward_start=1");

  /* exam_result: 같은 resultId 재전송은 무시, 새 resultId 는 저장 */
  const ev = (detail) => workerFetch(req("/api/user/event", { method: "POST", headers: { Cookie: sessionCookie, "Content-Type": "application/json" }, body: JSON.stringify({ kind: "exam_result", detail }) }), env);
  const before = db.prepare("SELECT COUNT(*) AS n FROM events WHERE kind = 'exam_result'").get().n;
  const d1 = await jsonBody(await ev({ round: 49, track: "damage", mode: "exam", sScore: 80, tScore: 80, ok: true, resultId: "damage:49:ridQ1" }));
  eq(d1 && d1.stored, true, "exam_result with new resultId stored");
  const d2 = await jsonBody(await ev({ round: 49, track: "damage", mode: "exam", sScore: 80, tScore: 80, ok: true, resultId: "damage:49:ridQ1" }));
  ok(d2 && d2.ok === true && d2.stored === false && d2.duplicate === true, "same resultId duplicate ignored", d2);
  eq(db.prepare("SELECT COUNT(*) AS n FROM events WHERE kind = 'exam_result'").get().n, before + 1, "only one exam_result row for same resultId");
  const d3 = await jsonBody(await ev({ round: 49, track: "damage", mode: "exam", sScore: 80, tScore: 80, ok: true, resultId: "damage:49:ridQ2" }));
  eq(d3 && d3.stored, true, "different resultId stored even with same scores");

  /* 과거 기록(결과 ID 없음): 같은 회차·점수 조합의 재열람 중복은 1회만 센다 */
  db.prepare("INSERT INTO events (uid, kind, detail, created_at) VALUES (?, 'exam_result', ?, ?)").run(uid1, JSON.stringify({ round: 5, track: "damage", mode: "learn", sScore: 40, tScore: 60, ok: false }), new Date().toISOString());
  db.prepare("INSERT INTO events (uid, kind, detail, created_at) VALUES (?, 'exam_result', ?, ?)").run(uid1, JSON.stringify({ round: 5, track: "damage", mode: "learn", sScore: 40, tScore: 60, ok: false }), new Date().toISOString());

  const st = await jsonBody(await workerFetch(req("/api/admin/stats?refresh=1", { headers: { Cookie: adminCookie } }), env));
  const u = st.users[0];
  eq(u.adNoload, 2, "users[0].adNoload=2");
  eq(u.rewardNoload, 1, "users[0].rewardNoload=1");
  eq(u.adNoloadTotal, 3, "users[0].adNoloadTotal=3 (전면+보상형 미로드)");
  eq(u.adStart, 1, "users[0].adStart=1");
  eq(u.rewardStart, 1, "users[0].rewardStart=1");
  /* exam: 기존 1(round 1, 결과 ID 없음) + ridQ1 + ridQ2 + 과거 round5 중복 2건→1 = 4 */
  eq(u.exam, 4, "users[0].exam deduped = 4 (legacy 1 + ridQ1 + ridQ2 + round5 once)");
  eq(st.summary.examTotal, 4, "summary examTotal deduped = 4");
  eq(st.summary.examToday, 4, "summary examToday deduped = 4");
  const page = await bodyText(await workerFetch(req("/admin", { headers: { Cookie: adminCookie } }), env));
  ok(page.includes("미로드 <b>") && page.includes("chip nl") && page.includes("u.adNoloadTotal"), "admin page shows per-user 미로드 N (desktop + mobile chip)");
  await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie } }), env);
}

/* ---------- 6. withdraw ---------- */
console.log("[6] withdraw");
{
  const r = await workerFetch(req("/api/auth/withdraw", { method: "POST", headers: { Cookie: sessionCookie } }), env);
  const d = await jsonBody(r);
  eq(d.ok, true, "withdraw ok");
  ok(cookiesOf(r).sonhae_sid === "", "withdraw clears session cookie");
  eq(db.prepare("SELECT COUNT(*) AS n FROM users").get().n, 0, "users row deleted");
  eq(db.prepare("SELECT COUNT(*) AS n FROM user_state").get().n, 0, "user_state deleted");
  eq(db.prepare("SELECT COUNT(*) AS n FROM events").get().n, 0, "events deleted");
  eq(db.prepare("SELECT COUNT(*) AS n FROM user_ad_metrics").get().n, 0, "user_ad_metrics deleted");
  eq(db.prepare("SELECT COUNT(*) AS n FROM withdrawn").get().n, 1, "withdrawn tombstone only");
  const after = await jsonBody(await workerFetch(req("/api/auth/me", { headers: { Cookie: sessionCookie } }), env));
  eq(after.ok, false, "old session no longer valid after withdraw");
  eq(after.withdrawn, true, "old session gets withdrawn flag");
  const st = await workerFetch(req("/api/user/state", { headers: { Cookie: sessionCookie } }), env);
  eq(st.status, 401, "state blocked after withdraw");
  const again = await workerFetch(req("/api/auth/withdraw", { method: "POST", headers: { Cookie: sessionCookie } }), env);
  eq(again.status, 401, "second withdraw unauthorized");
}

/* ---------- 7. re-signup after withdraw creates fresh account ---------- */
console.log("[7] re-signup after withdraw");
{
  const r1 = await workerFetch(req("/api/auth/google/start?agree=1"), env);
  const loc = new URL(r1.headers.get("location"));
  const state = loc.searchParams.get("state");
  const oauthCookie = "sonhae_oauth=" + cookiesOf(r1).sonhae_oauth;
  globalThis.fetch = async (url) => {
    if (String(url).includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "at-2" }), { status: 200 });
    return new Response(JSON.stringify({ sub: "google-sub-001", name: "다시온" }), { status: 200 });
  };
  const r2 = await workerFetch(req("/api/auth/google/callback?code=c2&state=" + encodeURIComponent(state), { headers: { Cookie: oauthCookie } }), env);
  globalThis.fetch = realFetch;
  ok(r2.headers.get("location").includes("oauth=ok"), "re-signup callback ok");
  const row = db.prepare("SELECT * FROM users").get();
  eq(row && row.nick, "다시온", "new user row created fresh");
  eq(db.prepare("SELECT COUNT(*) AS n FROM withdrawn").get().n, 0, "tombstone cleared on re-signup");
  eq(db.prepare("SELECT COUNT(*) AS n FROM user_state").get().n, 0, "no old state resurrected");
}

/* ---------- 8. naver start fails cleanly when keys missing ---------- */
console.log("[8] naver not configured");
{
  const r = await workerFetch(req("/api/auth/naver/start?agree=1"), env);
  eq(r.status, 302, "naver start redirects back");
  ok(r.headers.get("location").includes("oauth_error=setup"), "naver setup error code");
}

/* ---------- 9. 자동화·봇 UA 는 방문자 집계에서 제외 (2026-12-23) ---------- */
console.log("[9] bot UA metrics excluded");
{
  const hitUA = (ua) => workerFetch(req("/api/metrics/hit", {
    method: "POST", headers: { "Content-Type": "application/json", "User-Agent": ua },
    body: JSON.stringify({ metric: "uv_total" }),
  }), env);
  const snap = () => Object.fromEntries(db.prepare("SELECT metric, count FROM daily_metrics ORDER BY metric").all().map(r => [r.metric, r.count]));
  const before = snap();
  const bots = [
    "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 HeadlessChrome/131.0.0.0 SonhaeAndroid/1.1.1",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 Playwright/1.49",
    "Mozilla/5.0 Puppeteer/23",
    "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 Lighthouse",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0)",
    "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
    "SomeCrawler/1.0",
    "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)",
  ];
  for (const ua of bots) {
    const r = await hitUA(ua);
    const d = await jsonBody(r);
    ok(r.status === 200 && d && d.ok === true && d.stored === false && d.ignored === "bot", "bot UA ignored: " + ua.slice(-34), d);
  }
  eq(JSON.stringify(snap()), JSON.stringify(before), "daily_metrics unchanged by bot hits");
  /* 앱 WebView · 일반 모바일 브라우저 UA 는 그대로 집계 */
  for (const ua of [
    "Mozilla/5.0 (Linux; Android 14; SM-S918N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 SonhaeAndroid/1.1.1",
    "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ]) {
    const d = await jsonBody(await hitUA(ua));
    ok(d && d.ok === true && d.stored === true && !d.ignored, "human UA still stored: " + ua.slice(-30), d);
  }
  eq(snap().uv_total, before.uv_total + 2, "uv_total +2 for app/web UA");
}

/* ---------- 10. 가입자 목록 기본 닉네임 가입순 번호 (2026-12-24) ---------- */
console.log("[10] admin default nickname numbering");
{
  const ins = db.prepare("INSERT OR REPLACE INTO users (uid, provider, nick, agreed, created_at, last_seen_at, visit_count) VALUES (?,?,?,?,?,?,?)");
  ins.run("k-old", "kakao", "카카오 수험생", 1, "2026-12-20T01:00:00.000Z", "2026-12-21T01:00:00.000Z", 1);
  /* k-mid 는 목록 맨 위(최근 접속)여야 한다 — 테스트를 돌리는 실제 현재 시각보다 항상 뒤가 되도록 상대 시각으로 둔다 */
  ins.run("k-mid", "kakao", "카카오 수험생", 1, "2026-12-21T01:00:00.000Z", new Date(Date.now() + 86400000).toISOString(), 5);
  ins.run("k-new", "kakao", "카카오 수험생", 1, "2026-12-22T01:00:00.000Z", "2026-12-23T01:00:00.000Z", 2);
  ins.run("g-one", "google", "구글 수험생", 1, "2026-12-22T02:00:00.000Z", "2026-12-22T03:00:00.000Z", 1);
  ins.run("n-real", "naver", "안종한", 1, "2026-12-22T03:00:00.000Z", "2026-12-22T04:00:00.000Z", 6);
  db.prepare("INSERT INTO events (uid, kind, detail, created_at) VALUES (?,?,?,?)").run("k-old", "saju", "", "2026-12-24T00:00:00.000Z");
  const adminCookie = (await adminLoginCookie()).cookie;
  const st = await jsonBody(await workerFetch(req("/api/admin/stats?refresh=1", { headers: { Cookie: adminCookie } }), env));
  const by = Object.fromEntries(st.users.map(u => [u.uid, u]));
  eq(by["k-old"].displayNick, "카카오 수험생 1", "oldest 카카오 수험생 → 1");
  eq(by["k-mid"].displayNick, "카카오 수험생 2", "middle 카카오 수험생 → 2");
  eq(by["k-new"].displayNick, "카카오 수험생 3", "newest 카카오 수험생 → 3");
  eq(st.users[0].uid, "k-mid", "list stays sorted by last_seen DESC while numbers fixed by join order");
  eq(by["g-one"].displayNick, "구글 수험생 1", "default 구글 수험생 numbered");
  eq(by["n-real"].displayNick, "안종한", "real nick unchanged");
  eq(by["k-mid"].adDone, 0, "member without ad history → adDone 0");
  eq(by["k-mid"].rewardDone, 0, "member without ad history → rewardDone 0");
  eq(st.events[0].nick, "카카오 수험생 1", "recent event uses numbered display nick");
  eq(st.summary.users, 6, "stats users = 다시온 + 5 inserted members");
  await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie } }), env);
  db.exec("DELETE FROM users WHERE uid IN ('k-old','k-mid','k-new','g-one','n-real'); DELETE FROM events WHERE uid='k-old';");
}

/* ---------- 11. 접속 환경(앱/웹) last_platform — 관리자 회원 목록 배지 (2026-12-25) ---------- */
console.log("[11] platform badge (app/web)");
{
  /* 11-1. /api/auth/me?platform=app → 회원 last_platform = app */
  const meApp = await jsonBody(await workerFetch(req("/api/auth/me?platform=app", { headers: { Cookie: sessionCookie } }), env));
  eq(meApp.ok, true, "me?platform=app ok");
  let row = db.prepare("SELECT uid, last_platform FROM users WHERE uid = ?").get(uid1);
  eq(row && row.last_platform, "app", "me?platform=app → users.last_platform=app");

  /* 11-2. 허용되지 않은 값은 무시 */
  await workerFetch(req("/api/auth/me?platform=hack", { headers: { Cookie: sessionCookie } }), env);
  row = db.prepare("SELECT last_platform FROM users WHERE uid = ?").get(uid1);
  eq(row.last_platform, "app", "invalid platform ignored (stays app)");

  /* 11-3. metrics/hit 본문 platform=web (로그인 세션) → web */
  await workerFetch(req("/api/metrics/hit", { method: "POST", headers: { "Content-Type": "application/json", Cookie: sessionCookie }, body: JSON.stringify({ metric: "uv_total", platform: "web" }) }), env);
  eq(db.prepare("SELECT last_platform FROM users WHERE uid = ?").get(uid1).last_platform, "web", "metrics/hit platform=web updates member");

  /* 11-4. user/event 본문 platform=app → app */
  await workerFetch(req("/api/user/event", { method: "POST", headers: { Cookie: sessionCookie }, body: JSON.stringify({ kind: "drill_result", platform: "app" }) }), env);
  eq(db.prepare("SELECT last_platform FROM users WHERE uid = ?").get(uid1).last_platform, "app", "user/event platform=app updates member");

  /* 11-5. user/state 본문 platform=web → web */
  await workerFetch(req("/api/user/state", { method: "POST", headers: { Cookie: sessionCookie }, body: JSON.stringify({ keys: { "sonhae_platform_test.v1": "1" }, platform: "web" }) }), env);
  eq(db.prepare("SELECT last_platform FROM users WHERE uid = ?").get(uid1).last_platform, "web", "user/state platform=web updates member");

  /* 11-6. 관리자 회원 목록 API: 값 있는 회원 app/web, 값 없는 기존 회원은 null(미확인) */
  db.prepare("UPDATE users SET last_platform = 'app' WHERE uid = ?").run(uid1);
  db.prepare("INSERT OR REPLACE INTO users (uid, provider, nick, agreed, created_at, last_seen_at, visit_count) VALUES (?,?,?,?,?,?,?)")
    .run("old-null", "kakao", "기존회원", 1, "2026-12-01T01:00:00.000Z", "2026-12-02T01:00:00.000Z", 1);
  const adminCookie2 = (await adminLoginCookie()).cookie;
  const st = await jsonBody(await workerFetch(req("/api/admin/stats?refresh=1", { headers: { Cookie: adminCookie2 } }), env));
  const by = Object.fromEntries(st.users.map(u => [u.uid, u]));
  eq(by[uid1] && by[uid1].lastPlatform, "app", "admin stats users[].lastPlatform = app");
  eq(by["old-null"] && by["old-null"].lastPlatform, null, "old member without value → lastPlatform null (미확인, not web)");

  /* 11-7. 관리자 페이지 HTML: 앱/웹/미확인 배지 렌더 코드 포함 */
  const page = await bodyText(await workerFetch(req("/admin", { headers: { Cookie: adminCookie2 } }), env));
  ok(page.includes("plb plb-app") && page.includes("plb plb-web") && page.includes("plb plb-unk"), "admin page has app/web/unknown badge markup");
  ok(page.includes("function plb(u)") && page.includes("lastPlatform"), "admin page renders lastPlatform badge");
  ok(page.includes("'+seen+plb(u)+'</td>") && page.includes("esc(seenS)+'</span>'+plb(u)"), "badge attached to desktop 최근 접속 and mobile summary");
  await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie2 } }), env);
  db.exec("DELETE FROM users WHERE uid = 'old-null';");
}

console.log("\nRESULT pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
