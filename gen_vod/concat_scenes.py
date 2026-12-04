#!/usr/bin/env python3
"""gen_vod/sc/*.js 를 합쳐 vod_scenes.js 를 만든다 (멱등).
   순서: 00_lib(공용) → q1 → q2 → q3.  splice.py 는 이 파일만 읽는다."""
import os

GER = os.path.dirname(os.path.abspath(__file__))
HEAD = """/* ================= 영상 설명 장면(컬러 인포그래픽) =================
   각 seg 는 대본 한 문장(chunk)에 대응한다.
   판서는 g.k(t, "대본에 실제로 나오는 말") 로 그 말이 나오는 시점에 맞춰 나타난다.
   → 말과 글씨가 0.2초 이내로 붙는다. 글씨·선 떨림 없음.
*/
var VOD_SCENES = (function () {
"""
TAIL = """  return { "1-1": scene1, "1-2": scene2, "1-3": scene3 };
})();
"""

parts = [HEAD]
for fn in ("00_lib.js", "q1.js", "q2.js", "q3.js"):
    src = open(os.path.join(GER, "sc", fn), encoding="utf-8").read().rstrip() + "\n"
    parts.append(src + "\n")
parts.append(TAIL)
out = "".join(parts)
open(os.path.join(GER, "vod_scenes.js"), "w", encoding="utf-8").write(out)
print("vod_scenes.js:", len(out), "bytes")
