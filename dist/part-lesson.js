import {guide,examples,cases,practice,topic,check,proof} from './part-voice.js?v=20261221b';
import {createVoices} from './part-audio.js?v=20261219c';
// 파트별 공략 해석 영상. 같은 장면 목록에서 도표, 한국어 해설, 탐색 시간을 만든다.
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=v=>Math.min(1,Math.max(0,v));
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const mark=v=>esc(v).replace(/(\d[\d,]*(?:\.\d+)?(?:%|‰|만 원|억 원|원|명|일|년|회|배|개월|세)|옳지 않은|잘못|틀린|아닌|가장 적절한|맞지 않는|옳은 것|이상|미만|초과)/g,'<mark>$1</mark>');
const outline='#21204f';
const p=(d,c,l=outline,w=3)=>`<path d="${d}" fill="${c}" stroke="${l}" stroke-width="${w}"/>`;
const arc=(d,c,w=3)=>p(d,'none',c,w);
const circ=(x,y,r,f,l='none',w=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${l}" stroke-width="${w}"/>`;
const rect=(x,y,w,h,r,f,l=outline)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${l}" stroke-width="3"/>`;
const g=(t,body,cl='')=>`<g transform="${t}" class="${cl}">${body}</g>`;
const paper=rect(-34,-39,68,83,9,'#f5fbff')+rect(-16,-44,32,12,4,'#ffa82d')+
  arc('M-21-17h34m-34 11h43M-21 6h29M-21 18h36','#667aea',5)+arc('M-17 29l7 5L9 20','#00ab8f',5);
const coin=circ(0,0,23,'#ff9825',outline)+circ(0,-2,19,'#ffd75f','#fff19a')+
  arc('M-12-10l6 18 6-15 6 15 6-18M-14-2h28','#b86608',3.5);
const cash=rect(-50,-25,100,56,8,'#10b291')+rect(-50,-32,100,56,8,'#67f2b4')+rect(-41,-25,82,42,5,'#06b69e','white')+
  g('translate(0 -3) scale(.78)',coin)+circ(-30,-4,3,'#fff')+circ(30,-4,3,'#fff');
const fire=p('M-13 19Q-36 6-17-22Q-15-10-9-9Q-4-20-6-35Q5-32 11-12L17-20Q34 9 13 19Q0 24-13 19Z','#ff442e')+
  p('M-9 17Q-20 6-7-4L-6 4 4-14Q20 9 9 17Q0 24-9 17Z','#ffdc49','none')+arc('M0 16q-4-4 2-9','#fff8d1',6);
const home=rect(-37,-4,74,46,4,'#ffeca3')+rect(19,-33,12,26,2,'#ff8044')+
  p('M-48-6 0-44 48-6 41 3 0-29-41 3Z','#ff5556')+rect(-26,7,19,17,3,'#6ad8ff')+rect(5,8,19,34,3,'#7f65df')+circ(10,25,2,'white');
const car=p('M-48 14V2Q-47-6-35-9L-24-27H17Q25-26 34-9L48-5Q54-4 54 14Q51 23 42 23H-39Q-48 23-48 14Z','#ff685c')+
  p('M-26-10-18-21H16L25-10Z','#a4f3ff')+arc('M0-21V-9',outline)+rect(39,0,14,9,4,'#fffa8d')+arc('M-9-2h8','#fff',4)+
  [-27,30].map(x=>circ(x,21,13,outline)+circ(x,21,6,'#b1e1ff')).join('');
const shield=p('M0-43 39-30Q41 19 0 43Q-40 22-39-30Z','#16d6db')+
  p('M0-32 29-22Q28 14 0 31Q-28 14-29-22Z','#3660d9','white')+arc('M-14-2-3 9 16-11','white',7);
const hospital=rect(-39,-27,78,67,5,'#beecff')+rect(-23,-41,46,81,4,'white')+arc('M-10-22H10M0-32V-12','#ff4563',8)+
  rect(-12,15,24,25,2,'#4aabed')+[-31,31].map(x=>arc(`M${x}-14v6m0 9v6m0 10v6`,'#266db9',6)).join('');
const heart=p('M0 37Q-65-6-35-31Q-17-46 0-24Q19-46 36-30Q62-5 0 37Z','#ff4873')+
  arc('M-33 0h17l6-14L0 12 9-8 16 0h16','white',5);
const scale=arc('M0 30V-33M-21 32H21M-36-23H36',outline,10)+arc('M0 30V-33M-21 32H21M-36-23H36','#ffc340',5)+
  [-31,31].map(x=>g(`translate(${x} 0)`,arc('M-17 6 0-23 17 6','#fff',3)+p('M-19 4H19Q0 32-19 4Z','#ffcc45'))).join('')+circ(0,-24,8,'#ffe771',outline);
const date=rect(-38,-32,76,68,9,'#fff')+rect(-38,-32,76,21,7,'#ff4464')+arc('M-20-40v14M20-40v14',outline,6)+
  [-21,0,21].map(x=>rect(x-6,-2,12,10,3,'#c7d9ff','none')+rect(x-6,15,12,10,3,x===0?'#ff6963':'#c7d9ff','none')).join('');
const chart=rect(-41,-35,82,75,8,'#fff')+
  [-23,0,23].map((x,i)=>rect(x-7,16-i*12,14,15+i*12,3,['#5666ed','#03c4bd','#ff8e38'][i],'none')).join('')+
  arc('M-29 2-10-12 1-6 23-24M9-24H23V-11','#6939cf',5);
const person=circ(0,-17,21,'#ffce92',outline)+p('M-23-17Q-25-44 0-40Q27-42 23-14L10-26Q2-17-23-17Z',outline)+
  p('M-30 38Q-30 4 0 5Q30 4 30 38Z','#5e88ff')+p('M-11 8H11L0 25Z','#fff','none')+arc('M0 12v14','#ff565f',6)+circ(-9,-14,2,outline)+circ(9,-14,2,outline);
const ship=p('M-49 4H49L31 28H-30Z','#ff7b48')+rect(-24,-15,48,18,2,'white')+rect(-14,-28,29,13,2,'#7fe0ff')+arc('M0-28V-40',outline,4)+arc('M-51 28q13 10 26 0t26 0t26 0t26 0','#68f4ff',6);
// One subject and one supporting object throughout a lesson. A payment, a
// comparison and an exclusion can share a topic without sharing a stock icon.
const glass=circ(-6,-8,25,'#acf7ff',outline)+circ(-6,-8,19,'#45bdff','#e3ffff')+
  arc('M-18-10q3-11 13-11','white',5)+arc('M12 11 31 33',outline,14)+arc('M13 13 30 31','#ffab29',8);
const calc=rect(-32,-42,64,84,10,'#4750ba')+rect(-24,-33,48,19,4,'#acffdf')+
  arc('M9-25h7m-7 5h7','#246391')+Array.from({length:9},(_,j)=>rect(-23+j%3*17,-6+Math.floor(j/3)*14,12,10,3,j%3===2?'#ffbb52':'#e7f4ff','none')).join('');
const gear=p('M-9-39H9L12-29 20-25 30-29 41-12 33-5 33 5 41 12 30 29 20 25 12 29 9 39H-9L-12 29-20 25-30 29-41 12-33 5-33-5-41-12-30-29-20-25-12-29Z','#87c4ff')+
  circ(0,0,25,'#617ccd','#f1fbff')+circ(0,0,13,'#303f8e',outline)+arc('M-19-27-14-30M19 27 14 30','#fff',4);
const safe=rect(-38,-35,76,74,11,'#6378c8')+rect(-32,-30,64,60,7,'#b8ddff')+
  circ(-4,0,20,'#3b529a',outline)+circ(-4,0,15,'#6074dc','#f4fcff')+arc('M-4-11V10M-14 0H6','white',5)+rect(22,-12,6,24,2,'#ffa735');
const suitcase=rect(-17,-42,34,27,6,'#363668')+rect(-10,-35,20,22,3,'#65daf8')+rect(-39,-24,78,59,11,'#ffae27')+
  arc('M-24-22V33M24-22V33','#c16034',6)+arc('M-22 37v4m44-4v4',outline,8)+g('rotate(-18)',rect(-16,-6,32,20,3,'white')+arc('M-8 2h16m-16 6h9','#5586ed'));
const envelope=rect(-43,-27,86,61,9,'#f3faff')+p('M-39 29 0-7 39 29','#8fbcff','#6194df')+p('M-41-22 0 12 41-22','#8addff')+
  circ(0,10,11,'#fc6059',outline)+arc('M-4 10l3 3 6-7','white',3);
const padlock=arc('M-20 1v-19a20 20 0 0 1 40 0V1',outline,15)+arc('M-20 1v-19a20 20 0 0 1 40 0V1','#d5eeff',9)+
  rect(-34,-8,68,49,10,'#ffb120')+arc('M-25 0H24','#fff297',5)+circ(0,14,8,outline)+arc('M0 19v9',outline,7);
const gift=rect(-37,-7,74,44,4,'#ff5269')+arc('M0-12Q-40-19-22-34Q-8-44 0-12Q12-48 26-33Q38-20 0-12','#ffdb52',9)+
  rect(-42,-15,84,17,4,'#ff8993')+rect(-8,-15,16,52,1,'#ffdc4d');
const bank=p('M-44-16 0-41 44-16V-8H-44Z','#d9f3ff')+circ(0,-22,6,'#ffad24',outline)+
  [-30,-10,10,30].map(x=>rect(x-6,-8,12,39,2,'#b7deff')).join('')+rect(-44,27,88,10,3,'#effcff');
const med=rect(-19,-34,38,19,5,'#7da7eb')+rect(-40,-24,80,59,11,'#ff5361')+arc('M-14 6h28M0-8v28','white',10)+arc('M-31-16h16','#ffbebe',4);
const pill=g('rotate(35)',rect(-21,-39,42,78,21,'#fff')+p('M-21 0v-18a21 21 0 1 1 42 0V0Z','#ff5577')+arc('M-11-14v-6q0-7 7-8','#ffd0d1',6));
const bed=rect(-42,0,84,24,5,'#fbfdff')+rect(-38,-14,26,14,6,'#d4dfff')+rect(-13,-17,55,35,7,'#47ceee')+
  arc('M-43-26v56m86-44v44M-43 20H43',outline,7)+arc('M6-3h15m-7-7v14','white',6);
const senior=person.replaceAll(outline+'\" stroke=\"'+outline,'#b9ccdf" stroke="'+outline).replace('#5e88ff','#3db68e')+
  circ(-9,-14,7,'none',outline,2)+circ(9,-14,7,'none',outline,2)+arc('M-2-14H2',outline,2);
const pie=circ(0,0,37,'#657dfb',outline)+p('M0 0V-37A37 37 0 1 1-37 0Z','#31ebbb')+p('M-4-4H-43A39 39 0 0 1-4-43Z','#ffbe32')+circ(0,0,14,'#eefbff',outline);
const parcel=p('M0-42 40-24 40 20 0 41-40 20-40-24Z','#ffb048')+p('M0-2 40-24 40 20 0 41Z','#e47539')+p('M0-42 40-24 0-2-40-24Z','#ffe694')+p('M-24-33-14-37 26-17 26 1 15 7 15-12Z','#fff7d4')+arc('M-30 8l13 6','#ffebac',6);
const store=rect(-38,-21,76,58,5,'#ffeaca')+rect(-30,4,31,21,2,'#76cfff')+rect(10,3,19,34,2,'#5593ff')+
  Array.from({length:5},(_,i)=>g(`translate(${-36+18*i} -9)`,p('M-9-19 H9V1a9 9 0 0 1-18 0Z',i%2?'#fff':'#ff6572'))).join('');
const ok=circ(0,0,29,'#11c897','#fff',4)+arc('M-13 0l9 10 19-21','#fff',7);
const warning=p('M-6-29Q0-38 6-29L33 18Q37 26 27 27H-27Q-37 26-33 18Z','#ffcd35','white',4)+arc('M0-11V5',outline,6)+circ(0,15,3.4,outline);
const crash=car.replace('34-9L48-5Q54-4 54 14Q51 23 42 23','31-8L45-12 35-1 47 2 41 10 49 17 36 23').replace(rect(39,0,14,9,4,'#fffa8d'),arc('M29-5l-6 7 10 4-6 8',outline,3))+
  arc('M48-20l4-9M54-11l12-6M55-1l10 1','#ffe56c',5);
const house=home+arc('M-17 7v17M-25 15h17','#fff',2)+arc('M-37-5 0-34 38-4','#ffbc90',3)+rect(-43,38,86,6,2,'#9f74ce');
const pictures={
  breeze:arc('M-42-20H4a13 13 0 1 0-13-13M-36-1h66a10 10 0 1 0-10-10M-46 17H5a12 12 0 1 1-12 12','#dafaff',7),
  blast:p('M-5-47 6-21 33-38 22-9 51-4 19 10 28 39 2 25-18 44-19 17-45 21-25-2-44-26-14-17Z','#ffae3b')+circ(0,0,15,'#fff5af'),
  crack:rect(-36,-37,72,74,10,'#f6dcad')+arc('M-3-36-12-12 6-2-4 13 6 37M6-2 20-15 36-14',outline,5),
  house,car,shield,heart,scale,chart,person,ship,date,paper,cash,hospital,glass,calc,gear,safe,suitcase,envelope,padlock,gift,bank,med,pill,bed,senior,pie,parcel,store,ok,warning,crash,
  fire:house+g('translate(33 19) scale(.98)',g('',fire,'pl-fire')),
  factory:store+g('translate(25 10) scale(.68)',gear),
  family:g('translate(-17 0) scale(.92)',senior)+g('translate(17 4) scale(.84)',person),
  clock:circ(0,0,37,'white',outline)+circ(0,0,31,'#e1f5ff','#5e93ef')+arc('M0-19V0L14 9',outline,5)+circ(0,0,5,'#ff7365')};
// Exact titles override ambiguous fragments such as '보상해요', '불이행' and '법' in '방법'.
const subjects = new Map();
function assign(id,titles){for(const name of titles.split('|'))subjects.set(name,id);}
assign('factory','시가와 감가상각|잔존가치 차감|잔존물제거비용|기업휴지 보상');
assign('house','손해보상의 구조|손해보상의 원칙|재물보험료 산출|일부보험 비례보상|초과보험과 실손보상|재물과 배상책임|보증 및 재물보험|손해보험');
assign('fire','화재보험|화재보험의 손해|화재보험 80% 기준');
assign('car','자동차보험 할인 적용|자동차보험|차량 사고의 담보');
assign('crash','자동차 과실상계|자기차량손해 공제|대물배상 한도');
assign('ship','해상·운송|해상·운송보험');
assign('gift','특별이익 한도');
assign('suitcase','여행보험');
assign('padlock','정보보호');
assign('scale','공통·법규|모집 규제|계약의 법적 성격|보험사기|배상책임보험의 대상|수지상등과 순보험료');
assign('paper','보증보험|보험계약|계약 서류|계약 유지 방법|보험계약의 절차|보험의 기초 개념|생명보험 계약 형태|생명보험 심사 요소|보험료 납입 설계|장기손해보험|청약철회 반환금');
assign('shield','계약자 보호|금융소비자 보호|보험의 원리|생명보험의 위험 선택|제3보험|제3보험 급부|상해의 판단');
assign('envelope','고지와 통지');
assign('person','모집과 등록|보험계약 관계자|생명보험 계약의 역할|생명표 구성|생명표의 분류|생명표와 사망자 수|생명표와 생존자 수');
assign('med','수술비 동시 지급 기준|상해보험|상해후유장해|실손 통원 공제|질병과 간병 보장|질병보험');
assign('hospital','실손의료보험|실손의료보험 계산 기준|실손의료비 비례분담|비급여 실손 특약|실손 연간 잔여 한도|정액 진단비 중복|암보험|암 진단비 감액');
assign('bed','실손 입원 자기부담금|질병 입원일당');
assign('heart','CI보험|CI 선지급 정산|사망보험금의 변화|체증형 사망보험금|종신보험 납입총액|정기보험 위험보험료|생명보험의 지급 조건|생명보험의 급부');
assign('senior','치매와 간병|장기요양 생활자금|간병인 사용일당|연금 및 퇴직소득|연금 지급 방식|연금보험의 기간|종신연금 보증기간|확정기간 연금');
assign('date','단기요율과 해지 환급|보험료 납입과 효력');
assign('pie','사업비율|자기계약 비율|보험 손해율|경험 사고율|보험료의 구성|변액보험 자산 배분|중복보험 분담|영업보험료 역산');
assign('chart','변액보험 관리|변액보험 펀드 운용|변액보험의 보증과 비용|변액보험의 자산|예정 기초율과 이율|생명보험의 손익|생명보험의 가치 계산|위험과 기대손실|변액보험 펀드 평가|저축보험 복리|생존급부의 현재가치');
assign('bank','생명보험 해약환급금|보험계약대출 정산|계약의 환급 구조');
assign('cash','생명보험료와 사업비|보험금 수령 설계|보험금 가지급');
const details=[
  [/도난|개인정보|비밀|신용정보/,'padlock'],[/침수|수해|소방손해/,'house'],[/화재|불이 났|소실/,'fire'],
  [/사고부담금|과실상계|차량손해|수리비|추돌/,'crash'],[/자동차|운전|대물배상|대인배상|차량|교통/,'car'],
  [/운송|선박|해상|공동해손|단독해손/,'ship'],[/생산물|화물/,'parcel'],[/기계/,'gear'],[/여행|휴대품/,'suitcase'],
  [/치매|요양|간병|연금/,'senior'],[/입원/,'bed'],[/약국|조제/,'pill'],[/실손|질병|진단|통원|의료|수술/,'hospital'],
  [/후유장해|상해보험/,'med'],[/특별이익/,'gift'],[/철회|시효|연령|면책기간|납입기간|대기기간/,'date'],
  [/모집인|대리점|보험설계사|수익자/,'person'],[/통지|고지/,'envelope'],[/약관|계약서|증권/,'paper'],
  [/투자|이율|펀드/,'chart'],[/법규|벌금|위반|징역|처벌/,'scale'],[/환급|보험료|보험금/,'cash']
];
function symbol(q){
  const id=subjects.get(q.t)||'paper';
  if(q.m)return id;
  const exact=details.find(([re])=>re.test(q.k||q.q));
  if(exact&&(['paper','shield','scale','house','person','cash'].includes(id)||['crash','bed','pill','padlock'].includes(exact[1])))return exact[1];
  return id;
}
const skyline=Array.from({length:18},(_,i)=>{
  const h=19+(i*41)%37,x=i*24-40;
  return rect(x,94-h,21,h,3,'#e3ffff22','none')+arc(`M${x+6} ${102-h}h2m5 0h2m-9 6h2m5 0h2`,'#f5fbff55',2);
}).join('');
const shine=Array.from({length:9},(_,j)=>circ(28+(j*103)%290,9+(j*31)%68,1+j%3,'#faffff75')).join('');
const hills=p('M-180 91Q22 37 119 78T280 65T590 81V130H-180Z','#98eaff42','none')+p('M-180 107Q104 57 241 98T600 72V130H-180Z','#24399855','none');
const cloud=p('M-35 0Q-45-13-27-16Q-24-39-2-26Q13-29 18-16Q42-19 37 0Z','#ffffff47','none');
const shineColors={'#ff685c':'coral','#ff5556':'coral','#ff5269':'coral','#ff4464':'coral','#ff4873':'coral','#ff442e':'ember','#ffeca3':'butter','#ffb048':'butter','#5e88ff':'blue','#4750ba':'blue','#beecff':'ice','#67f2b4':'mint','#16d6db':'mint'};
const defs='<defs>'+Object.entries({coral:['#ff967c','#f63458'],ember:['#ff213f','#ff9900'],butter:['#fffadc','#ffbc51'],blue:['#6cd7ff','#3d39ae'],ice:['#f8ffff','#80caff'],mint:['#94ffe1','#03b9b6']}).map(([id,[a,b]])=>
  `<linearGradient id="pl-${id}" x2=".25" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')+'</defs>';
for(const id in pictures)pictures[id]=pictures[id].replace(/#[a-f0-9]{6}/g,v=>shineColors[v]?`url(#pl-${shineColors[v]})`:v);
function scene(q,phase,index,step){
  const picture={risk:'house',wind:'house',burst:'house',quake:'house',exclude:'fire'};
  const detail={wind:'breeze',burst:'blast',quake:'crack',exclude:'warning'};
  const id=picture[step]||symbol(q),road=id==='car'||id==='crash',sea=id==='ship';
  const accent=detail[step]||(step==='answer'?'ok':phase===2?'warning':step==='ratio'?'pie':phase===1&&q.m?'calc':index===1&&q.m?'paper':'glass');
  const focus=phase===1&&id!=='fire';
  const ground=road?rect(-130,83,620,40,0,'#24276588','none')+arc('M-60 95H0m15 0h60m15 0h60m15 0h60m15 0h60m15 0h60m15 0h60','#c9dcff',3):
    sea?p('M-110 82Q10 63 100 83T335 81T600 83V119H-110Z','#5efefe75','none')+arc('M25 92h39m188 0h66m-52 9h22','#ffffff99',3):'';
  return `<svg class="pl-pic" data-picture="${id}" aria-hidden="true" viewBox="0 0 340 117" stroke-linejoin="round" stroke-linecap="round">
    ${defs}${circ(170,72,98,'#ffffff0e')}${circ(170,69,70,'#ffffff19')}${shine}
    ${g('translate(49 47) scale(.73)',cloud)}${g('translate(286 59) scale(.94)',cloud)}
    ${sea?'':skyline}${hills}${ground}
    <ellipse cx="170" cy="102" rx="84" ry="8" fill="#121d603f"/>
    ${g(`translate(${focus?127:145} 57) scale(${focus ? .81 : 1})`,g('',pictures[id],road?'pl-drive':'pl-float'))}
    ${g(focus?'translate(212 59) scale(1.04)':'translate(218 68) scale(.78)',g('',pictures[accent],'pl-bob'))}
  </svg>`;
}

// 첫 장면은 수식을 보여주기 전에 각 계산이 어떤 상황을 뜻하는지 설명한다.
const focus={
 '시가와 감가상각':'같은 기계를 새로 사는 데 드는 돈에서, 이미 사용해 줄어든 가치만큼 빼요.',
 '잔존가치 차감':'사고 뒤에도 내게 남은 물건을 팔 수 있다면, 그만큼은 손해에서 빼야죠.',
 '대물배상 한도':'차가 두 대여도 사고는 한 번이에요. 두 피해액을 합친 뒤 한도를 넘는 부분을 찾으세요.',
 '화재보험 80% 기준':'이 집에 불이 났어요. 손해액을 얼마나 받을지는 가입금액이 기준액의 몇 퍼센트인지에 달려 있어요.',
 '재물보험료 산출':'가입금액 안에 천 원짜리 묶음이 몇 개 들어가는지부터 세어 볼게요.',
 '자동차 과실상계':'피해자에게도 과실이 있죠. 상대방이 책임질 몫만 수리비에 곱해요.',
 '자기차량손해 공제':'부담률을 곱한 금액이 공제 범위를 벗어나면, 먼저 최저액과 최고액에 맞춰요.',
 '잔존물제거비용':'실제 철거비가 한도보다 크면 한도까지만 받아요. 두 금액 중 작은 쪽이죠.',
 '자동차보험 할인 적용':'특약료는 잠시 옆에 두세요. 기본료를 먼저 할인한 뒤 특약료를 더할 거예요.',
 '중복보험 분담':'두 회사가 함께 책임져요. 두 책임액의 합에서 에이 회사 몫을 구해 손해액에 곱합니다.',
 '초과보험과 실손보상':'가입금액을 높여도 실제 손해보다 더 받을 수는 없어요. 한도와 실제 손해를 비교해요.',
 '일부보험 비례보상':'재산 가치 중 얼마를 보험에 들었는지 비율을 구해요. 이 문제에서는 손해도 그 비율만큼 보상합니다.',
 '기업휴지 보상':'영업을 쉬었던 날에서 보상받을 수 없는 날을 빼고 나머지 날의 손실을 합쳐요.',
 '단기요율과 해지 환급':'돌려받을 돈을 묻고 있어요. 이미 지난 기간에 쓰인 보험료를 구해서 낸 돈에서 빼 보죠.',
 '사업비율':'받은 보험료를 백 원이라고 생각해 보세요. 그중 사업비로 쓴 돈이 얼마인지 묻고 있어요.',
 '보험금 가지급':'청구액과 회사가 추정한 금액을 구분하세요. 여기서는 회사 추정액을 기준으로 먼저 받아요.',
 '특별이익 한도':'비율을 적용한 금액과 상한을 나란히 놓으세요. 둘 중 작은 쪽이 한도가 됩니다.',
 '자기계약 비율':'전체 보험료를 분모에, 그중 자기계약에 해당하는 보험료를 분자에 놓아요.',
 '청약철회 반환금':'주계약과 함께 낸 특약 보험료도 있죠. 이번 조건에선 두 금액을 모두 돌려받아요.',
 '보험 손해율':'보험료에 비해 손해가 얼마나 생겼는지를 봐요. 경과보험료가 분모입니다.',
 '위험과 기대손실':'사고가 나면 생기는 손실에 사고가 날 확률을 곱해 평균적인 손실을 구해요.',
 '영업보험료 역산':'순보험료는 영업보험료의 일부예요. 전체를 찾으려면 순보험료가 차지하는 비율로 나눠요.',
 '경험 사고율':'모든 계약 가운데 실제 사고가 난 계약이 몇 퍼센트인지 구합니다.',
 '수지상등과 순보험료':'예상되는 전체 보험금을 가입자가 똑같이 나눈다면 한 사람이 얼마나 낼까요?',
 '실손 입원 자기부담금':'보장하지 않는 비용을 먼저 빼세요. 남은 비용에서 보험사가 부담할 몫을 구해요.',
 '비급여 실손 특약':'지금 찾는 값은 내가 부담할 돈이에요. 자기부담률을 그대로 곱하세요.',
 '질병 입원일당':'입원한 날 중 면책 기간을 먼저 빼고, 최대 며칠까지 인정되는지 확인해요.',
 '수술비 동시 지급 기준':'두 수술비 중 큰 쪽을 먼저 고르세요. 입원급여는 별도로 더하는 조건이에요.',
 '실손 연간 잔여 한도':'올해 이미 받은 돈이 있어요. 남은 한도와 이번에 계산한 금액을 비교해야 합니다.',
 '간병인 사용일당':'가족이 간병한 날은 이번 조건에서 제외해요. 간병인을 쓴 날만 세어 볼게요.',
 '실손의료비 비례분담':'두 회사가 한 건의 의료비를 나눠 내요. 에이 회사의 책임액이 전체에서 차지하는 비율을 찾아요.',
 '상해후유장해':'가입금액을 백 등분한 뒤, 장해지급률에 해당하는 만큼만 계산해요.',
 '실손 통원 공제':'비율로 계산한 공제액과 최소 공제액을 비교하세요. 더 큰 쪽을 통원비에서 뺍니다.',
 '정액 진단비 중복':'각 계약에서 약속한 금액을 따로 지급하는 조건이에요. 두 계약의 진단비를 더합니다.',
 '암 진단비 감액':'감액 기간에는 약정된 지급률이 적용돼요. 원래 진단비 중 실제로 받을 비율을 찾아요.',
 '장기요양 생활자금':'매달 받는 금액만 횟수만큼 곱해요. 처음 받은 일시금은 한 번만 더하세요.',
 '종신보험 납입총액':'몇 년 동안 보험료를 낼까요? 매달 낸다면 일 년에 열두 번이니까 납입 횟수부터 세어 보세요.',
 'CI 선지급 정산':'이미 앞당겨 받은 금액이 있죠. 사망보험금에서 그만큼 빼면 남은 금액을 알 수 있어요.',
 '체증형 사망보험금':'늘어난 금액만 구하면 끝이 아니에요. 처음 금액에 증가한 금액을 더해요.',
 '생명표와 생존자 수':'연초에 생존한 사람 중 한 해 동안 사망한 인원을 빼면 다음 해의 생존자 수가 나와요.',
 '종신연금 보증기간':'보증된 횟수에서 이미 받은 횟수를 빼세요. 남은 횟수에 한 번에 받는 연금을 곱해요.',
 '변액보험 자산 배분':'주식형과 채권형을 합치면 백 퍼센트예요. 주식형을 빼고 남은 몫이 채권형입니다.',
 '정기보험 위험보험료':'사망보험금의 단위를 원으로 맞추고, 천 명 중 몇 명인지 사망률을 적용해요.',
 '생명표와 사망자 수':'천 명당 몇 명인지 주어졌어요. 전체 인원을 천 명씩 묶으면 쉬워요.',
 '저축보험 복리':'첫해 이자도 다음 해에는 원금처럼 불어나죠. 첫해가 끝난 금액으로 한 번 더 계산합니다.',
 '변액보험 펀드 평가':'기준가격은 천 좌를 한 묶음으로 매긴 가격이에요. 내가 가진 묶음 수를 구해요.',
 '생명보험 해약환급금':'지금까지 쌓인 계약자적립액에서 해약할 때 공제되는 돈을 빼요.',
 '확정기간 연금':'재원을 매달 같은 금액으로 나누니까, 먼저 지급 기간을 개월 수로 바꿔요.',
 '보험계약대출 정산':'대출받은 돈과 아직 내지 않은 이자를 먼저 합쳐요. 둘 다 환급금에서 빠집니다.',
 '생존급부의 현재가치':'일 년 뒤 받을 돈을 오늘 가치로 되돌려요. 이자를 붙일 때 곱했던 수로 나누면 됩니다.'
};
const val=x=>parseFloat(String(x).replaceAll(',',''));
const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
const box=(v,c='',at=.12)=>`<div class="pl-note ${c}" data-in="${at}">${mark(v)}</div>`;
const key=v=>box(v,'pl-rule');
const option=(q,n,label,bad=false,at=.1)=>`<div data-in="${at}" class="pe-row pe-compare ${bad?'pe-bad':'pe-good'}"><b class="pe-num">${n+1}</b><div><small>${label}</small>${mark(q.o[n])}</div></div>`;
function chartBars(values){
  const unit=x=>x.replace(/^[\d,.]+/,'');
  return `<div class="pl-stats">${values.map(([label,v],i)=>{
    const same=values.map(a=>a[1]).filter(n=>unit(n)===unit(v));
    const scale=same.length>1&&val(v)>0?val(v)/Math.max(...same.map(val)):0;
    return `<div data-in="${.04+i*.14}"><span>${esc(label)}</span><b>${esc(v)}</b>${scale?`<em><i data-scale="${scale}"></i></em>`:''}</div>`;
  }).join('')}</div>`;
}
function dots(n,d){
  if(d>20)return `<div class="pe-track"><i data-scale="${n/d}"></i></div>`;
  return `<div class="pl-split" aria-hidden="true">${Array.from({length:d},(_,i)=>`<i data-in="${.12+.46*i/d}" class="${i<n?'pl-lit':''}"></i>`).join('')}</div>`;
}
function equations(a,b){
  return `<div class="pl-calc" data-in=".03"><b>${esc(a)}</b><strong data-in=".38">= ${esc(b)}</strong></div>`;
}
function fraction(r){
  const [x,y,u,v]=r;
  const n=val(u),d=val(v);
  const f=(a,b,cut='')=>`<div class="pe-frac"><span>${esc(a)}${cut}</span><span>${esc(b)}${cut}</span></div>`;
  return `<div class="pe-math" data-in=".03">${f(x,y,'<i data-cut></i>')}<span data-in=".24">➜</span><div data-in=".31">${f(u,v)}</div></div>`+
    dots(n,d)+box(`${d}분의 ${n} ${Number.isInteger(n*100/d)?'=':'≈'} ${fmt(n*100/d)}%`,'pl-rule',.51);
}
export function slides(q,choice){
  const {m,a,o,t}=q,wrong=choice!=null&&choice!==a,fire=t==='화재보험 80% 기준',frames=[];
  // A negative word in a case description does not imply a negative question.
  const [unit,direction]=topic[q.ref]||[];
  const exception=direction==='except';
  const negative=direction==='wrong'||exception;
  const terms=q.k?.split(' · ')||[];
  const sample=examples[q.q];
  function tracks(cue,phase){
    if(cue==='answer')return ['answer:'+a];
    // Two fully scripted walkthroughs have their own recording for each diagram.
    if(sample&&guide[sample+frames.length])return [sample+frames.length];
    if(m){
      if(!phase)return [frames.length?'given':'start:'+t];
      if(phase===2)return ['end:'+t];
      if(cue==='ratio')return ['ratio'];
      if(cue==='rule'||cue==='fireBase')return ['rule:'+t];
      return [cue==='check'||m.w.length===2?'finish':'step'];
    }
    if(cue==='proof')return guide['proof:'+q.ref]?['proof:'+q.ref]:[];
    if(cue==='rule')return terms.map(term=>'def:'+term);
    if(cue==='compare')return [wrong?'ex:wrong':'ex:correct'];
    if(cue==='review'){
      if(terms.length>1)return [q.q.includes('순서')?'order':'pair'];
      return [wrong?'ex:mistake':'ex:review'];
    }
    if(phase===1)return [exception?'ex:outside':negative?'ex:negative':'ex:positive'];
    if(terms.length>1)return ['common'];
    if(terms.length&&q.q.includes('사례'))return ['sense'];
    const intro={wrong:0,except:1,right:2,math:3,time:4,number:5,who:6,what:7};
    return ['lesson:'+(intro[direction]??2)];
  }
  function add(phase,title,body,caption,fallback,keys=tracks(fallback,phase),spans){
    const index=frames.length;
    const render=()=>`<div class="pl-art">${scene(q,phase,index,fallback)}<span>${esc(t)}</span></div><div class="pl-board"><h2>${esc(title)}</h2>${body}</div>`;
    spans??=keys.length?keys.map(k=>guide[k]):proof[q.ref];
    const seconds=spans.reduce((sum,span)=>sum+span[2],0)*.024;
    frames.push({phase,seconds,render,caption,keys,spans,fallback});
  }
  // 손해보험 1세트 14번. 기본 담보, 특약, 면책을 사고 원인별로 구별한다.
  if(q.ref===3409 && !m && a===2 && o.join('|')==='풍수재|지진|폭발·파열|전쟁'){
    const cuts=[[155,0,324],[155,324,354],[155,678,362],[155,1040,382],[155,1422,320],[155,1742,368],[155,2110,363],[155,2473,393]];
    const rows=(active=-1)=>'<div class="pl-risks">'+o.map((v,i)=>
      `<div data-in="${.01+i*.026}" class="pl-risk ri${i}${i===active?' is-focus':''}"><b class="pe-num">${i+1}</b><span>${esc(v)}${i===choice?'<em>내 선택</em>':''}</span><strong>${['풍수재 특약','지진 특약','기본 보장','보상 제외'][i]}</strong></div>`).join('')+'</div>';
    const frame=(phase,title,body,caption,kind)=>add(phase,title,body,caption,kind,[],[cuts[frames.length]]);
    frame(0,'특약 없이 보장되는 위험은?',box(q.q,'pl-question',.02)+key('주택화재보험  ×  기본 보장'),'두 단어에 밑줄을 그어 보세요. 주택, 그리고 특약 없이.','risk');
    frame(0,'불이 안 났는데도 보상될까요?',box('가스 폭발로 집 안 유리창이 깨졌어요.','pl-question',.01)+key('가스 누출  →  폭발  →  유리창 파손'),'창문이 깨진 원인이 무엇인지 먼저 보세요.','burst');
    frame(1,'③ 폭발·파열은 기본 보장',rows(2),'정답은 ③입니다. 주택화재보험은 폭발과 파열도 기본으로 보장해요.','answer');
    frame(1,'① 바람에 날아간 지붕',rows(0),'태풍이나 강풍으로 입은 피해는 풍수재 특약을 확인해요.','wind');
    frame(1,'② 땅이 흔들려 갈라진 벽',rows(1),'지진으로 생긴 손해는 지진 특약을 확인하세요.','quake');
    frame(1,'④ 전쟁으로 불이 났다면?',rows(3),'화재가 났어도 전쟁이 원인이라면 보상에서 제외돼요.','exclude');
    frame(1,'같은 유리창, 다른 원인',box('강풍으로 파손  →  풍수재 특약','pl-trap',.02)+box('가스 폭발로 파손  →  기본 보장','pl-rule',.20),'유리창이 깨졌다는 결과는 같아도 원인에 따라 달라요.','burst');
    frame(2,wrong?`내 선택 ${choice+1}번 · 정답 ③`:'맞았어요! 정답은 ③',rows(2),'폭발·파열은 기본, 풍수재·지진은 특약, 전쟁은 제외예요.','answer');
    return frames;
  }
  if(m){
    const lead=focus[t],data=chartBars(m.v);
    const first=fire?'불이 난 집, 얼마나 받을까?':'어떤 값을 구할까요?';
    add(0,first,box(q.q,'pl-question',.02),lead,fire?'fireStart':'math');
    if(!sample){
      add(0,'작은 숫자로 먼저 연습해요',key(m.f)+box(practice[t],'pl-example',.09),
          '연습 예시 · '+practice[t],'practice',['practice:'+t]);
    }
    add(0,fire?'집값과 가입금액을 나눠 봐요':'문제의 조건',data,
      fire?'집값, 가입금액, 손해액은 각각 다른 숫자예요.':m.f,fire?'fireRule':'conditions',sample?undefined:['ex:back']);

    const ratioAt=m.r&&m.w.findIndex(([l,r])=>/\/|÷/.test(l+r)||(/%/.test(r)&&!l.includes('×')));
    let shown=false;
    m.w.forEach(([left,right],i)=>{
      if(m.r&&!shown&&i===(ratioAt<0?m.w.length-1:ratioAt)){
        const [x,y,u,v]=m.r,n=val(u),d=val(v),factor=fmt(val(x)/n);
        add(1,'비율을 한눈에',fraction(m.r),
          `분자와 분모를 각각 같은 수(${factor})로 나누면 ${v}분의 ${u}이 돼요.`,
          'ratio');
        shown=true;
      }
      let title=`계산 ${i+1} / ${m.w.length}`,cue=left+' = '+right;
      let body=key(m.f)+equations(left,right);
      if(fire){
        const [[,price],[,insured],[,loss]]=m.v,[,,u,v]=m.r,base=m.w[0][1];
        if(i===0){
          title='집값의 80%가 기준이에요';
          body=chartBars([['집값',price],['기준액',base],['가입금액',insured]])+equations(left,right);
          cue=`가입금액 ${insured}은 기준액 ${base}보다 적어요.`;
        }else if(i===1){
          title='손해액에 가입 비율을 곱해요';
          body=key('손해액 × 가입금액 ÷ 기준액')+equations(left,right)+dots(+u,+v);
          cue=`손해액 ${loss} 중 ${v}분의 ${u}만 보상받아요.`;
        }else{
          const piece=fmt(val(loss)/Number(v))+'만 원';
          title=`한 칸은 ${piece}`;
          body=dots(+u,+v)+equations(left,right);
          cue=`${v}칸 중 ${u}칸을 합치면 ${right}이에요.`;
        }
      }
      add(1,title,body,cue,fire&&i===0?'fireBase':i===0?'rule':i===1?'numbers':'check');
    });
  }else{
    const criteria=exception?'조건에서 벗어나는 보기를 찾아볼게요.':negative?'틀린 설명을 고르는 문제예요.':'조건을 만족하는 보기를 찾아볼게요.';
    const dist=wrong?choice:(a+1)%4;
    const title=exception?'예외는 어느 쪽일까요?':negative?'어디가 틀렸을까요?':'무엇을 묻고 있을까요?';
    add(0,title,box(q.q,'pl-question',.02),criteria,exception?'outside':negative?'wrong':'right');
    add(0,wrong?'내가 고른 보기':'다른 보기와 비교해요',option(q,dist,wrong?'내 선택':'비교할 보기',true,.01)+
       option(q,a,exception?'정답 · 예외':negative?'정답 · 틀린 설명':'정답',false,.12),exception?'조건에 해당하는 보기는 제외하세요.':negative?'이 문장이 맞는 설명이라면 선택에서 제외해요.':'이 보기와 정답이 어떻게 다른지 살펴보세요.',
      'compare');
    // Keep the proof visible for the whole clip. The first sentence often just repeats the verdict.
    const explanation=q.ref?q.e.replace(/^정답\s*[①②③④]\s*'[^']*'[^.]*입니다\.\s*/,'')||q.e:q.e;
    add(1,'정답을 가르는 기준',
        (q.k?key(q.k):'')+box(explanation,'pl-question',.03),q.k?`${q.k} · ${t}`:exception?'보기 중에서 범위를 벗어난 항목을 찾으세요.':negative?'잘못된 표현을 올바른 설명과 대조해 보세요.':'이 기준을 보기에 적용해 보세요.',
        q.ref?'proof':'rule');
    add(1,'두 보기를 비교해요',option(q,dist,wrong?'내가 고른 오답':'비교할 보기',true,.01)+option(q,a,exception?'예외이므로 정답':negative?'틀린 설명이므로 정답':'조건에 맞는 정답',false,.28),
      exception?'적용 범위에서 벗어난 항목이 정답이에요.':negative?'틀린 설명을 고르는 문제에서는 잘못된 문장이 정답이에요.':`${dist+1}번과 ${a+1}번의 차이를 확인하세요.`,
      exception?'outsideEnd':negative?'except':'conditions');
  }
  const verdict=choice==null?"정답은 "+(a+1)+"번입니다.":wrong?`${choice+1}번을 골랐지만, 정답은 ${a+1}번입니다.`:`맞았어요. 정답은 ${a+1}번입니다.`;
  add(2,wrong?'내 답과 정답':'정답 확인', (wrong?option(q,choice,'내가 고른 답',true,.01):'')+
    option(q,a,exception?'정답 · 예외':negative?'정답 · 틀린 설명':'정답',false,.18),verdict,
    'answer');
  let trap=q.c;
  if(fire){
    const [[,price],[,insured],[,loss]]=m.v;
    const error=val(loss)*val(insured)/val(price);
    trap=`집값 전체로 나누면 ${fmt(error)}만 원이 나와요. 분모는 집값의 80%인 ${m.w[0][1]}입니다.`;
  }
  add(2,fire?'분모를 바꾸면 왜 틀릴까?':'헷갈리기 쉬운 부분',box(trap,'pl-trap',.02)+(m?key(m.f):''),
    fire?`기준액 → 가입 비율 → 보상액 ${o[a]}`:`정답 ${a+1}번 · ${t}`,fire?'fireTrap':m?'check':'review');
  // Teach an application of the rule. Keep it separate from the original answer.
  if(!m){
    const originalEnd=frames.length;
    if(terms.length){
      for(const term of terms){
        add(1,terms.length===2?'사례로 구분해요':'어떻게 쓰일까요?',
          box(cases[term],'pl-question',.01)+box(term,'pl-rule',.46),cases[term],'case',['case:'+term]);
      }
    }else{
      const [name,ask,solve]=check[unit];
      add(1,'같은 주제로 한 문제 더',key(name)+box(ask[0],'pl-question',.01),ask[0],'ask',[],[ask.slice(1)]);
      add(1,'연습 문제 풀이',key(name)+box(solve[0],'pl-question',.01),solve[0],'solution',[],[solve.slice(1)]);
    }
    const extra=frames.splice(originalEnd);
    frames.splice(frames.findIndex(f=>f.phase===2),0,...extra);
  }
  // Build a full minute with spoken checks. Never extend a silent slide.
  let length=frames.reduce((sum,f)=>sum+f.seconds,0);
  function extend(cue,id,front=false){
    if(length>=60)return;
    const f=frames.find(f=>f.fallback===cue);
    if(!f)return;
    const span=guide[id];
    f.spans=front?[span,...f.spans]:[...f.spans,span];
    if(front)f.keys.unshift(id);else f.keys.push(id);
    f.seconds+=span[2]*.024;
    length+=span[2]*.024;
  }
  if(m){
    extend(frames[0].fallback,'ex:math',true);
    extend('practice','ex:practice',true);
    extend('conditions','ex:scale');
    extend(frames.filter(f=>f.phase===1).pop().fallback,'ex:check');
    extend('answer','ex:memory');
    extend('rule','given',true);

  }else{
    if(terms.length===1){
      // Re-read the *actual* distractor if its definition is available.
      const other=Object.keys(cases).find(term=>term!==q.k &&
        (o[wrong?choice:(a+1)%4]===term || guide['def:'+term]&&q.c.startsWith('‘'+term+'’')&&q.c.includes(o[wrong?choice:(a+1)%4])));
      if(other)extend('compare','def:'+other);
      extend('review','ex:terms');
    }
    extend(terms.length?'rule':'proof','ex:proof');
    extend('compare',terms.length>1?'ex:contrast':'ex:compare');
    extend(frames[0].fallback,'ex:focus');
    extend('answer','ex:memory');
  }
  return frames;
}

// Both encodings use a 24 ms MPEG-2 Layer III frame. Byte offsets in
// part-voice refer to the original 48 kbps tracks, never the 96 kbps masters.
let ac;
const recorded=new Map();
export function prime(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    if(!ac||ac.state==='closed'){
      try{ac=new Audio({sampleRate:24000});}catch{ac=new Audio();}
    }
    if(ac.state!=='running')ac.resume().catch(()=>{});
  }catch{}
}
function validFrames(bytes,stride=144){
  if(!bytes.length||bytes.length%stride||bytes[4]!==0)return false;
  const header=stride===288?0xa4:0x64;
  for(let i=0;i<bytes.length;i+=stride){
    if(bytes[i]!==255||bytes[i+1]!==0xf3||(bytes[i+2]&0xfe)!==header)return false;
  }
  return true;
}
function loadTrack(number){
  if(!recorded.has(number)){
    const path=number>100?'part-male-'+(number-100):'vod-s8-'+String(number).padStart(2,'0');
    if(recorded.size>=12)recorded.delete(recorded.keys().next().value);
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),18000);
    const url='./'+path+'.mp3'+(number===155?'?v=20261218e':number>100?'?v=20261218d':'');
    const task=fetch(url,{signal:controller.signal}).then(async res=>{
      if(!res.ok)throw Error('audio');
      const data=await res.arrayBuffer();
      if(!validFrames(new Uint8Array(data)))throw Error('invalid audio');
      return data;
    }).catch(e=>{if(recorded.get(number)===task)recorded.delete(number);throw e;}).finally(()=>clearTimeout(timeout));
    recorded.set(number,task);
  }
  return recorded.get(number);
}
// A missing master affects this fragment only. Reuse previously cached originals
// or extract the exact frames from the full track on a plain dist/ installation.
const excerpts=new Map();
const encodings=[['speech-p2',288],['speech-e',144]];
function loadExcerpt(span,first=0){
  const [n,start,count]=span, id=span.join('-');
  if(!first&&excerpts.has(id))return excerpts.get(id);
  if(excerpts.size>=40)excerpts.delete(excerpts.keys().next().value);
  const job=(async()=>{
    for(let index=first;index<encodings.length;index++){
      const [folder,stride]=encodings[index];
      const cancel=new AbortController(),timer=setTimeout(()=>cancel.abort(),6500);
      try{
        const res=await fetch('./'+folder+'/'+id+'.mp3',{signal:cancel.signal});
        if(res.status===200&&/^audio\//i.test(res.headers.get('content-type')||'')){
          const bytes=new Uint8Array(await res.arrayBuffer());
          if(bytes.length===count*stride&&validFrames(bytes,stride))return {bytes,index};
        }
      }catch{/* Full tracks are also available in the offline cache. */}
      finally{clearTimeout(timer);}
    }
    return {bytes:new Uint8Array(await loadTrack(n),start*144,count*144),index:encodings.length};
  })().catch(err=>{if(excerpts.get(id)===job)excerpts.delete(id);throw err;});
  excerpts.set(id,job);
  return job;
}
export function warmLesson(q,choice){
  try{
    if(localStorage.getItem('parts.voice.v1')==='off')return;
    const first=slides(q,choice)[0];
    window.CaseMedia?.warm(q.t||q.k||'',q.q,q.m?q.q:first.caption);
    loadExcerpt(first.spans[0]).catch(()=>{});
  }catch{}
}
async function decodeClip(span,first=0){
  const job=loadExcerpt(span,first);
  const {bytes,index}=await job;
  // decodeAudioData detaches the input. Keep the shared excerpt/track intact.
  try{
    const decoded=await ac.decodeAudioData(bytes.slice().buffer);
    if(Math.abs(decoded.duration-span[2]*.024)>.075)throw Error('incomplete audio');
    return decoded;
  }catch(error){
    const key=span.join('-');
    if(excerpts.get(key)===job)excerpts.delete(key);
    if(index<encodings.length)return decodeClip(span,index+1);
    recorded.delete(span[0]);
    throw error;
  }
}
// For faster listening, overlap similar speech waveforms instead of raising
// the speaker's pitch. Work on the first sentence separately for quick start.
function tempo(input,rate){
  if(rate===1)return input;
  const x=input.getChannelData(0),sr=input.sampleRate;
  const hop=Math.round(sr*.022), window=Math.round(sr*.012), radius=Math.round(sr*.008);
  // A raised-cosine blend avoids slope changes at both edges of each join.
  const blend=Float32Array.from({length:window},(_,i)=>.5-.5*Math.cos(Math.PI*i/(window-1)));
  const out=ac.createBuffer(1,Math.round(x.length/rate),sr),y=out.getChannelData(0);
  y.set(x.subarray(0,Math.min(y.length,hop+window)));
  for(let dst=hop;dst<y.length;dst+=hop){
    const center=Math.round(dst*rate),len=Math.min(hop+window,y.length-dst);
    const end=Math.min(x.length-len,center+radius),over=Math.min(window,len);
    let best=Math.min(end,center),score=-Infinity;
    const step=Math.max(1,Math.round(sr/8000));
    function search(lo,hi,by){
      for(let pos=lo;pos<=hi;pos+=by){
        let dot=0,power=.000001;
        for(let j=0;j<over;j+=step){
          const v=x[pos+j];dot+=v*y[dst+j];power+=v*v;
        }
        const value=dot/Math.sqrt(power);
        if(value>score){best=pos;score=value;}
      }
    }
    search(center-radius,end,step);
    if(step>1)search(best-step+1,Math.min(end,best+step-1),1);
    for(let j=0;j<over;j++)y[dst+j]+=(x[best+j]-y[dst+j])*blend[j];
    y.set(x.subarray(best+over,best+len),dst+over);
  }
  return out;
}
function narration(root,list){
  const btn=root.querySelector('.pl-voice'),indicator=root.querySelector('.pl-sound');
  const pref='parts.voice.v1';
  let frames=0,enabled=true,token=0,anchor=0,base=0,rate=1;
  let clockMode='waiting',retry=false,lastSample=0,lastChange=0;
  const clips=list.flatMap(f=>f.spans).map(span=>{
    const start=frames*.024;
    frames+=span[2];
    return {span,start,end:frames*.024};
  });
  const voices=createVoices();
  /* 2026-12-24: 영상 해설은 처음 재생할 때 항상 1.0x 정속이다.
     예전에 배속 버튼을 눌러 남은 localStorage 'parts.rate.v1'(1.15·1.3·1.5)이
     다음 영상까지 빠르게 재생하던 원인이라 저장값을 읽지 않고 지운다. */
  try{
    enabled=localStorage.getItem(pref)!=='off';
    localStorage.removeItem('parts.rate.v1');
  }catch{}
  function label(text,failed=false){
    if(indicator.textContent===text&&retry===failed)return;
    retry=failed;
    indicator.textContent=text;
    btn.setAttribute('aria-pressed',String(enabled&&!retry));
    btn.setAttribute('aria-label',retry?'자막 재생 중, 음성 다시 불러오기':enabled?'해설 음성 끄기':'해설 음성 켜기');
  }
  function stop(){
    ++token;clockMode='waiting';
    voices.stop();
  }
  const wall=()=>performance.now()/1000;
  function captions(at){
    stop();base=at;anchor=wall();clockMode='wall';
    label(enabled?'음성 재시도':'음소거',enabled);
  }
  // A browser may leave resume() pending without rejecting it. Give sound a
  // brief head start, then let the board advance even if a clip is still loading.
  async function headStart(task,deadline){
    let timer;
    try{
      await Promise.race([task,new Promise(resolve=>{timer=setTimeout(resolve,Math.max(0,(deadline-wall())*1000));})]);
    }finally{clearTimeout(timer);}
  }
  function get(clip){
    return clip.request??=decodeClip(clip.span).catch(()=>{
      clip.request=null;
      return null;
    });
  }
  function prepare(clip,buffer){
    if(clip.rate!==rate){
      clip.audio=tempo(buffer,rate);
      clip.rate=rate;
    }
    return clip.audio;
  }
  async function play(at){
    stop();base=at;
    if(!enabled){captions(at);return;}
    const id=token,deadline=wall()+1.6;
    label('남성 해설');
    prime();
    try{
      if(!ac)throw Error('audio unavailable');
      if(ac.state!=='running')await headStart(ac.resume(),deadline);
      if(id!==token)return;
      if(ac.state!=='running')throw Error('audio suspended');
      const remaining=clips.filter(c=>c.end>at);
      if(!remaining.length){captions(at);return;}
      const jobs=remaining.map(get);
      await headStart(jobs[0].then(buffer=>{
        if(buffer&&id===token)prepare(remaining[0],buffer);
      }),deadline);
      if(id!==token)return;
      // Leave two render quanta for scheduling and the previous sound to fade.
      // The first clip's time stretch must not consume any of its own onset.
      lastSample=ac.currentTime;anchor=lastSample+.016;lastChange=wall();clockMode='audio';
      // Each excerpt has its own fixed time slot. A late or missing excerpt
      // cannot cancel already playing audio or move later speech off the board.
      remaining.forEach((clip,i)=>{
        jobs[i].then(buffer=>{
          if(!buffer||id!==token)return;
          const elapsed=base+(ac.currentTime-anchor)*rate;
          if(elapsed>=clip.end)return;
          const data=prepare(clip,buffer);
          const due=anchor+(clip.start-base)/rate;
          const when=Math.max(anchor,ac.currentTime,due);
          const offset=Math.max(0,when-due);
          const length=Math.min(data.duration-offset,anchor+(clip.end-base)/rate-when);
          if(length<=0)return;
          const source=ac.createBufferSource();
          source.buffer=data;
          voices.connect(source,ac.destination,when,length);
          source.start(when,offset,length);
          clip.scheduled=id;
        }).catch(()=>{ /* Keep captions for this clip. */ });
      });
    }catch{
      if(id===token)captions(at);
    }
  }
  function now(){
    if(clockMode==='wall')return base+(wall()-anchor)*rate;
    if(clockMode!=='audio')return base;
    const sample=ac.currentTime,at=base+Math.max(0,sample-anchor)*rate;
    if(sample!==lastSample){lastSample=sample;lastChange=wall();}
    if(ac.state!=='running'||wall()-lastChange>1.2){
      captions(at);
      return at;
    }
    const clip=clips.find(c=>c.end>at);
    if(clip?.scheduled===token)label('남성 해설');
    else if(clip)label('음성 재시도',true);
    return at;
  }
  function toggle(){
    if(retry)return true;
    enabled=!enabled;
    try{localStorage.setItem(pref,enabled?'on':'off');}catch{}
    stop();
    label(enabled?'남성 해설':'음소거');
    return false;
  }
  function setRate(value){
    /* 사용자가 이 재생 중에 직접 누를 때만 바뀌고, 다음 영상·다음 실행에는 남기지 않는다. */
    rate=value;
    try{localStorage.removeItem('parts.rate.v1');}catch{}
  }
  label(enabled?'남성 해설':'음소거');
  return {play,stop,toggle,now,setRate,get rate(){return rate;},get ready(){return clockMode!=='waiting';}};
}


const lessonStyle=`
#scrParts .pl-note.pl-example{background:linear-gradient(135deg,#3d30b0,#2452da);color:white;text-align:center;font-size:clamp(17px,4vw,23px)}
#scrParts .pl-note.pl-example mark{color:#ffeb86;background:none}
#scrParts.pe-watch{background:linear-gradient(165deg,#d9e9ff,#eee8ff 53%,#fff2e3);padding-bottom:0}
#scrParts .pe-movie{--pl:#5634db;--pl2:#087eea;--bg:#eef1ff;--fg:#3420a7;--shadow:#3121a2;max-width:620px;gap:10px;padding:10px 13px calc(14px + env(safe-area-inset-bottom))}
#scrParts .pe-movie[data-page="1"]{--pl:#0655cf;--pl2:#00b1bf;--bg:#e0f8ff;--fg:#064894;--shadow:#06429d}
#scrParts .pe-movie[data-page="2"]{--pl:#8422bf;--pl2:#d92e78;--bg:#ffebf8;--fg:#8a1669;--shadow:#701a9b}
#scrParts .pe-tabs button{color:#3c476b;background:#ffffffb8;font-weight:900}
#scrParts .pe-tabs .pe-now,#scrParts .pe-controls .pe-solid{background:linear-gradient(120deg,var(--pl),var(--pl2));box-shadow:0 4px 12px #3634a233;color:white}
#scrParts .pe-stage{padding:0;border:0;border-radius:24px;gap:0;background:white;overflow:hidden;justify-content:flex-start;min-height:clamp(350px,54dvh,496px);box-shadow:0 9px 22px #423f9f20}
#scrParts .pl-art{position:relative;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 60%,#94f9ff54,transparent 60%),linear-gradient(135deg,var(--pl),var(--pl2));overflow:hidden;flex:none}
#scrParts .pl-art>canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#scrParts .pl-art.pl-photo::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(transparent 46%,#07152b99 78%,#061125dc)}
#scrParts .pl-art.pl-photo>span{z-index:1;text-shadow:0 1px 4px #09152c}
#scrParts .pl-art.pl-photo .pl-pic *{animation-play-state:paused}
#scrParts .pl-art>span{display:block;position:relative;color:white;font-size:clamp(15px,4.2vw,21px);font-weight:900;line-height:1.25;padding:0 9px 13px;text-shadow:0 1px 4px #14175da1}
#scrParts .pl-pic{overflow:visible;display:block;min-width:0;width:100%;height:clamp(94px,15.6dvh,151px)}
#scrParts .pl-board{flex:1;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:12px;padding:17px 15px;min-width:0;line-height:1.5}
#scrParts .pl-board h2{color:var(--fg);font-size:clamp(18px,5.1vw,24px);line-height:1.32;text-wrap:balance}
#scrParts .pl-note{background:var(--bg);border-radius:16px;font-size:clamp(15px,4.1vw,19px);font-weight:770;color:#182340;padding:14px;white-space:pre-line;line-height:1.65;letter-spacing:-.018em;text-wrap:pretty}
#scrParts .pl-board mark{white-space:nowrap;box-decoration-break:clone;-webkit-white-space:nowrap;box-decoration-break:clone;background:linear-gradient(transparent 50%,#ffdf58 50%);color:#1b2262;font-weight:920}
#scrParts .pl-board .pl-rule{background:var(--bg);padding:10px 8px;color:var(--fg);font-weight:880;line-height:1.4}
#scrParts .pl-board .pl-trap{background:#fff0e4;color:#893113;border:1px solid #ffc291}
#scrParts .pl-board .pe-compare{font-size:clamp(14px,3.9vw,18px)}
#scrParts .pl-board .pe-compare small{font-size:12px;margin-bottom:2px;color:inherit}
#scrParts .pl-board .pe-good{background:#dbfff2;color:#006647;border:1px solid #52d4ab}
#scrParts .pl-board .pe-bad{background:#ffe7ed;color:#9f1e43;border:1px solid #ff9eae}
#scrParts .pl-split{display:flex;gap:4px;height:32px}
#scrParts .pl-split i{flex:1;border-radius:6px;background:#dce3f5}
#scrParts .pl-split i.pl-lit{background:linear-gradient(155deg,#15dcda,#0677d8);box-shadow:inset 0 -4px #023a8336}
#scrParts .pl-stats{display:grid;gap:8px}
#scrParts .pl-stats>div{--c:#6640cc;--b:#f0eaff;display:grid;grid-template-columns:1fr auto;align-items:center;padding:9px 12px;border-radius:13px;background:var(--b);color:var(--c);text-align:left;line-height:1.28;font-size:clamp(13px,3.8vw,18px);font-weight:800;gap:0 6px}
#scrParts .pl-stats>div:nth-child(2){--c:#007e74;--b:#cefaef}
#scrParts .pl-stats>div:nth-child(3){--c:#be3a12;--b:#ffecd7}
#scrParts .pl-stats b{font-weight:900;font-size:1.1em}
#scrParts .pl-stats em{height:6px;border-radius:9px;background:#fff;grid-column:1/-1;overflow:hidden;margin-top:6px}
#scrParts .pl-stats i{display:block;background:var(--c);width:100%;height:100%;border-radius:inherit;transform-origin:left}
#scrParts .pl-calc{display:grid;gap:3px;line-height:1.38;border-radius:17px;padding:13px 9px;background:linear-gradient(120deg,#21226c,#303695);color:white;font-size:clamp(16px,4.6vw,22px);font-variant-numeric:tabular-nums}
#scrParts .pl-calc strong{font-size:1.32em;font-weight:950;color:#ffdf45}
#scrParts .pe-math>span{color:#ff4c66}
#scrParts .pe-math>div:last-child{color:#0674cc;background:#dff6ff;border-radius:16px;padding:4px 17px}
#scrParts .pe-caption{background:#1a2049;color:white;display:grid;place-items:center;padding:11px 14px;min-height:65px;border-radius:17px;font-size:clamp(14px,3.9vw,17px);font-weight:700;text-wrap:balance}
#scrParts .pe-controls{gap:8px;padding:8px 9px;z-index:1;position:static}
#scrParts .pe-controls input{accent-color:var(--pl)}
#scrParts .pe-controls small{font-size:11px;white-space:nowrap;color:#444b71}
#scrParts .pe-controls .pl-reset{color:var(--pl);background:var(--bg);font-size:22px}
#scrParts .pe-controls .pl-voice{color:var(--pl);background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;width:52px;font-size:10px;gap:1px;border-radius:12px}
#scrParts .pl-voice[aria-pressed=false]{color:#545e76;background:#eef0f7}
#scrParts .pl-voice[aria-pressed=true] .pl-mute,#scrParts .pl-voice[aria-pressed=false] .pl-wave{display:none}
#scrParts .pl-pic .pl-drive{animation:pl-drive .68s cubic-bezier(.17,.88,.34,1.1)}
@keyframes pl-drive{from{transform:translateX(-58px)}}
#scrParts .pe-tabs button{display:flex;align-items:center;justify-content:center;gap:5px;min-height:43px;box-shadow:0 2px 7px #32348a09;border:1px solid #ffffffd6}
#scrParts .pe-tabs button b{display:grid;place-items:center;line-height:1;width:20px;height:20px;border-radius:50%;background:var(--bg);font-size:12px;color:var(--fg);font-variant-numeric:tabular-nums}
#scrParts .pe-tabs button.pe-now b{background:white}
#scrParts .pl-pic{filter:drop-shadow(0 3px 2px #11175322)}
#scrParts .pe-stage{overflow:auto;overscroll-behavior:contain;min-width:0}
#scrParts .pe-caption{min-width:0;line-height:1.42;text-wrap:pretty;word-break:keep-all;overflow-wrap:anywhere}
#scrParts .pe-controls input{appearance:none;background:linear-gradient(to right,var(--pl) 0,var(--pl2) var(--fill),#e4e9f5 var(--fill)) center / 100% 6px no-repeat;min-height:38px}
#scrParts .pe-controls input::-webkit-slider-thumb{appearance:none;background:var(--pl);width:17px;height:17px;border-radius:50%;border:2.5px solid white;box-shadow:0 1px 7px #1b31894d}
#scrParts .pe-controls input::-moz-range-thumb{background:var(--pl);width:14px;height:14px;border-radius:50%;border:2px solid white}
#scrParts .pe-controls .pl-voice{width:58px;white-space:nowrap;gap:1px}
#scrParts .pe-controls .pe-solid{border:1px solid #ffffff52}
#scrParts .pl-pic .pl-float{animation:pl-hover 2.5s ease-in-out infinite}
#scrParts .pl-pic .pl-bob{animation:pl-lift 1.9s ease-in-out infinite}
#scrParts .pl-pic .pl-fire{animation:pl-burn .52s ease-in-out infinite alternate}
#scrParts .pe-movie[data-paused] .pl-pic *{animation-play-state:paused}
@keyframes pl-hover{50%{transform:translateY(-5px) rotate(-3deg)}}
@keyframes pl-lift{50%{transform:translateY(4px) rotate(11deg)}}
@keyframes pl-burn{to{transform:scale(1.06,1.19) skewX(-5deg)}}
@media(prefers-reduced-motion:reduce){#scrParts .pl-pic *{animation:none!important}}
@media(max-width:359px),(max-height:720px){
 #scrParts .pe-tabs button{gap:3px;font-size:12px}
 #scrParts .pe-controls small{font-size:10px}
 #scrParts .pe-movie{gap:7px;padding:7px 9px}
 #scrParts .pl-board{padding:12px 10px;gap:8px}
 #scrParts .pl-note{font-size:14px;line-height:1.52;padding:10px}
 #scrParts .pe-stage{min-height:320px}
 #scrParts .pl-pic{height:86px}
 #scrParts .pe-caption{padding:8px 12px;font-size:14px;min-height:54px}
 #scrParts .pe-controls{gap:5px;padding:6px}
}
@media(orientation:portrait){
 #scrParts .pe-movie{min-height:calc(100dvh - 65px - env(safe-area-inset-top));display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;align-content:start}
 #scrParts .pe-stage{max-height:calc(100dvh - 234px - env(safe-area-inset-top) - env(safe-area-inset-bottom));min-height:310px}
 #scrParts .pl-board{flex:1 0 auto}
 #scrParts .pe-controls{position:sticky;bottom:env(safe-area-inset-bottom)}
}
@media(orientation:portrait) and (max-height:745px){
 #scrParts .pl-stats{gap:4px}
 #scrParts .pl-stats>div{padding:5px 9px}
 #scrParts .pl-stats em{margin-top:4px}
 #scrParts .pl-calc{padding:8px;gap:0}
 #scrParts .pl-art>span{padding-bottom:8px;font-size:14px}
 #scrParts .pl-pic{height:78px}
 #scrParts .pe-stage{min-height:310px}
}
@media(orientation:landscape) and (max-height:550px){
 #scrParts .pe-tabs button{min-height:36px}
 #scrParts .pe-movie{max-width:840px;padding:4px 10px;gap:4px}
 #scrParts .pe-stage{display:grid;grid-template-columns:29% minmax(0,1fr);align-items:stretch;min-height:0;border-radius:16px;overflow-y:auto}
 #scrParts .pl-art{display:flex;flex-direction:column;justify-content:center}
 #scrParts .pl-pic{width:155%;height:clamp(66px,26dvh,136px);margin-inline:-27.5%}
 #scrParts .pl-art>span{font-size:14px;padding:1px 7px 6px}
 #scrParts .pl-art{position:sticky;top:0;max-height:calc(100dvh - 126px)}
 #scrParts .pl-board{padding:6px 10px;gap:5px;justify-content:safe center}
 #scrParts .pl-board h2{font-size:16px}
 #scrParts .pe-caption{min-height:25px;padding:5px 10px;font-size:13px;border-radius:10px}
 #scrParts .pl-board .pl-note,#scrParts .pl-board .pe-compare{font-size:14px;padding:6px 8px;line-height:1.32}
 #scrParts .pl-stats{gap:3px}
 #scrParts .pl-stats>div{font-size:12px;padding:4px 9px;grid-template-columns:1fr auto 1fr;gap:8px}
 #scrParts .pl-stats em{grid-column:3;margin-top:0}
 #scrParts .pl-calc{display:block;font-size:15px;padding:6px}
 #scrParts .pl-calc strong{font-size:16px;margin-left:6px}
 #scrParts .pl-split{height:17px}
 #scrParts .pe-controls{padding:3px 7px;gap:9px}
 #scrParts .pe-controls .pl-voice{width:85px;flex-direction:row;gap:5px}
}
#scrParts .pl-risks{display:grid;gap:8px}
#scrParts .pl-risk{--wash:#edf2ff;--accent:#254fac;display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:9px;padding:9px 12px;color:var(--accent);background:var(--wash);border-radius:15px;border:2px solid transparent;font-size:16px;text-align:left;font-weight:850}
#scrParts .pl-risk.ri2{--wash:#d8fff0;--accent:#026148}
#scrParts .pl-risk.ri3{--wash:#ffe9ee;--accent:#ab2146}
#scrParts .pl-risk.is-focus{border-color:var(--accent);box-shadow:0 3px 7px #21215315}
#scrParts .pl-risk strong{font-size:14px;background:#fffd;padding:3px 7px;border-radius:9px}
#scrParts .pl-risk em{font-style:normal;display:inline-block;margin-left:5px;font-size:10px;font-weight:800}
#scrParts .pe-controls .pl-speed{background:var(--bg);color:var(--fg);font-size:12px;letter-spacing:-.03em;width:44px;padding:0}
#scrParts .pe-done{display:flex;flex-direction:column;gap:8px;padding:10px 11px 4px;border-radius:18px;background:#fffffff2;border:1px solid #e4ebf3;box-shadow:0 4px 14px #1b355b10;position:relative;z-index:2}
#scrParts .pe-done[hidden]{display:none!important}
#scrParts .pe-done-h{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:900;color:#1c2747;letter-spacing:-.01em}
#scrParts .pe-done-ic{flex:0 0 auto;width:22px;height:22px;border-radius:50%;background:#10b981;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(16,185,129,.32)}
#scrParts .pe-done-ic svg{width:13px;height:13px;fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
#scrParts .pe-done-b{display:flex;gap:7px}
#scrParts .pe-done-b button{flex:1 1 0;min-width:0;min-height:46px;padding:0 6px;border-radius:14px;border:1.4px solid #d9e3f2;background:#fff;color:#2b3a58;font-family:inherit;font-size:13.5px;font-weight:900;letter-spacing:-.025em;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap}
#scrParts .pe-done-b button.pe-done-next{flex:1.55 1 0;border-color:var(--pl);color:#fff;background:linear-gradient(120deg,var(--pl),var(--pl2));box-shadow:0 4px 12px #3634a233}
#scrParts .pe-done-b button svg{width:16px;height:16px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
#scrParts .pe-movie .pe-controls{transition:transform .26s cubic-bezier(.3,.7,.3,1),opacity .2s ease}
#scrParts .pe-movie.ctl-away .pe-controls{transform:translateY(12px);opacity:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){#scrParts .pe-movie .pe-controls{transition:none}}
#scrParts .pe-controls{gap:6px}
#scrParts .pe-controls input{width:0}
#scrParts .pe-controls small{white-space:nowrap;letter-spacing:-.04em}
@media(max-width:374px){
 #scrParts .pe-controls{gap:4px;padding:6px}
 #scrParts .pe-controls button{width:36px;min-height:38px}
 #scrParts .pe-controls .pl-speed{width:40px}
 #scrParts .pe-controls .pl-voice{width:39px}
 #scrParts .pl-voice .pl-sound{font-size:8px}
}
@media(max-height:829px),(max-width:365px){
 #scrParts .pl-risk{padding:5px 7px;gap:5px;font-size:14px;grid-template-columns:26px minmax(0,1fr) auto}
 #scrParts .pl-risk strong{font-size:12px}
 #scrParts .pl-risk .pe-num{height:26px;width:26px}
 #scrParts .pl-risks{gap:5px}
}
@media(orientation:landscape) and (max-height:550px){
 #scrParts .pl-risks{grid-template-columns:1fr 1fr}
 #scrParts .pl-risk{grid-template-columns:26px 1fr;gap:2px 6px;line-height:1.25}
 #scrParts .pl-risk strong{grid-column:2;width:max-content}
 #scrParts .pl-risk .pe-num{grid-row:span 2}
}
`;


export function movie(root,q,choice,playIcon,pauseIcon,opts){
  opts=opts||{};
  if(!document.getElementById('partLessonStyle')){
    const sheet=document.createElement('style');
    sheet.id='partLessonStyle';sheet.textContent=lessonStyle.replaceAll('#scrParts',':is(#scrParts,#lifeVod)');document.head.append(sheet);
  }
  const list=slides(q,choice);
  let duration=0;
  for(const f of list){ f.start=duration;duration+=f.seconds; }
  duration=Math.round(duration*1000)/1000;
  const names=['1 핵심','2 '+(q.m?'계산':'풀이'),'3 정답·함정'];
  root.innerHTML=`<div class="pe-tabs" role="group" aria-label="풀이 단계">${names.map((name,i)=>`<button type="button" data-phase="${i}"><b>${i+1}</b>${name.slice(2)}</button>`).join('')}</div>
    <div class="pe-stage pe-card"></div><div class="pe-caption"></div>
    <div class="pe-done" role="status" hidden>
      <div class="pe-done-h"><span class="pe-done-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5.2 12.6 10 17.4 19 7.8"/></svg></span><b>영상 해설을 다 들었어요</b></div>
      <div class="pe-done-b">${opts.onNext?`<button type="button" class="pe-done-next"><span>${esc(opts.nextLabel||"다음 문제")} 보기</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></button>`:""}<button type="button" class="pe-done-again"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6M4.2 10a8 8 0 1 1 1.5 7"/></svg>다시 듣기</button><button type="button" class="pe-done-list"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>${esc(opts.backLabel||"목록으로")}</button></div>
    </div>
    <div class="pe-controls"><button type="button" class="pe-solid" aria-label="일시정지">${pauseIcon}</button>
      <input aria-label="영상 진행" type="range" min="0" max="${duration}" step="0.05" value="0">
      <small></small><button type="button" class="pl-speed" aria-label="재생 속도"></button><button type="button" aria-label="처음부터 재생" class="pl-reset"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v6h6M4.2 10a8 8 0 1 1 1.5 7"/></svg></button>
      <button type="button" class="pl-voice"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"><path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path class="pl-wave" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="pl-mute" d="M16 9l6 6m0-6-6 6"/></svg><span class="pl-sound"></span></button></div>`;
  const stage=root.querySelector('.pe-stage'), caption=root.querySelector('.pe-caption');
  const tabs=[...root.querySelectorAll('[data-phase]')];
  const bar=root.querySelector('input'),time=root.querySelector('.pe-controls small');
  const voice=narration(root,list);
  const [toggle,speed,restart,audio]=root.querySelectorAll('.pe-controls button');
  const done=root.querySelector('.pe-done'), doneNext=done&&done.querySelector('.pe-done-next'),
    doneAgain=done&&done.querySelector('.pe-done-again'), doneList=done&&done.querySelector('.pe-done-list');
  const host=(root.closest&&root.closest('#lifeVod'))||root;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t=0,playing=false,raf=0,active=-1,items=[],cuts=[],bars=[],dragging=false,ended=false,ctlTimer=0;
  let media,canvas,ctx,disposed=false,filmLead=0,filmStart=0;
  /* 2026-12-24: 재생 중 마지막 조작 2초 뒤 하단 재생바 자동 숨김 · 완료 시 완료 액션 바 */
  function showBar(){
    clearTimeout(ctlTimer);
    root.classList.remove('ctl-away');
    if(disposed||!playing||ended)return;
    ctlTimer=setTimeout(function(){
      if(disposed||!playing||ended||document.hidden)return;
      if(root.querySelector('.pe-controls:hover')||root.querySelector('.pe-controls :focus-visible')){showBar();return;}
      root.classList.add('ctl-away');
    },2000);
  }
  function wake(){showBar();}
  host.addEventListener('pointerdown',wake,{passive:true});
  host.addEventListener('pointermove',wake,{passive:true});
  host.addEventListener('focusin',wake);
  host.addEventListener('keydown',wake);
  function hideDone(){
    if(!ended&&!root.hasAttribute('data-ended'))return;
    ended=false; root.removeAttribute('data-ended'); if(done)done.hidden=true; showBar();
  }
  function finishDone(){
    ended=true; root.setAttribute('data-ended','');
    if(done)done.hidden=false;
    showBar();
  }
  // Optional photographic examples never block the original graphics or audio.
  if(window.CaseMedia){
    try{media=window.CaseMedia.create(q.t||q.k||'',q.q);}catch{}
  }else import('/case-media.js?v=20261221e').then(()=>{
    if(disposed)return;
    media=window.CaseMedia.create(q.t||q.k||'',q.q);
    draw();
  }).catch(()=>{});
  function releaseMedia(){
    const activeMedia=media;
    media=null;
    try{activeMedia?.destroy();}catch{}
  }
  function pauseMedia(){
    try{media?.pause();}catch{releaseMedia();}
  }
  function paintCase(f,k){
    if(!media||!canvas)return;
    try{
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const scale=Math.min(devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*scale))canvas.width=Math.round(w*scale);
      if(canvas.height!==Math.round(h*scale))canvas.height=Math.round(h*scale);
      const running=playing&&!dragging&&!reduce;
      // The opening shot can move while the first narration sample decodes.
      if(k===0 && running && !voice.ready && filmStart)
        filmLead=Math.min(1.6,(performance.now()-filmStart)*voice.rate/1000);
      const painted=media.draw(ctx,0,0,canvas.width,canvas.height,{
        time:t-f.start+(k===0?filmLead:0),playing:running,rate:voice.rate,text:k===0&&q.m?q.q:f.caption,step:k
      });
      if(!painted)ctx.clearRect(0,0,canvas.width,canvas.height);
      canvas.parentElement.classList.toggle('pl-photo',!!painted);
    }catch{
      canvas.remove();canvas=null;
      stage.querySelector('.pl-art').classList.remove('pl-photo');
      releaseMedia();
    }
  }
  const resize=()=>{if(!disposed&&!playing)draw();};
  window.addEventListener('resize',resize);
  function draw(){
    let k=0;
    while(k+1<list.length && list[k+1].start<=t) k++;
    const f=list[k], fraction=clamp((t-f.start)/f.seconds);
    if(caption.textContent!==f.caption)caption.textContent=f.caption;
    if(active!==k){
      root.dataset.page=f.phase;
      active=k;
      stage.innerHTML=f.render();
      canvas=null;
      // Hazard contrasts rely on the specific pictogram (e.g. a cracked wall).
      if((f.phase===0&&f.fallback!=='burst')||['case','ask','solution'].includes(f.fallback)){
        canvas=document.createElement('canvas');
        canvas.setAttribute('aria-hidden','true');
        ctx=canvas.getContext('2d');
        stage.querySelector('.pl-art').append(canvas);
      }else pauseMedia();
      stage.scrollTop=0;
      items=[...stage.querySelectorAll('[data-in]')];
      bars=[...stage.querySelectorAll('[data-scale]')];
      cuts=[...stage.querySelectorAll('[data-cut]')];
      tabs.forEach((b,i)=>{
        b.classList.toggle('pe-now',i===f.phase);
        b.setAttribute('aria-pressed',String(i===f.phase));
      });
    }
    paintCase(f,k);
    const showAll=reduce||!playing;
    for(const node of items){
      // Keep the opening question readable while the audio context wakes up.
      const p=showAll||(k===0&&node.classList.contains('pl-question'))?1:1-(1-clamp((fraction-Number(node.dataset.in))*7))**3;
      if(node._visible===p)continue;
      node._visible=p;
      node.style.opacity=String(p);
      node.style.translate=`0 ${(1-p)*10}px`;
    }
    for(const bar of bars)bar.style.transform=`scaleX(${Number(bar.dataset.scale)*(showAll?1:clamp((fraction-.12)*2.4))})`;
    for(const line of cuts)line.style.transform=`rotate(-10deg) scaleX(${showAll?1:clamp((fraction-.17)*7)})`;
    const position=Math.floor(t*20);
    if(bar._tick!==position){
      bar._tick=position;
      if(!dragging)bar.value=t;
      bar.style.setProperty('--fill',(100*t/duration)+'%');
    }
    const tick=clock(t)+' / '+clock(duration);
    if(time.textContent!==tick)time.textContent=tick;
  }
  function frame(){
    if(!dragging)t=Math.min(duration,voice.now());
    draw();
    if(t>=duration){setPlaying(false);finishDone();}
    else if(playing)raf=requestAnimationFrame(frame);
  }
  function setPlaying(next){
    cancelAnimationFrame(raf);
    if(!next&&playing&&!dragging&&t<duration)t=Math.min(duration,voice.now());
    playing=next;
    if(next){
      hideDone();
      if(t>=duration)t=0;
    }
    root.toggleAttribute('data-paused',!next);
    toggle.innerHTML=next?pauseIcon:playIcon;
    toggle.setAttribute('aria-label',next?'일시정지':'재생');
    if(next&&!dragging){
      filmStart=t===0?performance.now():0;
      if(!t)filmLead=0;
      voice.play(t);
    }else {voice.stop();pauseMedia();}
    showBar();
    draw();
    if(playing)raf=requestAnimationFrame(frame);
  }
  function seek(value){
    filmLead=filmStart=0;
    t=Math.max(0,Math.min(duration,value));
    if(t>=duration){setPlaying(false);finishDone();return;}
    hideDone();
    if(playing&&!dragging)voice.play(t);
    draw();
  }
  tabs.forEach((b,i)=>b.onclick=()=>seek(list.find(f=>f.phase===i).start));
  const rates=[1,1.15,1.3,1.5];
  function showRate(){
    speed.textContent=voice.rate+'×';
    speed.setAttribute('aria-label','재생 속도 '+voice.rate+'배');
  }
  showRate();
  speed.onclick=()=>{
    if(playing) t=Math.min(duration,voice.now());
    voice.setRate(rates[(rates.indexOf(voice.rate)+1)%rates.length]);
    showRate();
    if(playing)setPlaying(t<duration);
  };
  toggle.onclick=()=>{showBar();setPlaying(!playing);};
  restart.onclick=()=>{hideDone();seek(0);if(!playing)setPlaying(true);showBar();};
  audio.onclick=()=>{
    if(playing&&!dragging)t=Math.min(duration,voice.now());
    const retry=voice.toggle();
    if(retry||playing)setPlaying(true);
    showBar();
  };
  if(doneNext&&opts.onNext)doneNext.onclick=function(){hideDone();try{opts.onNext();}catch(e){}};
  if(doneAgain)doneAgain.onclick=function(){hideDone();seek(0);setPlaying(true);showBar();};
  if(doneList)doneList.onclick=function(){hideDone();try{if(opts.onBack)opts.onBack();else history.back();}catch(e){}};
  bar.onpointerdown=()=>{dragging=true;voice.stop();};
  const release=()=>{
    if(!dragging)return;
    dragging=false;
    seek(Number(bar.value));
  };
  bar.onchange=bar.onpointerup=bar.onpointercancel=bar.onlostpointercapture=release;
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
  return ()=>{
    disposed=true;playing=false;voice.stop();cancelAnimationFrame(raf);
    clearTimeout(ctlTimer);
    host.removeEventListener('pointerdown',wake);
    host.removeEventListener('pointermove',wake);
    host.removeEventListener('focusin',wake);
    host.removeEventListener('keydown',wake);
    document.removeEventListener('visibilitychange',onHide);
    window.removeEventListener('resize',resize);
    releaseMedia();
  };
}
