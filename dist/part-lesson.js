// 파트별 공략 해석 영상. 같은 장면 목록에서 도표, 한국어 해설, 탐색 시간을 만든다.
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=v=>Math.min(1,Math.max(0,v));
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const mark=v=>esc(v).replace(/(\d[\d,]*(?:\.\d+)?(?:%|‰|만 원|억 원|원|명|일|년|회|배|개월|세)|옳지 않은|잘못|틀린|아닌|가장 적절한|맞지 않는|옳은 것|이상|미만|초과)/g,'<mark>$1</mark>');
const digits='영일이삼사오육칠팔구';
const countNames=['','한','두','세','네','다섯','여섯','일곱','여덟','아홉','열'];
function korean(value){
  const [whole,fraction]=String(value).replaceAll(',','').split('.');
  let n=Number(whole),out='';
  if(!Number.isSafeInteger(n)||n>=1e16)return value;
  for(let j=0;n>0;j++,n=Math.floor(n/10000)){
    let part=n%10000,word='';
    for(let i=0;part>0;i++,part=Math.floor(part/10)){
      const d=part%10;
      if(d)word=(i&&d===1?'':digits[d])+['','십','백','천'][i]+word;
    }
    if(word)out=word+['','만','억','조'][j]+' '+out;
  }
  return (out.trim()||'영')+(fraction?' 점 '+[...fraction].map(d=>digits[d]).join(' '):'');
}
export function spoken(s){
  return String(s).replace(/([①②③④])/g,m=>' '+digits['①②③④'.indexOf(m)+1]+' 번 ')
    .replace(/(\d),(?=\d{3}(?!\d))/g,'$1')
    .replace(/(\d+)\s*만\s*원/g,(_,n)=>korean(Number(n)*10000)+' 원')
    .replace(/(\d+)\/(\d+)/g,(_,u,v)=>korean(v)+' 분의 '+korean(u))
    .replace(/(\d+)(칸|배)/g,(m,n,unit)=>countNames[n]?countNames[n]+' '+unit:m)
    .replace(/(\d+)~(?=[\d])/g,'$1에서 ').replace(/(\d+)(과|와) /g,'$1, ')
    .replace(/\d+(?:\.\d+)?/g,korean)
    .replace(/CI/g,'씨아이').replace(/IRP/g,'아이알피').replace(/A/g,'에이').replace(/B/g,'비')
    .replace(/[×÷+−=→%‰<>·]/g,c=>({'×':' 곱하기 ','÷':' 나누기 ','+':' 더하기 ','−':' 빼기 ','=':' 은 ','→':', 이어서 ','%':' 퍼센트','‰':' 퍼밀','<':' 미만 ','>':' 초과 ','·':', ' }[c]))
    .replace(/[‘’“”'"]/g,'').replace(/\s+/g,' ').trim();
}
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
const pictures={home,car,shield,heart,scale,chart,person,ship,date,paper,coin,cash,hospital,fire};
function symbol(q){
  const t=q.t+' '+(q.k||'');
  for(const [pattern,id] of [[/화재|주택|건물|재물|잔존|시가|부동산/,'home'],[/운전|차량|자동차|교통|대물/,'car'],[/해상|선박|운송/,'ship'],[/실손|입원|치료|치아|질병|수술|간병/,'hospital'],[/생명|사망|장해|진단|상해|암 |종신|태아/,'heart'],[/법|규제|위반|의무|금지|형사|처벌|분쟁/,'scale'],[/기간|시효|철회|연령|시기|기한|일수/,'date'],[/설계사|모집|대리|수익자|계약자|소비자/,'person'],[/비율|이율|투자|위험|손해율|변액|복리|산출/,'chart'],[/금액|보험료|보험금|분담|보상|연금|환급|저축|대출/,'cash'],[/계약|청약|약관|증권/,'paper']]){
    if(pattern.test(t))return id;
  }
  return 'shield';
}
function scene(q,phase,index){
  const id=symbol(q),success=phase===2;
  const lead=success?(index%2?'shield':'paper'):phase===1&&q.m?['chart','cash','chart',id][index%4]:id;
  const extra=success?(q.m||lead==='shield'?'coin':'shield'):q.t.includes('화재')&&phase===0?'fire':phase===1&&!q.m?(id==='paper'?'person':'paper'):q.m?'coin':id==='heart'?'hospital':'shield';
  const main=pictures[lead],side=pictures[extra],pop=extra==='fire';
  const sparks=Array.from({length:13},(_,i)=>{
    const x=(i*83+index*31)%330+5,y=9+(i*31+index*13)%84;
    return i%2?circ(x,y,2+i%3,'#ffffff69'):g(`translate(${x} ${y}) scale(${.42+(i%4)*.14})`,p('M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z','#fffdb1','none'));
  }).join('');
  return `<svg class="pl-pic" aria-hidden="true" viewBox="0 0 340 117" stroke-linejoin="round" stroke-linecap="round">
    ${circ(170,63,86,'#fff1')}${circ(170,62,60,'#ffffff29')}${sparks}
    ${p('M-260 87Q52 49 118 84T233 83Q298 46 600 78V120H-260Z','#ffffff22','none')}
    ${p('M-260 98Q66 76 177 98T600 91V120H-260Z','#17177744','none')}
    <ellipse cx="170" cy="101" rx="84" ry="10" fill="#15206740"/>
    ${g('translate(144 58)',g('',main,'pl-float'))}
    ${g(pop?'translate(185 74) scale(1.03)':'translate(205 72) rotate(9) scale(.79)',g('',side,pop?'pl-fire':'pl-bob'))}
    ${g('translate(86 62) rotate(-16) scale(.44)',q.m?coin:paper,'pl-side')}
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
function shortLines(text){
  const out=[];
  for(const sentence of text.split(/(?<=[.!?])\s+|\n+/).filter(Boolean)){
    if(out.length&&out.at(-1).length+sentence.length<72)out[out.length-1]+=' '+sentence;
    else out.push(sentence);
  }
  return out;
}
export function slides(q,choice){
  const {m,a,o,t}=q,wrong=choice!==a,fire=t==='화재보험 80% 기준',frames=[];
  const negative=!m&&/않은|않는|않게 설명|사실과 다른|옳지|틀린|틀렸|잘못|아닌|볼 수 없|적절하지|거리가 먼|해당하지|보기 어려운/.test(q.q.split('\n')[0]);
  const exception=negative&&/해당하지 않|보상하지 않|아닌|거리가 먼|볼 수 없|보기 어려운/.test(q.q.split('\n')[0]);
  function add(phase,title,body,caption,voice=caption,fallback,minimum=6){
    const speech=spoken(voice);
    const seconds=Math.max(minimum,Math.ceil(speech.replace(/\s/g,'').length/5.3+.5));
    const content=`<div class="pl-art">${scene(q,phase,frames.length)}<span>${esc(t)}</span></div><div class="pl-board"><h2>${esc(title)}</h2>${body}</div>`;
    frames.push({phase,seconds,content,caption,speech,fallback});
  }
  if(m){
    const lead=focus[t],data=chartBars(m.v);
    const first=fire?'불이 난 집, 얼마나 받을까?':'어떤 값을 구할까요?';
    add(0,first,box(q.q,'pl-question',.02),lead,lead,fire?'fireStart':'math',10);
    const given=m.v.map(([k,v])=>k+' '+v).join(', ');
    add(0,fire?'집값과 가입금액을 나눠 봐요':'주어진 조건',data,
      fire?'집값, 가입금액, 손해액은 각각 다른 숫자예요.':m.f,
      `${given}. ${fire?'세 금액이 전부 다르죠? 집값의 팔십 퍼센트를 먼저 구할게요.':'적용할 계산식은, '+m.f+'입니다.'}`,fire?'fireRule':'conditions',9);
    const ratioAt=m.r&&m.w.findIndex(([l,r])=>/\/|÷/.test(l+r)||(/%/.test(r)&&!l.includes('×')));
    let shown=false;
    m.w.forEach(([left,right],i)=>{
      if(m.r&&!shown&&i===(ratioAt<0?m.w.length-1:ratioAt)){
        const [x,y,u,v]=m.r,n=val(u),d=val(v),factor=fmt(val(x)/n);
        add(1,'비율을 한눈에',fraction(m.r),
          `분자와 분모를 각각 같은 수(${factor})로 나누면 ${v}분의 ${u}이 돼요.`,
          `${fire?'가입금액을 방금 구한 기준액으로 나눠요. ':''}${y}분의 ${x}. 위아래를 같은 수, ${factor}${/[일삼육칠팔십백천만억]$/.test(korean(factor))?'으로':'로'} 나누면, ${v}분의 ${u}. ${d<=20?`똑같이 ${v}칸으로 나눈 것 중 ${u}칸이죠.`:''}`,'ratio',9);
        shown=true;
      }
      let title=`계산 ${i+1} / ${m.w.length}`,cue=left+' = '+right;
      let body=key(m.f)+equations(left,right);
      let talk=`${i?'이어서':'먼저'}, ${left.replace(/(.+) < (.+) → 보상액/,'손해액 $1, 한도 $2. 손해액 쪽이 더 작죠')}. 계산하면 ${right}${right.endsWith('원')?'입니다.':'이 나와요.'}`;
      if(fire){
        const [[,price],[,insured],[,loss]]=m.v,[,,u,v]=m.r,base=m.w[0][1];
        if(i===0){
          title='집값의 80%가 기준이에요';
          body=chartBars([['집값',price],['기준액',base],['가입금액',insured]])+equations(left,right);
          cue=`가입금액 ${insured}은 기준액 ${base}보다 적어요.`;
          talk=`집값 ${price}에 팔십 퍼센트를 곱하면, 기준액은 ${base}입니다. ${insured}만 가입했으니 기준에 못 미치죠.`;
        }else if(i===1){
          title='손해액에 가입 비율을 곱해요';
          body=key('손해액 × 가입금액 ÷ 기준액')+equations(left,right)+dots(+u,+v);
          cue=`손해액 ${loss} 중 ${v}분의 ${u}만 보상받아요.`;
          talk=`${cue} 여기서 손해액에 팔십 퍼센트를 또 곱하면 안 돼요. 이미 기준액에 반영했거든요.`;
        }else{
          const piece=fmt(val(loss)/Number(v))+'만 원';
          title=`한 칸은 ${piece}`;
          body=dots(+u,+v)+equations(left,right);
          cue=`${v}칸 중 ${u}칸을 합치면 ${right}이에요.`;
          talk=`${loss}을 ${v}등분하면 한 칸이 ${piece}이죠. 이걸 ${u}배 하면 ${right}입니다.`;
        }
      }
      add(1,title,body,cue,talk,fire&&i===0?'fireBase':i===0?'rule':i===1?'numbers':'check',8);
    });
  }else{
    const criteria=negative?'틀린 설명이나 예외를 찾는 문제예요.':'조건을 만족하는 보기를 찾아볼게요.';
    const dist=wrong?choice:(a+1)%4;
    const title=exception?'예외는 어느 쪽일까요?':negative?'어디가 틀렸을까요?':'무엇을 묻고 있을까요?';
    add(0,title,box(q.q,'pl-question',.02),criteria,criteria+' '+q.q,exception?'outside':negative?'wrong':'right',10);
    add(0,wrong?'내가 고른 보기':'다른 보기와 비교해요',option(q,dist,wrong?'내 선택':'비교할 보기',true),exception?'조건에 해당하는 보기는 제외하세요.':negative?'이 문장이 맞는 설명이라면 선택에서 제외해요.':'이 보기와 정답이 어떻게 다른지 살펴보세요.',
      `${dist+1}번부터 볼게요. ${o[dist]}. ${exception?'이 보기는 조건에 해당하므로 제외합니다.':negative?'이건 맞는 설명이라, 문제에서 찾는 답은 아니에요.':'이 보기는 문제의 조건과 맞지 않아요.'}`,'compare',9);
    const blocks=shortLines(q.e);
    blocks.forEach((text,i)=>{
      add(1,i?'조건을 더 살펴보면':'정답을 가르는 기준',
        (q.k?key(q.k):'')+box(text,'pl-question',.03),q.k?`${q.k} · ${t}`:exception?'보기 중에서 범위를 벗어난 항목을 찾으세요.':negative?'잘못된 표현을 올바른 설명과 대조해 보세요.':'이 기준을 보기에 적용해 보세요.',
        text,q.ref&&i===0?'proof':i===0?'rule':null,Math.max(6,Math.ceil(20/blocks.length)));
    });
    add(1,'두 보기를 비교해요',option(q,dist,wrong?'내가 고른 오답':'비교할 보기',true,.01)+option(q,a,exception?'예외이므로 정답':negative?'틀린 설명이므로 정답':'조건에 맞는 정답',false,.28),
      exception?'적용 범위에서 벗어난 항목이 정답이에요.':negative?'틀린 설명을 고르는 문제에서는 잘못된 문장이 정답이에요.':`${dist+1}번과 ${a+1}번의 차이를 확인하세요.`,
      `${a+1}번을 다시 들어 보세요. ${o[a]}. ${exception?'이 보기가 조건에서 벗어나므로 정답이에요.':negative?'이 설명이 틀렸기 때문에 정답이에요.':'이 설명이 조건에 맞습니다.'}`,exception?'outsideEnd':negative?'except':'conditions',8);
  }
  const verdict=wrong?`${choice+1}번을 골랐지만, 정답은 ${a+1}번입니다.`:`맞았어요. 정답은 ${a+1}번입니다.`;
  add(2,wrong?'내 답과 정답':'정답 확인', (wrong?option(q,choice,'내가 고른 답',true,.01):'')+
    option(q,a,exception?'정답 · 예외':negative?'정답 · 틀린 설명':'정답',false,.18),verdict,
    verdict+(m?' '+o[a]+'이죠.':exception?' 어떤 조건에서 제외됐는지 기억해 두세요.':negative?' 틀린 문장을 그대로 외우지 않도록 조심하세요.':' '+(q.k||t)+'의 핵심을 기억해 두세요.'),'answer',7);
  let trap=q.c;
  if(fire){
    const [[,price],[,insured],[,loss]]=m.v;
    const error=val(loss)*val(insured)/val(price);
    trap=`집값 전체로 나누면 ${fmt(error)}만 원이 나와요. 분모는 집값의 80%인 ${m.w[0][1]}입니다.`;
  }
  add(2,fire?'분모를 바꾸면 왜 틀릴까?':'헷갈리기 쉬운 부분',box(trap,'pl-trap',.02)+(m?key(m.f):''),
    fire?`기준액 → 가입 비율 → 보상액 ${o[a]}`:`정답 ${a+1}번 · ${t}`,trap,fire?'fireTrap':m?'check':'review',9);
  const spare=Math.max(0,60-frames.reduce((n,f)=>n+f.seconds,0));
  frames.forEach((f,i)=>{f.seconds+=Math.floor(spare/frames.length)+(i<spare%frames.length?1:0);});
  return frames;
}

// 한국어 합성이 없는 기기에서는 앱의 기존 남성 강의 녹음 구간을 사용한다.
// 각 구간은 파일 번호, 시작 프레임, 프레임 수. 한 프레임은 24 ms.
const cues={
  outside:[1,338,304],outsideEnd:[1,4382,267],wrong:[1,0,338],right:[1,642,327],math:[1,969,387],rule:[1,3021,163],
  check:[1,4979,317],except:[1,4083,299],fireStart:[33,8579,253],
  fireRule:[33,5802,251],fireBase:[33,6716,110],fireTrap:[33,4848,156],
  compare:[0,1446,139],conditions:[0,1798,114],ratio:[0,1585,104],
  numbers:[0,2094,150],review:[0,1912,87]
};
let recordedIndex,ac;
const recorded=new Map();
function prime(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    if(!ac||ac.state==='closed') ac=new Audio();
    if(ac.state==='suspended')ac.resume().catch(()=>{});
  }catch{}
}
function loadTrack(number){
  if(!recorded.has(number)){
    const path=number?'vod-s8-'+String(number).padStart(2,'0'):'vod-m7-cues';
    // Keep only the compressed files. Decode just the MPEG frames for this phrase.
    if(recorded.size>=3)recorded.delete(recorded.keys().next().value);
    recorded.set(number,fetch('./'+path+'.mp3').then(res=>{
      if(!res.ok)throw Error('audio');
      return res.arrayBuffer();
    }).catch(e=>{recorded.delete(number);throw e;}));
  }
  return recorded.get(number);
}
async function clip(frame,q){
  if(frame.fallback==='proof'){
    if(!recordedIndex){
      try{
        const res=await fetch('./part-proof.json');
        if(res.ok)recordedIndex=await res.json();
      }catch{}
    }
    const proof=recordedIndex?.[q.ref];
    if(proof?.length)return proof;
    return [cues.rule];
  }
  if(frame.fallback==='answer')return [[0,...[[0,69],[301,60],[588,71],[895,68]][q.a]]];
  return cues[frame.fallback]?[cues[frame.fallback]]:[];
}
function narration(root,q){
  const btn=root.querySelector('.pl-voice'),indicator=root.querySelector('.pl-sound');
  const pref='parts.voice.v1';
  let enabled=true,token=0,source,utterance,timer,waiting=false,limit=0,failed=false;
  try{enabled=localStorage.getItem(pref)!=='off';}catch{}
  const synth=window.speechSynthesis;
  const available=()=>synth?.getVoices?.().filter(v=>/^ko\b/i.test(v.lang.replace('_','-')))||[];
  function label(text){
    indicator.textContent=text;
    btn.setAttribute('aria-pressed',String(enabled));
    btn.setAttribute('aria-label',enabled?'해설 음성 끄기':'해설 음성 켜기');
  }
  function stop(){
    ++token;
    clearTimeout(timer);
    if(utterance){
      utterance.onend=utterance.onerror=utterance.onstart=null;
      utterance=null;
      try{synth.cancel();}catch{}
    }
    if(source){source.onended=null;try{source.stop();}catch{}source=null;}
    waiting=false;
  }
  function say(frame,at=0){
    stop();
    if(!enabled){label('음소거');return;}
    const id=token;
    const done=()=>{if(id===token){waiting=false;clearTimeout(timer);utterance=null;}};
    const fallback=async()=>{
      if(id!==token)return;
      label('녹음 안내');
      if(!ac){label('자막');done();return;}
      try{
        const spans=await clip(frame,q);
        if(!spans.length){done();return;}
        for(const [n,start,len] of spans){
          if(id!==token)return;
          const bytes=await loadTrack(n);
          if(id!==token)return;
          const track=await ac.decodeAudioData(bytes.slice(start*144,(start+len)*144));
          if(id!==token)return;
          if(ac.state!=='running')throw Error('suspended');
          const offset=at*len*.024;
          await new Promise(resolve=>{
            source=ac.createBufferSource();
            source.buffer=track;source.connect(ac.destination);
            source.onended=resolve;
            source.start(0,offset,len*.024-offset);
          });
          at=0;
        }
      }catch{if(id===token)label('자막');}
      done();
    };
    waiting=true;limit=performance.now()+Math.max(6800,frame.seconds*1700*(1-at)+2500);
    if(!synth||!window.SpeechSynthesisUtterance||failed){fallback();return;}
    const speak=()=>{
      if(id!==token)return;
      try{
        const choices=available();
        const male=choices.find(v=>/인준|현수|남성|injoon|hyunsu|bongjin|gookmin|seoyeon-male|\bmale\b|ko-kr-x-kod/i.test(v.name));
        const voice=male||choices.find(v=>v.default)||choices.find(v=>v.localService)||choices[0];
        const text=frame.speech;
        // On seek, restart at a nearby word boundary instead of cutting through a number.
        let from=at<.1?0:text.lastIndexOf(' ',Math.floor(at*text.length))+1;
        if(from>=text.length-2)from=0;
        const u=utterance=new SpeechSynthesisUtterance(text.slice(from));
        u.lang='ko-KR';if(voice)u.voice=voice;
        u.rate=1;u.pitch=male?1:.93;u.volume=1;
        const unavailable=()=>{
          if(token!==id||utterance!==u)return;
          failed=true;clearTimeout(timer);
          u.onend=u.onerror=u.onstart=null;
          utterance=null;try{synth.cancel();}catch{}
          fallback();
        };
        u.onstart=()=>{if(token===id){clearTimeout(timer);label('음성 해설');}};
        u.onend=done;u.onerror=unavailable;
        timer=setTimeout(unavailable,2200);
        synth.speak(u);
      }catch{failed=true;fallback();}
    };
    label('음성 해설');
    if(available().length)speak();
    else timer=setTimeout(()=>{
      if(id!==token)return;
      if(synth.getVoices().length&&!available().length)fallback();
      else speak();
    },180);
  }
  function toggle(){
    enabled=!enabled;
    try{localStorage.setItem(pref,enabled?'on':'off');}catch{}
    if(enabled){prime();failed=false;}else stop();
    label(enabled?'음성 해설':'음소거');
    return enabled;
  }
  if(enabled){prime();available();}
  label(enabled?'음성 해설':'음소거');
  return {say,stop,toggle,busy:()=>waiting&&performance.now()<limit};
}

const lessonStyle=`
#scrParts.pe-watch{background:linear-gradient(165deg,#d9e9ff,#eee8ff 53%,#fff2e3);padding-bottom:0}
#scrParts .pe-movie{--pl:#5042de;--pl2:#088bdf;--bg:#eef1ff;--fg:#3420a7;--shadow:#3121a2;max-width:620px;gap:10px;padding:10px 13px calc(14px + env(safe-area-inset-bottom))}
#scrParts .pe-movie[data-page="1"]{--pl:#0655cf;--pl2:#00b1bf;--bg:#e0f8ff;--fg:#064894;--shadow:#06429d}
#scrParts .pe-movie[data-page="2"]{--pl:#8329ce;--pl2:#ef4677;--bg:#ffebf8;--fg:#8a1669;--shadow:#701a9b}
#scrParts .pe-tabs button{color:#3c476b;background:#ffffffb8;font-weight:900}
#scrParts .pe-tabs .pe-now,#scrParts .pe-controls .pe-solid{background:linear-gradient(120deg,var(--pl),var(--pl2));box-shadow:0 4px 12px #3634a233;color:white}
#scrParts .pe-stage{padding:0;border:0;border-radius:24px;gap:0;background:white;overflow:hidden;justify-content:flex-start;min-height:clamp(350px,54dvh,496px);box-shadow:0 9px 22px #423f9f20}
#scrParts .pl-art{position:relative;display:grid;place-items:center;background:linear-gradient(123deg,var(--pl),var(--pl2));overflow:hidden;flex:none}
#scrParts .pl-art>span{display:block;position:relative;color:white;font-size:clamp(15px,4.2vw,21px);font-weight:900;line-height:1.25;padding:0 9px 13px;text-shadow:0 1px 4px #14175da1}
#scrParts .pl-pic{overflow:visible;display:block;width:100%;height:clamp(94px,15.6dvh,151px)}
#scrParts .pl-board{flex:1;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:12px;padding:17px 15px;min-width:0;line-height:1.5}
#scrParts .pl-board h2{color:var(--fg);font-size:clamp(18px,5.1vw,24px);line-height:1.32;text-wrap:balance}
#scrParts .pl-note{background:var(--bg);border-radius:16px;font-size:clamp(15px,4.1vw,19px);font-weight:770;color:#182340;padding:14px;white-space:pre-line;line-height:1.65;letter-spacing:-.018em;text-wrap:pretty}
#scrParts .pl-board mark{box-decoration-break:clone;-webkit-box-decoration-break:clone;background:linear-gradient(transparent 50%,#ffdf58 50%);color:#1b2262;font-weight:920}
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
#scrParts .pl-pic .pl-float{animation:pl-hover 2.5s ease-in-out infinite}
#scrParts .pl-pic .pl-bob{animation:pl-lift 1.9s ease-in-out infinite}
#scrParts .pl-pic .pl-fire{animation:pl-burn .52s ease-in-out infinite alternate}
#scrParts .pe-movie[data-paused] .pl-pic *{animation-play-state:paused}
@keyframes pl-hover{50%{transform:translateY(-5px) rotate(-3deg)}}
@keyframes pl-lift{50%{transform:translateY(4px) rotate(11deg)}}
@keyframes pl-burn{to{transform:scale(1.06,1.19) skewX(-5deg)}}
@media(prefers-reduced-motion:reduce){#scrParts .pl-pic *{animation:none!important}}
@media(max-width:359px),(max-height:720px){
 #scrParts .pe-movie{gap:7px;padding:7px 9px}
 #scrParts .pl-board{padding:12px 10px;gap:8px}
 #scrParts .pl-note{font-size:14px;line-height:1.52;padding:10px}
 #scrParts .pe-stage{min-height:320px}
 #scrParts .pl-pic{height:86px}
 #scrParts .pe-caption{padding:8px 12px;font-size:14px;min-height:54px}
 #scrParts .pe-controls{gap:5px;padding:6px}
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
 #scrParts .pe-movie{max-width:840px;padding:4px 10px;gap:4px}
 #scrParts .pe-stage{display:grid;grid-template-columns:29% minmax(0,1fr);align-items:stretch;min-height:0;border-radius:16px;overflow-y:auto}
 #scrParts .pl-art{display:flex;flex-direction:column;justify-content:center}
 #scrParts .pl-pic{width:155%;height:clamp(66px,26dvh,136px);margin-inline:-27.5%}
 #scrParts .pl-art>span{font-size:14px;padding:1px 7px 6px}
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
`;


export function movie(root,q,choice,playIcon,pauseIcon){
  if(!document.getElementById('partLessonStyle')){
    const sheet=document.createElement('style');
    sheet.id='partLessonStyle';sheet.textContent=lessonStyle;document.head.append(sheet);
  }
  const list=slides(q,choice);
  let duration=0;
  for(const f of list){ f.start=duration;duration+=f.seconds; }
  duration=Math.ceil(duration);
  const names=['1 핵심','2 '+(q.m?'계산':'풀이'),'3 정답·함정'];
  root.innerHTML=`<div class="pe-tabs">${names.map((name,i)=>`<button type="button" data-phase="${i}">${name}</button>`).join('')}</div>
    <div class="pe-stage pe-card"></div><div class="pe-caption"></div>
    <div class="pe-controls"><button type="button" class="pe-solid" aria-label="일시정지">${pauseIcon}</button>
      <input aria-label="영상 진행" type="range" min="0" max="${duration}" step="0.05" value="0">
      <small></small><button type="button" aria-label="처음부터 재생" class="pl-reset">↺</button>
      <button type="button" class="pl-voice"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"><path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path class="pl-wave" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="pl-mute" d="M16 9l6 6m0-6-6 6"/></svg><span class="pl-sound"></span></button></div>`;
  const stage=root.querySelector('.pe-stage'), caption=root.querySelector('.pe-caption');
  const tabs=[...root.querySelectorAll('[data-phase]')];
  const bar=root.querySelector('input'),time=root.querySelector('.pe-controls small');
  const voice=narration(root,q);
  const [toggle,restart,audio]=root.querySelectorAll('.pe-controls button');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t=0,last=0,playing=false,raf=0,active=-1,items=[],cuts=[],bars=[],speaking=-1,dragging=false;
  function draw(){
    let k=0;
    while(k+1<list.length && list[k+1].start<=t) k++;
    const f=list[k], fraction=clamp((t-f.start)/f.seconds);
    if(active!==k){
      root.dataset.page=f.phase;
      active=k;
      stage.innerHTML=f.content;
      stage.scrollTop=0;
      caption.textContent=f.caption;
      items=[...stage.querySelectorAll('[data-in]')];
      bars=[...stage.querySelectorAll('[data-scale]')];
      cuts=[...stage.querySelectorAll('[data-cut]')];
      tabs.forEach((b,i)=>{
        b.classList.toggle('pe-now',i===f.phase);
        b.setAttribute('aria-pressed',String(i===f.phase));
      });
    }
    if(playing&&!dragging&&speaking!==k){
      speaking=k;
      voice.say(f,fraction);
    }
    const showAll=reduce||!playing;
    for(const node of items){
      const p=showAll?1:1-(1-clamp((fraction-Number(node.dataset.in))*7))**3;
      node.style.opacity=String(p);
      node.style.translate=`0 ${(1-p)*10}px`;
    }
    for(const bar of bars)bar.style.transform=`scaleX(${Number(bar.dataset.scale)*(showAll?1:clamp((fraction-.12)*2.4))})`;
    for(const line of cuts)line.style.transform=`rotate(-10deg) scaleX(${showAll?1:clamp((fraction-.17)*7)})`;
    bar.value=t;
    const tick=clock(t)+' / '+clock(duration);
    if(time.textContent!==tick)time.textContent=tick;
  }
  function frame(now){
    // Hold the illustrated step until its spoken explanation has finished.
    const end=list[active].start+list[active].seconds;
    if(dragging){last=now;raf=requestAnimationFrame(frame);return;}
    const next=t+Math.min(.25,Math.max(0,(now-last)/1000));
    t=Math.min(voice.busy()?end-.001:duration,next);
    last=now;draw();
    if(t>=duration)setPlaying(false);
    else if(playing)raf=requestAnimationFrame(frame);
  }
  function setPlaying(next){
    cancelAnimationFrame(raf);
    playing=next;
    root.toggleAttribute('data-paused',!next);
    if(!next){voice.stop();speaking=-1;}
    if(next && t>=duration)t=0;
    toggle.innerHTML=next?pauseIcon:playIcon;
    toggle.setAttribute('aria-label',next?'일시정지':'재생');
    last=performance.now();draw();
    if(next)raf=requestAnimationFrame(frame);
  }
  function seek(value){
    voice.stop();speaking=-1;
    t=value;last=performance.now();
    if(t>=duration)setPlaying(false);else draw();
  }
  tabs.forEach((b,i)=>b.onclick=()=>seek(list.find(f=>f.phase===i).start));
  toggle.onclick=()=>setPlaying(!playing);
  restart.onclick=()=>{seek(0);if(!playing)setPlaying(true);};
  audio.onclick=()=>{
    speaking=-1;
    if(voice.toggle()&&playing)draw();
  };
  bar.onpointerdown=()=>{dragging=true;voice.stop();speaking=-1;};
  const release=()=>{dragging=false;last=performance.now();draw();};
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
  return ()=>{playing=false;voice.stop();cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',onHide);};
}
