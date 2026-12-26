/* 보험설계사 쪽집게 — 사진 해설 보상형(photo_explain) ad_start 계측 검증 (2026-12-24)
 * 실행: node tests/photo-explain-ad-start.test.mjs
 *
 * dist/index.html 의 사진 해설 버튼 구간(peTapButtonReset ~ peOnRewarded)을 그대로 잘라 vm 에서 실행하고
 * AndroidAd 브릿지·로그인 세션·PE 상태를 흉내 내 실제 흐름을 검증한다.
 * 계약: showRewarded("photo_explain") === true 로 보상형 광고가 실제로 시작된 순간에만 ad_start 1회.
 *       - 중복 탭(busy 가드)·미로드(false → adGate 폴백이 자체 기록)·중도 닫김·재시도·완료 콜백은 더하지 않는다.
 *       - 웹(브릿지 없음)·관리자(peTap 조기 반환)·세션 만료는 ad_start 없음.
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

/* ---------- dist/index.html 에서 사진 해설 버튼 구간 추출 ---------- */
const START = "  function peTapButtonReset(){";
const END = "  function peAfterAdEarned(){";
const a = html.indexOf(START), b = html.indexOf(END, a);
if (a < 0 || b < 0) { console.error("사진 해설 버튼 구간을 찾지 못했습니다"); process.exit(1); }
const peCode = html.slice(a, b);

function makeEnv(opts = {}) {
  const timers = new Map(); let tid = 0;
  const state = {
    _metrics: [], _adCalls: [], _gateCalls: [], _startApi: 0, _waitApi: 0, _adminGo: 0,
    _expired: 0, _afterEarned: 0, _confirm: [], _aborted: 0,
    _admin: !!opts.admin, _sessionOk: opts.sessionOk !== false,
    _bridge: opts.bridge === undefined ? null : opts.bridge,
    PE: { stage: "confirm", busy: false, active: false, adRunning: false, discarded: false, revealed: false, routed: false, timer: null, ocr: null },
    PE_TIMEOUT_MS: 90000
  };
  const sub = () => ({ textContent: "" });
  const el = () => ({ classList: { contains: () => false, toggle() {}, add() {}, remove() {} }, style: {}, textContent: "", innerHTML: "", querySelector: sub, querySelectorAll: () => [] });
  const sandbox = Object.assign(state, {
    console,
    $: () => el(),
    document: { querySelectorAll: () => [], getElementById: () => null },
    metricHit: (m) => state._metrics.push(m),
    lgIsAdmin: () => state._admin,
    peAdminGo: () => { state._adminGo++; },
    peCheckSession: (cb) => cb(state._sessionOk),
    peSessionExpired: () => { state._expired++; },
    peStartApi: () => { state._startApi++; },
    peWaitApi: () => { state._waitApi++; },
    peAfterAdEarned: () => { state._afterEarned++; state.PE.busy = false; },
    peConfirm: (w) => { state._confirm.push(w); },
    peAbortApi: () => { state._aborted++; },
    examRewardBridge: () => state._bridge,
    adBridge: () => state.window.AndroidAd,
    /* 실제 adGate 와 같게: 전면광고 시작 시 ad_start 를 스스로 1회 보낸다 */
    adGate: (reason, done) => { state._gateCalls.push(reason); state._metrics.push("ad_start"); done(); },
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    _timers: timers
  });
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(peCode, sandbox);
  return sandbox;
}

/* AndroidAd 브릿지 목 — showRewarded 호출을 기록하고 true/false/예외를 옵션대로 반환 */
function bridge(env, o = {}) {
  const b = {
    showInterstitial(reason) { env._adCalls.push({ type: "interstitial", reason }); return true; },
    showRewarded(reason) {
      env._adCalls.push({ type: "rewarded", reason });
      if (o.rewardedRet !== undefined) return o.rewardedRet(reason);
      return true;
    }
  };
  env.window.AndroidAd = b;
  env._bridge = o.noRewardBridge ? null : b;
  return b;
}
const count = (arr, v) => arr.filter((x) => x === v).length;
const rewardedCalls = (env) => env._adCalls.filter((c) => c.type === "rewarded");

/* ============ [1] 보상형 사진 해설 시작 → ad_start 1회 ============ */
console.log("[1] 사진 해설 버튼 → 보상형 실제 재생 시작 시 ad_start 1회");
{
  const env = makeEnv();
  bridge(env);
  env.peTap();
  eq(rewardedCalls(env).length, 1, "showRewarded 1회 호출");
  eq(rewardedCalls(env)[0] && rewardedCalls(env)[0].reason, "photo_explain", "reason = photo_explain");
  eq(count(env._metrics, "ad_start"), 1, "ad_start 정확히 1회");
  eq(count(env._metrics, "reward_start"), 1, "reward_start 정확히 1회(보상형 실제 재생 시작)");
  eq(count(env._metrics, "reward_photo_done"), 0, "시청 완료 전에는 reward_photo_done 없음");
  eq(env._gateCalls.length, 0, "보상형이 뜨면 전면광고 폴백 없음");
  eq(env._startApi, 1, "광고 시작과 함께 AI 요청 병렬 출발(기존 흐름 유지)");

  /* 광고 재생 중 중복 탭 */
  env.peTap();
  env.peTap();
  eq(rewardedCalls(env).length, 1, "중복 탭 → showRewarded 추가 호출 없음(PE.busy 가드)");
  eq(count(env._metrics, "ad_start"), 1, "중복 탭 → ad_start 추가 없음");

  /* 중도 닫기(shown=true, earned=false) */
  env.peOnRewarded(false, true);
  eq(count(env._metrics, "reward_photo_done"), 0, "중도 닫기 → reward_photo_done 미전송");
  eq(count(env._metrics, "reward_early"), 1, "중도 닫기 → reward_early 1회");
  eq(count(env._metrics, "ad_start"), 1, "중도 닫기 콜백 → ad_start 추가 없음");
  eq(env._gateCalls.length, 0, "중도 닫기 → 전면광고 폴백 없음");
  eq(env.PE.discarded, true, "중도 닫기 → 결과 폐기");

  /* 다시 시도 → 실제 재생이 시작되면 그때 +1 */
  env.peTap();
  eq(rewardedCalls(env).length, 2, "재시도 → showRewarded 다시 1회");
  eq(count(env._metrics, "ad_start"), 2, "재시도로 실제 재생 시작 → ad_start +1");
  eq(count(env._metrics, "reward_start"), 2, "재시도로 실제 재생 시작 → reward_start +1");

  /* 끝까지 시청(earned=true) */
  env.peOnRewarded(true, true);
  eq(count(env._metrics, "reward_photo_done"), 1, "earned=true 에서만 reward_photo_done 1회");
  eq(count(env._metrics, "ad_start"), 2, "보상 완료 콜백은 ad_start 를 더하지 않음");
}

/* ============ [2] 미로드·표시 실패 → 전면광고 폴백(adGate 자체 기록 1회만) ============ */
console.log("[2] showRewarded=false·예외 → 전면광고 폴백, ad_start 중복 없음");
{
  const env = makeEnv();
  bridge(env, { rewardedRet: () => false });
  env.peTap();
  eq(rewardedCalls(env).length, 1, "showRewarded 1회 시도");
  eq(count(env._metrics, "reward_noload"), 1, "showRewarded=false → reward_noload 1회");
  eq(count(env._metrics, "reward_start"), 0, "미로드 → reward_start 없음");
  eq(env._gateCalls.length, 1, "미로드 → adGate(photo_explain) 폴백 1회");
  eq(env._gateCalls[0], "photo_explain", "폴백 reason = photo_explain");
  eq(count(env._metrics, "ad_start"), 1, "ad_start 는 adGate 기록 1회만(우리 줄이 중복하지 않음)");
  eq(count(env._metrics, "reward_photo_done"), 0, "미재생 → reward_photo_done 없음");
}
{
  const env = makeEnv();
  bridge(env, { rewardedRet: () => { throw new Error("bridge error"); } });
  env.peTap();
  eq(env._gateCalls.length, 1, "showRewarded 예외 → adGate 폴백 1회");
  eq(count(env._metrics, "reward_noload"), 1, "showRewarded 예외 → reward_noload 1회");
  eq(count(env._metrics, "ad_start"), 1, "예외 → ad_start 1회(중복 없음)");
  eq(env._afterEarned, 1, "폴백 닫힘 → peAfterAdEarned 로 진행");
}
{
  /* 재생 시작(true) 뒤 표시 실패(shown=false) 콜백 → reward_noload + 전면광고 폴백 */
  const env = makeEnv();
  bridge(env);
  env.peTap();
  env.peOnRewarded(false, false);
  eq(count(env._metrics, "reward_noload"), 1, "표시 실패(shown=false) → reward_noload 1회");
  eq(count(env._metrics, "reward_early"), 0, "표시 실패 → reward_early 없음");
  eq(env._gateCalls.length, 1, "표시 실패 → 전면광고 폴백 1회");
}

/* ============ [3] 제외: 웹·관리자·세션 만료 ============ */
console.log("[3] 웹(브릿지 없음)·관리자·세션 만료 → ad_start 없음");
{
  const env = makeEnv();   /* 브릿지 없음(일반 웹) */
  env.peTap();
  eq(env._startApi, 1, "웹 → 광고 없이 AI 흐름 시작");
  eq(env._waitApi, 1, "웹 → peWaitApi 진행");
  eq(env._adCalls.length, 0, "웹 → 광고 호출 없음");
  eq(count(env._metrics, "ad_start"), 0, "웹 → ad_start 없음");
  eq(env._gateCalls.length, 0, "웹 → adGate 폴백 없음");
}
{
  const env = makeEnv({ admin: true });
  bridge(env);
  env.peTap();
  eq(env._adminGo, 1, "관리자 → peAdminGo 바로");
  eq(rewardedCalls(env).length, 0, "관리자 → showRewarded 미호출");
  eq(count(env._metrics, "ad_start"), 0, "관리자 → ad_start 없음");
}
{
  const env = makeEnv({ sessionOk: false });
  bridge(env);
  env.peTap();
  eq(env._expired, 1, "세션 만료 → peSessionExpired");
  eq(rewardedCalls(env).length, 0, "세션 만료 → showRewarded 미호출");
  eq(count(env._metrics, "ad_start"), 0, "세션 만료 → ad_start 없음");
}
{
  /* 브릿지가 showInterstitial 만 있고 showRewarded 가 없으면 examRewardBridge 가 null → 웹과 동일 */
  const env = makeEnv();
  env.window.AndroidAd = { showInterstitial() { env._adCalls.push({ type: "interstitial", reason: "photo_explain" }); return true; } };
  env._bridge = null;
  env.peTap();
  eq(env._adCalls.length, 0, "보상형 미지원 구버전 → 광고 호출 없음(기존 웹 흐름)");
  eq(count(env._metrics, "ad_start"), 0, "보상형 미지원 → ad_start 없음");
}

/* ============ [4] wiring · 캐시 버전 ============ */
console.log("[4] wiring · sw.js 캐시 버전");
{
  const tap = peCode.slice(peCode.indexOf("  function peTapAfterAuth(){"), peCode.indexOf("  function peOnRewarded("));
  eq(count([...tap.matchAll(/metricHit\("ad_start"\)/g)].map((m) => m[0]), 'metricHit("ad_start")'), 1, "peTapAfterAuth 안 ad_start 정확히 1곳");
  const s0 = tap.indexOf("if(!startedAd){");
  const sa = tap.indexOf('metricHit("ad_start")');
  const s1 = tap.indexOf("/* 보상형 광고가 뜨는 그 순간:");
  ok(s0 >= 0 && sa > s0 && sa < s1, "ad_start 는 if(!startedAd){…return;} 뒤·보상형 진행 블록 앞에 위치", { s0, sa, s1 });
  const onRew = peCode.slice(peCode.indexOf("  function peOnRewarded("));
  eq(count([...onRew.matchAll(/metricHit\("ad_start"\)/g)].map((m) => m[0]), 'metricHit("ad_start")'), 0, "peOnRewarded 안에는 ad_start 없음");
  ok(html.includes('if(reason === "photo_explain"){ peOnRewarded(earned, shown); return; }'), "__sonhaeRewardedResult → photo_explain 은 peOnRewarded 로 연결");
  ok(/const VERSION = "sonhae-cbt-v20261226v4";/.test(swJs), "sw.js 캐시 버전 sonhae-cbt-v20261226v4");
}

console.log(`\n${fail ? "FAIL" : "PASS"}  pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
