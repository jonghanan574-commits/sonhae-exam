/* 보험설계사 쪽집게 — 일반 웹 차단(앱 설치 랜딩) 로컬 검증 (2026-12-23)
 * 실행: node --experimental-sqlite --no-warnings tests/web-block.test.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import vm from "node:vm";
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

console.log("[5] 2026-12-26 — 앱 WebView 서비스 워커 자가 복구 · 앱 판별 보강");
{
  const WV_UA = "Mozilla/5.0 (Linux; Android 15; SM-S918N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
  const r = await get("/"); const t = await r.text();
  ok(r.headers.get("x-sonhae-blocked") === "1", "일반 브라우저 차단 응답에 X-Sonhae-Blocked: 1 표식(서비스 워커가 캐시에 못 넣게)", r.headers.get("x-sonhae-blocked"));
  ok(/no-store/.test(r.headers.get("cache-control") || ""), "차단 응답 cache-control: no-store 유지", r.headers.get("cache-control"));
  ok(t.includes("sonhae_app_recover_at") && t.includes("caches.keys") && t.includes("getRegistrations") && t.includes("location.replace"), "차단 페이지에 앱 자가 복구 스크립트(캐시·SW 해제 후 다시 열기) 포함");
  ok(t.includes("window.AndroidAd") && t.includes("window.AndroidOcr") && t.includes("SonhaeAndroid"), "복구 조건은 앱 브리지 또는 SonhaeAndroid UA 로만 판정");

  /* 표식 없는 WebView 기본 UA(서비스 워커가 보내는 UA)는 여전히 차단 — 앱 판별을 느슨하게 푼 게 아니다 */
  const swPlain = await get("/", { "user-agent": WV_UA }); ok(isLanding(await swPlain.text()), "WebView 기본 UA 만(표식 없음) → 여전히 차단");
  const swApp = await get("/", { "user-agent": WV_UA, "x-sonhae-app": "1" }); ok((await swApp.text()) === "ASSET:/", "WebView 기본 UA + X-Sonhae-App: 1 → 앱 HTML");
  const swAppIdx = await get("/index.html", { "user-agent": WV_UA, "x-sonhae-app": "1" }); ok((await swAppIdx.text()) === "ASSET:/index.html", "X-Sonhae-App: 1 + /index.html → 앱 HTML");
  const desktopMark = await get("/", { "x-sonhae-app": "1" }); ok(isLanding(await desktopMark.text()), "데스크톱 Chrome UA + X-Sonhae-App: 1 → 차단(wv UA 필수)");
  const nonWv = await get("/", { "user-agent": "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", "x-sonhae-app": "1" }); ok(isLanding(await nonWv.text()), "Android Chrome(비 WebView) UA + X-Sonhae-App: 1 → 차단");

  /* 안드로이드 WebView 가 모든 요청에 자동으로 붙이는 패키지명 헤더(2025-09 제거 철회, 기본 전송) */
  const xrwApp = await get("/", { "user-agent": CHROME, "x-requested-with": "com.ilhajob.sonhae" }); ok((await xrwApp.text()) === "ASSET:/", "X-Requested-With: com.ilhajob.sonhae → 앱 HTML");
  const xrwWv = await get("/", { "user-agent": WV_UA, "x-requested-with": "com.ilhajob.sonhae" }); ok((await xrwWv.text()) === "ASSET:/", "WebView 기본 UA + X-Requested-With: com.ilhajob.sonhae → 앱 HTML");
  const xrwOther = await get("/", { "user-agent": WV_UA, "x-requested-with": "com.kakao.talk" }); ok(isLanding(await xrwOther.text()), "다른 앱 WebView 패키지(com.kakao.talk) → 차단");
  const xrwAjax = await get("/", { "user-agent": CHROME, "x-requested-with": "XMLHttpRequest" }); ok(isLanding(await xrwAjax.text()), "X-Requested-With: XMLHttpRequest → 차단");

  /* 자가 복구 스크립트를 실제로 vm 에서 돌려 본다 */
  const m = t.match(/<script>([\s\S]*?)<\/script>/);
  function runRecover({ ua, bridge, storage }) {
    const calls = { deleted: 0, unregistered: 0, replace: null, reload: 0 };
    const store = storage || {};
    const sb = {
      window: bridge ? { AndroidAd: {} } : {},
      navigator: { userAgent: ua, serviceWorker: { getRegistrations: async () => [{ unregister: async () => { calls.unregistered++; return true; } }] } },
      caches: { keys: async () => ["a", "b"], delete: async () => { calls.deleted++; return true; } },
      sessionStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
      location: { replace: (u) => { calls.replace = u; }, reload: () => { calls.reload++; }, pathname: "/", origin: ORIGIN },
      Date, Promise, Number, String
    };
    sb.window.caches = sb.caches;
    sb.window.navigator = sb.navigator;
    vm.runInNewContext(m[1], sb);
    return new Promise((res) => setTimeout(() => res(calls), 30));
  }
  const browserRun = await runRecover({ ua: CHROME });
  ok(browserRun.replace === null && browserRun.deleted === 0 && browserRun.unregistered === 0, "일반 브라우저에서는 복구 스크립트가 아무것도 하지 않는다", browserRun);
  const appRun = await runRecover({ ua: APP_UA });
  ok(appRun.replace === "/" && appRun.deleted === 2 && appRun.unregistered === 1, "앱 WebView(UA SonhaeAndroid)에서는 캐시·SW 등록을 비우고 다시 연다", appRun);
  const bridgeOnly = await runRecover({ ua: "Mozilla/5.0 Chrome/131", bridge: true });
  ok(bridgeOnly.replace === "/" && bridgeOnly.unregistered === 1, "AndroidAd 브리지가 있는 WebView 도 앱으로 복구");
  const store = {};
  const first = await runRecover({ ua: APP_UA, storage: store });
  const second = await runRecover({ ua: APP_UA, storage: store });
  ok(first.replace === "/" && second.replace === null, "15초 안 두 번째 복구는 하지 않는다(무한 새로고침 방지)", { first, second });
}

console.log("RESULT pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
