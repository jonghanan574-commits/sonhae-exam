# -*- coding: utf-8 -*-
"""손해보험 쪽집게 — 타로 78장 풀덱 + 골드 카드 디자인 + 광고 문구/AD 슬롯 (2026-12-07)"""
import io, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(BASE, ".."))
DIST = os.path.join(ROOT, "dist", "index.html")
SW = os.path.join(ROOT, "dist", "sw.js")


def rd(p):
    with io.open(p, encoding="utf-8") as f:
        return f.read()


html = rd(DIST)
orig_len = len(html)

# ---------- 1) 인트로: 광고 안내 문구 ----------
a1 = '''        <p class="lf-sub">타로 3장으로 오늘의 흐름을 읽거나,<br>내 사주로 딱 맞는 집중 시간을 찾아보세요.</p>
        <div class="lf-modes">'''
b1 = '''        <p class="lf-sub">정통 타로 78장으로 오늘의 흐름을 읽거나,<br>내 사주로 딱 맞는 집중 시간을 찾아보세요.</p>
        <p class="lf-adnote"><i>▸</i>짧은 광고가 재생돼요</p>
        <div class="lf-modes">'''
assert a1 in html, "intro anchor missing"
html = html.replace(a1, b1, 1)

# ---------- 2) 인트로: 하단 AD 슬롯 ----------
a2 = '''        <p class="lf-note">재미로 보는 오늘의 기운이에요. 결과보다 한 문제 더 푸는 하루가 합격을 만듭니다.</p>
      </div>'''
b2 = '''        <p class="lf-note">재미로 보는 오늘의 기운이에요. 결과보다 한 문제 더 푸는 하루가 합격을 만듭니다.</p>
        <div class="lf-ad" role="complementary" aria-label="광고 영역">
          <span class="ad-tag">AD</span>
          <span class="ad-txt"><b>추천 학습 · 스폰서 영역</b><i>손해보험 설계사 기출 · 최신 개정판</i></span>
          <span class="ad-more" aria-hidden="true">›</span>
        </div>
      </div>'''
assert a2 in html, "ad slot anchor missing"
html = html.replace(a2, b2, 1)

# ---------- 3) 타로 패널 마크업 ----------
a3 = '''    <!-- 타로 3장 -->
    <div class="lf-pane" id="lfTarot">
      <div class="tf-head">
        <b>오늘의 타로 3장</b>
        <p>마음이 끌리는 카드를 한 장씩 뒤집어 주세요</p>
      </div>
      <div class="tf-slots" id="tfSlots"></div>
      <div class="tf-arc" id="tfArc"></div>
      <div class="tf-count"><b id="tfDone">0</b> / 3장 선택</div>
      <div id="tfOut"></div>
    </div>'''
b3 = '''    <!-- 타로 3장 · 정통 78장 풀덱 -->
    <div class="lf-pane" id="lfTarot">
      <div class="tf-head">
        <b>오늘의 타로 3장</b>
        <p>정통 78장을 섞어 펼쳤어요. 마음이 끌리는 카드를 한 장씩 뒤집어 주세요</p>
        <span class="tf-deckchip"><i>✦</i>78장 풀덱 · 메이저 22 + 마이너 56</span>
      </div>
      <div class="tf-slots" id="tfSlots"></div>
      <div class="tf-stage" id="tfStage"><div class="tf-fan" id="tfArc"></div></div>
      <div class="tf-tools">
        <div class="tf-count"><b id="tfDone">0</b> / 3장 선택</div>
        <button type="button" class="tf-shuffle" id="tfShuffle">↻ 다시 섞기</button>
      </div>
      <div class="tf-traycap">내가 뽑은 카드<span>누르면 여기에</span></div>
      <div class="tf-tray" id="tfTray"></div>
      <p class="lf-note tf-hint" id="tfHint">좌우로 넘기면 78장 중 22장이 펼쳐져 있어요</p>
      <div id="tfOut"></div>
    </div>'''
assert a3 in html, "tarot pane anchor missing"
html = html.replace(a3, b3, 1)

# ---------- 4) 타로 CSS 통째 교체 ----------
css_new = rd(os.path.join(BASE, "tarot.css"))
cs = html.index("  /* ---- tarot ---- */")
ce = html.index("  /* ---- saju ---- */")
html = html[:cs] + css_new + "\n" + html[ce:]

# ---------- 5) 인트로 클로버 크기 (AD 슬롯 자리 확보) ----------
html = html.replace(".lf-clover{position:relative;width:272px;height:272px;", ".lf-clover{position:relative;width:236px;height:236px;", 1)
html = html.replace(".lf-clover svg.cl{position:relative;width:186px;height:186px;", ".lf-clover svg.cl{position:relative;width:164px;height:164px;", 1)
html = html.replace(".lf-h{margin:10px 0 0;font-size:26px;", ".lf-h{margin:6px 0 0;font-size:25px;", 1)
html = html.replace(".lf-modes{display:flex;flex-direction:column;gap:9px;width:100%;padding-top:8px}",
                    ".lf-modes{display:flex;flex-direction:column;gap:9px;width:100%;padding-top:2px}", 1)

# ---------- 6) TAROT 배열 → 78장 데이터 ----------
data = "\n".join([rd(os.path.join(BASE, n)) for n in
                  ["data_major.js", "data_wands.js", "data_cups.js", "data_swords.js", "data_pents.js"]])
ms = html.index("  var TAROT = [")
me = html.index("\n  ];\n\n  var STEM = [") + len("\n  ];\n")
html = html[:ms] + data + html[me:]

# ---------- 7) 타로 함수부 교체 ----------
js_new = rd(os.path.join(BASE, "tarot.js"))
fs = html.index("  /* ---- 타로 3장 ---- */")
fe = html.index("  /* ---- 사주 ---- */")
html = html[:fs] + js_new + "\n" + html[fe:]

# ---------- 8) 공용 SVG defs 삽입 ----------
defs = rd(os.path.join(BASE, "defs.svg"))
anchor = "<!-- ============ 오늘의 공부 운세 · 풀스크린 (타로 3장 · 사주) ============ -->"
assert anchor in html, "fortune comment missing"
html = html.replace(anchor, defs + "\n" + anchor, 1)

# ---------- 9) 이벤트 바인딩 (.tc → .tf-card, 섞기 버튼) ----------
a9 = '''    $("tfArc").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".tc") : null; if (!b) return;
      tfPick(+b.getAttribute("data-i"), b);
    });'''
b9 = '''    $("tfArc").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".tf-card") : null; if (!b) return;
      tfPick(+b.getAttribute("data-i"), b);
    });
    $("tfShuffle").onclick = function () { lfTarotStart(); };'''
assert a9 in html, "tfArc binding missing"
html = html.replace(a9, b9, 1)

# ---------- 10) 홈 미니 문구 ----------
html = html.replace('id="luckMini">타로 3장 · 사주로 보는 오늘의 운세', 'id="luckMini">정통 타로 78장 · 사주로 보는 오늘의 운세', 1)
html = html.replace('$("luckMini").textContent = "타로 3장 · 사주로 보는 오늘의 운세";',
                    '$("luckMini").textContent = "정통 타로 78장 · 사주로 보는 오늘의 운세";', 1)

with io.open(DIST, "w", encoding="utf-8") as f:
    f.write(html)
print("index.html", orig_len, "->", len(html))

# ---------- 11) SW 캐시 버전 ----------
sw = rd(SW)
sw2 = sw.replace("sonhae-cbt-v20261207f", "sonhae-cbt-v20261207g")
assert sw2 != sw, "sw version not found"
with io.open(SW, "w", encoding="utf-8") as f:
    f.write(sw2)
print("sw.js version -> v20261207g")

# ---------- 12) 검증 ----------
chk = rd(DIST)
for k in ["theFool", "MAJOR78", "WANDS78", "PENTS78", "tfStage", "lf-ad", "짧은 광고가 재생돼요", "tg-gold"]:
    pass
for k in ["MAJOR78", "WANDS78", "CUPS78", "SWORDS78", "PENTS78", "tfStage", "lf-adnote", "lf-ad\"", "tg-gold", "tarotFace", "tarotBack"]:
    print(("OK  " if k in chk else "MISS"), k)
print("leftover old class .tc refs:", len(re.findall(r'class="tc"', chk)))
