// node tests/variable-bank.cjs [staging-directory]
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../dist'));
const read=f=>fs.readFileSync(path.join(root,f));
const json=f=>JSON.parse(read(f));
const bank=json('variable-v1.json');
const stems=new Set(),ids=new Set(),hashes=new Set(),legacy=new Set();
const norm=s=>s.normalize('NFKC').replace(/[\p{P}\s]/gu,'').toLowerCase();
const add=q=>{if(q.q)legacy.add(norm(q.q));};
for(let n=1;n<=6;n++)json('b'+n+'.json').forEach(r=>r.questions.forEach(add));
for(let n=0;n<4;n++){
 json('part-'+n+'.json').sets.flat().forEach(add);
 for(const k of ['ox','bl'])json('d/'+k+n+'.json').forEach(add);
}
const review=['OXXOXOXOOX','XOOXXOXOXO','OXOXOXXOXO','XOXOXXOOXO',
  'XOOXOXXOOX','OXOXXOXOXO','OXXOXOXOOX','OXXOXOOXXO',
  'OXOXXOXOOX','XOOXXOXOXO','OXOXOXOXOX','XOOXXOXOOX',
  'XOXOOXXOXO','OXOXXOOXOX','XOXOXXOOOX','OXOXOXOXXO'];
const concepts=[
 '특별계정|계약별|편입 자산|계약을 인수|펀드 종류|펀드 순자산',
 '약관상|운용 손실|약관에 따라|실적배당|특약의 보호|계약자|예금자보호제도||예금처럼|해당 펀드',
 'GMDB|GMAB||||지정된 연금|최저보증|각 계약||보증이 발동',
 'GMIB|GMWB|||부과 기준|향후 보증액|연금 보증||보험회사가',
 '|위험보험료|사업비|운용보수||다시 빼지||수익률을 적용',
 '|추가납입||대출에는||전부 해지|||시점별',
 '변액종신|변액연금|약관 범위|종신인지|보험료 납입|연금 지급 개시|납입 유예|연금 지급 형태|특별계정|변액',
 '주식시장|향후|적립액 펀드|||리밸런싱|약관의 기준|환헤지|운용 방침',
 '', '하락|신용위험|듀레이션이 긴||재투자|보유 채권|증가한다|||요구수익률 상승',
 '감소한다|유동성위험|환헤지|음수|||인플레이션||급매|1.05 ÷ 1.02 − 1',
 '개별 기업|표준편차||베타||||벤치마크||집중위험',
 '본인의 변액|합격자 발표|거절|협회 자격|판매자 자신|개인을 식별|약관과|계약 내용|응시 신청 현재|실제 소속',
 '가입 목적|필요 자금|경험과 위험|고객에게 다시|해당 상품의 권유를 중단|목표와 실제|변경된 재정|가입하려면 공격형|일반금융|판단 자료 없이',
 '운용 실적|가정에 따라|중도 해지하면|공제 기준|기존 계약 소멸|고객 본인|가입에 불리|비교 기간|보증 대상|특별이익',
 '보험증권 수령일|15일|30일|5월 20일|9월 10일|소비자 구분|철회 방법|청약철회에는|청약서 사본|위반 여부'
];
// Independently calculate using the units in each question. Convert money to won or dollars.
const math={
 '01C07':(12-2)*1e8,'01C08':5000*1200/1000,'01C09':120000/1500*1000,'01C10':9e6/1e7*1000,
 '02C08':(500-420)*1e4,'03C03':Math.max(4200,5000)*1e4,'03C04':Math.max(0,6000-8000),
 '03C05':(1200-900)*1e4,'03C09':Math.max(2000,2500)*1e4,
 '04C03':4e7*.04,'04C04':2e7*.005,'04C08':(250-230)*1e4,'04C10':.6-.4,
 '05C01':(30-2-3)*1e4,'05C05':9e5*1.1,'05C07':18e4*6,'05C09':5e6*.012,'05C10':68/80*100,
 '06C01':(780-30)*1e4,'06C03':(600-100)*1e4,'06C05':2e6*.99,'06C07':850/1000*100,
 '06C08':(320+80-50)*1e4,'06C10':Math.floor(22/5),'08C04':6e6*.25,'08C05':1e7*(.7-.5),'08C10':5e5*2/5,
 '09C01':(1120/1000-1)*100,'09C02':(680/800-1)*100,'09C03':(1.1*.9-1)*100,'09C04':(1/.8-1)*100,
 '09C05':1e6*1.05**2,'09C06':.6*10+.4*5,'09C07':(2060-2000+40)/2000*100,'09C08':7-4,
 '09C09':(Math.sqrt(1.21)-1)*100,'09C10':(550-500-50)*1e4,
 '10C04':1e6*.03,'10C08':-4*.5,'10C09':4/80*100,
 '11C05':1000*(1400-1300),'11C06':(1.1*.9-1)*100,'11C08':12e5/1200,
 '12C03':Math.min(-1,0,.5,1),'12C05':20000/2000,'12C06':30000/20000,'12C07':800/20000*100,'12C09':.5*12-.5*4
};
const value=s=>Array.from(s.replace(/,/g,'').matchAll(/(-?[\d.]+)(천만|[억만천]?)/g)).reduce((a,m)=>a+Number(m[1])*({'':1,'억':1e8,'만':1e4,'천':1e3,'천만':1e7}[m[2]]),0);
let ox=0,mc=0,calc=0;
const films=Array(16).fill(0);
assert.equal(bank.length,10);
for(const [j,d] of bank.entries()){
 const r=j+1,drill=r>=3&&r<=6;
 assert.equal(d.round,r);
 assert.equal(d.questions.length,drill?20:40);
 const counts=[0,0,0,0];let truths=0;
 assert.equal(new Set(d.questions.map(q=>q.film)).size,16);
 for(const [k,q] of d.questions.entries()){
   assert.equal(q.n,k+1);assert.equal(q.o[q.a],q.key,q.id);
   assert(q.e.length>6 && !/정답은\s*[①②③④]|undefined|[\uFFFD]|  /.test(q.e+q.q+q.o.join('')),q.id);
   assert.equal(q.o.length,new Set(q.o).size);assert(!ids.has(q.id));ids.add(q.id);
   assert(!legacy.has(norm(q.q)) && !stems.has(norm(q.q)),q.id);stems.add(norm(q.q));
   assert.equal(+q.id.slice(1,3),q.film+1);films[q.film]++;
   assert.equal(q.s,q.film<7?0:q.film<12?1:2);
   const pos=+q.id.slice(-2)-1;
   if(q.id[3]==='T'){
     assert.deepEqual(q.o,['O','X']);assert.equal(q.key,review[q.film][pos],q.id);ox++;truths++;
   }else{
     assert.equal(q.o.length,4);counts[q.a]++;mc++;
     const target=math[q.id.slice(1)];
     if(target!==undefined){
       assert.equal(q.o.filter(s=>Math.abs(value(s)-target)<.00001).length,1,q.id);
       assert(Math.abs(value(q.key)-target)<.00001,q.id);calc++;
     }else{
       const concept=concepts[q.film].split('|')[pos];assert(concept&&q.key.startsWith(concept),q.id);
     }
   }
 }
 assert.equal(truths,r<=2?0:20);
 assert(counts.every(n=>n===counts[0]));
}
assert.equal(mc,160);assert.equal(ox,160);assert.equal(calc,Object.keys(math).length);assert(films.every(n=>n===20));
const digest=p=>crypto.createHash('sha256').update(read(p)).digest('hex');
const oldFiles=fs.readdirSync(root,{recursive:true}).filter(p=>!p.startsWith('variable')&&/\.(?:mp3|mp4|wav|webm|webp|jpg|jpeg|gif|png|svg|js)$/i.test(p));
const oldHashes=new Set(oldFiles.map(digest));
for(let n=1;n<=16;n++){
 const f='variable-v1/'+String(n).padStart(2,'0')+'.mp4';
 assert(!oldFiles.includes(f));assert.equal(read(f).toString('ascii',4,8),'ftyp');
 const h=digest(f);assert(!hashes.has(h)&&!oldHashes.has(h),f);hashes.add(h);
}
assert(!/\/(?:vod-|cases\/|speech-|part-)|speechSynthesis/.test(read('variable-film.js').toString()));
const table=f=>fs.readFileSync(path.join(__dirname,'../scripts',f),'utf8').trim().split('\n');
const facts=new Map();
let topic,index;
for(const row of table('variable-cases.txt')){
 if(row.startsWith('@')){topic=+row.slice(1);index=0;continue;}
 const [prompt,template,e]=row.split('|'), [,left,yes,no,right]=template.match(/^(.*?)\[(.*?)\/(.*?)\](.*)$/);
 facts.set('c'+String(topic).padStart(2,'0')+String(++index).padStart(2,'0'),{prompt,left,yes,no,right,e});
}
function agrees(s,f){
 const match=[f.yes,f.no].sort((a,b)=>b.length-a.length).find(x=>s.startsWith(f.left+x));
 assert(match,s);
 assert(s.endsWith(f.right.replace(/^(으로|로|이|가|을|를|은|는|과|와|이다|다)(?= |\.|만)/,'')),s);
 return match===f.yes;
}
// Solve independently from the numbers in the rendered question, in display units.
const solve=[
 (a,b)=>a-b,(a,b)=>a+b,(units,per,price)=>units/per*price,(per,price,total)=>per*total/price,
 (units,total)=>1000*total/units,(a,b)=>a-b,Math.max,(a,b)=>a-b,(a,b)=>a*b/100,(a,b)=>a*b/100,
 (a,yr,b)=>a*b/100,(a,b)=>a-b,(a,b,c)=>a-b-c,(a,b)=>a*b/100,(a,b)=>a-b,(a,b)=>a*b,
 (a,b,c)=>a+b-c,(a,b,c)=>a-b-c,(a,b)=>100*b/a,(a,b)=>a+b,(a,b)=>a/b,(a,b)=>a+b,
 (a,b)=>b/a,(a,b)=>a*(1-b/100),(a,b)=>a*(1-b/100),(a,b,c)=>b-a*c/100,(a,b)=>b/a*100,
 (a,b)=>(b/a-1)*100,(a,b)=>a*(1-b/100),(a,b,c)=>a*(1+b*c/100),(a,b)=>a*(1+b/100)**2,
 (a,b,c)=>b+c-a,a=>100*(1-(1+a/100)*(1-a/100)),(a,b)=>a*b/100,(a,b)=>b-a,
 (a,b)=>a-b,(a,b)=>a*b,(a,per,b)=>a*b/per,(a,b,c)=>a*(c-b),(a,b)=>a-b,
 (a,b)=>((1+a/100)*(1+b/100)-1)*100,(a,b)=>a*b/100,(a,b)=>(a-b)/2,(a,b)=>a-b,
 (a,b,c)=>(a-b)/c,(a,b)=>100*(1-b/a)
];
const rules=table('variable-math.txt').map(r=>r.split('|'));
assert.equal(solve.length,rules.length);
const extra=json('variable-v2.json'), kinds={}, mathHits=Array(46).fill(0);
assert.equal(extra.length,46);
for(const [r,d] of extra.entries()){
 assert.equal(d.round,11+r);assert.equal(d.questions.length,40);
 const tally=[0,0,0,0,0,0],topics=new Set(),used=new Set();
 for(const [n,q] of d.questions.entries()){
  const isOx=q.o.length===2;
  assert.equal(q.n,n+1);assert.equal(q.id,'VE'+String(r+5).padStart(2,'0')+'-'+String(n+1).padStart(2,'0'));
  assert(!ids.has(q.id));ids.add(q.id);
  assert(q.e.length>6 && !/undefined|\uFFFD|  /.test(q.e+q.q+q.o.join('')),q.id);
  assert(!legacy.has(norm(q.q))&&!stems.has(norm(q.q)),q.id+' '+q.q);stems.add(norm(q.q));
  assert.equal(q.o.length,new Set(q.o.map(o=>o.trim())).size);
  assert.equal(q.o[q.a],q.key,q.id);
  assert.equal(q.s,q.film<7?0:q.film<12?1:2);
  topics.add(q.film);
  if(isOx){assert.deepEqual(q.o,['O','X']);ox++;}else{assert.equal(q.o.length,4);mc++;}
  tally[isOx?q.a+4:q.a]++;
  for(const c of q.cues){assert(!used.has(c),q.id);used.add(c);}
  kinds[q.kind]=(kinds[q.kind]||0)+1;
  let answer;
  if(q.kind.startsWith('calc')){
   const m=+q.cues[0].slice(1), [code,,target,unit,,why]=rules[m];
   assert.equal(+code,q.film+1);
   const [given,asked]=q.q.split(' '+target);
   assert(asked,q.q);
   const nums=s=>s.replaceAll(',','').match(/\d+(?:\.\d+)?/g).map(Number);
   const result=solve[m](...nums(given)),match=s=>Math.abs(nums(s)[0]-result)<1e-6;
   const end=q.e.split(' = ').at(-1).slice(0,-1);
   assert(q.e.startsWith(why)&&end.endsWith(unit)&&match(end),q.id+' '+q.e);
   if(isOx)answer=match(asked)?'O':'X';
   else {assert.deepEqual(q.o.filter(match),[end]);answer=end;}
   mathHits[m]++;calc++;
  }else{
   const [a,b]=q.cues.map(k=>facts.get(k));
   assert.equal(+q.cues[0].slice(1,3),q.film+1);
   const why=b?'가. '+a.e+'\n나. '+b.e:a.e;
   assert(q.e.endsWith(why),q.id);
   if(q.kind==='claim')answer=agrees(q.q,a)?'O':'X';
   else if(q.kind==='case'){
    assert.equal(q.q,a.prompt);
    answer=q.o.find(s=>s.startsWith(a.left+a.yes));
    assert(answer&&agrees(answer,a));
    for(const s of q.o.filter(s=>s!==answer))assert([...facts.values()].some(f=>s.startsWith(f.left+f.no)&&!agrees(s,f)),s);
   }else{
    const lines=q.q.split('\n'),[one,two]=lines.filter(l=>/^[가나]\. /.test(l)).map(l=>l.slice(3));
    if(q.kind==='cloze'){
     assert(one.startsWith(a.left+'(　)')&&two.startsWith(b.left+'(　)'));
     answer=a.yes+' / '+b.yes;
    }else{
     const x=agrees(one,a), y=agrees(two,b);
     answer='가 '+(x?'○':'×')+' · 나 '+(y?'○':'×');
     assert.equal(q.e,answer+'\n'+why);
     if(isOx){
      const test=lines.at(-1).split('〉 ')[1];
      const expected={'두 설명이 모두 맞다.':x&&y,'두 설명 중 하나만 옳다.':x!==y,
        '(가)는 맞고 (나)는 틀리다.':x&&!y,'두 설명이 모두 틀리다.':!x&&!y}[test];
      assert.equal(typeof expected,'boolean');answer=expected?'O':'X';
     }
    }
   }
  }
  assert.equal(q.key,answer,q.id);
 }
 assert.deepEqual(tally,[5,5,5,5,10,10]);assert.equal(topics.size,16);
}
assert(mathHits.every(n=>n===10));assert.equal(ids.size,2160);
assert.equal(ox,1080);assert.equal(mc,1080);
for(const set of json('variable-v3.json'))for(const q of set.questions){
 const t=norm(q.q);
 assert(!legacy.has(t)&&!stems.has(t),q.id);
 stems.add(t);assert(!ids.has(q.id));ids.add(q.id);
 if(q.kind==='worked')calc++;
 if(q.o.length===2)ox++;else mc++;
}
assert.equal(ox,2000);assert.equal(mc,3000);
assert.equal(stems.size,5000);assert.equal(ids.size,5000);
assert(!/variable-v1\/|\.mp4|<video/i.test(read('variable-film.js')+read('variable-scenes-v3.js')));
const movies=hashes.size;
for(const folder of ['variable-voice-v2','variable-voice-v3'])for(const file of fs.readdirSync(path.join(root,folder))){
 const h=digest(folder+'/'+file);
 assert.equal(file,h.slice(0,16)+'.mp3');assert(!hashes.has(h)&&!oldHashes.has(h),file);hashes.add(h);
}
console.log('PASS',{ox,mc,calc,stems:stems.size,oldStems:legacy.size,retiredMovies:movies,voicePacks:hashes.size-movies,oldFiles:oldFiles.length,kinds});
