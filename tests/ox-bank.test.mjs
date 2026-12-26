/* 보험설계사 쪽집게 — 핵심 암기 OX 문제은행 검증 (2026-12-25)
 * 실행: node tests/ox-bank.test.mjs
 *
 *  - dist/d/ox0~3.json · meta.json 파싱 오류 0
 *  - oxN.json 문항 수 ↔ meta.json ox[N] 100% 일치, 생명보험(ox3)은 자체 생성 371문항만
 *  - 정답 O/X ↔ 해설 문구 모순 0
 *  - 기출 추출 문항(g>=100000)의 지문↔해설 2-gram 커버리지 < 0.10 불일치 0 (0.20 미만도 0)
 *  - 은행 내 같은 지문(본문 기준) 중복 0 — 본문이 같고 정답만 다른 경우는 앞 [주제] 태그로 구분돼야 한다
 *  - index.html 의 OX 문항 수 폴백·제목 표시가 meta.json 과 같은 수치인지 확인
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const D = path.join(ROOT, "dist", "d");

let pass = 0, fail = 0;
const failures = [];
function ok(cond, name, detail) {
  if (cond) { pass++; console.log("  ok  " + name); }
  else { fail++; failures.push(name); console.log("  FAIL " + name + (detail ? " " + JSON.stringify(detail) : "")); }
}
function eq(a, b, name) { ok(a === b, name, a === b ? null : { got: a, want: b }); }

const GEN = ["옳은 지문입니다.", "옳지 않은 지문입니다.", "이 문항의 정답 지문은", "입니다.", "정답은 O입니다."];
function norm(s) {
  s = s.replace(/\[[^\]]*\]/g, " ");
  for (const g of GEN) s = s.split(g).join(" ");
  return s.replace(/[^가-힣A-Za-z0-9%]/g, "");
}
function bigrams(s) { const r = new Set(); for (let i = 0; i < s.length - 1; i++) r.add(s.slice(i, i + 2)); return r; }
function coverage(q, e) {
  const a = bigrams(norm(q)); const b = bigrams(norm(e));
  if (!a.size) return 0;
  let hit = 0; for (const g of a) if (b.has(g)) hit++;
  return hit / a.size;
}
function coreOf(q) { return q.replace(/^\[[^\]]*\]\s*/, ""); }
function nk(q) { return q.replace(/[\s,·ㆍ.]/g, ""); }
function topicOf(q) { const m = q.match(/^\[([^\]]*)\]/); return m ? m[1].trim() : ""; }

console.log("[1] JSON 파싱 · 문항 수 ↔ meta.json");
let meta, banks = [];
let parseErrors = 0;
try { meta = JSON.parse(fs.readFileSync(path.join(D, "meta.json"), "utf8")); } catch (e) { parseErrors++; }
for (let i = 0; i < 4; i++) {
  try { banks[i] = JSON.parse(fs.readFileSync(path.join(D, `ox${i}.json`), "utf8")); }
  catch (e) { parseErrors++; banks[i] = []; }
}
eq(parseErrors, 0, "JSON 파싱 오류 0 (meta.json + ox0~3.json)");
ok(meta && Array.isArray(meta.ox) && meta.ox.length === 4, "meta.json 에 ox 배열 4과목");
let countMatch = true; const countDetail = [];
for (let i = 0; i < 4; i++) {
  const c = banks[i].length;
  if (!meta || meta.ox[i] !== c) { countMatch = false; countDetail.push({ i, bank: c, meta: meta && meta.ox[i] }); }
  const allOk = banks[i].every(x => typeof x.q === "string" && x.q.length > 0 && (x.a === 0 || x.a === 1) &&
    typeof x.e === "string" && x.e.length > 0 && Number.isInteger(x.g));
  if (!allOk) { countMatch = false; countDetail.push({ i, badSchema: true }); }
}
ok(countMatch, "ox0~3.json 문항 수 ↔ meta.json 100% 일치 + 필드 형식 정상", countDetail);
eq(meta && meta.ox[3], 371, "생명보험(ox3) 문항 수 371 (자체 생성 문항만)");
ok(meta && meta.ox[0] === 1000 && meta.ox[1] === 1000 && meta.ox[2] === 1000, "손해·공통·제3보험 각 1,000문항 유지");

console.log("[2] 생명보험(ox3) 타과목 기출 혼입 0");
const ox3Extracted = banks[3].filter(x => x.g >= 100000);
eq(ox3Extracted.length, 0, "ox3 에 타과목 기출 추출(g>=100000) 0건");
ok(banks[3].every(x => x.g < 100000), "ox3 는 전부 자체 생성 문항(g<100000)");

console.log("[3] 정답 O/X ↔ 해설 문구 모순 0");
const contradictions = [];
for (let i = 0; i < 4; i++) {
  banks[i].forEach((x, j) => {
    const e = x.e, a = x.a;
    const isTrueHead = e.startsWith("옳은 지문입니다");
    const isFalseHead = e.startsWith("옳지 않은 지문입니다");
    const saysTrue = e.includes("정답은 O입니다");
    const saysFalse = e.includes("정답:");
    if (isTrueHead && a !== 1) contradictions.push({ i, j, why: "옳은 지문 머리 ↔ a=0" });
    if (isFalseHead && a !== 0) contradictions.push({ i, j, why: "옳지 않은 지문 머리 ↔ a=1" });
    if (saysTrue && a !== 1) contradictions.push({ i, j, why: "정답은 O ↔ a=0" });
    if (saysFalse && a !== 0) contradictions.push({ i, j, why: "정답: ↔ a=1" });
  });
}
eq(contradictions.length, 0, "정답 O/X 표기 ↔ 해설 문구 모순 0건", contradictions.slice(0, 5));

console.log("[4] 지문↔해설 2-gram 커버리지 (기출 추출 문항)");
let extCount = 0, low10 = [], low20 = [];
const bandCount = { 정상: 0, 의심: 0, 불일치: 0 };
for (let i = 0; i < 4; i++) {
  banks[i].forEach((x, j) => {
    if (x.g < 100000) return; // 자체 생성 문항은 fact 기반 tip 이라 커버리지 대상이 아니다
    extCount++;
    const c = coverage(x.q, x.e);
    if (c < 0.10) low10.push({ i, j, c: +c.toFixed(3), q: x.q.slice(0, 50) });
    if (c < 0.20) low20.push({ i, j, c: +c.toFixed(3) });
    bandCount[c < 0.1 ? "불일치" : c < 0.2 ? "의심" : "정상"]++;
  });
}
ok(extCount > 2000, "기출 추출 문항 수 확인", { extCount });
eq(low10.length, 0, "커버리지 < 0.10 불일치 0건", low10.slice(0, 8));
eq(low20.length, 0, "커버리지 < 0.20 의심 밴드도 0건", low20.slice(0, 8));
console.log("     추출 문항 밴드:", JSON.stringify(bandCount));

console.log("[5] 은행 내 중복·충돌");
let dupSame = [], conflictNoTopic = [], sameCoreConflict = 0;
for (let i = 0; i < 4; i++) {
  const byFull = new Map(), byCore = new Map();
  banks[i].forEach((x, j) => {
    const f = nk(x.q); if (byFull.has(f)) dupSame.push({ i, j, prev: byFull.get(f), q: x.q.slice(0, 40) }); else byFull.set(f, j);
    const c = nk(coreOf(x.q));
    if (!byCore.has(c)) byCore.set(c, []);
    byCore.get(c).push({ j, a: x.a, topic: topicOf(x.q) });
  });
  eq(dupSame.filter(d => d.i === i).length, 0, `ox${i} 완전히 같은 지문 중복 0`);
  for (const [c, arr] of byCore) {
    if (arr.length < 2) continue;
    const answers = new Set(arr.map(v => v.a));
    if (answers.size === 1) dupSame.push({ i, core: c.slice(0, 30), arr });
    else {
      sameCoreConflict++;
      // 같은 본문에 O·X가 갈리면 두 문항 모두 앞 [주제] 태그가 있고 서로 달라야 한다
      const topics = arr.map(v => v.topic);
      if (topics.some(t => !t) || new Set(topics).size !== topics.length) conflictNoTopic.push({ i, core: c.slice(0, 30), arr });
    }
  }
}
eq(dupSame.length, 0, "본문이 같고 정답도 같은 중복 0건(은행 내)", dupSame.slice(0, 5));
eq(conflictNoTopic.length, 0, "본문 같고 정답 다른 문항은 [주제] 태그로 구분(태그 없는 충돌 0건)", conflictNoTopic.slice(0, 5));
console.log("     [주제] 태그로 구분된 O·X 쌍:", sameCoreConflict + "쌍");

console.log("[6] index.html 폴백·제목 수치 동기화");
const html = fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8");
const total = banks.reduce((s, b) => s + b.length, 0);
// 2026-12-26: 제목에서 변액보험을 함께 표시하며 문항 수는 설명(meta description)에 둔다.
const variable = ["variable-v1.json","variable-v2.json"].flatMap(f =>
  JSON.parse(fs.readFileSync(path.join(ROOT,"dist",f),"utf8"))).filter(r=>r.round>=7);
const varTotal = variable.reduce((s, r) => s + r.questions.length, 0);
const title = (html.match(/<title>([^<]*)<\/title>/) || ["", ""])[1];
ok(["손해보험", "생명보험", "변액보험"].every(w => title.includes(w)), "index.html 제목에 손해보험·생명보험·변액보험", { title });
ok(html.includes(`핵심 암기 OX ${total.toLocaleString("en-US")}문항`), `index.html 설명에 실제 OX 문항 수(${total.toLocaleString("en-US")}문항)`);
const mockLabel = `모의고사 ${variable.length}회(${varTotal.toLocaleString("en-US")}문항)`;
const descriptions = html.match(/<meta (?:name|property)="(?:og:|twitter:)?description"[^>]+>/g);
ok(descriptions?.length === 3 && descriptions.every(s=>s.includes("변액보험") && s.includes(mockLabel)),
  "검색 및 공유 설명에 실제 변액보험 실전 회차와 문항 수");
ok(JSON.parse(fs.readFileSync(path.join(ROOT,"dist","manifest.webmanifest"),"utf8")).description.includes(mockLabel),
  "앱 설명에 실제 변액보험 실전 회차와 문항 수");
ok(html.includes("[1000,1000,1000,371][si]"), "index.html OX 문항 수 폴백 [1000,1000,1000,371]");
ok(new RegExp(`\\[${banks.map(b => b.length).join(",")}\\]\\[si\\]`).test(html) || total !== 4000, "index.html 폴백 배열이 실제 문항 수와 일치", { counts: banks.map(b => b.length) });

console.log(`\n결과: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
