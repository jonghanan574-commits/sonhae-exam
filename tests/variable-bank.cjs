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
assert(!/\/(?:vod-|cases\/|speech-|part-)|\.mp3/.test(read('variable-film.js').toString()));
console.log('PASS',{ox,mc,calc,stems:stems.size,oldStems:legacy.size,newMovies:hashes.size,oldFiles:oldFiles.length});
