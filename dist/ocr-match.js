/* 손해·생명보험 51회 기출 DB 로컬 매칭 엔진 (1.1.1 — 0원 OCR · 무제한)
 *   - 기기(ML Kit OCR)에서 읽은 글자를 정규화한 뒤, ocr-bank.json(51회 기출 전체)과 대조한다.
 *   - 서버 호출 없음(매칭 성공 시 OpenAI API 비용 0원 · 일일 횟수 제한 없음).
 *   - 높은 신뢰도로 일치할 때만 ok:true. 애매하거나 낮으면 ok:false → 상위 앱 흐름이 AI 폴백.
 *   - 브라우저: window.SonhaeOcrMatch / Node 테스트: require('./ocr-match.js')
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SonhaeOcrMatch = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var VERSION = "1.0.0";
  var LETTER = ["①", "②", "③", "④", "⑤"];

  /* OCR 결과에서 머리말·꼬리말(시험 제목, 답안지 안내)만 골라 제거한다.
     문제 본문에 "자격시험", "제1회" 같은 말이 있어도 지우지 않도록 짧은 제목 줄만 자른다. */
  function cleanQuery(text) {
    if (text == null) return "";
    var lines = String(text).split(/\r?\n/), keep = [];
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (!l) continue;
      if (/^제?\s*\d{1,2}\s*회\b.*(?:설계사|자격시험|문제지|시험)/.test(l)) continue;
      if (l.length <= 30 && /(?:답안지|배부|시험\s*시간|채점\s*기준|수험\s*번호|성명\s*[:：])/.test(l)) continue;
      if (l.length <= 40 && !/[?？]/.test(l) && /(?:손해보험|생명보험|제3보험)\s*설계사\s*(?:자격)?\s*시험/.test(l)) continue;
      keep.push(l);
    }
    return keep.join("\n");
  }

  function normalize(s) {
    if (s == null) return "";
    var t = String(s);
    /* 원문자 보기 번호·불릿은 구분자로 (속 숫자와 섞이지 않게) */
    t = t.replace(/[\u2460-\u2473\u24EA\u25CB\u25A0-\u25CF\u2022\u00B7\u318D\u30FB]/g, " ");
    /* ㉠㉡㉢㉣㉤ → 가나다라마 (NFKC 뒤 자모로 바뀌어 사라지는 것 방지) */
    t = t.replace(/[\u3260-\u3269]/g, function (c) { return "가나다라마바사아자차".charAt(c.charCodeAt(0) - 0x3260); });
    /* 줄 맨 앞 번호("1. ", "12) ", "(3) ", "문제 5 ") — 점·괄호 뒤 공백이 있을 때만 (13.2% 보호) */
    t = t.replace(/(^|\n)\s*(?:문제?\s*)?\(?\d{1,2}\)?[.)]\s+/g, "$1 ");
    t = t.replace(/(^|\n)\s*문제\s*\d{1,2}\s+/g, "$1 ");
    t = t.normalize("NFKC").toLowerCase();
    /* 한글·영문·숫자·%·. 만 남긴다 (공백·줄바꿈·문장부호 제거) */
    t = t.replace(/[^0-9a-z\uac00-\ud7a3%.]/g, "");
    return t;
  }

  function numbersOf(s) {
    var out = {}, m, re = /\d+(?:\.\d+)?%?/g, t = String(s || "").replace(/,/g, "");
    while ((m = re.exec(t))) out[m[0]] = 1;
    return out;
  }
  function countKeys(o) { var n = 0; for (var k in o) n++; return n; }

  function trigrams(s) {
    var out = {}, n = 0;
    if (s.length < 3) { if (s) { out[s] = 1; n = 1; } return { set: out, size: n }; }
    for (var i = 0; i + 3 <= s.length; i++) {
      var g = s.slice(i, i + 3);
      if (!out[g]) { out[g] = 1; n++; }
    }
    return { set: out, size: n };
  }

  /* ocr-bank.json → 매칭 인덱스 (문제·보기 트라이그램과 숫자 토큰을 미리 계산) */
  function buildIndex(bank) {
    var raw = (bank && bank.items) || [];
    var items = new Array(raw.length);
    var dfQ = {}, dfA = {}, N = raw.length, i, j, g;
    for (i = 0; i < N; i++) {
      var x = raw[i];                       /* [과목, 회차, 문제, [보기], 정답idx, e, x, c, t] */
      var nq = normalize(x[2]);
      var nopts = [], osets = [];
      for (j = 0; j < x[3].length; j++) {
        nopts.push(normalize(x[3][j]));
        osets.push(trigrams(nopts[j]));
      }
      var nall = nq + nopts.join("");
      var it = {
        subject: x[0], roundLabel: x[1], q: x[2], o: x[3], a: x[4],
        e: x[5] || "", x: x[6] || "", c: x[7] || "", t: x[8] || "",
        nq: nq, nopts: nopts, nall: nall,
        nums: numbersOf(x[2] + " " + x[3].join(" ")),
        qset: trigrams(nq), oset: osets, aset: trigrams(nall)
      };
      items[i] = it;
      for (g in it.qset.set) dfQ[g] = (dfQ[g] || 0) + 1;
      for (g in it.aset.set) dfA[g] = (dfA[g] || 0) + 1;
    }
    /* 희귀 트라이그램에 큰 가중치 (흔한 문장 끝맺음 "…것은?" 이 점수를 부풀리지 않게) */
    function wt(df, key) { return Math.log(1 + N / (1 + (df[key] || 0))); }
    for (i = 0; i < N; i++) {
      var t = items[i], sumQ = 0, sumA = 0, osums = [];
      for (g in t.qset.set) sumQ += wt(dfQ, g);
      for (g in t.aset.set) sumA += wt(dfA, g);
      for (j = 0; j < t.oset.length; j++) {
        var so = 0;
        for (g in t.oset[j].set) so += wt(dfA, g);
        osums.push(so);
      }
      t.qW = sumQ; t.aW = sumA; t.oW = osums;
    }
    return { version: (bank && bank.v) || 1, items: items, dfQ: dfQ, dfA: dfA, N: N };
  }

  function itemScore(r) {
    return r.aCover * 0.30 + r.optCover * 0.30 + r.qCover * 0.20 + r.dice * 0.08 + r.numCover * 0.12;
  }

  /* 전체 후보 점수 계산 (상위부터 정렬) — 희귀도(IDF) 가중 트라이그램 커버리지 */
  function scoreQuery(index, text) {
    var cleaned = cleanQuery(text);
    var nq = normalize(cleaned);
    var qset = trigrams(nq).set, qsize = Object.keys(qset).length;
    var qnums = numbersOf(cleaned);
    var dfQ = index.dfQ, dfA = index.dfA, N = index.N;
    var out = [], items = index.items;
    for (var t = 0; t < items.length; t++) {
      var it = items[t], g, i;
      var qhit = 0, qhitW = 0;
      for (g in it.qset.set) {
        if (qset[g]) { qhit++; qhitW += Math.log(1 + N / (1 + (dfQ[g] || 0))); }
      }
      var qCover = it.qW ? qhitW / it.qW : 0;
      if (qCover < 0.30) continue;                       /* 1차 가지치기 */
      var ahit = 0, ahitW = 0;
      for (g in it.aset.set) {
        if (qset[g]) { ahit++; ahitW += Math.log(1 + N / (1 + (dfA[g] || 0))); }
      }
      var aCover = it.aW ? ahitW / it.aW : 0;
      var dice = (qsize + it.aset.size) ? (2 * ahit) / (qsize + it.aset.size) : 0;
      var optCovSum = 0, optGood = 0, aCov = 0;
      for (i = 0; i < it.oset.length; i++) {
        var os = it.oset[i], no = it.nopts[i], cov = 0;
        if (no.length >= 2 && nq.indexOf(no) >= 0) cov = 1;
        else {
          var h = 0, hW = 0;
          for (g in os.set) if (qset[g]) { h++; hW += Math.log(1 + N / (1 + (dfA[g] || 0))); }
          cov = it.oW[i] ? hW / it.oW[i] : 0;
          if (no.length < 3) {
            var ch = 0;
            for (var k = 0; k < no.length; k++) if (nq.indexOf(no.charAt(k)) >= 0) ch++;
            cov = no.length ? 0.5 * ch / no.length : 0;
          }
        }
        optCovSum += cov;
        if (cov >= 0.6) optGood++;
        if (i === it.a) aCov = cov;
      }
      var optCover = it.oset.length ? optCovSum / it.oset.length : 0;
      var numCover = 1, ncnt = countKeys(it.nums);
      if (ncnt) {
        var nh = 0;
        for (var num in it.nums) if (qnums[num]) nh++;
        numCover = nh / ncnt;
      }
      var r = { it: it, qCover: qCover, aCover: aCover, dice: dice, optCover: optCover, optGood: optGood, aCov: aCov, numCover: numCover };
      r.score = itemScore(r);
      out.push(r);
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return { norm: nq, qsize: qsize, results: out };
  }

  var THRESH = {
    qCover: 0.58, aCover: 0.60, dice: 0.40, optCover: 0.62, optGood: 3, aCov: 0.50, numCover: 0.60,
    margin: 0.02, ambiguousMargin: 0.03
  };

  /* 높은 신뢰도로 일치할 때만 ok:true. 아니면 ok:false (상위 흐름이 AI 폴백) */
  function match(index, text, opts) {
    var th = (opts && opts.thresholds) || THRESH;
    var scanned = scoreQuery(index, text);
    var results = scanned.results;
    if (!results.length) return { ok: false, reason: "no_candidate", ambiguous: false, top: null, second: null, margin: 0 };
    var top = results[0], second = results[1] || null;
    var margin = second ? top.score - second.score : 1;
    /* 정답 보기 하나가 OCR 오인식으로 가려져도, 문제 본문과 나머지 보기 3개가 거의 그대로면 같은 문제로 본다. */
    var aOk = top.aCov >= th.aCov ||
      (top.qCover >= 0.88 && top.aCover >= 0.82 && top.optGood >= 3 && top.optCover >= 0.70);
    var evidence = top.qCover >= th.qCover && top.aCover >= th.aCover && top.dice >= th.dice &&
      top.optCover >= th.optCover && top.optGood >= th.optGood && aOk &&
      (countKeys(top.it.nums) === 0 || top.numCover >= th.numCover);
    var ambiguous = false;
    if (second && second.it.a !== top.it.a && margin < th.ambiguousMargin) {
      var clearlyBetter = (top.qCover >= 0.98 && top.aCover >= 0.98 && top.optCover >= 0.98) ||
        (top.aCover - second.aCover >= 0.12) || (top.optCover - second.optCover >= 0.18) ||
        (top.numCover - second.numCover >= 0.20);
      if (!clearlyBetter) ambiguous = true;
    }
    var perfect = top.qCover >= 0.97 && top.aCover >= 0.97 && top.optCover >= 0.95 && top.numCover >= 0.95;
    var strong = evidence && (margin >= th.margin || perfect);
    var ok = strong && !ambiguous;
    return {
      ok: ok,
      reason: ok ? "matched" : (ambiguous ? "ambiguous" : (evidence ? "low_margin" : "low_evidence")),
      ambiguous: ambiguous,
      confidence: ok ? "high" : "low",
      score: top.score,
      margin: margin,
      metrics: { qCover: top.qCover, aCover: top.aCover, dice: top.dice, optCover: top.optCover, optGood: top.optGood, aCov: top.aCov, numCover: top.numCover, normLen: scanned.norm.length },
      top: top,
      second: second,
      item: ok ? top.it : null
    };
  }

  /* 매칭된 기출 항목 → 화면 표시용 결과 객체 (사진 해설 결과 UI 공통 포맷) */
  function toResult(item, ms, score) {
    var ans = LETTER[item.a] || "";
    var wrong = [];
    for (var i = 0; i < item.o.length; i++) {
      if (i === item.a) continue;
      wrong.push({ choice: LETTER[i] || String(i + 1), reason: item.o[i], optionIndex: i });
    }
    var kps = [];
    if (item.c) kps.push(item.c);
    if (item.t) kps.push("주제 · " + item.t);
    return {
      source: "local_db",
      confidence: "high",
      predicted_answer: ans,
      answer_text: item.o[item.a] || "",
      question_summary: item.q,
      core_explanation: [item.e, item.x].filter(Boolean).join("\n"),
      wrong_choices: wrong,
      key_points: kps,
      disclaimer: "51회 기출 DB에 수록된 해설입니다. 최신 약관·법령과 다를 수 있으니 함께 확인하세요.",
      db: {
        subject: item.subject,
        roundLabel: item.roundLabel,
        options: item.o.slice(),
        answerIndex: item.a,
        topic: item.t || ""
      },
      score: score,
      ms: ms || 0
    };
  }

  return {
    VERSION: VERSION,
    LETTER: LETTER,
    THRESH: THRESH,
    cleanQuery: cleanQuery,
    normalize: normalize,
    numbersOf: numbersOf,
    trigrams: trigrams,
    buildIndex: buildIndex,
    scoreQuery: scoreQuery,
    match: match,
    toResult: toResult
  };
});
