/* ================= 🎬 영상 설명 · 컬러 애니메이션 강의 플레이어 (1회 1~3번) =================
   v20261204h — 흰 바탕의 모던 컬러 인포그래픽.
   · 글씨 떨림 없음(한 번에 페이드 + 살짝 떠오름), 선은 반듯한 직선·라운드.
   · 색·그라데이션·그림자로 그린 자동차·건물과 실제 충돌·화재·붕괴 애니메이션.
   · 효과음은 전부 사인/트라이앵글 신스(노이즈 0): 스와이프·임팩트·차임·팝.
*/
(function () {
  "use strict";
  var FONT = "Pretendard,'Noto Sans KR',-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sub(p, a, b) { return clamp((p - a) / ((b - a) || 1e-6), 0, 1); }
  function ease(p) { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); }
  function easeOut(p) { p = clamp(p, 0, 1); return 1 - Math.pow(1 - p, 3); }
  function sylc(s) { var n = 0, i; for (i = 0; i < s.length; i++) { if (!/\s/.test(s.charAt(i))) n++; } return n; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ============ 캔버스 보드 (px 좌표) ============ */
  function Board(ctx, W, H) {
    var o = {
      ctx: ctx, W: W, H: H, _s: 1, _k: 0, _mk: 0, _cues: [],
      _lookup: null, _t0: 0, _t1: 1,
      scale: clamp(H / (W * 1.06), 1.10, 1.34)
    };
    o.X = function (f) { return f * W; };
    o.Y = function (f) { return f * H; };
    o.seed = function () { o._k++; return (o._s * 7919 + o._k * 104729 + 13) % 2147483647; };

    /* 그 구절이 말해지는 시각보다 0.28초 미리 뜨기 → 말이 나오는 순간 글씨가 함께 보인다 */
    o.k = function (t, phrase, fb, alt, occ) {
      var t0 = null;
      if (phrase && o._lookup) t0 = o._lookup(phrase, occ);
      if (t0 == null && alt && o._lookup) t0 = o._lookup(alt, occ);
      if (t0 == null) {
        var f = (fb == null ? 0.04 : fb);
        t0 = o._t0 + f * Math.max(0.5, o._t1 - o._t0);
      } else {
        t0 = t0 - 0.28;
      }
      if (t0 < o._t0 - 0.12) t0 = o._t0 - 0.12;
      return { a: clamp((t - t0) / 0.16, 0, 1), p: clamp((t - t0) / 0.28, 0, 1), t0: t0 };
    };
    o.kAt = function (t, t0) { return { a: clamp((t - t0) / 0.16, 0, 1), p: clamp((t - t0) / 0.28, 0, 1), t0: t0 }; };
    o.mark = function () { o._mk = 1; };
    o.cue = function (t, t0, name) { if (t >= t0 && t < t0 + 0.22) o._cues.push([name, t0]); };

    /* 그라데이션 */
    o.grad = function (x0, y0, x1, y1, stops) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
      return g;
    };
    o.rgrad = function (x, y, r0, r1, stops) {
      var g = ctx.createRadialGradient(x, y, r0, x, y, r1);
      for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
      return g;
    };

    function rrPath(x, y, w, h, r) {
      r = Math.min(r == null ? 14 : r, Math.min(w, h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
    o.rrPath = rrPath;

    /* 카드: 라운드 사각형 + 그라데이션 + 그림자 */
    o.card = function (x, y, w, h, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      if (opt.k) a *= (opt.k.a == null ? 1 : opt.k.a) * (opt.fade == null ? 1 : opt.fade);
      if (a <= 0.004) return;
      var r = opt.r == null ? 14 : opt.r;
      var sc = opt.k ? 0.965 + 0.035 * ease(opt.k.a) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      if (sc !== 1) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-(x + w / 2), -(y + h / 2)); }
      rrPath(x, y, w, h, r);
      if (opt.grad) ctx.fillStyle = opt.grad;
      else if (opt.fill) ctx.fillStyle = opt.fill;
      if (opt.fill || opt.grad) {
        if (opt.shadow !== false) {
          ctx.shadowColor = opt.shadow || "rgba(18,32,60,.13)";
          ctx.shadowBlur = opt.sb == null ? 16 : opt.sb;
          ctx.shadowOffsetY = opt.sy == null ? 5 : opt.sy;
        }
        ctx.fill();
        ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      }
      if (opt.stroke) { ctx.strokeStyle = opt.stroke; ctx.lineWidth = opt.sw || 1.5; ctx.stroke(); }
      ctx.restore();
    };

    o.clipCard = function (x, y, w, h, r, fn) {
      ctx.save(); rrPath(x, y, w, h, r); ctx.clip(); fn(); ctx.restore();
    };

    /* 부드러운 닫힌 도형 (자동차·불꽃 등) */
    o.smooth = function (pts, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      if (a <= 0.004 || pts.length < 3) return;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.beginPath();
      var n = pts.length, i;
      var mx = (pts[0][0] + pts[n - 1][0]) / 2, my = (pts[0][1] + pts[n - 1][1]) / 2;
      ctx.moveTo(mx, my);
      for (i = 0; i < n; i++) {
        var p0 = pts[i], p1 = pts[(i + 1) % n];
        ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
      }
      ctx.closePath();
      if (opt.fill || opt.grad) {
        ctx.fillStyle = opt.grad || opt.fill;
        if (opt.shadow) { ctx.shadowColor = opt.shadow; ctx.shadowBlur = opt.sb || 10; ctx.shadowOffsetY = opt.sy || 3; }
        ctx.fill();
        ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      }
      if (opt.stroke) { ctx.strokeStyle = opt.stroke; ctx.lineWidth = opt.sw || 1.2; ctx.lineJoin = "round"; ctx.stroke(); }
      ctx.restore();
    };

    /* 반듯한 선 */
    o.line = function (x1, y1, x2, y2, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      var p = opt.k ? (opt.k.p == null ? 1 : opt.k.p) : 1;
      if (opt.k) a *= (opt.k.a == null ? 1 : opt.k.a);
      if (a <= 0.004 || p <= 0.002) return;
      if (opt.sfx !== false && p < 0.96) o.mark();
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = opt.col || "#CBD5E6";
      ctx.lineWidth = opt.lw || 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * easeOut(p), y1 + (y2 - y1) * easeOut(p));
      ctx.stroke();
      ctx.restore();
    };

    /* 화살표 (반듯) */
    o.arrow = function (x1, y1, x2, y2, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      var p = opt.k ? (opt.k.p == null ? 1 : opt.k.p) : 1;
      if (opt.k) a *= (opt.k.a == null ? 1 : opt.k.a);
      if (a <= 0.004 || p <= 0.002) return;
      if (opt.sfx !== false && p < 0.96) o.mark();
      var col = opt.col || "#2F6BFF", lw = opt.lw || 3.4;
      var ex = x1 + (x2 - x1) * easeOut(sub(p, 0, 0.82)), ey = y1 + (y2 - y1) * easeOut(sub(p, 0, 0.82));
      var ang = Math.atan2(y2 - y1, x2 - x1), hl = opt.head || lw * 3.4;
      ctx.save();
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.lineWidth = lw; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
      var hp = sub(p, 0.6, 1);
      if (hp > 0) {
        ctx.globalAlpha = a * ease(hp);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - Math.cos(ang - 0.44) * hl, y2 - Math.sin(ang - 0.44) * hl);
        ctx.lineTo(x2 - Math.cos(ang + 0.44) * hl, y2 - Math.sin(ang + 0.44) * hl);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    };

    /* 밑줄 (반듯한 라운드 선) */
    o.uline = function (x, y, w, opt) {
      opt = opt || {};
      var p = opt.k ? (opt.k.p == null ? 1 : opt.k.p) : 1;
      var a = (opt.alpha == null ? 1 : opt.alpha) * (opt.k ? (opt.k.a == null ? 1 : opt.k.a) : 1);
      if (a <= 0.004 || p <= 0.002) return;
      if (p < 0.96) o.mark();
      var lw = opt.lw || 3;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = opt.col || "#2F6BFF";
      ctx.lineWidth = lw; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * easeOut(p), y);
      ctx.stroke();
      ctx.restore();
    };

    /* 체크 / 엑스 (깔끔한 굵은 선) */
    o.check = function (cx, cy, r, col, k) {
      var a = k ? (k.a == null ? 1 : k.a) : 1;
      if (a <= 0.004) return;
      ctx.save();
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.4, r * 0.42);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.78, cy + r * 0.02);
      ctx.lineTo(cx - r * 0.16, cy + r * 0.66);
      ctx.lineTo(cx + r * 0.82, cy - r * 0.62);
      ctx.stroke();
      ctx.restore();
    };
    o.cross = function (cx, cy, r, col, k) {
      var a = k ? (k.a == null ? 1 : k.a) : 1;
      if (a <= 0.004) return;
      ctx.save();
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.2, r * 0.34);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.72, cy - r * 0.72); ctx.lineTo(cx + r * 0.72, cy + r * 0.72);
      ctx.moveTo(cx + r * 0.72, cy - r * 0.72); ctx.lineTo(cx - r * 0.72, cy + r * 0.72);
      ctx.stroke();
      ctx.restore();
    };

    /* 글씨: 떨림 없이 한 번에 페이드인 + 살짝 떠오름 */
    o.text = function (str, fx, fy, fs, col, k, opt) {
      opt = opt || {};
      var a = (typeof k === "number") ? k : (k && k.a != null ? k.a : 1);
      var pp = (k && k.p != null) ? k.p : a;
      if (a <= 0.004) return 0;
      /* 글자 크기 기준: 가로(W) 기준을 쓰되, 세로가 짧은 화면에서는 H 기준으로 한 번 더 묶는다.
         (세로로 긴 화면 390×844 에서는 예전과 똑같고, 360×640 같은 작은 화면에서만 작아져
          카드 안에서 두 줄이 겹치는 일이 없다.) */
      var unit = Math.min(W * o.scale, H * 0.775);
      var size = fs * unit;
      ctx.save();
      ctx.font = (opt.w || 800) + " " + size.toFixed(1) + "px " + FONT;
      ctx.textBaseline = "alphabetic";
      var full = ctx.measureText(str).width;
      var maxW = (opt.maxW == null ? 0.92 : opt.maxW) * W;
      if (full > maxW && full > 0) {
        size *= maxW / full;
        ctx.font = (opt.w || 800) + " " + size.toFixed(1) + "px " + FONT;
        full = ctx.measureText(str).width;
      }
      var align = opt.align || "left";
      var x0 = fx * W, y0 = fy * H;
      if (align === "center") x0 -= full / 2;
      else if (align === "right") x0 -= full;
      x0 = clamp(x0, W * 0.04, Math.max(W * 0.04, W * 0.96 - full));
      var rise = (1 - ease(a)) * size * 0.20;
      ctx.globalAlpha = a * (opt.a == null ? 1 : opt.a);
      ctx.fillStyle = col;
      if (opt.sh) { ctx.shadowColor = opt.sh; ctx.shadowBlur = size * 0.22; ctx.shadowOffsetY = size * 0.05; }
      ctx.fillText(str, x0, y0 - rise);
      ctx.restore();
      if (opt.ul) {
        o.uline(x0, y0 + size * 0.20, full, { col: opt.ulc || col, k: { a: a, p: pp }, lw: opt.ulw || Math.max(2.6, size * 0.075) });
      }
      return full;
    };

    o.textPx = function (str, x, y, size, col, a, opt) {
      opt = opt || {};
      if (a <= 0.004) return;
      ctx.save();
      ctx.font = (opt.w || 800) + " " + size.toFixed(1) + "px " + FONT;
      ctx.textBaseline = opt.base || "alphabetic";
      ctx.textAlign = opt.align || "left";
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      if (opt.sh) { ctx.shadowColor = opt.sh; ctx.shadowBlur = size * 0.3; }
      ctx.fillText(str, x, y);
      ctx.restore();
    };

    /* 타원 · 빛망울 · 변형 */
    o.ellipse = function (cx, cy, rx, ry, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      if (a <= 0.004) return;
      ctx.save(); ctx.globalAlpha = a;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), opt.rot || 0, 0, 6.2832);
      ctx.fillStyle = opt.grad || opt.fill || "rgba(0,0,0,.14)";
      if (opt.shadow) { ctx.shadowColor = opt.shadow; ctx.shadowBlur = opt.sb || 12; }
      ctx.fill();
      if (opt.stroke) { ctx.strokeStyle = opt.stroke; ctx.lineWidth = opt.sw || 1.4; ctx.stroke(); }
      ctx.restore();
    };
    o.glow = function (cx, cy, r, stops, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      if (a <= 0.004) return;
      var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(0.1, r));
      for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
      ctx.save(); ctx.globalAlpha = a;
      if (opt.add) ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, r), 0, 6.2832); ctx.fill();
      ctx.restore();
    };
    o.push = function () { ctx.save(); };
    o.pop = function () { ctx.restore(); };
    o.move = function (dx, dy) { ctx.translate(dx, dy); };
    o.rot = function (a) { ctx.rotate(a); };
    o.fade = function (a) { ctx.globalAlpha *= a; };
    o.rectPx = function (x, y, w, h, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      if (a <= 0.004) return;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = opt.grad || opt.fill || "#fff";
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    };

    /* 직선 다각형 (입체 면 등) */
    o.poly = function (pts, opt) {
      opt = opt || {};
      var a = opt.alpha == null ? 1 : opt.alpha;
      if (a <= 0.004 || pts.length < 2) return;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (opt.fill || opt.grad) {
        ctx.fillStyle = opt.grad || opt.fill;
        if (opt.shadow) { ctx.shadowColor = opt.shadow; ctx.shadowBlur = opt.sb || 10; }
        ctx.fill();
        ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
      }
      if (opt.stroke) { ctx.strokeStyle = opt.stroke; ctx.lineWidth = opt.sw || 1.2; ctx.lineJoin = "round"; ctx.stroke(); }
      ctx.restore();
    };

    return o;
  }

  /* ============ 효과음: 사인/트라이앵글 신스 (노이즈 0) ============ */
  var snd = { ctx: null, master: null, on: true, last: {} };
  function sac() {
    if (snd.ctx) return snd.ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { snd.ctx = new AC(); } catch (e) { return null; }
    snd.master = snd.ctx.createGain();
    snd.master.gain.value = 0.9;
    snd.master.connect(snd.ctx.destination);
    return snd.ctx;
  }
  function gate(name, gap) {
    var now = (window.performance && performance.now ? performance.now() : Date.now()) / 1000;
    if (snd.last[name] && now - snd.last[name] < gap) return false;
    snd.last[name] = now;
    return true;
  }
  function osc(c, now, o) {
    var os = c.createOscillator(), g = c.createGain();
    os.type = o.type || "sine";
    os.frequency.setValueAtTime(o.f0, now);
    if (o.f1 && o.f1 !== o.f0) {
      if (o.lin) os.frequency.linearRampToValueAtTime(o.f1, now + o.dur);
      else os.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), now + o.dur);
    }
    g.gain.setValueAtTime(0.0001, now + (o.delay || 0));
    var t0 = now + (o.delay || 0), atk = o.atk == null ? 0.012 : o.atk;
    g.gain.linearRampToValueAtTime(o.gain, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    var node = os;
    if (o.lp) {
      var lp = c.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = o.lp; lp.Q.value = 0.4;
      os.connect(lp); node = lp;
    }
    node.connect(g); g.connect(snd.master);
    try { os.start(t0); os.stop(t0 + o.dur + 0.03); } catch (e) { }
  }
  function sSwipe() {
    if (!snd.on || !gate("swipe", 0.34)) return;
    var c = sac(); if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) { } }
    var now = c.currentTime;
    osc(c, now, { type: "triangle", f0: 1180, f1: 430, dur: 0.18, gain: 0.075, atk: 0.018, lp: 3400 });
    osc(c, now, { type: "sine", f0: 2360, f1: 880, dur: 0.16, gain: 0.022, atk: 0.016 });
  }
  function sHit() {
    if (!snd.on || !gate("hit", 0.5)) return;
    var c = sac(); if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) { } }
    var now = c.currentTime;
    osc(c, now, { type: "sine", f0: 150, f1: 44, dur: 0.20, gain: 0.14, atk: 0.004, lp: 900 });
    osc(c, now, { type: "sine", f0: 74, f1: 38, dur: 0.26, gain: 0.06, atk: 0.006 });
  }
  function sChime() {
    if (!snd.on || !gate("chime", 0.9)) return;
    var c = sac(); if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) { } }
    var now = c.currentTime, notes = [1046.5, 1318.5, 1568.0];
    for (var i = 0; i < notes.length; i++) {
      osc(c, now, { type: "sine", f0: notes[i], dur: 0.42 + i * 0.06, gain: 0.038, atk: 0.008, delay: i * 0.075 });
      osc(c, now, { type: "sine", f0: notes[i] * 2, dur: 0.20, gain: 0.010, atk: 0.006, delay: i * 0.075 });
    }
  }
  function sPop() {
    if (!snd.on || !gate("pop", 0.30)) return;
    var c = sac(); if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) { } }
    var now = c.currentTime;
    osc(c, now, { type: "sine", f0: 400, f1: 720, dur: 0.07, gain: 0.055, atk: 0.006 });
  }
  function playCue(name) {
    if (name === "hit") sHit();
    else if (name === "chime") sChime();
    else if (name === "pop") sPop();
    else sSwipe();
  }

  /* ============ 상태 ============ */
  var st = {
    open: false, key: null, scene: null, ops: [], caps: [], pages: [], dur: 140, playing: false,
    rate: 1, voice: true, sfx: true, mode: "audio", lastPg: 1, lastSfx: -9, t: 0
  };
  var audio = null, board = null, bctx = null, BW = 0, BH = 0, dpr = 1;
  var bg = null, rafId = 0;
  var vc = { base: 0, start: 0, running: false };

  var SCENES = window.VOD_SCENES || {};
  var VT = window.VOD_TEXT || {};
  var AL = window.VOD_ALIGN || {};

  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function chunkText(sc, i) { var arr = VT[sc.key] || []; return arr[i] == null ? "" : arr[i]; }

  /* 배경: 아주 옅은 그라데이션 + 부드러운 빛망울 */
  function paintBg() {
    var c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(BW * dpr)); c.height = Math.max(2, Math.round(BH * dpr));
    var x = c.getContext("2d"); x.scale(dpr, dpr);
    var g = x.createLinearGradient(0, 0, BW * 0.4, BH);
    g.addColorStop(0, "#FBFCFF"); g.addColorStop(0.45, "#F4F7FD"); g.addColorStop(1, "#EDF2FA");
    x.fillStyle = g; x.fillRect(0, 0, BW, BH);
    var b1 = x.createRadialGradient(BW * 0.12, BH * 0.06, 0, BW * 0.12, BH * 0.06, BW * 0.85);
    b1.addColorStop(0, "rgba(120,160,255,.16)"); b1.addColorStop(1, "rgba(120,160,255,0)");
    x.fillStyle = b1; x.fillRect(0, 0, BW, BH);
    var b2 = x.createRadialGradient(BW * 0.95, BH * 0.92, 0, BW * 0.95, BH * 0.92, BW * 0.8);
    b2.addColorStop(0, "rgba(255,196,120,.14)"); b2.addColorStop(1, "rgba(255,196,120,0)");
    x.fillStyle = b2; x.fillRect(0, 0, BW, BH);
    return c;
  }

  function resize() {
    var wrap = $("vodBoardWrap"); if (!wrap) return;
    var w = wrap.clientWidth || 360, h = wrap.clientHeight || 420;
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    BW = w; BH = h;
    var cv = $("vodBoard");
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    bctx = cv.getContext("2d");
    board = Board(bctx, w, h);
    window.__board = board;   /* 검수용(화면에는 없음): 카드 사각형 계측 */
    bg = paintBg();
    drawAt(curTime());
  }

  /* ============ 타임라인 ============ */
  function rebuild() {
    var sc = st.scene, al = AL[sc.key], A = (al && al.chunks && al.chunks.length) ? al.chunks : null;
    var d = (st.mode === "audio" && audio && isFinite(audio.duration) && audio.duration > 0)
      ? audio.duration : estimateDur(sc);
    st.dur = d;
    var i, t = 0, ops = [], caps = [], pages = [{ pg: 1, t0: 0 }], pg = 1;
    var total = 0;
    for (i = 0; i < sc.segs.length; i++) total += sylc(chunkText(sc, sc.segs[i].s));
    if (!total) total = 1;
    for (i = 0; i < sc.segs.length; i++) {
      var seg = sc.segs[i], txt = chunkText(sc, seg.s), s0, s1, c = null;
      if (A && A[i]) { c = A[i]; s0 = c.s; s1 = Math.max(c.e, c.s + 0.3); }
      else { var len = d * (sylc(txt) / total); s0 = t; s1 = t + len; }
      if (i > 0 && seg.np) { pg++; pages.push({ pg: pg, t0: s0 }); }
      ops.push({
        pg: pg, t0: s0, t1: s1, txt: txt, chunk: c, fns: seg.d || [],
        lookup: (window.VOD_ANCHOR ? VOD_ANCHOR.make(txt, c) : null)
      });
      var capEnd = (A && A[i + 1]) ? A[i + 1].s : d;
      caps.push({ t0: s0, t1: Math.max(capEnd, s0 + 0.35), cap: seg.cap });
      t = s1;
    }
    st.ops = ops; st.caps = caps; st.pages = pages;
  }
  function estimateDur(sc) {
    var al = AL[sc.key];
    if (al && al.dur) return al.dur;
    var n = 0, i;
    for (i = 0; i < sc.segs.length; i++) n += sylc(chunkText(sc, sc.segs[i].s));
    return Math.max(20, n * 0.193);
  }

  /* ============ 그리기 ============ */
  function pageFade(ctx, W, H, k) {
    ctx.save();
    ctx.globalAlpha = 0.55 * (1 - k);
    ctx.fillStyle = "#F2F5FC";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  function drawAt(t) {
    if (!bctx || !board || !st.ops.length) return;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, BW, BH);
    if (bg) bctx.drawImage(bg, 0, 0, BW, BH);

    var curPg = 1, pageT = 0, i;
    for (i = 0; i < st.pages.length; i++) { if (t >= st.pages[i].t0 - 0.0001) { curPg = st.pages[i].pg; pageT = st.pages[i].t0; } }
    if (curPg !== st.lastPg) {
      if (st.playing && st.sfx) sPop();
      st.lastPg = curPg;
    }
    for (i = 0; i < st.ops.length; i++) {
      var op = st.ops[i];
      if (op.pg !== curPg || t < op.t0) continue;
      board._lookup = op.lookup; board._t0 = op.t0; board._t1 = op.t1; board._mk = 0; board._cues = [];
      for (var j = 0; j < op.fns.length; j++) {
        try { op.fns[j](board, t); } catch (e) { (window.__vodErr = window.__vodErr || []).push(String(e && e.message) + ' @' + op.pg + ':' + j); }
      }
      if (board._mk && st.playing && st.sfx && (t - st.lastSfx) > 0.42) {
        st.lastSfx = t;
        sSwipe();
      }
      if (st.playing && st.sfx && board._cues.length) {
        for (var c = 0; c < board._cues.length; c++) {
          if (Math.abs(t - board._cues[c][1]) < 0.26) playCue(board._cues[c][0]);
        }
      }
    }
    var wk = (t - pageT) / 0.42;
    if (curPg > 1 && wk >= 0 && wk < 1) pageFade(bctx, BW, BH, wk);

    var pr = clamp(t / st.dur, 0, 1);
    var bar = $("vodProgBar"); if (bar) bar.style.width = (pr * 100).toFixed(1) + "%";
    var tm = $("vodTime"); if (tm) tm.textContent = mmss(t) + " / " + mmss(st.dur);

    var cap = "", idx = -1, k;
    for (k = 0; k < st.caps.length; k++) { if (t >= st.caps[k].t0 && t < st.caps[k].t1) { cap = st.caps[k].cap; idx = k; break; } }
    if (idx < 0 && st.caps.length && t >= st.dur - 0.1) cap = st.caps[st.caps.length - 1].cap;
    var capEl = $("vodCap");
    if (capEl) {
      var span = capEl.firstChild;
      if (span && span.nodeType === 1) { if (span.textContent !== cap) span.textContent = cap; }
      else { capEl.innerHTML = ""; var sp = document.createElement("span"); sp.textContent = cap; capEl.appendChild(sp); }
    }
    if (t > 0.15) { var h = $("vodHint"); if (h && h.style.display !== "none") h.style.display = "none"; }
  }

  /* ============ 클럭 ============ */
  function vnow() { return vc.running ? vc.base + (performance.now() - vc.start) / 1000 : vc.base; }
  function curTime() {
    if (st.mode === "audio" && audio) return audio.currentTime || 0;
    return vnow();
  }
  function setT(t) {
    st.t = clamp(t, 0, st.dur);
    if (st.mode === "audio" && audio) { try { audio.currentTime = st.t; } catch (e) { } }
    vc.base = st.t; vc.start = performance.now();
    st.lastSfx = st.t - 1;
  }

  function frame() {
    if (!st.open) return;
    var t;
    if (st.mode === "audio" && audio) {
      t = audio.currentTime || 0;
      if (st.playing && audio.ended) { drawAt(st.dur); finish(); return; }
    } else t = vnow();
    if (st.playing && t >= st.dur - 0.05) { setT(st.dur); drawAt(st.dur); finish(); return; }
    drawAt(t);
    rafId = requestAnimationFrame(frame);
  }

  /* ============ 재생 제어 ============ */
  function setTalk(on) { var el = $("vodTalk"); if (el) el.classList.toggle("on", !!on); }
  function speakFallback() {
    if (!st.open) return;
    try { if (audio) audio.pause(); } catch (e) { }
    st.mode = "virtual";
    st.dur = estimateDur(st.scene);
    rebuild();
    var sc = st.scene, parts = [];
    for (var i = 0; i < sc.segs.length; i++) parts.push(chunkText(sc, sc.segs[i].s));
    try {
      if (window.speechSynthesis) {
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(parts.join(" "));
        u.lang = "ko-KR"; u.rate = 0.98;
        var vs = speechSynthesis.getVoices() || [];
        for (var k = 0; k < vs.length; k++) { if (/ko(-|_)KR/i.test(vs[k].lang)) { u.voice = vs[k]; break; } }
        speechSynthesis.speak(u);
      }
    } catch (e) { }
    st.playing = false;
    play();
  }
  function play() {
    if (!st.scene) return;
    if (st.playing) { pause(); return; }
    if (st.t >= st.dur - 0.1) setT(0);
    if (st.sfx) sac();
    st.playing = true;
    var pb = $("vodPlay"); if (pb) pb.textContent = "❚❚";
    setTalk(true);
    vc.base = st.t; vc.start = performance.now(); vc.running = true;
    st.lastSfx = st.t - 1;
    if (st.mode === "audio" && audio) {
      audio.playbackRate = st.rate;
      if (Math.abs((audio.currentTime || 0) - st.t) > 0.35) {
        try { audio.currentTime = st.t; } catch (e) { }
      }
      var pr = audio.play();
      if (pr && pr.catch) pr.catch(function () {
        if (!st.open || st.mode !== "audio") return;
        setTimeout(function () {
          if (!st.open || !st.playing || st.mode !== "audio") return;
          var p2 = audio.play();
          if (p2 && p2.catch) p2.catch(function () { if (st.open && st.playing) speakFallback(); });
        }, 350);
      });
    } else {
      try { if (window.speechSynthesis) speechSynthesis.resume(); } catch (e) { }
    }
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
  }
  function pause() {
    if (st.mode === "audio" && audio) st.t = audio.currentTime || st.t;
    else st.t = vnow();
    st.playing = false;
    var pb = $("vodPlay"); if (pb) pb.textContent = "▶";
    setTalk(false);
    vc.base = st.t; vc.running = false;
    if (st.mode === "audio" && audio) { try { audio.pause(); } catch (e) { } }
    else { try { if (window.speechSynthesis) speechSynthesis.pause(); } catch (e) { } }
    cancelAnimationFrame(rafId);
  }
  function finish() {
    st.playing = false;
    var pb = $("vodPlay"); if (pb) pb.textContent = "↺";
    setTalk(false);
    vc.running = false;
    cancelAnimationFrame(rafId);
    if (st.mode !== "audio") { try { if (window.speechSynthesis) speechSynthesis.pause(); } catch (e) { } }
  }

  /* ============ 열기 / 닫기 ============ */
  function openVod(r, i) {
    var key = r + "-" + (i + 1), mk = SCENES[key];
    if (!mk) { notice(); return; }
    st.open = true; st.key = key; st.scene = mk();
    st.t = 0; st.playing = false; st.mode = "audio"; st.lastPg = 1; st.lastSfx = -9;
    vc.base = 0; vc.running = false;
    $("vodTitle").textContent = "1회 " + (i + 1) + "번";
    $("vodSub").textContent = st.scene.sub;
    $("vodPlay").textContent = "▶";
    $("vodSpeed").textContent = st.rate.toFixed(1) + "x";
    $("vodHint").style.display = "";
    $("vodCap").innerHTML = "<span>재생을 누르면 설명이 시작됩니다</span>";
    var vodEl = $("vod");
    vodEl.classList.add("on");
    vodEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audio.addEventListener("loadedmetadata", function () {
        if (!st.open) return;
        st.mode = "audio";
        rebuild();
        drawAt(audio.currentTime || 0);
      });
      audio.addEventListener("ended", function () { if (st.open && st.mode === "audio") finish(); });
      audio.addEventListener("error", function () { if (st.open) speakFallback(); });
    }
    audio.pause();
    audio.src = st.scene.audio;
    audio.muted = !st.voice;
    audio.load();
    rebuild();
    resize();
    requestAnimationFrame(function () { if (st.open) resize(); });
    setTimeout(function () {
      if (!st.open) return;
      if (isFinite(audio.duration) && audio.duration > 0) rebuild();
      play();
    }, 100);
  }
  function closeVod() {
    st.open = false; st.playing = false;
    cancelAnimationFrame(rafId);
    if (audio) { try { audio.pause(); } catch (e) { } }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { }
    var vodEl = $("vod"); vodEl.classList.remove("on"); vodEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setTalk(false);
  }
  function notice() {
    var t = $("toast"); if (!t) return;
    t.innerHTML = "1회 1~3번 시범 영상 먼저 공개 중!<small>원하시면 다른 문제도 확장할 수 있어요</small>";
    t.classList.add("show");
    clearTimeout(window.__vodToastT);
    window.__vodToastT = setTimeout(function () { t.classList.remove("show"); }, 3800);
  }

  /* ============ 이벤트 ============ */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-vod]");
    if (!b) return;
    e.preventDefault();
    var i = parseInt(b.getAttribute("data-vod"), 10);
    var r = parseInt(b.getAttribute("data-r"), 10) || 1;
    if (r === 1 && i >= 0 && i < 3) openVod(r, i); else notice();
  }, true);

  window.addEventListener("load", function () {
    var playBtn = $("vodPlay"); if (!playBtn) return;
    playBtn.addEventListener("click", function () { play(); });
    $("vodReplay").addEventListener("click", function () {
      var was = st.playing; if (was) pause();
      setT(0); st.lastPg = 1;
      $("vodHint").style.display = "";
      drawAt(0);
      setTimeout(function () { if (!st.playing) play(); }, 60);
    });
    $("vodClose").addEventListener("click", closeVod);
    $("vodSpeed").addEventListener("click", function () {
      st.rate = st.rate === 1 ? 1.2 : 1;
      this.textContent = st.rate.toFixed(1) + "x";
      if (audio) audio.playbackRate = st.rate;
    });
    $("vodVoice").addEventListener("click", function () {
      st.voice = !st.voice;
      if (audio) audio.muted = !st.voice;
      this.textContent = st.voice ? "🔊" : "🔇";
      this.classList.toggle("off", !st.voice);
    });
    var sfxBtn = $("vodSfx");
    if (sfxBtn) sfxBtn.addEventListener("click", function () {
      st.sfx = !st.sfx; snd.on = st.sfx;
      if (st.sfx) sac();
      this.classList.toggle("off", !st.sfx);
    });
    window.addEventListener("resize", function () { if (st.open) setTimeout(resize, 60); });
    window.addEventListener("orientationchange", function () { if (st.open) setTimeout(resize, 220); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && st.open) closeVod(); });
    document.addEventListener("visibilitychange", function () { if (document.hidden && st.open && st.playing) pause(); });
  });

  /* ---- 검수용(화면에는 없음) ---- */
  window.__vodSeek = function (key, t) {
    if (!SCENES[key]) return "no scene";
    if (st.open && st.key !== key) closeVod();
    if (!st.open) openVod(1, parseInt(key.split("-")[1], 10) - 1);
    setTimeout(function () {
      if (st.playing) pause();
      setT(t || 0);
      drawAt(t || 0);
    }, 500);
    return key + " @ " + t;
  };
  window.__vodSet = function (t) {
    try { if (audio) audio.pause(); } catch (e) { }
    st.playing = false;
    setT(t); drawAt(t);
    return st.dur;
  };
  window.__vodInfo = function () {
    if (!st.scene) return null;
    return {
      key: st.key, dur: st.dur, W: BW, H: BH, dpr: dpr,
      pages: st.pages.slice(),
      ops: st.ops.map(function (o) { return { pg: o.pg, t0: o.t0, t1: o.t1, s: o.txt }; })
    };
  };
  window.__vodAudit = function () {
    var out = [];
    for (var key in SCENES) {
      var sc = SCENES[key]();
      for (var i = 0; i < sc.segs.length; i++) {
        var txt = (VT[sc.key] || [])[sc.segs[i].s] || "";
        var ch = (AL[sc.key] && AL[sc.key].chunks) ? AL[sc.key].chunks[i] : null;
        var lk = window.VOD_ANCHOR.make(txt, ch);
        var miss = [];
        var mock = {
          _t0: 0, _t1: 1, _lookup: lk, scale: 1, W: 390, H: 690,
          X: function (f) { return f * 390; }, Y: function (f) { return f * 690; },
          k: function (t, ph, fb, alt, occ) {
            if (!ph) return { a: 1, p: 1, t0: 0 };
            var v = lk(ph, occ);
            if (v == null && alt) v = lk(alt, occ);
            if (v == null) miss.push(ph);
            return { a: 1, p: 1, t0: v == null ? 0 : v };
          },
          kAt: function (t, t0) { return { a: 1, p: 1, t0: t0 || 0 }; },
          mark: function () { }, cue: function () { }, text: function () { return 0; }, textPx: function () { },
          line: function () { }, arrow: function () { }, uline: function () { }, card: function () { },
          smooth: function () { }, grad: function () { return "#000"; }, rgrad: function () { return "#000"; },
          check: function () { }, cross: function () { }, clipCard: function (x, y, w, h, r, fn) { fn(); },
          rrPath: function () { }, ellipse: function () { }, glow: function () { },
          push: function () { }, pop: function () { }, move: function () { }, rot: function () { },
          fade: function () { }, rectPx: function () { }, poly: function () { }
        };
        var fns = sc.segs[i].d || [];
        for (var j = 0; j < fns.length; j++) { try { fns[j](mock, 999); } catch (e) { miss.push("ERR:" + e.message); } }
        if (miss.length) out.push({ key: key, seg: i, miss: miss });
      }
    }
    return out;
  };

})();
