// 파트별 공략 · 과목 카드를 열 때만 로드. 저장 단위는 과목과 세트의 0 기반 인덱스.
const symbols = '①②③④';
const esc = text => String(text).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
const bank = new Map();
function fetchBank(s) {
  if (!bank.has(s)) {
    const pending = fetch(`./part-${s}.json`).then(async res => {
      if (!res.ok) throw Error('load');
      const data = await res.json();
      if (data.subject !== s || data.sets.length !== 50 || !data.sets.every(set =>
        set.length === 20 && set.every(q => q.o.length === 4 && Number.isInteger(q.a) && q.o[q.a])))
        throw Error('invalid dataset');
      return data.sets;
    }).catch(e => { bank.delete(s); throw e; });
    bank.set(s,pending);
  }
  return bank.get(s);
}
const playIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M6 3.8c0-1 1.1-1.6 2-1.1l13 8.2a1.3 1.3 0 010 2.2L8 21.3c-.9.5-2-.1-2-1.1Z"/></svg>';
const pauseIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg>';
const correctIndex = a => Number.isInteger(a) && a>=0 && a<4;
const button = (action,label,cls='',attrs='') =>
  `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${label}</button>`;
const meter = (n,total) => `<div class="pe-meter"><i style="width:${100*n/total}%"></i></div>`;
const highlight = text => esc(text).replace(/(\d[\d,.]*(?:%|만 원|억 원|원|명|일|년|회|배|개월)|옳지 않은|잘못|틀린|아닌|가장 적절한|맞지 않는|옳은 것)/g,'<mark>$1</mark>');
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
#scrParts .pe-opt{display:flex;gap:10px;align-items:baseline;width:100%;text-align:left;margin:9px 0;background:#f9fbfd;border:1.4px solid #dce4ec;padding:13px;font-weight:570;font-size:16px;line-height:1.54;white-space:pre-line}
#scrParts .pe-opt span:first-child{font-size:18px;font-weight:800;color:#66768e;line-height:1.1;flex-shrink:0}
#scrParts .pe-opt small{color:inherit;margin-top:3px}
#scrParts .pe-opt:disabled{opacity:1}
#scrParts .pe-good,#scrParts .pe-good span:first-child{background:#e9faf3;color:#047857;border-color:#62c69d}
#scrParts .pe-bad,#scrParts .pe-bad span:first-child{background:#fff1f2;color:#bc3147;border-color:#f3acb9}
#scrParts .pe-analysis{margin-top:13px;font-size:15px;line-height:1.65;scroll-margin-top:calc(78px + env(safe-area-inset-top))}
#scrParts .pe-analysis b{font-size:18px;font-weight:900}
#scrParts .pe-alert{margin-top:12px;padding:12px 14px;border-radius:14px;background:#fff8e8;font-size:14px;color:#824b11}
#scrParts .pe-nav{display:flex;gap:9px;margin-top:14px}
#scrParts .pe-nav button,#scrParts .pe-film{flex:1;padding:11px 6px;border:1px solid #e1e8f2;font-size:15px;min-height:50px}
#scrParts .pe-nav .pe-solid{flex:1.55}
#scrParts .pe-film{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;margin:11px 0 15px;background:var(--pc);color:white;border:none}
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
#scrParts .pe-stage .pe-chip{align-self:center}
#scrParts .pe-stage strong{font-weight:880}
#scrParts .pe-story{white-space:pre-line;font-size:clamp(15px,4vw,19px);font-weight:680}
#scrParts mark{color:#192958;background:linear-gradient(transparent 44%,#ffe587 44%);font-weight:860}
#scrParts .pe-key{padding:13px 10px;background:var(--ps);color:var(--pc);border-radius:16px;font-size:17px;font-weight:850}
#scrParts .pe-values{display:flex;gap:7px;justify-content:center}
#scrParts .pe-values div{padding:11px 2px;border-radius:14px;min-width:0;flex:1;color:var(--pc);background:var(--ps);font-size:clamp(13px,3.7vw,17px);font-weight:880}
#scrParts .pe-values small{margin-bottom:4px;font-size:11px}
#scrParts .pe-track{height:16px;overflow:hidden;border-radius:6px;background:#eaf0f6;position:relative}
#scrParts .pe-track i{display:block;background:linear-gradient(90deg,var(--pc),#32c5cd);height:100%;transform-origin:left}
#scrParts .pe-row{border-radius:13px;padding:11px 10px;background:#f1f5f9;font-weight:730;white-space:pre-line}
#scrParts .pe-row strong{color:var(--pc);font-size:1.16em;display:block}
#scrParts .pe-compare{display:grid;grid-template-columns:auto 1fr;gap:8px;text-align:left;align-items:center;padding:10px 12px}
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
 #scrParts .pe-stage .pe-chip{font-size:11px;padding:2px 8px}
 #scrParts .pe-caption{min-height:18px;line-height:1.32;font-size:13px}
 #scrParts .pe-compare,#scrParts .pe-story,#scrParts .pe-key,#scrParts .pe-row,#scrParts .pe-values div{font-size:14px;padding:4px 9px}
 #scrParts .pe-values small{display:inline;margin-right:6px}
 #scrParts .pe-math{font-size:19px}
 #scrParts .pe-frac{line-height:1.28}
 #scrParts .pe-track{height:9px}
 #scrParts .pe-controls{position:static;padding:3px 7px;border-radius:13px}
 #scrParts .pe-controls button{width:37px;min-height:35px;border-radius:11px}
}
`;

export function createParts(el,subjects,read,save,go,back,home) {
  const css = document.createElement('style');
  css.textContent = style;
  document.head.append(css);
  const cache = [];
  let state, sets, record, questions, stopMovie, loadID=0;
  function stop(){
    loadID++;
    if(stopMovie) stopMovie();
    stopMovie=null;
  }
  function header(name,sub,onSets=false){
    return `<div class="pe-top"><div class="pe-head">
      ${button('back','‹','','aria-label="뒤로"')}<div><b>${name}</b><small>${sub}</small></div>
      ${onSets?button('home','홈'):button('sets','세트 목록')}</div></div>`;
  }
  const move = (view,i=0,set=state.set) => go({s:state.s,view,set,i});
  function render(page) {
    stop();
    state=page;
    const {s,set,view}=state, subject=subjects[s];
    el.classList.toggle('pe-watch',view==='movie');
    el.style.setProperty('--pc',subject.c);
    el.style.setProperty('--ps',subject.cs);
    if (!cache[s]) {
      const id=loadID;
      el.innerHTML=header(subject.nm,subject.tag,true)+'<div class="pe-wrap">문제를 불러오고 있어요…</div>';
      fetchBank(s).then(data=>{
        cache[s]=data;
        if(id===loadID) render(page);
      },()=>{
        if(id===loadID) el.innerHTML=header(subject.nm,subject.tag,true)+
          `<div class="pe-wrap"><div class="pe-card">과목을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.${button('retry','다시 불러오기','pe-film')}</div></div>`;
      });
      return;
    }
    sets=cache[s];
    const book=read(s);
    if(view==='sets'){
      const done=sets.filter((_,i)=>book[i]?.done).length;
      el.innerHTML=header('파트별 공략',subject.tag+' · '+subject.nm,true)+
        `<div class="pe-wrap"><div class="pe-card">
          <div class="pe-line"><span class="pe-chip">${subject.tag}</span><span class="pe-accent">${done} / 50세트</span></div>
          <h2>${subject.nm}</h2><small>4지선다 · 세트당 20문제 · 답을 고르면 바로 해설이 열려요</small>${meter(done,50)}</div>
          <div class="pe-cells">${sets.map((_,i)=>{
            const r=book[i],answered=r?.answers?.filter(correctIndex).length||0;
            const hint=answered===20?'✓ '+r.score+'점':answered?answered+' / 20':r?.done?'✓ 완료':'';
            return button('set',`${i+1}${hint?'<small>'+hint+'</small>':''}`,answered===20?'pe-solid':answered||r?.done?'pe-mid':'',
              `data-set="${i}" aria-label="${i+1}세트 ${hint}"`);
          }).join('')}</div>
          <small>20문제를 모두 풀면 자동 채점됩니다. 다시 풀어도 완료한 세트 수는 유지돼요.</small></div>`;
      return;
    }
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
      el.innerHTML=header(label,(i+1)+'번 · 해석 영상')+'<div class="pe-movie"></div>';
      stopMovie=movie(el.querySelector('.pe-movie'),questions[i],answers[i]);
      return;
    }
    question();
  }
  function question(){
    const {s,set,i}=state, q=questions[i], chosen=record.answers[i], answered=correctIndex(chosen);
    const right=chosen===q.a,count=record.answers.filter(correctIndex).length;
    el.innerHTML=header(subjects[s].nm+' · '+(set+1)+'세트',`${i+1}번 / 20문제`)+
      `<div class="pe-wrap"><div class="pe-card">
      <div class="pe-line"><span class="pe-chip">${subjects[s].tag}</span><small>${count} / 20 풀이</small></div>
      ${meter(count,20)}<div class="pe-question">${esc(q.q)}</div>
      ${q.o.map((text,n)=>{
        const status=!answered?'':n===q.a?'정답':n===chosen?'내 답':'';
        return button('answer',`<span>${symbols[n]}</span><span>${esc(text)}${status?'<small>'+status+'</small>':''}</span>`,
          'pe-opt '+(status?(n===q.a?'pe-good':'pe-bad'):''),`data-choice="${n}" ${answered?'disabled':''}`);
      }).join('')}</div>
      ${answered?`<div class="pe-card pe-analysis" aria-live="polite">
        <div class="pe-line"><b style="color:${right?'#047857':'#bc3147'}">${right?'정답이에요':'오답이에요'}</b><span class="pe-chip">정답 ${symbols[q.a]}</span></div>
        ${button('movie',playIcon+'해석 영상 보기','pe-film')}
        ${q.m?`<div class="pe-key">${esc(q.m.f)}</div>`:''}
        <div style="margin-top:10px">${esc(q.e)}</div><div class="pe-alert"><strong>함정 체크</strong><br>${esc(q.c)}</div>
      </div>`:''}
      <div class="pe-nav">${button('prev','‹ 이전','',i===0?'disabled':'')}
      ${button(i===19?'result':'next',i===19?'채점 결과':'다음 ›','pe-solid',answered?'':'disabled')}</div>
      ${count===20 && i!==19?button('result','채점 결과 보기','pe-film'):''}</div>`;
  }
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
        question();
        el.querySelector('.pe-analysis').scrollIntoView({block:'start',behavior:'smooth'});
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
      case 'movie':move('movie',i);break;
    }
  });
  return {render,stop};
}

// 도표, 강조, 자막은 하나의 재생 시각으로 계산한다. 되감기도 같은 프레임을 만든다.
const arrow = '<svg width="39" height="25" viewBox="0 0 39 25" fill="currentColor" aria-hidden="true"><path d="M1 10h23V2l14 10.5L24 23v-8H1z"/></svg>';
const chip = text => `<div class="pe-chip">${esc(text)}</div>`;
const keyBox = text => `<div class="pe-key" data-in=".25">${esc(text)}</div>`;
const story = text => `<div class="pe-story" data-in=".15">${highlight(text)}</div>`;
const clamp = v=> Math.max(0,Math.min(1,v));
const clock = t=> Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function slides(q,choice){
  const {m,o,a}=q, wrong=a!==choice;
  const frames=[];
  const add=(phase,seconds,content,caption)=>frames.push({phase,seconds,content,caption});
  const answer=(n,title,color,delay=0)=>`<div class="pe-row pe-compare ${color}" data-in="${delay}">
    <b class="pe-num">${n+1}번</b><div><small>${title}</small>${highlight(o[n])}</div></div>`;
  const down=`<div class="pe-accent" data-in=".31" style="height:29px;transform:rotate(90deg)">${arrow}</div>`;
  // 단위가 같은 수치만 길이로 비교한다.
  const unit=v=>v.replace(/^[0-9,]+/,'');
  const value=v=>parseFloat(v.replaceAll(',',''));
  function miniBar(v){
    if(!/^(만 원|원|명|일|회)$/.test(unit(v))) return '';
    const same=m.v.map(row=>row[1]).filter(x=>unit(x)===unit(v));
    if(same.length<2)return '';
    const scale=value(v)/Math.max(...same.map(value));
    return `<span style="display:block;height:5px;margin:6px 6px 2px;background:#dfe8f1;border-radius:6px;overflow:hidden"><i data-scale="${scale}" style="display:block;background:currentColor;height:100%;transform-origin:left"></i></span>`;
  }
  const values=m?`<div class="pe-values">${m.v.map(([label,value],idx)=>
    `<div data-in="${.12+idx*.21}"><small>${esc(label)}</small>${esc(value)}${miniBar(value)}</div>`).join('')}</div>`:'';
  const negative=/않은|않는|옳지|틀린|틀렸|잘못|아닌|볼 수 없|적절하지|거리가 먼/.test(q.q.split('\n')[0]);
  const task=negative?'틀린 내용이나 예외를 찾으세요.':'조건에 맞는 설명을 찾으세요.';
  add(0,Math.max(8,q.q.length/10),chip('핵심 포인트')+`<h2>${esc(q.t)}</h2>`+story(q.q),
    m?'문제에서 주어진 수치와 구하려는 값의 단위를 먼저 살펴보세요.':task);
  if(m){
    add(0,6,chip('주어진 값')+values+down+keyBox(m.f),'숫자를 넣기 전에 계산 기준과 순서를 확인해요.');
    const work=(i)=>`<div class="pe-row" data-in=".17">${esc(m.w[i][0])}<strong data-in=".46">= ${esc(m.w[i][1])}</strong></div>`;
    const duration = m.r ? 20 : 30;
    let fractionShown=false;
    for(let i=0;i<m.w.length;i++){
      const part=m.w[i], caption=part[0]+' = '+part[1];
      if(m.r && !fractionShown && (i===m.w.length-1 || /%|÷|\//.test(part.join(' ')))){
        const [x,y,u,v]=m.r;
        const percent=100*Number(u.replaceAll(',',''))/Number(v.replaceAll(',',''));
        const factor=Number(x.replaceAll(',',''))/Number(u.replaceAll(',',''));
        const frac=(top,bottom,strike)=>`<div class="pe-frac"><span>${top}${strike}</span><span>${bottom}${strike}</span></div>`;
        add(1,10,chip('비율을 간단하게')+keyBox(m.f)+
          `<div class="pe-math"><div>${frac(x,y,'<i data-cut></i>')}</div><span class="pe-accent" data-in=".34">${arrow}</span>
           <div class="pe-accent" data-in=".43">${frac(u,v,'')}</div></div>
           <div class="pe-track"><i data-fill="${percent/100}"></i></div>
           <strong data-in=".61">${u} / ${v} ${Number.isInteger(percent)?'=':'≈'} ${Number(percent.toFixed(2))}%</strong>`,
           `분자와 분모를 같은 수로 나눠요. 둘 다 ÷ ${factor.toLocaleString('ko-KR')} → ${u}/${v}`);
        fractionShown=true;
      }
      add(1,duration/m.w.length,chip(`숫자 대입 · ${i+1} / ${m.w.length}`)+values+keyBox(m.f)+
        (i?`<small>앞 단계에서 구한 값 · ${esc(m.w[i-1][1])}</small>`:'')+work(i),caption);
    }
  }else{
    const dist=wrong?choice:(a+1)%4;
    const prompt=q.k||q.t;
    add(0,7,chip('판단 기준')+keyBox(prompt)+
      `<div class="pe-values"><div data-in=".25">문제의 조건</div><span class="pe-accent" style="align-self:center">${arrow}</span><div data-in=".53">${negative?'예외 찾기':'근거 찾기'}</div></div>`+
      answer(choice,'내가 고른 답','',.65),task);
    add(1,9,chip('두 보기 비교')+answer(dist,wrong?'내가 고른 오답':'비교할 보기','pe-bad',.06)+
      answer(a,negative?'잘못된 설명이므로 정답':'정답에 해당하는 보기','pe-good',.45),
      negative?'빨간색은 고르면 오답인 보기입니다. 이 문제는 예외나 틀린 설명이 정답입니다.':'두 보기에서 적용 대상이나 조건이 달라지는 부분을 비교해 보세요.');
    const sentences=q.e.replace(/\. +/g,".\n").split(/\n+/).filter(Boolean);
    const blocks=[];
    for(const text of sentences){
      if(blocks.length && blocks[blocks.length-1].length+text.length<96) blocks[blocks.length-1]+=' '+text;
      else blocks.push(text);
    }
    blocks.forEach((text,i)=>{
      const msg=blocks.length===1?'정답의 근거':i===0?'먼저 확인할 내용':i===blocks.length-1?'판단 근거':'조건 살펴보기';
      add(1,Math.max(7,21/blocks.length,text.length/9),chip(msg)+keyBox(prompt)+down+story(text),
        blocks.length>1?`${q.t} · ${i+1} / ${blocks.length}  ${msg}`:'이 기준을 보기의 표현과 하나씩 대조해 보세요.');
    });
  }
  add(2,7,chip(wrong?'내 답 다시 보기':'정답 확인')+`<h2>${esc(q.t)}</h2>`+
    (wrong?answer(choice,'내가 고른 답','pe-bad',.08):'')+
    answer(a,'정답','pe-good',wrong ? .36 : .22),wrong?`${choice+1}번을 골랐지만 정답은 ${a+1}번입니다.`:`맞았어요. 정답은 ${a+1}번입니다.`);
  add(2,Math.max(9,q.c.length/9),chip('함정 정리')+story(q.c)+
    (m?keyBox(m.f):'')+answer(a,negative&&!m?'정답 · 예외를 고르는 문제':'정답','pe-good',.55),
    '다시 풀 때는 이 차이를 떠올려 보세요.');
  return frames;
}

function movie(root,q,choice){
  const list=slides(q,choice);
  let duration=0;
  for(const f of list){ f.start=duration;duration+=f.seconds; }
  duration=Math.ceil(duration);
  const names=['1 핵심','2 '+(q.m?'계산':'풀이'),'3 정답·함정'];
  root.innerHTML=`<div class="pe-tabs">${names.map((name,i)=>`<button type="button" data-phase="${i}">${name}</button>`).join('')}</div>
    <div class="pe-stage pe-card"></div><div class="pe-caption"></div>
    <div class="pe-controls"><button type="button" class="pe-solid" aria-label="일시정지">${pauseIcon}</button>
      <input aria-label="영상 진행" type="range" min="0" max="${duration}" step="0.05" value="0">
      <small></small><button type="button" aria-label="처음부터 재생" style="font-size:23px;background:var(--ps);color:var(--pc)">↺</button></div>`;
  const stage=root.querySelector('.pe-stage'), caption=root.querySelector('.pe-caption');
  const tabs=[...root.querySelectorAll('[data-phase]')];
  const bar=root.querySelector('input'),time=root.querySelector('.pe-controls small');
  const [toggle,restart]=root.querySelectorAll('.pe-controls button');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t=0,last=0,playing=false,raf=0,active=-1,items=[],cuts=[],bars=[],fill;
  function draw(){
    let k=0;
    while(k+1<list.length && list[k+1].start<=t) k++;
    const f=list[k], fraction=clamp((t-f.start)/f.seconds);
    if(active!==k){
      active=k;
      stage.innerHTML=f.content;
      stage.scrollTop=0;
      caption.textContent=f.caption;
      items=[...stage.querySelectorAll('[data-in]')];
      bars=[...stage.querySelectorAll('[data-scale]')];
      cuts=[...stage.querySelectorAll('[data-cut]')];
      fill=stage.querySelector('[data-fill]');
      tabs.forEach((b,i)=>{
        b.classList.toggle('pe-now',i===f.phase);
        b.setAttribute('aria-pressed',String(i===f.phase));
      });
    }
    for(const node of items){
      const p=reduce?1:1-(1-clamp((fraction-Number(node.dataset.in))*7))**3;
      node.style.opacity=String(p);
      node.style.translate=`0 ${(1-p)*10}px`;
    }
    for(const bar of bars)bar.style.transform=`scaleX(${Number(bar.dataset.scale)*(reduce?1:clamp((fraction-.25)*1.65))})`;
    for(const line of cuts)line.style.transform=`rotate(-10deg) scaleX(${reduce?1:clamp((fraction-.17)*7)})`;
    if(fill)fill.style.transform=`scaleX(${Number(fill.dataset.fill)*(reduce?1:clamp((fraction-.4)*3.3))})`;
    bar.value=t;
    const tick=clock(t)+' / '+clock(duration);
    if(time.textContent!==tick)time.textContent=tick;
  }
  function frame(now){
    t=Math.min(duration,t+Math.max(0,(now-last)/1000));last=now;draw();
    if(t>=duration)setPlaying(false);
    else if(playing)raf=requestAnimationFrame(frame);
  }
  function setPlaying(next){
    cancelAnimationFrame(raf);
    playing=next;
    if(next && t>=duration)t=0;
    toggle.innerHTML=next?pauseIcon:playIcon;
    toggle.setAttribute('aria-label',next?'일시정지':'재생');
    last=performance.now();draw();
    if(next)raf=requestAnimationFrame(frame);
  }
  function seek(value){t=value;last=performance.now();draw();if(t>=duration)setPlaying(false);}
  tabs.forEach((b,i)=>b.onclick=()=>seek(list.find(f=>f.phase===i).start));
  toggle.onclick=()=>setPlaying(!playing);
  restart.onclick=()=>{seek(0);setPlaying(true);};
  bar.oninput=()=>seek(Number(bar.value));
  let tap;
  stage.addEventListener('pointerup',e=>{
    const bounds=stage.getBoundingClientRect(),x=(e.clientX-bounds.left)/bounds.width;
    const side=x<.32?-1:x>.68?1:0;
    if(side && tap?.side===side && e.timeStamp-tap.t<350){
      seek(Math.max(0,Math.min(duration,t+side*10)));tap=null;
    }else tap={side,t:e.timeStamp};
  });
  stage.onclick=e=>{
    const b=stage.getBoundingClientRect();
    const x=(e.clientX-b.left)/b.width;
    if(x>=.32 && x<=.68)setPlaying(!playing);
  };
  const onHide=()=>{if(document.hidden)setPlaying(false);};
  document.addEventListener('visibilitychange',onHide);
  setPlaying(true);
  return ()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',onHide);};
}
