# -*- coding: utf-8 -*-
"""2026-12-22 소셜 로그인 보강(회원 탈퇴·기록 동기화·개인정보처리방침) + 관리자 링크 + AdMob 광고/리뷰 훅.

dist/index.html · dist/part-study.js · dist/sw.js · dist/privacy.html 을 제자리에서 고친다.
여러 번 실행해도 결과가 같도록 이미 바뀐 표식(__done__)을 확인한다.
"""
import io, os, re, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
P = os.path.join(DIST, "index.html")
TODAY = "2026-12-22"
ADMOB_APP = "ca-app-pub-8027085294061970~5869813195"
ADMOB_INTER = "ca-app-pub-8027085294061970/8455100583"
ADMOB_BANNER = "ca-app-pub-8027085294061970/6031108065"

src = io.open(P, encoding="utf-8").read()
orig = src


def rep(old, new, label, count=1):
    global src
    n = src.count(old)
    if n < 1:
        raise SystemExit("NOT FOUND [%s]: %r" % (label, old[:100]))
    if count == 1 and n != 1:
        raise SystemExit("AMBIGUOUS [%s] x%d: %r" % (label, n, old[:100]))
    src = src.replace(old, new) if count == -1 else src.replace(old, new, count)


DONE = "sonhae-auth-admin-ads-20261222"

# ---------------------------------------------------------------- 1. head: AdMob meta
if 'name="admob-app-id"' not in src:
    rep('<meta name="theme-color" content="#3833B2">',
        '<meta name="theme-color" content="#3833B2">\n'
        '<!-- AdMob 앱·광고 단위 ID (안드로이드 .aab 패키징 연결용 · 2026-12-22) -->\n'
        '<meta name="admob-app-id" content="%s">\n'
        '<meta name="admob-interstitial-unit" content="%s">\n'
        '<meta name="admob-banner-unit" content="%s">' % (ADMOB_APP, ADMOB_INTER, ADMOB_BANNER),
        "head meta")

# ---------------------------------------------------------------- 2. CSS: 하단 고정 배너
AD_CSS = """
<style id="adBannerStyle">
  /* ===== 하단 고정 배너(AdMob) · 2026-12-22 — 안드로이드 앱(브릿지)에서만 자리를 확보한다 ===== */
  :root{--adb:0px}
  #adBanner{display:none}
  body.adb-on{--adb:56px}
  body.adb-on #adBanner{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:29;
    height:calc(var(--adb) + env(safe-area-inset-bottom));padding:0 12px env(safe-area-inset-bottom);
    align-items:center;justify-content:center;gap:8px;background:#FFFFFF;border-top:1px solid #E5E7EB;
    box-shadow:0 -4px 14px rgba(17,24,39,.05)}
  #adBanner .ad-tag{font-size:9px;font-weight:900;color:#64748B;border:1px solid #CBD5E1;border-radius:4px;padding:1px 4px;letter-spacing:.04em}
  #adBanner .ad-banner-tx{font-size:11.5px;font-weight:700;color:#64748B}
  body.adb-on .tabbar{bottom:calc(var(--adb) + env(safe-area-inset-bottom));padding-bottom:0}
  body.adb-on .screen{padding-bottom:calc(var(--tabh) + env(safe-area-inset-bottom) + var(--adb) + 14px)}
  body.adb-on #scrSolve{padding-bottom:calc(var(--adb) + env(safe-area-inset-bottom))}
  body.adb-on #scrSolve > .qnav{padding-bottom:8px}
  body.adb-on .penbar{bottom:calc(var(--nbar) + env(safe-area-inset-bottom) + var(--adb) + 12px)}
</style>
"""
if 'id="adBannerStyle"' not in src:
    rep('</head>', AD_CSS + '</head>', "ad css")

# ---------------------------------------------------------------- 3. HTML: 배너 · 탈퇴 버튼 · 관리자 대시보드 링크
if 'id="adBanner"' not in src:
    rep('</nav>\n\n<!-- ============ OMR SHEET ============ -->',
        '</nav>\n\n'
        '<!-- 하단 고정 배너(AdMob · 안드로이드 앱 브릿지에서만 표시) -->\n'
        '<div id="adBanner" role="complementary" aria-label="광고">\n'
        '  <span class="ad-tag">AD</span>\n'
        '  <span class="ad-banner-tx" id="adBannerTx">Google AdMob 배너 광고</span>\n'
        '</div>\n\n'
        '<!-- ============ OMR SHEET ============ -->',
        "ad banner html")

rep('<p class="lg-foot">기록은 이 기기에만 저장됩니다 · 언제든 로그아웃할 수 있어요</p>\n'
    '    <button type="button" class="lg-logout" id="lgLogout" hidden>로그아웃</button>',
    '<p class="lg-foot">로그인하면 기록이 계정에 저장되고, 로그인 없이도 이 기기에 저장됩니다</p>\n'
    '    <button type="button" class="lg-logout" id="lgLogout" hidden>로그아웃</button>\n'
    '    <button type="button" class="lg-logout" id="lgWithdraw" hidden style="color:#DC2626">회원 탈퇴</button>',
    "login footer + withdraw")

rep("'<button type=\"button\" class=\"sh-sec\" id=\"admOff\">관리자 모드 해제</button>'+",
    "'<button type=\"button\" class=\"sh-sec\" id=\"admOff\">관리자 모드 해제</button>'+\n"
    "        '<a class=\"sh-sec\" href=\"/admin\" target=\"_blank\" rel=\"noopener\" style=\"display:block;text-align:center;text-decoration:none;margin-bottom:8px\">📊 관리자 대시보드 열기 (/admin)</a>'+",
    "admin sheet link")

# ---------------------------------------------------------------- 4. JS: AdMob 광고 게이트 · 리뷰 · 배너 + 기록 동기화
AD_JS = r"""
  /* =========================================================
     AdMob 광고 게이트 · 구글 인앱 리뷰 · 하단 배너 · 2026-12-22
     - 시험 채점 완료(결과 열기 직전) 와 사주/타로 결과 보기 직전에 전면광고를 한 번 거친다.
     - 안드로이드 앱(WebView) 브릿지 계약 (같은 window.AndroidAd 객체):
         window.AndroidAd.showInterstitial(reason)   // reason: "exam_result"|"drill_result"|"part_result"|"saju"|"tarot"
           → 광고가 닫히면 네이티브가 window.__sonhaeAdClosed(reason) 를 호출 (또는 Promise 반환)
         window.AndroidAd.requestReview()             // 합격 기준(60점) 충족 시 기기당 1회 — Google Play In-App Review
         window.AndroidAd.showBanner(unitId)          // 선택: 하단 배너 표시 (자리 확보는 아래 adBannerSync)
       광고 단위: 전면 ca-app-pub-8027085294061970/8455100583 · 배너 ca-app-pub-8027085294061970/6031108065
     - 브릿지가 없는 웹(크롬·사파리)에서는 즉시 결과를 열고 오류도 내지 않는다.
     ========================================================= */
  var AD_CFG = {
    appId: "ca-app-pub-8027085294061970~5869813195",
    interstitialUnitId: "ca-app-pub-8027085294061970/8455100583",
    bannerUnitId: "ca-app-pub-8027085294061970/6031108065"
  };
  window.SONHAE_AD_CONFIG = AD_CFG;
  var AD_SEEN = {}, AD_BUSY = false;
  function adBridge(){
    try{ if(window.AndroidAd && typeof window.AndroidAd.showInterstitial === "function") return window.AndroidAd; }catch(e){}
    return null;
  }
  function adHasBridge(){ return !!adBridge(); }
  function adGate(reason, done){
    var br = adBridge();
    if(!br || AD_BUSY){ done(); return; }
    AD_BUSY = true;
    var settled = false, timer = null;
    function finish(){
      if(settled) return; settled = true;
      if(timer) clearTimeout(timer);
      AD_BUSY = false;
      if(window.__sonhaeAdClosed === onClosed) window.__sonhaeAdClosed = null;
      done();
    }
    function onClosed(r){ if(r && r !== reason) return; finish(); }
    window.__sonhaeAdClosed = onClosed;
    timer = setTimeout(finish, 20000);   /* 네이티브 콜백이 끊겨도 결과가 열리도록 */
    try{
      var ret = br.showInterstitial(reason);
      if(ret === false){ finish(); return; }
      if(ret && typeof ret.then === "function"){ ret.then(finish, finish); return; }
    }catch(e){ finish(); return; }
  }
  function adGateOnce(reason, key, done){
    if(key){
      if(AD_SEEN[key]){ done(); return; }
      if(adBridge()) AD_SEEN[key] = 1;   /* 웹에는 광고가 없으므로 봤음 표시를 남기지 않는다 */
    }
    adGate(reason, done);
  }
  /* 시험 결과가 합격 기준(손해·제3 각 60점 이상)을 충족하면 구글 인앱 리뷰를 기기당 1회 요청 */
  var REVIEWKEY = "sonhae_review.v1";
  function adRequestReview(pct){
    try{
      if(!(Number(pct) >= 60)) return false;
      var br = window.AndroidAd;
      if(!br || typeof br.requestReview !== "function") return false;
      if(localStorage.getItem(REVIEWKEY)) return false;
      localStorage.setItem(REVIEWKEY, new Date().toISOString());
      setTimeout(function(){ try{ br.requestReview(); }catch(e){} }, 900);
      return true;
    }catch(e){ return false; }
  }
  function adTrack(kind, detail){
    try{
      if(!(lgRec && lgRec.mode === "social" && lgRec.uid)) return;
      var payload = JSON.stringify({kind: kind, detail: detail ? JSON.stringify(detail) : ""});
      fetch("/api/user/event", {method:"POST", credentials:"same-origin", cache:"no-store", keepalive:true,
        headers:{"Content-Type":"application/json"}, body: payload}).catch(function(){});
    }catch(e){}
  }
  /* 하단 고정 배너 — 안드로이드 앱(브릿지)이 있을 때만 56px 자리를 확보한다. 웹은 깔끔하게 숨김 */
  function adBannerSync(){
    var on = false;
    try{
      var br = window.AndroidAd;
      if(br){
        on = true;
        if(typeof br.showBanner === "function"){ try{ br.showBanner(AD_CFG.bannerUnitId); }catch(e){} }
      } else if(/[?&]adb=1/.test(location.search || "")){ on = true; }
    }catch(e){}
    if(document.body) document.body.classList.toggle("adb-on", on);
    var tx = $("adBannerTx");
    if(tx) tx.textContent = window.AndroidAd ? "Google AdMob 배너 광고" : "광고 영역";
  }

  /* =========================================================
     로그인 사용자 기록 동기화 · 2026-12-22
     - 소셜 로그인 사용자의 학습 기록(답안·오답·북마크·필기·파트 세트·사주·타로)을
       서버(D1)에 저장해 기기를 바꿔도 이어서 볼 수 있게 한다.
     - 대상 키: localStorage의 sonhae_* (로그인/동기화 메타 제외) + partExam.v1.*
     ========================================================= */
  var SonhaeSync = (function(){
    var METAKEY = "sonhae_sync.v1";
    var EXCLUDE = {"sonhae_login.v1":1,"sonhae_login.prev.v1":1,"sonhae_user.v1":1,"sonhae_sync.v1":1,"sonhae_installed.v1":1,"sonhae_reward.v1":1,"sonhae_review.v1":1};
    var uid = "", timer = null, applying = false, inflight = false, again = false;
    function isDataKey(k){ return typeof k === "string" && ((k.indexOf("sonhae_") === 0 && !EXCLUDE[k]) || k.indexOf("partExam.v1.") === 0); }
    function snapshot(){
      var out = {};
      try{ for(var i=0;i<localStorage.length;i++){ var k = localStorage.key(i); if(isDataKey(k)) out[k] = localStorage.getItem(k); } }catch(e){}
      return out;
    }
    function hasData(s){ for(var k in s){ if(k === "sonhae_exam_kind.v1") continue; if(s[k] && s[k] !== "{}" && s[k] !== "[]" && s[k] !== '""') return true; } return false; }
    function getMeta(){ try{ var o = JSON.parse(localStorage.getItem(METAKEY) || "{}"); return (o && typeof o === "object") ? o : {}; }catch(e){ return {}; } }
    function setMeta(m){ applying = true; try{ localStorage.setItem(METAKEY, JSON.stringify(m)); }catch(e){} applying = false; }
    function mergeExam(a, b){
      try{
        var A = JSON.parse(a || "null"), B = JSON.parse(b || "null");
        if(!B || !B.rounds) return b || a; if(!A || !A.rounds) return a || b;
        var out = {rounds:{}, last: B.last || A.last || 1, lastQ: B.lastQ || 0, savedAt: B.savedAt || A.savedAt};
        for(var r=1;r<=51;r++){
          var x = A.rounds[r], y = B.rounds[r];
          if(!x){ out.rounds[r] = y; continue; } if(!y){ out.rounds[r] = x; continue; }
          var cx = Array.isArray(x.answers) ? x.answers.filter(function(v){return v!==null && v!==undefined;}).length : 0;
          var cy = Array.isArray(y.answers) ? y.answers.filter(function(v){return v!==null && v!==undefined;}).length : 0;
          out.rounds[r] = (cy > cx || (y.submitted && !x.submitted)) ? y : x;
        }
        return JSON.stringify(out);
      }catch(e){ return b || a; }
    }
    function applyState(st, updatedAt){
      if(!st || !st.keys) return false;
      var changed = false; applying = true;
      try{
        for(var k in st.keys){
          if(!isDataKey(k)) continue;
          var v = st.keys[k]; if(typeof v !== "string") continue;
          var cur = localStorage.getItem(k);
          var next = v;
          if(k.indexOf("sonhae_exam50.") === 0 && cur){ next = mergeExam(cur, v); }
          if(cur !== next){ try{ localStorage.setItem(k, next); changed = true; }catch(e){} }
        }
      }catch(e){}
      applying = false;
      setMeta({uid: uid, updatedAt: updatedAt || new Date().toISOString()});
      return changed;
    }
    function schedule(){
      if(!uid || applying) return;
      clearTimeout(timer);
      timer = setTimeout(push, 1200);
    }
    function push(){
      clearTimeout(timer); timer = null;
      if(!uid || applying) return;
      if(inflight){ again = true; return; }
      var body = JSON.stringify({keys: snapshot()});
      if(body.length > 190000) return;
      inflight = true;
      fetch("/api/user/state", {method:"POST", credentials:"same-origin", cache:"no-store", keepalive:true,
        headers:{"Content-Type":"application/json"}, body: body})
        .then(function(r){ return r.json(); })
        .then(function(d){
          inflight = false;
          if(d && d.ok && d.updatedAt){ setMeta({uid: uid, updatedAt: d.updatedAt}); }
          if(again){ again = false; push(); }
        }).catch(function(){ inflight = false; });
    }
    function onLogin(newUid){
      if(!newUid) return;
      uid = newUid;
      fetch("/api/user/state", {credentials:"same-origin", cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
          if(!d || !d.ok) return;
          var meta = getMeta();
          var localT = Date.parse(meta.updatedAt || 0) || 0;
          var serverT = d.updatedAt ? (Date.parse(d.updatedAt) || 0) : 0;
          var hasLocal = hasData(snapshot());
          var st = d.state;
          var hasServer = !!(st && st.keys && Object.keys(st.keys).length);
          if(hasServer){
            if(hasLocal && meta.uid === newUid && localT > serverT + 1500){ push(); return; }
            /* 서버 기록을 우선 적용. 기기에만 있던 게스트 기록은 회차별로 합쳐진다. */
            var changed = applyState(st, d.updatedAt);
            if(changed){ push(); setTimeout(function(){ try{ location.reload(); }catch(e){} }, 350); }
            return;
          }
          if(hasLocal) push();
        }).catch(function(){});
    }
    function logout(){ uid = ""; clearTimeout(timer); timer = null; }
    /* localStorage 변경 감지 → 1.2초 뒤 서버로 저장 */
    try{
      var _set = Storage.prototype.setItem, _rem = Storage.prototype.removeItem;
      Storage.prototype.setItem = function(k, v){
        _set.apply(this, arguments);
        try{ if(this === window.localStorage && isDataKey(k) && !applying) schedule(); }catch(e){}
      };
      Storage.prototype.removeItem = function(k){
        _rem.apply(this, arguments);
        try{ if(this === window.localStorage && isDataKey(k) && !applying) schedule(); }catch(e){}
      };
    }catch(e){}
    try{
      window.addEventListener("pagehide", function(){ if(uid && timer) push(); });
      document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "hidden" && uid) push(); });
    }catch(e){}
    return {onLogin: onLogin, logout: logout, flush: push, uid: function(){ return uid; }};
  })();
  window.SonhaeAd = { gate: adGate, gateOnce: adGateOnce, hasBridge: adHasBridge, requestReview: adRequestReview, track: adTrack, banner: adBannerSync, config: AD_CFG };
"""
if "window.SonhaeAd = {" not in src:
    rep("  /* ================= login / onboarding · hidden admin (2026-12-07) ================= */",
        AD_JS + "\n  /* ================= login / onboarding · hidden admin (2026-12-07) ================= */",
        "ad+sync js")

# ---------------------------------------------------------------- 5. 로그인/부팅 · 기록 동기화 연결
rep("""  function lgEnter(mode, provider, realNick, uid){
    var now = new Date().toISOString();
    if(mode==="guest" && user && user.provider==="admin"){ user = {}; saveMap(UKEY, user); }
    var rec = {mode:mode, provider:provider||mode, agreed:!!lgConsent, at:now};
    if(mode==="admin") rec.admin = true;
    if(mode==="social" && uid) rec.uid = uid;
    lgRec = rec;
    try{ localStorage.setItem(LKEY, JSON.stringify(rec)); }catch(e){}
    if(mode==="social"){
      var dflt = {kakao:"카카오 수험생", naver:"네이버 수험생", google:"구글 수험생"}[provider] || "수험생";
      var rn = realNick ? String(realNick).replace(/\\s+/g," ").trim().slice(0,20) : "";
      user = {nick: rn || dflt, provider:provider, at:now};
      if(uid) user.uid = uid;
      saveMap(UKEY, user);
    }""",
"""  function lgEnter(mode, provider, realNick, uid){
    var now = new Date().toISOString();
    if(mode==="guest" && user && user.provider==="admin"){ user = {}; saveMap(UKEY, user); }
    var rec = {mode:mode, provider:provider||mode, agreed:!!lgConsent, at:now};
    if(mode==="admin") rec.admin = true;
    if(mode==="social" && uid) rec.uid = uid;
    lgRec = rec;
    try{ localStorage.setItem(LKEY, JSON.stringify(rec)); }catch(e){}
    if(mode==="social"){
      var dflt = {kakao:"카카오 수험생", naver:"네이버 수험생", google:"구글 수험생"}[provider] || "수험생";
      var rn = realNick ? String(realNick).replace(/\\s+/g," ").trim().slice(0,20) : "";
      user = {nick: rn || dflt, provider:provider, at:now};
      if(uid) user.uid = uid;
      saveMap(UKEY, user);
      try{ if(uid) SonhaeSync.onLogin(uid); }catch(e){}   /* 2026-12-22: 서버 기록 이어받기 */
    }""",
    "lgEnter sync")

rep("""  function lgLogoutAll(){
    lgServerLogout();""",
"""  function lgLogoutAll(){
    try{ SonhaeSync.logout(); }catch(e){}
    lgServerLogout();""",
    "lgLogoutAll sync")

OLD_BOOT = """  var FORCE_LOGIN_BOOT = true;
  function lgBoot(){
    var oauthBack = /[?&](oauth|oauth_error)=/.test(location.search || "");
    if(FORCE_LOGIN_BOOT){
      /* 관리자 모드는 고정 — 앱을 다시 열거나 새로고침해도 유지된다 (2026-12-16) */
      try{ lgLoad(); }catch(e){}
      if(lgIsAdmin()){
        lgRenderHeader();
        if(!oauthBack) lgHide();
        if($("login")) $("login").setAttribute("aria-hidden","true");
        return;
      }
      lgRec = null;
      try{ localStorage.removeItem(LKEY); }catch(e){}
      lgRenderHeader();
      if(!oauthBack) lgShow(false);
      if($("login")) $("login").setAttribute("aria-hidden", oauthBack ? "true" : "false");
      return;
    }
    lgLoad();
    lgRenderHeader();
    if(!lgLogged() && !oauthBack) lgShow(false);
    if($("login")) $("login").setAttribute("aria-hidden", (lgLogged() || oauthBack) ? "true" : "false");
  }"""
NEW_BOOT = """  var FORCE_LOGIN_BOOT = true;
  function lgBoot(){
    var oauthBack = /[?&](oauth|oauth_error)=/.test(location.search || "");
    /* 관리자 모드는 고정 — 앱을 다시 열거나 새로고침해도 유지된다 (2026-12-16) */
    try{ lgLoad(); }catch(e){}
    if(lgIsAdmin()){
      lgRenderHeader();
      if(!oauthBack) lgHide();
      if($("login")) $("login").setAttribute("aria-hidden","true");
      return;
    }
    lgRenderHeader();
    /* OAuth 콜백 복귀는 lgOAuthReturn() 이 /api/auth/me 로 이어서 처리한다 */
    if(oauthBack || !FORCE_LOGIN_BOOT){ return; }
    /* 서버 로그인 세션(30일 쿠키)이 살아 있으면 로그인 화면 없이 이어서 시작 (2026-12-22) */
    fetch("/api/auth/me", {credentials:"same-origin", cache:"no-store"})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(d && d.ok && d.provider && d.uid){
          lgConsent = true;
          lgEnter("social", d.provider, d.nick || "", d.uid);
        } else {
          lgRec = null;
          try{ localStorage.removeItem(LKEY); }catch(e){}
          lgRenderHeader();
          lgShow(false);
          if($("login")) $("login").setAttribute("aria-hidden","false");
        }
      }).catch(function(){
        lgRec = null;
        try{ localStorage.removeItem(LKEY); }catch(e){}
        lgRenderHeader();
        lgShow(false);
        if($("login")) $("login").setAttribute("aria-hidden","false");
      });
  }"""
rep(OLD_BOOT, NEW_BOOT, "lgBoot session restore")

# ---------------------------------------------------------------- 6. 회원 탈퇴 + renderAccount
OLD_ACC_START = """  function renderAccount(){
    var host = $("accountCard"); if(!host) return;
    var logged = !!(user && user.nick);
    var h = '<div class="sec" style="margin-top:6px"><b>내 계정</b><span>기기에 저장됩니다</span></div><div class="card">';
    if(logged){
      h += '<div class="acc"><div class="av">'+(user.provider==="kakao"?"💬":"🙂")+'</div>'+
        '<div class="tx"><b>'+esc(user.nick)+'</b><span>'+(user.provider==="kakao"?"카카오로 시작함 (기기 저장)":"기기 프로필")+'</span></div>'+
        '<button type="button" class="out" data-logout>로그아웃</button></div>';
      h += '<div style="height:10px"></div>';
      h += '<div class="accrow" data-nick>닉네임 변경<span>'+esc(user.nick)+'</span><span class="ar">›</span></div>';
    } else {"""
NEW_ACC_START = """  function accountWithdraw(){
    if(!(lgRec && lgRec.mode === "social")){
      toast("소셜 로그인 후 탈퇴할 수 있어요", "로그인 없이 이용한 기록은 이 기기에만 저장됩니다");
      return;
    }
    if(!confirm("회원 탈퇴하시겠어요?\\n\\n계정과 서버에 저장된 학습 기록·오답·사주·타로 기록이 모두 즉시 삭제되며 되돌릴 수 없습니다.")) return;
    fetch("/api/auth/withdraw", {method:"POST", credentials:"same-origin", cache:"no-store"})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(d && d.ok){
          try{ SonhaeSync.logout(); }catch(e){}
          try{
            var del = [];
            for(var i=0;i<localStorage.length;i++){ var k = localStorage.key(i); if(k && (k.indexOf("sonhae_") === 0 || k.indexOf("partExam.v1.") === 0)) del.push(k); }
            for(var j=0;j<del.length;j++) localStorage.removeItem(del[j]);
          }catch(e){}
          lgRec = null; user = {}; try{ saveMap(UKEY, user); }catch(e){}
          try{ lgRenderHeader(); }catch(e){}
          try{ renderAccount(); }catch(e){}
          try{ lgShow(false); }catch(e){}
          try{ for(var z=localStorage.length-1;z>=0;z--){ var zk=localStorage.key(z); if(zk && (zk.indexOf("sonhae_") === 0 || zk.indexOf("partExam.v1.") === 0)) localStorage.removeItem(zk); } }catch(e){}
          toast("회원 탈퇴가 완료됐어요", "계정과 모든 기록을 삭제했습니다");
          setTimeout(function(){ try{ location.replace("/"); }catch(e){ location.href = "/"; } }, 1100);
        } else if(d && d.error === "login_required"){
          toast("로그인 세션이 만료됐어요", "다시 로그인한 뒤 탈퇴해 주세요");
        } else {
          toast("탈퇴 처리에 실패했어요", "잠시 후 다시 시도해 주세요");
        }
      }).catch(function(){ toast("네트워크 오류로 탈퇴하지 못했어요", "연결을 확인한 뒤 다시 시도해 주세요"); });
  }
  function renderAccount(){
    var host = $("accountCard"); if(!host) return;
    var logged = !!(user && user.nick);
    var social = !!(lgRec && lgRec.mode === "social");
    var pname = {kakao:"카카오", google:"Google", naver:"네이버"}[user && user.provider] || "소셜";
    var h = '<div class="sec" style="margin-top:6px"><b>내 계정</b><span>'+(social ? "계정에 기록 저장됨" : "기기에 저장됩니다")+'</span></div><div class="card">';
    if(logged){
      h += '<div class="acc"><div class="av">'+(user.provider==="kakao"?"💬":user.provider==="naver"?"🟢":user.provider==="google"?"🔵":"🙂")+'</div>'+
        '<div class="tx"><b>'+esc(user.nick)+'</b><span>'+(social ? pname+" 로그인 · 기록이 계정에 저장돼요" : "게스트 · 기록은 이 기기에만 저장돼요")+'</span></div>'+
        '<button type="button" class="out" data-logout>로그아웃</button></div>';
      h += '<div style="height:10px"></div>';
      h += '<div class="accrow" data-nick>닉네임 변경<span>'+esc(user.nick)+'</span><span class="ar">›</span></div>';
      if(social) h += '<div class="accrow" data-withdraw style="color:#DC2626">회원 탈퇴<span>계정·서버 기록까지 즉시 삭제</span><span class="ar">›</span></div>';
    } else {"""
rep(OLD_ACC_START, NEW_ACC_START, "account withdraw + renderAccount head")

rep("""      h += '<button type="button" class="lgpri" id="kakaoBtn">로그인 · 회원가입</button>';
      h += '<div class="kakao-note">카카오 · 네이버 · Google 계정으로 3초 만에 시작할 수 있어요.<br>학습 기록은 이 기기에 저장됩니다.</div>';""",
"""      h += '<button type="button" class="lgpri" id="kakaoBtn">로그인 · 회원가입</button>';
      h += '<div class="kakao-note">카카오 · 네이버 · Google 계정으로 3초 만에 시작할 수 있어요.<br>로그인하면 학습 기록이 계정에 저장되어 기기를 바꿔도 이어집니다.</div>';""",
    "account guest note")

rep("""    var nk = host.querySelector("[data-nick]"); if(nk) nk.onclick = askNick;
    var lo = host.querySelector("[data-logout]"); if(lo) lo.onclick = function(){""",
"""    var nk = host.querySelector("[data-nick]"); if(nk) nk.onclick = askNick;
    var wd = host.querySelector("[data-withdraw]"); if(wd) wd.onclick = accountWithdraw;
    var lo = host.querySelector("[data-logout]"); if(lo) lo.onclick = function(){""",
    "account bind withdraw")

# ---------------------------------------------------------------- 7. lgShow/lgBind: 탈퇴 버튼 · 배너 초기화
rep("""    if($("lgLogout")) $("lgLogout").hidden = !lgLogged();
    el.scrollTop = 0;""",
"""    if($("lgLogout")) $("lgLogout").hidden = !lgLogged();
    if($("lgWithdraw")) $("lgWithdraw").hidden = !(lgRec && lgRec.mode === "social");
    el.scrollTop = 0;""",
    "lgShow withdraw toggle")

rep("""    var lo = $("lgLogout");
    if(lo) lo.onclick = function(){ lgLogoutAll(); };""",
"""    var lo = $("lgLogout");
    if(lo) lo.onclick = function(){ lgLogoutAll(); };
    var lw = $("lgWithdraw");
    if(lw) lw.onclick = function(){ accountWithdraw(); };""",
    "lgBind withdraw")

rep("""  try{ lgBoot(); }catch(e){ if(window.__errs) window.__errs.push("lgBoot:"+e.message); }
  try{ lgOAuthReturn(); }catch(e){ if(window.__errs) window.__errs.push("lgOAuthReturn:"+e.message); }""",
"""  try{ lgBoot(); }catch(e){ if(window.__errs) window.__errs.push("lgBoot:"+e.message); }
  try{ lgOAuthReturn(); }catch(e){ if(window.__errs) window.__errs.push("lgOAuthReturn:"+e.message); }
  try{ adBannerSync(); }catch(e){}   /* 하단 배너 자리 — 안드로이드 브릿지가 있을 때만 표시 */""",
    "boot adBannerSync")

# ---------------------------------------------------------------- 8. 시험 결과 전면광고 + 이용 기록 + 인앱 리뷰
rep("""    $("resBody").innerHTML = h;
    $("resWrong").textContent = es.ok ? "틀린 문제 보기" : "틀린 문제부터 보기";
    openSheet("resultSheet");
  }""",
"""    $("resBody").innerHTML = h;
    $("resWrong").textContent = es.ok ? "틀린 문제 보기" : "틀린 문제부터 보기";
    /* 2026-12-22: 채점 결과(점수) 확인 직전 전면광고 → 결과 열기 → 합격 기준 충족 시 인앱 리뷰 1회 */
    adGateOnce("exam_result", "exam:" + examKind + ":" + cur, function(){
      openSheet("resultSheet");
      adTrack("exam_result", {round: cur, track: examKind, mode: ex ? "exam" : "learn", sScore: es.sScore, tScore: es.tScore, ok: !!es.ok});
      if(es.ok) adRequestReview(Math.min(es.sScore, es.tScore));
    });
  }""",
    "showResult ad gate")

rep("""    save();
    closeSheet("res"); closeSheet("omr");
    retrying = false; qIdx = 0; state.lastQ = 0; save();""",
"""    save();
    delete AD_SEEN["exam:" + examKind + ":" + cur];
    closeSheet("res"); closeSheet("omr");
    retrying = false; qIdx = 0; state.lastQ = 0; save();""",
    "resetRound clear AD_SEEN")

# ---------------------------------------------------------------- 9. OX 드릴 결과 전면광고
rep("""  function dlFinishGrade(){
    if(!DL.run.graded){ dlRecordSet(); DL.run.graded = true; }
    DL.phase = "result"; dlRender();
    $("drBody").scrollTop = 0;
  }""",
"""  function dlFinishGrade(){
    var fresh = !DL.run.graded;
    if(fresh){ dlRecordSet(); DL.run.graded = true; }
    var show = function(){ DL.phase = "result"; dlRender(); $("drBody").scrollTop = 0; };
    if(!fresh){ show(); return; }
    /* 2026-12-22: OX 세트 채점 완료 → 전면광고 → 결과 */
    adGateOnce("drill_result", "drill:" + DL.run.id, function(){
      show();
      var total = (DL.set && DL.set.length) || 1, pct = Math.round((DL.right / total) * 100);
      adTrack("drill_result", {mode: DL.mode, right: DL.right, total: total});
      adRequestReview(pct);
    });
  }""",
    "dlFinishGrade ad gate")

# ---------------------------------------------------------------- 10. 사주·타로 전면광고 (AndroidAd 우선)
rep("""  function rwGo(kind, btn, done) {
    if (btn && btn.classList.contains("busy")) return;
    if (rwSeen(kind)) { done(); return; }
    var br = rwBridge();
    var sub = btn ? btn.querySelector(".rw-sub") : null;
    var note = rwNoteEl(btn);
    if (br) {""",
"""  function rwGo(kind, btn, done) {
    if (btn && btn.classList.contains("busy")) return;
    if (rwSeen(kind)) { done(); return; }
    var sub = btn ? btn.querySelector(".rw-sub") : null;
    var note = rwNoteEl(btn);
    /* 2026-12-22: 안드로이드 앱은 전면광고(AndroidAd.showInterstitial) → 결과 열기 */
    if (adHasBridge()) {
      if (btn) btn.classList.add("busy");
      if (sub) sub.textContent = "광고 재생 중…";
      if (note) note.textContent = rwNoteText(kind, "busy");
      adGate(kind, function () {
        if (btn) btn.classList.remove("busy");
        rwMark(kind); adTrack(kind, {}); done();
      });
      return;
    }
    var br = rwBridge();
    if (br) {""",
    "rwGo androidad path")

rep("""        rwMark(kind); done();
      };
      try { br.showRewarded(kind); return; } catch (e) { window.__sonhaeRewardDone = null; if (btn) btn.classList.remove("busy"); }
    }
    /* 광고 브릿지 없음 — 사용자가 막히지 않게 아주 짧은 전환만 보여 주고 결과로 */
    if (btn) btn.classList.add("busy");
    if (sub) sub.textContent = "결과 준비 중…";
    if (note) note.textContent = "잠시만 기다려 주세요";
    setTimeout(function () { rwMark(kind); if (btn) btn.classList.remove("busy"); done(); }, 850);""",
"""        rwMark(kind); adTrack(kind, {}); done();
      };
      try { br.showRewarded(kind); return; } catch (e) { window.__sonhaeRewardDone = null; if (btn) btn.classList.remove("busy"); }
    }
    /* 광고 브릿지 없음 — 사용자가 막히지 않게 아주 짧은 전환만 보여 주고 결과로 */
    if (btn) btn.classList.add("busy");
    if (sub) sub.textContent = "결과 준비 중…";
    if (note) note.textContent = "잠시만 기다려 주세요";
    setTimeout(function () { rwMark(kind); if (btn) btn.classList.remove("busy"); adTrack(kind, {}); done(); }, 850);""",
    "rwGo track")

# ---------------------------------------------------------------- 11. part-study 버전 올리기 (결과 게이트 패치 반영)
rep('import("./part-study.js?v=20261221e")', 'import("./part-study.js?v=20261222a")', "part-study version 1", count=-1)

# ---------------------------------------------------------------- 12. 약관·개인정보처리방침 (앱 내 모달)
rep('var TODAY = "2026-12-16";', 'var TODAY = "%s";' % TODAY, "TODAY")

rep("""      '<h3>제7조 (문의)</h3><p>서비스 문의와 오류 신고는 일하잡(ilhajob.com) 또는 이메일(jonghanan574@gmail.com)로 받습니다.</p>'+""",
"""      '<h3>제7조 (계정과 회원 탈퇴)</h3><p>이용자는 카카오·네이버·Google 소셜 로그인으로 계정을 만들 수 있으며, 앱의 [내 계정]에서 언제든 <b>회원 탈퇴</b>할 수 있습니다. 탈퇴하면 계정과 서버에 저장된 학습 기록이 즉시 삭제되며 되돌릴 수 없습니다.</p>'+
      '<h3>제8조 (광고)</h3><p>앱은 무료 운영을 위해 Google AdMob 광고를 표시합니다. 광고에 관한 사항은 개인정보처리방침 제6항을 따릅니다.</p>'+
      '<h3>제9조 (문의)</h3><p>서비스 문의와 오류 신고는 일하잡(ilhajob.com) 또는 이메일(jonghanan574@gmail.com)로 받습니다.</p>'+""",
    "terms clauses")

PRIVACY_HTML_INAPP = (
    '<p>보험설계사 쪽집게(이하 "앱")는 이용자의 개인정보를 최소한으로 다루며, 아래와 같이 처리합니다. (시행일 ' + TODAY + ')</p>'
    '<h3>1. 수집하는 정보</h3>'
    '<ul>'
    '<li><b>소셜 로그인</b>(카카오·Google·네이버): 제공자의 계정 고유 식별자를 일방향 해시(SHA-256)로 변환한 값, 제공자가 알려 준 <b>닉네임</b>(표시용), 약관 동의 여부. 이메일·전화번호·친구 목록·프로필 사진은 받지 않습니다.</li>'
    '<li><b>자동 수집</b>: 가입 일시, 최근 접속 일시, 접속 횟수</li>'
    '<li><b>학습 기록</b>(로그인 시 서버 보관): 회차별 답안·채점 결과·오답·북마크·필기·보기 소거, 파트별 OX 세트 기록, 사주 입력(생년월일·태어난 시·성별)과 풀이, 타로 선택 카드와 풀이</li>'
    '<li><b>이용 기록</b>: 시험 채점 완료, OX·파트 세트 채점, 사주·타로 결과 조회의 횟수와 일시</li>'
    '<li><b>광고(Google AdMob)</b>: 광고 제공을 위해 Google이 광고 식별자(Android 광고 ID), 기기 정보, IP 주소, 대략적 위치, 광고 노출·클릭 정보를 수집·이용할 수 있습니다.</li>'
    '</ul>'
    '<p>위치(GPS)·연락처·사진·통화 기록은 수집하지 않습니다. 로그인 없이 이용하는 경우 학습 기록은 이용자 기기(브라우저 저장소)에만 저장됩니다.</p>'
    '<h3>2. 이용 목적</h3>'
    '<p>회원 식별과 로그인 유지, 기기를 바꿔도 학습 진도·오답·사주·타로 기록을 이어서 제공, 서비스 이용 통계와 개선, 광고 게재.</p>'
    '<h3>3. 보관 기간과 파기</h3>'
    '<ul>'
    '<li>계정 정보와 서버에 저장된 학습·이용 기록은 <b>회원 탈퇴 시 즉시 삭제</b>합니다(복구 불가).</li>'
    '<li>로그인 세션 쿠키 <b>30일</b>, 로그인 진행 쿠키 10분, 관리자 로그인 12시간 뒤 자동 만료됩니다.</li>'
    '<li>이용자 기기의 기록은 브라우저 저장소를 지우거나 회원 탈퇴하면 함께 삭제됩니다.</li>'
    '<li>광고 정보의 보관 기간은 Google의 개인정보처리방침을 따릅니다.</li>'
    '</ul>'
    '<h3>4. 회원 탈퇴 · 데이터 삭제 방법</h3>'
    '<ul>'
    '<li><b>앱·웹에서 즉시 탈퇴</b>: 소셜 로그인 → 홈 오른쪽 위 사람 아이콘(내 계정) 또는 로그인 화면 → <b>회원 탈퇴</b> → 확인. 계정과 서버의 모든 기록이 즉시 삭제됩니다.</li>'
    '<li><b>이메일 요청</b>: 로그인이 어렵다면 가입에 쓴 소셜 계정과 닉네임을 적어 <a href="mailto:jonghanan574@gmail.com">jonghanan574@gmail.com</a> 으로 보내 주세요. 영업일 기준 3일 이내에 삭제합니다.</li>'
    '<li>안내 페이지: <a href="https://sonhae-exam.pages.dev/privacy#delete" target="_blank" rel="noopener">sonhae-exam.pages.dev/privacy#delete</a></li>'
    '</ul>'
    '<h3>5. 제3자 제공 및 처리위탁</h3>'
    '<p>이용자의 개인정보를 판매하거나 광고주에게 제공하지 않습니다. 서비스 운영을 위해 아래에 처리를 맡깁니다.</p>'
    '<ul>'
    '<li><b>Cloudflare</b>: 사이트 호스팅 및 데이터베이스(D1) 보관</li>'
    '<li><b>Google</b>: AdMob 광고 게재, Google OAuth 로그인</li>'
    '<li><b>카카오·네이버</b>: 소셜 로그인</li>'
    '</ul>'
    '<h3>6. 광고(Google AdMob) 안내</h3>'
    '<ul>'
    '<li>앱은 무료 운영을 위해 Google AdMob을 사용합니다. AdMob 앱 ID: <b>ca-app-pub-8027085294061970~5869813195</b></li>'
    '<li>광고 단위: 전면 <b>ca-app-pub-8027085294061970/8455100583</b>(시험 채점·사주·타로 결과 보기 전) · 배너 <b>ca-app-pub-8027085294061970/6031108065</b>(화면 하단)</li>'
    '<li>시험 채점 결과·사주·타로 결과를 열기 전 <b>전면 광고</b>, 화면 아래 <b>배너 광고</b>가 표시될 수 있습니다.</li>'
    '<li>Google은 맞춤형 광고 제공을 위해 광고 ID와 기기 정보를 이용할 수 있습니다. 맞춤 광고는 Android 설정 → Google → 광고(또는 설정 → 개인정보 → 광고)에서 끄거나 광고 ID를 재설정할 수 있습니다.</li>'
    '<li>자세히: <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google 개인정보처리방침</a> · <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">Google 광고 기술</a></li>'
    '</ul>'
    '<h3>7. 쿠키와 기기 저장소</h3>'
    '<p>로그인 유지를 위해 쿠키 <b>sonhae_sid</b>(30일, HttpOnly·보안)와 로그인 진행용 <b>sonhae_oauth</b>(10분)를 사용합니다. 학습 기록과 설정은 기기 저장소(localStorage)에, 로그인 시에는 서버(D1)에도 저장됩니다.</p>'
    '<h3>8. 이용자의 권리</h3>'
    '<p>이용자는 언제든지 자신의 정보를 조회·정정하거나 회원 탈퇴로 삭제할 수 있고, 브라우저의 기기 저장소를 지울 수도 있습니다. 요청은 이메일로도 받습니다.</p>'
    '<h3>9. 아동의 개인정보</h3>'
    '<p>만 14세 미만 아동의 개인정보를 의도적으로 수집하지 않습니다.</p>'
    '<h3>10. 안전성 확보</h3>'
    '<p>모든 통신은 HTTPS로 암호화하며, 제공자 계정 식별자는 일방향 해시로만 저장하고, 서버 데이터는 운영자만 접근할 수 있습니다.</p>'
    '<h3>11. 문의</h3>'
    '<p>개인정보 관련 문의·요청: 일하잡(ilhajob.com) · <a href="mailto:jonghanan574@gmail.com">jonghanan574@gmail.com</a></p>'
    '<div class="mt">시행일: ' + TODAY + ' · 운영: 일하잡 · 문의: jonghanan574@gmail.com</div>'
)
m = re.search(r'    privacy: \{t:"개인정보처리방침", h:.*?\n    about: \{t:"앱 정보", h:', src, re.S)
if not m:
    raise SystemExit("privacy block not found")
if "회원 탈퇴 · 데이터 삭제 방법" not in m.group(0):
    new_priv = '    privacy: {t:"개인정보처리방침", h:\n      ' + json.dumps(PRIVACY_HTML_INAPP, ensure_ascii=False) + ' },\n    about: {t:"앱 정보", h:'
    src = src[:m.start()] + new_priv + src[m.end():]

# 개인정보처리방침 '웹에서 전체 보기' 링크 문구 유지
if "; /* %s */" % DONE not in src:
    src = src.replace("(function(){\n  \"use strict\";", "(function(){ /* %s */\n  \"use strict\";" % DONE, 1)

if src != orig:
    io.open(P, "w", encoding="utf-8").write(src)
    print("index.html patched:", len(orig), "->", len(src))
else:
    print("index.html: no change (already patched?)")

# ---------------------------------------------------------------- 13. part-study.js 결과 전면광고 게이트
PP = os.path.join(DIST, "part-study.js")
ps = io.open(PP, encoding="utf-8").read()
old_move = "  const move = (view,i=0,set=state.set) => go({s:state.s,view,set,i});"
new_move = """  const moveRaw = (view,i=0,set=state.set) => go({s:state.s,view,set,i});
  const move = (view,i=0,set=state.set) => {
    if(view==='result' && window.SonhaeAd && typeof window.SonhaeAd.gateOnce==='function'){
      window.SonhaeAd.gateOnce('part_result', 'part:'+state.s+':'+set, () => {
        moveRaw(view,i,set);
        try{ window.SonhaeAd.track && window.SonhaeAd.track('part_result',{part:state.s,set:set}); }catch(e){}
      });
      return;
    }
    moveRaw(view,i,set);
  };"""
if "const moveRaw" not in ps:
    if old_move not in ps:
        raise SystemExit("part-study move not found")
    ps = ps.replace(old_move, new_move, 1)
    io.open(PP, "w", encoding="utf-8").write(ps)
    print("part-study.js patched")
else:
    print("part-study.js: already patched")

# ---------------------------------------------------------------- 14. sw.js 캐시 버전
SW = os.path.join(DIST, "sw.js")
sw = io.open(SW, encoding="utf-8").read()
if 'const VERSION = "sonhae-cbt-v20261222a";' not in sw:
    sw = sw.replace('const VERSION = "sonhae-cbt-v20261221f";', 'const VERSION = "sonhae-cbt-v20261222a";', 1)
    sw = sw.replace('const PREVIOUS_LESSONS = "sonhae-cbt-v20261221e-core";', 'const PREVIOUS_LESSONS = "sonhae-cbt-v20261221f-core";', 1)
    if '"/account-delete.html"' not in sw:
        sw = sw.replace('  "/privacy.html",\n', '  "/privacy.html",\n  "/account-delete.html",\n', 1)
    io.open(SW, "w", encoding="utf-8").write(sw)
    print("sw.js patched")
else:
    print("sw.js: already patched")
print("done")
