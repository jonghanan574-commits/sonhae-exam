/* ===== 장면 공용: 색·타이포·카드·일러스트 ===== */
var P = {
  ink: "#16223C", ink2: "#243352", sub: "#5B6A85", faint: "#8B98AE",
  line: "#E2E9F6", blue: "#2F6BFF", blueD: "#1240C4", sky: "#6FA8FF", skyL: "#BBD8FF",
  red: "#EF4358", redD: "#B31E2E", orange: "#FF8A3D", amber: "#FFB43D",
  yellow: "#FFD34D", green: "#12B981", greenD: "#06875C", purple: "#7B5CFF", pink: "#FF5E8A",
  cream: "#FFF6E1"
};

function X(g, f) { return f * g.W; }
function Y(g, f) { return f * g.H; }
function cl01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function eo(p) { p = cl01(p); return 1 - Math.pow(1 - p, 3); }
function ei(p) { p = cl01(p); return p * p; }
function lerp(a, b, p) { return a + (b - a) * p; }
function sub2(p, a, b) { return cl01((p - a) / ((b - a) || 1e-6)); }

/* ---- 머리말 (중앙 정렬) ---- */
function kick(g, t, txt, col) {
  var k = g.k(t, txt, 0);
  var a = k.a;
  if (a <= 0.004) return;
  var c = col || P.blue;
  var w = Math.min(0.46, Math.max(0.22, txt.length * 0.028 + 0.08));
  g.card(X(g, 0.5 - w / 2), Y(g, 0.038), X(g, w), Y(g, 0.034), {
    r: 12, fill: "#FFFFFF", stroke: c, sw: 1.2, shadow: "rgba(20,36,70,.06)", sb: 6, sy: 2, alpha: a
  });
  g.text(txt, 0.5, 0.061, 0.0195, c, k, { align: "center", w: 800, maxW: w * 0.90 });
}
function h1(g, t, txt, y, fs, col, ph, opt) {
  opt = opt || {};
  var k = g.k(t, ph === undefined ? txt : ph, opt.fb == null ? 0 : opt.fb);
  if (opt.cue) g.cue(t, k.t0 + (opt.cueAt == null ? 0.05 : opt.cueAt), opt.cue);
  var align = opt.align || "center";
  var x = opt.x == null ? (align === "center" ? 0.5 : 0.07) : opt.x;
  return g.text(txt, x, y, fs, col || P.ink, k, {
    ul: opt.ul, ulc: opt.ulc, w: opt.w || 900, align: align, maxW: opt.maxW == null ? 0.88 : opt.maxW
  });
}
function note(g, t, txt, y, fs, col, ph, opt) {
  opt = opt || {};
  var k = g.k(t, ph === undefined ? txt : ph, opt.fb == null ? 0 : opt.fb);
  var align = opt.align || "center";
  var x = opt.x == null ? (align === "center" ? 0.5 : 0.07) : opt.x;
  return g.text(txt, x, y, fs || 0.028, col || P.sub, k, {
    w: opt.w || 700, align: align, maxW: opt.maxW == null ? 0.88 : opt.maxW
  });
}
/* ---- 중요 별표 (5각 별) ---- */
function star(g, cx, cy, r, k, col) {
  var a = k ? k.a : 1;
  if (a <= 0.004) return;
  var sc = k ? (0.7 + 0.3 * eo(a)) : 1;
  var pts = [];
  for (var i = 0; i < 10; i++) {
    var ang = -Math.PI / 2 + i * Math.PI / 5;
    var rr = (i % 2 === 0 ? r : r * 0.44) * sc;
    pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
  }
  g.poly(pts, { fill: col || P.amber, stroke: "#D97706", sw: 1.4, alpha: a });
}

/* ---- 카드(정규화 좌표) ---- */
function cardBox(g, k, x, y, w, h, opt) {
  opt = opt || {};
  g.card(X(g, x), Y(g, y), X(g, w), Y(g, h), {
    r: opt.r == null ? 16 : opt.r, fill: opt.fill || "#fff", grad: opt.grad,
    stroke: opt.stroke || "#E6EDF9", sw: opt.sw || 1.3,
    shadow: opt.shadow === undefined ? "rgba(20,36,70,.11)" : opt.shadow,
    sb: opt.sb == null ? 16 : opt.sb, sy: opt.sy == null ? 5 : opt.sy,
    alpha: opt.alpha == null ? 1 : opt.alpha, k: k
  });
}
function badge(g, t, x, y, w, h, label, col, k, fs) {
  g.card(X(g, x), Y(g, y), X(g, w), Y(g, h), {
    r: h * g.H / 2, grad: g.grad(X(g, x), Y(g, y), X(g, x + w), Y(g, y + h),
      [[0, col], [1, col]]), shadow: "rgba(20,40,90,.18)", sb: 10, sy: 3, alpha: k.a
  });
  g.text(label, x + w / 2, y + h * 0.66, fs || 0.030, "#fff", k, { align: "center", maxW: w * 0.94, w: 800 });
}
function labelChip(g, t, x, y, w, h, txt, col, k, fs) {
  g.card(X(g, x), Y(g, y), X(g, w), Y(g, h), {
    r: 10, fill: "#FFFFFF", stroke: col, sw: 1.6, shadow: "rgba(20,36,70,.08)", sb: 8, sy: 2, alpha: k.a
  });
  g.text(txt, x + w / 2, y + h * 0.68, fs || 0.026, col, k, { align: "center", maxW: w * 0.92, w: 800 });
}

/* ---- 보기 카드 ---- */
function optCard(g, t, n, y, txt, state, why, ph) {
  /* state: 1 정답, 0 오답, -1 아직 */
  var k = g.k(t, ph === undefined ? txt : ph);
  var x = 0.07, w = 0.86, h = 0.104;
  var ok = state === 1, no = state === 0;
  var accent = ok ? P.green : (no ? P.red : P.faint);
  cardBox(g, k, x, y, w, h, {
    fill: ok ? "#F0FBF6" : "#FFFFFF", stroke: ok ? "#7DDBB2" : (no ? "#F3C3CA" : "#E6EDF9"), sw: ok || no ? 1.9 : 1.2,
    shadow: ok ? "rgba(18,185,129,.20)" : "rgba(20,36,70,.09)"
  });
  /* 번호 동그라미 */
  g.ellipse(X(g, x + 0.055), Y(g, y + h / 2), X(g, 0.028), X(g, 0.028),
    { fill: ok ? P.green : (no ? "#FDE7EA" : "#EEF2FA"), alpha: k.a });
  g.text("①②③④".charAt(Math.max(0, Math.min(3, n - 1))), x + 0.055, y + h * 0.63, 0.030, ok ? "#fff" : (no ? P.red : P.ink2), k, { align: "center" });
  /* 본문 */
  g.text(txt, x + 0.105, y + h * (why ? 0.44 : 0.60), 0.031, P.ink, k, { maxW: 0.56, w: 800 });
  if (why) g.text(why, x + 0.105, y + h * 0.80, 0.0245, ok ? P.greenD : (no ? P.red : P.sub), k, { maxW: 0.58, w: 700 });
  /* 표시 */
  if (ok) g.check(X(g, x + w - 0.055), Y(g, y + h / 2), X(g, 0.020), P.green, k);
  else if (no) g.cross(X(g, x + w - 0.055), Y(g, y + h / 2), X(g, 0.018), P.red, k);
}
function answerBar(g, t, y, txt, k, cue) {
  var gr = g.grad(X(g, 0.07), Y(g, y), X(g, 0.93), Y(g, y + 0.09),
    [[0, "#0F2C6E"], [0.55, "#1D4ED8"], [1, "#2F6BFF"]]);
  g.card(X(g, 0.07), Y(g, y), X(g, 0.86), Y(g, 0.092), {
    r: 16, grad: gr, shadow: "rgba(29,78,216,.34)", sb: 20, sy: 8, alpha: k.a
  });
  g.text(txt, 0.5, y + 0.058, 0.034, "#fff", k, { align: "center", maxW: 0.80, w: 900 });
  if (cue) g.cue(t, k.t0 + 0.12, cue);
}

/* ---- 막대 그래프 ---- */
function vBar(g, t, x, y, w, h, col, k, label, val) {
  var p = k ? k.p : 1, a = k ? k.a : 1;
  var hh = h * eo(p);
  if (hh <= 0.5) return;
  g.card(X(g, x), Y(g, y + h - hh), X(g, w), Y(g, hh), {
    r: Math.min(10, X(g, w) / 2), grad: g.grad(X(g, x), Y(g, y + h), X(g, x), Y(g, y),
      [[0, col], [1, col + ""]]), fill: col, shadow: "rgba(20,36,70,.16)", sb: 12, sy: 4, alpha: a
  });
}

/* ---- 도로 · 자동차 일러스트 ---- */
function road(g, y, opt) {
  opt = opt || {};
  var W = g.W;
  var sky = g.grad(0, Y(g, 0.10), 0, y, [[0, "#EAF2FF"], [1, "#F7FAFF"]]);
  g.rectPx(0, Y(g, 0.10), W, y - Y(g, 0.10), { grad: sky });
  /* 먼 빌딩 실루엣 */
  var bins = [[0.02, 0.16, 0.09], [0.13, 0.10, 0.22], [0.25, 0.13, 0.14], [0.40, 0.09, 0.26], [0.52, 0.12, 0.18], [0.66, 0.10, 0.30], [0.79, 0.14, 0.12], [0.90, 0.09, 0.20]];
  for (var i = 0; i < bins.length; i++) {
    var bx = bins[i][0] * W, bw = bins[i][1] * W, bh = bins[i][2] * Y(g, 0.42);
    g.rectPx(bx, y - bh, bw, bh, { fill: i % 2 ? "rgba(180,205,240,.55)" : "rgba(200,220,250,.42)" });
  }
  /* 도로 */
  g.rectPx(0, y, W, Y(g, 0.115), { grad: g.grad(0, y, 0, y + Y(g, 0.115), [[0, "#4A5568"], [1, "#2E3646"]]) });
  g.rectPx(0, y, W, 3, { fill: "#CBD5E1", alpha: .5 });
  for (var d = 0; d < 7; d++) g.rectPx(W * (0.03 + d * 0.15), y + Y(g, 0.075), W * 0.075, 3, { fill: "#FFD34D", alpha: .85 });
}

function car(g, o) {
  var L = o.L, dir = o.dir || 1, cx = o.cx, gy = o.gy, a = o.alpha == null ? 1 : o.alpha;
  if (a <= 0.004 || L <= 1) return;
  var Hc = L * 0.30, wr = L * 0.088;
  var top = o.top || "#FF7F8F", mid = o.mid || "#EF4358", dark = o.dark || "#A81B2B";
  var glass0 = o.glass0 || "#EAF5FF", glass1 = o.glass1 || "#4370AE";
  function PX(lx) { return cx + (dir > 0 ? lx - 0.5 : 0.5 - lx) * L; }
  /* 그림자 */
  g.ellipse(cx, gy + L * 0.012, L * 0.50, L * 0.028, { fill: "rgba(16,26,46," + (0.15 * a) + ")" });
  g.ellipse(cx, gy + L * 0.010, L * 0.30, L * 0.017, { fill: "rgba(16,26,46," + (0.13 * a) + ")" });
  /* 휠하우스 */
  g.ellipse(PX(0.215), gy - wr * 0.95, wr * 1.30, wr * 1.26, { fill: "rgba(22,28,42," + (0.42 * a) + ")" });
  g.ellipse(PX(0.805), gy - wr * 0.95, wr * 1.30, wr * 1.26, { fill: "rgba(22,28,42," + (0.42 * a) + ")" });
  /* 차체 */
  var pts = [
    [0.995, 0.12], [1.0, 0.25], [0.986, 0.40], [0.952, 0.48], [0.86, 0.52], [0.73, 0.545],
    [0.665, 0.92], [0.628, 1.0], [0.452, 1.0], [0.402, 0.945], [0.362, 0.60],
    [0.22, 0.56], [0.09, 0.54], [0.03, 0.49], [0.008, 0.38], [0.0, 0.24], [0.006, 0.12]
  ];
  var bp = [];
  for (var i = 0; i < pts.length; i++) bp.push([PX(pts[i][0]), gy - pts[i][1] * Hc]);
  g.smooth(bp, {
    grad: g.grad(0, gy - Hc, 0, gy, [[0, top], [0.42, mid], [1, dark]]),
    alpha: a, stroke: "rgba(80,14,24,.30)", sw: 1
  });
  /* 하부 사이드 실 */
  g.smooth([[PX(0.06), gy - 0.12 * Hc], [PX(0.06), gy - 0.24 * Hc], [PX(0.94), gy - 0.26 * Hc], [PX(0.94), gy - 0.12 * Hc]],
    { fill: "rgba(60,8,18,.26)", alpha: a });
  /* 유리 */
  var gp = [[0.672, 0.615], [0.648, 0.885], [0.470, 0.905], [0.428, 0.86], [0.408, 0.63]];
  var gpts = [];
  for (var j = 0; j < gp.length; j++) gpts.push([PX(gp[j][0]), gy - gp[j][1] * Hc]);
  g.smooth(gpts, {
    grad: g.grad(PX(0.40), gy - 0.92 * Hc, PX(0.66), gy - 0.60 * Hc, [[0, glass0], [1, glass1]]),
    alpha: a, stroke: "rgba(255,255,255,.60)", sw: 1.1
  });
  /* 유리 반사 */
  g.poly([[PX(0.498), gy - 0.62 * Hc], [PX(0.530), gy - 0.88 * Hc], [PX(0.556), gy - 0.88 * Hc], [PX(0.524), gy - 0.62 * Hc]],
    { fill: "rgba(255,255,255,.40)", alpha: a });
  /* B필러 */
  g.line(PX(0.556), gy - 0.61 * Hc, PX(0.556), gy - 0.895 * Hc, { col: "rgba(28,44,70,.45)", lw: 1.6, alpha: a, sfx: false });
  /* 지붕 하이라이트 · 크롬 벨트라인 */
  g.line(PX(0.47), gy - 0.985 * Hc, PX(0.61), gy - 0.985 * Hc, { col: "rgba(255,255,255,.85)", lw: 2, alpha: a * .8, sfx: false });
  g.line(PX(0.375), gy - 0.555 * Hc, PX(0.72), gy - 0.545 * Hc, { col: "rgba(255,255,255,.50)", lw: 1.4, alpha: a * .9, sfx: false });
  /* 도어 라인 · 손잡이 */
  g.line(PX(0.500), gy - 0.26 * Hc, PX(0.496), gy - 0.545 * Hc, { col: "rgba(70,10,20,.26)", lw: 1.2, alpha: a, sfx: false });
  g.line(PX(0.395), gy - 0.25 * Hc, PX(0.392), gy - 0.545 * Hc, { col: "rgba(70,10,20,.20)", lw: 1.1, alpha: a, sfx: false });
  g.ellipse(PX(0.520), gy - 0.60 * Hc, L * 0.020, L * 0.007, { fill: "rgba(255,255,255,.55)", alpha: a });
  g.ellipse(PX(0.415), gy - 0.60 * Hc, L * 0.018, L * 0.007, { fill: "rgba(255,255,255,.45)", alpha: a });
  /* 램프 */
  if (o.lights !== false) {
    g.glow(PX(0.975), gy - 0.335 * Hc, L * 0.15, [[0, "rgba(255,238,180,.42)"], [1, "rgba(255,238,180,0)"]], { alpha: a, add: true });
  }
  g.ellipse(PX(0.972), gy - 0.335 * Hc, L * 0.024, L * 0.014, { fill: "#FFF6CF", alpha: a });
  g.ellipse(PX(0.024), gy - 0.335 * Hc, L * 0.018, L * 0.012, { fill: "#FF6A6A", alpha: a });
  /* 손상 */
  if (o.damage > 0) {
    g.ellipse(PX(0.962), gy - 0.42 * Hc, L * 0.040, L * 0.026, { fill: "rgba(40,44,54,.55)", alpha: a * o.damage });
  }
  /* 바퀴 */
  function wheel(lx, spin) {
    var wx = PX(lx), wy = gy - wr;
    g.ellipse(wx, wy, wr, wr, { fill: "#1B2130", alpha: a });
    g.ellipse(wx, wy, wr * 0.97, wr * 0.97, { grad: g.rgrad(wx, wy - wr * 0.2, wr * 0.1, wr, [[0, "#3A4356"], [1, "#161B26"]]), alpha: a });
    g.ellipse(wx, wy, wr * 0.58, wr * 0.58, { grad: g.rgrad(wx, wy, 0, wr * 0.6, [[0, "#F1F5FC"], [0.7, "#C3CFE2"], [1, "#9BABC4"]]), alpha: a });
    for (var s = 0; s < 5; s++) {
      var an = (spin || 0) + s * 1.2566;
      g.line(wx, wy, wx + Math.cos(an) * wr * 0.44, wy + Math.sin(an) * wr * 0.44,
        { col: "#8798B0", lw: Math.max(1.2, wr * 0.11), alpha: a, sfx: false });
    }
    g.ellipse(wx, wy, wr * 0.15, wr * 0.15, { fill: "#6D7F99", alpha: a });
  }
  wheel(0.215, o.spin || 0);
  wheel(0.805, o.spin || 0);
  /* 미러 */
  g.smooth([[PX(0.700), gy - 0.62 * Hc], [PX(0.742), gy - 0.665 * Hc], [PX(0.742), gy - 0.585 * Hc]],
    { fill: mid, alpha: a });
}

function fire(g, o) {
  var cx = o.cx, base = o.baseY, w = o.w, h = o.h, t = o.t, amt = o.amt == null ? 1 : o.amt, a = o.alpha == null ? 1 : o.alpha;
  if (amt <= 0.01) return;
  g.glow(cx, base - h * 0.25, w * 0.85, [[0, "rgba(255,140,40," + (0.30 * amt * a) + ")"], [0.45, "rgba(255,90,30," + (0.12 * amt * a) + ")"], [1, "rgba(255,90,30,0)"]], { add: true });
  var n = 11, i;
  for (i = 0; i < n; i++) {
    var u = i / (n - 1) - 0.5;
    var ph = t * 7.2 + i * 1.9;
    var hh = h * (0.55 + 0.45 * Math.abs(Math.sin(ph))) * (1 - Math.abs(u) * 0.72) * amt;
    if (hh < 2) continue;
    var bx = cx + u * w;
    var bw = w * 0.155;
    var sway = Math.sin(ph * 1.7) * bw * 0.55;
    g.smooth([
      [bx - bw, base], [bx - bw * 0.68, base - hh * 0.42], [bx - bw * 0.18 + sway, base - hh * 0.78],
      [bx + sway * 0.5, base - hh], [bx + bw * 0.55, base - hh * 0.46], [bx + bw, base]
    ], {
      grad: g.grad(0, base - hh, 0, base,
        [[0, "rgba(255,50,60,0)"], [0.32, "rgba(255,80,45,.55)"], [0.68, "rgba(255,158,50,.92)"], [1, "rgba(255,242,170,.98)"]]),
      alpha: a * amt
    });
  }
  /* 심지(밝은 코어) */
  for (i = 0; i < 4; i++) {
    var u2 = (i - 1.5) / 1.5, ph2 = t * 8.6 + i * 2.2;
    var hh2 = h * 0.52 * (0.7 + 0.3 * Math.abs(Math.sin(ph2))) * (1 - Math.abs(u2) * 0.5) * amt;
    var bx2 = cx + u2 * w * 0.34;
    g.smooth([[bx2 - w * 0.05, base], [bx2 - w * 0.02, base - hh2 * 0.5], [bx2 + w * 0.01, base - hh2], [bx2 + w * 0.05, base]],
      { grad: g.grad(0, base - hh2, 0, base, [[0, "rgba(255,220,120,0)"], [1, "rgba(255,246,190,.95)"]]), alpha: a * amt });
  }
  /* 불티 */
  for (i = 0; i < 7; i++) {
    var e = ((t * 0.55 + i * 0.137) % 1);
    var ex = cx + Math.sin(i * 2.1 + t) * w * 0.42, ey = base - h * (0.5 + e * 1.1);
    g.ellipse(ex, ey, 1.6, 1.6, { fill: "rgba(255,214,120," + (0.85 * (1 - e) * amt * a) + ")" });
  }
}

function smoke(g, o) {
  var cx = o.cx, base = o.baseY, w = o.w, t = o.t, amt = o.amt == null ? 1 : o.amt, a = o.alpha == null ? 1 : o.alpha;
  if (amt <= 0.01) return;
  for (var i = 0; i < 7; i++) {
    var ph = ((t * 0.26 + i * 0.143) % 1);
    var r = 11 + ph * 42;
    var sx = cx + (i - 3) * w * 0.077 + Math.sin(t * 1.1 + i) * 6 + ph * 16;
    var sy = base - o.h - ph * 120;
    g.ellipse(sx, sy, r, r * 0.86, {
      grad: g.rgrad(sx, sy, 0, r, [[0, "rgba(104,110,124," + (0.34 * (1 - ph) * amt * a) + ")"], [0.6, "rgba(112,118,132," + (0.22 * (1 - ph) * amt * a) + ")"], [1, "rgba(112,118,132,0)"]])
    });
  }
}

function sparks(g, o) {
  var t = o.t, a = o.amt == null ? 1 : o.amt;
  if (a <= 0.01) return;
  var cx = o.cx, cy = o.cy;
  g.glow(cx, cy, o.r * 1.6, [[0, "rgba(255,245,200," + (0.85 * a) + ")"], [0.35, "rgba(255,190,80," + (0.5 * a) + ")"], [1, "rgba(255,150,40,0)"]], { add: true });
  for (var i = 0; i < 10; i++) {
    var an = i * 0.628 + 0.2;
    var len = o.r * (0.75 + 0.45 * Math.abs(Math.sin(i * 2.3)));
    g.line(cx + Math.cos(an) * o.r * 0.35, cy + Math.sin(an) * o.r * 0.35,
      cx + Math.cos(an) * len, cy + Math.sin(an) * len,
      { col: "rgba(255,236,160," + (0.9 * a) + ")", lw: 2.2, sfx: false });
  }
  for (var j = 0; j < 6; j++) {
    var b = j * 1.05;
    g.ellipse(cx + Math.cos(b) * o.r * 1.15, cy + Math.sin(b) * o.r * 1.15, 2.2, 2.2, { fill: "rgba(255,255,240," + (0.9 * a) + ")" });
  }
}

/* ---- 건물 일러스트 ---- */
function building(g, o) {
  var x = o.x, gy = o.gy, w = o.w, h = o.h, a = o.alpha == null ? 1 : o.alpha;
  var tilt = o.tilt || 0, burn = o.burn || 0, t = o.t || 0;
  if (a <= 0.004) return;
  g.ellipse(x + w * 0.5, gy + 4, w * 0.62, h * 0.05, { fill: "rgba(18,28,50," + (0.16 * a) + ")" });
  g.push();
  if (tilt) { g.move(x + w * 0.5, gy); g.rot(tilt); g.move(-(x + w * 0.5), -gy); }
  if (o.sink) g.move(0, o.sink);
  var dx = w * 0.11;
  /* 옆면(입체) */
  g.poly([[x + w, gy - h], [x + w + dx, gy - h * 0.94], [x + w + dx, gy - h * 0.03], [x + w, gy]],
    { grad: g.grad(x + w, gy - h, x + w + dx, gy, [[0, "#D8C8AE"], [1, "#A28F76"]]), alpha: a });
  g.poly([[x + w + dx * 0.18, gy - h * 0.90], [x + w + dx, gy - h * 0.86], [x + w + dx, gy - h * 0.10], [x + w + dx * 0.18, gy - h * 0.08]],
    { fill: "rgba(90,74,56,.10)", alpha: a });
  /* 정면 */
  g.card(x, gy - h, w, h, {
    r: 6, grad: g.grad(x, gy - h, x + w * 0.4, gy, [[0, "#FFFDF7"], [0.5, "#FFF4DF"], [1, "#F7E4C4"]]),
    alpha: a, shadow: "rgba(30,40,60,.12)", sb: 14, sy: 4, stroke: "rgba(150,130,100,.20)", sw: 1
  });
  /* 옥상 난간 */
  g.rectPx(x - 2, gy - h - 5, w + 4, 7, { fill: "#E7D3B2", alpha: a });
  /* 창문 3 x 3 */
  var cols = 3, rows = 3, i, j;
  for (i = 0; i < cols; i++) {
    for (j = 0; j < rows; j++) {
      var wx = x + w * (0.10 + i * 0.29), wy = gy - h * (0.90 - j * 0.235);
      var ww = w * 0.20, wh = h * 0.155;
      var broken = burn > 0 && ((i + j) % 3 === 0 || burn > 0.6);
      g.card(wx, wy, ww, wh, {
        r: 3, grad: g.grad(wx, wy, wx + ww, wy + wh,
          broken ? [[0, "#3A3F4C"], [1, "#20242E"]] : [[0, "#DCEEFF"], [0.55, "#9CC6F2"], [1, "#5F8FC8"]]),
        alpha: a, shadow: false, stroke: "rgba(255,255,255,.75)", sw: 1.4
      });
      if (!broken) {
        g.smooth([[wx + ww * 0.10, wy + wh * 0.92], [wx + ww * 0.52, wy + wh * 0.08], [wx + ww * 0.66, wy + wh * 0.08], [wx + ww * 0.24, wy + wh * 0.92]],
          { fill: "rgba(255,255,255,.38)", alpha: a });
      }
    }
  }
  /* 1층 상가 (어닝 + 유리) */
  g.rectPx(x, gy - h * 0.20, w, h * 0.20, { fill: "rgba(240,232,216,.9)", alpha: a });
  g.rectPx(x, gy - h * 0.205, w, 4, { fill: "#E2CDA9", alpha: a });
  g.card(x + w * 0.08, gy - h * 0.175, w * 0.58, h * 0.145, {
    r: 3, grad: g.grad(x, gy - h * 0.175, x, gy, [[0, "#CFE6FF"], [1, "#7EA9D8"]]), alpha: a, shadow: false, stroke: "#fff", sw: 1.4
  });
  g.card(x + w * 0.72, gy - h * 0.175, w * 0.18, h * 0.145, {
    r: 3, fill: "#8E6B4A", alpha: a, shadow: false
  });
  /* 간판 */
  g.card(x + w * 0.06, gy - h * 0.315, w * 0.62, h * 0.075, {
    r: 4, grad: g.grad(x, gy - h * 0.315, x + w * 0.62, gy, [[0, "#EF4358"], [1, "#B31E2E"]]), alpha: a, shadow: false
  });
  g.textPx("편의점", x + w * 0.37, gy - h * 0.262, Math.max(7, w * 0.075), "rgba(255,255,255,.96)", a, { align: "center", w: 800 });
  /* 그을음 */
  if (burn > 0) {
    g.card(x, gy - h, w, h, { r: 6, fill: "rgba(30,26,24," + (0.55 * burn * a) + ")", shadow: false });
  }
  /* 금이 간 선 */
  if (o.crack > 0) {
    var cr = o.crack, cpts = [[x + w * 0.30, gy - h * 0.98], [x + w * 0.36, gy - h * 0.74], [x + w * 0.28, gy - h * 0.55], [x + w * 0.40, gy - h * 0.33], [x + w * 0.34, gy - h * 0.08]];
    g.push(); g.fade(a);
    for (var c = 0; c < cpts.length - 1; c++) {
      if (cr < (c + 1) / (cpts.length - 1)) break;
      g.line(cpts[c][0], cpts[c][1], cpts[c + 1][0], cpts[c + 1][1], { col: "rgba(40,30,28,.9)", lw: 2.4, sfx: false });
    }
    g.line(x + w * 0.36, gy - h * 0.74, x + w * 0.62, gy - h * 0.66, { col: "rgba(40,30,28,.8)", lw: 1.8, sfx: false });
    g.pop();
  }
  g.pop();
}

/* 붕괴 잔해 */
function debris(g, o) {
  var t = o.t, p = o.p, a = o.alpha == null ? 1 : o.alpha;
  if (p <= 0) return;
  var px = o.x, gy = o.gy, w = o.w;
  for (var i = 0; i < 5; i++) {
    var d = i * 0.055;
    var q = cl01((p - d) / (1 - d));
    if (q <= 0) continue;
    var dx0 = px + w * (0.16 + (i % 4) * 0.21), dy0 = gy - o.h * (0.86 - 0.10 * i);
    var drop = (o.h * 0.80 + i * 6) * q * q;
    var rot = q * (0.7 + i * 0.25) * (i % 2 ? -1 : 1);
    var sz = Math.max(7, w * (0.080 + (i % 3) * 0.022));
    g.push();
    g.move(dx0 + q * (i % 2 ? 16 : -10), dy0 + drop);
    g.rot(rot);
    g.rectPx(-sz / 2, -sz / 2, sz, sz * 1.25, { fill: i % 2 ? "#D8C7AC" : "#C4B49A", alpha: a * (1 - q * 0.15) });
    g.rectPx(-sz / 2, -sz / 2, sz, sz * 0.35, { fill: "rgba(255,255,255,.5)", alpha: a });
    g.pop();
  }
  /* 먼지 */
  g.ellipse(px + w * 0.5, gy - 6, w * (0.5 + 0.3 * p), o.h * 0.10 * p, { fill: "rgba(190,178,158," + (0.45 * p * a) + ")" });
  g.ellipse(px + w * 0.28, gy - 12, w * 0.26 * p, o.h * 0.06 * p, { fill: "rgba(210,198,178," + (0.5 * p * a) + ")" });
}

/* 잔해 더미 */
function rubble(g, o) {
  var a = o.alpha == null ? 1 : o.alpha;
  if (a <= 0.004) return;
  var x = o.x, gy = o.gy, w = o.w, h = o.h;
  g.smooth([[x, gy], [x + w * 0.12, gy - h * 0.55], [x + w * 0.3, gy - h * 0.75], [x + w * 0.5, gy - h * 0.9],
    [x + w * 0.72, gy - h * 0.6], [x + w * 0.88, gy - h * 0.4], [x + w, gy]],
    { grad: g.grad(0, gy - h, 0, gy, [[0, "#B9AB93"], [1, "#8C7F6A"]]), alpha: a });
  for (var i = 0; i < 6; i++) {
    g.rectPx(x + w * (0.06 + i * 0.15), gy - h * (0.18 + (i % 3) * 0.12), w * 0.10, h * 0.16, { fill: "rgba(60,54,46,.30)", alpha: a });
  }
}
