#!/usr/bin/env python3
"""영상설명 음성 재생성 + 문장별 실제 발화 시각(WordBoundary) 추출.

edge-tts 스트리밍에서 WordBoundary(단어 시작 offset/길이, 100ns 단위)를 모아
scripts.json 의 각 문장(chunk)이 실제로 말해지는 시작·종료 시각과 단어 앵커를 계산한다.
결과: dist/assets/vod/r1_q1~3_v4.mp3 + gen_vod/align.json + gen_vod/vod_align.js

★ 발음 규칙(2026-12-04 확정, 앞으로 모든 영상 공통)
   TTS 에는 '실제로 들리는 한국어 발음'으로 바꿔서 보낸다.  예) ~게요 → ~께요
   화면 자막·칠판 글씨는 표준 맞춤법(~게요) 그대로 둔다.
   PRON 규칙은 글자 수를 바꾸지 않으므로(1:1 치환) 단어 경계 시각이 자막 글자 위치에
   그대로 대응한다. 자막 쪽 정규화(vod_anchor.js norm)도 같은 규칙을 먼저 적용한다.

사용: python3 tts_align.py [q1 q2 q3]   (인자 없으면 전부, 같은 대본·같은 설정이면 캐시 재사용)
"""
import asyncio, hashlib, json, os, re, sys
import edge_tts
from mutagen.mp3 import MP3

ROOT = "/workspace/tmp/sonhae-exam/dist"
GER = "/workspace/tmp/sonhae-exam/gen_vod"
OUT_VOD = os.path.join(ROOT, "assets", "vod")
os.makedirs(OUT_VOD, exist_ok=True)

VER = os.environ.get("TTS_VER", "v4")
SCRIPTS = json.load(open(os.path.join(GER, "scripts.json"), encoding="utf-8"))
VOICE = os.environ.get("TTS_VOICE", "ko-KR-HyunsuMultilingualNeural")
RATE = os.environ.get("TTS_RATE", "+11%")
PITCH = os.environ.get("TTS_PITCH", "+0Hz")
TICK = 1e7  # 100ns -> sec
KEYS = sys.argv[1:] or list(SCRIPTS.keys())
CACHE = os.path.join(GER, "tts_cache.json")

# 발음 규칙 — 실제 구어로 들리는 대로 (글자 수가 같아야 자막 정렬이 유지된다)
PRON = [
    ("게요", "께요"),      # 볼게요 → 볼께요 (된소리)
]


def pron(s):
    for a, b in PRON:
        assert len(a) == len(b)
        s = s.replace(a, b)
    return s


def norm(s):
    return re.sub(r"[^0-9A-Za-z가-힣]", "", s)


async def synth(key, chunks):
    text = " ".join(pron(c) for c in chunks)
    comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, boundary="WordBoundary")
    path = os.path.join(OUT_VOD, "r1_" + key + "_" + VER + ".mp3")
    bounds = []
    with open(path, "wb") as f:
        async for c in comm.stream():
            if c["type"] == "audio":
                f.write(c["data"])
            elif c["type"] == "WordBoundary":
                bounds.append([c["offset"] / TICK, (c["offset"] + c["duration"]) / TICK, c["text"]])
    return path, bounds


def build(chunks, bounds, dur):
    """정규화 문자열 순서 매칭으로 단어 경계 -> (문장, 시각) 매핑.
       정규화는 pron() 을 먼저 적용한 뒤 글자만 남긴다(자막과 같은 규칙)."""
    big, cstart = [], []
    for ch in chunks:
        cstart.append(sum(len(x) for x in big))
        big.append(norm(pron(ch)))
    big = "".join(big)
    spans = [(cstart[i], cstart[i] + len(norm(pron(ch)))) for i, ch in enumerate(chunks)]

    pos, matched, words = 0, 0, []
    for t0, t1, txt in bounds:
        nb = norm(txt)
        if not nb:
            continue
        idx = big.find(nb, pos)
        if idx < 0:
            idx = big.find(nb, max(0, pos - 12))
            if idx < 0:
                continue
        words.append((t0, t1, idx, idx + len(nb)))
        matched += len(nb)
        pos = idx + len(nb)

    out = []
    for i, (cs, ce) in enumerate(spans):
        ws = [w for w in words if w[2] >= cs and w[3] <= ce + 1]
        if not ws:
            ws = [w for w in words if cs <= w[2] < ce + 1]
        if ws:
            s, e = ws[0][0], ws[-1][1]
        else:
            s = e = (dur * cs / max(1, len(big)))
        out.append({"i": i, "s": round(s, 3), "e": round(e, 3), "chars": len(norm(pron(chunks[i]))),
                    "w": [[round(w[0], 3), round(w[1], 3), max(1, w[3] - cs)] for w in ws]})
    for i in range(len(out) - 1):
        nxt = out[i + 1]["s"]
        out[i]["e_cap"] = round(max(out[i]["e"], nxt - 0.01), 3)
    out[-1]["e_cap"] = round(dur, 3)
    return out, matched, len(big)


async def main():
    info, A = {}, {}
    cache = json.load(open(CACHE, encoding="utf-8")) if os.path.exists(CACHE) else {}
    prev = json.load(open(os.path.join(GER, "align.json"), encoding="utf-8")) if os.path.exists(os.path.join(GER, "align.json")) else {}
    for key, chunks in SCRIPTS.items():
        path = os.path.join(OUT_VOD, "r1_" + key + "_" + VER + ".mp3")
        spoken = " ".join(pron(c) for c in chunks)
        sha = hashlib.sha1((VOICE + RATE + PITCH + spoken).encode()).hexdigest()[:16]
        cached = cache.get(key)
        if key not in KEYS and cached and cached.get("sha") == sha and os.path.exists(path) and os.path.getsize(path) > 10000:
            bounds = cached["bounds"]
            print(f"{key}: cached bounds ({len(bounds)})")
        elif key not in KEYS and cached and cached.get("sha") == sha:
            bounds = cached["bounds"]
        elif key not in KEYS and key in prev and os.path.exists(path):
            A[key] = prev[key]
            print(f"{key}: kept previous align (dur {prev[key]['dur']})")
            continue
        else:
            path, bounds = await synth(key, chunks)
            cache[key] = {"voice": VOICE, "rate": RATE, "pitch": PITCH, "sha": sha, "bounds": bounds}
            json.dump(cache, open(CACHE, "w"), ensure_ascii=False)
            print(f"{key}: synthesized ({VER})")
        dur = MP3(path).info.length
        al, matched, total = build(chunks, bounds, dur)
        A[key] = {"dur": round(dur, 3), "chunks": al}
        info[key] = {"file": os.path.relpath(path, ROOT), "dur": round(dur, 2),
                     "chars": sum(1 for c in " ".join(chunks) if not c.isspace()),
                     "kb": os.path.getsize(path) // 1024, "chunks": len(chunks),
                     "words": len(bounds), "ver": VER, "pron": len(PRON)}
        print(f"\n{key}: dur={dur:7.2f}s chunks={len(chunks)} words={len(bounds)} "
              f"match={matched}/{total}자 ({100*matched/max(1,total):.1f}%)")
        for c in (0, 1, 5, len(chunks) - 1):
            print(f"   [{c}] {al[c]['s']:7.2f}~{al[c]['e']:7.2f} (cap→{al[c]['e_cap']:7.2f}) "
                  f"w={len(al[c]['w'])}  {chunks[c][:34]}")
    json.dump(info, open(os.path.join(GER, "audio_info.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(A, open(os.path.join(GER, "align.json"), "w"), ensure_ascii=False, indent=0)

    js = ["var VOD_ALIGN = {"]
    for key, v in A.items():
        js.append('  %s: { dur: %s, chunks: [' % (key, v["dur"]))
        for c in v["chunks"]:
            ws = ",".join("[%s,%s,%d]" % (w[0], w[1], w[2]) for w in c["w"])
            js.append('    { s:%s, e:%s, c:%s, w:[%s] },' % (c["s"], c["e"], c["e_cap"], ws))
        js.append("  ] },")
    js.append("};")
    open(os.path.join(GER, "vod_align.js"), "w", encoding="utf-8").write("\n".join(js) + "\n")
    print("\nwrote vod_align.js", os.path.getsize(os.path.join(GER, "vod_align.js")), "bytes")


asyncio.run(main())
