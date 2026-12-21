// The order of life-v1 is permanent: answers and annotations use (round, slot).
// Use a new version for a reordered bank. No question text is duplicated here.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const dist = path.join(__dirname, "../dist");
const bank = [1,3,2].map(s=>require(path.join(dist,"part-"+s+".json")).sets.flat());
const corrected = [937,249,743,2144,2146,2248,2547,2942,4243];
let seed = 732;
function shuffle(list) {
  for (let i=list.length-1; i>0; i--) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const j = seed % (i+1);
    [list[i],list[j]] = [list[j],list[i]];
  }
  return list;
}
// Deal topics across rounds, spreading similar concepts over different sets.
function deal(pool, n, third, include=()=>true) {
  const rows = Array.from({length:51},()=>[]);
  const counts = rows.map(()=>new Map());
  function add(r,i) {
    const topics=counts[r], t=pool[i].t;
    rows[r].push(i);
    topics.set(t,(topics.get(t)||0)+1);
  }
  const forced = third ? corrected.map(ref=>pool.findIndex(q=>q.ref===ref)) : [];
  forced.forEach((i,j)=>add(j*6,i));
  const groups = new Map();
  for(const i of shuffle(pool.map((q,i)=>i))){
    if(forced.includes(i)||!include(pool[i],i)) continue;
    const t=pool[i].t;
    if(!groups.has(t)) groups.set(t,[]);
    groups.get(t).push(i);
  }
  const order = shuffle([...groups.keys()]);
  let left = Math.min(pool.filter(include).length,n*51)-forced.length;
  const rowsIdx = rows.map((_,i)=>i);
  while(left>0){
    for(const t of order){
      if(!left || !groups.get(t).length) continue;
      const rank = r => rows[r].length + (counts[r].get(t)||0)*2;
      const r=shuffle(rowsIdx).filter(r=>rows[r].length<n).sort((a,b)=>rank(a)-rank(b))[0];
      add(r,groups.get(t).pop());
      left--;
    }
  }
  return rows;
}
// Common I (theory & ethics) and II (regulation). Exclude non-life-only
// registration and certification questions. The bank has a mixed topic tag,
// so distinguish overlapping subjects using the question itself.
const shared=bank[0].map((q,i)=>i).filter(i=>{
  const q=bank[0][i];
  return !/손해보험|손보협회|손해사정/.test(q.q) &&
    !(/우수인증/.test(q.q)&&/손해보험/.test(q.e+q.o.join()));
});
function theoryWeight({q,t}){
  if(/^(보험의 원리|사업비율|계약의 법적 성격|보험계약의 절차|보험 손해율|위험과 기대손실|계약 서류|영업보험료 역산|보험의 기초 개념|경험 사고율|보험계약 관계자|수지상등과 순보험료|보험사기|정보보호)$/.test(t))return 4;
  if(/보험업법|금융소비자보호법|금소법|행정처분|결격|모집자격|과태료/.test(q))return 0;
  if(/완전판매|기본지키기|위험|예정|영업보험료|순보험료|장애|산정|선의|위태|윤리|사기|도덕|기능과|계약의 성립|법적 성격|약관의 해석|정보보호/.test(q))return 3;
  if(/원칙|자필|부당|판매|실명제|광고|등록교육|자격시험|설명의무|불법|위법|계약의 부활/.test(q))return 2;
  return 1;
}
shared.sort((a,b)=>theoryWeight(bank[0][b])-theoryWeight(bank[0][a]));
const theory=new Set(shared.slice(0,489)),law=new Set(shared.slice(489));
assert.equal(law.size,489);
function commonSlots(group){
  const rows=deal(bank[0],10,false,(_,i)=>group.has(i));
  const stream=rows.flat();
  assert.equal(new Set(stream).size,group.size);
  for(let r=0;stream.length<510;r++) stream.push(rows[r][r%rows[r].length]);
  return stream;
}
const first=commonSlots(theory),second=commonSlots(law);
const life=deal(bank[1],10,false);
const third=deal(bank[2],10,true,q=>!q.q.includes("손해보험"));
const rounds=life.map((row,r)=>[...first.slice(r*10,r*10+10),...second.slice(r*10,r*10+10),...row,...third[r]]);
for(const row of rounds){
  const qs=row.map((id,i)=>bank[i<20?0:i<30?1:2][id]);
  assert.equal(new Set(qs.map(q=>q.q)).size,40);
  assert(qs.every(q=>q.e && q.o.length===4 && q.o[q.a]));
}
assert.equal(new Set(rounds.flatMap(row=>row.slice(0,20))).size,shared.length);
for(const i of [20,30])assert.equal(new Set(rounds.flatMap(row=>row.slice(i,i+10))).size,510);
const target=path.join(dist,'life-v1.json');
const data='[\n'+rounds.map(row=>JSON.stringify(row)).join(',\n')+'\n]\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),data);
else fs.writeFileSync(target,data);
