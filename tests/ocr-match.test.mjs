// OCR + 51회 기출 DB 로컬 매칭 엔진 단위 테스트 (1.1.1)
// 실행: node tests/ocr-match.test.mjs [결과json경로]
//  - 손해·생명 51회 기출에서 무작위(고정 시드) 각 10건을 골라 오타·줄바꿈·머리말 잡음을 넣은 가짜 OCR 텍스트 20건 → 100% 일치 검증
//  - 기출에 없는 텍스트(무관 문장·51회 미수록 문제·보기 바꿔치기) → 미일치(AI 폴백) 검증
//  - 51회 기출 전체 3,815문항 정확 일치 100% 검증
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = require(path.join(ROOT, "dist", "ocr-match.js"));
const bank = JSON.parse(fs.readFileSync(path.join(ROOT, "dist", "ocr-bank.json"), "utf8"));
const t0 = Date.now();
const index = M.buildIndex(bank);
const buildMs = Date.now() - t0;
const items = bank.items;
const LET = ["①", "②", "③", "④"];

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rng(seed) { return mulberry32(seed); }

/* 가짜 OCR: 한글 1~2글자를 비슷한 다른 음절로 바꾸고, 일부를 지우며, 머리말·꼬리말·보기번호를 섞는다 */
function noisyText(it, rnd, level) {
  const noise = (s) => {
    let out = "";
    for (const ch of [...String(s)]) {
      const r = rnd();
      if (r < level * 0.30) continue;                        /* 탈자 */
      if (r < level && /[가-힣]/.test(ch)) {                 /* 오인식(음절의 받침/초성·중성 변경) */
        const c = ch.charCodeAt(0) - 0xAC00;
        const cho = Math.floor(c / 588), jung = Math.floor((c % 588) / 28), jong = c % 28;
        const pick = [[cho, jung, (jong + 1) % 28], [(cho + 1) % 19, jung, jong], [cho, (jung + 1) % 21, jong], [(cho + 19) % 19, jung, jong]][Math.floor(rnd() * 4)];
        out += String.fromCharCode(0xAC00 + pick[0] * 588 + pick[1] * 28 + pick[2]);
      } else if (r < level * 1.3 && /[0-9]/.test(ch)) {
        out += String((parseInt(ch, 10) + 1 + Math.floor(rnd() * 7)) % 10);  /* 숫자 오인식 */
      } else out += ch;
    }
    return out;
  };
  const lines = [];
  lines.push("제" + (1 + Math.floor(rnd() * 51)) + "회 손해보험설계사 자격시험");
  if (rnd() < 0.5) lines.push("1과목 손해보험");
  lines.push("문제 " + (1 + Math.floor(rnd() * 50)) + ". " + noise(it[2]).replace(/ /g, rnd() < 0.3 ? "\n" : " "));
  it[3].forEach((o, i) => lines.push("①②③④"[i] + " " + noise(o)));
  lines.push("※ 답안지는 별도로 배부합니다.");
  return lines.join("\n");
}

const out = { version: M.VERSION, bank: bank.counts, buildMs, tests: [] };
const record = (name, pass, detail) => { out.tests.push({ name, pass, ...detail }); console.log((pass ? "PASS " : "FAIL ") + name + " " + JSON.stringify(detail)); };

/* ---------- 1) 손해 10건 · 생명 10건 — 잡음 OCR 20건 ---------- */
const damageIdx = [], lifeIdx = [];
for (let i = 0; i < items.length; i++) {
  const rl = items[i][1];
  if (rl.startsWith("손해") && !rl.includes("생명") && damageIdx.length < 40) damageIdx.push(i);
  if (rl.includes("생명") && !rl.startsWith("손해") && lifeIdx.length < 40) lifeIdx.push(i);
}
const rnd = rng(20261223);
const pick = (arr, n) => { const c = arr.slice(), o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return o; };
const sample = [...pick(damageIdx, 10).map((i) => ({ i, exam: "damage" })), ...pick(lifeIdx, 10).map((i) => ({ i, exam: "life" }))];
let hit = 0; const misses = [], sampleDetail = [];
for (const s of sample) {
  const it = items[s.i];
  const txt = noisyText(it, rnd, 0.025);
  const d = M.match(index, txt);
  const right = d.ok && d.item && d.item.q === it[2] && d.item.a === it[4];
  if (right) hit++;
  else misses.push({ exam: s.exam, q: it[2].slice(0, 40), reason: d.reason, margin: d.margin, metrics: d.metrics, top: d.top && d.top.it.q.slice(0, 30) });
  if (sampleDetail.length < 20) sampleDetail.push({ exam: s.exam, ok: right, answer: LET[it[4]], reason: d.reason, score: +d.score.toFixed(3), ms: +(d.metrics ? 0 : 0) });
}
record("noisy_ocr_20 (손해10+생명10, 정답 일치)", hit === 20, { hit, total: 20, precision: +(hit / 20).toFixed(3), recall: +(hit / 20).toFixed(3), misses });
out.sample = sampleDetail;

/* ---------- 2) 51회 기출 전체 정확 일치 ---------- */
let exact = 0; const exactMiss = [];
for (let i = 0; i < items.length; i++) {
  const it = items[i];
  const d = M.match(index, it[2] + "\n" + it[3].join("\n"));
  if (d.ok && d.item.q === it[2] && d.item.a === it[4]) exact++;
  else if (exactMiss.length < 8) exactMiss.push({ q: it[2].slice(0, 40), reason: d.reason });
}
record("exact_all_51회 (3,815문항)", exact === items.length, { exact, total: items.length, rate: +(exact / items.length).toFixed(4), misses: exactMiss });

/* ---------- 3) 오매칭 방지 — 기출에 없는 텍스트 ---------- */
const bankQ = new Set(items.map((x) => M.normalize(x[2])));
const part0 = JSON.parse(fs.readFileSync(path.join(ROOT, "dist", "part-0.json"), "utf8")).sets.flat();
const notInBank = part0.filter((q) => !bankQ.has(M.normalize(q.q)));
const unrelated = [
  "오늘 서울 날씨는 맑고 기온은 영상 3도입니다. 주말에는 눈이 내릴 예정이니 미끄럼에 주의하세요.",
  "보험설계사 시험은 손해보험과 제3보험 두 과목으로 나뉘며 각 과목 60점 이상이면 합격입니다.",
  "구인구직 사이트 일하잡에 새 공고가 등록되었습니다. 지원을 원하시면 앱에서 신청하세요.",
  "인공지능은 학습 데이터를 기반으로 문장을 생성하고 질문에 답하는 기술입니다.",
  "적금 만기 3년, 금리 연 4%일 때 100만 원의 이자는 얼마인가?",
  "다음 중 대한민국 헌법이 보장하는 기본권이 아닌 것은 무엇입니까?",
  "이번 주말에 가족들과 함께 등산을 가고 맛있는 김치찌개를 먹을 예정입니다.",
  "자동차 정기검사는 차령 4년 이후부터 2년마다 받아야 합니다.",
  "파이썬에서 리스트를 정렬하려면 sort() 메서드나 sorted() 함수를 사용합니다.",
  "별자리 운세에 따르면 오늘은 재물운이 좋고 계약하기 좋은 날이라고 합니다."
];
const rnd2 = rng(99);
const negs = [];
for (const t of unrelated) negs.push({ kind: "unrelated", text: t });
for (let k = 0; k < 20; k++) {
  const q = notInBank[Math.floor(rnd2() * notInBank.length)];
  negs.push({ kind: "part0_not_in_51", text: "제12회 손해보험설계사 자격시험\n문제 3. " + q.q + "\n" + q.o.map((o, i) => "①②③④"[i] + " " + o).join("\n") });
}
for (let k = 0; k < 20; k++) {
  const a = items[Math.floor(rnd2() * items.length)], b = items[Math.floor(rnd2() * items.length)];
  if (a[4] === b[4] || a[3].join() === b[3].join()) continue;
  negs.push({ kind: "swapped_options", text: a[2] + "\n" + b[3].map((o, i) => "①②③④"[i] + " " + o).join("\n") });
}
let fp = 0; const fpList = [];
for (const n of negs) {
  const d = M.match(index, n.text);
  if (d.ok) {
    /* 보기 바꿔치기에서 원래 문제가 아니라 다른 기출과 정확히 일치한 경우는 제외하지 않고 그대로 집계(오매칭) */
    fp++; if (fpList.length < 8) fpList.push({ kind: n.kind, text: n.text.slice(0, 40), matched: d.item.q.slice(0, 40), score: +d.score.toFixed(3) });
  }
}
record("negative_no_misctl (기출 외 텍스트 미일치)", fp === 0, { tested: negs.length, falsePositive: fp, precision_neg: +((negs.length - fp) / negs.length).toFixed(3), examples: fpList });

/* ---------- 4) 변형 문제(숫자만 바꾼 기출) — 안전하게 AI 폴백되는지 참고 집계 ---------- */
let variantReject = 0, variantTotal = 0; const variantAccepted = [];
for (let k = 0; k < 40; k++) {
  const it = items[Math.floor(rnd2() * items.length)];
  if (!/\d/.test(it[2] + it[3].join(""))) continue;
  const change = (s) => s.replace(/\d+/g, (m) => String(Number(m.replace(/,/g, "")) + 17));
  const txt = change(it[2]) + "\n" + it[3].map((o, i) => "①②③④"[i] + " " + change(o)).join("\n");
  variantTotal++;
  const d = M.match(index, txt);
  if (!d.ok) variantReject++;
  else if (variantAccepted.length < 5) variantAccepted.push({ q: change(it[2]).slice(0, 40), matched: d.item.q.slice(0, 40), score: +d.score.toFixed(3), nums: d.metrics.numCover });
}
record("numeric_variant_reject_info (숫자 변형은 AI 폴백 권장 — 참고)", true, { total: variantTotal, rejected: variantReject, accepted: variantTotal - variantReject, acceptedExamples: variantAccepted });

/* ---------- 5) 결과 객체(toResult) 형태 ---------- */
const it0 = items[0];
const res0 = M.toResult(index.items[0], 12, 1);
const shapeOk = res0.source === "local_db" && res0.predicted_answer === LET[it0[4]] && res0.wrong_choices.length === 3 &&
  res0.core_explanation.length > 0 && res0.db && res0.db.answerIndex === it0[4] && res0.key_points.length >= 1;
record("result_object", shapeOk, { answer: res0.predicted_answer, wrong: res0.wrong_choices.length, keyPoints: res0.key_points.length });

const failed = out.tests.filter((t) => !t.pass);
out.finishedAt = new Date().toISOString();
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
console.log("SUMMARY", JSON.stringify({ failed: failed.length, total: out.tests.length }));
process.exit(failed.length ? 1 : 0);
