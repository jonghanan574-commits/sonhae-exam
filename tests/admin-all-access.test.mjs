/* 보험설계사 쪽집게 — 열공 아줌마 5연타 → 앱 안 관리자 로그인창(adminSheet) · 관리자 전체 열람 검증 (2026-12-27)
 * 실행: node tests/admin-all-access.test.mjs
 *
 *  - dist/index.html 의 실제 코드 구간(관리자 시트 열기 · 연타 처리)을 그대로 잘라 vm 에서 실행한다.
 *  - [1] 정적: 아줌마 5연타는 /admin 이동이 아니라 lgOpenAdminSheet()(adminSheet) 를 연다. 터치 CSS·3.5초 창·전파 차단.
 *  - [2] 동작: 1~4연타 무반응 / 3.5초 안 5연타 → adminSheet / 3.5초 넘기면 리셋 / 관리자 모드에서도 열리고 모드 유지.
 *  - [3] 관리자 전체 열람: lgGate·체험 제한·상세 해설·웹 게이트·광고 게이트·AI 사진 해설·변액 영상 해설 모두 관리자는 막히지 않는다.
 *  - [4] sw.js 캐시 버전 · 관리자 대시보드 링크가 WebView에서 안전한 같은 창 이동인지.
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
function eq(actual, expected, label) { ok(actual === expected, label, { actual, expected }); }
function sliceFn(name, nextMarker) {
  const a = html.indexOf("function " + name + "(");
  if (a < 0) throw Error("function not found: " + name);
  let b;
  if (nextMarker) b = html.indexOf(nextMarker, a + 1);
  else b = html.indexOf("\n  }", a) + 4;
  if (b < 0 || b <= a) throw Error("end not found: " + name);
  return html.slice(a, b);
}

/* ============ [1] 정적 검사 ============ */
console.log("[1] 정적 — 아줌마 5연타는 앱 안 adminSheet · 터치 CSS · 대시보드 링크");
{
  const heroA = html.indexOf("var aj = document.querySelector(\"#scrHome .t-hero-art\");");
  ok(heroA > 0, "홈 아줌마 핸들러 존재");
  const heroEnd = html.indexOf("}catch(e){}", heroA);
  const heroBlock = html.slice(heroA, heroEnd);
  ok(heroBlock.includes("lgOpenAdminSheet();"), "아줌마 5연타 → lgOpenAdminSheet() 호출");
  ok(!heroBlock.includes("location.href = \"/admin\"") && !heroBlock.includes("location.href=\"/admin\""), "아줌마 5연타가 /admin 페이지로 이동하지 않는다");
  ok(heroBlock.includes("AJ_WINDOW_MS = 3500"), "연타 인정 창 = 3500ms(첫 탭부터 3.5초)");
  ok(heroBlock.includes("e.preventDefault(); e.stopPropagation();"), "부모 카드로 클릭 전파 차단(stopPropagation)");
  ok(html.includes("function lgOpenAdminSheet(){\n      lgAdmPat = null; lgAdminRender(); lgShOpen(\"adminSheet\");\n      if(lgIsAdmin()) lgAdminRefresh();\n    }"),
    "lgOpenAdminSheet = lgAdmPat=null · lgAdminRender · lgShOpen(adminSheet) · 관리자면 lgAdminRefresh");

  /* 로그인 화면 5연타는 기존 그대로 (5회·2500ms, lgMark/lgWord) */
  const tap = sliceFn("tapAdmin", "var mk = $(\"lgMark\")");
  ok(tap.includes("lgTap >= 5") && tap.includes("2500"), "로그인 화면 5연타(5회·2.5초) 기존 유지");
  ok(html.includes("var mk = $(\"lgMark\"); if(mk) mk.addEventListener(\"click\", tapAdmin);"), "#lgMark 5연타 → tapAdmin 유지");
  ok(html.includes("var wd = $(\"lgWord\"); if(wd) wd.addEventListener(\"click\", tapAdmin);"), "#lgWord 5연타 → tapAdmin 유지");
  ok(tap.includes("if(lgIsAdmin()){ lgTap = 0; return; }"), "관리자 모드에서 로고 추가 탭이 모드를 꺼 버리지 않는다(기존 고정 유지)");

  /* 터치 CSS */
  ok(/#scrHome \.t-hero-art\{[^}]*touch-action:manipulation/.test(html), ".t-hero-art touch-action:manipulation(더블탭 확대 차단)");
  ok(/#scrHome \.t-hero-art\{[^}]*pointer-events:auto/.test(html), ".t-hero-art pointer-events:auto(탭 가능)");
  ok(/#scrHome \.t-hero-art\{[^}]*user-select:none/.test(html), ".t-hero-art user-select:none(연타 선택 방지)");
  ok(/#scrHome \.t-hero-art\{[^}]*touch-callout:none/.test(html), ".t-hero-art -webkit-touch-callout:none");
  ok(/#scrHome \.t-hero-ic\{[^}]*pointer-events:none/.test(html), ".t-hero-ic pointer-events:none(탭이 span 자체에 닿음)");
  ok(/#scrHome \.t-hero-sh\{[^}]*pointer-events:none/.test(html), ".t-hero-sh pointer-events:none(그림자 가림 없음)");
  ok(/\.t-hero-blend\{[^}]*pointer-events:none/.test(html), ".t-hero-blend pointer-events:none 유지");
  ok(/\.t-hero-art \.t-spk\{[^}]*pointer-events:none/.test(html), ".t-spk pointer-events:none 유지");
  ok(html.includes('id="adminSheet"') && /\.sh\{position:fixed;inset:0;z-index:430/.test(html), "adminSheet(.sh) z-index 430 — 홈 카드·탭바(z-index 30)보다 위");

  /* 대시보드 링크: target=_blank 대신 같은 창 안전 이동 */
  ok(!/<a class="sh-sec" href="\/admin" target="_blank"/.test(html), "대시보드 링크에 target=_blank 제거");
  ok(html.includes("id=\"admDash\" href=\"/admin\""), "관리자 대시보드 링크(#admDash) 존재");
  ok(html.includes("try{ location.assign(\"/admin\"); }catch(e){ location.href = \"/admin\"; }"), "대시보드 클릭 → 같은 창 location.assign('/admin')");

  /* 보안 유지: 1차 해시·서버 패턴 검증 그대로 */
  ok(html.includes("fetch(\"/api/admin/login\"") && html.includes('lgAdmPatPost("/api/admin/pattern/verify"') && html.includes('lgAdmPatPost("/api/admin/pattern/setup"'),
    "관리자 1차 ID/PW + 2차 3×3 패턴 서버 검증 유지");
  ok(!html.includes("location.href = \"/admin\"") || html.indexOf("location.href = \"/admin\"") > html.indexOf("admDash"), "아줌마 5연타 경로에 /admin 직접 이동 없음");
}

/* ============ [2] 동작 — 연타 카운터 vm ============ */
const A = html.indexOf("    function lgOpenAdminSheet(){");
const B = html.indexOf("    document.addEventListener(\"click\", function(e){\n      var c = e.target.closest(\"[data-sh-close]\");", A);
if (A < 0 || B < 0) { console.error("연타 처리 구간을 찾지 못했습니다"); process.exit(1); }
const tapCode = html.slice(A, B);

function makeTapEnv(opts = {}) {
  const clock = { t: 1000000 };
  const timers = new Map(); let tid = 0;
  const log = [];
  const listeners = { hero: [], mark: [], word: [] };
  const mkEl = (key) => ({
    _key: key,
    addEventListener(type, fn) { if (type === "click") (key === "hero" ? listeners.hero : key === "mark" ? listeners.mark : listeners.word).push(fn); },
    onclick: null, style: {}, textContent: ""
  });
  const hero = mkEl("hero"), mark = mkEl("mark"), word = mkEl("word"), badge = mkEl("badge"), entry = mkEl("entry");
  const sb = {
    console,
    lgTap: 0, lgTapT: null, lgAdmPat: "stale-pattern", lgAdmSrv: null,
    lgIsAdmin: () => (typeof opts.admin === "function" ? opts.admin() : !!opts.admin),
    lgAdminRender: (f) => log.push("render" + (f ? ":force" : "")),
    lgShOpen: (id) => log.push("open:" + id),
    lgShClose: (id) => log.push("close:" + id),
    lgAdminRefresh: () => log.push("refresh"),
    $: (id) => ({ lgMark: mark, lgWord: word, adminBadge: badge, lgEntry: entry }[id] || null),
    document: { querySelector: (sel) => (sel === "#scrHome .t-hero-art" ? hero : null) },
    navigator: { vibrate: (n) => log.push("vibrate:" + n) },
    Date: { now: () => clock.t },
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); }
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(tapCode, sb);
  return { sb, log, clock, listeners, hero, timers };
}
function fireHero(env, n, gap = 120, start) {
  const ev = { prevented: 0, stopped: 0, preventDefault() { this.prevented++; }, stopPropagation() { this.stopped++; } };
  let t = start != null ? start : env.clock.t;
  for (let i = 0; i < n; i++) {
    if (i > 0) t += gap;
    env.clock.t = t;
    env.listeners.hero.forEach((fn) => fn(ev));
  }
  env.clock.t = t;
  return ev;
}

console.log("[2] 동작 — 홈 열공 아줌마 5연타 → adminSheet (1~4타 무반응 · 3.5초 창 · 리셋)");
{
  /* 1~4타 → 아무 일 없음 */
  let env = makeTapEnv({ admin: false });
  eq(env.listeners.hero.length, 1, "아줌마 click 리스너 1개 등록");
  for (let n = 1; n <= 4; n++) {
    env = makeTapEnv({ admin: false });
    fireHero(env, n);
    eq(env.log.length, 0, n + "번 탭 → 아무 반응 없음");
    eq(env.sb.lgAdmPat, "stale-pattern", n + "번 탭 → lgAdmPat 그대로(시트/로그인 호출 없음)");
  }

  /* 5연타(0.48초) → adminSheet */
  env = makeTapEnv({ admin: false });
  const ev = fireHero(env, 5);
  eq(ev.prevented, 5, "탭마다 e.preventDefault()");
  eq(ev.stopped, 5, "탭마다 e.stopPropagation()(부모 카드 클릭 차단)");
  const uiLog = env.log.filter((x) => !x.startsWith("vibrate"));
  eq(uiLog[0], "render", "5연타 → lgAdminRender()");
  eq(uiLog[1], "open:adminSheet", "5연타 → lgShOpen('adminSheet')");
  ok(!env.log.includes("refresh"), "일반 사용자(비관리자) → lgAdminRefresh 호출 없음");
  eq(env.sb.lgAdmPat, null, "5연타 → lgAdmPat=null(관리자 로그인 1단계부터)");
  ok(env.log.includes("vibrate:18"), "5연타 → 짧은 진동 피드백");
  eq(env.log.filter((x) => x === "open:adminSheet").length, 1, "adminSheet 는 정확히 1번 열림");

  /* 탭 간격이 조금 느려도 첫 탭부터 3.5초 안이면 열린다 (0·0.9·1.8·2.7·3.3초 = 옛 2.5초 창에선 못 되던 경우) */
  env = makeTapEnv({ admin: false });
  [0, 900, 1800, 2700, 3300].forEach((dt, i) => {
    env.clock.t = 1000000 + dt;
    env.listeners.hero.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
    if (i < 4) eq(env.log.length, 0, `느린 연타 ${i + 1}번째(${dt}ms) → 아직 무반응`);
  });
  ok(env.log.includes("open:adminSheet"), "첫 탭부터 3.3초(3.5초 이내) 5연타 → adminSheet 열림");

  /* 첫 탭부터 3.5초를 넘기면 리셋 */
  env = makeTapEnv({ admin: false });
  fireHero(env, 4, 120, 1000000);              /* 4탭: 0~0.36초 */
  env.clock.t = 1000000 + 3501;                /* 3.5초 초과 */
  env.listeners.hero.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
  eq(env.log.length, 0, "첫 탭부터 3.5초 초과 → 카운터 리셋(그 뒤 1탭은 새 1번째)");
  fireHero(env, 4, 100);
  ok(env.log.includes("open:adminSheet"), "리셋 뒤 새로 4탭 더(합 5탭) → adminSheet 열림");

  /* 4탭 뒤 3.6초 쉬고 다시 세면 5연타 아님 */
  env = makeTapEnv({ admin: false });
  fireHero(env, 4, 120, 1000000);
  env.clock.t = 1000000 + 3600;
  fireHero(env, 4, 120);
  eq(env.log.length, 0, "4탭 → 3.6초 휴식 → 4탭 → 무반응(리셋 확인)");
  fireHero(env, 1, 100);
  ok(env.log.includes("open:adminSheet"), "그 다음 1탭(새 5번째) → adminSheet 열림");

  /* 이미 관리자 모드여도 시트를 다시 열고, 추가 탭으로 모드가 꺼지지 않는다 */
  let adminState = true;
  env = makeTapEnv({ admin: () => adminState });
  fireHero(env, 5, 100);
  const adminLog = env.log.filter((x) => !x.startsWith("vibrate"));
  eq(adminLog[0], "render", "관리자 모드: 5연타 → lgAdminRender()(관리자 모드 화면)");
  eq(adminLog[1], "open:adminSheet", "관리자 모드: adminSheet 다시 열림(대시보드 버튼·모드 전환 확인용)");
  ok(env.log.includes("refresh"), "관리자 모드: lgAdminRefresh()로 서버 인증 상태 갱신");
  eq(env.log.filter((x) => x.startsWith("close")).length, 0, "관리자 모드: 추가 탭이 시트/모드를 닫지 않는다");
  eq(adminState, true, "관리자 모드: 추가 연타 뒤에도 관리자 그대로");
  /* 한 번 더 5연타해도 여전히 시트만 다시 열고 해제(off) 호출 없음 */
  env.log.length = 0;
  fireHero(env, 5, 100);
  ok(env.log.includes("open:adminSheet") && !env.log.some((x) => x.startsWith("close")), "관리자 모드에서 다시 5연타 → 시트만 다시 열림(해제 없음)");

  /* 관리자 배지도 같은 함수로 시트를 연다 */
  ok(html.includes('var ab = $("adminBadge"); if(ab) ab.onclick = function(){ lgOpenAdminSheet(); };'), "adminBadge 클릭 → lgOpenAdminSheet() 공용");

  /* 로그인 화면 #lgMark 5연타도 같은 시트 열기 (기존 유지) */
  env = makeTapEnv({ admin: false });
  for (let i = 0; i < 5; i++) { env.clock.t = 1000000 + i * 100; env.listeners.mark.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} })); }
  ok(env.log.includes("open:adminSheet"), "로그인 화면 #lgMark 5연타 → adminSheet(기존 유지)");
  env = makeTapEnv({ admin: false });
  for (let i = 0; i < 5; i++) { env.clock.t = 1000000 + i * 100; env.listeners.word.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} })); }
  ok(env.log.includes("open:adminSheet"), "로그인 화면 #lgWord 5연타 → adminSheet(기존 유지)");
  env = makeTapEnv({ admin: true });
  for (let i = 0; i < 5; i++) { env.clock.t = 1000000 + i * 100; env.listeners.mark.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} })); }
  eq(env.log.length, 0, "관리자 모드에서 로그인 화면 로고 추가 탭 → 무시(고정 유지)");
}

/* ============ [3] 관리자 전체 열람 — 게이트 우회 vm ============ */
console.log("[3] 관리자 전체 열람 — 모든 게이트·제한을 관리자는 통과");
function gateSandbox(opts = {}) {
  const log = [];
  const admin = !!opts.admin;
  const sb = {
    console, log,
    lgRec: admin ? { mode: "admin", provider: "admin", admin: true } : (opts.mode ? { mode: opts.mode } : null),
    lgShow: (v) => log.push("lgShow:" + v),
    toast: (a, b) => log.push("toast:" + a),
    examKind: "damage", cur: 1, qIdx: 13, state: { rounds: {} }, GUEST_TASTE_Q: 13,
    examUnlockLoad: () => ({}),
    metricsIgnored: () => false,
    // adGate / examReward / playVariable stubs
    AD_BUSY: false, adBridge: () => null, adHasBridge: () => false, metricHit: (m) => log.push("metric:" + m),
    window: null,
    examRewardApplied: (k) => log.push("rewardApplied:" + k),
    examRewardBridge: () => null,
    examRewardState: null, examRewardPaint: () => {}, EXAM_REWARD_FAIL: "fail",
    examExplainUnlock: () => {}, renderSolve: () => {},
    $: () => null,
    isVariable: () => true, vodQuestion: () => ({ n: 1 }),
    isExam: () => true, graded: () => false,
    V: { audioContext: () => log.push("audioContext") },
    navOn: () => false, roundName: () => "1회",
    __import: (u) => { log.push("import:" + u); return Promise.resolve({ play: () => log.push("play") }); }
  };
  sb.window = sb;
  vm.createContext(sb);
  const code = [
    sliceFn("lgIsAdmin"), sliceFn("lgLogged"), sliceFn("lgSigned"),
    sliceFn("lgGate"), sliceFn("guestTasteOnly"), sliceFn("guestTasteAt"),
    sliceFn("examExplainUnlocked"), sliceFn("examWebBypass"), sliceFn("examWebGateShown"),
    sliceFn("peAllowed"), sliceFn("adGate"),
    sliceFn("examRewardBegin", "function examRewardApplied")
  ].join("\n");
  vm.runInContext(code, sb);
  return sb;
}
{
  /* 비로그인 게스트: 막히는 게 정상 */
  let g = gateSandbox({ admin: false, mode: "guest" });
  eq(g.lgSigned(), false, "게스트 lgSigned=false");
  eq(g.lgGate(), false, "게스트 lgGate() → 막힘(로그인 모달)");
  eq(g.log.includes("lgShow:true"), true, "게스트 lgGate → 로그인 화면 표시");
  eq(g.examExplainUnlocked("exam:damage:1"), false, "게스트 상세 해설 잠김");
  eq(g.examWebGateShown(), true, "게스트·일반 웹 → Play 유도 웹 게이트");
  eq(g.peAllowed(), false, "게스트 AI 사진 해설 불가");
  eq(g.guestTasteAt(), true, "게스트 1회 14번 = 무료 체험 1문제 제한");

  /* 관리자: 전부 통과 */
  g = gateSandbox({ admin: true });
  eq(g.lgSigned(), true, "관리자 lgSigned=true");
  eq(g.lgGate(), true, "관리자 lgGate() → 통과");
  eq(g.log.filter((x) => x.startsWith("lgShow") || x.startsWith("toast")).length, 0, "관리자 lgGate → 로그인 모달·토스트 없음");
  eq(g.guestTasteOnly(), false, "관리자 무료 체험 1문제 제한 없음(guestTasteOnly=false)");
  eq(g.guestTasteAt(), false, "관리자 guestTasteAt=false(다음 문제로 이동 가능)");
  eq(g.examExplainUnlocked("exam:damage:41"), true, "관리자 문항별 상세 해설 항상 열림");
  eq(g.examWebGateShown(), false, "관리자 일반 웹 Play 유도 게이트 없음");
  eq(g.peAllowed(), true, "관리자 AI 사진 해설 허용");
  {
    let done = 0, br = 0;
    g.adGate("exam_result", () => { done++; });
    eq(done, 1, "관리자 adGate → 광고 없이 즉시 진행");
    eq(g.log.filter((x) => x.startsWith("metric:")).length, 0, "관리자 adGate → 광고 집계 전송 없음");
  }
  {
    g.log.length = 0;
    g.examRewardBegin("exam:damage:41");
    ok(g.log.includes("rewardApplied:exam:damage:41"), "관리자 보상형 해설 잠금 없이 examRewardApplied 즉시");
    eq(g.log.filter((x) => x.startsWith("metric:")).length, 0, "관리자 examRewardBegin → 광고 계측 없음");
  }
  {
    /* 변액 실전(제출 전) 영상 해설 — 관리자는 graded=false 여도 막히지 않는다 */
    const pv = html.slice(html.indexOf("window.playVariable=function(r,i){"), html.indexOf("\n  function closeVariable(){")).replace(/import\(/g, "__import(");
    g.log.length = 0;
    vm.runInContext(pv, g);
    const ret = g.window.playVariable(7, 0);
    eq(ret, true, "관리자 변액 실전 미제출 영상 해설 → 재생 진행(return true)");
    eq(g.log.filter((x) => x.startsWith("toast:")).length, 0, "관리자 변액 실전 미제출 → '실전 제출 후 해설' 토스트 없음");
    ok(g.log.some((x) => x.startsWith("import:")), "관리자 변액 실전 미제출 → 영상 모듈 로드 진행");
    /* 같은 함수라도 관리자가 아니면 기존 제한 유지 */
    const s2 = gateSandbox({ mode: "social" });
    s2.isExam = () => true; s2.graded = () => false;
    vm.runInContext(pv, s2);
    s2.log.length = 0;
    s2.window.playVariable(7, 0);
    ok(s2.log.some((x) => x.startsWith("toast:")), "일반 회원 변액 실전 미제출 → 기존처럼 토스트로 막힘(제한 유지)");
    eq(s2.log.some((x) => x.startsWith("import:")), false, "일반 회원 변액 실전 미제출 → 영상 로드 안 함");
  }
  {
    /* 관리자 모드에서도 비로그인 게이트 자체는 약화되지 않는다(같은 소스에서 admin=false 결과 확인) */
    const guest = gateSandbox({ mode: null });
    eq(guest.lgGate(), false, "관리자 로직 추가 뒤에도 비로그인 lgGate 는 그대로 막힘");
    eq(guest.examExplainUnlocked("exam:damage:1"), false, "비로그인 상세 해설 잠금 유지");
  }
}

/* ============ [4] sw.js · 캐시 갱신 ============ */
console.log("[4] service worker 캐시 버전 · 일반 웹 차단 유지");
{
  ok(/const VERSION = "sonhae-cbt-v20261227v2";/.test(swJs), "sw.js VERSION = sonhae-cbt-v20261227v2");
  ok(/const PREVIOUS_LESSONS = "sonhae-cbt-v20261226v7-core";/.test(swJs), "sw.js PREVIOUS_LESSONS = 직전 v7-core");
  ok(swJs.includes("networkFirst(event, CORE, \"/index.html\")"), "index.html 은 network-first → 배포 즉시 반영");
  ok(swJs.includes("if (path === \"/admin\"") && swJs.includes("if (path.startsWith(\"/api/\")) return;"), "/admin·/api 캐시 제외 유지");
}

console.log("");
console.log(`RESULT pass=${pass} fail=${fail}`);
process.exit(fail === 0 ? 0 : 1);
