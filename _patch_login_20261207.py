# -*- coding: utf-8 -*-
"""2026-12-07 로그인/온보딩 + 숨은 관리자 진입 패치 (dist/index.html 직접 수정)"""
import io, sys, shutil, datetime

P = "dist/index.html"
src = io.open(P, encoding="utf-8").read()
orig = src

def rep(old, new, count=1, label=""):
    global src
    if src.count(old) < 1:
        raise SystemExit("NOT FOUND [%s]: %r" % (label, old[:90]))
    if count == 1 and src.count(old) != 1:
        # allow multi replace when count == -1 (all)
        if count != -1:
            raise SystemExit("AMBIGUOUS [%s] x%d" % (label, src.count(old)))
    src = src.replace(old, new) if count == -1 else src.replace(old, new, count)

# ---------------------------------------------------------------- 1. 앱 이름 통일
rep("<title>손해보험 쪽집게 · 2026 합격 패키지 (51회 2,550문항)</title>",
    "<title>보험설계사 쪽집게 · 2026 손해·생명보험 합격 패키지 (51회 2,550문항)</title>",
    label="title")
rep('<meta name="apple-mobile-web-app-title" content="손해보험 CBT">',
    '<meta name="apple-mobile-web-app-title" content="보험설계사 쪽집게">', label="apple title")
rep('content="2026 손해보험 설계사 자격시험 합격 패키지. 51회 2,550문항, 볼펜 필기와 보기 소거, 즉시 해설과 실전 채점, 과목별 오답노트와 합격통계."',
    'content="2026 손해·생명보험 설계사 자격시험 합격 패키지. 51회 2,550문항, 볼펜 필기와 보기 소거, 즉시 해설과 실전 채점, 과목별 오답노트와 합격통계."',
    label="description")
rep('  <div class="sp-t">손해보험 쪽집게</div>',
    '  <div class="sp-t">보험설계사 쪽집게</div>', label="splash")
rep('<div class="h-bt"><b>손해보험 쪽집게</b><i>2026 합격 패키지</i></div>',
    '<div class="h-bt"><b>보험설계사 쪽집게</b><i>손해·생명보험 2026</i></div>', label="header brand")
rep('<div class="cp">손해보험 쪽집게 · 51회 2,550문항<br>',
    '<div class="cp">보험설계사 쪽집게 · 51회 2,550문항<br>', label="footer cp")
rep('<p>본 약관은 손해보험 쪽집게(이하 "앱")가 제공하는 손해보험 설계사 자격시험 학습 서비스의 이용 조건을 정합니다.</p>',
    '<p>본 약관은 보험설계사 쪽집게(이하 "앱")가 제공하는 손해·생명보험 설계사 자격시험 학습 서비스의 이용 조건을 정합니다.</p>',
    label="terms")
rep("<p><b>손해보험 쪽집게</b> · 2026 손해보험 설계사 자격시험 대비</p>",
    "<p><b>보험설계사 쪽집게</b> · 2026 손해·생명보험 설계사 자격시험 대비</p>", label="about")

# ---------------------------------------------------------------- 2. CSS
CSS = r'''
  /* =========================================================
     LOGIN / ONBOARDING · 2026-12-07
     ========================================================= */
  #login{position:fixed;inset:0;z-index:260;display:none;flex-direction:column;
    background:
      radial-gradient(120% 300px at 50% -130px, #DDF7FE 0%, rgba(221,247,254,0) 70%),
      radial-gradient(95% 420px at 112% 104%, #E7FBF6 0%, rgba(231,251,246,0) 62%),
      radial-gradient(80% 320px at -12% 78%, #EAF7FF 0%, rgba(234,247,255,0) 66%),
      linear-gradient(178deg,#FFFFFF 0%,#FCFEFE 46%,#F3FAFC 100%);
    overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;
    -webkit-overflow-scrolling:touch;
    animation:lgIn .46s cubic-bezier(.2,.9,.25,1) both}
  #login.on{display:flex}
  @keyframes lgIn{from{opacity:0;transform:translateY(12px) scale(.995)}to{opacity:1;transform:none}}
  #login::before{content:"";position:absolute;left:-30%;top:-16%;width:160%;height:52%;pointer-events:none;
    background:radial-gradient(circle at 50% 50%,rgba(22,184,214,.13),rgba(22,184,214,0) 62%)}
  #login::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;
    background-image:radial-gradient(rgba(12,90,110,.055) .7px, transparent .7px);
    background-size:17px 17px;
    -webkit-mask-image:linear-gradient(180deg,rgba(0,0,0,.6),transparent 42%);
    mask-image:linear-gradient(180deg,rgba(0,0,0,.6),transparent 42%)}
  .lg-in{position:relative;z-index:3;width:100%;max-width:430px;margin:0 auto;min-height:100%;
    display:flex;flex-direction:column;
    padding:calc(26px + env(safe-area-inset-top)) 26px calc(16px + env(safe-area-inset-bottom))}
  .lg-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
  .lg-mark{width:66px;height:66px;border-radius:21px;display:grid;place-items:center;cursor:pointer;
    background:linear-gradient(158deg,#FFFFFF,#F4FDFF 62%,#E8F9FE);
    border:1px solid #DCEFF6;
    box-shadow:0 14px 30px rgba(14,159,186,.15), inset 0 1px 0 #fff,
               0 0 0 7px rgba(22,184,214,.045);
    -webkit-tap-highlight-color:transparent;transition:transform .14s ease}
  .lg-mark:active{transform:scale(.96)}
  .lg-mark svg{width:38px;height:38px;display:block}
  .lg-x{width:38px;height:38px;border-radius:50%;border:1px solid #E4EEF3;background:rgba(255,255,255,.86);
    color:#5E7783;font-size:14px;font-weight:900;cursor:pointer;display:grid;place-items:center;
    box-shadow:0 4px 12px rgba(10,62,78,.05)}
  .lg-x:active{background:#F2F8FA}
  .lg-kick{display:inline-flex;align-items:center;gap:6px;margin:30px 0 0;font-size:10.5px;font-weight:900;
    color:#0A7E96;background:rgba(239,251,254,.9);border:1px solid #D9F1F9;border-radius:99px;padding:6px 11px;
    letter-spacing:-.005em;align-self:flex-start}
  .lg-kick i{width:5px;height:5px;border-radius:50%;background:#16B8D6;display:block;box-shadow:0 0 0 3px rgba(22,184,214,.13)}
  .lg-h1{margin:13px 0 0;font-size:30px;line-height:1.27;font-weight:900;letter-spacing:-.062em;color:#07202A;word-break:keep-all}
  .lg-h1 em{font-style:normal;background:linear-gradient(96deg,#0A6F86 0%,#0E9FBA 48%,#2AC8E2 100%);
    -webkit-background-clip:text;background-clip:text;color:transparent}
  .lg-sub{margin:11px 0 0;font-size:12.5px;font-weight:700;color:#6B8492;letter-spacing:-.012em;line-height:1.55}
  .lg-sub b{color:#0A4A5C;font-weight:900}
  .lg-chips{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0 0}
  .lg-chip{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border-radius:99px;
    background:rgba(255,255,255,.86);border:1px solid #E3EFF4;font-size:10.5px;font-weight:800;color:#3D5B67;
    letter-spacing:-.02em;box-shadow:0 1px 2px rgba(10,62,78,.03)}
  .lg-chip i{width:5px;height:5px;border-radius:50%;background:#16B8D6;display:block;box-shadow:0 0 0 3px rgba(22,184,214,.11)}
  .lg-stats{display:flex;align-items:center;justify-content:space-between;margin:20px 0 0;padding:13px 6px;
    border-radius:19px;background:rgba(255,255,255,.76);border:1px solid rgba(219,237,244,.95);
    box-shadow:0 12px 30px rgba(10,62,78,.055);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
  .lg-stats>div{flex:1 1 0;text-align:center;padding:0 4px}
  .lg-stats b{display:block;font-size:18px;font-weight:900;letter-spacing:-.05em;color:#08222C;line-height:1.15}
  .lg-stats b small{font-size:10px;font-weight:800;color:#5E8794;margin-left:1px}
  .lg-stats span{display:block;font-size:9.5px;font-weight:800;color:#8098A4;margin-top:3px;letter-spacing:-.01em}
  .lg-stats>i{flex:0 0 auto;width:1px;height:26px;background:#E6F0F5}
  .lg-acts{margin:auto 0 0;padding-top:26px;display:flex;flex-direction:column;gap:9px}
  .lg-b{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:54px;
    border-radius:16px;border:0;font-size:14.5px;font-weight:900;letter-spacing:-.035em;cursor:pointer;
    transition:transform .12s ease, box-shadow .16s ease, background .16s ease;font-family:inherit}
  .lg-b:active{transform:scale(.985)}
  .lg-b .bi{position:absolute;left:16px;top:50%;transform:translateY(-50%);width:23px;height:23px;display:grid;place-items:center}
  .lg-b .bi svg{display:block}
  .lg-b.kakao{background:#FEE500;color:#191919;box-shadow:0 10px 22px rgba(254,229,0,.26), inset 0 -1px 0 rgba(0,0,0,.04)}
  .lg-b.kakao:active{background:#F6DD00}
  .lg-b.naver{background:#03C75A;color:#fff;box-shadow:0 10px 22px rgba(3,199,90,.24)}
  .lg-b.naver:active{background:#02B551}
  .lg-b.google{background:#fff;color:#1F1F1F;border:1px solid #E3EDF2;box-shadow:0 8px 20px rgba(10,62,78,.075)}
  .lg-b.google:active{background:#F7FAFC}
  .lg-agree{display:flex;align-items:center;gap:10px;margin-top:7px;padding:11px 12px;border-radius:15px;
    background:rgba(245,250,252,.9);border:1px solid #E5EFF4;cursor:pointer;transition:border-color .16s, background .16s}
  .lg-agree .bx{flex:0 0 auto;width:22px;height:22px;border-radius:7px;border:1.6px solid #C4D5DD;background:#fff;
    position:relative;transition:.16s}
  .lg-agree.on .bx{background:linear-gradient(155deg,#12A9C6,#0E93B0);border-color:transparent;
    box-shadow:0 3px 8px rgba(14,159,186,.28)}
  .lg-agree.on .bx::after{content:"";position:absolute;left:7px;top:3px;width:5px;height:10px;
    border:solid #fff;border-width:0 2px 2px 0;transform:rotate(41deg)}
  .lg-agree .tx{flex:1 1 auto;font-size:11.5px;font-weight:800;color:#33505C;letter-spacing:-.02em;line-height:1.4;word-break:keep-all}
  .lg-agree .lk{flex:0 0 auto;font-size:10.5px;font-weight:900;color:#0A8CA6;background:none;border:0;
    padding:5px 1px;cursor:pointer;border-bottom:1px solid rgba(10,140,166,.4);letter-spacing:-.01em}
  .lg-agree.warn{border-color:#EFB0B0;background:#FFF7F7;animation:lgShake .42s cubic-bezier(.36,.07,.19,.97)}
  @keyframes lgShake{10%,90%{transform:translateX(-2px)}30%,70%{transform:translateX(3px)}50%{transform:translateX(-4px)}}
  .lg-guest{height:46px;border:0;background:none;color:#5A7481;font-size:12.5px;font-weight:800;
    letter-spacing:-.02em;cursor:pointer;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:5px}
  .lg-guest em{font-style:normal;font-size:14px;font-weight:900;color:#8AA3AE;line-height:1}
  .lg-guest:active{opacity:.7}
  .lg-foot{margin:6px 0 0;text-align:center;font-size:10px;font-weight:700;color:#9CAFB8;letter-spacing:-.01em;line-height:1.5}
  .lg-logout{margin:4px auto 0;border:0;background:none;font-family:inherit;font-size:11px;font-weight:900;
    color:#7C93A0;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:8px}
  .lg-logout[hidden]{display:none !important}

  /* ---- bottom sheets (약관 / 관리자) ---- */
  .sh{position:fixed;inset:0;z-index:430;display:none}
  .sh.on{display:block}
  .sh .sh-bd{position:absolute;inset:0;background:rgba(5,24,32,.52);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px);
    opacity:0;transition:opacity .24s ease}
  .sh.on .sh-bd{opacity:1}
  .sh-panel{position:absolute;left:0;right:0;bottom:0;max-height:90vh;display:flex;flex-direction:column;
    background:#fff;border-radius:27px 27px 0 0;padding:10px 20px calc(16px + env(safe-area-inset-bottom));
    box-shadow:0 -20px 50px rgba(4,26,34,.26);transform:translateY(102%);
    transition:transform .36s cubic-bezier(.22,.9,.24,1)}
  .sh.on .sh-panel{transform:none}
  .sh-grab{width:40px;height:4px;border-radius:99px;background:#DCE8ED;margin:0 auto 13px}
  .sh-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .sh-head b{font-size:17.5px;font-weight:900;letter-spacing:-.05em;color:#07202A}
  .sh-x{width:34px;height:34px;border-radius:50%;border:1px solid #E6EEF2;background:#F8FBFD;color:#5F7784;
    font-size:13px;font-weight:900;cursor:pointer;display:grid;place-items:center;font-family:inherit}
  .sh-sub{margin:9px 0 0;font-size:11.5px;font-weight:700;line-height:1.62;color:#6B8492;word-break:keep-all}
  .sh-sub b{color:#0E7C96;font-weight:900}
  .sh-body{margin-top:16px;overflow-y:auto;overscroll-behavior:contain;padding-bottom:2px}
  .sh-tabs{display:flex;gap:6px;background:#F4F9FB;border-radius:12px;padding:4px;margin:14px 0 0}
  .sh-tabs button{flex:1 1 0;height:36px;border:0;border-radius:9px;background:none;font-family:inherit;
    font-size:11.5px;font-weight:900;color:#6C8492;cursor:pointer;letter-spacing:-.02em}
  .sh-tabs button.on{background:#fff;color:#0A5E70;box-shadow:0 2px 8px rgba(10,62,78,.09)}
  .sh-doc{font-size:12px;line-height:1.82;color:#3B5560;letter-spacing:-.005em;padding:4px 1px 6px}
  .sh-doc p{margin:0 0 9px}
  .sh-doc h3{font-size:12.5px;font-weight:900;color:#0A4A5C;margin:15px 0 5px;letter-spacing:-.02em}
  .sh-doc ul{margin:0 0 9px;padding-left:17px}
  .sh-doc li{margin:2px 0}
  .sh-doc .mt{margin-top:14px;background:#F6FAFC;border-radius:11px;padding:10px 12px;font-size:10.5px;
    color:#7B909C;font-weight:700;line-height:1.6}
  .sh-doc b{color:#0A3E4C}
  .sh-ok{width:100%;height:50px;margin-top:14px;border:0;border-radius:14px;background:#F1F7FA;color:#33505C;
    font-family:inherit;font-size:13px;font-weight:900;letter-spacing:-.02em;cursor:pointer}
  /* 관리자 로그인 */
  .adm-hero{display:flex;align-items:center;gap:11px;margin:16px 0 0;padding:13px 14px;border-radius:16px;
    background:linear-gradient(150deg,#062A36,#0A4A5C 62%,#0E7C96);color:#fff;position:relative;overflow:hidden}
  .adm-hero::after{content:"";position:absolute;right:-38px;top:-56px;width:130px;height:130px;border-radius:50%;
    background:radial-gradient(circle,rgba(118,230,248,.34),rgba(118,230,248,0) 70%)}
  .adm-hero .li{flex:0 0 auto;width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.12);
    border:1px solid rgba(255,255,255,.18);display:grid;place-items:center}
  .adm-hero .li svg{width:19px;height:19px;stroke:#9FF0FF}
  .adm-hero .tx{position:relative;z-index:2;line-height:1.35}
  .adm-hero .tx b{display:block;font-size:12.5px;font-weight:900;letter-spacing:-.03em}
  .adm-hero .tx span{display:block;font-size:10px;font-weight:700;color:#A9D3DE;margin-top:2px}
  .fld{display:block;margin-bottom:9px}
  .fld span{display:block;font-size:10.5px;font-weight:900;color:#5A7280;letter-spacing:.005em;margin:0 0 6px 2px}
  .fld input{width:100%;height:52px;border-radius:14px;border:1.4px solid #E2ECF2;background:#F7FAFC;
    padding:0 14px;font-family:inherit;font-size:15px;font-weight:800;color:#0A1A22;outline:none;
    letter-spacing:-.01em;transition:border-color .15s, background .15s, box-shadow .15s}
  .fld input::placeholder{color:#A9BAC2;font-weight:700;font-size:13px;letter-spacing:-.02em}
  .fld input:focus{border-color:#7FD9E9;background:#fff;box-shadow:0 0 0 4px rgba(22,184,214,.10)}
  .sh-err{display:none;margin:2px 0 10px;background:#FFF5F5;border:1px solid #F6D2D2;color:#C0392B;
    border-radius:11px;padding:9px 11px;font-size:11px;font-weight:800;letter-spacing:-.02em}
  .sh-err.on{display:block}
  .sh-pri{width:100%;height:52px;border:0;border-radius:15px;background:linear-gradient(180deg,#17B7D5,#0D93AF);
    color:#fff;font-family:inherit;font-size:14px;font-weight:900;letter-spacing:-.02em;cursor:pointer;
    box-shadow:0 12px 24px rgba(14,159,186,.24);margin-top:4px;transition:transform .12s ease}
  .sh-pri:active{transform:scale(.99)}
  .sh-pri[disabled]{opacity:.65;cursor:default}
  .adm-note{margin:11px 0 0;font-size:10px;font-weight:700;color:#93A6AF;line-height:1.6;text-align:center;letter-spacing:-.01em}
  .adm-on{display:flex;align-items:center;gap:10px;margin-top:14px;padding:13px 14px;border-radius:15px;
    background:#F0FBF8;border:1px solid #C9EFE3}
  .adm-on .dot{width:8px;height:8px;border-radius:50%;background:#0E9F6E;box-shadow:0 0 0 4px rgba(14,159,110,.15)}
  .adm-on b{font-size:12.5px;font-weight:900;color:#0A5C46}
  .adm-on span{display:block;font-size:10.5px;font-weight:700;color:#5C8B7B;margin-top:1px}
  .sh-sec{width:100%;height:50px;margin-top:10px;border:1px solid #E6EEF2;border-radius:14px;background:#fff;
    color:#5A7481;font-family:inherit;font-size:12.5px;font-weight:900;letter-spacing:-.02em;cursor:pointer}

  /* ---- home header: 관리자 배지 · 계정 진입 ---- */
  .h-adm{margin-left:auto;flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;height:27px;padding:0 10px;
    border-radius:99px;border:1px solid rgba(255,255,255,.16);background:linear-gradient(150deg,#072B37,#0A5F73);
    color:#DFF9FF;font-family:inherit;font-size:10px;font-weight:900;letter-spacing:-.01em;cursor:pointer;
    box-shadow:0 4px 12px rgba(7,43,55,.2)}
  .h-adm i{width:5px;height:5px;border-radius:50%;background:#7CF7D0;display:block;box-shadow:0 0 7px #7CF7D0}
  .h-acc{flex:0 0 auto;width:32px;height:32px;border-radius:50%;border:1px solid #E2EEF3;background:#fff;
    display:grid;place-items:center;color:#5C7B87;cursor:pointer;font-family:inherit;
    box-shadow:0 2px 7px rgba(10,62,78,.06)}
  .h-acc svg{width:17px;height:17px;display:block}
  .h-acc b{font-size:12px;font-weight:900;color:#0A7186;letter-spacing:-.03em;line-height:1}
  .h-acc:active{background:#F5FAFC}
  @media (max-width:359px){
    .lg-h1{font-size:27px}
    .lg-in{padding-left:20px;padding-right:20px}
  }
  @media (prefers-reduced-motion:reduce){
    #login,.lg-agree.warn{animation:none !important}
  }
'''
rep("</style>\n</head>", CSS + "</style>\n</head>", label="css")

# ---------------------------------------------------------------- 3. HTML: header
rep('<span class="h-ver" id="verBadge">51회 · 2,550</span>',
    '<span class="h-ver" id="verBadge">51회 · 2,550</span>\n'
    '      <button type="button" class="h-adm" id="adminBadge" hidden><i></i>관리자</button>\n'
    '      <button type="button" class="h-acc" id="lgEntry" aria-label="로그인 / 내 계정"></button>',
    label="header badge")

# ---------------------------------------------------------------- 4. HTML: login screen
LOGIN_HTML = r'''
<!-- ============ LOGIN / ONBOARDING ============ -->
<section id="login" aria-hidden="true" aria-label="시작하기">
  <div class="lg-in">
    <div class="lg-top">
      <span class="lg-mark" id="lgMark" role="button" tabindex="0" aria-label="보험설계사 쪽집게">
        <svg viewBox="0 0 1024 1024" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="lgGrad" x1="190" y1="200" x2="840" y2="730" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#76E6F8"/><stop offset="1" stop-color="#0E9FBA"/>
            </linearGradient>
          </defs>
          <path d="M276.58 506.14L403.57 644.85" stroke="url(#lgGrad)" stroke-width="123.08" stroke-linecap="round" stroke-opacity=".28"/>
          <path d="M403.57 644.85L708.35 340.08" stroke="url(#lgGrad)" stroke-width="123.08" stroke-linecap="round" stroke-opacity=".28"/>
          <path d="M315.65 545.21L442.64 683.92" stroke="url(#lgGrad)" stroke-width="123.08" stroke-linecap="round" stroke-opacity=".95"/>
          <path d="M442.64 683.92L747.42 379.15" stroke="url(#lgGrad)" stroke-width="123.08" stroke-linecap="round" stroke-opacity=".95"/>
        </svg>
      </span>
      <button type="button" class="lg-x" id="lgCloseX" aria-label="닫기" hidden>✕</button>
    </div>

    <span class="lg-kick"><i></i>2026 손해·생명보험 설계사</span>
    <h1 class="lg-h1" id="lgWord">3일 만에 끝내는<br><em>보험설계사 합격</em></h1>
    <p class="lg-sub"><b>2026 최신 51회 · 2,550문항</b> · 즉시 해설 · 실전 채점</p>

    <div class="lg-chips">
      <span class="lg-chip"><i></i>무료 모의고사</span>
      <span class="lg-chip"><i></i>핵심 OX·숫자</span>
      <span class="lg-chip"><i></i>자동 오답노트</span>
    </div>

    <div class="lg-stats" aria-hidden="true">
      <div><b>51<small>회</small></b><span>최신 회차</span></div>
      <i></i>
      <div><b>2,550<small>문항</small></b><span>전체 문제</span></div>
      <i></i>
      <div><b>무료</b><span>합격 패키지</span></div>
    </div>

    <div class="lg-acts">
      <button type="button" class="lg-b kakao" data-prov="kakao" aria-label="카카오로 3초 만에 시작하기">
        <span class="bi"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3.4c-5.2 0-9.4 3.3-9.4 7.3 0 2.55 1.7 4.8 4.25 6.1-.2.7-.7 2.5-.8 2.9-.12.5.2.5.42.36.17-.1 2.35-1.58 3.3-2.22.73.1 1.48.16 2.23.16 5.2 0 9.4-3.3 9.4-7.3S17.2 3.4 12 3.4z"/></svg></span>
        카카오로 3초 만에 시작하기
      </button>
      <button type="button" class="lg-b naver" data-prov="naver" aria-label="네이버로 시작하기">
        <span class="bi"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M5.3 18.9V5.1h4.06l5.28 7.42V5.1h4.06v13.8h-4.06l-5.28-7.42v7.42z"/></svg></span>
        네이버로 시작하기
      </button>
      <button type="button" class="lg-b google" data-prov="google" aria-label="Google로 계속하기">
        <span class="bi"><svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M21.6 12.23c0-.68-.06-1.34-.18-1.98H12v3.82h5.4a4.62 4.62 0 0 1-2 3.03v2.52h3.24c1.9-1.75 2.96-4.32 2.96-7.39z"/>
          <path fill="#34A853" d="M12 21.9c2.7 0 4.96-.9 6.62-2.44l-3.24-2.52c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.58-4.12H3.06v2.6A9.9 9.9 0 0 0 12 21.9z"/>
          <path fill="#FBBC05" d="M6.42 13.78a5.94 5.94 0 0 1 0-3.78v-2.6H3.06a9.9 9.9 0 0 0 0 8.98z"/>
          <path fill="#EA4335" d="M12 5.86c1.47 0 2.8.5 3.84 1.5l2.87-2.88A9.62 9.62 0 0 0 12 1.86a9.9 9.9 0 0 0-8.94 5.54l3.36 2.6C7.2 7.62 9.4 5.86 12 5.86z"/>
        </svg></span>
        Google로 계속하기
      </button>

      <div class="lg-agree" id="lgAgree" role="checkbox" aria-checked="false" tabindex="0">
        <span class="bx" aria-hidden="true"></span>
        <span class="tx">[필수] 이용약관 및 개인정보처리방침 동의</span>
        <button type="button" class="lk" id="lgDocBtn">보기</button>
      </div>

      <button type="button" class="lg-guest" id="lgGuest">로그인 없이 먼저 풀어보기 <em>›</em></button>
    </div>

    <p class="lg-foot">기록은 이 기기에만 저장됩니다 · 언제든 로그아웃할 수 있어요</p>
    <button type="button" class="lg-logout" id="lgLogout" hidden>로그아웃</button>
  </div>
</section>
'''
rep('  <div class="sp-t">보험설계사 쪽집게</div>\n</div>\n',
    '  <div class="sp-t">보험설계사 쪽집게</div>\n</div>\n' + LOGIN_HTML,
    label="login html")

# ---------------------------------------------------------------- 5. HTML: sheets
SHEETS = r'''
<!-- ============ BOTTOM SHEET: 약관 / 관리자 ============ -->
<div class="sh" id="docSheet" aria-hidden="true" role="dialog" aria-label="약관 및 개인정보">
  <div class="sh-bd" data-sh-close="doc"></div>
  <div class="sh-panel">
    <div class="sh-grab"></div>
    <div class="sh-head"><b>약관 및 개인정보</b><button type="button" class="sh-x" data-sh-close="doc" aria-label="닫기">✕</button></div>
    <div class="sh-tabs"><button type="button" class="on" data-doc-tab="terms">이용약관</button><button type="button" data-doc-tab="privacy">개인정보처리방침</button></div>
    <div class="sh-body"><div class="sh-doc" id="shDocBody"></div></div>
    <button type="button" class="sh-ok" data-sh-close="doc">확인</button>
  </div>
</div>

<div class="sh" id="adminSheet" aria-hidden="true" role="dialog" aria-label="관리자 로그인">
  <div class="sh-bd" data-sh-close="admin"></div>
  <div class="sh-panel">
    <div class="sh-grab"></div>
    <div class="sh-head"><b>관리자 로그인</b><button type="button" class="sh-x" data-sh-close="admin" aria-label="닫기">✕</button></div>
    <p class="sh-sub">관리자 계정으로 로그인하면 <b>기기 인증 및 관리 모드</b>로 전환됩니다.</p>
    <div class="sh-body" id="admBody"></div>
  </div>
</div>
'''
rep('<div class="toast" id="toast"></div>', SHEETS + '\n<div class="toast" id="toast"></div>', label="sheets")

# ---------------------------------------------------------------- 6. JS module
JS = r'''
  /* ================= login / onboarding · hidden admin (2026-12-07) ================= */
  var LKEY = "sonhae_login.v1";
  var ADMIN_ID = "ilhajob79";
  /* SHA-256("...") — 비밀번호 평문은 코드에 두지 않는다. 바꿀 때는 해시만 교체. */
  var ADMIN_HASH = "51711ab93caeb3f244f5614c83aa488610abf156924dc2df27db992da24b92ec";
  var lgRec = null, lgConsent = false, lgFromHome = false;
  var lgTap = 0, lgTapT = null;

  function lgLoad(){
    lgRec = null;
    try{ var raw = localStorage.getItem(LKEY); if(raw){ var o = JSON.parse(raw); if(o && typeof o==="object") lgRec = o; } }catch(e){}
    if(!lgRec && user && user.nick) lgRec = {mode:"legacy", provider:user.provider||"local"};  /* 이전 버전 사용자 */
    return lgRec;
  }
  function lgIsAdmin(){ return !!(lgRec && lgRec.mode === "admin"); }
  function lgLogged(){ return !!(lgRec && lgRec.mode); }

  /* 순수 JS SHA-256 (HTTP·구형 환경 폴백) */
  function lgSha256(str){
    function utf8(s){
      var out=[],i,c;
      for(i=0;i<s.length;i++){
        c=s.charCodeAt(i);
        if(c<128) out.push(c);
        else if(c<2048) out.push(192|(c>>6),128|(c&63));
        else if(c<0xD800||c>=0xE000) out.push(224|(c>>12),128|((c>>6)&63),128|(c&63));
        else { i++; var c2=s.charCodeAt(i), cp=0x10000+(((c&0x3FF)<<10)|(c2&0x3FF));
          out.push(240|(cp>>18),128|((cp>>12)&63),128|((cp>>6)&63),128|(cp&63)); }
      }
      return out;
    }
    var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes=utf8(str), l=bytes.length*8;
    bytes.push(0x80);
    while(bytes.length%64!==56) bytes.push(0);
    var hi=Math.floor(l/4294967296), lo=l>>>0;
    bytes.push((hi>>>24)&255,(hi>>>16)&255,(hi>>>8)&255,hi&255,(lo>>>24)&255,(lo>>>16)&255,(lo>>>8)&255,lo&255);
    function rotr(x,n){ return (x>>>n)|(x<<(32-n)); }
    for(var off=0; off<bytes.length; off+=64){
      var w=new Array(64), i, o=off;
      for(i=0;i<16;i++) w[i]=((bytes[o+i*4]<<24)|(bytes[o+i*4+1]<<16)|(bytes[o+i*4+2]<<8)|bytes[o+i*4+3])|0;
      for(i=16;i<64;i++){
        var s0=rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>>3);
        var s1=rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>>10);
        w[i]=(w[i-16]+s0+w[i-7]+s1)|0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for(i=0;i<64;i++){
        var S1=rotr(e,6)^rotr(e,11)^rotr(e,25);
        var ch=(e&f)^((~e)&g);
        var t1=(h+S1+ch+K[i]+w[i])|0;
        var S0=rotr(a,2)^rotr(a,13)^rotr(a,22);
        var maj=(a&b)^(a&c)^(b&c);
        var t2=(S0+maj)|0;
        h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0;
      H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
    }
    var hex="";
    for(var j=0;j<8;j++) hex += ("00000000"+(H[j]>>>0).toString(16)).slice(-8);
    return hex;
  }
  function lgDigest(s, cb){
    try{
      if(window.crypto && crypto.subtle && crypto.subtle.digest && window.TextEncoder){
        crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function(d){
          var b=new Uint8Array(d), hx="";
          for(var i=0;i<b.length;i++) hx += ("0"+b[i].toString(16)).slice(-2);
          cb(hx);
        }).catch(function(){ cb(lgSha256(s)); });
        return;
      }
    }catch(e){}
    cb(lgSha256(s));
  }

  function lgRenderHeader(){
    var adm = lgIsAdmin();
    if($("adminBadge")) $("adminBadge").hidden = !adm;
    if($("verBadge")) $("verBadge").hidden = adm;
    var en = $("lgEntry");
    if(en){
      var nick = (user && user.nick) ? String(user.nick) : "";
      en.innerHTML = (nick && lgLogged())
        ? '<b>'+esc(nick.slice(0,1))+'</b>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20.2c.7-3.5 3.6-5.6 7.2-5.6s6.5 2.1 7.2 5.6"/></svg>';
      en.setAttribute("aria-label", nick ? nick+" 계정" : "로그인 / 내 계정");
    }
  }

  function lgShow(fromHome){
    lgFromHome = !!fromHome;
    var el = $("login"); if(!el) return;
    el.classList.add("on"); el.setAttribute("aria-hidden","false");
    if($("lgCloseX")) $("lgCloseX").hidden = !fromHome;
    if($("lgLogout")) $("lgLogout").hidden = !lgLogged();
    el.scrollTop = 0;
    setTimeout(function(){
      var a = $("lgAgree"); if(a) a.classList.remove("warn");
    }, 60);
  }
  function lgHide(){
    var el = $("login"); if(!el) return;
    el.classList.remove("on"); el.setAttribute("aria-hidden","true");
  }
  function lgClearWarn(){ var a=$("lgAgree"); if(a) a.classList.remove("warn"); }

  function lgEnter(mode, provider){
    var now = new Date().toISOString();
    var rec = {mode:mode, provider:provider||mode, agreed:!!lgConsent, at:now};
    if(mode==="admin") rec.admin = true;
    lgRec = rec;
    try{ localStorage.setItem(LKEY, JSON.stringify(rec)); }catch(e){}
    if(mode==="social"){
      var nm = {kakao:"카카오 수험생", naver:"네이버 수험생", google:"구글 수험생"}[provider] || "수험생";
      user = {nick:(user && user.nick) ? user.nick : nm, provider:provider, at:now};
      saveMap(UKEY, user);
    }
    lgHide();
    lgRenderHeader();
    try{ renderAccount(); }catch(e){}
    goTab("home");
  }

  function lgSocial(prov){
    var nm = {kakao:"카카오", naver:"네이버", google:"Google"}[prov] || "소셜";
    if(!lgConsent){
      var a = $("lgAgree"); if(a){ a.classList.remove("warn"); void a.offsetWidth; a.classList.add("warn"); }
      toast("약관 동의가 필요해요", "필수 항목에 체크한 뒤 다시 눌러 주세요");
      var box = $("lgAgree"); if(box && box.scrollIntoView) try{ box.scrollIntoView({block:"center", behavior:"smooth"}); }catch(e){}
      return;
    }
    lgEnter("social", prov);
    toast(nm + " 로그인 키 연결 전이에요", "지금은 체험 계정으로 시작합니다 · 연동 후 같은 버튼으로 이어집니다");
  }

  /* ---- 약관 바텀시트 ---- */
  var lgDocTab = "terms";
  function lgDocOpen(tab){
    lgDocTab = tab || "terms";
    var sh = $("docSheet"); if(!sh) return;
    lgDocRender();
    sh.classList.add("on"); sh.setAttribute("aria-hidden","false");
  }
  function lgDocRender(){
    var body = $("shDocBody"); if(!body) return;
    var d = DOCS[lgDocTab] || DOCS.terms;
    body.innerHTML = d.h;
    var tabs = document.querySelectorAll("#docSheet [data-doc-tab]");
    for(var i=0;i<tabs.length;i++) tabs[i].classList.toggle("on", tabs[i].getAttribute("data-doc-tab")===lgDocTab);
  }
  function lgShClose(which){
    var id = which==="admin" ? "adminSheet" : "docSheet";
    var sh = $(id); if(!sh) return;
    sh.classList.remove("on"); sh.setAttribute("aria-hidden","true");
  }
  function lgShOpen(id){
    var sh = $(id); if(!sh) return;
    sh.classList.add("on"); sh.setAttribute("aria-hidden","false");
  }

  /* ---- 관리자 ---- */
  function lgAdminRender(){
    var body = $("admBody"); if(!body) return;
    if(lgIsAdmin()){
      body.innerHTML =
        '<div class="adm-on"><span class="dot"></span><div><b>관리자 모드 사용 중</b><span>기기 인증됨 · 이 기기에서만 유지됩니다</span></div></div>'+
        '<button type="button" class="sh-sec" id="admOff">관리자 로그아웃</button>'+
        '<p class="adm-note">로그아웃하면 상단 관리자 배지가 사라지고 일반 화면으로 돌아갑니다.</p>';
      var off = $("admOff"); if(off) off.onclick = function(){
        lgRec = {mode:"guest", provider:"guest", at:new Date().toISOString()};
        try{ localStorage.setItem(LKEY, JSON.stringify(lgRec)); }catch(e){}
        lgRenderHeader(); lgShClose("admin");
        toast("관리자 모드를 해제했어요", "일반 화면으로 돌아갑니다");
      };
      return;
    }
    body.innerHTML =
      '<div class="adm-hero"><span class="li"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.4" y="10.2" width="15.2" height="9.6" rx="2.8"/><path d="M8.2 10.2V7.8a3.8 3.8 0 0 1 7.6 0v2.4"/><circle cx="12" cy="15" r="1.3"/></svg></span>'+
      '<div class="tx"><b>관리자 전용 · 기기 인증</b><span>일반 사용자에게는 표시되지 않는 화면입니다</span></div></div>'+
      '<label class="fld"><span>아이디</span><input id="admId" type="text" inputmode="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="관리자 아이디"></label>'+
      '<label class="fld"><span>비밀번호</span><input id="admPw" type="password" autocomplete="current-password" placeholder="비밀번호"></label>'+
      '<div class="sh-err" id="admErr"></div>'+
      '<button type="button" class="sh-pri" id="admGo">관리자 로그인</button>'+
      '<p class="adm-note">비밀번호는 이 기기에서 해시로 비교되며 서버로 전송되지 않습니다.</p>';
    var go = $("admGo"); if(go) go.onclick = lgAdminTry;
    ["admId","admPw"].forEach(function(id){
      var el = $(id); if(!el) return;
      el.addEventListener("keydown", function(ev){ if(ev.key === "Enter"){ ev.preventDefault(); lgAdminTry(); } });
    });
    setTimeout(function(){ var i=$("admId"); if(i) try{ i.focus(); }catch(e){} }, 240);
  }
  function lgAdminErr(msg){
    var e = $("admErr"); if(!e) return;
    e.textContent = msg; e.classList.add("on");
  }
  function lgAdminTry(){
    var idEl = $("admId"), pwEl = $("admPw"), go = $("admGo");
    if(!idEl || !pwEl) return;
    var id = (idEl.value || "").trim(), pw = pwEl.value || "";
    if($("admErr")) $("admErr").classList.remove("on");
    if(!id || !pw){ lgAdminErr("아이디와 비밀번호를 모두 입력해 주세요."); return; }
    if(go){ go.disabled = true; go.textContent = "확인 중…"; }
    lgDigest(pw, function(h){
      if(go){ go.disabled = false; go.textContent = "관리자 로그인"; }
      if(id === ADMIN_ID && h === ADMIN_HASH){
        var now = new Date().toISOString();
        lgRec = {mode:"admin", provider:"admin", admin:true, agreed:true, at:now};
        try{ localStorage.setItem(LKEY, JSON.stringify(lgRec)); }catch(e){}
        if(!(user && user.nick)){ user = {nick:"관리자", provider:"admin", at:now}; saveMap(UKEY, user); }
        lgRenderHeader(); lgShClose("admin");
        if($("login") && $("login").classList.contains("on")) lgHide();
        try{ renderAccount(); }catch(e2){}
        goTab("home");
        toast("관리자 모드로 전환되었습니다", "기기 인증 완료 · 상단 배지에서 해제할 수 있어요");
      } else {
        lgAdminErr("아이디 또는 비밀번호가 맞지 않습니다.");
        if(pwEl){ pwEl.value = ""; try{ pwEl.focus(); }catch(e){} }
      }
    });
  }

  function lgLogoutAll(){
    lgRec = null;
    try{ localStorage.removeItem(LKEY); }catch(e){}
    user = {}; saveMap(UKEY, user);
    try{ renderAccount(); }catch(e){}
    lgRenderHeader();
    lgShow(true);
    toast("로그아웃했어요", "다음에 다시 로그인할 수 있어요");
  }

  function lgBoot(){
    lgLoad();
    lgRenderHeader();
    if(!lgLogged()) lgShow(false);
    if($("login")) $("login").setAttribute("aria-hidden", lgLogged() ? "true" : "false");
  }

  /* 이벤트 */
  (function lgBind(){
    var login = $("login"); if(!login) return;
    login.addEventListener("click", function(e){
      var b = e.target.closest("[data-prov]");
      if(b){ lgSocial(b.getAttribute("data-prov")); return; }
      if(e.target.closest("#lgDocBtn")){ e.stopPropagation(); lgDocOpen("terms"); return; }
      var ag = e.target.closest("#lgAgree");
      if(ag){
        lgConsent = !lgConsent;
        ag.classList.toggle("on", lgConsent);
        ag.setAttribute("aria-checked", lgConsent ? "true" : "false");
        ag.classList.remove("warn");
        return;
      }
    });
    var ag0 = $("lgAgree");
    if(ag0) ag0.addEventListener("keydown", function(e){ if(e.key===" "||e.key==="Enter"){ e.preventDefault(); ag0.click(); } });
    var gb = $("lgGuest");
    if(gb) gb.onclick = function(){
      lgEnter("guest", "guest");
      toast("로그인 없이 시작했어요", "풀이 기록은 이 기기에 저장됩니다");
    };
    var cx = $("lgCloseX");
    if(cx) cx.onclick = function(){ lgHide(); };
    var lo = $("lgLogout");
    if(lo) lo.onclick = function(){ lgLogoutAll(); };
    /* 로고 5연타 → 관리자 로그인 */
    function tapAdmin(){
      lgTap++;
      clearTimeout(lgTapT);
      lgTapT = setTimeout(function(){ lgTap = 0; }, 1400);
      if(lgTap >= 5){
        lgTap = 0; clearTimeout(lgTapT);
        try{ if(navigator.vibrate) navigator.vibrate(18); }catch(e){}
        lgAdminRender(); lgShOpen("adminSheet");
      }
    }
    var mk = $("lgMark"); if(mk) mk.addEventListener("click", tapAdmin);
    var wd = $("lgWord"); if(wd) wd.addEventListener("click", tapAdmin);
    document.addEventListener("click", function(e){
      var c = e.target.closest("[data-sh-close]");
      if(c){ lgShClose(c.getAttribute("data-sh-close")); return; }
      var t = e.target.closest("[data-doc-tab]");
      if(t){ lgDocTab = t.getAttribute("data-doc-tab"); lgDocRender(); }
    });
    var eb = $("lgEntry"); if(eb) eb.onclick = function(){ lgShow(true); };
    var ab = $("adminBadge"); if(ab) ab.onclick = function(){ lgAdminRender(); lgShOpen("adminSheet"); };
  })();
'''
rep("  /* ================= boot ================= */", JS + "\n  /* ================= boot ================= */", label="js")

# boot: splash 뒤 로그인 판단
rep('  renderHome();\n  showScreen("scrHome");',
    '  renderHome();\n  showScreen("scrHome");\n  try{ lgBoot(); }catch(e){ if(window.__errs) window.__errs.push("lgBoot:"+e.message); }',
    label="boot")

# 기존 내 계정 로그아웃 핸들러도 로그인 상태를 함께 초기화
rep('      user = {}; saveMap(UKEY, user); renderAccount(); toast("로그아웃했어요", "풀이 기록은 그대로 남아 있습니다");',
    '      user = {}; saveMap(UKEY, user);\n'
    '      try{ lgRec = null; localStorage.removeItem("sonhae_login.v1"); }catch(e){}\n'
    '      try{ lgRenderHeader(); }catch(e){}\n'
    '      renderAccount(); lgShow(true); toast("로그아웃했어요", "다음에 다시 로그인할 수 있어요");',
    label="account logout")

io.open(P, "w", encoding="utf-8").write(src)
io.open("_bak_index_before_login_20261207.html", "w", encoding="utf-8").write(orig)
print("patched:", len(orig), "->", len(src))
