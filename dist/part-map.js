// 파트별 공략 지도. 세트 인덱스와 기존 답안은 읽기만 한다.
const routes = ['바람개비 섬','산호빛 해안','소나무 만','유리빛 항구','등대 언덕',
  '귤나무 섬','구름다리 만','노을진 항구','별빛 해안','황금 등대'];
const places = [[99,383],[291,332],[184,247],[80,153],[278,119]];
const styles = [
  ['#91ddff','#d3f7ff','#76dfec','#2db9ed','#3bdab3','#127e80','#ff6846'],
  ['#a2caff','#f5f2ff','#92e5f9','#7196f0','#5bdfce','#177993','#ff6d90'],
  ['#a7e5fa','#e7fcff','#7de9d9','#14bbca','#72da92','#0c8787','#ff9238'],
  ['#c2bafa','#fff4ff','#a6deff','#6494e6','#67d9bd','#347a9c','#9764ff'],
  ['#8ebafb','#fffee6','#70dceb','#21a9dc','#98d969','#178991','#ff7743'],
  ['#ffca9d','#fff5c4','#7ee1dd','#35b0c5','#86d757','#228675','#fc6937'],
  ['#a5daff','#ebf6ff','#91dedf','#448ad2','#53cf9a','#137987','#f76251'],
  ['#ffbc9f','#ffe7cd','#feaead','#a480d3','#f7ae63','#ba5279','#f74b5d'],
  ['#8491ec','#fcdffd','#a0bef9','#6862d8','#6dd5c5','#6254ae','#9876ed'],
  ['#ffca68','#fff6ce','#7ce5ee','#229bcf','#99df84','#0b9286','#fc6834']
];
const escape = s=> String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon = (d,w=20)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
const arrow=icon('M9 5l7 7-7 7'), back=icon('M15 5l-7 7 7 7');
const glass=icon('M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5.5 5.5',17);
const tick=icon('M5 12l5 5L20 7',14);
const homeIcon=icon('M3 10 12 3l9 7v10H15v-6H9v6H3Z',19);
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const at=(shape,x,y,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})">${shape}</g>`;
const use=(id,...args)=>at(`<use href="#sea-${id}"/>`,...args);
const gradient=(id,a,b,vertical=true)=>`<linearGradient id="sea-${id}" x2="${vertical?0:1}" y2="${vertical?1:0}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

// All decorative geometry shares the same viewBox as the five hit targets.
function art(s,page){
  const [sky,mist,tide,deep,leaf,shade,roof]=styles[(page+s*2)%styles.length];
  const defs=`<defs>
    ${gradient('sky',sky,mist)}
    ${gradient('sea',tide,deep)}
    ${gradient('grass','#dbf88a','#85d869')}
    ${gradient('leaves',leaf,shade)}
    ${gradient('sail','#fffef1','#d6f8ff')}
    ${gradient('paint','#ffb151',roof)}
    <g id="sea-tree">
      <ellipse cy="1" rx="8" ry="2.8" fill="#266551" opacity=".21"/>
      <path fill="#995b3c" d="M-2-3v-9h4v9Q0 0-2-3Z"/>
      <path fill="url(#sea-leaves)" d="M-9-12C-9-24-4-35 0-35S9-24 9-12C9-3-9-3-9-12Z"/>
      <path d="M-6-14Q-6-27-1-31" fill="none" stroke="#dbff8c" stroke-linecap="round" stroke-width="2.6" opacity=".65"/>
    </g>
    <g id="sea-pine">
      <ellipse rx="9" ry="2.6" fill="#164d3c" opacity=".19"/>
      <path d="M-2 0v-13h4V0" fill="#955132"/>
      <path d="M0-43-8-24H-5L-12-13H-8L-14-7Q0 0 14-7L8-13H12L5-24H8Z" fill="url(#sea-leaves)"/>
      <path d="M0-43-8-24H-5L-12-13H-8L-14-7L0-8Z" fill="#d2ff90" opacity=".38"/>
    </g>
    <g id="sea-palm">
      <path stroke="#ae6c32" stroke-width="4.2" stroke-linecap="round" d="M0 0Q-1-16-10-29" fill="none"/>
      <path d="M-10-28Q-24-45-36-25Q-26-28-21-24Q-32-22-29-8Q-23-19-10-24Q-14-17-6-12Q-5-23-10-28Q5-21 9-11Q15-25-1-28Q10-33 16-28Q9-45-9-32Q-10-44-21-43Z" fill="url(#sea-leaves)"/>
      <path d="M-9-28Q-25-40-34-28Q-18-31-9-28Q2-39 14-30Q9-43-9-33" fill="#b9ed62"/>
      ${circle(-10,-24,3,'#f6a22a')}${circle(-5,-25,3,'#ffcb59')}
    </g>
    <g id="sea-cloud" fill="white">
      <path d="M-33 2C-45 1-42-11-29-11C-28-21-23-23-14-22C-7-43 20-37 21-16C41-20 47 1 32 2Z"/>
      <path d="M-37-4Q-16 0 0-3Q13-6 39-5Q39 2 31 2H-33Z" fill="#d9f5ff"/>
    </g>
    <g id="sea-house">
      <path fill="#f4ae5c" d="M-17 0v-16L-4-30l21 11V-2Z"/>
      <path fill="#fffbda" d="M-17 0v-17L-6-29l12 13V0Z"/>
      <path fill="url(#sea-paint)" d="M-6-32H10L22-16H5Z"/>
      <path stroke="#cc4f38" fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="m-20-15 14-16L7-15H20"/>
      <path fill="#396586" d="M-9 0v-10q3-5 6 0V0Zm17-13h5v6H8z"/>
      ${circle(-6,-18,2.7,'#51b4df')}
    </g>
    <g id="sea-beacon">
      <ellipse rx="15" ry="4" fill="#447763" opacity=".34"/>
      <path d="m-13 0 6-47H7L13 0Q0 5-13 0" fill="#fffbe0"/>
      <path d="m-12-9 1.5-11H10.5L12-9Zm3-21 1-10H8L9-30Z" fill="${roof}"/>
      <path d="M3-44H7L13 0Q11 2 5 2" fill="#5a496a" opacity=".16"/>
      <rect x="-11" y="-48" width="22" height="5" rx="2.5" fill="#304e7b"/>
      <path d="M-7-48v-10H7v10Z" fill="#ffdc5d" stroke="#3e547a" stroke-width="2"/>
      <path d="M-12-58L0-68 12-58Z" fill="${roof}"/>
      <path d="M-3 2V-5Q0-9 3-5V2" fill="#314b66"/>
      ${circle(0,-67,2.5,'#ffc826')}
    </g>
    <g id="sea-mill">
      <path d="M-13 0-8-33H8L13 0Z" fill="#fffbeb"/>
      <path d="M-13-29Q-6-46 0-48Q6-46 13-29Z" fill="${roof}"/>
      <path d="M-4 0v-8q4-6 8 0v8" fill="#945442"/>
      <g transform="translate(0 -27)"><g class="is-spin">
      ${[0,90,180,270].map(n=>`<g transform="rotate(${n})"><path d="M0 0V-28" stroke="#8f6641" stroke-width="2"/><path d="M0-28H7L4-8H0Z" fill="#fff7cf" stroke="#dc9d5d" stroke-width=".8"/></g>`).join('')}
      ${circle(0,0,4,'#9f4827')}${circle(-.5,-.5,2.6,'#ffcb4f')}</g></g>
    </g>
    <g id="sea-shore">
      <ellipse rx="64" ry="25" cy="9" fill="#e2fdff" opacity=".36"/>
      <ellipse rx="56" ry="20" cy="11" fill="#1175a0" opacity=".27"/>
      <path d="M-52 0Q-50-16 0-17T52 2V10C50 30-48 34-52 11Z" fill="url(#sea-shoreColor)"/>
      <ellipse rx="52" ry="20" cy="1" fill="#ffe2a1"/>
      <ellipse rx="48" ry="17" cy="-3" fill="#58ac59"/>
      <ellipse rx="48" ry="16" cy="-6" fill="url(#sea-grass)"/>
      <path d="M-39 11Q-25 16-8 16" fill="none" stroke="#fff4cc" stroke-linecap="round" stroke-width="3.6"/>
      <path d="M-56 20Q-40 33-15 32M25 30Q42 28 53 19" fill="none" stroke="white" opacity=".83" stroke-width="1.9" stroke-linecap="round"/>
      ${circle(-32,2,3,'#ff7952')}${circle(-26,5,2.3,'#fff4d1')}${circle(34,2,3.3,'#ffcc3b')}
    </g>
    ${gradient('shoreColor','#f1bd6e','#db8a47')}
    <g id="sea-boat">
      <ellipse rx="23" ry="5" cy="5" fill="#0175ac" opacity=".18"/>
      <path d="M-2-32V0" stroke="#335977" stroke-width="1.8"/>
      <path d="M-1-32Q11-22 15-6L-1-4Z" fill="url(#sea-sail)"/>
      <path d="M-5-25-18-5H-5Z" fill="#ff8a47"/>
      <path d="M-20-3H20L12 4H-14Z" fill="#fff"/>
      <path d="M-14 4H12L15 1H-16Z" fill="#d85c40"/>
      <path d="M-25 7q8 2 16 0m10 1h16" fill="none" stroke="white" stroke-linecap="round" stroke-width="1.5"/>
    </g>
  </defs>`;
  const path='M99 383 C165 420 240 397 291 332 S288 244 184 247 S28 213 80 153 S188 143 278 119';
  const orchard=(i)=>{
    const tree=['tree','palm','pine'][(s+page+i)%3];
    const building=['house','mill','beacon','house','mill'][(i+page+s)%5];
    return `<g data-ring="${i}" class="is-ring">
      <ellipse cy="6" rx="65" ry="29" stroke="#fff4a3" stroke-width="8" fill="#ffe57366" opacity=".58"/>
      <ellipse cy="6" rx="65" ry="29" stroke="#fffbd2" stroke-width="3" fill="none"/></g>`+use('shore',0,0)+use(tree,-30,-6,.93)+use('tree',-17,-13,.78)+use('tree',33,-5,.68)+
      use(building,12,-7,building==='house'?1.18:.79)+use('tree',-38,-1,.55);
  };
  // Deterministic texture, so taps and orientation changes do not move the islands.
  const ripples=Array.from({length:43},(_,n)=>`<path d="M${(n*111+page*51)%397-9} ${97+(n*47)%348}q6 2 12 0t10 0" opacity="${.22+(n%4)*.1}"/>`).join('');
  return `<svg class="is-scene" viewBox="0 0 390 446" preserveAspectRatio="none" aria-hidden="true">
    ${defs}
    <path fill="url(#sea-sky)" d="M0 0H390V95H0Z"/>
    <g transform="translate(302 55)"><g class="is-bound">${circle(0,0,38,'#fff7ba59')}${circle(0,0,25,'#fffacf')}</g></g>
    ${use('cloud',50,83,1.28)}${use('cloud',250,75,.5)}${use('cloud',378,80,1.1)}
    <path d="M0 92V71Q26 82 43 74T90 70T133 75T180 71T250 86T332 78T390 68V92Z" fill="${deep}" opacity=".28"/>
    <path d="M0 85Q20 72 69 88Q108 84 129 77T179 89Q199 80 244 88T327 85Q375 65 390 81V96H0Z" fill="${shade}" opacity=".41"/>
    <path d="M0 91H390V446H0Z" fill="url(#sea-sea)"/>
    <g fill="none" stroke="#346391" stroke-width="1.8" stroke-linecap="round" opacity=".78">
      <path d="M100 49q6-2 9 3q1-6 9-7m6-9q4 0 6 4q1-4 6-5"/>
    </g>
    <g fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round">${ripples}</g>
    <path d="M0 287Q42 265 113 287T268 302T390 273V446H0Z" fill="#fff" opacity=".078"/>
    <path d="M0 313Q42 291 113 321T268 326T390 304V446H0Z" fill="#156ece" opacity=".075"/>
    <g fill="none" stroke-linecap="round">
      <path d="${path}" stroke="#185998" opacity=".14" stroke-width="7" transform="translate(0 3)"/>
      <path d="${path}" stroke="#fff" stroke-width="4" stroke-dasharray="5 10" class="is-trail"/>
    </g>
    ${use('shore',-25,300,.70)}${use('palm',-3,295,.9)}${use('tree',8,296,.5)}
    ${use('shore',408,204,.76)}${use('pine',378,203,.7)}${use('pine',391,198,1)}
    <g class="is-boat">${use('boat',53,273,.96)}${use('boat',235,183,.53)}</g>
    ${places.map(([x,y],idx)=>at(`<g class="is-bound">${orchard(idx)}</g>`,x,y)).join('')}
    ${use('cloud',400,421,1.52)}${use('cloud',345,438,.79)}${use('cloud',4,448,.96)}
  </svg>`;
}

// Each question here refers to a real calculation topic in the selected set.
const prompts = {
 '기업휴지 보상':'가게가 문을 닫은 날도 보상될까?',
 '단기요율과 해지 환급':'중도 해지하면 얼마를 돌려받을까?',
 '대물배상 한도':'두 대를 들이받으면 한도도 두 배일까?',
 '시가와 감가상각':'불에 탄 기계, 새것 값으로 받을까?',
 '일부보험 비례보상':'절반만 가입했다면 얼마나 받을까?',
 '자기차량손해 공제':'수리비 중 내가 내는 돈은 얼마일까?',
 '자동차 과실상계':'내 과실만큼 얼마나 줄어들까?',
 '자동차보험 할인 적용':'보험료 할인은 어디까지 적용될까?',
 '잔존가치 차감':'남은 고철값도 보상받을 수 있을까?',
 '잔존물제거비용':'화재 뒤 철거비는 누가 부담할까?',
 '재물보험료 산출':'기계 한 대의 보험료는 얼마일까?',
 '중복보험 분담':'보험사 두 곳이 어떻게 나눠 낼까?',
 '초과보험과 실손보상':'가치보다 많이 가입하면 더 받을까?',
 '화재보험 80% 기준':'집값의 80%가 왜 중요할까?',
 '경험 사고율':'백 건 중 몇 건이 사고를 겪었을까?',
 '보험 손해율':'손해율에 사업비도 넣어야 할까?',
 '보험금 가지급':'보험금 심사 중 얼마를 먼저 받을까?',
 '사업비율':'보험료 중 사업비는 몇 퍼센트일까?',
 '수지상등과 순보험료':'모두 얼마씩 내야 보험금이 될까?',
 '영업보험료 역산':'순보험료로 영업보험료를 구하려면?',
 '위험과 기대손실':'사고 확률을 돈으로 바꿔 보면?',
 '자기계약 비율':'계약 건수와 보험료 중 뭘 따질까?',
 '청약철회 반환금':'철회하면 특약료도 돌려받을까?',
 '특별이익 한도':'가입 사은품은 얼마까지 가능할까?',
 '간병인 사용일당':'가족이 간병한 날도 포함될까?',
 '비급여 실손 특약':'비급여 입원비 중 내 몫은 얼마일까?',
 '상해후유장해':'장해지급률이 달라지면 얼마를 받을까?',
 '수술비 동시 지급 기준':'같은 날 수술 두 번, 둘 다 받을까?',
 '실손 연간 잔여 한도':'올해 실손 한도가 얼마나 남았을까?',
 '실손 입원 자기부담금':'입원비에서 무엇부터 빼야 할까?',
 '실손 통원 공제':'통원비 공제, 두 기준 중 뭘 고를까?',
 '실손의료비 비례분담':'실손 두 개면 병원비도 두 배일까?',
 '암 진단비 감액':'감액기간에 암 진단을 받는다면?',
 '장기요양 생활자금':'일시금과 생활자금을 합치면 얼마일까?',
 '정액 진단비 중복':'진단비 두 건은 어떻게 받을까?',
 '질병 입원일당':'입원 나흘째부터면 며칠분을 받을까?',
 'CI 선지급 정산':'먼저 받은 만큼 사망보험금이 줄까?',
 '변액보험 자산 배분':'채권형 펀드에 얼마가 들어갈까?',
 '변액보험 펀드 평가':'내가 가진 펀드는 지금 얼마일까?',
 '보험계약대출 정산':'대출을 빼고 얼마를 돌려받을까?',
 '생명보험 해약환급금':'낸 보험료와 환급금은 왜 다를까?',
 '생명표와 사망자 수':'사망률로 예상 인원을 구하려면?',
 '생명표와 생존자 수':'내년 생존자 수는 어떻게 구할까?',
 '생존급부의 현재가치':'내년에 받을 돈은 지금 얼마일까?',
 '저축보험 복리':'이자에 이자가 붙으면 얼마나 늘까?',
 '정기보험 위험보험료':'1년 보장에 필요한 보험료는 얼마일까?',
 '종신보험 납입총액':'종신보험은 평생 돈을 내야 할까?',
 '종신연금 보증기간':'보증기간 중 사망하면 연금은 어떻게 될까?',
 '체증형 사망보험금':'사망보험금이 얼마나 늘었을까?',
 '확정기간 연금':'매달 받는 연금은 어떻게 계산할까?'
};
function previews(sets){
  const used=new Map(), titles=new Set();
  return sets.map((qs,id)=>{
    const calc=qs.filter(q=>q.m), labels=[...new Set(qs.map(q=>q.t))];
    // 섬마다 다른 계산 주제를 먼저 보여 주되 출제 순서는 그대로 둔다.
    const title=calc.map(q=>q.t).sort((a,b)=>(used.get(a)??-1)-(used.get(b)??-1))[0]||labels[0];
    used.set(title,id);
    const topics=[...new Set([title,...labels,...qs.flatMap(q=>q.k?q.k.split(' · '):[])])];
    let name=prompts[title]||title;
    if(titles.has(name)){
      const candidate=qs.find(q=>q.k&&q.k.length<18&&!titles.has(q.k));
      if(candidate){
        titles.add(candidate.k);
        name=candidate.k.includes(' · ')?candidate.k.replace(' · ', ' vs '):candidate.k+' 핵심 짚기';
      }else{
        const value=calc.find(q=>q.t===title).m.v[0][1];
        name=title+' · '+value+' 사례';
      }
    }
    titles.add(name);
    return {id,topics,calc:calc.length,title:name};
  });
}
const count=r=>r?.answers?.filter(n=>Number.isInteger(n)&&n>=0&&n<4).length||0;
const recentKey=s=>'partMap.last.'+s;
function initialSet(s,book,sets){
  let last=-1;
  try{last=Number.parseInt(localStorage.getItem(recentKey(s)),10);}catch{}
  const partial=i=>count(book[i])>0&&count(book[i])<20;
  if(sets[last]&&partial(last))return last;
  const first=sets.findIndex((_,i)=>partial(i));
  if(first>=0)return first;
  const fresh=sets.findIndex((_,i)=>!book[i]?.done);
  return fresh>=0?fresh:sets[last]?last:0;
}
function summary(item,r){
  const n=count(r);
  const lead=n===20?`${r.score}점 · 완료`:n?`${n} / 20문제 풀이`:`20문제 · 계산 ${item.calc}문제`;
  const action=n===20?'채점 결과와 해설 보기':n?`${n+1}번부터 이어 풀기`:'20문제 시작하기';
  return `<div class="is-summary">
    <div class="is-info"><b>${item.id+1}세트</b><span>${lead}</span>${r?.done&&n<20?'<em>복습 중</em>':''}</div>
    <h2>${escape(item.title)}</h2>
    <p>${item.topics.slice(0,3).map(escape).join(' · ')} 등</p>
    <button class="is-start" type="button" data-action="set" data-set="${item.id}">${action} ${icon('M4 12h16m-7-7 7 7-7 7')}</button>
  </div>`;
}
function pins(book,page,current){
  return places.map(([x,y],idx)=>{
    const i=page*5+idx, r=book[i], n=count(r);
    const details=n===20?`${r.score}점`:n?`${n}/20`:'';
    return `<button class="is-pin${r?.done?' is-passed':''}" style="left:${x/3.9}%;top:${y/4.46}%" data-island="${i}"
      type="button" aria-label="${i+1}세트${details?' '+details:''}" aria-pressed="${current===i}">
       <span class="is-pointer">${icon('M4 8l8 8 8-8',23)}</span>
       <span class="is-name">${r?.done?tick:''}${i+1}세트${details?`<small>${details}</small>`:''}</span>
    </button>`;
  }).join('');
}
function mapTop(sub,done){
  return `<header class="is-top">
    <button data-action="back" type="button" aria-label="뒤로">${back}</button>
    <div><b>${sub.nm}</b><span>${sub.tag}</span></div>
    <button class="is-find" data-map="search" type="button">${glass}세트 찾기</button>
    <button data-action="home" type="button" aria-label="홈">${homeIcon}</button>
    <div class="is-progress"><div role="progressbar" aria-label="완료한 세트" aria-valuemin="0" aria-valuemax="50" aria-valuenow="${done}"><i style="width:${2*done}%"></i></div><strong>${done} / 50세트 완료</strong></div>
  </header>`;
}
function matches(items,book,filter,query){
  const key=query.replace(/\s/g,'').toLowerCase();
  const numeric=key.match(/^(\d+)(?:세트)?$/);
  const rows=items.filter(({id,title,topics})=>{
    const n=count(book[id]);
    if(filter==='mid'&&!(n&&n<20))return false;
    if(filter==='done'&&!book[id]?.done)return false;
    return numeric?Number(numeric[1])===id+1:!key||[title,...topics].some(t=>t.replace(/\s/g,'').toLowerCase().includes(key));
  });
  if(!rows.length)return '<div class="is-empty">해당하는 세트가 없어요.<br>번호나 다른 주제로 찾아보세요.</div>';
  return rows.map(({id,title,topics})=>{
    const r=book[id], n=count(r);
    const status=n===20?r.score+'점':n?`${n}/20`:r?.done?'완료':'';
    const tags=topics.filter(t=>t.replace(/\s/g,'').toLowerCase().includes(key));
    return `<button class="is-row" type="button" data-action="set" data-set="${id}">
      <strong>${id+1}세트${status?`<small>${status}</small>`:''}</strong>
      <span>${escape(title)}<small>${[...new Set([...tags,...topics])].slice(0,3).map(escape).join(' · ')}</small></span>${arrow}</button>`;
  }).join('');
}
export function createMap(el,subjects,read,go){
  const sheet=document.createElement('style');
  sheet.textContent=css;
  document.head.append(sheet);
  // Keep the scenery round on narrow devices while the sea follows the viewport.
  function fit(region){
    if(!region?.isConnected)return;
    const h=region.clientHeight,w=region.clientWidth;
    if(!w||!h)return;
    const ratio=(446*w)/(390*h);
    const sx=Math.min(1.08,Math.sqrt(1/ratio)),sy=ratio*sx;
    region.style.setProperty('--is-x',sx);
    region.style.setProperty('--is-y',sy);
  }
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>fit(entries[0]?.target)):null;
  const memory=new WeakMap(),catalog=new WeakMap();
  let screen,focus,items,book,swipe;
  function drawMap(){
    const page=Math.floor(focus.id/5);
    const region=el.querySelector('.is-water');
    fit(region);
    if(resize){resize.disconnect();resize.observe(region);}
    region.innerHTML=`${art(screen.s,page)}
      <nav class="is-route" aria-label="코스 선택">
        <button data-map="prev" type="button" aria-label="이전 코스" ${!page?'disabled':''}>${back}</button>
        <div><b>${routes[page]}</b><small>${page+1} / 10 코스</small></div>
        <button data-map="next" type="button" aria-label="다음 코스" ${page===9?'disabled':''}>${arrow}</button>
      </nav>${pins(book,page,focus.id)}`;
    showInfo();
  }
  function showInfo(){
    el.querySelectorAll('[data-ring]').forEach(g=>g.classList.toggle('is-lit',Number(g.dataset.ring)===focus.id%5));
    const panel=el.querySelector('.is-panel');
    panel.innerHTML=summary(items[focus.id],book[focus.id]);
  }
  function turn(change){
    const target=Math.floor(focus.id/5)+change;
    if(target<0||target>=routes.length)return;
    const group=items.slice(target*5,target*5+5);
    focus.id=(group.find(t=>count(book[t.id])>0&&count(book[t.id])<20)||
      group.find(t=>!book[t.id]?.done)||group[0]).id;
    drawMap();
  }
  function results(){
    el.querySelector('.is-results').innerHTML=matches(items,book,focus.filter,focus.query);
  }
  function finder(){
    resize?.disconnect();
    el.innerHTML=`<div class="is-index">
      <div class="is-toolbar"><div class="is-back"><button type="button" aria-label="뒤로" data-action="back">${back}</button>
      <b>${subjects[screen.s].nm} 세트 찾기</b></div>
      <label>${glass}<input type="search" aria-label="세트 번호 또는 주제" placeholder="세트 번호 또는 주제 검색" value="${escape(focus.query)}" maxlength="42"></label>
      <div class="is-filters">${[['all','전체'],['mid','풀이 중'],['done','완료']].map(([k,v])=>
        `<button data-filter="${k}" type="button" aria-pressed="${focus.filter===k}">${v}</button>`).join('')}</div></div>
      <div class="is-results"></div></div>`;
    const input=el.querySelector('input');
    input.oninput=()=>{focus.query=input.value;el.scrollTop=0;results();};
    input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
    results();
  }
  function render(page,sets){
    screen=page;
    book=read(page.s);
    if(!catalog.has(sets))catalog.set(sets,previews(sets));
    items=catalog.get(sets);
    if(!memory.has(page))memory.set(page,{id:initialSet(page.s,book,sets),filter:'all',query:''});
    focus=memory.get(page);
    if(page.view==='find'){finder();return;}
    const done=sets.filter((_,i)=>book[i]?.done).length;
    el.innerHTML=`<div class="is-atlas">${mapTop(subjects[page.s],done)}
      <div class="is-water"></div><div class="is-panel" aria-live="polite"></div></div>`;
    drawMap();
  }
  el.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled||!b.closest('.is-atlas,.is-index'))return;
    if(b.dataset.action==='set'){
      try{localStorage.setItem(recentKey(screen.s),b.dataset.set);}catch{}
    }else if(b.hasAttribute('data-island')){
      const i=Number(b.dataset.island);
      if(focus.id===i){el.querySelector('.is-start').click();return;}
      focus.id=i;
      el.querySelectorAll('.is-pin').forEach(pin=>pin.setAttribute('aria-pressed',String(pin===b)));
      showInfo();
    }else if(b.hasAttribute('data-filter')){
      focus.filter=b.dataset.filter;el.scrollTop=0;
      el.querySelectorAll('[data-filter]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
      results();
    }else if(b.dataset.map==='search')go({view:'find',s:screen.s});
    else if(b.dataset.map==='prev'||b.dataset.map==='next')turn(b.dataset.map==='next'?1:-1);
  });
  el.addEventListener('pointerdown',e=>{
    swipe=e.isPrimary&&e.target.closest('.is-water')?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  });
  el.addEventListener('pointercancel',()=>{swipe=null;});
  el.addEventListener('pointerup',e=>{
    if(!swipe||swipe.id!==e.pointerId||!el.querySelector('.is-water'))return;
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
    swipe=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.55)turn(dx<0?1:-1);
  });
  render.disconnect=()=>{resize?.disconnect();swipe=null;};
  return render;
}

const css=`
#scrParts.pe-map{background:#f6fbff;padding:0}
#scrParts .is-atlas,#scrParts .is-index{margin:auto;max-width:520px;background:white;letter-spacing:-.02em}
#scrParts .is-atlas{display:grid;min-height:100vh;min-height:100dvh;grid-template-rows:auto minmax(360px,1fr) auto;grid-template-rows:auto minmax(max(345px,min(96vw,435px)),1fr) auto;background:#fff;max-height:1050px}
#scrParts .is-top{display:grid;grid-template-columns:40px 1fr auto 40px;align-items:center;gap:5px;padding:calc(8px + env(safe-area-inset-top)) 12px 12px;background:#fff;z-index:1;box-shadow:0 4px 12px #2945670d}
#scrParts .is-top button,#scrParts .is-back button{display:grid;place-items:center;color:#334664;min-height:40px}
#scrParts .is-top b{font-size:19px;letter-spacing:-.04em;font-weight:900}
#scrParts .is-top span{display:inline-block;margin-left:6px;color:var(--pc);background:var(--ps);font-size:11px;font-weight:860;border-radius:7px;padding:3px 6px;vertical-align:2px}
#scrParts .is-top .is-find{display:flex;gap:5px;border-radius:20px;background:#f1f5fa;padding:0 12px;min-height:35px;font-size:13px;align-items:center}
#scrParts .is-progress{grid-column:1/-1;margin:2px 9px 0;display:flex;align-items:center;gap:13px}
#scrParts .is-progress div{flex:1;height:6px;background:#e9eff6;border-radius:10px}
#scrParts .is-progress i{display:block;height:100%;border-radius:inherit;background:var(--pc)}
#scrParts .is-progress strong{font-weight:820;color:#40516d;font-size:12px}
#scrParts .is-water{position:relative;isolation:isolate;overflow:hidden;touch-action:pan-y pinch-zoom;user-select:none;background:#bceeff}
#scrParts .is-water button{touch-action:pan-y pinch-zoom;user-select:none}
#scrParts .is-scene{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none}
#scrParts .is-bound{transform:scale(var(--is-x,1),var(--is-y,1))}
#scrParts .is-route{position:absolute;left:0;top:0;width:100%;height:18%;display:flex;align-items:center;text-align:center;justify-content:space-between;gap:5px;padding:0 17px;color:#143964}
#scrParts .is-route button{border:1px solid #ffffffcc;background:#ffffffc9;border-radius:50%;width:40px;min-height:40px;display:grid;place-items:center;box-shadow:0 4px 9px #235c9b1c}
#scrParts .is-route b{font-size:21px;font-weight:950;letter-spacing:-.04em;text-shadow:0 1px 4px #fff9}
#scrParts .is-route small{font-size:11.5px;color:#315779;font-weight:780;letter-spacing:.03em}
#scrParts .is-pin{position:absolute;transform:translate(-50%,-65%);height:21%;width:32%;background:transparent!important;display:flex;justify-content:center;align-items:flex-end;border-radius:45%;color:#223a58;isolation:isolate;z-index:1}
#scrParts .is-pin:active{transform:translate(-50%,-65%) scale(.96)}
#scrParts .is-name{position:absolute;top:77%;display:flex;align-items:center;gap:3px;justify-content:center;min-width:64px;min-height:28px;padding:4px 11px;border-radius:40px;font-size:14px;line-height:1.25;white-space:nowrap;border:2px solid white;background:white;font-weight:880;box-shadow:0 3px 0 #2a7d9c3d,0 5px 12px #05628b26}
#scrParts .is-name small{font-size:11px;color:inherit;font-weight:720}
#scrParts .is-passed .is-name{background:#007b60;color:white}
#scrParts .is-pin[aria-pressed=true]{z-index:2}
#scrParts .is-pin[aria-pressed=true] .is-name{color:white;border-color:white;background:#143d76;box-shadow:0 3px 0 #17668740,0 4px 14px #14448255;transform:scale(1.08)}
#scrParts .is-pointer{position:absolute;top:-33%;background:linear-gradient(#fff09b,#ffbe23 60%,#ff991c);color:#874112;width:34px;height:34px;border-radius:50% 50% 50% 24%;border:2px solid #fff;display:none;box-shadow:0 4px 8px #2c4b7840,inset 0 -3px 0 #f98916;transform:rotate(-45deg)}
#scrParts .is-pointer svg{transform:rotate(45deg);stroke-width:3.4}
#scrParts .is-pin[aria-pressed=true] .is-pointer{display:grid;place-items:center}
#scrParts .is-ring{visibility:hidden}
#scrParts .is-ring.is-lit{visibility:visible}
#scrParts .is-panel{position:relative;z-index:2;background:white;border-radius:26px 26px 0 0;margin-top:-12px;box-shadow:0 -4px 28px #1859841a;padding:18px 20px calc(18px + env(safe-area-inset-bottom))}
#scrParts .is-info{display:flex;align-items:center;gap:9px;color:#61708a;font-weight:720;font-size:13px}
#scrParts .is-info b{display:inline-flex;border-radius:9px;padding:4px 10px;background:var(--ps);color:var(--pc);font-size:14px;font-weight:890}
#scrParts .is-info em{font-size:12px;color:var(--pc);font-style:normal}
#scrParts .is-panel h2{margin:10px 0 5px;font-size:clamp(18px,5.25vw,23px);line-height:1.32;text-wrap:balance;font-weight:900;letter-spacing:-.04em}
#scrParts .is-panel p{font-size:13.5px;color:#526580;font-weight:630;margin:0 0 16px;line-height:1.5;letter-spacing:-.025em}
#scrParts .is-start{width:100%;min-height:54px;background:var(--pc);background:linear-gradient(115deg,color-mix(in srgb,var(--pc),#054698 28%),var(--pc));box-shadow:0 7px 18px color-mix(in srgb,var(--pc),transparent 78%);color:white;display:flex;align-items:center;justify-content:center;gap:9px;font-size:17px;font-weight:840;border-radius:17px}
#scrParts .is-index{padding:0 18px calc(24px + env(safe-area-inset-bottom));min-height:100%}
#scrParts .is-toolbar{position:sticky;top:0;padding:calc(8px + env(safe-area-inset-top)) 0 12px;z-index:2;background:white}
#scrParts .is-back{display:flex;align-items:center;margin:0 0 10px -8px;gap:4px;font-size:19px}
#scrParts .is-back button{width:40px}
#scrParts .is-index label{display:flex;align-items:center;gap:10px;border-radius:14px;background:#f0f5fa;color:#5f728c;padding:10px 14px}
#scrParts .is-index label:focus-within{outline:2px solid var(--pc)}
#scrParts .is-index input{flex:1;background:transparent;border:0;outline:none;min-width:0;font:inherit;color:#152539;height:27px}
#scrParts .is-filters{display:flex;gap:6px;margin:13px 0 0}
#scrParts .is-filters button{background:#f2f6fa;padding:0 16px;min-height:36px;border-radius:99px;font-size:13px;color:#455674}
#scrParts .is-filters button[aria-pressed=true]{background:var(--pc);color:white}
#scrParts .is-row{display:grid;grid-template-columns:58px 1fr 16px;gap:12px;align-items:center;min-height:85px;padding:13px 0;text-align:left;border-radius:0;border-bottom:1px solid #e8edf4;width:100%;font-size:15px}
#scrParts .is-row strong{background:var(--ps);color:var(--pc);display:grid;place-content:center;text-align:center;border-radius:15px;padding:6px 2px;font-size:13px;min-height:50px;font-weight:850}
#scrParts .is-row strong small{color:inherit;font-size:11px}
#scrParts .is-row svg{color:#8595ac;width:16px}
#scrParts .is-row span small{margin-top:4px;text-align:left;font-weight:600;line-height:1.5}
#scrParts .is-empty{padding:50px 10px;text-align:center;font-size:15px;color:#586781;font-weight:650}
@keyframes islandSpin{to{transform:rotate(360deg)}}
@keyframes islandBob{50%{translate:0 -5px}}
@keyframes islandWake{to{stroke-dashoffset:-30}}
@keyframes islandShow{from{opacity:0;translate:0 5px}}
@media(prefers-reduced-motion:no-preference){
 #scrParts .is-spin{animation:islandSpin 15s linear infinite}
 #scrParts .is-pointer,#scrParts .is-boat{animation:islandBob 2.6s ease-in-out infinite}
 #scrParts .is-trail{animation:islandWake 5s linear infinite}
 #scrParts .is-summary{animation:islandShow .19s ease-out}
}
@media(max-width:355px){
 #scrParts .is-top span{display:none}
 #scrParts .is-name{font-size:13px;padding:4px 8px;min-height:26px}
 #scrParts .is-bound{transform:scale(var(--is-x,1),var(--is-y,1))}
#scrParts .is-route{padding:0 11px}
 #scrParts .is-route b{font-size:18px}
 #scrParts .is-panel{padding-inline:15px}
 #scrParts .is-panel p{font-size:12.5px}
}
@media(max-height:725px){
 #scrParts .is-top{padding-top:calc(3px + env(safe-area-inset-top));padding-bottom:7px;row-gap:0}
 #scrParts .is-panel{padding-top:13px;padding-bottom:calc(11px + env(safe-area-inset-bottom))}
 #scrParts .is-start{min-height:48px}
 #scrParts .is-panel p{margin-bottom:11px}
 #scrParts .is-pointer{width:28px;height:28px}
}
@media(min-width:680px) and (max-height:600px){
 #scrParts .is-atlas{grid-template-columns:1.02fr 1fr;grid-template-rows:auto minmax(280px,1fr);max-width:940px}
 #scrParts .is-top{grid-column:1/-1}
 #scrParts .is-panel{margin:0;align-self:center;box-shadow:none}
 #scrParts .is-name{min-height:22px;font-size:12px;padding:2px 7px}
 #scrParts .is-pointer{width:23px;height:23px;top:-45%}
 #scrParts .is-route b{font-size:16px}
 #scrParts .is-route small{font-size:10px}
}
`;
