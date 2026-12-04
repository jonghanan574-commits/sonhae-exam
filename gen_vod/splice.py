#!/usr/bin/env python3
"""dist/index.html 에 영상설명 CSS/HTML/JS 를 삽입(멱등). v2/build.py는 건드리지 않는다."""
import re, os

DIST = "/workspace/tmp/sonhae-exam/dist"
GER = "/workspace/tmp/sonhae-exam/gen_vod"
HTML = os.path.join(DIST, "index.html")

src = open(HTML, encoding="utf-8").read()
css = open(os.path.join(GER, "vod.css"), encoding="utf-8").read()
html = open(os.path.join(GER, "vod.html"), encoding="utf-8").read()
text_js = open(os.path.join(GER, "vod_text.js"), encoding="utf-8").read()
align_js = open(os.path.join(GER, "vod_align.js"), encoding="utf-8").read()
anchor_js = open(os.path.join(GER, "vod_anchor.js"), encoding="utf-8").read()
scenes_js = open(os.path.join(GER, "vod_scenes.js"), encoding="utf-8").read()
vod_js = open(os.path.join(GER, "vod.js"), encoding="utf-8").read()

# --- 0) 백업(최초 1회) ---
bak = os.path.join(DIST, ".bak_index_before_vod_20261204.html")
if not os.path.exists(bak):
    open(bak, "w", encoding="utf-8").write(src)

# --- 1) 기존 삽입분 제거(멱등) ---
src = re.sub(r"\n  /\* =+ 영상 설명 \([^)]*VOD[^)]*\) =+ \*/.*?(?=\n</style>)", "", src, flags=re.S)
src = re.sub(r"\n<!-- =+ 영상 설명[^>]*-->.*?(?=<!-- =+ MODAL =+ -->)", "\n", src, flags=re.S)
src = re.sub(r"\n<!-- ================= VOD JS ================= -->.*?(?=\n</body>)", "", src, flags=re.S)

# --- 2) 버튼 교체 ---
src = re.sub(
    r"""h \+= '<button type="button" class="act-b" data-call="'\+i\+'">📞 통화 설명</button>';""",
    """h += '<button type="button" class="act-b vod-b" data-vod="'+i+'" data-r="'+cur+'">🎬 영상 설명<i>NEW</i></button>';""",
    src)
src = re.sub(
    r"""h \+= '<button type="button" class="act-b vod-b" data-vod="'\+i\+'" data-r="'\+cur\+'">🎬 영상 설명<i>NEW</i></button>';""",
    """h += '<button type="button" class="act-b vod-b" data-vod="'+i+'" data-r="'+cur+'">🎬 영상 설명<i>NEW</i></button>';""",
    src)

# --- 3) CSS ---
src = src.replace("\n</style>", "\n" + css + "\n</style>", 1)

# --- 4) HTML ---
src = src.replace('<!-- ============ MODAL ============ -->',
                  html + '\n<!-- ============ MODAL ============ -->', 1)

# --- 5) JS ---
block = ('\n<!-- ================= VOD JS ================= -->\n<script>\n'
         + text_js + "\n" + align_js + "\n" + anchor_js + "\n" + scenes_js + "\n" + vod_js + "\n</script>")
src = src.replace("\n</body>", block + "\n</body>", 1)

open(HTML, "w", encoding="utf-8").write(src)
print("index.html:", len(src), "bytes")
print("vod-b count:", src.count('act-b vod-b'), "| data-call left:", src.count('data-call='))
