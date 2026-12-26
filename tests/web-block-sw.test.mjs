/* 보험설계사 쪽집게 — 서비스 워커의 앱 WebView 생존 회귀 검증 (2026-12-26)
 * 실행: node tests/web-block-sw.test.mjs
 *
 * 2026-12-26 사고: 공식 앱(com.ilhajob.sonhae, SonhaeAndroid/1.1.2)에서 첫 화면이 뜬 뒤 다시 들어가면
 * Google Play 설치 안내(webBlockedPage)가 떴다.
 *   - Android WebView 의 WebSettings.setUserAgentString 은 WebView 자신이 보내는 요청에만 적용되고,
 *     앱 WebView 안 서비스 워커(sw.js)의 fetch 는 기본 WebView UA('; wv) … Version/4.0')로 나간다.
 *   - oauth/_worker.js isAppWebView 는 UA 의 SonhaeAndroid/ 만 봤으므로 그 요청을 일반 웹으로 보고 차단 화면(200)을 줬고,
 *     sw.js 의 valid(200 && basic) 가 그 차단 화면을 통과시켜 CORE 캐시에 저장 → 앱이 차단 화면에 고착됐다.
 *
 * 이 테스트는 실제 dist/sw.js 를 가짜 서비스 워커 전역(self·caches·fetch) 안에서 돌리고,
 * 가짜 fetch 는 실제 oauth/_worker.js 의 fetch(차단 로직 포함)로 요청을 보낸다(서버·클라이언트 통합).
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const swSrc = fs.readFileSync(path.join(ROOT, "dist", "sw.js"), "utf8");
const workerSrc = fs.readFileSync(path.join(ROOT, "oauth", "_worker.js"), "utf8")
  .replace("export default {", "const __exportDefault = {");
const { fetch: workerFetch } = new Function(workerSrc + "\nreturn { fetch: __exportDefault.fetch };")();

const BASE = "https://sonhae-exam.pages.dev";
const CHROME = "Mozilla/5.0 (Linux; Android 15; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
/* Android WebView 기본 UA — 앱 WebView 안 서비스 워커가 쓰는 UA */
const WV_DEFAULT = "Mozilla/5.0 (Linux; Android 15; SM-S918N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36";
const APP_HTML = "<!doctype html><html><head><title>APP</title></head><body><div id=\"scrHome\">APP HOME</div></body></html>";

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log("  ok  " + label); }
  else { fail++; console.log("FAIL  " + label + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 400) : "")); }
}
const text = async (res) => (res ? await res.clone().text() : "");

/* ---------- 서버(실제 oauth/_worker.js) — ASSETS 만 모의 ---------- */
let blockMode = false;   // true 면 서버가 무조건 차단 화면을 돌려주는 비정상 상황(방어선 시험용)
const env = {
  ASSETS: {
    async fetch(req) {
      const u = new URL(req.url);
      if (u.pathname === "/") {
        return new Response(APP_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-length": "800000" } });
      }
      if (u.pathname === "/index.html") {
        /* 실제 Cloudflare Pages 처럼 '/' 로 308 리다이렉트 */
        return new Response(null, { status: 308, headers: { Location: "/" } });
      }
      return new Response("ASSET:" + u.pathname, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
  }
};
const BLOCK_HTML = await workerFetch(new Request(BASE + "/", { headers: { "user-agent": CHROME } }), env).then((r) => r.text());

/* ---------- 가짜 서비스 워커 환경 ---------- */
function makeStorage() {
  const stores = [];
  const norm = (req) => new URL(typeof req === "string" ? req : req.url, BASE + "/");
  function makeCache(name) {
    const map = new Map();
    return {
      name, map,
      async put(req, res) { const r = res.clone(); Object.defineProperty(r, "type", { value: "basic" }); map.set(norm(req).href, r); },
      async match(req, opts) {
        const u = norm(req);
        if (opts && opts.ignoreSearch) {
          const key = [...map.keys()].find((k) => { const ku = new URL(k); return ku.origin === u.origin && ku.pathname === u.pathname; });
          return key ? map.get(key) : undefined;
        }
        return map.get(u.href);
      },
      async keys() { return [...map.keys()].map((k) => new Request(k)); },
      async delete(req) { return map.delete(norm(req).href); }
    };
  }
  return {
    _stores: stores,
    async open(name) { let c = stores.find((s) => s.name === name); if (!c) { c = makeCache(name); stores.push(c); } return c; },
    async keys() { return stores.map((s) => s.name); },
    async delete(name) { const i = stores.findIndex((s) => s.name === name); if (i >= 0) { stores.splice(i, 1); return true; } return false; }
  };
}

function bootSw(swUA) {
  const logs = [];
  const handlers = {};
  const caches = makeStorage();

  async function fetchImpl(input, init) {
    const url = new URL(typeof input === "string" ? input : input.url, BASE + "/").href;
    const srcHeaders = (init && init.headers) || (typeof input !== "string" ? input.headers : undefined);
    const headers = new Headers(srcHeaders || undefined);
    /* 실제 브라우저처럼 UA 가 없으면 서비스 워커 컨텍스트 UA 를 붙인다 — WebView 안에서는 이게 기본 WebView UA 다 */
    if (!headers.has("user-agent")) headers.set("user-agent", swUA);
    const log = { path: new URL(url).pathname, ua: headers.get("user-agent"), xApp: headers.get("x-sonhae-app"), xrw: headers.get("x-requested-with") };
    logs.push(log);
    /* blockMode: 서버가 앱으로 인정하지 않아(일반 웹으로 판정) 차단 화면(X-Sonhae-Blocked)을 돌려주는 비정상 상황 */
    const wHeaders = blockMode ? new Headers({ "user-agent": CHROME, accept: "text/html" }) : headers;
    let res = await workerFetch(new Request(url, { method: "GET", headers: wHeaders }), env);
    let hops = 0;
    while (res.status >= 300 && res.status < 400 && res.headers.get("location") && hops++ < 3) {
      const next = new URL(res.headers.get("location"), url).href;
      logs.push({ path: new URL(next).pathname, ua: wHeaders.get("user-agent"), xApp: wHeaders.get("x-sonhae-app"), xrw: wHeaders.get("x-requested-with"), redirectFollow: true });
      res = await workerFetch(new Request(next, { method: "GET", headers: wHeaders }), env);
    }
    const out = new Response(res.body, { status: res.status, headers: res.headers });
    Object.defineProperty(out, "type", { value: "basic" });
    return out;
  }

  const SandboxRequest = function (input, init) {
    if (typeof input === "string") input = new URL(input, BASE + "/").href;
    else if (!(input instanceof Request)) input = input.url;
    return new Request(input, init);
  };
  const self = {
    navigator: { userAgent: swUA },
    location: new URL(BASE + "/sw.js"),
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() }
  };
  const sandbox = { self, caches, fetch: fetchImpl, Request: SandboxRequest, Response, Headers, URL, URLSearchParams, setTimeout, clearTimeout, console };
  vm.createContext(sandbox);
  vm.runInContext(swSrc, sandbox, { filename: "dist/sw.js" });

  const api = {
    logs, caches, handlers,
    async install() { let p; handlers.install({ waitUntil(x) { p = x; } }); await p; },
    async activate() { let p; handlers.activate({ waitUntil(x) { p = x; } }); await p; },
    async fetchEvent(request) {
      let respP = null; const waits = [];
      handlers.fetch({ request, respondWith(p) { respP = p; }, waitUntil(p) { waits.push(p); } });
      const res = respP ? await respP : null;
      await Promise.allSettled(waits);
      return res;
    },
    core() { return caches._stores.find((s) => s.name.startsWith("sonhae-cbt-v") && s.name.endsWith("-core")); }
  };
  return api;
}

const navReq = (p) => ({
  url: new URL(p, BASE + "/").href, method: "GET", mode: "navigate", redirect: "manual", cache: "default",
  headers: new Headers({ accept: "text/html", "sec-fetch-mode": "navigate" })
});
const isBlockPage = (t) => t.includes("Google Play에서 무료 설치") && t.includes("기출문제 풀이·오답노트·AI 사진 해설");

console.log("[1] 앱 WebView 안 서비스 워커 — install 시드·탐색 모두 X-Sonhae-App 표식으로 통과");
{
  const sw = bootSw(WV_DEFAULT);
  ok(/const VERSION = "sonhae-cbt-v20261226v6";/.test(swSrc), "sw.js 버전 sonhae-cbt-v20261226v6");
  ok(/const CORE_ASSETS = \[\n  "\/",/.test(swSrc), "CORE_ASSETS 가 '/' 를 시드한다(Pages 의 /index.html 308 우회)");

  await sw.install();
  const seedDoc = sw.logs.find((l) => l.path === "/" && l.xApp === "1");
  ok(!!seedDoc, "install 시드 요청에 X-Sonhae-App: 1 이 붙는다", sw.logs.slice(0, 3));
  ok(sw.logs.every((l) => l.ua === WV_DEFAULT), "시드 요청 UA 는 WebView 기본 UA(SonhaeAndroid 없음) — 실제 WebView 상황 재현");
  const core = sw.core();
  const seededHome = core && core.map.get(BASE + "/");
  const seededIndex = core && core.map.get(BASE + "/index.html");
  ok(core && core.map.size > 5, "CORE 자산 시드 완료", core ? core.map.size : 0);
  ok(!!seededHome && (await text(seededHome)) === APP_HTML, "CORE '/' 에 실제 앱 본문 저장(차단 화면 아님)");
  ok(!!seededIndex && (await text(seededIndex)) === APP_HTML, "CORE '/index.html' 키에도 앱 본문 저장");

  await sw.activate();
  const r = await sw.fetchEvent(navReq("/"));
  const body = await text(r);
  ok(body === APP_HTML && !isBlockPage(body), "앱 WebView 탐색 → 차단 화면이 아니라 앱 본문", body.slice(0, 60));
  const navLog = sw.logs.filter((l) => l.path === "/").pop();
  ok(navLog && navLog.xApp === "1", "탐색 networkFirst 의 서버 요청에 X-Sonhae-App: 1", navLog);
}

console.log("[2] 일반 브라우저 서비스 워커 — 표식을 붙이지 않고, 차단 화면을 캐시에 넣지 않는다");
{
  const sw = bootSw(DESKTOP);
  await sw.install();
  ok(sw.logs.every((l) => l.xApp === null), "일반 브라우저 SW 는 X-Sonhae-App 을 절대 붙이지 않는다", sw.logs.filter((l) => l.xApp));
  const core = sw.core();
  ok(!!core && !core.map.has(BASE + "/"), "차단 화면을 '/' 로 시드하지 않는다");
  const anyBlocked = (await Promise.all([...core.map.values()].map(async (v) => isBlockPage(await text(v))))).some(Boolean);
  ok(!anyBlocked, "CORE 어느 키에도 차단 화면이 없다");

  /* 예전에 앱을 써 봤던 브라우저(PWA)에 실제 앱 본문 캐시가 남아 있어도 차단을 우회시키지 않는다 */
  const real = new Response(APP_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-length": "800000" } });
  Object.defineProperty(real, "type", { value: "basic" });
  await core.put("/", real);
  await sw.activate();
  const r = await sw.fetchEvent(navReq("/"));
  const t = await text(r);
  ok(r.status === 200 && r.headers.get("x-sonhae-blocked") === "1" && isBlockPage(t), "일반 브라우저 탐색 → 차단 화면 그대로(캐시본으로 우회 불가)");
  const after = await core.match("/");
  ok(!!after && (await text(after)) === APP_HTML, "차단 화면이 캐시의 앱 본문을 덮어쓰지 않는다");
}

console.log("[3] 앱 WebView — 서버가 그래도 차단 화면을 돌려줘도 앱 화면을 지킨다(2·3중 방어)");
{
  const sw = bootSw(WV_DEFAULT);
  await sw.install();
  await sw.activate();
  const core = sw.core();
  const before = await core.match("/");
  blockMode = true;
  try {
    const r = await sw.fetchEvent(navReq("/"));
    const body = await text(r);
    ok(!isBlockPage(body) && body === APP_HTML, "차단 응답 대신 저장된 앱 본문을 내보낸다", body.slice(0, 80));
    const after = await core.match("/");
    ok(!!after && (await text(after)) === APP_HTML, "차단 응답은 캐시에 저장되지 않는다(기존 앱 본문 유지)");
    ok(!isBlockPage(await text(before)), "기존 캐시도 앱 본문 그대로");
  } finally { blockMode = false; }
}

console.log("[4] activate — 2026-12-26 이전 SW 가 CORE 에 섞어 넣은 차단 화면(표식 헤더 없음)을 찾아 지운다");
{
  const sw = bootSw(WV_DEFAULT);
  await sw.activate();
  const core = sw.core();
  /* 표식 헤더가 없는 구형 차단 화면(본문으로만 구분) */
  const legacy = new Response(BLOCK_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-length": "2953" } });
  await core.put("/index.html", legacy);
  await core.put("/", legacy.clone());
  /* 진짜 앱 본문은 지우지 않는다 */
  await core.put("/manifest.webmanifest", new Response("{}", { status: 200, headers: { "content-type": "application/manifest+json" } }));
  await sw.activate();
  ok(!core.map.has(BASE + "/index.html"), "구형 차단 화면('/index.html', 표식 없음) 삭제");
  ok(!core.map.has(BASE + "/"), "구형 차단 화면('/') 삭제");
  ok(core.map.has(BASE + "/manifest.webmanifest"), "관계없는 자산은 유지");
}

console.log("[5] 앱 WebView 방어선이 모두 뚫렸을 때(캐시도 비어 있음) — 차단 화면 대신 복구 페이지");
{
  const sw = bootSw(WV_DEFAULT);
  /* install 하지 않아 CORE 가 비어 있는 상태 */
  await sw.activate();
  blockMode = true;
  try {
    const r = await sw.fetchEvent(navReq("/"));
    const body = await text(r);
    ok(!isBlockPage(body), "차단 화면을 내보내지 않는다");
    ok(body.includes("getRegistrations") && body.includes("caches.delete") && body.includes("location.replace('/')"), "복구 페이지: SW 해제·캐시 삭제 후 다시 열기", body.slice(0, 120));
  } finally { blockMode = false; }
}

console.log("RESULT pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
