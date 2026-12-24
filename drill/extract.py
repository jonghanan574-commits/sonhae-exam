#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""쪽집게 기존 2,550문항(b1~b6.json)에서 OX 지문과 숫자 빈칸 소재를 추출한다.
   - 부정형(틀린 것) 문항: 정답 보기 = 거짓, 나머지 보기 = 참
   - 긍정형(옳은 것) 문항: 정답 보기 = 참, 나머지 보기 = 거짓
   - '가장 적절' 같은 모호한 문항은 제외

2026-12-25 해설 재작성
   - 예전에는 참 보기에 문항 전체의 함정 코멘트(c)를, 거짓 보기에 다른 보기(정답 보기) 문장을
     그대로 붙여 지문과 해설이 다른 문제가 됐다(4,000문항 중 불일치 743건).
   - 이제 보기마다 그 보기 자체에 맞는 해설을 만든다.
       * '옳은 것' 문항의 정답 보기(참): 원문 정답 해설 e를 먼저 쓴다(is_true 분기 수정).
       * '틀린 것' 문항의 참 보기: 지문을 그대로 확인하고, 원문 e에서 이 지문과 겹치는
         일반 설명이 있으면 덧붙인다.
       * '틀린 것' 문항의 정답 보기(거짓): 원문 e(그 보기의 해설)를 그대로 쓴다.
       * '옳은 것' 문항의 오답 보기(거짓): 틀린 지문임을 밝히고, 같은 문항의 정답 해설 e가
         지문과 겹치면 그것을, 안 겹치면 기출 전체에서 같은 내용을 바르게 말한 보기를 찾아
         '올바른 내용'으로 제시한다.
"""
import json, glob, re, os, collections
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "..", "dist")

NUM = re.compile(r"\d[\d,\.]*\s*(?:일|개월|년|%|퍼센트|원|점|회|명|가지|시간|세|주|차|번|배|만원|천만원|억원|개)|(?:한|두|세|네|다섯|열)\s*(?:가지|명|회|번)")

# 맥락(앞의 [주제])이 지문만으로 구분되지 않는 보기의 제목을 명확히 고쳐 쓴다.
# key = (회차, 문항번호, 보기 인덱스 0-기준)
Q_OVERRIDES = {
    (5, 6, 2): "[연금소득이 연간 1,500만 원 이하일 경우] 기타소득세 15%가 부과된다",
    (25, 13, 2): "[연금수령금액이 연간 1,500만 원을 초과할 경우] 기타소득세 15%가 부과된다",
    (25, 16, 1): "[해외이주로 연금저축을 해지할 경우] 기타소득세 15%가 부과된다",
    (18, 6, 1): "[연금저축을 55세 이전에 해지할 경우] 기타소득세 15%가 부과된다",
}


def polarity(stem):
    s = stem
    if re.search(r"틀린|옳지\s*않은|아닌|잘못|적절하지\s*않은|옳지\s*못한", s):
        return "neg"
    if re.search(r"가장\s*적절|가장\s*알맞", s):
        return "other"
    if re.search(r"옳은|맞는|바른|적절한\s*것", s):
        return "pos"
    return "other"


def sent_like(o):
    o = o.strip()
    if len(o) < 14:
        return False
    if len(o) > 150:
        return False
    if re.search(r"(다|음|함|됨|임|이다|한다|된다|아니다|있다|없다)\.?$", o):
        return True
    if len(o) >= 30 and re.search(r"(때|것|경우|경우이다)\.?$", o):
        return True
    return False


def load_questions():
    qs = []
    for f in sorted(glob.glob(os.path.join(DIST, "b*.json"))):
        for r in json.load(open(f, encoding="utf-8")):
            for q in r["questions"]:
                q = dict(q)
                q["round"] = r["round"]
                qs.append(q)
    return qs


def clean(t):
    t = re.sub(r"\s+", " ", t).strip()
    return t


SUBJ_PARTICLE = re.compile(r"[가-힣]{2,}(은|는|이|가)\s")


def topic_of(stem):
    t = re.sub(r"^(다음\s*중|다음|아래\s*중|아래|중|밑줄\s*친)\s*", "", stem)
    t = re.split(r"(에\s*대한|에\s*관한|에\s*대해|에\s*관해|관한|관해|대한|관련|으로|에서|경우|때문|차이점|차이|설명|내용|서술|특징|기준)", t)[0]
    for _ in range(2):
        t = re.sub(r"\s*(은|는|이|가|의|을|를|과|와|에|도|로|으로)\s*$", "", t.strip())
    t = t.strip(" ?,.·\"'")
    if re.search(r"(씨|,|것|경우|때문)", t):
        return ""
    if re.match(r"^\d", t):
        return ""
    if len(t) > 16:
        cut = t[:16]
        if " " in cut:
            cut = cut[:cut.rfind(" ")]
        t = cut.strip()
    if len(t) < 3:
        return ""
    return t


def with_topic(qstem, txt):
    """주어가 드러나지 않는 조각 지문은 문항 주제를 [ ]로 붙여 뜻이 통하게 만든다."""
    if SUBJ_PARTICLE.search(txt[:16]):
        return txt
    tp = topic_of(qstem)
    if not tp:
        return txt
    return "[" + tp + "] " + txt


def trim_tip(t, n=150):
    t = clean(t)
    # 문장 단위로 자르되 n자를 넘지 않게
    if len(t) <= n:
        return t
    cut = t[:n]
    p = max(cut.rfind(". "), cut.rfind("다. "), cut.rfind("요. "))
    if p > 40:
        return cut[: p + 1]
    return cut.rstrip() + "…"


# ---------------------------------------------------------------------------
# 해설 재작성 도우미 (2026-12-25)
# ---------------------------------------------------------------------------
GEN_PHRASES = ("옳은 지문입니다.", "옳지 않은 지문입니다.", "이 문항의 정답 지문은", "입니다.", "정답은 O입니다.")
ANS_PREFIX = [
    re.compile(r"^정답\s*[①②③④]\s*입니다\.\s*"),
    re.compile(r"^정답\s*[①②③④]\s*'[^']*'\s*(?:는|은|가)?\s*(?:틀린|옳은|맞는)\s*설명입니다\.\s*"),
    re.compile(r"^정답\s*[①②③④]\s*가?\s*(?:틀린|옳은|맞는)\s*설명입니다\.\s*"),
    re.compile(r"^정답\s*[①②③④]\s*"),
]
ORPHAN_RE = re.compile(r"^(?:있습니다|없습니다|아닙니다|맞습니다|옳습니다|틀립니다|그렇습니다|가능합니다|불가능합니다|해당합니다|아니합니다)\.\s*")


def _bg(s):
    s = re.sub(r"\[[^\]]*\]", " ", s or "")
    for g in GEN_PHRASES:
        s = s.replace(g, " ")
    s = re.sub(r"[^가-힣A-Za-z0-9%]", "", s)
    return set(s[i:i + 2] for i in range(len(s) - 1))


def _cov(q, e):
    a = _bg(q)
    return len(a & _bg(e)) / max(1, len(a))


def clean_ans_e(s):
    """원문 정답 해설 e에서 '정답 ③ …입니다.' 같은 문항 번호 안내를 걷어낸다."""
    s = re.sub(r"\s+", " ", s or "").strip()
    for p in ANS_PREFIX:
        m = p.match(s)
        if m:
            s = s[m.end():].strip()
            break
    return ORPHAN_RE.sub("", s).strip()


def clean_neg_true_e(s):
    """'틀린 것' 문항의 참 보기용 — 정답 보기(거짓)를 가리키는 첫 문장과 짧은 교정문을 걷어낸다."""
    s = re.sub(r"\s+", " ", s or "").strip()
    had = False
    for p in ANS_PREFIX:
        m = p.match(s)
        if m:
            s = s[m.end():].strip()
            had = True
            break
    if had:
        m = re.match(r"^(.{2,34}?[.!?])\s*", s)
        if m and len(m.group(1)) <= 34:
            s = s[m.end():].strip()
    return ORPHAN_RE.sub("", s).strip()


def _sent(t):
    t = t.strip()
    return t if t.endswith((".", "?", "!")) else t + "."


def _has_batchim(s):
    """따옴표로 인용한 지문에 붙일 조사(은/는)를 고르기 위해 끝 글자의 받침을 본다."""
    for ch in reversed(s.rstrip(" .?!”’\"'")):
        if "가" <= ch <= "힣":
            return (ord(ch) - 0xAC00) % 28 != 0
        if ch.isdigit():
            return ch in "013678"
        if ch == "%":
            return False
        if ch.isalpha():
            return False
    return False


def _quoted_subj(t):
    """‘지문’는/은 — 받침에 맞는 조사를 붙여 돌려준다."""
    return "‘" + t + ("’은" if _has_batchim(t) else "’는")


def _trim(t, n):
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) <= n:
        return t
    cut = t[:n]
    p = max(cut.rfind(". "), cut.rfind("다. "), cut.rfind("요. "))
    if p > 40:
        return cut[:p + 1]
    return cut.rstrip() + "…"


def build_fact_index(qs):
    """원문 기출의 '참인 보기' 문장 코퍼스와 2-gram 색인."""
    facts, seen = [], set()
    for q in qs:
        pol = polarity(q["q"])
        if pol == "other":
            continue
        for i, o in enumerate(q["o"]):
            ok = (i == q["a"]) if pol == "pos" else (i != q["a"])
            if not ok:
                continue
            t = clean(o)
            if len(re.sub(r"[^가-힣A-Za-z0-9%]", "", re.sub(r"\[[^\]]*\]", " ", t))) < 12:
                continue
            if t in seen:
                continue
            seen.add(t)
            facts.append(t)
    fb = [_bg(t) for t in facts]
    idx = collections.defaultdict(list)
    for i, b in enumerate(fb):
        for g in b:
            idx[g].append(i)
    return facts, fb, idx


def best_truth(q, ans_opt, fact_idx, dice_min=0.55):
    """거짓 지문을 바르게 고쳐 말한 문장을 찾는다(같은 문항 정답 보기 + 기출 전체의 참 보기)."""
    facts, fb, idx = fact_idx
    qn = _bg(q)
    if not qn:
        return None
    cnt = collections.Counter()
    for g in qn:
        for i in idx.get(g, ()):
            cnt[i] += 1
    best = None
    for i, inter in cnt.items():
        b = fb[i]
        if inter < 5:
            continue
        d = 2 * inter / (len(qn) + len(b))
        if best is None or d > best[0]:
            best = (d, facts[i])
    ab = _bg(ans_opt)
    if len(ab) >= 8:
        inter = len(qn & ab)
        if inter >= 5:
            d = 2 * inter / (len(qn) + len(ab))
            if best is None or d > best[0]:
                best = (d, re.sub(r"\s+", " ", ans_opt).strip())
    if not best or best[0] < dice_min:
        return None
    t = best[1]
    if _cov(q, t) >= 0.98:          # 사실상 같은 문장 → 교정으로 부적합
        return None
    if re.search(r"\s[–—-]\s", t):   # '외래성 – …' 같은 라벨 조각 제외
        return None
    return best


def explain(q, i, pol, is_true, txt, fact_idx):
    """보기 하나에 정확히 맞는 해설을 만든다."""
    ce = clean_ans_e(q.get("e", ""))
    cc = clean(q.get("c", ""))
    ans = clean(q["o"][q["a"]]).rstrip(".")
    if is_true:
        if pol == "pos" and i == q["a"]:
            # '옳은 것' 문항의 정답 보기 → is_true 분기에서도 문항 함정 코멘트(c)가 아니라
            # 그 보기 자체를 설명하는 원문 해설(e)을 먼저 쓴다.
            if len(ce) >= 12 and _cov(txt, ce) >= 0.20:
                return "옳은 지문입니다. " + _trim(ce, 150)
            return "옳은 지문입니다. " + _sent(txt) + ((" " + _trim(ce, 120)) if len(ce) >= 12 else "")
        # '틀린 것' 문항의 참 보기
        ce2 = clean_neg_true_e(q.get("e", ""))
        base = "옳은 지문입니다. " + _sent(txt)
        if len(ce2) >= 12 and _cov(txt, ce2) >= 0.20:
            return base + " " + _trim(ce2, 130)
        if _cov(txt, cc) >= 0.20:
            return base + " " + _trim(cc, 130)
        return base
    if i == q["a"]:
        # '틀린 것' 문항의 정답 보기(거짓) — 원문 해설 e가 바로 이 보기의 해설이다.
        return "옳지 않은 지문입니다. " + _quoted_subj(txt) + " 틀린 설명입니다. " + _trim(ce, 130)
    # '옳은 것' 문항의 오답 보기(거짓)
    head = "옳지 않은 지문입니다. " + _quoted_subj(txt) + " 틀린 설명입니다."
    if len(ce) >= 12 and _cov(txt, ce) >= 0.20:
        return head + " " + _trim(ce, 140)
    bt = best_truth(txt, ans, fact_idx)
    if bt:
        return head + " 올바른 내용은 ‘" + bt[1].rstrip(".") + "’입니다."
    tail = " 기출 원문의 정답 보기는 ‘" + ans + "’입니다."
    if len(ce) >= 12:
        tail += " " + _trim(ce, 110)
    return head + tail


def build():
    qs = load_questions()
    fact_idx = build_fact_index(qs)
    # subject: 0 손해, 1 공통, 2 제3
    out = defaultdict(dict)  # subj -> norm -> item
    for q in qs:
        pol = polarity(q["q"])
        if pol == "other":
            continue
        for i, o in enumerate(q["o"]):
            if not sent_like(o):
                continue
            txt = clean(o)
            txt = with_topic(q["q"], txt)
            ov = Q_OVERRIDES.get((q["round"], q["n"], i))
            if ov:
                txt = ov
            if re.match(r"^(이|그|위|해당|다음|이는|이것|저것|前者)", txt):
                continue
            is_true = (i == q["a"]) if pol == "pos" else (i != q["a"])
            key = re.sub(r"\s+", "", txt)
            a = 1 if is_true else 0
            if key in out[q["s"]]:
                prev = out[q["s"]][key]
                if prev["a"] != a:
                    prev["conflict"] = True
                continue
            r = explain(q, i, pol, is_true, txt, fact_idx)
            item = {
                "q": txt,
                "a": a,
                "e": trim_tip(q.get("e", "")),
                "r": re.sub(r"\s+", " ", r).strip(),
                "src": "%d회 %d번" % (q["round"], q["n"]),
            }
            out[q["s"]][key] = item
    return out, qs


if __name__ == "__main__":
    out, qs = build()
    for s in sorted(out):
        items = list(out[s].values())
        conflict = sum(1 for it in items if it.get("conflict"))
        t = sum(1 for it in items if it["a"])
        print("subj", s, "unique", len(items), "true", t, "false", len(items) - t, "conflict", conflict)
