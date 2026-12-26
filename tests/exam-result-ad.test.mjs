/* 보험설계사 쪽집게 — 점수 보기 직전 전면광고(exam_result) + 미로드·스킵 계측 검증 (2026-12-24)
 * 실행: node tests/exam-result-ad.test.mjs
 *
 * dist/index.html 의 광고 게이트 구간(adBridge ~ __sonhaeRewardedResult)과 showResult() 를 그대로 잘라
 * vm 에서 실행하고 AndroidAd 브릿지·localStorage·라우팅 상태를 흉내 내 실제 흐름을 검증한다.
 *
 * 계약:
 *  - 채점 결과 점수 시트를 열기 직전 전면광고("exam_result") 1회 — 결과 ID 당 1회(기기 localStorage 기억).
 *  - 결과 화면을 떠날 때(exam_exit) 전면광고는 없다 → 한 시험에 전면광고를 두 번 보지 않는다.
 *  - 미로드·실패·타임아웃·즉시 닫힘(0.8초 안)은 ad_noload, 실제 표시는 ad_done. 결과는 어떤 경우에도 막히지 않는다.
 *  - 보상형: showRewarded()===false → reward_noload · 시작 → reward_start · 중도 닫김(shown && !earned) → reward_early · 완료 → reward_exam_done.
 *  - 관리자 모드(lgIsAdmin)·일반 웹(브릿지 없음)·과목별 풀이(과목 연습)는 광고 없이 바로 결과.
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

/* ---------- dist/index.html 에서 광고 게이트 구간 · showResult 구간 추출 ---------- */
const START = "  function adBridge(){";
const END = "  /* =========================================================\n     일반 웹 채점 결과";
const a = html.indexOf(START), b = html.indexOf(END, a);
if (a < 0 || b < 0) { console.error("광고 게이트 구간을 찾지 못했습니다"); process.exit(1); }
const adCode = html.slice(a, b);

const SR_START = "  function showResult(){";
const SR_END = "  $(\"resWrong\").onclick = function(){";
const sa = html.indexOf(SR_START), sb = html.indexOf(SR_END, sa);
if (sa < 0 || sb < 0) { console.error("showResult 구간을 찾지 못했습니다"); process.exit(1); }
const showResultCode = html.slice(sa, sb);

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

function makeEnv(opts = {}) {
  const store = opts.store || new Map();
  const timers = new Map(); let tid = 0;
  const clock = { t: opts.now ?? 1700000000000 };
  const state = {
    _metrics: [], _adCalls: [], _sheetOpens: [], _toasts: [], _tracks: [], _review: 0, _webGate: 0,
    _admin: !!opts.admin, _signed: opts.signed !== false, _ignoreMetrics: !!opts.ignoreMetrics,
    cur: opts.cur ?? 49, examKind: opts.examKind || "damage", solveSubject: opts.solveSubject ?? "all",
    _rounds: {},
    _progress: { size: 50, done: true, n: 50, right: 40, rate: 80, pass: true },
    _scores: { sScore: 80, tScore: 80, ok: true, sPass: true, tPass: true },
    _isExam: opts.isExam ?? ((r) => r > 40),
    SUBJ: ["손해보험", "공통·법규", "제3보험"], TOTAL: 50
  };
  const el = () => ({ classList: { contains: () => false, toggle() {}, add() {}, remove() {} }, style: {}, textContent: "", innerHTML: "", hidden: false, querySelector: () => null, querySelectorAll: () => [] });
  const sandbox = Object.assign(state, {
    console,
    localStorage: makeLocalStorage(store),
    navigator: { userAgent: "SonhaeAndroid/1.1.2" },
    Date: { now: () => clock.t },
    $: () => el(),
    document: { querySelectorAll: () => [], getElementById: () => null },
    esc: (s) => String(s),
    toast: (m, s) => state._toasts.push([m, s]),
    metricHit: (m) => state._metrics.push(m),
    lgGate: () => state._signed,
    lgIsAdmin: () => state._admin,
    metricsIgnored: () => state._ignoreMetrics,
    rs: (r) => state._rounds[r] || (state._rounds[r] = {}),
    save: () => {},
    currentProgress: () => state._progress,
    scoresOf: () => state._scores,
    isExam: (r) => state._isExam(r),
    shortName: () => "손보",
    isLife: () => false,
    verdict: () => "합격",
    openSheet: (id) => state._sheetOpens.push(id),
    adTrack: (kind, d) => { state._tracks.push([kind, d]); return true; },
    adRequestReview: () => { state._review++; },
    examWebBypass: () => state._admin || state._ignoreMetrics,
    showExamWebGate: () => { state._webGate++; },
    examExplainGateOuter: () => '<div class="ex-explain"></div>',
    peOnRewarded: () => {},
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    AD_SEEN: {}, AD_BUSY: false,
    _timers: timers, _clock: clock, _store: store
  });
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(adCode, sandbox);
  vm.runInContext(showResultCode, sandbox);
  return sandbox;
}

function bridge(env, o = {}) {
  const b = {
    showInterstitial(reason) {
      env._adCalls.push({ type: "interstitial", reason });
      if (o.interstitialRet !== undefined) return o.interstitialRet(reason);
      return true;
    },
    showRewarded(reason) {
      env._adCalls.push({ type: "rewarded", reason });
      if (o.rewardedRet !== undefined) return o.rewardedRet(reason);
      return true;
    }
  };
  env.window.AndroidAd = b;
  return b;
}
const count = (arr, v) => arr.filter((x) => x === v).length;
const adCalls = (env, type) => env._adCalls.filter((c) => c.type === type);
function seenList(env) {
  try { return JSON.parse(env._store.get("sonhae_exam_result_seen.v1") || "[]"); } catch (e) { return []; }
}

/* ============ [1] 점수 보기 직전 전면광고 exam_result 1회 ============ */
console.log("[1] 채점 결과 점수 시트 직전 전면광고(exam_result) 1회 — 결과 ID당 1회");
{
  const store = new Map();
  const env = makeEnv({ store });
  bridge(env);
  env.rs(49).resultId = "ridA";
  env.showResult();
  eq(adCalls(env, "interstitial").length, 1, "showInterstitial 1회 호출");
  eq(adCalls(env, "interstitial")[0].reason, "exam_result", "reason = exam_result");
  eq(count(env._metrics, "ad_start"), 1, "ad_start 1회");
  eq(env._sheetOpens.length, 0, "광고가 닫히기 전에는 결과 시트를 열지 않는다");
  eq(count(env._metrics, "ad_done"), 0, "닫히기 전에는 ad_done 없음");

  /* 실제로 광고가 뜨고 2초 뒤 닫힘 → ad_done · 결과 시트 열림 */
  env._clock.t += 2000;
  env.window.__sonhaeAdClosed("exam_result");
  eq(env._sheetOpens.length, 1, "광고 닫힘 → 결과 시트 열림 1회");
  eq(env._sheetOpens[0], "resultSheet", "연 시트 = resultSheet");
  eq(count(env._metrics, "ad_done"), 1, "ad_done 1회(실제 표시)");
  eq(count(env._metrics, "ad_noload"), 0, "미로드 없음");
  eq(env._tracks.length, 1, "exam_result 이용 기록 1회(광고 뒤)");
  eq(env._tracks[0][0], "exam_result", "adTrack exam_result");
  ok(seenList(env).includes("damage:49:ridA"), "본 결과 ID 기기 저장(sonhae_exam_result_seen.v1)");

  /* 같은 결과를 다시 열기 → 광고 없이 바로 결과 */
  env.showResult();
  eq(adCalls(env, "interstitial").length, 1, "같은 결과 ID 재열기 → 전면광고 추가 없음");
  eq(env._sheetOpens.length, 2, "재열기는 광고 없이 바로 시트 열림");
  eq(count(env._metrics, "ad_start"), 1, "재열기 → ad_start 증가 없음");

  /* 앱 재시작(새 세션, 같은 기기 저장소) 후 같은 결과 → 결과 ID당 1회 유지 */
  const env2 = makeEnv({ store });
  bridge(env2);
  env2.rs(49).resultId = "ridA";
  env2.showResult();
  eq(adCalls(env2, "interstitial").length, 0, "재시작 후 같은 결과 ID → 광고 없음(localStorage 기억)");
  eq(env2._sheetOpens.length, 1, "재시작 후에도 결과 시트는 바로 열림");
  eq(count(env2._metrics, "ad_start"), 0, "재시작 후 → ad_start 없음");

  /* 다시 풀고 재채점 → 새 결과 ID → 새 결과당 1회 다시 */
  env2.rs(49).resultId = "ridB";
  env2.showResult();
  eq(adCalls(env2, "interstitial").length, 1, "재채점(새 결과 ID) → 전면광고 1회");
  env2._clock.t += 2000;
  env2.window.__sonhaeAdClosed("exam_result");
  eq(env2._sheetOpens.length, 2, "새 결과도 광고 닫힘 뒤 시트 열림");
  ok(seenList(env2).includes("damage:49:ridA") && seenList(env2).includes("damage:49:ridB"), "두 결과 ID 모두 기기 저장");
}

/* ============ [2] 미로드·실패·타임아웃·즉시 닫힘 → 1회 재시도 후 ad_noload, 결과는 절대 막히지 않는다 ============ */
console.log("[2] 전면광고 미로드 → 안내 + 1회 재시도 → 그래도 실패하면 ad_noload + 결과 시트 열림");
const retryTimerOf = (env) => [...env._timers.values()].find((x) => x.ms === 1500);
{
  /* showInterstitial() === false → 안내 + 재시도 1회 → 또 false → ad_noload 후 결과 */
  const env = makeEnv();
  bridge(env, { interstitialRet: () => false });
  env.rs(49).resultId = "ridFalse";
  env.showResult();
  eq(count(env._metrics, "ad_start"), 1, "[false] ad_start 1회");
  eq(adCalls(env, "interstitial").length, 1, "[false] 첫 호출 1회");
  eq(count(env._metrics, "ad_noload"), 0, "[false] 첫 실패만으로는 ad_noload 없음(재시도 대기)");
  eq(env._sheetOpens.length, 0, "[false] 첫 실패만으로 결과를 바로 열지 않는다");
  ok(env._toasts.some((t) => t[0].includes("광고를 불러오는 중이에요")), "[false] '광고를 불러오는 중이에요...' 안내 표시");
  const rt = retryTimerOf(env);
  ok(!!rt, "[false] 1.5초 뒤 재시도 타이머 등록");
  rt.fn();
  eq(adCalls(env, "interstitial").length, 2, "[false] showInterstitial 재시도 1회(총 2회)");
  eq(count(env._metrics, "ad_noload"), 1, "[false] 두 번째도 실패 → ad_noload 1회");
  eq(count(env._metrics, "ad_done"), 0, "[false] ad_done 없음");
  eq(env._sheetOpens.length, 1, "[false] 결과 시트 열림(영구 잠금 없음)");
  ok(seenList(env).includes("damage:49:ridFalse"), "[false] 결과 ID seen 기록");
  eq(adCalls(env, "interstitial").length, 2, "[false] 재시도는 1회뿐(무한 루프 없음)");
  ok([...env._timers.values()].filter((x) => x.ms === 1500).length === 1, "[false] 재시도 타이머는 1회만 등록(추가 재시도 없음)");
}
{
  /* showInterstitial() 예외 → 같은 재시도 후 ad_noload */
  const env = makeEnv();
  bridge(env, { interstitialRet: () => { throw new Error("bridge error"); } });
  env.rs(49).resultId = "ridThrow";
  env.showResult();
  eq(count(env._metrics, "ad_noload"), 0, "[예외] 첫 실패만으로는 ad_noload 없음");
  retryTimerOf(env).fn();
  eq(count(env._metrics, "ad_noload"), 1, "[예외] 재시도 뒤 ad_noload 1회");
  eq(count(env._metrics, "ad_done"), 0, "[예외] ad_done 없음");
  eq(env._sheetOpens.length, 1, "[예외] 결과 시트 열림(막히지 않음)");
}
{
  /* 20초 타임아웃(콜백 끊김) — 더 기다리지 않고 바로 ad_noload 후 결과 오픈 */
  const env = makeEnv();
  bridge(env);
  env.rs(49).resultId = "ridTimeout";
  env.showResult();
  eq(env._sheetOpens.length, 0, "[타임아웃] 대기 중에는 시트 안 열림");
  const t = [...env._timers.values()].find((x) => x.ms === 20000);
  ok(!!t, "[타임아웃] 20초 안전 타이머 등록");
  t.fn();
  eq(count(env._metrics, "ad_noload"), 1, "[타임아웃] ad_noload 1회");
  eq(count(env._metrics, "ad_done"), 0, "[타임아웃] ad_done 없음");
  eq(env._sheetOpens.length, 1, "[타임아웃] 결과 시트 열림(막히지 않음)");
  eq(adCalls(env, "interstitial").length, 1, "[타임아웃] 타임아웃 뒤 추가 재시도 없음");
}
{
  /* 네이티브 미로드 즉시 닫힘(호출 직후 0.8초 안에 __sonhaeAdClosed) → 재시도 1회 → 두 번째도 즉시 닫힘 → ad_noload */
  const env = makeEnv();
  bridge(env);
  env.rs(49).resultId = "ridFast";
  env.showResult();
  env.window.__sonhaeAdClosed("exam_result");   /* 시계 진행 없음 = 즉시 */
  eq(count(env._metrics, "ad_noload"), 0, "[즉시 닫힘] 첫 실패만으로는 ad_noload 없음");
  eq(env._sheetOpens.length, 0, "[즉시 닫힘] 첫 실패만으로는 시트 안 열림(재시도 대기)");
  ok(env._toasts.some((t) => t[0].includes("광고를 불러오는 중이에요")), "[즉시 닫힘] 불러오는 중 안내");
  const rt = retryTimerOf(env);
  ok(!!rt, "[즉시 닫힘] 재시도 타이머 등록");
  rt.fn();
  eq(adCalls(env, "interstitial").length, 2, "[즉시 닫힘] 재시도 1회 더 호출");
  env.window.__sonhaeAdClosed("exam_result");   /* 두 번째 시도도 즉시 닫힘 */
  eq(count(env._metrics, "ad_noload"), 1, "[즉시 닫힘] 두 번째도 미로드 → ad_noload 1회");
  eq(count(env._metrics, "ad_done"), 0, "[즉시 닫힘] ad_done 없음");
  eq(env._sheetOpens.length, 1, "[즉시 닫힘] 그래도 결과 시트는 열림");
  ok(seenList(env).includes("damage:49:ridFast"), "[즉시 닫힘] 결과 ID seen 기록");
}
{
  /* 즉시 닫힘 뒤 재시도에서 실제로 광고가 떠서 0.8초 넘게 보이고 닫힘 → ad_done · ad_noload 0 */
  const env = makeEnv();
  bridge(env);
  env.rs(49).resultId = "ridFastOk";
  env.showResult();
  env.window.__sonhaeAdClosed("exam_result");
  retryTimerOf(env).fn();
  eq(adCalls(env, "interstitial").length, 2, "[재시도 성공] 두 번째 시도 호출");
  env._clock.t += 2000;
  env.window.__sonhaeAdClosed("exam_result");
  eq(count(env._metrics, "ad_done"), 1, "[재시도 성공] ad_done 1회");
  eq(count(env._metrics, "ad_noload"), 0, "[재시도 성공] ad_noload 없음");
  eq(count(env._metrics, "ad_start"), 1, "[재시도 성공] ad_start 는 게이트당 1회");
  eq(env._sheetOpens.length, 1, "[재시도 성공] 광고 닫힘 뒤 결과 시트 열림");
}
{
  /* 다른 reason 의 닫힘 콜백은 무시(다른 광고) — 20초 뒤 타임아웃으로 진행 */
  const env = makeEnv();
  bridge(env);
  env.rs(49).resultId = "ridOther";
  env.showResult();
  env.window.__sonhaeAdClosed("saju");
  eq(env._sheetOpens.length, 0, "[다른 reason] 아직 시트 안 열림");
  [...env._timers.values()].find((x) => x.ms === 20000).fn();
  eq(count(env._metrics, "ad_noload"), 1, "[다른 reason] 타임아웃 → ad_noload");
  eq(env._sheetOpens.length, 1, "[다른 reason] 타임아웃 뒤 결과 시트 열림");
}


/* ============ [3] 제외: 일반 웹·관리자·과목 연습·로그인 전 ============ */
console.log("[3] 일반 웹·관리자·과목 연습 → 광고 없이 바로 결과");
{
  const env = makeEnv();   /* 브릿지 없음(일반 웹), 비관리자 */
  env.rs(49).resultId = "ridWeb";
  env.showResult();
  eq(env._webGate, 1, "일반 웹 → Google Play 앱 유도 카드");
  eq(adCalls(env, "interstitial").length, 0, "일반 웹 → 전면광고 없음");
  eq(count(env._metrics, "ad_start"), 0, "일반 웹 → ad_start 없음");
  eq(count(env._metrics, "ad_fallback"), 0, "일반 웹 → ad_fallback 없음");
  eq(env._sheetOpens.length, 0, "일반 웹 → 결과 시트 대신 유도 카드");
  ok(!env._store.has("sonhae_exam_result_seen.v1"), "일반 웹 → seen 기록 없음");
}
{
  const env = makeEnv({ admin: true });   /* 관리자 웹(브릿지 없음) */
  env.rs(49).resultId = "ridAdminWeb";
  env.showResult();
  eq(env._webGate, 0, "관리자 웹 → 앱 유도 카드 우회");
  eq(env._sheetOpens.length, 1, "관리자 웹 → 결과 시트 바로 열림");
  eq(env._metrics.length, 0, "관리자 웹 → 지표 없음");
}
{
  const env = makeEnv({ admin: true });   /* 관리자 앱(브릿지 있음) */
  bridge(env);
  env.rs(49).resultId = "ridAdminApp";
  env.showResult();
  eq(adCalls(env, "interstitial").length, 0, "관리자 앱 → showInterstitial 미호출");
  eq(env._sheetOpens.length, 1, "관리자 앱 → 결과 시트 바로 열림");
  eq(env._metrics.length, 0, "관리자 앱 → 지표 없음");
  ok(!env._store.has("sonhae_exam_result_seen.v1"), "관리자 앱 → seen 기록 없음");
}
{
  const env = makeEnv({ solveSubject: 1 });   /* 과목별 풀이(과목 연습) */
  bridge(env);
  env.rs(49).resultId = "ridPart";
  env.showResult();
  eq(adCalls(env, "interstitial").length, 0, "과목 연습 → 전면광고 없음");
  eq(env._sheetOpens.length, 1, "과목 연습 → 결과 시트 바로 열림");
  eq(env._metrics.length, 0, "과목 연습 → 지표 없음");
}
{
  const env = makeEnv({ signed: false });   /* 로그인 전 */
  bridge(env);
  env.rs(49).resultId = "ridNoLogin";
  env.showResult();
  eq(adCalls(env, "interstitial").length, 0, "로그인 전 → 광고/결과 없음");
  eq(env._sheetOpens.length, 0, "로그인 전 → 시트 안 열림");
}
{
  const env = makeEnv({ ignoreMetrics: true });   /* 관리자 본인 기기(집계 제외) — 웹 브릿지 없음 */
  env.rs(49).resultId = "ridDev";
  env.showResult();
  eq(env._webGate, 0, "집계 제외 기기 웹 → 유도 카드 우회");
  eq(env._sheetOpens.length, 1, "집계 제외 기기 웹 → 결과 시트 바로 열림");
  eq(env._metrics.length, 0, "집계 제외 기기 웹 → 지표 없음");
}
{
  /* 학습 모드(1~40회)도 회차 전체 결과면 점수 직전 전면광고 1회 */
  const env = makeEnv({ cur: 5, isExam: () => false });
  bridge(env);
  env.rs(5).resultId = "ridLearn";
  env.showResult();
  eq(adCalls(env, "interstitial").length, 1, "학습 모드 전체 결과 → 전면광고 1회");
  env._clock.t += 2000;
  env.window.__sonhaeAdClosed("exam_result");
  eq(env._sheetOpens.length, 1, "학습 모드 → 닫힘 뒤 결과 시트 열림");
}

/* ============ [4] 보상형 계측: 시작·미로드·중도 닫김·완료 ============ */
console.log("[4] 보상형 해설 — reward_start · reward_noload · reward_early · reward_exam_done");
{
  /* 성공 흐름 */
  const env = makeEnv();
  bridge(env);
  env.examRewardBegin("exam:damage:49");
  eq(adCalls(env, "rewarded").length, 1, "showRewarded 1회 호출");
  eq(count(env._metrics, "ad_start"), 1, "보상형 시작 ad_start 1회");
  eq(count(env._metrics, "reward_start"), 1, "보상형 시작 reward_start 1회");
  eq(count(env._metrics, "reward_noload"), 0, "성공 → reward_noload 없음");
  env.__sonhaeRewardedResult("exam_result", false, true);   /* 중도 닫김 */
  eq(count(env._metrics, "reward_early"), 1, "중도 닫김 → reward_early 1회");
  eq(count(env._metrics, "reward_exam_done"), 0, "중도 닫김 → reward_exam_done 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), false, "중도 닫김 → 해설 잠김 유지");
  /* 다시 시도 후 끝까지 */
  env.examRewardBegin("exam:damage:49");
  eq(count(env._metrics, "reward_start"), 2, "재시도로 실제 재생 → reward_start +1");
  env.__sonhaeRewardedResult("exam_result", true, true);
  eq(count(env._metrics, "reward_exam_done"), 1, "완료 → reward_exam_done 1회");
  eq(env.examExplainUnlocked("exam:damage:49"), true, "완료 → 해설 열림");
}
{
  /* showRewarded() === false → reward_noload */
  const env = makeEnv();
  bridge(env, { rewardedRet: () => false });
  env.examRewardBegin("exam:damage:49");
  eq(count(env._metrics, "reward_noload"), 1, "showRewarded=false → reward_noload 1회");
  eq(count(env._metrics, "ad_start"), 0, "미로드 → ad_start 없음");
  eq(count(env._metrics, "reward_start"), 0, "미로드 → reward_start 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), false, "미로드 → 해설 잠김 유지");
}
{
  /* showRewarded() 예외 → reward_noload */
  const env = makeEnv();
  bridge(env, { rewardedRet: () => { throw new Error("bridge error"); } });
  env.examRewardBegin("exam:damage:49");
  eq(count(env._metrics, "reward_noload"), 1, "showRewarded 예외 → reward_noload 1회");
  eq(count(env._metrics, "reward_start"), 0, "예외 → reward_start 없음");
}
{
  /* showRewarded()===true 뒤 표시 실패(shown=false) 콜백 → reward_noload */
  const env = makeEnv();
  bridge(env);
  env.examRewardBegin("exam:damage:49");
  env.__sonhaeRewardedResult("exam_result", false, false);
  eq(count(env._metrics, "reward_noload"), 1, "표시 실패(shown=false) → reward_noload 1회");
  eq(count(env._metrics, "reward_early"), 0, "표시 실패 → reward_early 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), false, "표시 실패 → 해설 잠김 유지");
}
{
  /* 일반 웹·관리자·로그인 전 → 보상형 지표 없음 */
  const env = makeEnv();
  env.examRewardBegin("exam:damage:49");
  eq(count(env._metrics, "reward_noload"), 0, "웹 → reward_noload 없음");
  eq(env.examExplainUnlocked("exam:damage:49"), true, "웹 → 광고 없이 해설 열림");
  const ea = makeEnv({ admin: true });
  bridge(ea);
  ea.examRewardBegin("exam:damage:49");
  eq(adCalls(ea, "rewarded").length, 0, "관리자 → showRewarded 없음");
  eq(ea._metrics.length, 0, "관리자 → 지표 없음");
  const en = makeEnv({ signed: false });
  bridge(en);
  en.examRewardBegin("exam:damage:49");
  eq(en._metrics.length, 0, "로그인 전 → 지표 없음");
}

/* ============ [5] 이탈 중복 없음 · wiring · 설정 · 캐시 버전 ============ */
console.log("[5] 이탈 전면광고 없음(중복 방지) · wiring · ads-config · sw.js 버전");
{
  ok(html.includes('adGateOnce("exam_result", "exam_result:" + rid'), "adGateOnce(\"exam_result\", \"exam_result:\"+rid) 사용");
  ok(html.includes("var rid = examResultId(cur);"), "showResult → examResultId(cur)");
  ok(html.includes("if(examResultSeen(rid)){ showFinal(); return; }"), "이미 본 결과 ID → 광고 없이 showFinal");
  ok(html.includes('"sonhae_exam_result_seen.v1":1'), "결과 ID seen 키는 기기 로컬(동기화 제외)");
  /* exam_exit 전면광고 코드·연결이 남아 있지 않는다 */
  ok(!html.includes("examExitGate"), "examExitGate 제거됨");
  ok(!html.includes("examExitPendingId"), "examExitPendingId 제거됨");
  ok(!html.includes("armExamExit"), "armExamExit 제거됨");
  ok(!html.includes('adGateOnce("exam_exit"'), "adGateOnce(\"exam_exit\") 없음");
  ok(!html.includes("examExitArmed"), "examExitArmed 제거됨");
  ok(!html.includes("goBackOneNow"), "goBackOneNow 분리 제거(원래 뒤로가기 그대로)");
  /* 뒤로가기 함수(goBackOne) 안에 광고 호출 없음 */
  const gbA = html.indexOf("  function goBackOne(){");
  const gbB = html.indexOf("window.sonhaeBack = function(){", gbA);
  ok(gbA > 0 && gbB > gbA, "goBackOne 구간 추출");
  const gb = html.slice(gbA, gbB);
  ok(!/adGate|examResult|exam_exit/.test(gb), "goBackOne 안에 광고 게이트 없음(이탈 시 중복 광고 없음)");
  /* 항법 popstate(뒤로가기) 안에도 이탈 광고 분기 없음 */
  const navA = html.indexOf("  function startNavigation(){");
  const popA = html.indexOf('window.addEventListener("popstate"', navA);
  const popB = html.indexOf("  /* ================= boot ================= */", popA);
  const pop = html.slice(popA, popB);
  ok(navA > 0 && popA > navA && popB > popA && !/examResult|exam_exit|adGate|examResultSeen/.test(pop), "항법 popstate 안에 이탈 광고 분기 없음");

  /* adGate: 미로드(즉시 닫힘·표시 실패) → 안내 + 1회 재시도 → 그래도 실패하면 ad_noload · 실제 표시는 ad_done */
  const agA = html.indexOf("  function adGate(reason, done){");
  const agB = html.indexOf("  function adGateOnce(reason, key, done){", agA);
  const ag = html.slice(agA, agB);
  ok(ag.includes('metricHit(ok ? "ad_done" : "ad_noload")'), "adGate: 성공만 ad_done, 실패·타임아웃은 ad_noload");
  ok(/AD_NOLOAD_FAST_MS\s*=\s*800/.test(html), "즉시 닫힘 판정 0.8초");
  ok(/AD_RETRY_MAX\s*=\s*1/.test(html) && /AD_RETRY_DELAY_MS\s*=\s*1500/.test(html), "미로드 재시도 1회 · 1.5초 간격");
  ok(ag.includes("toast(AD_RETRY_NOTICE)") && html.includes('AD_RETRY_NOTICE = "광고를 불러오는 중이에요..."'), "재시도 전 '광고를 불러오는 중이에요...' 안내");
  ok(ag.includes("if(attempts > AD_RETRY_MAX){ finish(false); return; }"), "재시도 상한(무한 대기 없음)");
  ok(ag.includes("timer = setTimeout(function(){ finish(false); }, 20000)"), "20초 안전 타임아웃 유지");

  /* examRewardBegin: reward_noload 1곳 · ad_start/reward_start 각 1곳 */
  const rb = html.slice(html.indexOf("  function examRewardBegin(key){"), html.indexOf("  function examRewardApplied(key){"));
  eq(count([...rb.matchAll(/metricHit\("reward_noload"\)/g)].map((m) => m[0]), 'metricHit("reward_noload")'), 1, "examRewardBegin 안 reward_noload 1곳");
  eq(count([...rb.matchAll(/metricHit\("reward_start"\)/g)].map((m) => m[0]), 'metricHit("reward_start")'), 1, "examRewardBegin 안 reward_start 1곳");
  ok(rb.indexOf('metricHit("reward_noload")') > rb.indexOf("if(!ok){") && rb.indexOf('metricHit("reward_noload")') < rb.indexOf('if(!ok){') + 260, "reward_noload 는 showRewarded()===false 분기 안");
  ok(rb.indexOf('metricHit("reward_start")') > rb.indexOf("if(!ok){"), "reward_start 는 성공 분기 뒤");
  const rw = html.slice(html.indexOf("  window.__sonhaeRewardedResult = function(reason, earned, shown){"), html.indexOf("  /* =========================================================\n     일반 웹 채점 결과"));
  ok(rw.includes('metricHit("reward_early")') && rw.includes('metricHit("reward_noload")'), "__sonhaeRewardedResult → reward_early · reward_noload 기록");
  ok(rw.indexOf('metricHit("reward_early")') > rw.indexOf("if(shown === true){") && rw.indexOf('metricHit("reward_noload")') > rw.indexOf('metricHit("reward_early")'), "중도 닫힘 → reward_early, 표시 실패 → reward_noload 순서");
  ok(html.includes('reason: "exam_result"|"drill_result"') || html.includes('reason: "exam_result"|\\"drill_result\\"'), "브릿지 주석에 exam_result reason 안내");

  /* ads-config */
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "ads-config.json"), "utf8"));
  ok(cfg.admob.interstitial.reasons.includes("exam_result"), "ads-config 전면광고 reason 에 exam_result");
  ok(!cfg.admob.interstitial.reasons.includes("exam_exit"), "ads-config 전면광고 reason 에서 exam_exit 제거");
  eq(cfg.updatedAt, "2026-12-24", "ads-config updatedAt 2026-12-24");
  ok(/const VERSION = "sonhae-cbt-v20261226v1";/.test(swJs), "sw.js 캐시 버전 sonhae-cbt-v20261226v1");
}

/* ============ [6] 시험 N 중복 카운트 제거 — 결과 ID당 exam_result 1회 ============ */
console.log("[6] exam_result 중복 전송 방지 — 같은 결과 ID는 1회만");
{
  const store = new Map();
  const env = makeEnv({ store });
  bridge(env);
  env.rs(49).resultId = "ridDup";
  env.showResult();
  env._clock.t += 2000;
  env.window.__sonhaeAdClosed("exam_result");
  eq(env._tracks.length, 1, "첫 결과 열기 → exam_result 1회");
  eq(env._tracks[0][1].resultId, "damage:49:ridDup", "detail 에 결과 ID(resultId) 포함");
  /* 같은 결과를 다시 열기(광고는 결과 ID당 1회라 다시 안 뜸) → exam_result 추가 전송 없음 */
  env.showResult();
  env.showResult();
  eq(env._tracks.length, 1, "같은 결과 재열람 → exam_result 추가 없음");
  eq(env._sheetOpens.length, 3, "재열람 시트는 정상 열림");
  /* 앱 재시작(같은 기기 저장소) 후 재열람 → 여전히 1회 */
  const env2 = makeEnv({ store });
  bridge(env2);
  env2.rs(49).resultId = "ridDup";
  env2.showResult();
  eq(env2._tracks.length, 0, "재시작 후 같은 결과 재열람 → 전송 없음");
  ok(JSON.parse(store.get("sonhae_exam_result_tracked.v1") || "[]").includes("damage:49:ridDup"), "보낸 결과 ID 기기 저장(sonhae_exam_result_tracked.v1)");
  /* 재채점(새 결과 ID) → 1회 더 전송 */
  env.rs(49).resultId = "ridDup2";
  env.showResult();
  env._clock.t += 2000;
  env.window.__sonhaeAdClosed("exam_result");
  eq(env._tracks.length, 2, "새 결과 ID → exam_result 1회 더");
  eq(env._tracks[1][1].resultId, "damage:49:ridDup2", "새 결과 ID detail");
  ok(html.includes('"sonhae_exam_result_tracked.v1":1'), "tracked 키는 기기 로컬(동기화 제외)");
}

console.log(`\n${fail ? "FAIL" : "PASS"}  pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
