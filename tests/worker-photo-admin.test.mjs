/* 보험설계사 쪽집게 — 사진 해설 관리자 세션 우회 · 광고 전 인증 검증 (2026-12-23)
 * node:sqlite 로 D1 바인딩을 흉내 내고 OpenAI 호출만 스텁해 실제 Worker 요청으로 확인한다.
 * 실행: node --experimental-sqlite --no-warnings tests/worker-photo-admin.test.mjs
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
CREATE TABLE IF NOT EXISTS photo_explain_usage (uid TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY (uid, day));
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
const AUTH_SECRET = "unit-test-secret-unit-test-secret-1234567890";
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const env = {
  AUTH_SECRET,
  GOOGLE_CLIENT_ID: "g-client-id", GOOGLE_CLIENT_SECRET: "g-client-secret",
  ADMIN_PASSWORD_HASH: sha(ADMIN_PW),
  OPENAI_API_KEY: "test-openai-key",
  PHOTO_EXPLAIN_ENABLED: "1",
  PHOTO_DAILY_USER_LIMIT: "20",
  PHOTO_DAILY_CAP: "300",
  DB: D1,
  ASSETS: { async fetch(req) { return new Response("ASSET:" + new URL(req.url).pathname, { status: 200 }); } },
};
const ORIGIN = "https://sonhae-exam.pages.dev";
const req = (p, opts = {}) => new Request(ORIGIN + p, opts);
const jsonBody = async (res) => { try { return JSON.parse(await res.text()); } catch (e) { return null; } };
function cookiesOf(res) {
  const out = {};
  const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const c of list) { const kv = c.split(";")[0]; const i = kv.indexOf("="); out[kv.slice(0, i)] = kv.slice(i + 1); }
  return out;
}
function cookieFull(res, name) {
  const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return list.find((c) => c.startsWith(name + "=")) || "";
}
function maxAgeOf(setCookie) { const m = /Max-Age=(\d+)/.exec(setCookie || ""); return m ? +m[1] : -1; }

/* ---------- OpenAI 스텁 ---------- */
const realFetch = globalThis.fetch;
let aiCalls = 0;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://api.openai.com/v1/chat/completions")) {
    aiCalls++;
    const out = {
      question_summary: "테스트 문제 요약", predicted_answer: "②", confidence: "high",
      core_explanation: "① 쟁점 ② 근거 ③ 결론", wrong_choices: [{ choice: "①", reason: "오답" }],
      key_points: ["핵심"], disclaimer: "AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다.",
    };
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), { status: 200, headers: { "content-type": "application/json" } });
  }
  throw new Error("unexpected fetch " + url);
};

const IMG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
async function photo(cookie) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  return workerFetch(req("/api/photo-explain", { method: "POST", headers, body: JSON.stringify({ image: IMG, mime: "image/jpeg" }) }), env);
}

/* ---------- 0. 인증 없음 · 클라이언트 플래그만으로는 불통 ---------- */
console.log("[0] unauthenticated · client flag ignored");
{
  const r0 = await photo("");
  eq(r0.status, 401, "no cookie -> 401");
  eq((await jsonBody(r0)).error, "login_required", "error login_required");
  const rFlag = await workerFetch(req("/api/photo-explain", { method: "POST", headers: { "Content-Type": "application/json", "X-Sonhae-Admin": "1", "X-Admin": "1", Cookie: "sonhae_admin=admin; sonhae_login.v1=admin" }, body: JSON.stringify({ image: IMG, is_admin: true, admin: true }) }), env);
  eq(rFlag.status, 401, "forged admin flag/cookie -> 401");
  eq(aiCalls, 0, "no OpenAI call on rejected requests");
}

/* ---------- 1. 관리자 로그인 쿠키 등급 (12시간 / remember 30일) ---------- */
console.log("[1] admin login cookie TTL");
let adminCookie = "", adminRememberCookie = "";
{
  const wrong = await workerFetch(req("/api/admin/login", { method: "POST", body: JSON.stringify({ id: "ilhajob79", password: "wrong" }) }), env);
  eq(wrong.status, 401, "wrong password rejected");

  /* 1차(아이디·비밀번호) → 2차(3×3 패턴) 전체 통과 헬퍼 — 최초 호출은 패턴 등록(setup), 이후는 검증(verify) */
  const PATTERN = [0, 1, 2, 5];
  async function fullAdminLogin(remember, ip) {
    const login = await workerFetch(req("/api/admin/login", { method: "POST", headers: { "CF-Connecting-IP": ip }, body: JSON.stringify({ id: "ilhajob79", password: ADMIN_PW, remember: !!remember }) }), env);
    const d = await jsonBody(login);
    if (!d || !d.ok || d.stage !== "pattern") return { login, d, res: login, dd: d };
    const pend = "sonhae_admp2=" + cookiesOf(login).sonhae_admp2;
    const url = d.needsSetup ? "/api/admin/pattern/setup" : "/api/admin/pattern/verify";
    const body = d.needsSetup ? { pattern: PATTERN, confirm: PATTERN } : { pattern: PATTERN };
    const res = await workerFetch(req(url, { method: "POST", headers: { "CF-Connecting-IP": ip, Cookie: pend }, body: JSON.stringify(body) }), env);
    return { login, d, res, dd: await jsonBody(res) };
  }

  const normal = await fullAdminLogin(false, "198.51.100.21");
  ok(normal.d.ok === true && normal.d.stage === "pattern" && normal.d.remember === false, "admin password ok → pattern step (default remember=false)");
  ok(normal.dd && normal.dd.ok === true, "admin login ok after pattern (default)");
  eq(maxAgeOf(cookieFull(normal.res, "sonhae_admin")), 12 * 60 * 60, "default admin cookie Max-Age 12h");
  eq(normal.dd.remember, false, "default remember=false echoed");
  adminCookie = "sonhae_admin=" + cookiesOf(normal.res).sonhae_admin;

  const rem = await fullAdminLogin(true, "198.51.100.22");
  ok(rem.dd && rem.dd.ok === true, "admin login ok after pattern (remember)");
  eq(maxAgeOf(cookieFull(rem.res, "sonhae_admin")), 30 * 24 * 60 * 60, "remember cookie Max-Age 30d");
  eq(rem.dd.remember, true, "remember=true echoed");
  adminRememberCookie = "sonhae_admin=" + cookiesOf(rem.res).sonhae_admin;
}

/* ---------- 2. /api/admin/refresh 슬라이딩 연장 ---------- */
console.log("[2] admin refresh");
{
  const no = await workerFetch(req("/api/admin/refresh", { method: "POST" }), env);
  eq(no.status, 401, "refresh without cookie -> 401");
  eq((await jsonBody(no)).error, "admin_required", "refresh error admin_required");

  const rn = await workerFetch(req("/api/admin/refresh", { method: "POST", headers: { Cookie: adminCookie } }), env);
  eq(rn.status, 200, "refresh with 12h cookie -> 200");
  const dn = await jsonBody(rn);
  ok(dn.ok === true && dn.remember === false, "refresh keeps 12h grade");
  eq(maxAgeOf(cookieFull(rn, "sonhae_admin")), 12 * 60 * 60, "refreshed 12h cookie Max-Age");

  const rr = await workerFetch(req("/api/admin/refresh", { method: "POST", headers: { Cookie: adminRememberCookie } }), env);
  eq(rr.status, 200, "refresh with remember cookie -> 200");
  const dr = await jsonBody(rr);
  ok(dr.ok === true && dr.remember === true, "refresh keeps remember grade");
  eq(maxAgeOf(cookieFull(rr, "sonhae_admin")), 30 * 24 * 60 * 60, "refreshed remember cookie Max-Age 30d");
  adminRememberCookie = "sonhae_admin=" + cookiesOf(rr).sonhae_admin;

  /* 만료된 서명 쿠키는 거부 */
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = b64({ a: 1, e: Date.now() - 1000, rem: 1 });
  const sig = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  const expired = await workerFetch(req("/api/admin/refresh", { method: "POST", headers: { Cookie: "sonhae_admin=" + body + "." + sig } }), env);
  eq(expired.status, 401, "expired admin token rejected");
}

/* ---------- 3. 관리자 사진 해설 — 로그인 요구·일일 한도·이용 기록 없이 통과 ---------- */
console.log("[3] admin photo explain bypass");
{
  /* 한도가 이미 꽉 찬 상태를 만든다: 내 uid 20/20, 전체 300/300 */
  const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  db.prepare("INSERT INTO photo_explain_usage (uid, day, count, updated_at) VALUES (?,?,?,?) ON CONFLICT(uid, day) DO UPDATE SET count=excluded.count").run("someone", day, 280, new Date().toISOString());
  db.prepare("INSERT INTO photo_explain_usage (uid, day, count, updated_at) VALUES (?,?,?,?) ON CONFLICT(uid, day) DO UPDATE SET count=excluded.count").run("admin-fake", day, 20, new Date().toISOString());
  const before = db.prepare("SELECT COALESCE(SUM(count),0) AS n FROM photo_explain_usage WHERE day = ?").get(day).n;
  const evBefore = db.prepare("SELECT COUNT(*) AS n FROM events").get().n;

  const r = await photo(adminRememberCookie);
  const d = await jsonBody(r);
  eq(r.status, 200, "admin photo-explain -> 200 even at daily cap");
  ok(d && d.ok === true && d.predicted_answer === "②", "admin gets AI result");
  const after = db.prepare("SELECT COALESCE(SUM(count),0) AS n FROM photo_explain_usage WHERE day = ?").get(day).n;
  const evAfter = db.prepare("SELECT COUNT(*) AS n FROM events").get().n;
  eq(after, before, "admin usage count unchanged (no limit consumption)");
  eq(evAfter, evBefore, "admin photo event not recorded");
  ok(aiCalls === 1, "OpenAI called once for admin", aiCalls);

  /* 12시간 관리자 쿠키도 동일하게 통과 */
  const r2 = await photo(adminCookie);
  eq(r2.status, 200, "12h admin cookie also passes with no limit");
  ok(aiCalls === 2, "OpenAI called for 12h admin", aiCalls);
}

/* ---------- 4. 일반 회원 — 한도·기록 그대로, 401 아님 ---------- */
console.log("[4] social session photo explain");
let sessionCookie = "";
{
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith("https://api.openai.com/v1/chat/completions")) {
      aiCalls++;
      const out = {
        question_summary: "테스트 문제 요약", predicted_answer: "②", confidence: "high",
        core_explanation: "① 쟁점 ② 근거 ③ 결론", wrong_choices: [{ choice: "①", reason: "오답" }],
        key_points: ["핵심"], disclaimer: "AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다.",
      };
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (String(url).startsWith("https://oauth2.googleapis.com/token")) {
      return new Response(JSON.stringify({ access_token: "at-123", token_type: "Bearer" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (String(url).startsWith("https://openidconnect.googleapis.com/v1/userinfo")) {
      return new Response(JSON.stringify({ sub: "google-sub-photo", name: "테스터" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected fetch " + url);
  };
  const r1 = await workerFetch(req("/api/auth/google/start?agree=1"), env);
  const loc = new URL(r1.headers.get("location"));
  const state = loc.searchParams.get("state");
  const oauthCookie = "sonhae_oauth=" + cookiesOf(r1).sonhae_oauth;
  const r2 = await workerFetch(req("/api/auth/google/callback?code=the-code&state=" + encodeURIComponent(state), { headers: { Cookie: oauthCookie } }), env);
  sessionCookie = "sonhae_sid=" + cookiesOf(r2).sonhae_sid;
  ok(!!cookiesOf(r2).sonhae_sid, "social session issued");

  const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  /* 전체 상한을 비워 두고 회원 1명 한도를 확인한다 */
  db.prepare("DELETE FROM photo_explain_usage WHERE day = ?").run(day);
  db.prepare("UPDATE photo_explain_usage SET count = count WHERE 1=0").run();

  /* day가 바뀌었을 수 있으니 새 uid의 오늘 사용량은 0에서 시작 */
  const r = await photo(sessionCookie);
  const d = await jsonBody(r);
  eq(r.status, 200, "logged-in user photo-explain -> 200");
  ok(d && d.ok === true, "logged-in user gets AI result");
  const mine = db.prepare("SELECT count FROM photo_explain_usage WHERE day = ? AND uid != 'someone' AND uid != 'admin-fake'").get(day);
  ok(mine && mine.count === 1, "usage counted for normal user", mine);
  const ev = db.prepare("SELECT kind, detail FROM events WHERE kind = 'photo_explain'").get();
  ok(ev && !String(ev.detail).includes("테스트 문제"), "event stores confidence/ms only");

  /* 회원 한도 20 초과 → 429 limit_reached */
  db.prepare("UPDATE photo_explain_usage SET count = 20 WHERE day = ? AND uid != 'someone' AND uid != 'admin-fake'").run(day);
  const lim = await photo(sessionCookie);
  eq(lim.status, 429, "normal user over personal limit -> 429");
  eq((await jsonBody(lim)).error, "limit_reached", "limit_reached error");

  /* 전체 300 초과 → 429 daily_cap */
  db.prepare("INSERT INTO photo_explain_usage (uid, day, count, updated_at) VALUES (?,?,?,?) ON CONFLICT(uid, day) DO UPDATE SET count=excluded.count").run("someone", day, 300, new Date().toISOString());
  const cap = await photo(sessionCookie);
  eq(cap.status, 429, "normal user at daily cap -> 429");
  eq((await jsonBody(cap)).error, "daily_cap", "daily_cap error");

  /* 같은 상황에서도 관리자는 계속 200 (한도·상한 무시) */
  const adm = await photo(adminRememberCookie);
  eq(adm.status, 200, "admin still 200 at personal limit + daily cap");
}

globalThis.fetch = realFetch;
console.log("\nRESULT pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
