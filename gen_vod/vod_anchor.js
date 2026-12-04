/* ================= 발화 시각 앵커 =================
   대본 문장 안의 '구절'을 실제로 말하기 시작하는 시각(초)으로 바꾼다.
   정규화 규칙은 gen_vod/tts_align.py 의 pron()+norm() 과 같다:
     1) 발음 규칙 적용  ~게요 → ~께요  (TTS 에 보낸 발음 대본과 같은 글자 수 1:1 치환)
     2) [^0-9A-Za-z가-힣] 제거
   chunk.w = [[단어시작, 단어끝, 누적글자수], ...]  (누적글자수는 정규화 글자 기준)
*/
var VOD_ANCHOR = (function () {
  "use strict";
  var PRON = [["게요", "께요"]];   /* 발음 규칙 — 글자 수가 같은 치환만 */
  function pron(s) {
    s = String(s == null ? "" : s);
    for (var i = 0; i < PRON.length; i++) s = s.split(PRON[i][0]).join(PRON[i][1]);
    return s;
  }
  function norm(s) { return pron(s).replace(/[^0-9A-Za-z가-힣]/g, ""); }

  function make(txt, chunk) {
    var n = norm(txt), W = (chunk && chunk.w) || [], i;
    var marks = [];           /* [시작, 끝, 끝글자수, 시작글자수] */
    var prev = 0;
    for (i = 0; i < W.length; i++) {
      marks.push([W[i][0], W[i][1], W[i][2], prev]);
      prev = W[i][2];
    }
    function timeAt(pos) {
      if (!marks.length) return null;
      if (pos < 0) pos = 0;
      for (var k = 0; k < marks.length; k++) {
        var a = marks[k];
        if (pos < a[2]) {
          var span = Math.max(1, a[2] - a[3]);
          var r = (pos - a[3]) / span;
          if (r < 0) r = 0; if (r > 1) r = 1;
          return a[0] + (a[1] - a[0]) * r;
        }
      }
      return marks[marks.length - 1][1];
    }
    function find(q, from) {
      var p = n.indexOf(q, from || 0);
      return p;
    }
    return function (phrase, occ) {
      var q = norm(phrase);
      if (!q || !n) return null;
      var pos = 0, k, hit = -1;
      for (k = 0; k <= (occ || 0); k++) {
        hit = find(q, pos);
        if (hit < 0) break;
        pos = hit + 1;
      }
      if (hit < 0 && q.length >= 6) {
        var cut = q.slice(0, 6);
        if (n.split(cut).length === 2) hit = n.indexOf(cut);   /* 한 번만 나오는 앞부분만 허용 */
      }
      if (hit < 0) return null;
      return timeAt(hit);
    };
  }
  return { make: make, norm: norm, pron: pron };
})();
