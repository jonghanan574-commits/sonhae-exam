/* 보험설계사 쪽집게 — 접속 환경(앱/웹) platform 값 전송 검증 (2026-12-25)
 * 실행: node tests/platform-flag.test.mjs
 *
 *  - index.html 이 접속·통계 전송(/api/metrics/hit · /api/user/event · /api/user/state · /api/auth/me)에
 *    platform: "app" | "web" 을 함께 보내는지 확인
 *  - platformNow() 가 안드로이드 앱 브리지(window.AndroidAd.showInterstitial) 있으면 "app", 없으면 "web" 인지 vm 로 확인
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const html = fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8");

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log("  ok  " + name); }
  else { fail++; console.log("  FAIL " + name + (extra !== undefined ? " :: " + JSON.stringify(extra) : "")); }
}
function count(re, s) { return [...s.matchAll(re)].length; }

console.log("[1] 프런트 platform 전송");
ok(html.includes('function platformNow(){ try{ return adHasBridge() ? "app" : "web"; }catch(e){ return "web"; } }'), "platformNow() = adHasBridge() ? app : web");
ok(html.includes('JSON.stringify({metric: metric, platform: platformNow()})'), "metricHit(/api/metrics/hit) 본문에 platform 포함");
ok(html.includes('JSON.stringify({kind: kind, detail: detail ? JSON.stringify(detail) : "", platform: platformNow()})'), "adTrack(/api/user/event) 본문에 platform 포함");
ok(html.includes('JSON.stringify({keys: snapshot(), platform: platformNow()})'), "/api/user/state push 본문에 platform 포함");
ok(count(/fetch\("\/api\/auth\/me\?platform=" \+ platformNow\(\)/g, html) === 3, "/api/auth/me 3곳 모두 ?platform= 붙임", { n: count(/fetch\("\/api\/auth\/me\?platform=" \+ platformNow\(\)/g, html) });
ok(!/fetch\("\/api\/auth\/me",/.test(html), "platform 없는 /api/auth/me 호출 0건");

console.log("[2] platformNow 동작(브리지 유무)");
const i0 = html.indexOf("  function adBridge(){");
const i1 = html.indexOf("function platformNow(){", i0);
const i2 = html.indexOf("\n", i1);
const src = html.slice(i0, i2);
ok(i0 > 0 && i1 > i0 && i2 > i1, "adBridge ~ platformNow 코드 추출");
if (src) {
  const run = (win) => {
    const ctx = { window: win };
    ctx.window.window = ctx.window;
    return vm.runInNewContext(src + "\n;platformNow();", ctx);
  };
  ok(run({ AndroidAd: { showInterstitial(){}, hideBanner(){} } }) === "app", "AndroidAd 브리지 있음 → app");
  ok(run({}) === "web", "브리지 없음(웹) → web");
  ok(run({ AndroidAd: { hideBanner(){} } }) === "web", "showInterstitial 없는 껍데기 → web (adHasBridge 규칙과 동일)");
}

console.log(`\n결과: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
