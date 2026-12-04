#!/usr/bin/env python3
"""영상설명 자산: 강사 이미지(webp/png) + edge-tts 장문 강의 음성(2분 이상) + JS 텍스트 리터럴."""
import asyncio, json, os
from PIL import Image
import edge_tts
from mutagen.mp3 import MP3

ROOT = "/workspace/tmp/sonhae-exam/dist"
GER = "/workspace/tmp/sonhae-exam/gen_vod"
SRC = "/workspace/downloads/sonhae_20261204/teacher_chalk.png"
OUT_VOD = os.path.join(ROOT, "assets", "vod")
os.makedirs(OUT_VOD, exist_ok=True)

SCRIPTS = json.load(open(os.path.join(GER, "scripts.json")))

# ---------- 강사 이미지 ----------
im = Image.open(SRC).convert("RGB")
tw = 880
th = round(im.size[1] * tw / im.size[0])
sm = im.resize((tw, th), Image.LANCZOS)
webp = os.path.join(ROOT, "assets", "teacher_chalk.webp")
png = os.path.join(ROOT, "assets", "teacher_chalk.png")
sm.save(webp, "WEBP", quality=84, method=6)
sm.save(png, "PNG", optimize=True)
print("teacher webp:", os.path.getsize(webp)//1024, "KB / png:", os.path.getsize(png)//1024, "KB")

VOICE = "ko-KR-SunHiNeural"
RATE = os.environ.get("TTS_RATE", "+0%")

async def gen(name, text):
    path = os.path.join(OUT_VOD, name + ".mp3")
    comm = edge_tts.Communicate(text, VOICE, rate=RATE)
    await comm.save(path)
    return path, MP3(path).info.length

async def main():
    info = {}
    for key, chunks in SCRIPTS.items():
        name = "r1_" + key
        text = " ".join(chunks)
        p, dur = await gen(name, text)
        n = len([c for c in text if not c.isspace()])
        info[key] = {"file": os.path.relpath(p, ROOT), "dur": round(dur, 2),
                     "chars": n, "kb": os.path.getsize(p)//1024, "chunks": len(chunks)}
        print(f"{name}: {dur:6.2f}s  {n}자  {os.path.getsize(p)//1024}KB  chunks={len(chunks)}  rate={RATE}")
    json.dump(info, open(os.path.join(GER, "audio_info.json"), "w"), ensure_ascii=False, indent=1)

    # JS 리터럴
    lines = ["var VOD_TEXT = {"]
    for key, chunks in SCRIPTS.items():
        lines.append('  %s: [' % key)
        for c in chunks:
            lines.append('    "%s",' % c.replace('\\', '\\\\').replace('"', '\\"'))
        lines.append("  ],")
    lines.append("};")
    open(os.path.join(GER, "vod_text.js"), "w").write("\n".join(lines) + "\n")
    print("wrote vod_text.js")

asyncio.run(main())
