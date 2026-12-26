// All drawing is local. One motion timeline follows the actual facts and figures
// of the question. No bitmap, prerecorded video or network asset is used here.
import {stories} from './variable-stories-v3.js';
const dark='#142d53',white='#fff',sun='#ffc456',red='#e96258';
const swatches=[
 ['#0966bc','#b6e1ff','#ebf7ff'],['#047c70','#8de2cb','#e3fcf2'],
 ['#5743bc','#cfc3ff','#f4efff'],['#be4d26','#ffbf86','#fff3e5'],
 ['#155ab3','#a4dbef','#e0f5ff'],['#126977','#97e5e8','#e5faf9']
];
const labels=['계정 분리','보호 범위','보증 기준','인출 보증','비용 공제','계약 자금','상품 선택',
 '펀드 운용','투자 성과','금리와 채권','환율과 물가','분산 투자','모집 절차','적합성','설명 의무','계약자 권리'];
const assets=['vault','shield','protect','date','fee','wallet','family','allocation','curve','balance','exchange','portfolio','agent','gauge','chat','date'];
const selectors=[
 [/인증번호|연락|휴대폰|전화|전자문서|전자청약/,'phone'],
 [/서명|서류|청약서|고지|병력|등록번호|증권을|명의|수령 기록|증빙|자료|작성|발송|권한/,'paper'],
 [/철회|기한|기간|약정일|기준일|시기|이전일|적용일|연기|경과|매월/,'date'],
 [/구매력|물가|생활비|등록금|지출/,'basket'],
 [/상관|분산|여러 업종|종목|벤치마크|위험 등급/,'portfolio'],
 [/달러|통화|환전|해외 주|환율|원화|환헤지/,'exchange'],
 [/지수|성장|성과|회복|최고가|고점|하락|상승|평균|상장/,'curve'],
 [/납입|인출|투입|대출|원리금|재투자/,'wallet'],
 [/비용|수수료|부채|공제|보수|순자산/,'fee'],
 [/사망|종신|가족|유족|부양|은퇴/,'family'],
 [/보호|손실 보전|보장 범위/,'shield'],[/보증|하한/,'protect'],
 [/심사|등록|정보|명의|설계사|모집인|소속|자격/,'agent'],
 [/고객|이해|약속|상담|확답|거절|민원|비교 광고|권유/,'chat'],
 [/성향|위험|능력|여력|수준/,'gauge'],
 [/비중|배분|변경|조정/,'allocation'],[/매입|보유|좌수|특별계정/,'vault'],
 [/채권|금리|비교|만기/,'balance']
];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>1-Math.pow(1-clamp(x),3);
const hash=s=>[...s].reduce((a,c)=>Math.imul(a^c.codePointAt(0),16777619)>>>0,2166136261);
const clean=s=>String(s).replace(/^[가나다]\.\s*/,'').replaceAll('　',' ').replace(/\s+/g,' ').trim();
const values=s=>s.match(/\d[\d,]*(?:\.\d+)?(?:%포인트|%|만 원|억 원|천 원|원|좌|달러|년|개월|일|회|번)/g)||[];
export function storyboard(q) {
  const steps=q.story?.map((id,i)=>{
    const a=stories[id],flag=q.marks[i],prefix=q.story.length>1?'가나다'[i]+'. ':'';
    return {index:i,title:a.title,prompt:a.prompt,good:a.good,wrong:a.bad,why:a.why,flag,prefix,film:Number(id.slice(0,2))-1};
  });
  const math=q.kind==='worked'||q.kind?.startsWith('calc');
  const prompt=q.prompt||q.q;
  const fallback={title:q.label||labels[q.film],prompt,why:q.e,film:q.film,prefix:'',good:q.solution||q.key};
  const context=steps||[fallback];
  return {context,math,title:fallback.title,values:values(prompt),seed:hash(q.q+q.key),formula:q.formula||
    (math?q.e.split(' = ')[0].split('. ').at(-1):''),solution:q.solution||(math?q.e.split(' = ').at(-1).replace(/\.$/,''):q.key)};
}

export function createScene(canvas,q){
 const board=storyboard(q);
 const c=canvas.getContext('2d',{alpha:false});
 const W=720,H=416,pi=Math.PI;
 const family='"Pretendard Variable",Pretendard,"Noto Sans KR",system-ui,sans-serif';
 const section=['구조·상품','투자·계산','판매·윤리'][q.s];
 let last=-1,lastKey='',color,tint,pale,time=0,wave=0,phase=0,seed=0;
 canvas.width=1080;canvas.height=624;
 function use(x,y,scale,angle,f){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);f();c.restore();
 }
 function box(x,y,w,h,r,fill,stroke,width=2){
  c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
 }
 function circle(x,y,r,fill,stroke,width=2){
  c.beginPath();c.arc(x,y,Math.max(r,0),0,2*pi);if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
 }
 function path(points,fill,stroke,width=3){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
 }
 const line=(pts,col=dark,w=4)=>path(pts,null,col,w);
 function font(size,bold=800){c.font=bold+' '+size+'px '+family;}
 function txt(str,x,y,size=24,fill=dark,align='center',max=650,bold=800){
  font(size,bold);c.fillStyle=fill;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y,max);
 }
 function lines(str,width,size){
  font(size);const out=[];let word='';
  for(const s of clean(str).split(' ')){
   const trial=word?word+' '+s:s;
   if(word&&c.measureText(trial).width>width){out.push(word);word=s;}else word=trial;
  }
  if(word)out.push(word);return out;
 }
 function copy(str,x,y,w,h,size=30,ink=dark,align='left'){
  let rows;
  do{rows=lines(str,w,size);if(rows.length*size*1.32<=h||size<=19)break;size--;}while(size>0);
  const step=Math.min(size*1.33,h/rows.length);
  rows.forEach((r,i)=>txt(r,x,y+(i-(rows.length-1)/2)*step,size,ink,align,w));
 }
 function check(x,y,s=1,ink=color){
  use(x,y,s,0,()=>line([[-15,0],[-4,11],[17,-13]],ink,7));
 }
 function coin(x,y,s=1,letter='₩'){
  use(x,y,s,.06*wave,()=>{
   circle(0,4,27,'#dd8632');circle(0,0,27,sun,'#ffda86',3);circle(0,0,21,'','#e59826',2);
   txt(letter,0,1,28,'#87420a');
  });
 }
 function shield(x,y,s){
  use(x,y,s,0,()=>{
   path([[0,-64],[58,-42],[53,9],[42,33],[26,49],[0,66],[-26,49],[-42,33],[-53,9],[-58,-42]],color,dark,4);
   path([[0,-53],[46,-34],[42,10],[30,33],[0,54]],'#ffffff32');
   check(0,1,1.7+.09*wave,white);
  });
 }
 function card(x,y,s=1,heading='약관'){
  use(x,y,s,0,()=>{
   box(-64,-83,128,166,12,white,dark,4);box(-46,-63,60,22,5,tint);
   txt(heading,-16,-51,17,color,'center',54);
   for(let i=0;i<4;i++)box(-45,-27+i*20,[87,72,88,58][i],6,3,i===1?color:'#b4c8dc');
   box(-42,52,36+wave*8,5,2,color);circle(33,51,17,white,red,4);check(33,51,.55,red);
  });
 }
 function person(x,y,s,hair,jacket,flip=1){
  use(x,y,s,0,()=>{
   c.scale(flip,1);
   const skin='#f9bc8a',hairInk='#25344e';
   if(hair)box(-45,-87,90,106,35,hairInk);
   path([[-54,63],[-49,17],[-29,-2],[30,-2],[49,16],[54,63]],jacket,dark,3);
   path([[-21,-4],[0,36],[21,-4]],white);
   if(!hair)path([[0,1],[9,11],[6,18],[10,36],[0,46],[-10,36],[-6,18],[-9,11]],'#ff967c');
   box(-10,-17,20,22,8,skin);
   use(0,-44,1,.034*wave,()=>{
    circle(-37,1,8,skin);circle(37,1,8,skin);
    box(-37,-39,74,76,31,skin,dark,2);
    path([[-39,-4],[-39,-29],[-26,-45],[-9,-49],[16,-45],[38,-31],[40,-5],[18,-22],[5,-34],[-8,-22]],hairInk);
    for(const k of [-1,1]){
     line([[k*15-5,-9],[k*15+4,-10]],hairInk,2.8);
     if((time+seed%3)%3.75<.14)line([[k*15-3,0],[k*15+4,0]],hairInk,3);else circle(k*15,0,3.4,hairInk);
     circle(k*24,10,4,'#f09b76');
    }
    line([[-7,15],[0,18+Math.sin(time*7)],[7,14]],'#a24e3f',3);
   });
   if(hair)path([[-29,6],[-6,27],[-21,31],[-7,45]],'#ffffff35');
  });
 }
 function date(x,y,s){
  use(x,y,s,0,()=>{
   box(-91,-68,182,150,17,white,dark,4);box(-91,-68,182,38,12,color);
   for(const k of [-1,1])line([[k*58,-82],[k*58,-53]],dark,10);
   for(let i=0;i<15;i++){
    const px=-63+32*(i%5),py=-6+31*Math.floor(i/5);
    if((seed+Math.floor(time*.8))%15===i){circle(px,py,15,sun);check(px,py,.53,dark);}
    else box(px-9,py-8,18,16,4,i%5===4?'#ffcab6':tint);
   }
  });
 }
 function tower(x,y,h,ink,mark){
  box(x-30,y-h,60,h,8,ink);
  if(mark)txt(mark,x,y-h-20,21,dark,'center',68);
 }
 function letter(x,y,label,ink=dark){
  font(20);const w=Math.min(158,Math.ceil(c.measureText(label).width)+25);
  box(x-w/2,y-18,w,36,14,white,ink,2);txt(label,x,y+1,20,ink,'center',w-14);
 }
 function art(key,unit){
  const a=wave*5,b=Math.cos(phase)*7,v=seed%3;
  switch(key){
   case 'vault':
    box(-116,-71,232,154,22,dark);box(-105,-60,210,126,15,white);
    for(const k of [-1,1]){
     box(k*51-44,-48,88,102,9,k===1?tint:'#deebff');
     for(let i=0;i<3;i++)box(k*51-27,27-13*i+Math.min(0,a*k),54,12,6,sun,'#d3891e');
    }
    line([[0,-52],[0,59]],dark,5);
    coin(50,-45+a,1.05);letter(-55,76,'일반');letter(55,76,'특별',color);break;
   case 'shield':
    for(let i=0;i<6;i++){
     const x=-115+i*41,y=-111+((time*94+i*38)%121);
     line([[x,y],[x-6,y+13]],'#75b3d9',4);
    }
    coin(-14,52+b,.94);shield(16,-13+a,1.21);
    for(const k of [-1,1])line([[k*75,14],[k*103,0+a],[k*118,18+b]],color,4);
    break;
   case 'protect':
    use(-36,-6,1,-.13,()=>card(0,0,1.04,'보증'));
    shield(48,5+a,.96);line([[-105,87],[103,87]],color,6);break;
   case 'date':
    date(-7,0,1.08);circle(75,49,47,white,dark,4);
    line([[75,21],[75,49],[75+22*Math.cos(phase),49+22*Math.sin(phase)]],color,6);
    circle(75,49,5,sun);break;
   case 'fee':
    use(-16,0,1,-.12,()=>{
     box(-98,-80,148,182,22,color,dark,4);box(-82,-64,116,49,10,white);
     txt('−',-49,-39,30,red);txt('₩',4,-39,30,dark);
     for(let i=0;i<9;i++)box(-81+i%3*42,2+Math.floor(i/3)*30,33,22,6,i===8?sun:white);
    });
    coin(65,14+a,1.31);circle(81,-54+b,28,red);line([[68,-54+b],[94,-54+b]],white,7);break;
   case 'wallet':
    for(let i=0;i<3;i++)use(-43+i*42,-40+Math.sin(phase+i)*9,.94,(i-1)*.22,()=>{
     box(-33,-55,66,110,8,i===1?white:tint,dark,3);circle(0,-16,17,color);txt('₩',0,-15,20,white);
    });
    box(-102,-20,199,108,17,color,dark,4);box(22,5,87,52,14,white,dark,4);circle(44,30,7,sun);
    coin(78,-47+a,1.08);break;
   case 'family':
    use(0,-24,1,0,()=>{line([[0,-79],[0,-3]],dark,5);c.beginPath();c.arc(0,-16,99,pi,2*pi);c.fillStyle=color;c.fill();});
    person(-62,29,.82,false,'#4261ac');person(63,29,.82,true,'#e97561',-1);
    person(0,63,.61,false,sun);circle(92,-65+b,24,white);check(92,-65+b,.76);break;
   case 'allocation':case 'portfolio':{
    const p=key==='portfolio'?[.23,.27,.21,.29]:[.27,.42,.31];
    let angle=-pi/2+.06*wave;
    p.forEach((x,i)=>{
     const gap=.033,off=4+3*Math.sin(phase+i);
     const ang=angle+x*pi;
     c.beginPath();c.arc(off*Math.cos(ang),off*Math.sin(ang),73,angle+gap,angle+2*pi*x-gap);
     c.lineCap='butt';c.lineWidth=41;c.strokeStyle=[color,sun,'#42bfae','#7297e0'][i];c.stroke();c.lineCap='round';
     angle+=2*pi*x;
    });
    if(key==='portfolio'){for(let i=-1;i<2;i++)tower(i*23,20,26+10*i+wave*5,[color,sun,'#1788a6'][i+1]);}
    else coin(0,0,.92);
    break;
   }
   case 'curve':{
    box(-118,-80,236,164,19,white,dark,4);
    for(let i=-1;i<=1;i++)line([[-97,i*36],[97,i*36]],'#dae6f4',2);
    const pts=[[-96,29],[-58,4],[-24,16],[16,-27],[53,-8],[96,-50]];
    if(/하락|손실|낙폭/.test(unit.prompt))for(const a of pts)a[1]*=-1;
    const n=(time*.72+v)%4.9,j=Math.floor(n);
    const dot=pts[j].map((x,i)=>x+(pts[j+1][i]-x)*(n-j));
    line(pts,tint,7);line([...pts.slice(0,j+1),dot],color,7);circle(...dot,10,sun,color,4);
    coin(87,64+a,1);break;
   }
   case 'balance':
    path([[0,-44],[-29,79],[29,79]],color,dark,4);box(-72,72,144,15,7,dark);
    use(0,-32,1,.18*wave,()=>{
     line([[-105,0],[105,0]],dark,7);circle(0,0,11,sun,dark,4);
     for(const k of [-1,1]){
      line([[k*79-34,57],[k*79,0],[k*79+34,57]],dark,3);
      box(k*79-39,54,78,16,7,color);letter(k*79,36,k===1?'가격':'금리');
     }
    });break;
   case 'exchange':
    circle(0,0,80,'#a8deff',color,5);
    for(const angle of [0,pi/2])use(0,0,1,angle,()=>{
      c.beginPath();c.ellipse(0,0,37+wave*4,79,0,0,2*pi);c.strokeStyle=color;c.lineWidth=3;c.stroke();
    });
    coin(-75,30+b,1.23,'$');coin(73,-32+a,1.23);
    line([[-90,-52],[-64,-81],[-32,-89]],dark,5);line([[-47,-99],[-32,-89],[-42,-74]],dark,5);break;
   case 'basket':
    for(let i=-1;i<=1;i++)circle(i*47,-11+Math.sin(i+phase)*6,29,[red,'#61bf6d',sun][i+1]);
    path([[-97,-7],[97,-7],[72,69],[-72,69]],color,dark,4);
    for(let k=-2;k<=2;k++)line([[k*31,9],[k*27,50]],tint,8);
    line([[-68,-6],[-31,-65]],dark,8);line([[68,-6],[31,-65]],dark,8);
    coin(85,-57+a,1.05);break;
   case 'agent':
    line([[-46,-106],[0,-45],[46,-106]],color,10);
    use(0,0,1,.05*wave,()=>{
     box(-113,-67,226,150,20,white,dark,4);box(-35,-76,70,21,8,color);
     box(-95,-37,89,99,10,tint);person(-49,22,.55,false,color);
     for(let i=0;i<3;i++)box(11,-33+18*i,73-10*i,7,4,i?dark:color);
     circle(64,43,29,color);check(64,43,.94,white);
    });break;
   case 'phone':
    use(-22,0,1,-.14,()=>{
      box(-55,-95,110,190,18,dark);box(-47,-85,94,170,11,white);box(-18,-81,36,8,4,dark);
      for(let i=0;i<4;i++)box(-37,-57+24*i,73-i*7,14,6,i===1?color:tint);
      circle(0,56,16,color);check(0,56,.54,white);
    });box(17,-59+a,99,62,19,color);for(let i=0;i<3;i++)circle(43+23*i,-28+a,5,white);break;
   case 'paper':
    use(-17,0,1,-.13,()=>card(0,0,1.11,'확인'));
    use(65,-8+b,1,.53,()=>{
     box(-11,-68,22,118,6,color,dark,3);
     path([[-11,46],[11,46],[0,77]],sun,dark,3);line([[-10,-51],[10,-51]],white,5);
    });break;
   case 'gauge':{
    for(let i=0;i<3;i++){
     c.beginPath();c.arc(0,30,87,pi+i*pi/3+.03,pi+(i+1)*pi/3-.03);
     c.strokeStyle=[color,sun,red][i];c.lineWidth=22;c.lineCap='butt';c.stroke();
    }
    c.lineCap='round';use(0,30,1,wave*.63,()=>line([[0,0],[0,-68]],dark,8));circle(0,30,14,white,dark,5);
    letter(0,83,'위험 점검',color);break;
   }
   default:
    person(-64,28,.94,false,'#3d609b');person(65,28,.94,true,'#de7562',-1);
    box(-51,-104+a,102,60,22,white,color,4);
    path([[8,-47+a],[28,-31+a],[31,-49+a]],white,color,3);
    for(let i=0;i<3;i++)circle(-22+22*i,-74+Math.sin(phase+i)*5,6,color);
    box(-116,79,232,17,8,'#d19363');
  }
 }

 function render(stage,t,index,elapsed,percent){
  const pos=board.context.length===1?0:stage===1?index+1:stage===3?index:0;
  const unit=board.context[pos]||board.context[0];
  const key=stage+'-'+pos;
  if(key===lastKey && Math.abs(t-last)<.038)return;
  last=t;lastKey=key;
  time=t;
  seed=board.seed;
  phase=t*2.1+seed%7;wave=Math.sin(phase);
  const lens=selectors.find(([re])=>re.test(unit.title))?.[1]||
      selectors.find(([re])=>re.test(unit.prompt))?.[1]||assets[unit.film];
  [color,tint,pale]=swatches[(unit.film+stage+pos+(seed%6))%6];
  const entering=.93+.07*smooth(elapsed*2);
  c.setTransform(1.5,0,0,1.5,0,0);
  c.lineJoin='round';c.lineCap='round';
  const g=c.createLinearGradient(0,0,720,435);g.addColorStop(0,pale);g.addColorStop(1,white);
  c.fillStyle=g;c.fillRect(0,0,W,H);
  const right=(seed%2===0)!==(stage===1);
  const ax=right?550:165,textX=right?30:312;
  c.save();c.globalAlpha=.45;circle(ax,224,142+wave*3,tint);circle(ax+108,137,29,tint);c.restore();
  for(let i=0;i<4;i++)circle(ax+122*Math.cos(phase*.12+i*1.57),217+119*Math.sin(phase*.12+i*1.57),i%2?4:7,i%2?color:sun);
  const heads=['문제','비교','정답','풀이'];
  box(24,20,102,44,18,color);txt(heads[stage],75,43,24,white);
  const summary=board.context.map(u=>u.title).join(' · ');
  txt(summary,141,43,26,dark,'left',430);
  txt(section,691,43,22,color,'right',111);
  const multiple=board.context.length>1;
  const flag=unit.flag;
  const number=board.values;
  function plate(){
   c.save();c.shadowColor='#0e335211';c.shadowBlur=16;c.shadowOffsetY=7;
   box(textX,91,376,260,26,white);c.restore();
  }
  if(stage===2){
   const ok=q.o.length!==2||q.a===0,ink=ok?color:red;
   use(ax,218,entering*(.8+.2*smooth(elapsed*3)),.06*wave,()=>{
    circle(0,0,102,white,ink,10);circle(0,0,86,'',ink,3);
    txt(q.o.length===2?q.key:(q.a+1)+'번',0,6,78,ink);
   });
   plate();txt('정답 확인',textX+25,130,23,ink,'left');
   const phrase=q.o.length===2?(q.a===0?'맞는 판단입니다':'틀린 판단입니다'):q.key;
   copy(phrase,textX+25,213,327,116,34);
   const opts=q.o.length;
   for(let i=0;i<opts;i++){
     const x=textX+64+i*(249/(opts-1));
     box(x-32,288,64,44,18,i===q.a?ink:pale);txt(opts===2?q.o[i]:String(i+1),x,311,24,i===q.a?white:dark);
   }
  }else if(board.math&&(stage===1||stage===3)){
   box(26,88,668,264,28,white,'#e3ebf5');
   const count=Math.min(4,number.length);
   if(count&&stage===1){
    const w=622/count;
    for(let i=0;i<count;i++){
     const x=49+i*w,y=121+17*(1-smooth((elapsed-i*.15)*2));
     box(x,y,w-9,58,15,i===Math.floor(time*1.4)%count?color:pale);
     txt(number[i],x+w/2-5,y+31,25,i===Math.floor(time*1.4)%count?white:dark,'center',w-18);
    }
   }else txt(board.title,360,141,27,color);
   copy(board.formula,360,221,607,74,36,dark,'center');
   if(stage===3){
    box(56,268,608,64,19,color);txt('=  '+board.solution,360,302,37,white,'center',574);
   }else{line([[97,293],[623,293]],tint,8);circle(97+526*clamp(percent),293,11,color);}
  }else{
   use(ax,219+wave*3,entering,0,()=>art(lens,unit));
   plate();
   const cap=(unit.prefix||'')+(stage===3?(flag==null?'핵심 풀이':flag?'적절한 답변':'바로잡기'):
     multiple?unit.title:stage===1?'확인할 조건':unit.title);
   txt(cap,textX+21,130,24,stage===3&&flag===false?red:color,'left',333);
   let content=unit.prompt;
   if(stage===3)content=q.story?unit.good:(q.o.length===2?unit.why:unit.good);
   else if(stage===1&&!multiple){
     if(q.kind==='judge')content='제시한 답변\n'+(flag?unit.good:unit.wrong);
     else if(q.kind==='solo')content=q.o.map((o,i)=>(i+1)+'  '+o).join('\n');
     else content=unit.why;
   }
   if(stage===1&&q.kind==='solo'){
     q.o.forEach((v,i)=>{
      const y=177+i*45;
      box(textX+16,y-18,344,39,12,i===Math.floor(time)%4?pale:'#f6f9fc');
      txt((i+1)+'   '+v,textX+29,y+1,22,dark,'left',319);
     });
   }else if(multiple&&stage<2&&flag!=null){
     copy(unit.prompt,textX+22,206,329,106,27);
     box(textX+16,267,344,68,15,pale);
     copy('〈'+(flag?unit.good:unit.wrong)+'〉',textX+188,300,327,58,24,dark,'center');
   }else{
     const short=content.length>114?content.slice(0,109)+'…':content;
     copy(short,textX+23,stage===3?213:235,330,stage===3?116:173,stage===3?31:27);
     if(stage===3){check(textX+46,304,1,color);txt('핵심 정리',textX+83,305,24,color,'left');}
   }
  }
  if(multiple){
   const size=655/board.context.length;
   board.context.forEach((v,i)=>{
    const x=32+i*size;
    box(x,369,size-9,32,12,i===pos?color:tint);
    txt(v.prefix+v.title,x+(size-9)/2,386,20,i===pos?white:dark,'center',size-28);
   });
  }else{
   box(29,382,662,8,4,tint);box(29,382,Math.max(8,662*clamp(percent)),8,4,color);
  }
  canvas.dataset.scene=String(stage);
  canvas.dataset.position=String(t);
  canvas.dataset.art=lens;
  canvas.setAttribute('aria-label',section+' · '+unit.title+' · '+heads[stage]+' · '+(stage===3?unit.why:stage===2?q.key:unit.prompt));
 }
 return {render,board};
}
