// 51회 기출 DB(손해 51회 + 생명 51회) → 온디바이스 OCR 매칭용 압축 뱅크 생성
// 사용: node scripts/build_ocr_bank.mjs [distDir] [outFile]
//   - 원본: dist/b1..b6.json (손해 51회×50문항), dist/life-v1.json + dist/part-1/2/3.json (생명 51회×40문항)
//   - 같은 문제(문제·보기·정답이 모두 같음)는 한 항목으로 합치고 회차만 모은다(문제·해설 원문은 그대로).
//   - 출력 형식: { v, builtAt, counts, subjects, items: [[과목, 회차, 문제, [보기4], 정답idx, 해설e, 추가x, 주의c, 주제t], ...] }
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "dist");
const OUT = process.argv[3] ? path.resolve(process.argv[3]) : path.join(DIST, "ocr-bank.json");
const rd = (f) => JSON.parse(fs.readFileSync(path.join(DIST, f), "utf8"));

function subjectOf(exam, s) {
  if (exam === "life") return s === 1 ? "공통·법규" : s === 0 ? "생명보험" : "제3보험";
  return s === 0 ? "손해보험" : s === 1 ? "공통·법규" : "제3보험";
}

const merged = new Map();
const seen = new Set();
let damageSlots = 0, lifeSlots = 0;

function add(exam, round, s, q) {
  const key = JSON.stringify([q.q, q.o, q.a]);
  let m = merged.get(key);
  if (!m) {
    m = {
      subject: subjectOf(exam, s),
      damageRounds: [],
      lifeRounds: [],
      q: q.q,
      o: q.o,
      a: q.a,
      e: q.e || "",
      x: q.x || "",
      c: q.c || "",
      t: q.t || ""
    };
    merged.set(key, m);
    seen.add(key);
  }
  const list = exam === "life" ? m.lifeRounds : m.damageRounds;
  if (list.indexOf(round) < 0) list.push(round);
  if (exam === "damage") m.subject = subjectOf(exam, s);   /* 손해·생명 공통 문항은 손해 과목명을 우선 사용 */
}

for (let i = 1; i <= 6; i++) {
  for (const r of rd(`b${i}.json`)) {
    for (const q of r.questions) {
      add("damage", r.round, q.s, q);
      damageSlots++;
    }
  }
}

const plan = rd("life-v1.json");
const flat = (d) => d.sets.flat();
const banks = [flat(rd("part-3.json")), flat(rd("part-1.json")), flat(rd("part-2.json"))];
for (let ri = 0; ri < plan.length; ri++) {
  const idxs = plan[ri];
  for (let i = 0; i < idxs.length; i++) {
    const s = i < 20 ? 1 : i < 30 ? 0 : 2;
    add("life", ri + 1, s, banks[s][idxs[i]]);
    lifeSlots++;
  }
}

const items = [...merged.values()].map((m) => {
  const labels = [];
  if (m.damageRounds.length) labels.push("손해 " + m.damageRounds.join("·") + "회");
  if (m.lifeRounds.length) labels.push("생명 " + m.lifeRounds.join("·") + "회");
  return [m.subject, labels.join(" / "), m.q, m.o, m.a, m.e, m.x, m.c, m.t];
});

const out = {
  v: 1,
  builtAt: "2026-12-23",
  counts: {
    items: items.length,
    damageSlots,
    lifeSlots,
    damageUnique: items.filter((x) => x[1].startsWith("손해")).length,
    lifeUnique: items.filter((x) => x[1].includes("생명")).length
  },
  source: "51회 기출(손해 b1~b6 + 생명 life-v1·part-1/2/3) — 같은 문제·보기·정답은 하나로 합침",
  items
};
fs.writeFileSync(OUT, JSON.stringify(out));
console.log("wrote", OUT, fs.statSync(OUT).size, "bytes", JSON.stringify(out.counts));
