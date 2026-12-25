/* 보험설계사 쪽집게 — 관리자 2차 인증(3×3 패턴) 로컬 검증 (2026-12-25)
 * node:sqlite 로 D1 바인딩을 흉내 내 실제 Worker 요청으로 확인한다.
 * 실행: node --experimental-sqlite --no-warnings tests/admin-pattern.test.mjs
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

const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE users (uid TEXT PRIMARY KEY, provider TEXT NOT NULL, nick TEXT NOT NULL DEFAULT '', agreed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, visit_count INTEGER NOT NULL DEFAULT 1);
CREATE TABLE daily_metrics (day TEXT NOT NULL, metric TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric));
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
  ADMIN_PASSWORD_HASH: sha(ADMIN_PW),
  DB: D1,
  ASSETS: { async fetch(req) { return new Response("ASSET:" + new URL(req.url).pathname, { status: 200, headers: { "content-type": "text/plain" } }); } },
};
const ORIGIN = "https://sonhae-exam.pages.dev";
const req = (p, opts = {}) => new Request(ORIGIN + p, opts);
const jsonBody = async (res) => { try { return JSON.parse(await res.text()); } catch (e) { return null; } };
function setCookies(res) {
  return typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
}
function cookiesOf(res) {
  const out = {};
  for (const c of setCookies(res)) { const kv = c.split(";")[0]; const i = kv.indexOf("="); out[kv.slice(0, i)] = kv.slice(i + 1); }
  return out;
}
function cookieFull(res, name) { return setCookies(res).find((c) => c.startsWith(name + "=")) || ""; }
function maxAgeOf(c) { const m = /Max-Age=(\d+)/.exec(c || ""); return m ? +m[1] : -1; }
const PATTERN = [0, 1, 2, 5];

const loginReq = (ip, body) => workerFetch(req("/api/admin/login", { method: "POST", headers: { "CF-Connecting-IP": ip }, body: JSON.stringify(body) }), env);
const patternPost = (url, ip, cookie, body) => workerFetch(req(url, { method: "POST", headers: { "CF-Connecting-IP": ip, Cookie: cookie }, body: JSON.stringify(body) }), env);

/* ---------- 1. 푸터 관리자 링크 제거 ---------- */
console.log("[1] install landing footer");
{
  const r = await workerFetch(req("/"), env);
  const t = await r.text();
  ok(t.includes("Google Play에서 무료 설치"), "landing shown to general browser");
  ok(t.includes('<nav class="foot"><a href="/privacy.html">개인정보처리방침</a></nav>'), "footer keeps privacy link only");
  ok(!t.includes('href="/admin"') && !t.includes(">관리자</a>"), "footer has no /admin link");
}

/* ---------- 2. 1차 통과만으로는 관리자 세션 없음 ---------- */
console.log("[2] stage 1 (password) alone grants nothing");
let pendingCookie = "";
let adminCookie = "";
{
  const r = await loginReq("203.0.113.1", { id: "ilhajob79", password: ADMIN_PW });
  const d = await jsonBody(r);
  ok(d && d.ok === true && d.stage === "pattern" && d.needsSetup === true, "password ok → stage pattern + needsSetup");
  ok(!cookiesOf(r).sonhae_admin, "no sonhae_admin cookie from /api/admin/login");
  ok(!!cookiesOf(r).sonhae_admp2, "pending cookie issued");
  eq(maxAgeOf(cookieFull(r, "sonhae_admp2")), 10 * 60, "pending cookie Max-Age 10m");
  pendingCookie = "sonhae_admp2=" + cookiesOf(r).sonhae_admp2;

  const stats = await workerFetch(req("/api/admin/stats", { headers: { Cookie: pendingCookie } }), env);
  eq(stats.status, 401, "pending cookie cannot read /api/admin/stats");
  const me = await jsonBody(await workerFetch(req("/api/admin/me", { headers: { Cookie: pendingCookie } }), env));
  ok(me && me.ok === false && me.stage === "pattern" && me.needsSetup === true, "/api/admin/me reports pattern stage");
  const page = await (await workerFetch(req("/admin", { headers: { Cookie: pendingCookie } }), env)).text();
  ok(page.includes("관리자 패턴 등록") && !page.includes("가입자 목록"), "/admin with pending → pattern setup UI, not dashboard");
  const setupEarly = await workerFetch(req("/api/admin/pattern/setup", { method: "POST", headers: { Cookie: "sonhae_admp2=bogus" }, body: JSON.stringify({ pattern: PATTERN, confirm: PATTERN }) }), env);
  eq(setupEarly.status, 401, "forged pending cookie rejected");
  eq((await jsonBody(setupEarly)).error, "login_required", "forged pending error login_required");
}

/* ---------- 3. 최초 1회 패턴 등록 (2회 확인 · 서버 검증) ---------- */
console.log("[3] first-run pattern setup");
{
  const bad1 = await patternPost("/api/admin/pattern/setup", "203.0.113.1", pendingCookie, { pattern: [0, 1, 2], confirm: [0, 1, 2] });
  eq(bad1.status, 400, "3 points (<4) rejected");
  eq((await jsonBody(bad1)).error, "bad_pattern", "short pattern error bad_pattern");
  const bad2 = await patternPost("/api/admin/pattern/setup", "203.0.113.1", pendingCookie, { pattern: [0, 1, 1, 2], confirm: [0, 1, 1, 2] });
  eq(bad2.status, 400, "duplicate node rejected");
  const bad3 = await patternPost("/api/admin/pattern/setup", "203.0.113.1", pendingCookie, { pattern: [0, 1, 2, 9], confirm: [0, 1, 2, 9] });
  eq(bad3.status, 400, "out-of-range node rejected");
  const mis = await patternPost("/api/admin/pattern/setup", "203.0.113.1", pendingCookie, { pattern: [0, 1, 2, 5], confirm: [0, 1, 2, 4] });
  eq(mis.status, 400, "two entries differ → rejected");
  eq((await jsonBody(mis)).error, "pattern_mismatch", "mismatch error pattern_mismatch");
  ok(db.prepare("SELECT COUNT(*) AS n FROM admin_pattern").get().n === 0, "nothing saved after failed setup");

  const okr = await patternPost("/api/admin/pattern/setup", "203.0.113.1", pendingCookie, { pattern: PATTERN, confirm: PATTERN });
  const d = await jsonBody(okr);
  ok(d && d.ok === true && d.registered === true, "setup ok");
  ok(!!cookiesOf(okr).sonhae_admin, "sonhae_admin issued after setup");
  ok(!(cookiesOf(okr).sonhae_admp2 || "").length, "pending cookie cleared after setup");
  eq(maxAgeOf(cookieFull(okr, "sonhae_admin")), 12 * 60 * 60, "default admin cookie Max-Age 12h");
  adminCookie = "sonhae_admin=" + cookiesOf(okr).sonhae_admin;

  /* DB 에는 평문 패턴이 없다 — salt + HMAC 해시만 */
  const row = db.prepare("SELECT id, hash, salt FROM admin_pattern WHERE id = ?").get("ilhajob79");
  ok(!!row && row.hash !== "0-1-2-5" && !row.hash.includes("0-1-2-5") && row.hash.length === 64, "pattern stored as hash only (no plaintext)");
  ok(!!row.salt && row.salt.length >= 16, "random salt stored");
  const setupAgain = await patternPost("/api/admin/pattern/setup", "203.0.113.1", pendingCookie, { pattern: [8, 7, 6, 3], confirm: [8, 7, 6, 3] });
  eq(setupAgain.status, 409, "second setup blocked (already_registered)");

  const dash = await (await workerFetch(req("/admin", { headers: { Cookie: adminCookie } }), env)).text();
  ok(dash.includes("가입자 목록") && dash.includes("최근 14일 추이"), "dashboard renders after full auth");
  const stats = await jsonBody(await workerFetch(req("/api/admin/stats", { headers: { Cookie: adminCookie } }), env));
  ok(stats && stats.ok === true, "stats ok with admin cookie");
  await workerFetch(req("/api/admin/logout", { method: "POST", headers: { Cookie: adminCookie } }), env);
}

/* ---------- 4. 등록 후 — 1차 → 패턴 2차 → 세션 ---------- */
console.log("[4] stage 2 verify after registration");
{
  const r = await loginReq("203.0.113.2", { id: "ilhajob79", password: ADMIN_PW });
  const d = await jsonBody(r);
  ok(d && d.ok === true && d.stage === "pattern" && d.needsSetup === false, "login → stage pattern (needsSetup false)");
  const pending = "sonhae_admp2=" + cookiesOf(r).sonhae_admp2;
  const page = await (await workerFetch(req("/admin", { headers: { Cookie: pending } }), env)).text();
  ok(page.includes("2차 인증 · 관리자 패턴") && !page.includes("가입자 목록"), "/admin with pending → verify UI");
  const verified = await patternPost("/api/admin/pattern/verify", "203.0.113.2", pending, { pattern: PATTERN });
  const vd = await jsonBody(verified);
  ok(vd && vd.ok === true && vd.stage === "done", "pattern verify ok");
  const c = cookiesOf(verified).sonhae_admin;
  ok(!!c, "admin cookie issued after pattern");
  const stats = await workerFetch(req("/api/admin/stats", { headers: { Cookie: "sonhae_admin=" + c } }), env);
  eq(stats.status, 200, "stats 200 after pattern verify");
  eq(maxAgeOf(cookieFull(verified, "sonhae_admp2")), 0, "pending cookie cleared in response after verify");
  const after = await patternPost("/api/admin/pattern/verify", "203.0.113.2", "sonhae_admp2=bogus", { pattern: PATTERN });
  eq(after.status, 401, "cleared/invalid pending cookie rejected");
}

/* ---------- 5. 실패 5회 → 15분 잠금, 다른 IP 는 영향 없음 ---------- */
console.log("[5] 5 consecutive failures → 15 min lock (per IP)");
{
  const ip = "203.0.113.9";
  const r = await loginReq(ip, { id: "ilhajob79", password: ADMIN_PW });
  const pending = "sonhae_admp2=" + cookiesOf(r).sonhae_admp2;
  for (let i = 1; i <= 4; i++) {
    const w = await patternPost("/api/admin/pattern/verify", ip, pending, { pattern: [8, 7, 6, 3] });
    const d = await jsonBody(w);
    eq(w.status, 401, "wrong pattern #" + i + " → 401");
    eq(d.error, "wrong_pattern", "wrong pattern error code #" + i);
    eq(d.remaining, 5 - i, "remaining attempts #" + i);
  }
  const lock = await patternPost("/api/admin/pattern/verify", ip, pending, { pattern: [8, 7, 6, 3] });
  const ld = await jsonBody(lock);
  eq(lock.status, 429, "5th failure → 429 locked");
  eq(ld.error, "locked", "locked error code");
  ok(ld.retryAfterSec > 800 && ld.retryAfterSec <= 900, "retryAfterSec ≈ 15 min", ld.retryAfterSec);
  const whileLocked = await patternPost("/api/admin/pattern/verify", ip, pending, { pattern: PATTERN });
  eq(whileLocked.status, 429, "correct pattern also blocked while locked");
  const loginWhileLocked = await loginReq(ip, { id: "ilhajob79", password: ADMIN_PW });
  eq(loginWhileLocked.status, 429, "stage-1 login also blocked while locked");
  const pageLocked = await (await workerFetch(req("/admin", { headers: { "CF-Connecting-IP": ip, Cookie: pending } }), env)).text();
  ok(pageLocked.includes("lockedSec") || pageLocked.includes("\"lockedSec\":") || /lockedSec\":[1-9]/.test(pageLocked), "locked /admin page carries lockedSec for countdown");

  /* 다른 IP 는 그대로 동작 */
  const other = await loginReq("203.0.113.10", { id: "ilhajob79", password: ADMIN_PW });
  const otherP = "sonhae_admp2=" + cookiesOf(other).sonhae_admp2;
  const wrongOther = await patternPost("/api/admin/pattern/verify", "203.0.113.10", otherP, { pattern: [8, 7, 6, 3] });
  eq(wrongOther.status, 401, "other IP not locked");
  const goodOther = await patternPost("/api/admin/pattern/verify", "203.0.113.10", otherP, { pattern: PATTERN });
  eq(goodOther.status, 200, "other IP correct pattern → 200");

  /* 잠금 해제(15분 경과 시뮬레이션: locked_until 을 과거로) → 다시 통과 가능 */
  db.prepare("UPDATE admin_auth_guard SET locked_until = ? WHERE k = ?").run(Date.now() - 1000, "ip:" + ip);
  const afterExpiry = await patternPost("/api/admin/pattern/verify", ip, pending, { pattern: PATTERN });
  eq(afterExpiry.status, 200, "after lock expiry → verify ok");
  ok(!!cookiesOf(afterExpiry).sonhae_admin, "admin cookie issued after lock expiry");
}

/* ---------- 6. 성공하면 실패 횟수 초기화 · remember 등급 유지 · 기존 세션 호환 ---------- */
console.log("[6] reset · remember · legacy session");
{
  const ip = "203.0.113.20";
  const r = await loginReq(ip, { id: "ilhajob79", password: ADMIN_PW, remember: true });
  const d = await jsonBody(r);
  ok(d && d.ok === true && d.remember === true, "remember:true echoed at stage 1");
  const pending = "sonhae_admp2=" + cookiesOf(r).sonhae_admp2;
  for (let i = 0; i < 4; i++) await patternPost("/api/admin/pattern/verify", ip, pending, { pattern: [8, 7, 6, 3] });
  const good = await patternPost("/api/admin/pattern/verify", ip, pending, { pattern: PATTERN });
  eq(good.status, 200, "correct after 4 failures (not locked) → 200");
  eq(maxAgeOf(cookieFull(good, "sonhae_admin")), 30 * 24 * 60 * 60, "remember:true → 30 day admin cookie");
  ok(db.prepare("SELECT COUNT(*) AS n FROM admin_auth_guard WHERE k = ?").get("ip:" + ip).n === 0, "success clears failure counter");
  /* 다시 틀려도 remaining 4 (초기화 확인) */
  const r2 = await loginReq(ip, { id: "ilhajob79", password: ADMIN_PW });
  const p2 = "sonhae_admp2=" + cookiesOf(r2).sonhae_admp2;
  const w = await jsonBody(await patternPost("/api/admin/pattern/verify", ip, p2, { pattern: [8, 7, 6, 3] }));
  eq(w.remaining, 4, "failure count reset after success");

  /* 기존 형식의 관리자 세션 토큰은 그대로 유효(로그아웃 강제 안 함) */
  const legacyExp = Date.now() + 3600 * 1000;
  const body = Buffer.from(JSON.stringify({ a: 1, e: legacyExp, rem: 0 })).toString("base64url");
  const sig = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  const legacy = await workerFetch(req("/api/admin/stats", { headers: { Cookie: "sonhae_admin=" + body + "." + sig } }), env);
  eq(legacy.status, 200, "existing admin session token format still accepted");
  /* pending 형식 토큰을 sonhae_admin 쿠키에 넣어도 거부 */
  const pbody = Buffer.from(JSON.stringify({ p: 1, e: legacyExp, rem: 1 })).toString("base64url");
  const psig = crypto.createHmac("sha256", AUTH_SECRET).update(pbody).digest("base64url");
  const abusing = await workerFetch(req("/api/admin/stats", { headers: { Cookie: "sonhae_admin=" + pbody + "." + psig } }), env);
  eq(abusing.status, 401, "pending token in sonhae_admin cookie rejected");
}

/* ---------- 7. 비밀번호 실패도 5회면 잠금 ---------- */
console.log("[7] password 5 failures → lock");
{
  const ip = "203.0.113.30";
  for (let i = 1; i <= 4; i++) {
    const w = await loginReq(ip, { id: "ilhajob79", password: "nope" });
    eq(w.status, 401, "wrong password #" + i + " → 401");
  }
  const lock = await loginReq(ip, { id: "ilhajob79", password: "nope" });
  const d = await jsonBody(lock);
  eq(lock.status, 429, "5th wrong password → 429");
  eq(d.error, "locked", "password lock error code");
  const blocked = await loginReq(ip, { id: "ilhajob79", password: ADMIN_PW });
  eq(blocked.status, 429, "correct password blocked while locked");
}

/* ---------- 8. 관리자 페이지 HTML 에 패턴 정답·평문 없음 ---------- */
console.log("[8] page content checks");
{
  const loginPage = await (await workerFetch(req("/admin"), env)).text();
  ok(loginPage.includes("/api/admin/pattern/verify") && loginPage.includes("/api/admin/pattern/setup"), "gate page wires verify/setup endpoints");
  ok(loginPage.includes("makePad") && loginPage.includes("pointerdown") && loginPage.includes("touch-action:none"), "3x3 pattern pad supports touch/pointer drag");
  ok(!loginPage.includes(PATTERN.join("-")) && !loginPage.includes("51711ab93caeb3f244f5614c83aa488610abf156924dc2df27db992da24b92ec"), "gate page has no pattern answer / password hash");
  const dashboard = await (await workerFetch(req("/admin", { headers: { Cookie: (() => { const b = Buffer.from(JSON.stringify({ a: 1, e: Date.now() + 3600e3, rem: 0 })).toString("base64url"); return "sonhae_admin=" + b + "." + crypto.createHmac("sha256", AUTH_SECRET).update(b).digest("base64url"); })() } }), env)).text();
  ok(dashboard.includes("가입자 목록"), "dashboard still served for valid admin cookie");
}

console.log("RESULT pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
