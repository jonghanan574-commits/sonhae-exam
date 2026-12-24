/* 보험설계사 쪽집게 — 채점 후 이탈 전면광고(exam_exit) · 보상형 ad_start 계측 검증 (2026-12-24)
 * 실행: node tests/exam-exit-ad.test.mjs
 *
 * dist/index.html 의 광고 게이트 구간(adBridge ~ __sonhaeRewardedResult)을 그대로 잘라 vm 에서 실행하고
 * AndroidAd 브릿지·localStorage·라우팅 상태를 흉내 내 실제 흐름을 검증한다.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const html = fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8");
const swJs = fs.readFileSync(path.join(ROOT, "dist", "sw.js"), "utf8");
const adsCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "ads-config.json"), "utf8"));

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log("  ok  " + label); }
  else { fail++; console.log("FAIL  " + label + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 300) : "")); }
}
function eq(actual, expected, label) { ok(actual === expected, label, { actual, expected }); }

/* ---------- dist/index.html 에서 광고 게이트 구간 추출 ---------- */
const START = "  function adBridge(){";
const END = "  /* =========================================================\n     일반 웹 채점 결과";
const a = html.indexOf(START), b = html.indexOf(END, a);
if (a < 0 || b < 0) { console.error("광고 게이트 구간을 찾지 못했습니다"); process.exit(1); }
const adCode = html.slice(a, b);

function newStore(init) {
  const m = new Map(Object.entries(init || {}));
  return m;
}
function makeLocalStorage(store) {
  return {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); },
    clear() { store.clear(); },
    key(i) { return [...store.keys()][i] ?? null; },
    get length() { return store.size; }
  };
}

/* 환경 하나 만들기 — store 를 넘기면 앱 재시작(새 세션, 같은 기기 저장소)을 흉내 낸다 */
function makeEnv(opts = {}) {
  const store = opts.store || newStore();
  const timers = new Map(); let tid = 0;
  const state = {
    _metrics: [], _toasts: [], _adCalls: [], _rounds: {}, _admin: !!opts.admin,
    _nav: Object.assign({ scrSolve: true, resultSheet: false, scrDrill: false }, opts.nav || {}),
    cur: opts.cur ?? 49, examKind: opts.examKind || "damage", solveSubject: opts.solveSubject ?? "all",
    _isExam: opts.isExam ?? ((r) => r > 40)
  };
  const el = () => ({ classList: { contains: () => false, toggle() {}, add() {}, remove() {} }, style: {}, textContent: "", innerHTML: "", querySelector: () => null, querySelectorAll: () => [] });
  const sandbox = Object.assign(state, {
    console,
    localStorage: makeLocalStorage(store),
    navigator: { userAgent: "SonhaeAndroid/1.1.2" },
    $: () => el(),
    document: { querySelectorAll: () => [], getElementById: () => null },
    esc: (s) => String(s),
    toast: (m, s) => state._toasts.push([m, s]),
    metricHit: (m) => state._metrics.push(m),
    lgGate: () => true,
    lgIsAdmin: () => state._admin,
    navOn: (id) => !!state._nav[id],
    rs: (r) => state._rounds[r] || (state._rounds[r] = {}),
    isExam: (r) => state._isExam(r),
    save: () => {},
    peOnRewarded: () => {},
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    AD_SEEN: {}, AD_BUSY: false,
    _timers: timers, _store: store
  });
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(adCode, sandbox);
  return sandbox;
}

/* AndroidAd 브릿지 목: showInterstitial 호출을 기록하고 true(닫히면 __sonhaeAdClosed 호출) 반환 */
function bridge(env, o = {}) {
  const b = {
    showInterstitial(reason) { env._adCalls.push({ type: "interstitial", reason }); return o.interstitialRet !== false; },
    showRewarded(reason) {
      env._adCalls.push({ type: "rewarded", reason });
      if (o.rewardedRet === undefined) return true;
      return o.rewardedRet(reason);
    }
  };
  env.window.AndroidAd = b;
  return b;
}
const count = (arr, v) => arr.filter((x) => x === v).length;

/* ============ [1] 보상형 해설 examRewardBegin → ad_start 계측 ============ */
console.log("[1] 보상형 해설 버튼 → ad_start 1회 (중복 클릭·실패 시 미전송)");
{
  const env = makeEnv();
  bridge(env);
  env.examRewardBegin("exam:damage:49");
  env.examRewardBegin("exam:damage:49");   /* 광고 재생 중 중복 탭 */
  eq(env._adCalls.filter(c => c.type === "rewarded").length, 1, "showRewarded 는 1회만 호출(중복 탭 무시)");
  eq(count(env._metrics, "ad_start"), 1, "ad_start 정확히 1회");
  eq(count(env._metrics, "reward_exam_done"), 0, "광고 보기 전에는 reward_exam_done 없음");

  /* 중도 닫기(shown=true, earned=false) */
  env.window.__sonhaeRewardedResult("exam_result", false, true);
  env.examRewardBegin("exam:damage:49");   /* 다시 시도 */
  eq(count(env._metrics, "ad_start"), 2, "재시도로 실제 재생 시작하면 ad_start +1");
  eq(count(env._metrics, "reward_exam_done"), 0, "중도 닫기(earned=false)는 reward_exam_done 미전송");
  eq(env.examExplainUnlocked("exam:damage:49"), false, "중도 닫기면 해설 잠김 유지");

  /* 끝까지 시청(earned=true) */
  env.window.__sonhaeRewardedResult("exam_result", true, true);
  eq(count(env._metrics, "reward_exam_done"), 1, "earned=true 에서만 reward_exam_done 1회");
  eq(env.examExplainUnlocked("exam:damage:49"), true, "earned=true → 상세 해설 열림");
  eq(count(env._metrics, "ad_start"), 2, "보상 완료 콜백은 ad_start 를 더하지 않음");
}
{
  /* 미로드·다른 광고 표시 중(showRewarded 가 false) → ad_start 없음 */
  const env = makeEnv();
  bridge(env, { rewardedRet: () => false });
  env.examRewardBegin("exam:damage:49");
  eq(env._adCalls.filter(c => c.type === "rewarded").length, 1, "showRewarded 1회 시도");
  eq(count(env._metrics, "ad_start"), 0, "showRewarded=false(미재생) → ad_start 미전송");
  eq(count(env._metrics, "reward_exam_done"), 0, "미재생 → reward_exam_done 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), false, "미재생 → 해설 잠김 유지");
}
{
  /* 일반 웹(브릿지 없음) → 광고 없이 바로 해설 열림, ad_start 없음 */
  const env = makeEnv();
  env.examRewardBegin("exam:damage:49");
  eq(count(env._metrics, "ad_start"), 0, "브릿지 없음 → ad_start 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), true, "브릿지 없음 → 광고 없이 해설 열림");
}
{
  /* 관리자 모드 → 광고 없이 바로 열림 */
  const env = makeEnv({ admin: true });
  bridge(env);
  env.examRewardBegin("exam:damage:49");
  eq(env._adCalls.length, 0, "관리자 → showRewarded 미호출");
  eq(count(env._metrics, "ad_start"), 0, "관리자 → ad_start 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), true, "관리자 → 해설 바로 열림");
}

/* ============ [2] 채점 후 이탈 전면광고 exam_exit ============ */
console.log("[2] 실전 모의고사 결과를 떠날 때 exam_exit 전면광고 — 결과 ID당 1회");
{
  const store = newStore();
  const env = makeEnv({ store });
  bridge(env);
  env.rs(49).submitted = true;
  env.rs(49).resultId = "ridA";

  /* 결과 화면(exam_result)을 열기 전에는 광고 없음 */
  let nexts = 0;
  eq(env.examExitGate(() => nexts++), false, "arm 전(결과 화면 안 본 상태) → 게이트 없음");
  eq(env._adCalls.length, 0, "arm 전 → 전면광고 미호출");

  env.armExamExit(49);
  /* 결과 시트가 열려 있는 동안의 뒤로가기는 시트만 닫는 것 → 광고 없음 */
  env._nav.resultSheet = true;
  eq(env.examExitGate(() => nexts++), false, "결과 시트 열림 상태(시트 닫기) → 게이트 없음");
  eq(env._adCalls.length, 0, "결과 시트 닫기 → 전면광고 미호출");
  env._nav.resultSheet = false;

  /* 결과 화면을 떠남 → 전면광고 1회, 닫히면 이동 */
  eq(env.examExitGate(() => nexts++), true, "결과 떠남 → 게이트 동작");
  eq(env._adCalls.length, 1, "showInterstitial 1회");
  eq(env._adCalls[0] && env._adCalls[0].reason, "exam_exit", "reason = exam_exit");
  eq(env._adCalls[0] && env._adCalls[0].type, "interstitial", "전면광고(interstitial) 호출");
  eq(nexts, 0, "광고 닫히기 전에는 이동 보류");
  eq(count(env._metrics, "ad_start"), 1, "전면광고 시작 ad_start 1회");
  env.window.__sonhaeAdClosed("exam_exit");
  eq(nexts, 1, "광고 닫힘 콜백 → 이동 재개 1회");
  ok(env._metrics.includes("ad_done"), "광고 닫힘 → ad_done 기록");

  /* 같은 결과 ID로 다시 떠나도 광고 없음 */
  eq(env.examExitGate(() => nexts++), false, "같은 결과 ID 재이탈 → 게이트 없음");
  eq(env._adCalls.length, 1, "같은 결과 ID → 전면광고 추가 없음");

  /* 앱 재시작(새 세션, 같은 기기 저장소) 후 다시 그 결과를 열어도 결과 ID당 1회 */
  const env2 = makeEnv({ store });
  bridge(env2);
  env2.rs(49).submitted = true;
  env2.rs(49).resultId = "ridA";
  env2.armExamExit(49);
  eq(env2.examExitGate(() => nexts++), false, "재시작 후 같은 결과 ID → 게이트 없음(localStorage 기억)");
  eq(env2._adCalls.length, 0, "재시작 후 같은 결과 ID → 전면광고 없음");
  ok(JSON.parse(store.get("sonhae_exam_exit_seen.v1")).includes("damage:49:ridA"), "본 결과 ID 저장(sonhae_exam_exit_seen.v1)");

  /* 다시 풀고 재채점 → 새 결과 ID → 새 결과당 1회 다시 */
  env2.rs(49).resultId = "ridB";
  env2.armExamExit(49);
  eq(env2.examExitGate(() => nexts++), true, "재채점(새 결과 ID) → 게이트 다시 동작");
  eq(env2._adCalls.length, 1, "재채점 → 전면광고 1회");
  env2.window.__sonhaeAdClosed("exam_exit");
  eq(env2.examExitGate(() => nexts++), false, "새 결과 ID도 한 번 보면 끝");
}

console.log("[3] 스킵 조건 — 보상형 해설 완료·관리자·웹·학습모드·과목연습");
{
  /* 보상형 상세 해설(15원)을 이미 끝까지 본 회차 → 이탈 전면광고 스킵 */
  const store = newStore({ "sonhae_exam_explain.v1": JSON.stringify({ "exam:damage:49": 1 }) });
  const env = makeEnv({ store });
  bridge(env);
  env.rs(49).submitted = true; env.rs(49).resultId = "ridC";
  env.armExamExit(49);
  eq(env.examExitGate(() => {}), false, "보상형 해설 완료 회차 → 이탈 전면광고 스킵");
  eq(env._adCalls.length, 0, "보상형 해설 완료 → showInterstitial 미호출");
  ok(!store.has("sonhae_exam_exit_seen.v1"), "스킵 시 seen 기록 없음");
}
{
  /* 보상형 광고를 결과 화면에서 끝까지 본 직후(같은 세션) 이탈 → 스킵 */
  const env = makeEnv();
  bridge(env);
  env.rs(49).submitted = true; env.rs(49).resultId = "ridD";
  env.armExamExit(49);
  env.examRewardBegin("exam:damage:49");
  env.window.__sonhaeRewardedResult("exam_result", true, true);   /* 15원 완료 */
  eq(env.examExitGate(() => {}), false, "보상형 완료 직후 이탈 → 전면광고 스킵");
  eq(env._adCalls.filter(c => c.type === "interstitial").length, 0, "전면광고 미호출(보상형만)");
}
{
  /* 관리자 모드 */
  const env = makeEnv({ admin: true });
  bridge(env);
  env.rs(49).submitted = true; env.rs(49).resultId = "ridE";
  env.armExamExit(49);
  eq(env.examExitGate(() => {}), false, "관리자 모드 → 게이트 없음");
  eq(env._adCalls.length, 0, "관리자 → 광고 없음");
  eq(count(env._metrics, "ad_fallback"), 0, "관리자 → ad_fallback 없음");
}
{
  /* 일반 웹(브릿지 없음) → 광고 없이 바로 이동, ad_fallback 도 보내지 않음 */
  const env = makeEnv();
  env.rs(49).submitted = true; env.rs(49).resultId = "ridF";
  env.armExamExit(49);
  eq(env.examExitGate(() => {}), false, "일반 웹 → 게이트 없음");
  eq(count(env._metrics, "ad_fallback"), 0, "일반 웹 → ad_fallback 미전송");
  eq(count(env._metrics, "ad_start"), 0, "일반 웹 → ad_start 미전송");
  ok(!env._store.has("sonhae_exam_exit_seen.v1"), "웹 → seen 기록 남기지 않음");
}
{
  /* 학습 모드(1~40회) → 게이트 없음 */
  const env = makeEnv({ cur: 5, isExam: () => false });
  bridge(env);
  env.rs(5).submitted = true; env.rs(5).resultId = "ridG";
  env.armExamExit(5);
  eq(env.examExitGate(() => {}), false, "학습 모드 회차 → 게이트 없음");
  eq(env._adCalls.length, 0, "학습 모드 → 전면광고 없음");
}
{
  /* 과목별 연습(part) → 게이트 없음 */
  const env = makeEnv({ solveSubject: 1 });
  bridge(env);
  env.rs(49).submitted = true; env.rs(49).resultId = "ridH";
  env.armExamExit(49);
  eq(env.examExitGate(() => {}), false, "과목 연습 → 게이트 없음");
  eq(env._adCalls.length, 0, "과목 연습 → 전면광고 없음");
}
{
  /* 채점 전(미제출) · 다른 화면 → 게이트 없음 */
  const env = makeEnv();
  bridge(env);
  env.rs(49).submitted = false; env.rs(49).resultId = "ridI";
  env.armExamExit(49);   /* 미제출이라 arm 되지 않음 */
  eq(env.examExitGate(() => {}), false, "미제출 회차 → 게이트 없음");
  env.rs(49).submitted = true;
  env._nav.scrSolve = false; env._nav.scrHome = true;
  env.armExamExit(49);   /* 화면은 홈이지만 arm 은 됨 */
  eq(env.examExitGate(() => {}), false, "결과 화면(scrSolve)이 아닌 곳 → 게이트 없음");
  eq(env._adCalls.length, 0, "다른 화면 → 전면광고 없음");
}

console.log("[4] wiring · 설정 · 캐시 버전");
{
  ok(html.includes("if(examExitGate(goBackOneNow)) return;"), "goBackOne → examExitGate(goBackOneNow) 연결");
  ok(/function goBackOneNow\(\)\{\s*if\(navIndex === 0\)\{ goTab\("home"\); return; \}/.test(html), "goBackOneNow 분리");
  ok(html.includes("examExitGate(goBackOneNow);\n        return;"), "popstate 뒤로가기 가드 연결");
  ok(html.includes("armExamExit(cur);   /* 2026-12-24"), "showFinal(exam_result) → armExamExit(cur)");
  ok(html.includes("delete examExitArmed[examKind + \":\" + cur];"), "resetRound → examExitArmed 해제");
  ok(html.includes("s.resultId = Date.now().toString(36)"), "submitRound → 새 resultId 발급");
  ok(html.includes("adGateOnce(\"exam_exit\", \"exam_exit:\" + rid"), "adGateOnce(\"exam_exit\", 결과 ID) 사용");
  ok(html.includes("\"sonhae_exam_exit_seen.v1\":1"), "exam_exit seen 키는 기기 로컬(동기화 제외)");
  ok(adsCfg.admob.interstitial.reasons.includes("exam_exit"), "ads-config 전면광고 reason 에 exam_exit");
  eq(adsCfg.updatedAt, "2026-12-24", "ads-config updatedAt");
  ok(/const VERSION = "sonhae-cbt-v20261224b";/.test(swJs), "sw.js 캐시 버전 sonhae-cbt-v20261224b");
  /* examRewardBegin 안의 ad_start 는 정확히 한 곳(중복 전송 방지) */
  const rb = html.slice(html.indexOf("  function examRewardBegin(key){"), html.indexOf("  function examRewardApplied(key){"));
  eq(count([...rb.matchAll(/metricHit\("ad_start"\)/g)].map(m => m[0]), 'metricHit("ad_start")'), 1, "examRewardBegin 안 ad_start 1곳");
  ok(rb.indexOf('metricHit("ad_start")') > rb.indexOf("if(!ok){") && rb.indexOf('metricHit("ad_start")') < rb.indexOf("st.timer = setTimeout"), "ad_start 는 showRewarded()===true 확인 뒤·타이머 전에 전송");
}

console.log(`\n${fail ? "FAIL" : "PASS"}  pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
