let lesson,loading;
function loadLesson(){
  if(!loading)import('/case-media.js?v=20261221e').catch(()=>{});
  return loading??=import('./part-lesson.js?v=20261225a').then(mod=>lesson=mod).catch(err=>{loading=null;throw err;});
}
import { createBattle } from './part-battle.js?v=20261219c';
import { createMap } from './part-map.js?v=20261219c';
// 파트별 공략 · 과목 카드를 열 때만 로드. 저장 단위는 과목과 세트의 0 기반 인덱스.
const symbols = '①②③④';
const esc = text => String(text).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
const bank = new Map(), cache=[];
export function prepareSubject(s) {
  /* 2026-12-23: 과목 진입 때 해석 영상(part-lesson/voice)까지 미리 받지 않는다.
     해석 영상은 [해석 영상 보기]를 누를 때(또는 첫 문제가 그려진 뒤) 불러온다. */
  if (!bank.has(s)) {
    const pending = fetch(`./part-${s}.json`).then(async res => {
      if (!res.ok) throw Error('load');
      const data = await res.json();
      if (data.subject !== s || data.sets.length !== 50 || !data.sets.every(set =>
        set.length === 20 && set.every(q => q.o.length === 4 && Number.isInteger(q.a) && q.o[q.a])))
        throw Error('invalid dataset');
      return cache[s]=data.sets;
    }).catch(e => { bank.delete(s); throw e; });
    bank.set(s,pending);
  }
  return bank.get(s);
}
/* 2026-12-23: ▶ 삼각형의 무게중심을 아이콘 상자 가로 정중앙에 맞춘다(기존 도형은 오른쪽으로 1.6 치우침). */
const playIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path transform="translate(-1.6 0)" d="M6 3.8c0-1 1.1-1.6 2-1.1l13 8.2a1.3 1.3 0 010 2.2L8 21.3c-.9.5-2-.1-2-1.1Z"/></svg>';
const pauseIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg>';
const correctIndex = a => Number.isInteger(a) && a>=0 && a<4;
const button = (action,label,cls='',attrs='') =>
  `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${label}</button>`;
const glyph=d=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const backIcon=glyph('M15 5l-7 7 7 7'),nextIcon=glyph('M9 5l7 7-7 7');
/* 2026-12-25: 해설 카드 결과 캐릭터 — 홈·로그인과 같은 3D 클레이 열공 아줌마.
   오답은 양팔로 X를 만들어 흔들고, 정답은 머리 위 O를 만들어 바운스한다.
   투명 배경 WebP 2프레임(손·팔 움직임)을 같은 자리에서 교차 페이드한다. */
const resultChar = right => `<span class="pe-res-char ${right?'pe-res-ok':'pe-res-no'}" aria-hidden="true">`+
  `<img class="pe-res-ic" src="/result-char-${right?'right':'wrong'}-a.webp" width="290" height="440" alt="" decoding="async">`+
  `<img class="pe-res-ic pe-res-ic-b" src="/result-char-${right?'right':'wrong'}-b.webp" width="290" height="440" alt="" decoding="async">`+
  (right?'<i class="pe-res-spk s1">✦</i><i class="pe-res-spk s2">✦</i>':'')+
  `</span>`;
const meter = (n,total) => `<div class="pe-meter"><i style="width:${100*n/total}%"></i></div>`;
const style = `
#scrParts{background:linear-gradient(170deg,var(--ps),#f8fafc 300px);padding:0 0 calc(env(safe-area-inset-bottom) + 20px);color:#172139;word-break:keep-all;overflow-wrap:anywhere}
#scrParts *{box-sizing:border-box}
#scrParts button{border:0;background:white;cursor:pointer;font-weight:800;font-size:14px;padding:0;border-radius:15px;min-width:0;min-height:44px;line-height:1.4;touch-action:manipulation;letter-spacing:-.015em}
#scrParts button:active{transform:scale(.98)}
#scrParts button:disabled{opacity:.42;cursor:default}
#scrParts .pe-top{position:sticky;top:0;z-index:3;background:#fffffff5;border-bottom:1px solid #e5eaf2;padding-top:env(safe-area-inset-top)}
#scrParts .pe-head{margin:auto;display:grid;grid-template-columns:68px minmax(0,1fr) 68px;align-items:center;max-width:680px;text-align:center;padding:10px 14px;gap:4px}
#scrParts .pe-head button{color:#45516a;background:#f3f6fa;font-size:13px}
#scrParts .pe-head button:first-child{width:44px;font-size:28px;line-height:1}
#scrParts .pe-head b{display:block;font-size:17px;font-weight:900}
#scrParts small{display:block;color:#68758b;font-weight:700;font-size:12px;line-height:1.4}
#scrParts .pe-wrap{margin:auto;max-width:680px;padding:16px}
#scrParts .pe-card{padding:19px;background:white;border:1px solid #e3eaf3;border-radius:23px;box-shadow:0 8px 23px #25356009}
#scrParts .pe-line{display:flex;align-items:center;justify-content:space-between;gap:6px}
#scrParts .pe-accent{font-weight:850;color:var(--pc)}
#scrParts h2{font-size:21px;letter-spacing:-.035em;margin:6px 0 10px;font-weight:900}
#scrParts .pe-meter{margin-top:15px;height:6px;border-radius:8px;background:#eaf0f6;overflow:hidden}
#scrParts .pe-meter i{display:block;height:100%;border-radius:inherit;background:var(--pc)}
#scrParts .pe-cells{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:16px 0}
#scrParts .pe-cells button{min-height:58px;box-shadow:0 3px 9px #25356008;border:1px solid #e2e9f0;font-size:17px;display:grid;align-content:center;justify-items:center}
#scrParts .pe-cells small{font-size:10px;color:inherit}
#scrParts button.pe-mid{color:var(--pc);border:1.5px solid var(--pc);background:var(--ps)}
#scrParts button.pe-solid{color:white;background:var(--pc);border-color:var(--pc)}
#scrParts .pe-chip{font-size:13px;border-radius:12px;background:var(--ps);color:var(--pc);font-weight:850;padding:4px 10px}
#scrParts .pe-question{font-size:clamp(17px,4.4vw,20px);line-height:1.62;font-weight:830;white-space:pre-line;margin:16px 0;letter-spacing:-.025em}
#scrParts .pe-opt{display:flex;gap:10px;align-items:center;width:100%;text-align:left;margin:9px 0;background:#f9fbfd;border:1.4px solid #dce4ec;padding:13px;font-weight:570;font-size:16px;line-height:1.54;white-space:pre-line}
#scrParts .pe-opt span:first-child{flex:0 0 auto;font-size:18px;font-weight:800;color:#66768e;line-height:1.1;flex-shrink:0}
#scrParts .pe-opt small{color:inherit;margin-top:3px}
#scrParts .pe-opt:disabled{opacity:1}
#scrParts .pe-good,#scrParts .pe-good span:first-child{background:#e9faf3;color:#047857;border-color:#62c69d}
#scrParts .pe-bad,#scrParts .pe-bad span:first-child{background:#fff1f2;color:#bc3147;border-color:#f3acb9}
#scrParts .pe-analysis{margin-top:13px;font-size:15px;line-height:1.65;scroll-margin-top:calc(78px + env(safe-area-inset-top))}
#scrParts .pe-analysis b{font-size:18px;font-weight:900}
#scrParts .pe-alert{margin-top:12px;padding:12px 14px;border-radius:14px;background:#fff8e8;font-size:14px;color:#824b11}
#scrParts .pe-nav{display:flex;gap:9px;margin-top:14px}
#scrParts .pe-nav button,#scrParts .pe-film{flex:1;padding:11px 6px;border:1px solid #e1e8f2;font-size:15px;min-height:50px}
#scrParts .pe-nav .pe-solid{flex:1 1 0}
#scrParts .pe-film{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:11px 0 15px;padding:0 12px;background:var(--pc);color:white;border:none;line-height:1;text-indent:0;white-space:nowrap}
#scrParts .pe-film .pe-film-t{display:block;line-height:1;letter-spacing:-.02em;text-align:center}
#scrParts .pe-film svg{display:block;flex:0 0 28px;margin:0}
#scrParts .pe-big{font-weight:900;font-size:32px;letter-spacing:-.05em}
#scrParts .pe-result{display:flex;align-items:center;gap:16px}
#scrParts .pe-donut{width:88px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--pc) var(--score),#eaf0f6 0);flex-shrink:0}
#scrParts .pe-donut b{background:white;display:grid;place-items:center;border-radius:50%;width:73px;height:73px;font-size:21px;font-weight:900}
#scrParts .pe-movie{margin:auto;max-width:680px;padding:14px;display:flex;flex-direction:column;gap:12px}
#scrParts .pe-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
#scrParts .pe-tabs button{background:#ffffffb3;color:#59647a;font-size:13px;border-radius:12px;min-height:39px}
#scrParts .pe-tabs .pe-now{background:var(--pc);color:white}
#scrParts .pe-stage{min-height:clamp(300px,53dvh,540px);display:flex;flex-direction:column;gap:14px;align-items:stretch;justify-content:center;padding:20px 16px;text-align:center;line-height:1.55;isolation:isolate}
#scrParts .pe-stage h2{margin:0;font-size:clamp(19px,5vw,25px)}
#scrParts .pe-stage strong{font-weight:880}
#scrParts .pe-key{padding:13px 10px;background:var(--ps);color:var(--pc);border-radius:16px;font-size:17px;font-weight:850}
#scrParts .pe-track{height:16px;overflow:hidden;border-radius:6px;background:#eaf0f6;position:relative}
#scrParts .pe-track i{display:block;background:linear-gradient(90deg,var(--pc),#32c5cd);height:100%;transform-origin:left}
#scrParts .pe-row{border-radius:13px;padding:11px 10px;background:#f1f5f9;font-weight:730;white-space:pre-line}
#scrParts .pe-row strong{color:var(--pc);font-size:1.16em;display:block}
#scrParts .pe-compare{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;text-align:left;align-items:center;padding:10px 12px}
#scrParts .pe-compare .pe-num{flex:0 0 auto;justify-self:start}
#scrParts .pe-compare>div{min-width:0;text-align:left}
#scrParts .pe-opt>span:last-child{flex:1 1 auto;min-width:0;text-align:left}
#scrParts .pe-num{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#fff;box-shadow:0 2px 8px #15264712;font-size:15px}
#scrParts .pe-math{display:flex;align-items:center;justify-content:center;gap:17px;font-size:23px;font-weight:890;font-variant-numeric:tabular-nums}
#scrParts .pe-frac{display:grid;line-height:1.55}
#scrParts .pe-frac span:first-child{border-bottom:2px solid currentColor}
#scrParts .pe-frac span{position:relative;padding:0 6px}
#scrParts .pe-frac i{position:absolute;left:0;right:0;height:2.5px;background:#ed5b6e;top:48%;transform-origin:left center}
#scrParts .pe-caption{font-size:15px;min-height:48px;text-align:center;font-weight:730;line-height:1.52;padding:0 4px}
#scrParts .pe-controls{position:sticky;bottom:env(safe-area-inset-bottom);background:#fff;padding:11px;display:flex;align-items:center;gap:10px;border:1px solid #e4ebf3;border-radius:20px;box-shadow:0 5px 20px #1b355b10}
#scrParts .pe-controls button{display:grid;place-items:center;flex:none;width:44px;border-radius:14px}
#scrParts .pe-controls input{flex:1;min-width:0;accent-color:var(--pc);cursor:pointer;height:28px;margin:0}
#scrParts .pe-controls small{font-variant-numeric:tabular-nums}
@media(max-width:359px){
 #scrParts .pe-wrap,#scrParts .pe-movie{padding:11px}
 #scrParts .pe-card{padding:14px 12px}
 #scrParts .pe-cells{gap:6px}
 #scrParts .pe-cells button{min-height:51px;border-radius:12px}
 #scrParts .pe-tabs button{font-size:12px}
}
@media(orientation:landscape) and (max-height:550px){
 #scrParts.pe-watch{padding-bottom:0}
 #scrParts.pe-watch .pe-top{position:relative;z-index:1}
 #scrParts.pe-watch .pe-head{max-width:none;padding:2px 12px;height:46px;display:flex;justify-content:space-between}
 #scrParts.pe-watch .pe-head>div{display:none}
 #scrParts.pe-watch .pe-head button{min-height:36px;padding:2px 8px;border-radius:12px}
 #scrParts .pe-movie{display:grid;grid-template-rows:minmax(0,1fr) auto auto;height:calc(100dvh - 47px - env(safe-area-inset-top) - env(safe-area-inset-bottom));max-width:780px;padding:5px 12px;gap:4px}
 #scrParts .pe-tabs{position:fixed;top:calc(5px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(53vw,440px);z-index:2}
 #scrParts .pe-tabs button{min-height:36px;font-size:12px}
 #scrParts .pe-stage{min-height:0;height:100%;overflow-y:auto;gap:5px;padding:7px 12px;line-height:1.35;justify-content:safe center;border-radius:15px}
 #scrParts .pe-stage>*{flex-shrink:0}
 #scrParts .pe-stage h2{font-size:17px}
 #scrParts .pe-caption{min-height:18px;line-height:1.32;font-size:13px}
 #scrParts .pe-compare,#scrParts .pe-row{font-size:14px;padding:4px 9px}
 #scrParts .pe-math{font-size:19px}
 #scrParts .pe-frac{line-height:1.28}
 #scrParts .pe-key{padding:13px 10px;background:var(--ps);color:var(--pc);border-radius:16px;font-size:17px;font-weight:850}
#scrParts .pe-track{height:9px}
 #scrParts .pe-controls{position:static;padding:3px 7px;border-radius:13px}
 #scrParts .pe-controls button{width:37px;min-height:35px;border-radius:11px}
}
#scrParts .pe-head button,#scrParts .pe-nav button{display:inline-flex;align-items:center;justify-content:center;gap:5px;line-height:1.25}
#scrParts .pe-head button{color:var(--pc);background:var(--ps);box-shadow:inset 0 0 0 1px #1931640a;letter-spacing:-.04em}
#scrParts .pe-wrap .pe-card{box-shadow:0 8px 22px #1029630a,0 2px 3px #22345805}
#scrParts .pe-wrap .pe-nav button:not(.pe-solid),#scrParts .pe-cells button{box-shadow:0 3px 0 #e4eaf3}
#scrParts .pe-nav .pe-solid,#scrParts .pe-film{
 border:1px solid #00000009;box-shadow:inset 0 1px 0 #ffffff4f,0 3px 0 color-mix(in srgb,var(--pc),#121650 32%),0 7px 14px color-mix(in srgb,var(--pc) 22%,transparent);
 background:linear-gradient(110deg,color-mix(in srgb,var(--pc),#251da0 34%),var(--pc) 75%,color-mix(in srgb,var(--pc),#35d9fa 21%));color:white}
#scrParts .pe-film{font-size:16px;min-height:54px;font-weight:900;letter-spacing:-.025em}
#scrParts .pe-film svg{padding:6px;width:28px;height:28px;border-radius:50%;background:#ffffff38;box-shadow:inset 0 0 0 1px #ffffff45}
#scrParts .pe-opt{align-items:center;line-height:1.55;word-break:keep-all;overflow-wrap:anywhere}
#scrParts .pe-opt:not(:disabled){box-shadow:0 2px 0 #e3e9f2;background:linear-gradient(160deg,#fff,#f6f9ff)}
#scrParts .pe-opt span:first-child{display:grid;place-items:center;line-height:1;width:24px;height:24px;font-size:13px;border-radius:50%;border:1px solid #d6e0ef;font-variant-numeric:tabular-nums;background:white;color:#455677}
#scrParts .pe-opt.pe-bad span:first-child,#scrParts .pe-opt.pe-good span:first-child{background:#08785a;border-color:transparent;color:white}
#scrParts .pe-opt.pe-bad span:first-child{background:#c92d55}
#scrParts .pe-opt small{display:inline-block;font-weight:900;padding:2px 6px;border-radius:6px;background:#ffffffbd;margin:0 0 0 6px;font-size:11px;white-space:nowrap}
#scrParts .pe-meter i{background:linear-gradient(90deg,var(--pc),#24cbc7)}
#scrParts .pe-num{line-height:1;letter-spacing:0;font-variant-numeric:tabular-nums}
#scrParts .pe-good .pe-num{color:#067456}
#scrParts .pe-bad .pe-num{color:#b61c46}
#scrParts .pe-wrap button:enabled:active{transform:translateY(2px) scale(.992);box-shadow:none}
#scrParts .pe-opt:enabled:active{border-color:var(--pc);background:var(--ps)}
#scrParts button:focus-visible,#scrParts input:focus-visible{outline:3px solid #2559d8;outline-offset:2px}
@media(prefers-reduced-motion:no-preference){
 #scrParts :is(.pe-opt,.pe-film,.pe-nav button,.is-start,.pe-tabs button,.pe-controls button,.pe-head button){transition:transform .12s,box-shadow .16s,border-color .15s}
}
@media(hover:hover){
 #scrParts .pe-opt:enabled:hover{border-color:var(--pc)}
 #scrParts :is(.pe-film,.is-start,.pe-nav button,.pe-controls button):enabled:hover{filter:brightness(1.055)}
}
/* 2026-12-25: 해설 카드 결과 캐릭터 — 오답 X 흔들림 / 정답 O 바운스 + 2프레임 손 움직임 */
#scrParts .pe-res-line{align-items:center;gap:8px}
#scrParts .pe-res-line .pe-res-t{flex:0 0 auto;line-height:1.25}
#scrParts .pe-res-line .pe-chip{margin-left:auto}
/* 2026-12-25: 결과 캐릭터 48×72 → 62×94(약 1.30배) — X/O 포즈·표정이 또렷하게. 위 -14px·아래 -8px 마진은 유지해 카드 상단·해석 영상 버튼과의 여백을 그대로 둔다. */
#scrParts .pe-res-char{position:relative;display:block;flex:0 0 auto;width:62px;height:94px;margin:-14px 4px -8px;pointer-events:none;transform-origin:50% 94%;will-change:transform}
#scrParts .pe-res-ic{position:absolute;left:0;bottom:0;display:block;width:100%;height:100%;user-select:none;-webkit-user-select:none;-webkit-user-drag:none}
#scrParts .pe-res-ic-b{opacity:0}
#scrParts .pe-res-no{animation:peResWobble 1.05s ease-in-out infinite}
#scrParts .pe-res-no .pe-res-ic-b{animation:peResHand .56s linear infinite}
#scrParts .pe-res-ok{animation:peResBounce .82s cubic-bezier(.3,.7,.4,1) infinite}
#scrParts .pe-res-ok .pe-res-ic-b{animation:peResHand .44s linear infinite}
#scrParts .pe-res-spk{position:absolute;display:block;font-style:normal;line-height:1;pointer-events:none;opacity:0;will-change:transform,opacity;text-shadow:0 0 5px rgba(255,255,255,.92)}
#scrParts .pe-res-spk.s1{left:-7px;top:3px;font-size:11px;color:#FFC94D;animation:peResSpk 1.5s ease-in-out infinite}
#scrParts .pe-res-spk.s2{right:-6px;top:16px;font-size:9px;color:#5BB8FF;animation:peResSpk 1.5s ease-in-out .55s infinite}
@keyframes peResHand{0%,42%{opacity:0}50%,88%{opacity:1}96%,100%{opacity:0}}
@keyframes peResWobble{0%,100%{transform:rotate(-6deg) translateY(0)}25%{transform:rotate(-2deg) translateY(-1px)}50%{transform:rotate(6deg) translateY(0)}75%{transform:rotate(2deg) translateY(-1px)}}
@keyframes peResBounce{0%,100%{transform:translateY(0) scaleY(1)}30%{transform:translateY(-5px) scaleY(1.03)}55%{transform:translateY(0) scaleY(.97)}70%{transform:translateY(-2px)}}
@keyframes peResSpk{0%,100%{opacity:0;transform:scale(.4) rotate(0deg)}35%{opacity:1;transform:scale(1.15) rotate(24deg)}65%{opacity:.7;transform:scale(.85) rotate(36deg)}80%,100%{opacity:0;transform:scale(.4) rotate(44deg)}}
@media(prefers-reduced-motion:reduce){
 #scrParts .pe-res-char{animation:none!important}
 #scrParts .pe-res-ic-b{animation:none!important;opacity:0}
 #scrParts .pe-res-spk{display:none}
}
`;

export function createParts(el,subjects,read,save,go,back,home) {
  const css = document.createElement('style');
  css.textContent = style;
  const lessonStyle=document.getElementById('partLessonStyle');
  document.head.insertBefore(css,lessonStyle);
  const battle = createBattle(el);
  const renderMap = createMap(el,subjects,read,go);
  let state, sets, record, questions, stopMovie, loadID=0;
  function stop(){
    battle.stop();
    renderMap.disconnect();
    loadID++;
    if(stopMovie) stopMovie();
    stopMovie=null;
  }
  function header(name,sub,onSets=false,extra=''){
    return `<div class="pe-top"><div class="pe-head">
      ${button('back',backIcon,'','aria-label="뒤로"')}<div><b>${name}</b><small>${sub}</small></div>
      ${onSets?button('home','홈'):button('sets','세트 지도')}</div>${extra}</div>`;
  }
  const moveRaw = (view,i=0,set=state.set) => go({s:state.s,view,set,i});
  const move = (view,i=0,set=state.set) => {
    if(view==='result' && window.SonhaeAd && typeof window.SonhaeAd.gateOnce==='function'){
      window.SonhaeAd.gateOnce('part_result', 'part:'+state.s+':'+set, () => {
        moveRaw(view,i,set);
        try{ window.SonhaeAd.track && window.SonhaeAd.track('part_result',{part:state.s,set:set}); }catch(e){}
      });
      return;
    }
    moveRaw(view,i,set);
  };
  function render(page) {
    stop();
    state=page;
    const {s,set,view}=state, subject=subjects[s];
    el.classList.toggle('pe-watch',view==='movie');
    el.classList.toggle('pe-map',view==='sets'||view==='find');
    el.style.setProperty('--pc',subject.c);
    el.style.setProperty('--ps',subject.cs);
    sets=cache[s];
    if(view==='sets'||view==='find')return renderMap(page,sets);
    const book=read(s);
    questions=sets[set];
    record=book[set]||{answers:Array(20).fill(null)};
    const {answers}=record,i=state.i;
    // 새로 풀기 이후 예전 브라우저 기록으로 진입해도 미풀이 문항을 건너뛰지 않는다.
    const remaining=answers.findIndex(a=>!correctIndex(a));
    if(remaining>=0 && i>remaining)state={...state,i:remaining,view:'solve'};
    const full=answers.filter(correctIndex).length===20;
    const label=subject.nm+' · '+(set+1)+'세트';
    if(view==='result' && full) {
      el.innerHTML=header(label,'채점 결과')+
        `<div class="mb-result">${battle.html(s,set,questions,answers)}</div>`+
        `<div class="pe-wrap"><div class="pe-card pe-result">
        <div class="pe-donut" style="--score:${record.score}%"><b>${record.score}점</b></div>
        <div><span class="pe-accent">${set+1}세트 완료</span><h2>20문제 중 ${record.score/5}개 정답</h2><small>번호를 눌러 해설과 영상을 다시 보세요.</small></div></div>
        <div class="pe-cells">${questions.map((q,n)=>{
          const right=answers[n]===q.a;
          return button('review',`${n+1}<small>${right?'정답':'오답'}</small>`,right?'pe-good':'pe-bad',`data-index="${n}"`);
        }).join('')}</div>
        <div class="pe-nav">${button('reset','다시 풀기')}${button('sets','세트 목록','pe-solid')}</div>
        </div>`;
      return;
    }
    if(state.view==='movie' && correctIndex(answers[i])){
      const id=loadID;
      function playLesson(){
        if(id!==loadID)return;
        el.innerHTML=header(label,(i+1)+'번 · 해석 영상')+'<div class="pe-movie"></div>';
        stopMovie=lesson.movie(el.querySelector('.pe-movie'),questions[i],answers[i],playIcon,pauseIcon,{
          nextLabel:'다음 문제', backLabel:'세트 목록',
          onNext:i+1<questions.length?()=>move('movie',i+1):null,
          onBack:()=>go({s:state.s,view:'sets'})
        });
      }
      if(lesson)playLesson();
      else loadLesson().then(playLesson).catch(()=>{
        if(id===loadID)el.innerHTML=header(label,(i+1)+'번 · 해석 영상')+
          '<div class="pe-wrap">인터넷 연결을 확인해 주세요.'+button('retry','다시 불러오기','pe-film')+'</div>';
      });
      return;
    }
    question();
    loadLesson().catch(()=>{});
  }
  function question(fresh=false){
    const {s,set,i}=state, q=questions[i], chosen=record.answers[i], answered=correctIndex(chosen);
    const right=chosen===q.a,count=record.answers.filter(correctIndex).length;
    const arena=battle.html(s,set,questions,record.answers,fresh?(right?'hit':'counter'):'');
    el.innerHTML=header(subjects[s].nm+' · '+(set+1)+'세트',`${i+1}번 / 20문제`,false,arena)+
      `<div class="pe-wrap"><div class="pe-card">
      <div class="pe-line"><span class="pe-chip">${subjects[s].tag}</span><small>${count} / 20 풀이</small></div>
      ${meter(count,20)}<div class="pe-question">${esc(q.q)}</div>
      ${q.o.map((text,n)=>{
        const status=!answered?'':n===q.a?'정답':n===chosen?'내 답':'';
        return button('answer',`<span>${n+1}</span><span>${esc(text)}${status?'<small>'+status+'</small>':''}</span>`,
          'pe-opt '+(status?(n===q.a?'pe-good':'pe-bad'):''),`data-choice="${n}" ${answered?'disabled':''}`);
      }).join('')}</div>
      ${answered?`<div class="pe-card pe-analysis" aria-live="polite">
        <div class="pe-line pe-res-line"><b class="pe-res-t" style="color:${right?'#047857':'#bc3147'}">${right?'정답이에요':'오답이에요'}</b>${resultChar(right)}<span class="pe-chip">정답 ${symbols[q.a]}</span></div>
        ${button('movie',playIcon+'<span class="pe-film-t">해석 영상 보기</span>','pe-film')}
        ${q.m?`<div class="pe-key">${esc(q.m.f)}</div>`:''}
        <div style="margin-top:10px">${esc(q.e)}</div><div class="pe-alert"><strong>함정 체크</strong><br>${esc(q.c)}</div>
      </div>`:''}
      <div class="pe-nav">${button('prev',backIcon+'이전','',i===0?'disabled':'')}
      ${button(i===19?'result':'next',i===19?'채점 결과':'다음'+nextIcon,'pe-solid',answered?'':'disabled')}</div>
      ${count===20 && i!==19?button('result','채점 결과 보기','pe-film'):''}</div>`;
  }
  el.addEventListener('pointerdown',e=>{
    if(!e.target.closest('[data-action="movie"]')||!lesson)return;
    const i=state.i;
    lesson.warmLesson(questions[i],record.answers[i]);
  },{passive:true});
  el.addEventListener('click', e=>{
    const b=e.target.closest('[data-action]');
    if(!b || b.disabled)return;
    const {s,set,i}=state;
    switch(b.dataset.action) {
      case 'retry':render(state);break;
      case 'back':back();break;
      case 'home':stop();home();break;
      case 'sets':go({s,view:'sets'});break;
      case 'set':{
        battle.start();
        const id=Number(b.dataset.set), r=read(s)[id];
        const first=r?r.answers.findIndex(a=>!correctIndex(a)):0;
        move(first<0?'result':'solve',Math.max(0,first),id);
        break;
      }
      case 'answer':{
        if(correctIndex(record.answers[i]))return;
        record.answers[i]=Number(b.dataset.choice);
        if(record.answers.every(correctIndex)){
          record.done=true;
          record.score=questions.filter((q,n)=>q.a===record.answers[n]).length*5;
        }
        save(s,set,record);
        question(true);
        battle.feedback(s,set,record.answers[i]===questions[i].a,record.answers,questions);
        break;
      }
      case 'result':move('result');break;
      case 'reset':
        if(window.confirm('이 세트의 답안을 지우고 다시 풀까요? 완료한 세트 수는 유지됩니다.')){
          save(s,set,{done:true,answers:Array(20).fill(null)});
          move('solve');
        }
        break;
      case 'review':move('solve',Number(b.dataset.index));break;
      case 'prev':move('solve',i-1);break;
      case 'next':
        if(correctIndex(record.answers[i])) move('solve',i+1);
        break;
      case 'movie':lesson?.prime();move('movie',i);break;
    }
  });
  return {render,stop};
}

// Reuse the part lesson without changing the user's part-study progress.
export function examMovie(module,root,question,choice,opts){
  if(!document.getElementById('examLessonStyle')){
    const css=document.createElement('style');
    css.id='examLessonStyle';
    css.textContent=style.replaceAll('#scrParts','#lifeVod');
    const lessonStyle=document.getElementById('partLessonStyle');
    document.head.insertBefore(css,lessonStyle);
  }
  return module.movie(root,question,choice,playIcon,pauseIcon,opts);
}
