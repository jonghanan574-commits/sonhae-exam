/* 보험설계사 쪽집게 — SW 자동 리로드 직후 스플래시 2회 재생 방지 검증 (2026-12-24)
 * 실행: node tests/splash-sw-reload.test.mjs
 *
 * dist/index.html 의 스플래시 인라인 스크립트를 그대로 잘라 vm 에서 실행하고
 * sessionStorage·theme-color·html.launch 상태를 흉내 내 두 경우를 검증한다.
 *  - 정상 실행: 스플래시가 뜨고 sonhae-ready 뒤 0.6초 애니메이션으로 사라진다.
 *  - 서비스 워커 controllerchange → location.reload() 직후(sessionStorage sonhae_sw_reload, 20초 이내):
 *    스플래시를 다시 재생하지 않고 즉시 제거하며 theme-color·launch 클래스도 정리하고 sonhae-ready 를 기다리지 않는다.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const html = fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8");
const swJs = fs.readFileSync(path.join(ROOT, "dist", "sw.js"), "utf8");

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log("  ok  " + label); }
  else { fail++; console.log("FAIL  " + label + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 300) : "")); }
}

/* ---------- dist/index.html 에서 스플래시 인라인 스크립트 추출 ---------- */
const MARK = "// Receive early taps while the rest of this document is still streaming.";
const markAt = html.indexOf(MARK);
const scriptOpen = html.lastIndexOf("<script>", markAt);
const scriptClose = html.indexOf("</script>", markAt);
if (markAt < 0 || scriptOpen < 0 || scriptClose < 0) { console.error("스플래시 스크립트를 찾지 못했습니다"); process.exit(1); }
const splashCode = html.slice(scriptOpen + "<script>".length, scriptClose);

function env({ swReload, now = 1700000000000, throwStorage = false } = {}) {
  const store = new Map();
  if (swReload !== undefined) store.set("sonhae_sw_reload", String(swReload));
  const state = { spRemoved: false, spListeners: {}, docListeners: {}, timers: [], perf: 0, cleared: 0 };
  const spClasses = new Set(["waiting"]);
  const sp = {
    parentNode: {},
    classList: {
      contains: (c) => spClasses.has(c),
      add: (c) => spClasses.add(c),
      remove: (c) => spClasses.delete(c)
    },
    addEventListener: (type, fn) => { state.spListeners[type] = fn; },
    remove: () => { state.spRemoved = true; sp.parentNode = null; }
  };
  const htmlClasses = new Set(["launch"]);
  const theme = { content: "#3833B2" };
  const document = {
    getElementById: (id) => (id === "splash" ? sp : null),
    querySelector: (sel) => (String(sel).includes("theme-color") ? theme : null),
    documentElement: {
      classList: {
        remove: (c) => htmlClasses.delete(c),
        add: (c) => htmlClasses.add(c),
        contains: (c) => htmlClasses.has(c)
      }
    },
    addEventListener: (type, fn) => { state.docListeners[type] = fn; }
  };
  const sessionStorage = {
    getItem(k) { if (throwStorage) throw new Error("storage blocked"); return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); }
  };
  const sandbox = {
    document, sessionStorage,
    performance: { now: () => state.perf },
    matchMedia: () => ({ matches: false }),
    setTimeout: (fn, ms) => { state.timers.push({ fn, ms }); return state.timers.length; },
    clearTimeout: () => { state.cleared++; },
    Date: { now: () => now }
  };
  vm.runInNewContext(splashCode, sandbox);
  const runTimers = () => {
    let guard = 0;
    while (state.timers.length && guard++ < 20) {
      const t = state.timers.shift();
      t.fn();
    }
  };
  const fire = (type, ev) => { if (state.docListeners[type]) state.docListeners[type](ev || {}); };
  return { state, theme, spClasses, htmlClasses, runTimers, fire };
}

const NOW = 1700000000000;

console.log("[1] 정상 실행 — 스플래시가 뜨고 sonhae-ready 뒤 0.6초 애니메이션으로 사라진다");
{
  const e = env({ now: NOW });
  ok(!e.state.spRemoved, "정상 실행: 스플래시 즉시 제거되지 않음");
  ok(e.htmlClasses.has("launch"), "정상 실행: html.launch 유지");
  ok(e.theme.content === "#3833B2", "정상 실행: theme-color #3833B2 유지", e.theme.content);
  ok(typeof e.state.docListeners["sonhae-ready"] === "function", "정상 실행: sonhae-ready 리스너 등록");
  ok(typeof e.state.spListeners["touchstart"] === "function" && typeof e.state.spListeners["click"] === "function", "정상 실행: 터치 건너뛰기 리스너 등록");
  e.fire("sonhae-ready");
  ok(!e.state.spRemoved && e.state.timers.length === 1 && e.state.timers[0].ms === 600, "sonhae-ready 직후: 0.6초 타이머 예약·아직 표시", e.state.timers.map(t => t.ms));
  ok(e.theme.content === "#3833B2", "sonhae-ready 직후: 아직 #3833B2", e.theme.content);
  e.runTimers();
  ok(e.state.spRemoved, "0.6초 뒤: 스플래시 제거");
  ok(e.spClasses.has("skip"), "0.6초 뒤: skip(페이드) 클래스 적용");
  ok(e.theme.content === "#F6F6FF", "0.6초 뒤: theme-color #F6F6FF", e.theme.content);
  ok(!e.htmlClasses.has("launch"), "0.6초 뒤: html.launch 제거");
}

console.log("[2] SW 자동 리로드 직후(20초 이내) — 스플래시 재생 없이 즉시 제거");
{
  const e = env({ swReload: NOW - 1000, now: NOW });
  ok(e.state.spRemoved, "리로드 1초 뒤: #splash 즉시 제거");
  ok(!e.htmlClasses.has("launch"), "리로드 1초 뒤: html.launch 제거");
  ok(e.theme.content === "#F6F6FF", "리로드 1초 뒤: theme-color #F6F6FF", e.theme.content);
  ok(!e.state.docListeners["sonhae-ready"], "리로드 1초 뒤: sonhae-ready 대기 없음(즉시 종료)");
  ok(e.state.timers.length === 0, "리로드 1초 뒤: 타이머 예약 없음", e.state.timers.map(t => t.ms));
  ok(!e.state.spListeners["touchstart"] && !e.state.spListeners["click"], "리로드 1초 뒤: 스플래시 리스너 등록 없음");

  const e0 = env({ swReload: NOW, now: NOW });
  ok(e0.state.spRemoved && e0.theme.content === "#F6F6FF", "리로드 직후(0ms): 즉시 제거");

  const e19999 = env({ swReload: NOW - 19999, now: NOW });
  ok(e19999.state.spRemoved, "19.999초 이내: 즉시 제거");
}

console.log("[3] 20초가 지났거나 값이 이상하면 정상 스플래시");
{
  const e20000 = env({ swReload: NOW - 20000, now: NOW });
  ok(!e20000.state.spRemoved && e20000.htmlClasses.has("launch") && e20000.theme.content === "#3833B2", "정확히 20초 경과: 스플래시 정상 재생");
  ok(typeof e20000.state.docListeners["sonhae-ready"] === "function", "20초 경과: sonhae-ready 리스너 등록");

  const eOld = env({ swReload: NOW - 60000, now: NOW });
  ok(!eOld.state.spRemoved, "60초 전 리로드: 스플래시 정상 재생");

  const eFuture = env({ swReload: NOW + 5000, now: NOW });
  ok(!eFuture.state.spRemoved, "미래 시각(시계 역행): 스플래시 정상 재생");

  const eBad = env({ swReload: "abc", now: NOW });
  ok(!eBad.state.spRemoved, "숫자가 아닌 값: 스플래시 정상 재생");

  const eZero = env({ swReload: 0, now: NOW });
  ok(!eZero.state.spRemoved, "값 0: 스플래시 정상 재생");

  const eThrow = env({ throwStorage: true, now: NOW });
  ok(!eThrow.state.spRemoved && typeof eThrow.state.docListeners["sonhae-ready"] === "function", "sessionStorage 접근 예외: 스플래시 정상 재생(스크립트 중단 없음)");
}

console.log("[4] controllerchange → sonhae_sw_reload 기록 후 리로드 · sw.js 버전");
{
  const cc = html.indexOf('navigator.serviceWorker.addEventListener("controllerchange"');
  ok(cc > 0, "controllerchange 리스너 존재");
  const block = html.slice(cc, cc + 1400);
  const setAt = block.indexOf('sessionStorage.setItem("sonhae_sw_reload", String(now))');
  const reloadAt = block.indexOf("location.reload()");
  ok(setAt > 0, "리로드 전 sessionStorage.setItem(\"sonhae_sw_reload\", String(now)) 기록");
  ok(reloadAt > setAt && setAt > 0, "기록 직후 location.reload() (setItem 먼저)", { setAt, reloadAt });
  ok(/now - last < 20000/.test(block), "20초 안 두 번 연속 자동 리로드 방지 가드 유지");
  ok(/sessionStorage\.getItem\("sonhae_sw_reload"\)/.test(splashCode), "스플래시 스크립트가 같은 키(sonhae_sw_reload)를 읽는다");
  ok(/swGap < 20000/.test(splashCode), "스플래시 스킵 창 20초 일치");
  ok(/const VERSION = "sonhae-cbt-v20261224g";/.test(swJs), "sw.js 캐시 버전 sonhae-cbt-v20261224g");
  ok(/self\.skipWaiting\(\)/.test(swJs) && /self\.clients\.claim\(\)/.test(swJs), "새 워커가 즉시 활성화(clients.claim)되어 controllerchange 가 발생하는 구조 유지");
}

console.log("[5] 인트로가 첫 8 KiB 안에 온전히 들어온다");
{
  const split = Buffer.byteLength(html.slice(0, html.indexOf("<style>\n  :root{")), "utf8");
  ok(split > 0 && split < 8192, "인트로(스플래시+스크립트) 끝이 첫 8 KiB 이내", { split });
}

console.log(`\n결과: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
