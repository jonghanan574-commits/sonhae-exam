  /* =========================================================
     타로 78장 풀덱 · 금박 카드 렌더러 · 2026-12-07
     ========================================================= */
  var SUITS78 = {
    major:  {ko: "메이저 아르카나", en: "Major Arcana"},
    wands:  {ko: "완드", en: "Wands"},
    cups:   {ko: "컵", en: "Cups"},
    swords: {ko: "소드", en: "Swords"},
    pents:  {ko: "펜타클", en: "Pentacles"}
  };
  var RANKS78 = [
    {no: "A", en: "Ace", ko: "에이스", pips: 1},
    {no: "2", en: "Two", ko: "2", pips: 2},
    {no: "3", en: "Three", ko: "3", pips: 3},
    {no: "4", en: "Four", ko: "4", pips: 4},
    {no: "5", en: "Five", ko: "5", pips: 5},
    {no: "6", en: "Six", ko: "6", pips: 6},
    {no: "7", en: "Seven", ko: "7", pips: 7},
    {no: "8", en: "Eight", ko: "8", pips: 8},
    {no: "9", en: "Nine", ko: "9", pips: 9},
    {no: "10", en: "Ten", ko: "10", pips: 10},
    {no: "P", en: "Page", ko: "시종", pips: 0, court: "page"},
    {no: "Kn", en: "Knight", ko: "기사", pips: 0, court: "knight"},
    {no: "Q", en: "Queen", ko: "여왕", pips: 0, court: "queen"},
    {no: "K", en: "King", ko: "왕", pips: 0, court: "king"}
  ];
  var TAROT = (function () {
    var deck = [], i, r, k, id = 0, rows, S, R, src;
    var LISTS = {wands: WANDS78, cups: CUPS78, swords: SWORDS78, pents: PENTS78};
    for (i = 0; i < MAJOR78.length; i++) {
      var m = MAJOR78[i]; m.id = id++; m.kind = "major"; deck.push(m);
    }
    for (k in LISTS) {
      rows = LISTS[k]; S = SUITS78[k];
      for (r = 0; r < RANKS78.length; r++) {
        R = RANKS78[r]; src = rows[r];
        deck.push({id: id++, kind: "minor", arc: k, no: R.no, court: R.court || "", pips: R.pips,
          en: R.en + " of " + S.en, ko: S.ko + " " + R.ko,
          kw: src.kw, m: src.m, a: src.a, d: src.d});
      }
    }
    return deck;
  })();

  var PIPS78 = {
    1: [[60, 102]],
    2: [[60, 80], [60, 124]],
    3: [[60, 64], [60, 102], [60, 140]],
    4: [[43, 80], [77, 80], [43, 124], [77, 124]],
    5: [[43, 78], [77, 78], [60, 102], [43, 126], [77, 126]],
    6: [[43, 70], [77, 70], [43, 102], [77, 102], [43, 134], [77, 134]],
    7: [[43, 66], [77, 66], [43, 92], [77, 92], [60, 112], [43, 132], [77, 132]],
    8: [[43, 62], [77, 62], [43, 89], [77, 89], [43, 116], [77, 116], [43, 143], [77, 143]],
    9: [[43, 62], [77, 62], [43, 88], [77, 88], [60, 102], [43, 117], [77, 117], [43, 143], [77, 143]],
    10: [[43, 60], [77, 60], [43, 86], [77, 86], [60, 75], [60, 130], [43, 119], [77, 119], [43, 145], [77, 145]]
  };

  function pipArt(arc, x, y, s) {
    var t = 'transform="translate(' + x + ',' + y + ') scale(' + s + ')"';
    if (arc === "wands") {
      return '<g ' + t + ' fill="none" stroke="url(#tg-gold2)" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M0 -8.6V8.6"/>' +
        '<path d="M0 -2.2c3.5-.1 5.5-2.3 5.8-5.6-3.5.1-5.5 2.3-5.8 5.6z" fill="url(#tg-gold)" stroke="none" opacity=".92"/>' +
        '<path d="M0 2.4c-3.5-.1-5.5-2.3-5.8-5.6 3.5.1 5.5 2.3 5.8 5.6z" fill="url(#tg-gold)" stroke="none" opacity=".92"/></g>';
    }
    if (arc === "cups") {
      return '<g ' + t + ' fill="none" stroke="url(#tg-gold2)" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M-4.9 -6.6h9.8v2.9a4.9 4.9 0 0 1-9.8 0z"/>' +
        '<path d="M0 -.6v4.4"/><path d="M-3.4 3.8h6.8"/></g>';
    }
    if (arc === "swords") {
      return '<g ' + t + ' fill="none" stroke="url(#tg-gold)" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M0 -9.2V3.4"/><path d="M-3.7 -2.4h7.4"/><path d="M-1.8 4.4L0 6.4l1.8-2"/></g>';
    }
    return '<g ' + t + ' fill="none" stroke="url(#tg-gold2)" stroke-width="1.05" stroke-linejoin="round">' +
      '<circle cx="0" cy="0" r="5.3"/>' +
      '<path d="M0 -5.3L3.06 4.2 -4.94 -1.6 4.94 -1.6 -3.06 4.2Z"/></g>';
  }

  function courtArt(kind) {
    var t = 'transform="translate(60,52) scale(1.7)"', s = 'fill="none" stroke="url(#tg-gold2)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"';
    if (kind === "king") {
      return '<g ' + t + ' ' + s + '><path d="M-9.5 5l1.2-13 5.4 6.4L0 -12l2.9 10.4 5.4-6.4L9.5 5z"/><path d="M-9.5 5h19"/><path d="M0 -12v-3"/></g>';
    }
    if (kind === "queen") {
      return '<g ' + t + ' ' + s + '><path d="M-8.5 4.6l1.4-11.6 4.3 5.3L0 -10l2.8 8.3 4.3-5.3L8.5 4.6z"/><path d="M-8.5 4.6h17"/><circle cx="0" cy="-11.6" r="1.5"/></g>';
    }
    if (kind === "knight") {
      return '<g ' + t + ' ' + s + '><path d="M-7.6 6c0-6.4 3.2-10.4 7.6-10.4S7.6-.4 7.6 6z"/><path d="M-7.6 1.6h15.2"/><path d="M0 -10.4v-4.2"/><path d="M0 -14.6c2.4 0 3.4-.8 4-2"/></g>';
    }
    return '<g ' + t + ' ' + s + '><path d="M-8 7.4V-7.6"/><path d="M-8 -7.6h13l-2.6 3.9L-8 .2"/><circle cx="-8" cy="7.8" r="1.1" fill="url(#tg-gold)"/></g>';
  }

  function tarotFace(c) {
    var gold = 'url(#tg-gold)', goldS = 'url(#tg-gold2)', i, p, sc, art = '', n = c.pips || 0;
    var g = '<rect x=".8" y=".8" width="118.4" height="198.4" rx="8" fill="url(#tg-' + c.arc + ')"/>';
    g += '<rect x=".8" y=".8" width="118.4" height="198.4" rx="8" fill="url(#tg-vig)"/>';
    g += '<circle cx="60" cy="104" r="42" fill="url(#tg-halo)" opacity=".42"/>';
    g += '<ellipse cx="60" cy="104" rx="34" ry="47" fill="none" stroke="' + gold + '" stroke-width=".55" opacity=".4"/>';
    g += '<ellipse cx="60" cy="104" rx="30.5" ry="43.5" fill="none" stroke="' + gold + '" stroke-width=".4" opacity=".22" stroke-dasharray="1 3.6"/>';

    if (c.kind === "major") {
      art += '<g transform="translate(22.5,66.5) scale(1.25)" fill="none" stroke="' + goldS + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + c.sym + '</g>';
      art += '<g fill="' + gold + '"><circle cx="27" cy="66" r="1"/><circle cx="93" cy="72" r="1.2"/><circle cx="30" cy="146" r="1.1"/><circle cx="90" cy="140" r=".9"/></g>';
    } else if (n > 0) {
      sc = n === 1 ? 2.9 : (n === 2 ? 1.68 : (n <= 5 ? 1.22 : 1.07));
      p = PIPS78[n] || PIPS78[1];
      for (i = 0; i < p.length; i++) art += pipArt(c.arc, p[i][0], p[i][1], sc);
      if (n === 1) art += '<g fill="none" stroke="' + gold + '" stroke-width=".6" opacity=".5"><circle cx="60" cy="102" r="27" stroke-dasharray="1 4"/></g>';
    } else {
      art += courtArt(c.court);
      art += '<g transform="translate(60,119) scale(3.1)">' + pipArt(c.arc, 0, 0, 1) + '</g>';
    }
    g += art;

    g += '<rect x=".8" y=".8" width="118.4" height="198.4" rx="8" fill="none" stroke="' + gold + '" stroke-width="1.8"/>';
    g += '<rect x="6" y="6" width="108" height="188" rx="5" fill="none" stroke="' + gold + '" stroke-width=".5" opacity=".7"/>';
    g += '<g fill="none" stroke="' + gold + '" stroke-width=".8" opacity=".85">' +
      '<path d="M11 20V11h9"/><path d="M109 20V11h-9"/><path d="M11 182v9h9"/><path d="M109 182v9h-9"/></g>';
    g += '<path d="M60 11l1.2 2.8 2.8 1.2-2.8 1.2L60 19l-1.2-2.8L56 15l2.8-1.2z" fill="' + gold + '"/>';
    g += '<text x="60" y="34" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="' +
      (c.kind === "major" ? 12 : 10) + '" font-weight="700" letter-spacing="1.6" fill="' + gold + '">' + esc(c.no) + '</text>';
    g += '<path d="M36 159h48" stroke="' + gold + '" stroke-width=".7" opacity=".7"/>';
    g += '<path d="M60 156.2l1.7 1.7-1.7 1.7-1.7-1.7z" fill="' + gold + '"/>';
    g += '<text x="60" y="173" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="-.5" fill="#FCF2D9">' + esc(c.ko) + '</text>';
    g += '<text x="60" y="183.5" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="5.6" letter-spacing=".25" fill="' + gold + '" opacity=".9">' + esc(c.en.toUpperCase()) + '</text>';
    return '<svg viewBox="0 0 120 200" aria-hidden="true">' + g + '</svg>';
  }

  function tarotBack() {
    var gold = 'url(#tg-gold)', i, h;
    var stars = [[16, 26, 1.2, .85], [104, 34, .9, .6], [26, 54, .8, .5], [92, 64, 1.1, .8], [14, 92, .7, .45],
      [106, 98, 1, .65], [22, 132, .9, .55], [98, 140, .8, .5], [34, 168, 1.1, .75], [86, 172, .7, .45],
      [54, 16, .9, .6], [68, 186, .9, .6], [10, 62, .6, .35], [112, 128, .7, .45], [40, 44, .7, .55],
      [80, 120, .6, .4], [28, 110, .6, .4], [94, 80, .7, .45], [18, 152, .6, .4], [102, 176, .9, .6],
      [48, 44, 1.1, .7], [72, 160, 1, .6]];
    h = '<rect x=".8" y=".8" width="118.4" height="198.4" rx="8" fill="url(#tg-back)"/>';
    h += '<rect x=".8" y=".8" width="118.4" height="198.4" rx="8" fill="url(#tg-sheen)" opacity=".55"/>';
    h += '<g fill="#F8E7B8">';
    for (i = 0; i < stars.length; i++) {
      h += '<circle cx="' + stars[i][0] + '" cy="' + stars[i][1] + '" r="' + stars[i][2] + '" opacity="' + stars[i][3] + '"/>';
    }
    h += '</g>';
    h += '<g transform="translate(60,100)">';
    h += '<circle r="36" fill="url(#tg-halo)"/>';
    h += '<circle r="30" fill="none" stroke="' + gold + '" stroke-width=".9" opacity=".9"/>';
    h += '<circle r="25.4" fill="none" stroke="' + gold + '" stroke-width=".4" stroke-dasharray="1 3" opacity=".7"/>';
    h += '<g stroke="' + gold + '" stroke-width=".7" opacity=".7">';
    for (i = 0; i < 24; i++) h += '<path d="M0 -34.6V-31.4" transform="rotate(' + (i * 15) + ')"/>';
    h += '</g>';
    h += '<circle r="14" fill="url(#tg-gold)" mask="url(#tg-moon)"/>';
    h += '<path d="M-7 -6l1.5 3.6 3.6 1.5-3.6 1.5L-7 4.2l-1.5-3.6-3.6-1.5 3.6-1.5z" fill="#FFF7DE" opacity=".95"/>';
    h += '<path d="M0 -22.6l1.3 3.1 3.1 1.3-3.1 1.3L0 -13.8l-1.3-3.1-3.1-1.3 3.1-1.3z" fill="#F8E7B8" opacity=".9"/>';
    h += '<path d="M0 17.6l1.1 2.6 2.6 1.1-2.6 1.1-1.1 2.6-1.1-2.6-2.6-1.1 2.6-1.1z" fill="#F8E7B8" opacity=".8"/>';
    h += '</g>';
    h += '<path d="M14 26c0-8 6-14 14-14"/><path d="M106 26c0-8-6-14-14-14"/>';
    h += '<path d="M14 174c0 8 6 14 14 14"/><path d="M106 174c0 8-6 14-14 14"/>';
    h = h.replace('<path d="M14 26', '<path stroke="' + gold + '" stroke-width=".8" opacity=".8" fill="none" d="M14 26');
    h = h.replace('<path d="M106 26c', '<path stroke="' + gold + '" stroke-width=".8" opacity=".8" fill="none" d="M106 26c');
    h = h.replace('<path d="M14 174', '<path stroke="' + gold + '" stroke-width=".8" opacity=".8" fill="none" d="M14 174');
    h = h.replace('<path d="M106 174', '<path stroke="' + gold + '" stroke-width=".8" opacity=".8" fill="none" d="M106 174');
    h += '<rect x=".8" y=".8" width="118.4" height="198.4" rx="8" fill="none" stroke="' + gold + '" stroke-width="1.9"/>';
    h += '<rect x="5.6" y="5.6" width="108.8" height="188.8" rx="5" fill="none" stroke="' + gold + '" stroke-width=".55" opacity=".75"/>';
    h += '<path d="M44 177h32" stroke="' + gold + '" stroke-width=".7" opacity=".6"/>';
    h += '<path d="M60 173.6l2.1 2.1-2.1 2.1-2.1-2.1z" fill="' + gold + '"/>';
    return '<svg viewBox="0 0 120 200" aria-hidden="true">' + h + '</svg>';
  }

  /* ---- 타로 3장 뽑기 (78장 풀덱) ---- */
  var FAN_N = 18, FAN_STEP = 53, CARD_W = 80;
  function tfHint() {
    return '<p class="lf-note tf-hint">카드를 눌러 한 장씩 뒤집어 주세요 · 좌우로 넘기면 78장 중 22장을 볼 수 있어요</p>';
  }
  function renderSlots() {
    var sh = "", i;
    for (i = 0; i < SLOT_NAMES.length; i++) {
      var done = i < LKU.drawn.length;
      sh += '<span class="tf-slot' + (done ? ' done' : (i === LKU.drawn.length ? ' on' : '')) + '" data-slot="' + i + '">' +
        '<span class="n">' + (i + 1) + '장</span><span class="v">' +
        (done ? esc(LKU.drawn[i].card.ko) : SLOT_NAMES[i]) + '</span></span>';
    }
    $("tfSlots").innerHTML = sh;
  }
  function renderFan() {
    var n = LKU.pool.length, mid = (n - 1) / 2, h = "", i, off, x, y, rot, c;
    for (i = 0; i < n; i++) {
      off = i - mid;
      x = 16 + i * FAN_STEP;
      y = Math.pow(Math.abs(off) / mid, 1.7) * 30;
      rot = off * 2.1;
      c = LKU.pool[i];
      h += '<button type="button" class="tf-card" data-i="' + i + '" aria-label="타로 카드 ' + (i + 1) + '"' +
        ' style="left:' + x + 'px;top:' + (12 + y).toFixed(1) + 'px;transform:rotate(' + rot.toFixed(1) + 'deg);z-index:' + (10 + i) + '">' +
        '<span class="gl"></span><span class="in"><span class="fa back">' + tarotBack() + '</span>' +
        '<span class="fa front">' + tarotFace(c) + '</span></span></button>';
    }
    var fan = $("tfArc");
    fan.style.width = (16 + (n - 1) * FAN_STEP + CARD_W + 16) + "px";
    fan.innerHTML = h;
    centerFan(0);
  }
  function centerFan(t) {
    var st = $("tfStage"); if (!st) return;
    var max = st.scrollWidth - st.clientWidth;
    if (max <= 4) { if (t < 14) setTimeout(function () { centerFan(t + 1); }, 60); return; }
    st.scrollLeft = max / 2;
  }
  function renderTray(popIdx) {
    var h = "", i, c;
    for (i = 0; i < 3; i++) {
      c = LKU.drawn[i] ? LKU.drawn[i].card : null;
      if (c) {
        h += '<div class="tslot filled' + (popIdx === i ? ' on' : '') + '"><div class="tbox">' + tarotFace(c) + '</div>' +
          '<div class="tcap">' + (i + 1) + ' · ' + esc(c.ko) + '</div></div>';
      } else {
        h += '<div class="tslot"><div class="tbox"><span class="ph"><b>' + (i + 1) + '</b>' + SLOT_NAMES[i] + '</span></div>' +
          '<div class="tcap">' + SLOT_NAMES[i] + '</div></div>';
      }
    }
    $("tfTray").innerHTML = h;
  }
  function lfTarotStart() {
    LKU.drawn = [];
    LKU.pool = shuffle(TAROT).slice(0, FAN_N);
    lfShow("lfTarot");
    renderSlots();
    renderFan();
    renderTray(-1);
    $("tfDone").textContent = "0";
    $("tfOut").innerHTML = "";
    var hn = $("tfHint"); if (hn) hn.style.display = "";
  }
  function tfReading(c, slot) {
    var S = SUITS78[c.arc], meta = (c.kind === "major" ? "메이저 아르카나" : S.ko + " · 마이너 아르카나");
    return '<div class="tf-read"><div class="rt">' +
      '<div class="rh"><span class="pn">' + (slot + 1) + '장</span><b>' + esc(c.ko) + '</b></div>' +
      '<div class="hsub">' + esc(c.no) + ' · ' + esc(c.en) + '</div>' +
      '<div class="hsub slot">' + esc(SLOT_FULL[slot]) + ' · ' + esc(meta) + '</div>' +
      '<div class="kws"><span>#' + esc(c.kw[0]) + '</span><span>#' + esc(c.kw[1]) + '</span></div>' +
      '<p>' + esc(slot === 0 ? c.m : (slot === 1 ? c.a : c.d)) + '</p></div></div>';
  }
  function tfPick(i, btn) {
    if (LKU.drawn.length >= 3 || !btn || btn.classList.contains("flip")) return;
    var c = LKU.pool[i], slot = LKU.drawn.length;
    LKU.drawn.push({card: c, slot: slot});
    btn.classList.add("flip", "on");
    btn.style.transform = "translateY(-8px) scale(1.1) rotate(0deg)";
    btn.style.zIndex = 70;
    var sib = $("tfArc").querySelectorAll(".tf-card"), k;
    for (k = 0; k < sib.length; k++) { if (sib[k] !== btn) sib[k].classList.add("dim"); }
    renderSlots();
    renderTray(slot);
    $("tfDone").textContent = String(LKU.drawn.length);
    if (LKU.drawn.length >= 3) { var hn = $("tfHint"); if (hn) hn.style.display = "none"; }
    var hint = $("tfOut").querySelector(".tf-hint");
    if (hint) hint.parentNode.removeChild(hint);
    $("tfOut").insertAdjacentHTML("beforeend", tfReading(c, slot));
    var last = $("tfOut").lastElementChild;
    setTimeout(function () {
      try { if (last && last.scrollIntoView) last.scrollIntoView({behavior: "smooth", block: "nearest"}); } catch (e) {}
    }, 420);
    if (LKU.drawn.length >= 3) {
      setTimeout(function () {
        $("tfOut").insertAdjacentHTML("beforeend", tfResult());
        var go = $("tfGo"), ag = $("tfAgain"), sh = $("tfShuffle2");
        if (go) go.onclick = function () { lfClose(); openDrill(go.getAttribute("data-pick") || "ox"); };
        if (ag) ag.onclick = function () { lfTarotStart(); };
        if (sh) sh.onclick = function () { lfTarotStart(); };
      }, 700);
    }
  }
  function tfResult() {
    var d = new Date();
    var seed = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
    for (var i = 0; i < LKU.drawn.length; i++) seed += LKU.drawn[i].card.id * (i + 2);
    var f = LUCKY[seed % LUCKY.length];
    var pick = (seed % 2 === 0) ? "blank" : "ox";
    return '<div class="tf-lucky">' +
      '<div class="h">오늘의 행운 암기 포인트</div>' +
      '<div class="num">' + esc(f.num) + '<small>' + esc(f.t) + '</small></div>' +
      '<p>' + esc(f.d) + '</p></div>' +
      '<div class="tf-acts">' +
      '<button type="button" class="pri" id="tfGo" data-pick="' + pick + '">행운 문제 풀기</button>' +
      '<button type="button" id="tfShuffle2">다시 섞기</button></div>';
  }
