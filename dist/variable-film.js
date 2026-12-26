// Draw a question-specific animation on the narration clock.
export const lessons=[
  ['분리 운용','일반계정과 특별계정은 회계를 나눠요. 특별계정의 운용 결과는 해당 계약에 반영돼요.'],
  ['예금자보호','운용 손실은 계약자가 부담해요. 약관상 최저보증 보험금은 보호 요건을 따로 확인해요.'],
  ['사망과 적립금 보증','보증의 하한을 적용하는 시점이 중요해요. 사망과 연금 개시, 중도 해지를 구분하세요.'],
  ['보증과 비용','사망보험금, 적립금, 연금액, 인출액 중 무엇을 보증하는지 보세요. 비용도 확인해야 해요.'],
  ['보험료와 비용','보험료에서 비용과 보장 재원을 빼고 펀드에 넣어요. 수익률은 투입한 금액에 적용하세요.'],
  ['추가납입과 중도인출','순투입액은 더하고 인출액은 빼요. 해지할 때는 추가 공제도 살펴보세요.'],
  ['상품 비교','종신은 사망보장, 연금은 노후 소득, 유니버설은 유연한 납입과 인출에 주목하세요.'],
  ['펀드 선택과 변경','보유한 자산을 옮기는 것과 앞으로 낼 보험료의 배분을 바꾸는 것은 달라요.'],
  ['수익률과 복리','수익률은 처음 금액을 기준으로 구해요. 기간이 이어지면 각 기간의 성장 배수를 곱하세요.'],
  ['금리와 채권','다른 조건이 같다면 시장금리와 기존 고정금리 채권의 가격은 보통 반대로 움직여요.'],
  ['환율과 구매력','표시된 금액이 같아도 환율이나 물가에 따라 실제 가치는 달라질 수 있어요.'],
  ['분산과 투자 지표','여러 자산에 나눠 담으면 집중 위험을 줄일 수 있어요. 시장 전체의 위험은 남아요.'],
  ['판매 자격과 윤리','모집 등록과 변액보험 판매자격을 확인하세요. 고객의 정보와 의사를 존중해야 해요.'],
  ['적합성','가입 목적과 재산 상황, 위험 감수 수준을 확인하고 부적합한 상품은 권하지 않아요.'],
  ['완전판매','손실 위험과 비용, 보증의 한계를 설명하고 고객이 제대로 이해했는지 확인해요.'],
  ['청약철회','일반적인 보장성 상품은 증권 수령일부터 십오 일과 청약일부터 삼십 일 중 이른 기한을 봐요.']
];
import {clips as prior} from './variable-narration-v2.js';
import {extra} from './variable-narration-v3.js';
import {createScene} from './variable-scenes-v3.js';
const clips={...prior,...extra},newPacks=new Set(Object.values(extra).map(item=>item[0]));

// The narrated clips are new Korean recordings. Packs are 24 kHz MPEG-2
// Layer III CBR, 144 bytes per 24 ms frame. Join on measured silent gaps.
const frame=t=>Math.round(t/.024);
const buffers=new Map();
function pack(id){
  if(buffers.has(id))return buffers.get(id);
  const request=(async()=>{
    for(let retry=0;retry<2;retry++){
      const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),10000);
      try{
        const response=await fetch((newPacks.has(id)?'/variable-voice-v3/':'/variable-voice-v2/')+id+'.mp3',
          {signal:abort.signal,cache:retry?'reload':'default'});
        if(!response.ok)throw Error('voice '+response.status);
        const bytes=new Uint8Array(await response.arrayBuffer());
        if(bytes.length%144 || bytes[0]!==255 || bytes[1]!==243 || bytes[2]!==100)throw Error('voice format');
        return bytes;
      }catch(error){if(retry)throw error;}
      finally{clearTimeout(timer);}
    }
  })();
  if(buffers.size>=14)buffers.delete(buffers.keys().next().value);
  buffers.set(id,request);
  request.catch(()=>{if(buffers.get(id)===request)buffers.delete(id);});
  return request;
}
const directions={
  "book": "첫 번째 사례와 두 번째 사례의 올바른 답을 차례로 골라 보세요.",
  "check": "가와 나의 기록이 각각 맞는지 확인해 보세요.",
  "which": "세 가지 기록 중 옳은 것만 골라 보세요.",
  "count": "옳은 판단이 모두 몇 개인지 세어 보세요.",
  "cross": "두 기록을 대조한 마지막 판단이 맞는지 확인해 보세요."
};
export function cuePlan(q){
  const answer=q.o.length===2?(q.key==='O'?'ko':'kx'):'k'+(q.a+1);
  if(q.kind==='worked')return [['h'+q.model],[q.cues[0]],[answer],[q.cues[1]]];
  if(q.story){
    const prompts=q.story.map(id=>'p'+id);
    return [prompts.length>1?[q.kind,prompts[0]]:[prompts[0]],prompts.length>1?prompts.slice(1):[q.kind],[answer],q.cues];
  }
  const first=q.kind==='case'||q.kind==='claim'?'s'+q.cues[0]:!q.kind?'s'+q.id:'i'+q.film;
  const key=q.o.length===2?(q.key==='O'?'ao':'ax'):'a'+(q.a+1);
  return [[clips[first]?first:'i'+q.film],['l'+q.film],[key],q.cues||[q.id]];
}
async function take(cues){
  const parts=await Promise.all(cues.map(async name=>{
    const [id,start,end]=clips[name],data=await pack(id);
    const last=144*frame(end);
    if(data.length<last)throw Error('incomplete voice pack');
    return data.subarray(144*frame(start),last);
  }));
  return new Blob(parts,{type:'audio/mpeg'});
}


const style=`
#variableVod.on{position:fixed;inset:0;z-index:100210;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#d9f7f1,#f2f5ff 64%,#e9e8fc);padding:max(12px,env(safe-area-inset-top)) 16px max(14px,env(safe-area-inset-bottom));color:#142c53}
#variableVod .vf{width:min(100%,800px);height:min(100%,890px);max-height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:14px}
.vf header,.vf nav,.vf .vf-tabs{display:flex;align-items:center;gap:8px}
.vf header{justify-content:space-between;font-size:15px;font-weight:850}
.vf button{background:white;color:#143762;border:0;border-radius:50%;font:inherit;cursor:pointer;padding:0;display:grid;place-items:center;min-width:40px;width:40px;height:40px}
.vf button:focus-visible{outline:3px solid #4677f8}
.vf main{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;overflow:auto;align-items:center;min-height:0}
.vf .vf-art{position:relative;background:#edfafa;overflow:hidden;box-shadow:0 8px 25px #21396e0f;border-radius:21px;isolation:isolate}
.vf canvas{width:100%;height:auto;aspect-ratio:720/416;display:block;object-fit:contain}
.vf .vf-copy{display:grid;gap:12px;word-break:keep-all;overflow-wrap:anywhere;padding:2px}
.vf .vf-tabs span{font-size:13px;font-weight:800;text-align:center;flex:1;padding-bottom:8px;color:#576886;border-bottom:4px solid #d2deed}
.vf .vf-tabs .now{border-color:#008979;color:#007064}
.vf h2,.vf-caption{white-space:pre-line}
.vf h2{font-size:clamp(17px,4.6vw,22px);margin:0;line-height:1.5;letter-spacing:-.04em}
.vf .vf-ans{color:#075f58;font-size:17px;background:white;border-radius:14px;padding:13px 15px;line-height:1.45;font-weight:850}
.vf .vf-caption{font-size:clamp(16px,4.3vw,20px);font-weight:700;line-height:1.65;color:white;background:#16355d;border-radius:18px;padding:16px 18px;min-height:7em}
.vf nav{background:white;box-shadow:0 6px 20px #2743750c;padding:7px 8px;border-radius:40px;font-size:13px;font-weight:850;gap:3px}
.vf nav .vf-play{background:#008670;color:white;width:46px;min-width:46px;height:46px}
.vf input{flex:1;width:0;min-width:30px;accent-color:#008670;margin:0 5px}
.vf .vf-choices{display:grid;gap:5px;text-align:left;font-size:15px;line-height:1.42;font-weight:700;white-space:pre-line;color:#173b60;background:#ffffffb8;padding:10px 13px;border-radius:14px}
.vf [hidden]{display:none!important}.vf nav button:disabled{color:#70829a}
@media (min-aspect-ratio: 6/5) and (min-width:610px){
  #variableVod .vf{width:min(100%,1150px);gap:8px}
  .vf main{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}
  .vf .vf-copy{max-height:100%;overflow:auto;align-self:center}
  .vf nav{max-width:720px;justify-self:center;width:100%}
}
@media(max-height:510px){.vf .vf-caption,.vf .vf-ans{font-size:14px;padding:10px;min-height:0}.vf h2{font-size:15px}.vf .vf-copy{gap:6px}.vf canvas{max-height:calc(100dvh - 143px)}.vf .vf-tabs span{padding-bottom:3px}}
@media(max-aspect-ratio:6/5),(max-width:609px){
 .vf main{grid-template-rows:auto minmax(0,1fr);overflow:hidden;align-items:start}
 .vf .vf-copy{overflow:auto;max-height:100%;overscroll-behavior:contain;gap:9px}
 .vf .vf-tabs{position:sticky;top:0;background:#edf6fc;z-index:1;padding-top:3px}
 .vf h2{font-size:clamp(16px,4.25vw,20px);line-height:1.38}
 .vf .vf-caption{font-size:16px;padding:13px;min-height:5.7em;line-height:1.48}
 .vf .vf-ans{padding:11px 14px;font-size:16px}
}
.vf .vf-tabs span{white-space:nowrap}
.vf .vf-art{touch-action:manipulation}
.vf .vf-play{flex:0 0 46px;aspect-ratio:1;border-radius:50%}
.vf[data-step="3"] h2,.vf[data-step="2"] h2{display:none}
.vf[data-step="3"] .vf-caption{white-space:pre-line}
`;
const svg=body=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
const arrow=d=>svg('<path d="'+(d>0?'M9 5l7 7-7 7':'M15 5l-7 7 7 7')+'"/>');
export function play(host,q,round,close){
  if(host.stopFilm)host.stopFilm();
  const lesson=lessons[q.film],answer=q.o[q.a],short=q.o.length===2?(answer==='O'?'맞는 설명이에요.':'틀린 설명이에요.'):answer;
  host.innerHTML='<style>'+style+'</style><div class="vf">'+
    '<header><span></span><button aria-label="영상 닫기">'+svg('<path d="M5 5l14 14M5 19L19 5"/>')+'</button></header>'+
    '<main><div class="vf-art"><canvas role="img" aria-label="문항별 해설"></canvas></div>'+
    '<div class="vf-copy"><div class="vf-tabs"><span>문제</span><span>개념 예시</span><span>정답</span><span>풀이</span></div>'+
    '<h2></h2><div class="vf-choices" hidden></div><div class="vf-ans"></div><div class="vf-caption" aria-live="polite"></div></div></main>'+
    '<nav aria-label="영상 제어"><button aria-label="이전 장면">'+arrow(-1)+'</button><button class="vf-play"></button><button aria-label="다음 장면">'+arrow(1)+'</button>'+
    '<input type="range" min="0" value="0" step=".1" aria-label="재생 위치"><button class="vf-voice"></button><button class="vf-rate" aria-label="재생 속도">1×</button></nav></div>';
  const el=s=>host.querySelector(s), v=el('canvas'), slider=el('input'), tabs=host.querySelectorAll('.vf-tabs span');
  const [prev,pause,next,sound,rate]=host.querySelectorAll('nav button');
  el('header span').textContent='변액보험 · '+round+' '+q.n+'번';
  el('h2').textContent=q.q;
  const options=el('.vf-choices');
  if(q.o.length===4)options.textContent=q.o.map((o,i)=>'①②③④'[i]+'  '+o).join('\n');
  host.classList.add('on');
  const motion=createScene(v,q);
  const plan=cuePlan(q), starts=[0], tracks=[];
  const captions=[q.o.length===2?'이 설명과 조건을 확인하세요.':'문제에서 묻는 조건을 먼저 확인하세요.',lesson[1],short,q.e];
  if(q.story){
    const focus=motion.board.context;
    captions[0]=focus[0].prompt;
    captions[1]=focus.length>1?focus.slice(1).map(a=>a.prefix+a.prompt).join('\n'):
      q.kind==='judge'?'화면에 적힌 답변을 그대로 믿어도 되는지 생각해 보세요.':'네 가지 답변 중에서 이 상황에 꼭 맞는 내용 하나를 찾아보세요.';
  }else if(q.kind==='worked'){
    captions[0]='이번에 구할 값은 '+q.label+'입니다.';
    captions[1]=q.hint;
  }
  const ctx=window.VariableExam.audioContext();
  const audio=new Audio();
  audio.preload='auto';
  audio.preservesPitch=true;
  let active=true, running=true, audible=true, speed=1, stage=-1, t=0, frameId, last=performance.now();
  let seq=0, pending=false, playing=false, retry=false, src='', fallback=null;
  for(const [i,list] of plan.entries()){
    const seconds=list.reduce((v,key)=>{const [,start,end]=clips[key];return v+.024*(frame(end)-frame(start));},0);
    starts.push(starts[i]+Math.max(seconds,i===1?8:i===0?Math.min(9,Math.max(4,q.q.length*.11)):2.6));
    let edge=0;
    const offsets=list.map(key=>{
      const a=edge,[,start,end]=clips[key];edge+=.024*(frame(end)-frame(start));return a;
    });
    tracks.push({seconds,list,offsets});
  }
  const duration=starts[4];slider.max=duration;
  function controls(){
    pause.innerHTML=svg(running?'<path d="M8 5v14M16 5v14" stroke-width="4"/>':'<path d="M7 4l12 8-12 8z" fill="currentColor"/>');
    pause.setAttribute('aria-label',running?'일시정지':t>=duration?'다시 재생':'재생');
    sound.textContent=retry?'재시도':audible?'음성':'무음';
    sound.setAttribute('aria-label',retry?'음성 다시 재생':audible?'음성 끄기':'음성 켜기');
    sound.setAttribute('aria-pressed',String(audible&&!retry));
    rate.textContent=speed+'×';
  }
  function silence(){
    ++seq;pending=false;playing=false;
    audio.onended=audio.onerror=null;
    audio.pause();
    if(fallback){
      fallback.node.onended=null;
      try{fallback.node.stop();}catch{}
      fallback.node.disconnect();fallback=null;
    }
    audio.removeAttribute('src');audio.load();
    if(src){URL.revokeObjectURL(src);src='';}
  }
  let segment='';
  function updateVideo(){
    if(stage<0||!active)return;
    const elapsed=Math.max(0,t-starts[stage]);
    const marks=tracks[stage].offsets;
    let index=0;while(index+1<marks.length && elapsed>=marks[index+1])index++;
    const key=stage+'-'+index;
    if(segment!==key){
      segment=key;
      const item=motion.board.context[stage===1?index+1:index];
      el('.vf').dataset.step=stage;
      if(stage===0&&q.story?.length>1){
        el('.vf-caption').textContent=index===0?directions[q.kind]:motion.board.context[0].prefix+captions[0];
      }
      if(q.story&&item&&(stage===1||stage===3)&&q.story.length>1){
        el('.vf-caption').textContent=item.prefix+(stage===1?item.prompt:item.why);
        el('.vf-ans').textContent=stage===1?'비교할 사례  ·  '+item.title:
          '정답 '+(q.o.length===2?answer:(q.a+1)+'번')+'  ·  '+item.prefix+(item.flag===false?'수정  ':'')+item.good;
      }
      el('.vf-copy').scrollTop=0;
    }
    motion.render(stage,t,index,elapsed-marks[index],elapsed/(starts[stage+1]-starts[stage]));
  }
  function prepare(index){
    const track=tracks[index];
    if(!track.data){
      track.data=take(track.list);
      track.data.catch(()=>{track.data=null;});
    }
    return track.data;
  }
  function failure(ticket){
    if(ticket!==seq||!active)return;
    silence();retry=true;running=false;controls();
    el('.vf-caption').textContent='음성이 재생되지 않았어요. 아래 재시도를 눌러 주세요.';
  }
  async function narrate(){
    silence();
    const ticket=seq, i=stage, offset=Math.max(0,t-starts[i]);
    const ongoing=()=>ticket===seq&&active&&running;
    if(!running||!audible||offset>=tracks[i].seconds)return;
    pending=true;
    const ended=()=>{if(ongoing()){playing=pending=false;last=performance.now();t=starts[i]+tracks[i].seconds;}};
    const stall=setTimeout(()=>{if(ongoing()&&pending)failure(ticket);},23000);
    try{
      const blob=await prepare(i);
      if(!ongoing())return;
      src=URL.createObjectURL(blob);
      audio.src=src;
      audio.playbackRate=speed;
      audio.currentTime=offset;
      audio.onended=ended;
      try{
        await audio.play();
        if(!ongoing())return;
        audio.onerror=()=>failure(ticket);
      }catch(error){
        // Android variants which require an earlier gesture can use the
        // context unlocked by the original lesson button.
        if(!ongoing()||!ctx)throw error;
        audio.pause();audio.onended=null;
        if(ctx.state!=='running')await ctx.resume();
        const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());
        if(!ongoing())return;
        const node=ctx.createBufferSource();
        node.buffer=decoded;node.playbackRate.value=speed;
        node.connect(ctx.destination);node.onended=ended;
        fallback={node,begin:ctx.currentTime,offset};
        node.start(0,offset);
      }
      if(ongoing()){
        playing=true;pending=false;last=performance.now();updateVideo();
        if(i+1<tracks.length)prepare(i+1);
      }
    }catch{failure(ticket);}
    finally{clearTimeout(stall);}
  }
  function scene(i){
    stage=i;segment="";retry=false;
    const concise=q.kind==='solo';
    options.hidden=q.o.length!==4||i>1||(!concise&&i!==1);
    el('h2').hidden=concise&&i===0;
    el('.vf-ans').hidden=!options.hidden;
    tabs.forEach((n,j)=>n.classList.toggle('now',j===i));
    el('.vf-caption').textContent=captions[i];
    el('.vf-ans').textContent=i<2?'핵심 개념　'+lesson[0]:'정답　'+(q.o.length===4?(q.a+1)+'번 · ':'')+answer;
    el('.vf-copy').scrollTop=0;
    el('main').scrollTop=0;
    updateVideo();narrate();
  }
  function seek(to){
    t=Math.min(duration,Math.max(0,to));last=performance.now();
    if(t===duration)running=false;
    scene(t>=starts[3]?3:t>=starts[2]?2:t>=starts[1]?1:0);
    slider.value=t;controls();
  }
  function step(now){
    if(!active)return;
    if(running&&!pending){
      const end=starts[stage+1];
      const position=fallback?fallback.offset+(ctx.currentTime-fallback.begin)*speed:audio.currentTime;
      t=Math.min(end,playing?starts[stage]+position:t+Math.max(0,Math.min(.16,(now-last)/1000))*speed);
      if(t>=end&&!playing){
        if(stage===3){running=false;silence();controls();}else scene(stage+1);
      }
      slider.value=t;updateVideo();
    }
    last=now;frameId=requestAnimationFrame(step);
  }
  function toggle(){
    if(t>=duration){running=true;seek(0);return;}
    running=!running;
    if(running){window.VariableExam.audioContext();scene(stage);}else{silence();}
    controls();
  }
  pause.onclick=toggle;el('.vf-art').onclick=toggle;
  slider.oninput=()=>seek(Number(slider.value));
  prev.onclick=()=>seek(starts[Math.max(0,stage-1)]);
  next.onclick=()=>seek(starts[Math.min(3,stage+1)]);
  sound.onclick=()=>{
    if(retry){window.VariableExam.audioContext();running=audible=true;scene(stage);}
    else {audible=!audible;narrate();}
    controls();
  };
  rate.onclick=()=>{
    speed=({1:1.25,1.25:1.5,1.5:2,2:1})[speed];
    audio.playbackRate=speed;if(fallback)narrate();
    controls();updateVideo();
  };
  function hide(){if(document.hidden && running)toggle();}
  document.addEventListener('visibilitychange',hide);
  host.stopFilm=el('header button').onclick=()=>{
    active=false;cancelAnimationFrame(frameId);silence();
    document.removeEventListener('visibilitychange',hide);
    v.width=v.height=1;
    host.stopFilm=null;host.replaceChildren();close();
  };
  controls();scene(0);frameId=requestAnimationFrame(step);
}
