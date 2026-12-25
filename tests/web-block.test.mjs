/* 보험설계사 쪽집게 — 일반 웹 차단(앱 설치 랜딩) 로컬 검증 (2026-12-23)
 * 실행: node --experimental-sqlite --no-warnings tests/web-block.test.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerPath = path.join(here, "..", "oauth", "_worker.js");
let src = fs.readFileSync(workerPath, "utf8").replace("export default {", "const __exportDefault = {");
const { fetch: workerFetch } = new Function(src + "\nreturn { fetch: __exportDefault.fetch };")();

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log("  ok  " + label); }
  else { fail++; console.log("FAIL  " + label + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 300) : "")); }
}
const ADMIN_PW = "test-admin-pw-123";
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const ASSET_PATHS = new Set();
const env = {
  AUTH_SECRET: "unit-test-secret-unit-test-secret-1234567890",
  ADMIN_PASSWORD_HASH: sha(ADMIN_PW),
  GOOGLE_CLIENT_ID: "g-client-id", GOOGLE_CLIENT_SECRET: "g-client-secret",
  KAKAO_REST_API_KEY: "k-rest-key", KAKAO_CLIENT_SECRET: "k-secret",
  DB: { prepare() { return { bind() { return this; }, async run() { return { success: true }; }, async first() { return null; }, async all() { return { success: true, results: [] }; } }; } },
  ASSETS: { async fetch(req) { const p = new URL(req.url).pathname; ASSET_PATHS.add(p); return new Response("ASSET:" + p, { status: 200, headers: { "content-type": "text/plain" } }); } },
};
const ORIGIN = "https://sonhae-exam.pages.dev";
const CHROME = "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const APP_UA = CHROME + " SonhaeAndroid/1.1.1";
const get = (p, headers) => workerFetch(new Request(ORIGIN + p, { headers: Object.assign({ "user-agent": CHROME }, headers || {}) }), env);
const isLanding = (t) => t.includes("Google Play에서 무료 설치") && t.includes("기출문제 풀이·오답노트·AI 사진 해설") && !t.includes("sonhae_login.v1") && !t.includes("scrHome");

console.log("[1] 일반 웹 브라우저 → 앱 설치 랜딩");
{
  const r = await get("/"); const t = await r.text();
  ok(r.status === 200 && isLanding(t), "desktop/mobile Chrome GET / → 랜딩", { status: r.status, head: t.slice(0, 80) });
  ok(t.includes('https://play.google.com/store/apps/details?id=com.ilhajob.sonhae'), "Google Play 링크 포함");
  ok(t.includes('href="/privacy.html"') && !t.includes('href="/admin"') && !t.includes('>관리자</a>'), "하단 개인정보처리방침만 — 관리자 링크 없음");
  ok(t.includes("/icons/icon-192.png") && t.includes("보험설계사 쪽집게"), "앱 아이콘·앱 이름");
  const r2 = await get("/index.html"); ok(isLanding(await r2.text()), "일반 브라우저 /index.html → 랜딩");
  const r3 = await get("/", { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36" }); ok(isLanding(await r3.text()), "데스크톱 Chrome / → 랜딩");
  const r4 = await workerFetch(new Request(ORIGIN + "/", { method: "HEAD", headers: { "user-agent": CHROME } }), env); ok(isLanding(await r4.text()), "HEAD / → 랜딩");
  const noJs = await get("/?utm_source=x"); ok(isLanding(await noJs.text()), "쿼리 붙은 / → 랜딩(우회 불가)");
}

console.log("[2] 안드로이드 앱 WebView UA → 통과 (1.0.0~1.1.1)");
{
  for (const ver of ["1.0.0", "1.0.1", "1.0.2", "1.1.0", "1.1.1"]) {
    const ua = CHROME + " SonhaeAndroid/" + ver;
    const r = await get("/", { "user-agent": ua }); const t = await r.text();
    ok(t === "ASSET:/", "SonhaeAndroid/" + ver + " GET / → 앱 HTML", { got: t.slice(0, 40) });
  }
  const r = await get("/index.html", { "user-agent": APP_UA }); ok((await r.text()) === "ASSET:/index.html", "SonhaeAndroid/1.1.1 /index.html → 앱 HTML");
}

console.log("[3] 관리자 통과 — /admin 로그인 쿠키 · ?admin=1 · sonhae_webpass");
{
  const bad = await get("/", { Cookie: "sonhae_admin=bogus" }); ok(isLanding(await bad.text()), "위조 sonhae_admin 쿠키 → 차단");
  const login = await workerFetch(new Request(ORIGIN + "/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: "ilhajob79", password: ADMIN_PW }) }), env);
  const setc = typeof login.headers.getSetCookie === "function" ? login.headers.getSetCookie() : [];
  const pendKv = (setc.map((c) => c.split(";")[0]).find((kv) => kv.startsWith("sonhae_admp2=")) || "");
  ok(pendKv && !setc.some((c) => c.startsWith("sonhae_admin=")), "1차(아이디·비밀번호) 통과 → 패턴 대기 쿠키만, 관리자 세션 아님", setc);
  const pre = await get("/", { Cookie: pendKv }); ok(isLanding(await pre.text()), "패턴 전 쿠키로는 일반 웹 차단 그대로");
  const setup = await workerFetch(new Request(ORIGIN + "/api/admin/pattern/setup", { method: "POST", headers: { "content-type": "application/json", Cookie: pendKv }, body: JSON.stringify({ pattern: [0, 1, 2, 5], confirm: [0, 1, 2, 5] }) }), env);
  const setc2 = typeof setup.headers.getSetCookie === "function" ? setup.headers.getSetCookie() : [];
  const kv = ((setc2.find((c) => c.startsWith("sonhae_admin=")) || "").split(";")[0]);
  ok(kv.startsWith("sonhae_admin="), "패턴 등록(서버 검증) 후 관리자 로그인 쿠키 발급", setc2);
  const authed = await get("/", { Cookie: kv }); ok((await authed.text()) === "ASSET:/", "관리자 sonhae_admin 쿠키 → 통과");
  const adm = await get("/?admin=1"); const at = await adm.text();
  ok(at === "ASSET:/", "일반 브라우저 /?admin=1 → 통과", { got: at.slice(0, 30) });
  const sc = typeof adm.headers.getSetCookie === "function" ? adm.headers.getSetCookie().join(" | ") : (adm.headers.get("set-cookie") || "");
  ok(/sonhae_webpass=1/.test(sc) && /Max-Age=2592000/.test(sc), "?admin=1 → sonhae_webpass=1 쿠키(30일) 부여", sc);
  const wp = await get("/", { Cookie: "sonhae_webpass=1" }); ok((await wp.text()) === "ASSET:/", "sonhae_webpass=1 쿠키 → 통과");
}

console.log("[4] 예외 경로는 일반 브라우저도 그대로 통과");
{
  for (const p of ["/privacy.html", "/app-ads.txt", "/icons/icon-192.png", "/manifest.webmanifest", "/sw.js", "/b1.json", "/account-delete.html"]) {
    const r = await get(p); const t = await r.text();
    ok(t === "ASSET:" + p, p + " → 정적 파일 그대로", { got: t.slice(0, 40) });
  }
  const adm = await get("/admin"); const at = await adm.text();
  ok(at.includes("관리자 로그인"), "/admin → 관리자 페이지 그대로");
  const api = await get("/api/auth/providers"); const aj = await api.json();
  ok(aj && aj.kakao === true && aj.google === true, "/api/auth/providers → API 그대로");
}

console.log("RESULT pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
