// Rebuild the 16 original motion boards with Node, @napi-rs/canvas, Noto Sans CJK and FFmpeg.
// No existing illustrations, video, recordings, or outside network inputs.
'use strict';
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist/variable-v1');
const family=['Noto Sans CJK KR','Noto Sans CJK JP'].find(f=>GlobalFonts.families.some(x=>x.family===f));
if(!family)throw Error('Install Noto Sans CJK');
mkdirSync(root,{recursive:true});
const canvas=createCanvas(800,450), g=canvas.getContext('2d');
const ink='#102954',sub='#516781',mint='#008875',blue='#3156CD',red='#C54248',gold='#F4BB51',white='#FFF';
const topics=['두 계정의 경계','보증과 투자 손실','보증의 기준선','보증의 대상','보험료가 나뉘는 곳','적립금의 흐름','목적에 맞는 상품','투자 비중 조정','복리의 함정','금리와 채권 가격','같은 돈의 다른 가치','위험을 나누는 법','모집 전 확인','고객에게 맞는 권유','빠짐없는 설명','두 기한 중 이른 날'];
function box(x,y,w,h,c=white,r=20){
 g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function line(points,c=ink,w=5){
 g.lineWidth=w;g.strokeStyle=c;g.lineJoin=g.lineCap='round';g.beginPath();
 for(const [x,y] of points)g.lineTo(x,y);g.stroke();
}
function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()}
function text(v,x,y,size=27,c=ink,align='center',max=720){
 g.font='bold '+size+'px "'+family+'"';g.textBaseline='middle';g.fillStyle=c;g.textAlign=align;g.fillText(v,x,y,max);
}
function draw(i,t){
 let accent=i<7?mint:i<12?blue:'#7643C2';
 const fade=(a,b=1.35)=>Math.min(1,Math.max(0,(t-a)/b));
 const rise=(a,b)=>1-(1-fade(a,b))**3;
 function appear(a,fn){const p=rise(a,.85);if(!p)return;g.save();g.globalAlpha=p;g.translate(0,(1-p)*22);fn();g.restore()}
 function label(x,y,w,title,c=accent){box(x-w/2,y-27,w,54,c,18);text(title,x,y-2,25,white,'center',w-18)}
 function tick(x,y,a,color=mint){
  dot(x,y,23,'#CEFAE7');
  const p=rise(a);
  if(p)line([[x-11,y],[x-3,y+8],[x-3+15*p,y+8-18*p]],color,5);
 }
 function coin(x,y){dot(x,y,24,'#E89425');dot(x,y-3,23,gold);dot(x,y-3,17,'#FFE19B');text('₩',x,y-3,20,'#935E15')}
 function arrow(x,y,u,v,c=accent){
  line([[x,y],[u,v]],c,6);const a=Math.atan2(v-y,u-x);
  for(const d of [-.7,.7])line([[u,v],[u-15*Math.cos(a+d),v-15*Math.sin(a+d)]],c,6);
 }
 function chart(points,a,c=blue){
  let p=fade(a,3.5)*(points.length-1),k=Math.floor(p),end=points[k];
  if(k<points.length-1)end=end.map((v,n)=>v+(p-k)*(points[k+1][n]-v));
  line([...points.slice(0,k+1),end],c,8);dot(...end,12,white);dot(...end,8,c);
 }
 function badge(x,y,s,c=accent){dot(x,y,44,c);text(s,x,y-2,29,white)}
 function bars(data){
  data.forEach(([name,value,h,c],j)=>{
   const x=171+j*229,H=rise(.35+1.65*j)*h;
   text(name,x,381,25,sub);
   if(H>0)box(x-72,340-H,144,H,c,12);
   appear(.7+j*1.65,()=>text(value,x,308-H,31,c));
  });
 }
 const gradient=g.createLinearGradient(0,0,800,450);gradient.addColorStop(0,'#F6FAFF');gradient.addColorStop(1,i<7?'#C6F2E5':i<12?'#D7E8FF':'#EBE0FF');
 box(0,0,800,450,gradient,0);box(26,96,748,330,white,32);
 box(40,26,89,46,accent,15);text('예시',84,47,25,white);
 text(topics[i],151,46,33,ink,'left');text('변액보험',752,48,23,accent,'right');
 switch(i){
 case 0:
   label(400,149,236,'보험료');
   [0,1].forEach(j=>{
    let x=222+j*356,c=j?mint:blue;arrow(400+(j?75:-75),192,x,252,c);
    appear(.45+j,()=>{box(x-153,272,306,118,j?'#DEFAF2':'#E5EFFF');text(j?'특별계정':'일반계정',x,306,30,c);text(j?'펀드 운용 실적':'일반 자산 관리',x,354,24,sub)});
    if(t>2){let k=((t-2)/2)%1;coin(400+(j?1:-1)*(75+103*k),192+60*k)}
   });break;
 case 1:
   line([[400,144],[400,370]],'#DFE8F3',3);
   chart([[88,217],[145,180],[216,241],[272,216],[345,278]],.2,red);
   text('실적배당 부분',218,321);text('운용 손실은 계약자 부담',218,367,23,red);
   appear(1.4,()=>{line([[584,281],[523,246],[510,173],[584,147],[658,173],[645,246],[584,281]],mint,12);tick(584,209,2.4);
    text('약관상 최저보증',583,321);text('보호 요건과 한도 확인',583,367,23,mint)});break;
 case 2:
   text('실적에 따른 금액',208,147,24,blue);
   chart([[100,211],[213,183],[333,233],[445,204],[561,294],[690,325]],.3);
   g.setLineDash([12,12]);line([[92,255],[702,255]],mint,4);g.setLineDash([]);
   text('약정한 하한',171,292,23,mint);
   appear(4,()=>{arrow(690,318,690,257,mint);label(550,368,280,'보증 요건 충족 시')});break;
 case 3:
   ['사망보험금','지정일 적립금','연금액','약정 인출액'].forEach((name,j)=>{
    const x=64+j%2*349,y=131+Math.floor(j/2)*140;
    appear(j*1.15,()=>{box(x,y,320,116,j%2?'#E9F0FF':'#DDF9F1');text(['GMDB','GMAB','GMIB','GMWB'][j],x+160,y+34,30,j%2?blue:mint);text(name,x+160,y+78,25)});
   });break;
 case 4:
   text('납입보험료 100만 원',400,154,31);
   box(80,210,640,75,'#EEF1F6');
   const pos=rise(.8,2.5);if(pos){box(80,210,pos*576,75,mint,14);box(80+pos*576,210,64*pos,75,gold,12)}
   appear(2.1,()=>{text('펀드 투입 90만 원',345,245,29,white);line([[691,293],[691,332],[620,332]],'#B37813',4);text('비용 등 10만 원',500,330,24,'#92581A')});break;
 case 5:
   bars([['처음','320만 원',149,blue],['추가납입 후','400만 원',190,mint],['중도인출 후','350만 원',167,'#6755BC']]);break;
 case 6:
   ['변액종신','변액연금','유니버설'].forEach((v,j)=>{let x=170+j*230;
    appear(.3+j*1.2,()=>{badge(x,202,['終','年','±'][j],[blue,mint,'#7651BF'][j]);text(v,x,290,29);text(['사망보장','노후 소득','유연한 납입'][j],x,348,24,sub)});
   });break;
 case 7:
   {let p=.7-.2*rise(1.5,3);
   g.lineWidth=39;g.beginPath();g.arc(235,259,104,0,2*Math.PI);g.strokeStyle='#71D8BE';g.stroke();
   g.beginPath();g.arc(235,259,104,-Math.PI/2,-Math.PI/2+Math.PI*2*p);g.strokeStyle=blue;g.lineCap='butt';g.stroke();
   text('목표 50:50',235,257,25);
   text('주식  '+Math.round(p*100)+'%',536,212,36,blue);text('채권  '+Math.round((1-p)*100)+'%',536,290,36,mint);
   }break;
 case 8:
   bars([['시작','100',160,sub],['10% 상승','110',176,blue],['10% 하락','99',158,red]]);
   break;
 case 9:
   text('금리',208,145,26,blue);text('기존 고정금리 채권',577,145,26,red);
   {let u=rise(.7,3.5);arrow(215,343,215,301-113*u,blue);arrow(580,194,580,231+113*u,red);
    appear(3,()=>{text('상승',212,380,25,blue);text('가격 하락',580,380,25,red)})}break;
 case 10:
   coin(118,181);text('1,000달러',278,180,33);
   appear(.9,()=>{arrow(391,180,460,180);label(596,180,209,'원화 환산')});
   appear(1.7,()=>{text('달러당 1,300원',245,289,26,sub);text('130만 원',556,289,32,blue)});
   appear(3.6,()=>{text('달러당 1,400원',245,366,26,sub);text('140만 원',556,366,32,mint)});break;
 case 11:
   for(let k=0;k<12;k++){
    const p=rise(.3+k*.17,2.1),j=k%3,dx=j*239+161,dy=177+44*Math.floor(k/3);
    dot(400*(1-p)+p*dx,(224+k*5)*(1-p)+p*dy,18,[blue,mint,'#9C61D5'][j]);
   }
   appear(3,()=>['주식','채권','현금성 자산'].forEach((v,j)=>text(v,161+j*239,371,26)));break;
 case 12:
   box(98,144,604,226,'#F3EDFF',24);dot(228,216,37,accent);box(167,267,122,53,accent,23);
   appear(.7,()=>{text('모집 등록 상태',493,213,29);tick(636,213,.9)});
   appear(2.3,()=>{text('변액 판매자격',493,299,29);tick(636,299,2.6)});break;
 case 13:
   ['가입 목적','재산 상황','위험 감수'].forEach((v,j)=>{
    let y=168+90*j;text(v,183,y,27,ink);
    const x=317+310*rise(.3+j*.9)*(j===0?.7:j===1?.44:.2);
    line([[317,y],[625,y]],'#E0E4F0',17);line([[317,y],[x,y]],accent,17);dot(x,y,17,accent);if(t>1+j*1.2)tick(692,y,1+j*1.2);
   });break;
 case 14:
   ['손실 가능성','비용과 환급금','보증의 한계'].forEach((v,j)=>{let x=174+225*j;
    appear(.2+j,()=>{box(x-98,153,196,179,'#F4F0FF',23);text(v,x,198,24);tick(x,271,1+j)})});
   appear(3.5,()=>text('고객이 이해했는지 확인',400,377,28,accent));break;
 case 15:
   text('일반적인 보장성 상품 · 특례 제외',400,144,24,sub);
   line([[116,257],[694,257]],'#DADCEB',9);
   [311,571].forEach((x,j)=>{appear(.3+j*1.6,()=>{
    dot(x,257,17,j?sub:accent);text(['증권 수령 + 15일','청약 + 30일'][j],x,206,23,ink);text(['5월 20일','5월 27일'][j],x,301,25,j?sub:accent)})});
   appear(3.4,()=>label(310,364,215,'먼저 오는 날'));break;
 }
}
async function main(){
 for(let i=0;i<topics.length;i++){
  const dest=path.join(root,String(i+1).padStart(2,'0')+'.mp4');
  const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-s','800x450','-r','15','-pix_fmt','rgba','-i','-','-an','-c:v','libx264','-threads','2','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',dest],{stdio:['pipe','ignore','inherit']});
  const done=once(ff,'close');
  for(let k=0;k<120;k++){
    draw(i,k/15);
    if(!ff.stdin.write(canvas.data()))await once(ff.stdin,'drain');
  }
  ff.stdin.end();
  if((await done)[0])throw Error('encode '+dest);
  console.log(dest,topics[i]);
 }
}
main().catch(err=>{console.error(err);process.exitCode=1});
