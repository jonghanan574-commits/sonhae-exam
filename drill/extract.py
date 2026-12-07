#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""쪽집게 기존 2,550문항(b1~b6.json)에서 OX 지문과 숫자 빈칸 소재를 추출한다.
   - 부정형(틀린 것) 문항: 정답 보기 = 거짓, 나머지 보기 = 참
   - 긍정형(옳은 것) 문항: 정답 보기 = 참, 나머지 보기 = 거짓
   - '가장 적절' 같은 모호한 문항은 제외
"""
import json, glob, re, os
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "..", "dist")

NUM = re.compile(r"\d[\d,\.]*\s*(?:일|개월|년|%|퍼센트|원|점|회|명|가지|시간|세|주|차|번|배|만원|천만원|억원|개)|(?:한|두|세|네|다섯|열)\s*(?:가지|명|회|번)")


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


def build():
    qs = load_questions()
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
            if re.match(r"^(이|그|위|해당|다음|이는|이것|저것|前者)", txt):
                continue
            is_true = (i == q["a"]) if pol == "pos" else (i != q["a"])
            key = re.sub(r"\s+", "", txt)
            ans_opt = clean(q["o"][q["a"]])
            if is_true:
                r = "옳은 지문입니다. " + trim_tip(q.get("c") or q.get("e", ""), 120)
            elif i == q["a"]:
                r = trim_tip(q.get("e", ""), 150)
            else:
                r = "옳지 않은 지문입니다. 이 문항의 정답 지문은 '" + ans_opt + "'입니다."
            item = {
                "q": txt,
                "a": 1 if is_true else 0,
                "e": trim_tip(q.get("e", "")),
                "r": re.sub(r"\s+", " ", r).strip(),
                "src": "%d회 %d번" % (q["round"], q["n"]),
            }
            if key in out[q["s"]]:
                prev = out[q["s"]][key]
                if prev["a"] != item["a"]:
                    prev["conflict"] = True
                continue
            out[q["s"]][key] = item
    return out, qs


if __name__ == "__main__":
    out, qs = build()
    for s in sorted(out):
        items = list(out[s].values())
        conflict = sum(1 for it in items if it.get("conflict"))
        t = sum(1 for it in items if it["a"])
        print("subj", s, "unique", len(items), "true", t, "false", len(items) - t, "conflict", conflict)
