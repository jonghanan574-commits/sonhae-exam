/* ================= 영상 설명 장면(컬러 인포그래픽) =================
   각 seg 는 대본 한 문장(chunk)에 대응한다.
   판서는 g.k(t, "대본에 실제로 나오는 말") 로 그 말이 나오는 시점에 맞춰 나타난다.
   → 말과 글씨가 0.2초 이내로 붙는다. 글씨·선 떨림 없음.
*/
var VOD_SCENES = (function () {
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

/* ================= 1회 1번 — 청구권대위 · 잔존물대위 ================= */
function scene1() {
  return {
    key: "q1", sub: "청구권대위 · 잔존물대위", audio: "assets/vod/r1_q1_v6.mp3", segs: [
      /* 0. 도입 */
      {
        s: 0, cap: "1회 1번 — 청구권대위 · 잔존물대위", d: [function (g, t) {
          kick(g, t, "1회 1번 · 손해보험", P.blue);
          var k = g.k(t, "청구권대위");
          g.card(X(g, 0.07), Y(g, 0.105), X(g, 0.86), Y(g, 0.315), {
            r: 24, grad: g.grad(X(g, 0.07), Y(g, 0.105), X(g, 0.93), Y(g, 0.42),
              [[0, "#FFFFFF"], [0.55, "#F3F8FF"], [1, "#E7F0FF"]]),
            stroke: "#D5E4FF", sw: 1.5, shadow: "rgba(35,80,180,.13)", sb: 26, sy: 10, alpha: k.a
          });
          star(g, X(g, 0.14), Y(g, 0.150), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.86), Y(g, 0.150), X(g, 0.024), k, P.amber);
          g.text("청구권대위", 0.5, 0.210, 0.078, P.ink, k, { align: "center", w: 900, ul: true, ulc: P.blue });
          g.text("vs   잔존물대위", 0.5, 0.285, 0.048, P.blueD, k, { align: "center", w: 800 });
          g.text("비슷한 이름, 다른 시점", 0.5, 0.355, 0.030, P.sub, k, { align: "center", w: 700 });
        }]
      },
      /* 1. 단골 */
      {
        s: 1, cap: "이름만 비슷한 시험 단골 유형", d: [function (g, t) {
          var k = g.k(t, "이름만 비슷");
          cardBox(g, k, 0.07, 0.455, 0.86, 0.120, { fill: "#FFF8E8", stroke: "#FFDF9E" });
          star(g, X(g, 0.14), Y(g, 0.515), X(g, 0.025), k, P.amber);
          star(g, X(g, 0.86), Y(g, 0.515), X(g, 0.025), k, P.amber);
          g.text("★ 시험 단골 유형 ★", 0.5, 0.502, 0.034, "#8A5A00", k, { align: "center", w: 900 });
          g.text("이름만 비슷해 매번 모습을 바꿔 나옵니다", 0.5, 0.546, 0.024, "#A9791F", k, { align: "center", w: 700, maxW: 0.68 });
        }]
      },
      /* 2. 2분 */
      {
        s: 2, cap: "딱 2분만 집중 — 오늘 확실히 끝", d: [function (g, t) {
          var k = g.k(t, "오늘 이거", 0);
          badge(g, t, 0.35, 0.605, 0.30, 0.062, "오늘 2분", P.blue, k, 0.021);
          note(g, t, "딱 2분만 집중하면 이 유형은 끝납니다", 0.705, 0.032, P.ink2, "딱 2분만", { fb: .2 });
          note(g, t, "청구권대위 = 지급한 때 · 잔존물대위 = 전부 지급한 때", 0.765, 0.023, P.sub, null, { fb: .5 });
        }]
      },
      /* 3. 대위 원리 */
      {
        s: 3, np: true, cap: "대위 = 보험금을 낸 뒤 청구권을 대신 받는 것", d: [function (g, t) {
          kick(g, t, "대위란?", P.blue);
          h1(g, t, "보험금을 낸 뒤,", 0.135, 0.046, P.ink, "대위가 뭐냐");
          h1(g, t, "청구권을 대신 받는다", 0.190, 0.046, P.blueD, "대위가 뭐냐", { ul: true, ulc: P.blue });
          var k1 = g.k(t, "보험회사가 보험금을"), k2 = g.k(t, "보험금을 내주고"), k3 = g.k(t, "대신 받아가는");
          cardBox(g, k1, 0.13, 0.255, 0.48, 0.100, { fill: "#FFF1F3", stroke: "#FFC9D1" });
          g.text("가해자", 0.37, 0.312, 0.030, P.redD, k1, { align: "center", w: 900 });
          g.text("손해를 물어야 할 상대", 0.37, 0.339, 0.020, "#A85663", k1, { align: "center", w: 700 });
          g.arrow(X(g, 0.37), Y(g, 0.357), X(g, 0.37), Y(g, 0.384), { col: P.faint, lw: 2.6, k: k2, sfx: false });
          g.text("손해", 0.405, 0.378, 0.020, P.faint, k2, { w: 700 });
          cardBox(g, k2, 0.13, 0.390, 0.48, 0.086, { fill: "#F1F7FF", stroke: "#C7DCFA" });
          g.text("내 차 · 피해", 0.37, 0.443, 0.028, P.blueD, k2, { align: "center", w: 800 });
          g.arrow(X(g, 0.37), Y(g, 0.479), X(g, 0.37), Y(g, 0.506), { col: P.green, lw: 2.6, k: k3, sfx: false });
          g.text("보험금 지급", 0.405, 0.500, 0.020, P.greenD, k3, { w: 700 });
          cardBox(g, k3, 0.13, 0.512, 0.48, 0.090, { grad: g.grad(X(g, 0.13), Y(g, 0.512), X(g, 0.61), Y(g, 0.602), [[0, "#16306E"], [1, "#2F6BFF"]]), stroke: "rgba(0,0,0,0)" });
          g.text("보험회사", 0.37, 0.570, 0.030, "#fff", k3, { align: "center", w: 900 });
          var k4 = g.k(t, "청구할 권리를");
          g.arrow(X(g, 0.645), Y(g, 0.556), X(g, 0.645), Y(g, 0.318), { col: P.orange, lw: 3.2, k: k4, sfx: false });
          g.text("청구권", 0.76, 0.415, 0.024, P.orange, k4, { align: "center", w: 800 });
          g.text("대위", 0.76, 0.452, 0.024, P.orange, k4, { align: "center", w: 800 });
          note(g, t, "보험사가 가해자에게 청구할 권리를 대신 받아가는 것", 0.665, 0.027, P.ink2, "대신 받아가는");
        }]
      },
      /* 4. 내 권리를 대신 */
      {
        s: 4, cap: "내 권리를 보험사가 대신 행사", d: [function (g, t) {
          var k = g.k(t, "내 권리를");
          cardBox(g, k, 0.07, 0.706, 0.86, 0.115, { fill: "#FFFFFF", stroke: "#D9E5FA" });
          g.text("내 권리를", 0.5, 0.752, 0.028, P.sub, k, { align: "center", w: 700 });
          g.text("보험사가 대신 행사", 0.5, 0.798, 0.034, P.ink, k, { align: "center", w: 900, ul: true, ulc: P.blue });
          g.cue(t, k.t0 + 0.15, "chime");
        }]
      },
      /* 5. 언제 넘어가나 */
      {
        s: 5, np: true, cap: "언제 권리가 넘어가나 — 여기가 핵심", d: [function (g, t) {
          kick(g, t, "핵심 원리", P.blue);
          h1(g, t, "언제 권리가 넘어가나?", 0.150, 0.056, P.ink, "그런데 여기서");
          note(g, t, "사고가 난 때? 계약한 때? — 이 시점을 바꿔서 냅니다", 0.205, 0.025, P.sub, "언제");
        }]
      },
      /* 6. 두 시점 카드 */
      {
        s: 6, cap: "청구권대위 '지급한 때' · 잔존물은 '전부'", d: [function (g, t) {
          var k1 = g.k(t, "청구권대위는"), k2 = g.k(t, "잔존물대위는");
          cardBox(g, k1, 0.07, 0.270, 0.86, 0.185, { fill: "#F2F7FF", stroke: "#BBD4FF", sw: 1.6 });
          g.rectPx(X(g, 0.07), Y(g, 0.270), 6, Y(g, 0.185), { fill: P.blue, alpha: k1.a });
          star(g, X(g, 0.145), Y(g, 0.362), X(g, 0.025), k1, P.amber);
          star(g, X(g, 0.855), Y(g, 0.362), X(g, 0.025), k1, P.amber);
          g.text("청구권대위", 0.5, 0.332, 0.028, P.blueD, k1, { align: "center", w: 800 });
          g.text("보험금을 지급한 때", 0.5, 0.408, 0.044, P.ink, k1, { align: "center", w: 900, ul: true, ulc: P.blue });
          cardBox(g, k2, 0.07, 0.480, 0.86, 0.185, { fill: "#F7F3FF", stroke: "#D3C4FF", sw: 1.6 });
          g.rectPx(X(g, 0.07), Y(g, 0.480), 6, Y(g, 0.185), { fill: P.purple, alpha: k2.a });
          star(g, X(g, 0.145), Y(g, 0.572), X(g, 0.025), k2, P.amber);
          star(g, X(g, 0.855), Y(g, 0.572), X(g, 0.025), k2, P.amber);
          g.text("잔존물대위", 0.5, 0.542, 0.028, "#5B3BE0", k2, { align: "center", w: 800 });
          g.text("전부 지급한 때", 0.5, 0.618, 0.044, P.ink, k2, { align: "center", w: 900, ul: true, ulc: P.purple });
          g.cue(t, k2.t0 + 0.25, "chime");
        }]
      },
      /* 7. 한 줄 */
      {
        s: 7, cap: "청구는 지급! 잔존물은 전부!", d: [function (g, t) {
          var k = g.k(t, "청구는 지급");
          g.card(X(g, 0.07), Y(g, 0.635), X(g, 0.86), Y(g, 0.225), {
            r: 22, grad: g.grad(X(g, 0.07), Y(g, 0.635), X(g, 0.93), Y(g, 0.86), [[0, "#0F2A66"], [0.6, "#1B45B8"], [1, "#2F6BFF"]]),
            shadow: "rgba(24,60,170,.32)", sb: 26, sy: 10, alpha: k.a
          });
          g.text("한 줄로 외우세요", 0.5, 0.685, 0.022, "#9FC0FF", k, { align: "center", w: 800 });
          g.text("청구는 지급", 0.5, 0.757, 0.046, "#fff", k, { align: "center", w: 900 });
          g.text("잔존물은 전부!", 0.5, 0.827, 0.046, P.yellow, k, { align: "center", w: 900 });
          g.cue(t, k.t0 + 0.35, "chime");
        }]
      },
      /* 8. 사례 무대 */
      {
        s: 8, np: true, cap: "실전 사례 — 신호 위반 차량과 내 차", d: [function (g, t) {
          kick(g, t, "실전 사례", P.red);
          note(g, t, "이제 실제 사례로 확인해 봅니다", 0.098, 0.024, P.sub, "실제 사례");
          var k = g.k(t, "사례");
          var W = g.W, gy = Y(g, 0.545);
          road(g, Y(g, 0.470));
          car(g, { cx: W * 0.645, gy: gy, L: W * 0.40, dir: -1, spin: 0, top: "#7FB6FF", mid: "#2F6BFF", dark: "#123FA8", alpha: k.a });
        }]
      },
      /* 9. 충돌 + 화재 */
      {
        s: 9, cap: "쾅! 들이받고 — 내 차에 불이 활활", d: [function (g, t) {
          var kStart = g.k(t, "가해 차량"), kC = g.k(t, "들이받"), kF = g.k(t, "불이 활활");
          var W = g.W, gy = Y(g, 0.545);
          var L = W * 0.40, Hc = L * 0.34;
          var cxMy = W * 0.645, cxAway = W * 0.235;
          var tC = kC.t0, t0 = kStart.t0;
          var appr = t <= tC ? ei(cl01((t - t0) / Math.max(0.9, tC - t0))) : 1;
          var since = t - tC;
          var shake = (since > 0 && since < 0.55) ? Math.sin(since * 62) * 7 * (1 - since / 0.55) : 0;
          var pushMy = since > 0 ? Math.min(W * 0.045, since * W * 0.09) : 0;
          var recA = since > 0 ? Math.min(W * 0.030, since * W * 0.07) : 0;
          var cxA = lerp(-W * 0.34, cxAway, appr) - recA;
          g.push();
          g.move(shake, 0);
          car(g, { cx: cxA, gy: gy, L: L, dir: 1, spin: t * 9, top: "#FF9B6B", mid: "#F2542D", dark: "#A82A12", lights: true });
          car(g, { cx: cxMy + pushMy, gy: gy, L: L, dir: -1, spin: 0, top: "#7FB6FF", mid: "#2F6BFF", dark: "#123FA8", damage: since > 0 ? 1 : 0 });
          g.pop();
          if (appr < 1) {
            for (var i = 0; i < 3; i++) g.line(cxA - L * 0.55 - i * 12, gy - Hc * (0.35 + i * 0.16),
              cxA - L * 0.55 - i * 12 - W * 0.10, gy - Hc * (0.35 + i * 0.16),
              { col: "rgba(120,150,200,.45)", lw: 3, sfx: false, alpha: 1 - appr });
          }
          if (since > 0 && since < 0.8) {
            var amt = 1 - since / 0.8;
            sparks(g, { cx: cxMy - L * 0.5, cy: gy - Hc * 0.55, r: W * (0.080 + 0.07 * (1 - amt)), amt: amt, t: t });
            if (since > 0 && since < 0.9) {
              var ba = Math.max(0, 1 - since / 0.9);
              g.text("쾅!", 0.445, 0.408 - (1 - ba) * 0.010, 0.078, "#E5252A", { a: ba, p: 1 }, { align: "center", w: 900, sh: "rgba(255,255,255,.95)" });
              g.text("!", 0.535, 0.395, 0.060, "#FFB43D", { a: ba, p: 1 }, { align: "center", w: 900 });
            }
            if (since < 0.18) g.glow(cxMy - L * 0.5, gy - Hc * 0.55, W * 0.16, [[0, "rgba(255,255,240," + (0.75 * (1 - since / 0.18)) + ")"], [0.5, "rgba(255,220,140," + (0.35 * (1 - since / 0.18)) + ")"], [1, "rgba(255,200,120,0)"]], { add: true });
          }
          var fAmt = cl01((t - kF.t0) / 0.7);
          if (fAmt > 0) {
            var fcx = cxMy + pushMy - L * 0.22;
            fire(g, { cx: fcx, baseY: gy - Hc * 0.48, w: W * 0.115, h: W * 0.165, t: t, amt: fAmt });
            fire(g, { cx: fcx + W * 0.070, baseY: gy - Hc * 0.88, w: W * 0.060, h: W * 0.085, t: t * 1.15 + 1.3, amt: fAmt * 0.9 });
            smoke(g, { cx: fcx + W * 0.02, baseY: gy - Hc * 0.55, w: W * 0.16, t: t, amt: fAmt * 0.9, h: W * 0.06 });
          }
          /* 라벨 */
          labelChip(g, t, 0.105, 0.548, 0.17, 0.034, "가해 차량", P.redD, kStart, 0.021);
          labelChip(g, t, 0.575, 0.548, 0.14, 0.034, "내 차", P.blueD, kStart, 0.021);
          g.cue(t, tC, "hit");
        }]
      },
      /* 10. 손해 · 지급 */
      {
        s: 10, cap: "손해 5,000만 원 → 보험사가 5,000만 지급", d: [function (g, t) {
          var k = g.k(t, "손해는");
          cardBox(g, k, 0.07, 0.635, 0.40, 0.115, { fill: "#FFF5F6", stroke: "#FFC9D1" });
          g.text("손해", 0.27, 0.678, 0.022, "#B34D5B", k, { align: "center", w: 800 });
          g.text("5,000만 원", 0.27, 0.730, 0.034, P.redD, k, { align: "center", w: 900 });
          var k2 = g.k(t, "보험회사가");
          cardBox(g, k2, 0.505, 0.635, 0.425, 0.115, { fill: "#F1F8FF", stroke: "#BBD8FF" });
          g.text("보험사 지급", 0.717, 0.678, 0.022, P.blueD, k2, { align: "center", w: 800 });
          g.text("5,000만 원", 0.717, 0.730, 0.034, P.blueD, k2, { align: "center", w: 900 });
          g.arrow(X(g, 0.475), Y(g, 0.692), X(g, 0.500), Y(g, 0.692), { col: P.faint, lw: 2.2, k: k2, sfx: false });
          g.cue(t, k2.t0 + 0.2, "chime");
        }]
      },
      /* 11. 청구권 이전 */
      {
        s: 11, np: true, cap: "그 순간 — 보험사가 가해자에게 5,000만 원 청구", d: [function (g, t) {
          kick(g, t, "청구권대위", P.blue);
          h1(g, t, "보험사가 가해자에게 청구", 0.150, 0.046, P.ink, "바로 그 순간", { maxW: 0.86 });
          var k = g.k(t, "보험회사는");
          cardBox(g, k, 0.07, 0.245, 0.31, 0.135, { grad: g.grad(X(g, 0.07), Y(g, 0.245), X(g, 0.38), Y(g, 0.38), [[0, "#16306E"], [1, "#2F6BFF"]]), stroke: "rgba(0,0,0,0)" });
          g.text("보험회사", 0.225, 0.325, 0.030, "#fff", k, { align: "center", w: 900 });
          var k2 = g.k(t, "가해자한테");
          cardBox(g, k2, 0.62, 0.245, 0.31, 0.135, { fill: "#FFF1F3", stroke: "#FFC9D1" });
          g.text("가해자", 0.775, 0.325, 0.030, P.redD, k2, { align: "center", w: 900 });
          g.arrow(X(g, 0.40), Y(g, 0.312), X(g, 0.60), Y(g, 0.312), { col: P.orange, lw: 3.6, k: k2, sfx: false });
          g.text("5,000만 원 청구", 0.5, 0.290, 0.023, P.orange, k2, { align: "center", w: 900 });
          note(g, t, "보험금을 낸 그 순간, 청구할 권리가 보험사로 넘어옵니다", 0.430, 0.026, P.ink2, "청구할 권리를");
          var k3 = g.k(t, "지급한 때입니다");
          var y = 0.520;
          g.line(X(g, 0.12), Y(g, y), X(g, 0.88), Y(g, y), { col: "#D8E2F5", lw: 3, sfx: false, alpha: k3.a });
          var steps = [["사고", 0.12], ["보험금 지급", 0.38], ["청구권 이전", 0.64]];
          for (var i = 0; i < 3; i++) {
            g.ellipse(X(g, steps[i][1] + 0.04), Y(g, y), X(g, 0.019), X(g, 0.019), { fill: i === 1 ? P.blue : "#fff", stroke: P.blue, sw: 2, alpha: k3.a });
            g.text(steps[i][0], steps[i][1] + 0.04, y + 0.052, 0.021, i === 1 ? P.blueD : P.sub, k3, { align: "center", w: 800 });
          }
          g.cue(t, k3.t0 + 0.6, "chime");
        },
          function (g, t) {
            var k = g.k(t, "이게 청구권대위");
            cardBox(g, k, 0.07, 0.640, 0.86, 0.170, {
              grad: g.grad(X(g, 0.07), Y(g, 0.640), X(g, 0.93), Y(g, 0.810), [[0, "#FFF8E6"], [1, "#FFEFC2"]]), stroke: "#FFD98A", sw: 1.6
            });
            star(g, X(g, 0.145), Y(g, 0.725), X(g, 0.024), k, P.amber);
            star(g, X(g, 0.855), Y(g, 0.725), X(g, 0.024), k, P.amber);
            g.text("이게 바로", 0.5, 0.690, 0.024, "#A9791F", k, { align: "center", w: 800 });
            g.text("청구권대위 · 지급한 때", 0.5, 0.767, 0.038, "#7A4B00", k, { align: "center", w: 900, ul: true, ulc: P.amber });
            g.cue(t, k.t0 + 0.25, "chime");
          }]
      },
      /* 12. 잔존물 */
      {
        s: 12, np: true, cap: "잔존물 = 불탄 차에 남은 멀쩡한 부품", d: [function (g, t) {
          kick(g, t, "잔존물", P.purple);
          h1(g, t, "불탄 차에 남은 부품", 0.148, 0.048, P.ink, "불탄 차");
          var k = g.k(t, "불탄 차");
          var L = g.W * 0.44, gy = Y(g, 0.545), cx = X(g, 0.50);
          car(g, { cx: cx, gy: gy, L: L, dir: 1, top: "#8E8B85", mid: "#5E5A55", dark: "#33302C", glass0: "#6E6B66", glass1: "#37342F", alpha: k.a, damage: 1 });
          smoke(g, { cx: cx, baseY: gy - L * 0.20, w: L * 0.5, t: t, amt: 0.35 * k.a, h: L * 0.12 });
          var k2 = g.k(t, "멀쩡한 부품");
          var marks = [0.205, 0.795, 0.60, 0.94];
          for (var i = 0; i < marks.length; i++) {
            var mx = cx + (marks[i] - 0.5) * L;
            g.ellipse(mx, gy - L * 0.096, L * 0.125, L * 0.125, { stroke: P.purple, sw: 2, fill: "rgba(123,92,255,.10)", alpha: k2.a });
          }
          g.text("멀쩡한 부품 = 잔존물", 0.5, 0.660, 0.036, P.purple, k2, { align: "center", w: 900, ul: true, ulc: P.purple });
          note(g, t, "불에 타고도 남아 있는 부품의 가치까지 계산합니다", 0.720, 0.026, P.ink2, "이걸 잔존물", { fb: .4 });
        }]
      },
      /* 13. 전부 지급 → 소유권 */
      {
        s: 13, cap: "전부 지급하면 잔존물 소유권도 보험사로", d: [function (g, t) {
          var k = g.k(t, "전부 지급하고");
          cardBox(g, k, 0.07, 0.755, 0.86, 0.150, { fill: "#F7F3FF", stroke: "#D3C4FF", sw: 1.5 });
          star(g, X(g, 0.145), Y(g, 0.830), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.830), X(g, 0.024), k, P.amber);
          g.text("전부 지급하면", 0.5, 0.807, 0.026, "#5B3BE0", k, { align: "center", w: 800 });
          g.text("잔존물 소유권도 보험사로", 0.5, 0.865, 0.034, P.ink, k, { align: "center", w: 900, maxW: 0.62 });
          g.cue(t, k.t0 + 0.4, "chime");
        }]
      },
      /* 14. 일부만 지급 */
      {
        s: 14, np: true, cap: "일부만 지급? → 보험사만 이득 → 그래서 '전부'", d: [function (g, t) {
          kick(g, t, "함정", P.red);
          h1(g, t, "일부만 지급하면?", 0.155, 0.056, P.ink, "일부만 줬는데");
          var k1 = g.k(t, "일부만 줬는데");
          cardBox(g, k1, 0.07, 0.255, 0.40, 0.230, { fill: "#FFF1F3", stroke: "#FFC9D1", sw: 1.6 });
          g.text("일부 지급", 0.27, 0.310, 0.024, "#B34D5B", k1, { align: "center", w: 800 });
          g.cross(X(g, 0.27), Y(g, 0.380), X(g, 0.045), P.red, k1);
          g.text("보험사만 이득", 0.27, 0.455, 0.030, P.redD, k1, { align: "center", w: 900, maxW: 0.34 });
          var k2 = g.k(t, "그래서");
          cardBox(g, k2, 0.53, 0.255, 0.40, 0.230, { fill: "#F0FBF6", stroke: "#9FE3C4", sw: 1.6 });
          g.text("전부 지급", 0.73, 0.310, 0.024, P.greenD, k2, { align: "center", w: 800 });
          g.check(X(g, 0.73), Y(g, 0.380), X(g, 0.045), P.green, k2);
          g.text("그래서 '전부'", 0.73, 0.455, 0.030, P.greenD, k2, { align: "center", w: 900, maxW: 0.34 });
          g.arrow(X(g, 0.485), Y(g, 0.370), X(g, 0.515), Y(g, 0.370), { col: P.faint, lw: 2.4, k: k2, sfx: false });
          cardBox(g, k2, 0.07, 0.545, 0.86, 0.150, { fill: "#FFFFFF", stroke: "#D9E5FA" });
          star(g, X(g, 0.145), Y(g, 0.620), X(g, 0.024), k2, P.amber);
          star(g, X(g, 0.855), Y(g, 0.620), X(g, 0.024), k2, P.amber);
          g.text("잔존물대위의 시점", 0.5, 0.596, 0.022, P.sub, k2, { align: "center", w: 700 });
          g.text("보험금을 전부 지급한 때", 0.5, 0.652, 0.036, P.purple, k2, { align: "center", w: 900, ul: true, ulc: P.purple, maxW: 0.62 });
          note(g, t, "값을 다 치렀으니까 잔존물도 보험사 것 — 이 논리 하나면 끝", 0.742, 0.025, P.sub, "일부만 줬는데", { fb: .4 });
        }]
      },
      /* 15. 보기 1 */
      {
        s: 15, np: true, cap: "보기 ① 사고 발생 때 → ✗", d: [function (g, t) {
          kick(g, t, "보기 비교", P.blue);
          h1(g, t, "정답을 골라 보세요", 0.145, 0.042, P.ink, "보기 한번");
          optCard(g, t, 1, 0.215, "보험사고가 발생한 때", 0, "아직 지급 전 → 권리 이전 X");
        }]
      },
      /* 16. 보기 2 = 정답 */
      {
        s: 16, cap: "보기 ② 지급한 때 → ✓ 정답", d: [function (g, t) {
          optCard(g, t, 2, 0.340, "보험금을 지급한 때", 1, "청구권대위의 시점 → 정답");
          var k = g.k(t, "정답");
          answerBar(g, t, 0.470, "정답 ②   보험금을 지급한 때", k, "chime");
        }]
      },
      /* 17. 보기 3 */
      {
        s: 17, cap: "보기 ③ 전부 지급한 때 → ✗", d: [function (g, t) {
          optCard(g, t, 3, 0.600, "보험금을 전부 지급한 때", 0, "잔존물대위의 시점 → 이 문제에선 오답");
        }]
      },
      /* 18. 보기 4 */
      {
        s: 18, cap: "보기 ④ 계약 체결 때 → ✗ / 정답 ②", d: [function (g, t) {
          optCard(g, t, 4, 0.725, "보험계약이 체결된 때", 0, "계약만 하고 사고도 안 남 → X");
          note(g, t, "정답 ② — 청구권대위는 '지급한 때'", 0.865, 0.026, P.blueD, "넘어갈 리가", { fb: .6 });
        }]
      },
      /* 19. 인보험 */
      {
        s: 19, np: true, cap: "함정 — 인보험은 원칙적으로 대위 X", d: [function (g, t) {
          kick(g, t, "함정 포인트", P.red);
          var k = g.k(t, "여기서 함정");
          star(g, X(g, 0.145), Y(g, 0.215), X(g, 0.026), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.215), X(g, 0.026), k, P.amber);
          g.text("인보험은", 0.5, 0.175, 0.056, P.ink, k, { align: "center", w: 900 });
          g.text("대위 X", 0.5, 0.275, 0.084, P.red, k, { align: "center", w: 900, ul: true, ulc: P.red });
          var k2 = g.k(t, "생명보험이나 상해보험");
          cardBox(g, k2, 0.07, 0.360, 0.40, 0.095, { fill: "#FFFFFF", stroke: "#E6EDF9" });
          g.text("생명보험", 0.245, 0.420, 0.030, P.ink, k2, { align: "center", w: 800 });
          cardBox(g, k2, 0.53, 0.360, 0.40, 0.095, { fill: "#FFFFFF", stroke: "#E6EDF9" });
          g.text("상해보험", 0.705, 0.420, 0.030, P.ink, k2, { align: "center", w: 800 });
          g.cross(X(g, 0.432), Y(g, 0.408), X(g, 0.019), P.red, k2);
          g.cross(X(g, 0.892), Y(g, 0.408), X(g, 0.019), P.red, k2);
          note(g, t, "원칙적으로 대위가 적용되지 않습니다", 0.505, 0.028, P.ink2, "원칙적으로");
        }]
      },
      /* 20. 왜? 손해보험에만 */
      {
        s: 20, cap: "생명·신체는 금액으로 못 정한다 → 대위는 손해보험만", d: [function (g, t) {
          var k = g.k(t, "생명과 신체");
          cardBox(g, k, 0.07, 0.565, 0.86, 0.105, { fill: "#FFF8E8", stroke: "#FFDF9E" });
          g.text("생명 · 신체는 금액으로 딱 정할 수 없기 때문", 0.5, 0.628, 0.027, "#8A5A00", k, { align: "center", w: 800, maxW: 0.80 });
          var k2 = g.k(t, "대위는 손해보험");
          cardBox(g, k2, 0.07, 0.690, 0.86, 0.115, { grad: g.grad(X(g, 0.07), Y(g, 0.690), X(g, 0.93), Y(g, 0.805), [[0, "#0F2A66"], [1, "#2F6BFF"]]), stroke: "rgba(0,0,0,0)" });
          star(g, X(g, 0.145), Y(g, 0.747), X(g, 0.024), k2, P.yellow);
          star(g, X(g, 0.855), Y(g, 0.747), X(g, 0.024), k2, P.yellow);
          g.text("대위는 손해보험에만", 0.5, 0.762, 0.038, "#fff", k2, { align: "center", w: 900 });
          g.cue(t, k2.t0 + 0.2, "chime");
        }]
      },
      /* 21. 정리 */
      {
        s: 21, np: true, cap: "정리 — 청구는 지급 · 잔존물은 전부 · 인보험 X", d: [function (g, t) {
          kick(g, t, "정리", P.green);
          h1(g, t, "★ 이 한 줄이면 끝 ★", 0.150, 0.044, P.ink, "마지막 정리");
          var rows = [
            ["청구는 지급", "청구권대위 = 보험금을 지급한 때", P.blue],
            ["잔존물은 전부", "잔존물대위 = 전부 지급한 때", P.purple],
            ["인보험은 X", "생명·상해보험에는 대위 적용 X", P.red]
          ];
          var ph = ["청구는 지급", "잔존물은 전부", "인보험은 엑스"];
          for (var i = 0; i < rows.length; i++) {
            var k = g.k(t, ph[i]);
            var y = 0.255 + i * 0.165;
            cardBox(g, k, 0.07, y, 0.86, 0.135, { fill: "#FFFFFF", stroke: "#E2EAF7" });
            g.rectPx(X(g, 0.07), Y(g, y), 6, Y(g, 0.135), { fill: rows[i][2], alpha: k.a });
            star(g, X(g, 0.145), Y(g, y + 0.067), X(g, 0.022), k, P.amber);
            star(g, X(g, 0.855), Y(g, y + 0.067), X(g, 0.022), k, P.amber);
            g.text(rows[i][0], 0.5, y + 0.062, 0.036, rows[i][2], k, { align: "center", w: 900 });
            g.text(rows[i][1], 0.5, y + 0.105, 0.022, P.sub, k, { align: "center", w: 700, maxW: 0.60 });
            if (i === 2) g.cue(t, k.t0 + 0.15, "chime");
          }
          var kk = g.k(t, "이 유형은");
          g.text("이 유형은 절대 안 틀립니다!", 0.5, 0.820, 0.032, P.ink, kk, { align: "center", w: 900 });
        }]
      }
    ]
  };
}

/* 가로 막대 */
function hbar(g, t, x, y, w, h, frac, col, k, label, val) {
  var a = k ? k.a : 1, p = k ? k.p : 1;
  g.card(X(g, x), Y(g, y), X(g, w), Y(g, h), { r: h * g.H / 2, fill: "#EDF1F9", shadow: false, alpha: a });
  var fw = w * frac * eo(p);
  if (fw > 0.002) {
    g.card(X(g, x), Y(g, y), X(g, fw), Y(g, h), {
      r: h * g.H / 2, grad: g.grad(X(g, x), Y(g, y), X(g, x + fw), Y(g, y), [[0, col], [1, col]]),
      fill: col, shadow: "rgba(20,40,90,.16)", sb: 10, sy: 3, alpha: a
    });
  }
  if (label) g.text(label, x, y - 0.010, 0.024, P.sub, k, { w: 800 });
  if (val) g.text(val, x + w, y + h * 0.5 + 0.009, 0.026, col, k, { w: 900, align: "right" });
}

/* ================= 1회 2번 — 보험가액 · 가입금액 · 손해액 ================= */
function scene2() {
  return {
    key: "q2", sub: "보험가액 · 가입금액 · 손해액", audio: "assets/vod/r1_q2_v6.mp3", segs: [
      /* 0. 도입 */
      {
        s: 0, cap: "1회 2번 — 보험가액 · 가입금액 · 손해액", d: [function (g, t) {
          kick(g, t, "1회 2번 · 손해보험", P.green);
          h1(g, t, "세 단어,", 0.160, 0.068, P.ink, "보험가액", { maxW: 0.86 });
          h1(g, t, "이렇게 다릅니다", 0.230, 0.066, P.greenD, "보험가액", { maxW: 0.86 });
          var items = [["보험가액", "사고 시점의 시가", P.blue, "보험가액"], ["가입금액", "계약서의 최고 한도", P.green, "가입금액"], ["손해액", "실제로 입은 손해", P.orange, "손해액"]];
          for (var i = 0; i < 3; i++) {
            var kk = g.k(t, items[i][3]);
            var y = 0.330 + i * 0.125;
            cardBox(g, kk, 0.07, y, 0.86, 0.100, { fill: "#FFFFFF", stroke: "#E6EDF9" });
            g.rectPx(X(g, 0.07), Y(g, y), 6, Y(g, 0.100), { fill: items[i][2], alpha: kk.a });
            star(g, X(g, 0.145), Y(g, y + 0.050), X(g, 0.020), kk, P.amber);
            star(g, X(g, 0.855), Y(g, y + 0.050), X(g, 0.020), kk, P.amber);
            g.text(items[i][0], 0.5, y + 0.048, 0.032, items[i][2], kk, { align: "center", w: 900 });
            g.text(items[i][1], 0.5, y + 0.083, 0.023, P.sub, kk, { align: "center", w: 700 });
          }
        }]
      },
      /* 1. 한 방에 */
      {
        s: 1, cap: "세 단어 — 오늘 한 방에 정리", d: [function (g, t) {
          var k = g.k(t, "이 세 단어");
          g.text("오늘 한 방에 정리해 드립니다", 0.5, 0.760, 0.034, P.ink, k, { align: "center", w: 900 });
          note(g, t, "숫자만 바꿔서 내는 게 이 문제의 전부입니다", 0.812, 0.026, P.sub, "이 세 단어");
        }]
      },
      /* 2. 보험가액 */
      {
        s: 2, np: true, cap: "보험가액 = 사고 시점의 시가", d: [function (g, t) {
          kick(g, t, "용어 정리", P.blue);
          var k = g.k(t, "먼저 보험가액");
          cardBox(g, k, 0.07, 0.120, 0.86, 0.158, { fill: "#F2F7FF", stroke: "#BBD4FF", sw: 1.6 });
          star(g, X(g, 0.145), Y(g, 0.199), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.199), X(g, 0.024), k, P.amber);
          g.text("보험가액", 0.5, 0.166, 0.026, P.blueD, k, { align: "center", w: 800 });
          g.text("사고 시점의 시가", 0.5, 0.224, 0.040, P.ink, k, { align: "center", w: 900, ul: true, ulc: P.blue });
          g.text("그 물건이 실제로 얼마짜리냐", 0.5, 0.260, 0.021, P.sub, k, { align: "center", w: 700, maxW: 0.65 });
        }]
      },
      /* 3. 계약 시점 X */
      {
        s: 3, cap: "계약할 때 가격 X → 사고 시점 가격 O", d: [function (g, t) {
          var k = g.k(t, "계약할 때");
          cardBox(g, k, 0.07, 0.300, 0.86, 0.075, { fill: "#FFF8E8", stroke: "#FFDF9E" });
          g.text("★ 계약할 때 가격 X → 사고 시점의 가격 O", 0.5, 0.347, 0.025, "#8A5A00", k, { align: "center", w: 900, maxW: 0.80 });
        }]
      },
      /* 4. 가입금액 */
      {
        s: 4, cap: "가입금액 = 계약서에 적은 최고 한도", d: [function (g, t) {
          var k = g.k(t, "가입금액은요");
          cardBox(g, k, 0.07, 0.410, 0.86, 0.158, { fill: "#F0FBF6", stroke: "#9FE3C4", sw: 1.6 });
          star(g, X(g, 0.145), Y(g, 0.489), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.489), X(g, 0.024), k, P.amber);
          g.text("가입금액", 0.5, 0.456, 0.026, P.greenD, k, { align: "center", w: 800 });
          g.text("계약서의 최고 한도", 0.5, 0.514, 0.040, P.ink, k, { align: "center", w: 900, ul: true, ulc: P.green });
          g.text("얼마까지 보장받기로 약속했나", 0.5, 0.550, 0.021, P.sub, k, { align: "center", w: 700, maxW: 0.65 });
        }]
      },
      /* 5. 손해액 */
      {
        s: 5, cap: "손해액 = 실제로 입은 손해", d: [function (g, t) {
          var k = g.k(t, "손해액은");
          cardBox(g, k, 0.07, 0.590, 0.86, 0.158, { fill: "#FFF6F1", stroke: "#FFD2BC", sw: 1.6 });
          g.text("손해액", 0.5, 0.636, 0.026, "#B4551B", k, { align: "center", w: 800 });
          g.text("실제로 입은 손해", 0.5, 0.694, 0.040, P.ink, k, { align: "center", w: 900, ul: true, ulc: P.orange });
          g.text("돈으로 계산한 금액", 0.5, 0.730, 0.021, P.sub, k, { align: "center", w: 700, maxW: 0.65 });
        }]
      },
      /* 6. 건물 예시 */
      {
        s: 6, np: true, cap: "시가 1억 건물 = 보험가액 1억", d: [function (g, t) {
          kick(g, t, "실전 예시", P.amber);
          h1(g, t, "시가 1억 원짜리 건물", 0.140, 0.040, P.ink, "시가 1억");
          var k = g.k(t, "이게 보험가액");
          building(g, { x: X(g, 0.075), gy: Y(g, 0.620), w: X(g, 0.335), h: X(g, 0.335) * 1.45, alpha: k.a });
          g.text("시가 1억 원", 0.52, 0.300, 0.034, P.ink, k, { w: 900 });
          g.text("= 보험가액", 0.52, 0.360, 0.034, P.blueD, k, { w: 900, ul: true, ulc: P.blue });
          g.text("건물이 실제로 팔리는 가격", 0.52, 0.405, 0.022, P.sub, k, { w: 700, maxW: 0.42 });
        }]
      },
      /* 7. 사고 때 8천 */
      {
        s: 7, cap: "사고 때 시세 8,000만 → 가액 8,000만", d: [function (g, t) {
          var k = g.k(t, "8천만 원이 됐다");
          g.card(X(g, 0.485), Y(g, 0.430), X(g, 0.44), Y(g, 0.215), { r: 18, fill: "#FFFFFF", stroke: "#D9E5FA", shadow: "rgba(20,36,70,.10)", sb: 18, sy: 6, alpha: k.a });
          g.text("사고 때 시세", 0.525, 0.477, 0.022, P.sub, k, { w: 700 });
          g.text("8,000만 원", 0.525, 0.537, 0.038, P.blueD, k, { w: 900 });
          g.text("→ 보험가액 8,000만 원", 0.525, 0.598, 0.026, P.blue, k, { w: 900 });
          g.arrow(X(g, 0.455), Y(g, 0.420), X(g, 0.455), Y(g, 0.640), { col: P.red, lw: 3, k: k, sfx: false });
        }]
      },
      /* 8. 계약 가격 오답 */
      {
        s: 8, cap: "함정 ① 계약할 때 가격으로 계산 = 오답", d: [function (g, t) {
          var k = g.k(t, "계약할 때 가격으로 계산");
          cardBox(g, k, 0.07, 0.680, 0.86, 0.100, { fill: "#FFF1F3", stroke: "#FFC9D1", sw: 1.6 });
          g.cross(X(g, 0.125), Y(g, 0.730), X(g, 0.022), P.red, k);
          g.text("계약할 때 가격으로 계산하면 → 오답", 0.172, 0.741, 0.027, P.redD, k, { w: 900, maxW: 0.72 });
          g.text("기준은 언제나 사고 시점", 0.5, 0.845, 0.030, P.ink2, k, { align: "center", w: 800 });
          g.text("보험가액 = 사고 때 시가", 0.5, 0.898, 0.030, P.blueD, k, { align: "center", w: 900 });
        }]
      },
      /* 9. 가입금액 8천 */
      {
        s: 9, np: true, cap: "가입금액 8,000만 원으로 계약", d: [function (g, t) {
          kick(g, t, "계산 문제", P.red);
          var k = g.k(t, "8천만 원으로 계약");
          h1(g, t, "가입금액 8,000만 원", 0.145, 0.040, P.ink, "편의점 건물");
          building(g, { x: X(g, 0.075), gy: Y(g, 0.535), w: X(g, 0.27), h: X(g, 0.27) * 1.42, alpha: k.a });
          g.text("편의점 건물", 0.46, 0.300, 0.026, P.sub, k, { w: 800 });
          g.text("가입금액 8,000만", 0.46, 0.365, 0.032, P.greenD, k, { w: 900 });
          g.text("= 보험금 최고 한도", 0.46, 0.408, 0.022, P.faint, k, { w: 700 });
        }]
      },
      /* 10. 전소 */
      {
        s: 10, cap: "전소 · 손해 1억 → 다 받을까? 아니죠", d: [function (g, t) {
          var k2 = g.k(t, "전부 타서");
          var p = cl01((t - k2.t0) / 1.5);
          building(g, { x: X(g, 0.075), gy: Y(g, 0.535), w: X(g, 0.27), h: X(g, 0.27) * 1.42, alpha: 1, burn: cl01(p * 1.3), tilt: -0.05 * p, sink: p * X(g, 0.02), crack: cl01(p * 1.6), t: t });
          debris(g, { x: X(g, 0.075), gy: Y(g, 0.535), w: X(g, 0.27), h: X(g, 0.27) * 1.42, p: p, t: t });
          fire(g, { cx: X(g, 0.175), baseY: Y(g, 0.470), w: X(g, 0.15), h: X(g, 0.17), t: t, amt: cl01(p * 1.5) });
          fire(g, { cx: X(g, 0.265), baseY: Y(g, 0.430), w: X(g, 0.10), h: X(g, 0.13), t: t * 1.1 + 2, amt: cl01(p * 1.5) });
          smoke(g, { cx: X(g, 0.21), baseY: Y(g, 0.400), w: X(g, 0.20), h: X(g, 0.10), t: t, amt: cl01(p * 1.4) });
          g.cue(t, k2.t0 + 0.05, "hit");
          g.text("전소", 0.46, 0.450, 0.024, P.red, k2, { w: 900 });
          var k3 = g.k(t, "손해가 1억");
          g.text("손해 1억 원", 0.46, 0.510, 0.036, P.redD, k3, { w: 900 });
          var k4 = g.k(t, "다 받을 수 있을까요");
          g.text("1억 다 받을까요?", 0.5, 0.610, 0.034, P.ink, k4, { align: "center", w: 900 });
          var k5 = g.k(t, "아니죠");
          g.text("아니죠!", 0.5, 0.668, 0.044, P.red, k5, { align: "center", w: 900 });
        }]
      },
      /* 11. 작은 쪽 */
      {
        s: 11, cap: "한도 = 가액 · 가입금액 중 작은 쪽", d: [function (g, t) {
          var k = g.k(t, "보험금은 보험가액");
          cardBox(g, k, 0.07, 0.705, 0.86, 0.130, { fill: "#FFFFFF", stroke: "#D9E5FA", sw: 1.5 });
          star(g, X(g, 0.145), Y(g, 0.770), X(g, 0.023), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.770), X(g, 0.023), k, P.amber);
          g.text("보험금 한도", 0.5, 0.750, 0.022, P.sub, k, { align: "center", w: 700 });
          g.text("가액·가입금액 중 작은 쪽 → 8,000만", 0.5, 0.797, 0.027, P.blueD, k, { align: "center", w: 900, maxW: 0.62 });
          g.cue(t, k.t0 + 0.3, "chime");
        }]
      },
      /* 12. 2억 */
      {
        s: 12, np: true, cap: "가입금액 2억이어도 한도는 가액 1억", d: [function (g, t) {
          kick(g, t, "반대 경우", P.blue);
          h1(g, t, "가입금액 2억이면?", 0.140, 0.046, P.ink, "반대로 가입금액");
          var k1 = g.k(t, "반대로 가입금액"), k2 = g.k(t, "그때는");
          hbar(g, t, 0.30, 0.235, 0.55, 0.055, 0.42, P.orange, k1, "가입금액 2억", "");
          hbar(g, t, 0.30, 0.320, 0.55, 0.055, 0.21, P.blue, k2, "보험가액 1억", "한도");
          hbar(g, t, 0.30, 0.405, 0.55, 0.055, 0.21, P.ink2, k2, "실제 지급 1억", "1억");
          g.text("2억", 0.255, 0.270, 0.020, P.greenD, k1, { align: "right", w: 800 });
          g.text("1억", 0.255, 0.355, 0.020, P.blueD, k2, { align: "right", w: 800 });
          g.text("1억", 0.255, 0.440, 0.020, P.ink2, k2, { align: "right", w: 800 });
          g.text("가입금액이 아무리 커도", 0.5, 0.520, 0.028, P.ink, k2, { align: "center", w: 800 });
          g.text("가액을 넘어서는 못 받습니다", 0.5, 0.568, 0.030, P.blueD, k2, { align: "center", w: 900, ul: true, ulc: P.blue });
        }]
      },
      /* 13. 손해보다 많이 X */
      {
        s: 13, cap: "가액을 못 넘고 · 손해보다도 많이 X", d: [function (g, t) {
          var k = g.k(t, "가입금액이 아무리");
          cardBox(g, k, 0.07, 0.625, 0.86, 0.090, { fill: "#FFF1F3", stroke: "#FFC9D1" });
          g.text("✕  손해보다 많이 받을 수도 없습니다", 0.5, 0.678, 0.027, P.redD, k, { align: "center", w: 900, maxW: 0.80 });
        }]
      },
      /* 14. 원상회복 */
      {
        s: 14, cap: "보험 = 이득이 아니라 원상회복", d: [function (g, t) {
          var k = g.k(t, "원래대로 돌려놓는");
          cardBox(g, k, 0.07, 0.740, 0.86, 0.115, { grad: g.grad(X(g, 0.07), Y(g, 0.740), X(g, 0.93), Y(g, 0.855), [[0, "#0E7C57"], [1, "#12B981"]]), stroke: "rgba(0,0,0,0)" });
          g.text("보험 = 원상회복", 0.5, 0.792, 0.036, "#fff", k, { align: "center", w: 900 });
          g.text("이득을 주는 제도가 아닙니다", 0.5, 0.832, 0.023, "rgba(255,255,255,.85)", k, { align: "center", w: 700 });
          g.cue(t, k.t0 + 0.2, "chime");
        }]
      },
      /* 15. 보기 1 */
      {
        s: 15, np: true, cap: "보기 ① 가액은 사고 시점 기준 → 맞음", d: [function (g, t) {
          kick(g, t, "보기 비교", P.blue);
          h1(g, t, "틀린 설명을 찾아라", 0.145, 0.042, P.ink, "보기 비교");
          optCard(g, t, 1, 0.215, "보험가액은 사고 시점 기준", 1, "맞는 설명");
        }]
      },
      /* 16. 보기 2 = 정답 */
      {
        s: 16, cap: "보기 ② 전액 지급은 틀린 설명 → 정답", d: [function (g, t) {
          optCard(g, t, 2, 0.340, "가입금액 전액을 지급한다", 0, "작은 쪽이 한도 → 틀린 설명 = 정답");
          var k = g.k(t, "틀린 설명");
          answerBar(g, t, 0.470, "정답 ②   가입금액 전액 지급", k, "chime");
        }]
      },
      /* 17. 보기 3 */
      {
        s: 17, cap: "보기 ③ 가입금액은 계약상 최고 한도 → 맞음", d: [function (g, t) {
          optCard(g, t, 3, 0.600, "계약으로 정한 최고 한도", 1, "맞는 설명");
        }]
      },
      /* 18. 보기 4 */
      {
        s: 18, cap: "보기 ④ 교환가치 → 맞음 / 정답은 ②", d: [function (g, t) {
          optCard(g, t, 4, 0.725, "사고 당시의 교환가치", 1, "맞는 설명", "교환가치");
          note(g, t, "정답 ② — 작은 쪽을 한도로 지급", 0.865, 0.026, P.blueD, "정답은 2번", { fb: .6 });
        }]
      },
      /* 19. 함정 */
      {
        s: 19, np: true, cap: "함정 — 가입금액이 크면 많이 받는다?", d: [function (g, t) {
          kick(g, t, "함정 포인트", P.red);
          var k = g.k(t, "함정 포인트");
          star(g, X(g, 0.145), Y(g, 0.190), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.190), X(g, 0.024), k, P.amber);
          h1(g, t, "가입금액이 크면", 0.150, 0.048, P.ink, "함정 포인트");
          var k2 = g.k(t, "가입금액이 크면");
          g.text("많이 받는다?  ✕", 0.5, 0.235, 0.048, P.redD, k2, { align: "center", w: 900 });
          note(g, t, "이 생각이 제일 위험합니다", 0.300, 0.030, P.redD, "제일 위험해요");
          cardBox(g, k, 0.07, 0.360, 0.86, 0.150, { fill: "#FFF8E8", stroke: "#FFDF9E" });
          star(g, X(g, 0.145), Y(g, 0.435), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.435), X(g, 0.024), k, P.amber);
          g.text("한도는 언제나", 0.5, 0.412, 0.024, "#8A5A00", k, { align: "center", w: 800 });
          g.text("가액 · 가입금액 중 작은 쪽", 0.5, 0.472, 0.031, "#7A4B00", k, { align: "center", w: 900, maxW: 0.62 });
        }]
      },
      /* 20. 정리 */
      {
        s: 20, cap: "정리 — 가액은 사고 때 시가 · 한도는 작은 쪽", d: [function (g, t) {
          var k = g.k(t, "마지막 정리");
          cardBox(g, k, 0.07, 0.540, 0.86, 0.290, { grad: g.grad(X(g, 0.07), Y(g, 0.540), X(g, 0.93), Y(g, 0.830), [[0, "#0F2A66"], [1, "#2F6BFF"]]), stroke: "rgba(0,0,0,0)" });
          star(g, X(g, 0.15), Y(g, 0.590), X(g, 0.022), k, P.yellow);
          star(g, X(g, 0.85), Y(g, 0.590), X(g, 0.022), k, P.yellow);
          g.text("★ 세 줄 정리 ★", 0.5, 0.590, 0.024, "#9FC0FF", k, { align: "center", w: 800 });
          g.text("가액 = 사고 때 시가", 0.5, 0.665, 0.034, "#fff", k, { align: "center", w: 900 });
          g.text("한도 = 작은 쪽", 0.5, 0.735, 0.034, "#fff", k, { align: "center", w: 900 });
          g.text("손해보다 많이 X", 0.5, 0.805, 0.034, P.yellow, k, { align: "center", w: 900 });
          g.cue(t, k.t0 + 0.3, "chime");
        }]
      }
    ]
  };
}

/* ================= 1회 3번 — 연금저축 · 연금소득세 ================= */
function scene3() {
  return {
    key: "q3", sub: "연금저축 · 연금소득세", audio: "assets/vod/r1_q3_v6.mp3", segs: [
      /* 0. 도입 */
      {
        s: 0, cap: "1회 3번 — 연금저축 · 연금소득세", d: [function (g, t) {
          kick(g, t, "1회 3번 · 세금", P.purple);
          var k = g.k(t, "연금저축");
          star(g, X(g, 0.145), Y(g, 0.175), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.175), X(g, 0.024), k, P.amber);
          h1(g, t, "연금저축", 0.185, 0.078, P.ink, "연금저축", { ul: true, ulc: P.purple });
          h1(g, t, "· 연금소득세", 0.262, 0.048, "#5B3BE0", "연금소득세");
          g.card(X(g, 0.07), Y(g, 0.330), X(g, 0.86), Y(g, 0.190), {
            r: 22, grad: g.grad(X(g, 0.07), Y(g, 0.330), X(g, 0.93), Y(g, 0.520), [[0, "#F7F3FF"], [1, "#EDE6FF"]]),
            stroke: "#D8CBFF", sw: 1.4, shadow: "rgba(90,60,200,.14)", sb: 22, sy: 8, alpha: k.a
          });
          g.text("세금을 미루고, 받을 때 냅니다", 0.5, 0.432, 0.032, P.ink2, k, { align: "center", w: 900, maxW: 0.78 });
          g.text("노후 연금  ·  나이별 절세", 0.5, 0.480, 0.023, "#6B4BB8", k, { align: "center", w: 800 });
        }]
      },
      /* 1. 숫자 3개 */
      {
        s: 1, cap: "숫자 세 개만 잡으면 끝", d: [function (g, t) {
          var k = g.k(t, "이 문제는요");
          badge(g, t, 0.33, 0.600, 0.34, 0.065, "★ 숫자 3개 ★", P.purple, k, 0.022);
          note(g, t, "5 · 4 · 3%와 15% — 이 숫자만 정확하면 끝", 0.700, 0.030, P.ink2, "숫자 세 개만", { fb: .3 });
          note(g, t, "세율은 나이에 따라, 중도해지하면 세금이 확 뜁니다", 0.760, 0.024, P.sub, null, { fb: .6 });
        }]
      },
      /* 2. 개념 */
      {
        s: 2, np: true, cap: "연금저축 = 목돈을 넣고 연금으로 나눠 받기", d: [function (g, t) {
          kick(g, t, "개념", P.purple);
          h1(g, t, "목돈을 넣고,", 0.140, 0.048, P.ink, "연금저축이 뭐냐");
          h1(g, t, "연금으로 나눠 받기", 0.195, 0.048, "#5B3BE0", "연금으로 나눠");
          var k = g.k(t, "연금으로 나눠");
          var xs = [0.085, 0.40, 0.715], i;
          var labs = [["목돈", "납입"], ["운용", "노후 준비"], ["연금", "나눠 받기"]];
          var cols = [P.purple, P.blue, P.green];
          for (i = 0; i < 3; i++) {
            var kk = g.kAt(t, k.t0 + 0.1 + i * 0.25);
            cardBox(g, kk, xs[i], 0.265, 0.20, 0.165, { fill: "#FFFFFF", stroke: "#E4E9F6" });
            g.ellipse(X(g, xs[i] + 0.10), Y(g, 0.315), X(g, 0.030), X(g, 0.030), { fill: cols[i], alpha: kk.a });
            g.text(labs[i][0], xs[i] + 0.10, 0.385, 0.028, P.ink, kk, { align: "center", w: 900 });
            g.text(labs[i][1], xs[i] + 0.10, 0.415, 0.018, P.sub, kk, { align: "center", w: 700 });
            if (i < 2) arrowRight(g, X(g, xs[i] + 0.215), Y(g, 0.335), X(g, xs[i + 1] - 0.015), Y(g, 0.335), P.faint, kk);
          }
        }]
      },
      /* 3. 세금 미루기 */
      {
        s: 3, cap: "세금은 미루고, 받을 때 연금소득세", d: [function (g, t) {
          var k = g.k(t, "세금을 미뤄");
          cardBox(g, k, 0.07, 0.455, 0.86, 0.120, { fill: "#FFF8E8", stroke: "#FFDF9E" });
          g.text("세금을 미뤄 주는 대신", 0.5, 0.505, 0.026, "#8A5A00", k, { align: "center", w: 800 });
          g.text("받을 때 세금을 냅니다", 0.5, 0.548, 0.026, "#8A5A00", k, { align: "center", w: 800 });
          var k2 = g.k(t, "나중에 받을 때");
          cardBox(g, k2, 0.07, 0.600, 0.86, 0.130, { grad: g.grad(X(g, 0.07), Y(g, 0.600), X(g, 0.93), Y(g, 0.730), [[0, "#4B2BB8"], [1, "#7B5CFF"]]), stroke: "rgba(0,0,0,0)" });
          star(g, X(g, 0.145), Y(g, 0.665), X(g, 0.022), k2, P.yellow);
          star(g, X(g, 0.855), Y(g, 0.665), X(g, 0.022), k2, P.yellow);
          g.text("그때 내는 세금 = 연금소득세", 0.5, 0.680, 0.032, "#fff", k2, { align: "center", w: 900, maxW: 0.62 });
          g.cue(t, k2.t0 + 0.2, "chime");
        }]
      },
      /* 4. 세율 */
      {
        s: 4, np: true, cap: "70세 미만 5% · 70~80세 4% · 80세 이후 3%", d: [function (g, t) {
          kick(g, t, "나이별 세율", P.purple);
          h1(g, t, "나이가 많을수록 세율 ↓", 0.140, 0.038, P.ink, "나이에 따라서");
          var k1 = g.k(t, "5퍼센트"), k2 = g.k(t, "4퍼센트"), k3 = g.k(t, "3퍼센트");
          var base = 0.640, hMax = 0.300;
          var bars = [
            { x: 0.10, w: 0.22, h: hMax, col: P.blue, k: k1, pct: "5%", age: "70세 미만" },
            { x: 0.39, w: 0.22, h: hMax * 0.80, col: P.purple, k: k2, pct: "4%", age: "70~80세" },
            { x: 0.68, w: 0.22, h: hMax * 0.60, col: P.green, k: k3, pct: "3%", age: "80세 이후" }
          ];
          for (var i = 0; i < bars.length; i++) {
            var b = bars[i];
            var hh = b.h * eo(b.k.p);
            if (hh > 0.004) {
              g.card(X(g, b.x), Y(g, base - hh), X(g, b.w), Y(g, hh), {
                r: 12, grad: g.grad(X(g, b.x), Y(g, base), X(g, b.x), Y(g, base - hh), [[0, b.col], [1, b.col]]),
                fill: b.col, shadow: "rgba(20,36,70,.18)", sb: 14, sy: 5, alpha: b.k.a
              });
              g.text(b.pct, b.x + b.w / 2, base - hh - 0.022, 0.042, b.col, b.k, { align: "center", w: 900 });
            }
            g.text(b.age, b.x + b.w / 2, base + 0.042, 0.023, P.sub, b.k, { align: "center", w: 800 });
          }
          g.line(X(g, 0.07), Y(g, base), X(g, 0.93), Y(g, base), { col: "#DCE4F3", lw: 2, sfx: false, alpha: k1.a });
        }]
      },
      /* 5. 오사삼 */
      {
        s: 5, cap: "오사삼! 5 · 4 · 3 — 무조건 암기", d: [function (g, t) {
          var k = g.k(t, "오, 사, 삼");
          g.card(X(g, 0.07), Y(g, 0.700), X(g, 0.86), Y(g, 0.150), {
            r: 20, grad: g.grad(X(g, 0.07), Y(g, 0.700), X(g, 0.93), Y(g, 0.850), [[0, "#2A1670"], [1, "#7B5CFF"]]),
            shadow: "rgba(90,60,200,.30)", sb: 22, sy: 8, alpha: k.a
          });
          g.text("오! 사! 삼!", 0.5, 0.782, 0.050, "#fff", k, { align: "center", w: 900 });
          g.text("5% → 4% → 3%", 0.5, 0.828, 0.026, P.yellow, k, { align: "center", w: 800 });
          g.cue(t, k.t0 + 0.2, "chime");
        }]
      },
      /* 6. 요건 */
      {
        s: 6, np: true, cap: "수령요건 = 55세 이후 + 가입 5년 이상", d: [function (g, t) {
          kick(g, t, "수령 요건", P.blue);
          h1(g, t, "이 두 개를 동시에", 0.145, 0.040, P.ink, "수령 요건도");
          var k1 = g.k(t, "55세 이후");
          cardBox(g, k1, 0.07, 0.235, 0.40, 0.230, { fill: "#F2F7FF", stroke: "#BBD4FF", sw: 1.6 });
          g.text("나이", 0.27, 0.285, 0.022, P.blueD, k1, { align: "center", w: 800 });
          g.text("55세", 0.27, 0.365, 0.052, P.ink, k1, { align: "center", w: 900 });
          g.text("이후", 0.27, 0.425, 0.026, P.blueD, k1, { align: "center", w: 800 });
          var k2 = g.k(t, "가입 기간 5년");
          cardBox(g, k2, 0.53, 0.235, 0.40, 0.230, { fill: "#F0FBF6", stroke: "#9FE3C4", sw: 1.6 });
          g.text("가입 기간", 0.73, 0.285, 0.022, P.greenD, k2, { align: "center", w: 800 });
          g.text("5년", 0.73, 0.365, 0.052, P.ink, k2, { align: "center", w: 900 });
          g.text("이상", 0.73, 0.425, 0.026, P.greenD, k2, { align: "center", w: 800 });
          g.text("+", 0.5, 0.390, 0.040, P.faint, k2, { align: "center", w: 900 });
          note(g, t, "요건을 채워야 연금소득세로 과세됩니다", 0.510, 0.028, P.ink2, "연금으로 받기 시작");
        }]
      },
      /* 7. 55세부터 */
      {
        s: 7, cap: "요건을 갖추면 55세부터 나이별 세율", d: [function (g, t) {
          var k = g.k(t, "이 요건을");
          cardBox(g, k, 0.07, 0.575, 0.86, 0.115, { fill: "#FFFFFF", stroke: "#D9E5FA" });
          star(g, X(g, 0.145), Y(g, 0.632), X(g, 0.022), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.632), X(g, 0.022), k, P.amber);
          g.text("55세부터", 0.5, 0.620, 0.026, P.sub, k, { align: "center", w: 700 });
          g.text("나이별 세율 5 · 4 · 3%", 0.5, 0.664, 0.030, P.ink, k, { align: "center", w: 900 });
          g.cue(t, k.t0 + 0.15, "chime");
        }]
      },
      /* 8. 한도 공식 */
      {
        s: 8, np: true, cap: "연금수령한도 = 평가액 ÷ (11 − 연차) × 120%", d: [function (g, t) {
          kick(g, t, "한도 계산", P.blue);
          var k = g.k(t, "한도도 계산");
          cardBox(g, k, 0.07, 0.150, 0.86, 0.200, { fill: "#F2F7FF", stroke: "#BBD4FF", sw: 1.6 });
          star(g, X(g, 0.145), Y(g, 0.250), X(g, 0.024), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.250), X(g, 0.024), k, P.amber);
          g.text("연금수령한도", 0.5, 0.205, 0.024, P.blueD, k, { align: "center", w: 800 });
          g.text("평가액 ÷ (11 − 연차) × 120%", 0.5, 0.290, 0.031, P.ink, k, { align: "center", w: 900, maxW: 0.62 });
          g.text("평가액을 11에서 연차를 뺀 수로 나누고,", 0.5, 0.385, 0.024, P.sub, k, { align: "center", w: 700 });
          g.text("거기에 120%를 곱한다", 0.5, 0.425, 0.024, P.blueD, k, { align: "center", w: 800 });
        }]
      },
      /* 9. 계산 */
      {
        s: 9, cap: "1억 · 1년차 → 1,200만 원", d: [function (g, t) {
          var k = g.k(t, "예를 들어");
          cardBox(g, k, 0.07, 0.490, 0.265, 0.130, { fill: "#FFFFFF", stroke: "#E2EAF7" });
          g.text("평가액", 0.202, 0.535, 0.020, P.sub, k, { align: "center", w: 700 });
          g.text("1억", 0.202, 0.585, 0.032, P.ink, k, { align: "center", w: 900 });
          cardBox(g, k, 0.367, 0.490, 0.265, 0.130, { fill: "#FFFFFF", stroke: "#E2EAF7" });
          g.text("11 − 1년차", 0.500, 0.535, 0.020, P.sub, k, { align: "center", w: 700 });
          g.text("÷ 10", 0.500, 0.585, 0.032, P.ink, k, { align: "center", w: 900 });
          var k2 = g.k(t, "여기에 120");
          cardBox(g, k2, 0.665, 0.490, 0.265, 0.130, { fill: "#FFF8E8", stroke: "#FFDF9E" });
          g.text("× 120%", 0.797, 0.535, 0.020, "#8A5A00", k2, { align: "center", w: 700 });
          g.text("1,200만", 0.797, 0.585, 0.032, "#7A4B00", k2, { align: "center", w: 900 });
          g.text("1억 ÷ 10 = 1,000만 원", 0.5, 0.685, 0.032, P.ink, k, { align: "center", w: 800 });
          g.text("× 120% = 1,200만 원", 0.5, 0.755, 0.040, P.blueD, k2, { align: "center", w: 900, ul: true, ulc: P.blue });
          g.cue(t, k2.t0 + 0.25, "chime");
        }]
      },
      /* 10. 다음 해 */
      {
        s: 10, cap: "연차가 늘면 한도도 조금씩 늘어난다", d: [function (g, t) {
          note(g, t, "다음 해에는 연차 2 → 한도가 조금씩 늘어납니다", 0.835, 0.026, P.sub, "연차가 2가 되니까", { fb: .6 });
        }]
      },
      /* 11. 중도해지 질문 */
      {
        s: 11, np: true, cap: "함정 — 요건 못 채우고 중도해지하면?", d: [function (g, t) {
          kick(g, t, "함정", P.red);
          h1(g, t, "요건 못 채우고", 0.150, 0.048, P.ink, "중도에 해지하면");
          h1(g, t, "해지하면?", 0.210, 0.048, P.ink, null, { fb: .4 });
          g.cue(t, g.k(t, "중도에 해지하면").t0 + 0.4, "hit");
        }]
      },
      /* 12. 15% */
      {
        s: 12, cap: "연금소득세 대신 → 기타소득세 15%", d: [function (g, t) {
          var k = g.k(t, "이때는");
          star(g, X(g, 0.145), Y(g, 0.380), X(g, 0.025), k, P.amber);
          star(g, X(g, 0.855), Y(g, 0.380), X(g, 0.025), k, P.amber);
          g.text("연금소득세 X", 0.5, 0.320, 0.036, P.sub, k, { align: "center", w: 800 });
          g.text("기타소득세 15%", 0.5, 0.410, 0.052, P.redD, k, { align: "center", w: 900, ul: true, ulc: P.red });
          g.cue(t, k.t0 + 0.15, "hit");
          var k2 = g.k(t, "세 배 가까이");
          hbar(g, t, 0.14, 0.485, 0.62, 0.048, 0.33, P.blue, k2, "연금소득세 5%", "");
          hbar(g, t, 0.14, 0.570, 0.62, 0.048, 1.00, P.red, k2, "기타소득세 15%", "");
          g.text("약 3배", 0.775, 0.605, 0.026, P.redD, k2, { w: 900 });
        }]
      },
      /* 13. 갈아타기 */
      {
        s: 13, cap: "단순 갈아타기도 부득이한 사유 아님 → 15%", d: [function (g, t) {
          var k = g.k(t, "더 좋은");
          cardBox(g, k, 0.07, 0.655, 0.86, 0.105, { fill: "#FFF1F3", stroke: "#FFC9D1", sw: 1.5 });
          g.text("★ 단순 갈아타기 해지 → 부득이한 사유 X", 0.5, 0.717, 0.026, P.redD, k, { align: "center", w: 900, maxW: 0.80 });
          var k2 = g.k(t, "부득이한 사유");
          cardBox(g, k2, 0.07, 0.775, 0.86, 0.100, { fill: "#FFFFFF", stroke: "#E2EAF7" });
          g.text("부득이한 사유 = 천재지변 · 해외 이주 · 파산", 0.5, 0.835, 0.023, P.sub, k2, { align: "center", w: 700, maxW: 0.80 });
        }]
      },
      /* 14. 보기 1 */
      {
        s: 14, np: true, cap: "보기 ① 60세부터? → ✗ (요건은 55세)", d: [function (g, t) {
          kick(g, t, "보기 비교", P.blue);
          h1(g, t, "정답을 골라 보세요", 0.145, 0.042, P.ink, "보기 볼까요");
          optCard(g, t, 1, 0.215, "60세 이후부터 수령", 0, "요건은 55세 이후 → X");
        }]
      },
      /* 15. 보기 2 */
      {
        s: 15, cap: "보기 ② 한도 ×100%? → ✗", d: [function (g, t) {
          optCard(g, t, 2, 0.340, "한도는 × 100%", 0, "120%가 맞음 → X", "100퍼센트를 곱한다");
        }]
      },
      /* 16. 보기 3 = 정답 */
      {
        s: 16, cap: "보기 ③ 70세 미만 5% → ✓ 정답", d: [function (g, t) {
          optCard(g, t, 3, 0.465, "70세 미만 5%", 1, "오사삼의 첫 숫자 → 정답");
          var k = g.k(t, "맞는 설명이에요");
          answerBar(g, t, 0.595, "정답 ③   70세 미만 5%", k, "chime");
        }]
      },
      /* 17. 보기 4 */
      {
        s: 17, cap: "보기 ④ 갈아타기 = 부득이한 사유? → ✗", d: [function (g, t) {
          optCard(g, t, 4, 0.720, "갈아타기도 부득이한 사유", 0, "아님 → 15% 과세", "갈아타기 해지도");
          note(g, t, "부득이한 사유는 천재지변 · 해외 이주 · 파산", 0.862, 0.024, P.sub, "부득이한 사유는");
        }]
      },
      /* 18. 함정 */
      {
        s: 18, np: true, cap: "함정은 두 곳 — 세율 숫자와 120%", d: [function (g, t) {
          kick(g, t, "함정 포인트", P.red);
          h1(g, t, "바꿔서 내는 두 곳", 0.145, 0.044, P.ink, "바꾸는 것");
          var k1 = g.k(t, "세율 숫자를");
          cardBox(g, k1, 0.07, 0.250, 0.40, 0.190, { fill: "#FFF1F3", stroke: "#FFC9D1", sw: 1.5 });
          g.text("①", 0.27, 0.315, 0.030, P.red, k1, { align: "center", w: 900 });
          g.text("세율 숫자", 0.27, 0.375, 0.032, P.redD, k1, { align: "center", w: 900 });
          g.text("5 · 4 · 3", 0.27, 0.418, 0.024, "#B4566B", k1, { align: "center", w: 800 });
          var k2 = g.k(t, "120을 100으로");
          cardBox(g, k2, 0.53, 0.250, 0.40, 0.190, { fill: "#FFF1F3", stroke: "#FFC9D1", sw: 1.5 });
          g.text("②", 0.73, 0.315, 0.030, P.red, k2, { align: "center", w: 900 });
          g.text("120 → 100", 0.73, 0.375, 0.032, P.redD, k2, { align: "center", w: 900 });
          g.text("한도 배수", 0.73, 0.418, 0.024, "#B4566B", k2, { align: "center", w: 800 });
        }]
      },
      /* 19. 정리 */
      {
        s: 19, cap: "정리 — 오사삼 · 55세+5년 · 15%", d: [function (g, t) {
          var k = g.k(t, "오사삼");
          cardBox(g, k, 0.07, 0.490, 0.86, 0.320, { grad: g.grad(X(g, 0.07), Y(g, 0.490), X(g, 0.93), Y(g, 0.810), [[0, "#2A1670"], [1, "#7B5CFF"]]), stroke: "rgba(0,0,0,0)" });
          g.text("정리", 0.5, 0.545, 0.022, "#C9B8FF", k, { align: "center", w: 800 });
          g.text("오사삼 (5·4·3)", 0.5, 0.620, 0.038, "#fff", k, { align: "center", w: 900 });
          g.text("55세 + 5년", 0.5, 0.690, 0.038, "#fff", k, { align: "center", w: 900 });
          g.text("갈아타기 = 15%", 0.5, 0.760, 0.038, P.yellow, k, { align: "center", w: 900 });
          g.cue(t, k.t0 + 0.35, "chime");
        }]
      }
    ]
  };
}

/* 작은 오른쪽 화살표 */
function arrowRight(g, x1, y1, x2, y2, col, k) {
  g.arrow(x1, y1, x2, y2, { col: col, lw: 2.6, k: k, sfx: false });
}

  return { "1-1": scene1, "1-2": scene2, "1-3": scene3 };
})();
