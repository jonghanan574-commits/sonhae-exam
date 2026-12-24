#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""암기 드릴 문제은행 생성기
결과: dist/d/ox0..3.json (과목별 OX 1,000문항), dist/d/bl0..3.json (과목별 숫자/용어 빈칸)
"""
import json, os, re, random, hashlib, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extract
from facts_sonhae import SONHAE
from facts_law import LAW
from facts_third import THIRD
from facts_life_a import LIFE_A
from facts_life_b import LIFE_B

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "..", "dist")
OUT = os.path.join(DIST, "d")

SUBJ = [
    ("손해보험", SONHAE),
    ("공통법규", LAW),
    ("제3보험", THIRD),
    ("생명보험", LIFE_A + LIFE_B),
]

NUM = extract.NUM
NUMTOK = re.compile(r"\d[\d,\.]*\s*(?:만원|천만원|억원|원|일|개월|년|%|퍼센트|점|회|명|가지|시간|세|주|차|번|배|개)")

DIGIT_BATCHIM = {"0": True, "1": True, "2": False, "3": True, "4": False,
                 "5": False, "6": True, "7": True, "8": True, "9": False}
JOSA_PAIR = {"이": "가", "가": "이", "을": "를", "를": "을", "은": "는", "는": "은",
             "과": "와", "와": "과", "으로": "로", "로": "으로"}
PRED = re.compile(r"(다|요|한다|된다|않는다|있다|없다|해야|수|것|때|경우)$")


def ends_batchim(s):
    for ch in reversed(s):
        if "가" <= ch <= "힣":
            return (ord(ch) - 0xAC00) % 28 != 0
        if ch == "%":
            return False
        if ch.isdigit():
            return DIGIT_BATCHIM.get(ch, False)
    return False


def ends_rieul(s):
    for ch in reversed(s):
        if "가" <= ch <= "힣":
            return (ord(ch) - 0xAC00) % 28 == 8
        if ch.isdigit():
            return DIGIT_BATCHIM.get(ch, False)
    return False


def is_pred(x):
    return bool(PRED.search(x.strip()))


def fix_josa(prev, rest):
    """값을 치환한 자리 뒤에 붙은 조사를 값에 맞게 고친다."""
    m = re.match(r"^(\s*)(으로|이었다|을|를|이|가|은|는|과|와|로)(\s|$|[,.()])", rest)
    if not m:
        return rest
    j, tail = m.group(2), m.group(3)
    if j in ("이었다",):
        return rest
    want_b = j in ("을", "이", "은", "과", "으로")
    if j in ("로", "으로"):
        want = "로" if ((not ends_batchim(prev)) or ends_rieul(prev)) else "으로"
        j = want
    elif ends_batchim(prev) != want_b:
        j = JOSA_PAIR[j]
    return m.group(1) + j + rest[m.end(2):]


def substitute(st, key, val):
    i = st.find(key)
    if i < 0:
        return None
    return st[:i] + val + fix_josa(val, st[i + len(key):])


def jac(a, b):
    A = set(a[i:i + 2] for i in range(len(a) - 1))
    B = set(b[i:i + 2] for i in range(len(b) - 1))
    if not A or not B:
        return 0.0
    return len(A & B) / len(A | B)


class Bank:
    def __init__(self, name):
        self.name = name
        self.ox = []       # OX items
        self.bl = []       # blank items
        self.seen = {}     # normalized -> answer
        self.gid = 0

    @staticmethod
    def _ox_key(q):
        # 2026-12-25: 대괄호 주제 태그·문장부호·공백을 뺀 '지문 본문'으로 같은 지문을 판정한다.
        core = re.sub(r"^\[[^\]]*\]\s*", "", q)
        return re.sub(r"[\s,·ㆍ.]", "", core)

    def add_ox(self, q, a, e, gid, prio):
        q = re.sub(r"\s+", " ", q).strip()
        if not (10 <= len(q) <= 150):
            return
        k = self._ox_key(q)
        if k in self.seen:
            if self.seen[k] == a:
                return  # 같은 지문·같은 정답 → 은행 내 중복 제거
            # 같은 본문이라도 정답이 다르면 맥락(주제 태그)이 다른 문항이므로 별개로 둔다.
            k = "F:" + re.sub(r"[\s,·ㆍ.]", "", q)
            if k in self.seen:
                return
        # 유사 지문(자카드 0.92 이상) 중복 제거
        for it in self.ox[-400:]:
            if it["a"] == a and jac(re.sub(r"[\s,·ㆍ]", "", q), re.sub(r"[\s,·ㆍ]", "", it["q"])) >= 0.92:
                return
        self.seen[k] = a
        self.ox.append({"q": q, "a": 1 if a else 0, "e": e.strip(), "g": gid, "_p": prio})

    def add_bl(self, q, opts, ai, e, gid, prio):
        q = re.sub(r"\s+", " ", q).strip()
        if q.count("___") != 1:
            return
        if len(set(opts)) != len(opts) or len(opts) != 4:
            return
        k = "B:" + re.sub(r"[\s,·ㆍ]", "", q)
        if k in self.seen:
            return
        self.seen[k] = ai
        self.bl.append({"q": q, "o": opts, "a": ai, "e": e.strip(), "g": gid, "_p": prio})


def gen_from_facts(bank, facts, rnd, nfalse=3):
    for st, keyopts, tip in facts:
        parts = [p.strip() for p in keyopts.split("|")]
        key, wrongs = parts[0], parts[1:]
        n = st.count(key)
        if n != 1:
            raise SystemExit("KEY ERROR(%d): %s :: %s" % (n, key, st))
        bank.gid += 1
        gid = bank.gid
        bank.add_ox(st, 1, tip + " 정답은 O입니다.", gid, 2)
        # 문장 안에서 문법이 깨지는 지문(서술어·절 치환)은 거짓 변형을 만들지 않는다
        if is_pred(key) or any(is_pred(w) for w in wrongs):
            continue
        for w in wrongs[:nfalse]:
            fq = substitute(st, key, w)
            if fq is None:
                continue
            fe = "%s 정답: %s" % (tip, key)
            bank.add_ox(fq, 0, fe, gid, 2)
        # 빈칸(용어/숫자) — 조사까지 옵션에 붙여 문장이 자연스럽게 읽히도록
        i = st.find(key)
        rest = st[i + len(key):]
        m = re.match(r"^(\s*)(으로|을|를|이|가|은|는|과|와|로)(\s|$|[,.()])", rest)
        if m:
            j, tail = m.group(2), m.group(3)
            frame = st[:i] + "___" + rest[len(m.group(1)) + len(m.group(2)):]
            def with_j(v):
                if j in ("로", "으로"):
                    return v + ("로" if (not ends_batchim(v)) or ends_rieul(v) else "으로")
                want_b = j in ("을", "이", "은", "과")
                jj = j if ends_batchim(v) == want_b else JOSA_PAIR[j]
                return v + jj
            opts = [with_j(key)] + [with_j(w) for w in wrongs[:3]]
        else:
            frame = st[:i] + "___" + rest
            opts = [key] + wrongs[:3]
        idx = list(range(len(opts)))
        rnd.shuffle(idx)
        sopts = [opts[k2] for k2 in idx]
        correct = with_j(key) if m else key
        ai = sopts.index(correct)
        bank.add_bl(frame, sopts, ai, tip + " 정답은 '" + correct + "'입니다.", gid, 2)


def num_family(tok):
    t = tok.strip()
    for u in ["만원", "천만원", "억원", "원", "개월", "년", "일", "%", "점", "회", "명", "가지", "시간", "세", "주", "차", "번", "배", "개"]:
        if t.endswith(u):
            return u
    return "기타"


def build_number_pool(alltexts):
    fam = {}
    for t in alltexts:
        for m in NUMTOK.finditer(t):
            tok = m.group(0).strip()
            fam.setdefault(num_family(tok), set()).add(tok)
    return fam


def gen_blanks_from_extracted(bank, items, pool, rnd):
    for it in items:
        if not it["a"]:
            continue
        q = it["q"]
        m = NUMTOK.search(q)
        if not m:
            continue
        tok = m.group(0).strip()
        fam = num_family(tok)
        cands = [x for x in pool.get(fam, set()) if x != tok]
        if len(cands) < 3:
            continue
        # 숫자 크기가 비슷한 순으로, 너무 먼 값보다 근접값 우선
        def val(x):
            d = re.sub(r"[^\d.]", "", x.replace(",", ""))
            try:
                return float(d)
            except Exception:
                return 0.0
        base = val(tok)
        cands.sort(key=lambda x: abs(val(x) - base))
        near = cands[:8]
        pick = near[:3] if len(near) >= 3 else cands[:3]
        bank.gid += 1
        opts = [tok] + pick
        order = list(range(4))
        rnd.shuffle(order)
        sopts = [opts[i] for i in order]
        ai = sopts.index(tok)
        if tok in it["e"]:
            be = it["e"]
        else:
            be = "정답은 " + tok + "입니다. 비슷한 숫자로 바꾼 함정이 단골이니 단위까지 함께 외우세요."
        bank.add_bl(q.replace(tok, "___", 1), sopts, ai, be, bank.gid, 1)


def main():
    ext, _ = extract.build()
    rnd = random.Random(20261207)
    alltexts = [v["q"] for s in ext for v in ext[s].values()]
    pool = build_number_pool(alltexts)
    report = {}
    for si, (name, facts) in enumerate(SUBJ):
        bank = Bank(name)
        gen_from_facts(bank, facts, rnd, 2 if si == 3 else 3)
        cur = len(bank.ox)
        # 기존 문항은행에서 추출한 지문 (큐레이션 뒤에 붙임)
        src = ext.get(si, {}) if si < 3 else {}
        ext_items = [v for v in src.values() if not v.get("conflict")]
        if si == 3:
            life_kw = re.compile(r"생명보험|생사혼합|종신|정기보험|양로|변액|유니버설|연금|해약환급금|책임준비금|계약자적립액|최저보증|특별계정|사망보험금|보험수익자|자살|부활|감액|상속|유족|사망")
            gen_kw = re.compile(r"청약철회|알릴 의무|고지의무|소멸시효|품질보증|납입최고|해지|보험료|보험금|약관|계약자|피보험자|수익자")
            pool3 = [v for s in ext for v in ext[s].values() if not v.get("conflict")]
            pri = [v for v in pool3 if life_kw.search(v["q"])]
            sec = [v for v in pool3 if (not life_kw.search(v["q"])) and gen_kw.search(v["q"])]
            # 참 지문을 먼저 배치해 O/X 균형을 맞춘다
            ext_items = [v for v in pri if v["a"]] + [v for v in sec if v["a"]] \
                        + [v for v in pri if not v["a"]] + [v for v in sec if not v["a"]]
        rnd.shuffle(ext_items)
        BLACK = ("모집을 주된 목적으로 하는지 판단 기준은 보험료의 30%",)
        # 2026-12-25: 생명보험(ox3)은 기출 원문(b1~b6)에 없으므로 타과목 추출 보기를 OX에 넣지 않는다.
        # (생명보험 OX는 자체 생성 문항만 사용. 핵심카드 빈칸은 기존 그대로 둔다.)
        if si != 3:
            for v in ext_items:
                if any(b in v["q"] for b in BLACK):
                    continue
                q = v["q"]
                # 주어도 주제 표시도 없는 조각은 과목명을 붙여 맥락을 준다
                if not q.startswith("[") and not re.search(r"[가-힣]{2,}(은|는|이|가)[\s,.]", q):
                    q = "[" + name + "] " + q
                bank.add_ox(q, v["a"], v.get("r") or v["e"], 100000 + len(bank.ox), 1)
        # 빈칸: 큐레이션 + 기존 숫자 지문
        gen_blanks_from_extracted(bank, [v for v in ext_items if v.get("a")], pool, rnd)
        ox = bank.ox[:1000]
        # true/false 균형 정보
        ntrue = sum(1 for x in ox if x["a"])
        report[name] = dict(ox=len(ox), bl=len(bank.bl), true=ntrue, false=len(ox) - ntrue, curated=cur)
        # 저장
        for x in ox:
            x.pop("_p", None)
        for x in bank.bl:
            x.pop("_p", None)
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, "ox%d.json" % si), "w", encoding="utf-8") as f:
            json.dump(ox, f, ensure_ascii=False, separators=(",", ":"))
        with open(os.path.join(OUT, "bl%d.json" % si), "w", encoding="utf-8") as f:
            json.dump(bank.bl, f, ensure_ascii=False, separators=(",", ":"))
    meta = {"ox": [report[n]["ox"] for n, _ in SUBJ], "bl": [report[n]["bl"] for n, _ in SUBJ]}
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
