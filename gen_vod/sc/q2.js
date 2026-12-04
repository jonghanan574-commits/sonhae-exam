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
