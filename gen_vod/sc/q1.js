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
