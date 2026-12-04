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
