// Independently check rendered memo questions, OX assertions and numerical examples.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'../dist'));
const all=[1,2,3].flatMap(v=>JSON.parse(fs.readFileSync(path.join(dir,'variable-v'+v+'.json'))));
const {stories}=require(path.join(dir,'variable-stories-v3.js'));
const {cuePlan}=require(path.join(dir,'variable-film.js'));
const {storyboard}=require(path.join(dir,'variable-scenes-v3.js'));
const scope={};require('node:vm').runInNewContext(fs.readFileSync(path.join(dir,'variable.js'),'utf8'),{window:scope});
const api=scope.VariableExam;
assert.equal(api.valid(all).length,150);assert.equal(api.questionCount,5000);
const titles=['가','나','다'];
const unique=new Set(),timelines=new Set(),scenes=new Set(),ids=new Set();
const norm=x=>x.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'');
const from=s=>s.replaceAll(',','').match(/\d+(?:\.\d+)?/g).map(Number);
// Read the actual numbers from the problems, not the answer formula.
const solve=[
 (a,b,c)=>a+b-c,(a,b)=>a+b,(a,b,c)=>a-b-c,(a,b)=>a*b/100,(a,b,c)=>a-b*c,
 (a,b,c)=>a*(c-b)/100,(a,b,c,d)=>(a-b-c)*d,(a,b,c)=>(a-b)*(1-c/100),
 (a,b,c)=>a+b+c,(a,b,c)=>a-b-c,(a,b)=>a*4+b,(a,b,c)=>(a-b)/12/c,
 (a,b,c)=>a*(1-(b+c)/100),(a,b,c)=>a*(c-b)/100,(a,b,c)=>a*b/100+c,
 (a,b,c)=>(a-b)*c,(a,b,c)=>a+b*1000/c,(a,b,c)=>(b-c)/a*100,(a,b,c)=>a*(1+b/100)-c,
 (a,b,c)=>b+c-a,(a,b,c,d)=>d-a-b+c,(a,b,c)=>a*(1+b/100)*(1+c/100),
 (a,b)=>a*b/200,(a,b,c,d)=>b-a+c*d,(a,b)=>a*(1-b/100),(a,b,c)=>a*b*c/100,
 (a,b,c)=>a*(b-c)/100,(a,b,c)=>a*b-c,(a,b,c)=>a*(b-c),(a,b)=>a*(1+b/100),
 (a,b,c)=>a+b-c,(a,b,c)=>a*b/100+(1-a/100)*c,(a,b)=>a-b,
 (a,b,c)=>a*(1-(b+c)/100),(a,b)=>(1-b/a)*100,(a,b,c)=>a-b-c
];
let calc=0,forms={};
const area=[[0,0,0],[0,0,0],[0,0,0]];
for(const [mode,group] of [1,3,7].entries()){
 const rounds=api.sections[group];
 assert.equal(rounds.length,50);
 for(const [idx,r] of rounds.entries()){
  const d=all[r-1];
  assert.equal(api.number(r),idx+1);assert.equal(api.start(r),group);
  assert.equal(api.isExam(r),mode===2);assert.equal(api.isOx(r),mode===1);
  assert.equal(d.questions.length,mode===1?20:40);
  const byArea=[0,0,0],dist=mode===1?[0,0]:[0,0,0,0],topic=new Set();
  for(const [i,q] of d.questions.entries()){
   assert(!ids.has(q.id));ids.add(q.id);
   assert(!unique.has(norm(q.q)),q.id+' duplicate');unique.add(norm(q.q));
   assert.equal(q.n,i+1);assert.equal(q.o[q.a],q.key,q.id);
   assert.equal(new Set(q.o).size,q.o.length,q.id);
   assert.equal(q.s,q.film<7?0:q.film<12?1:2);
   area[mode][q.s]++;byArea[q.s]++;dist[q.a]++;
   const board=storyboard(q);
   const timeline=JSON.stringify([board.context,q.o,q.key,board.formula,board.solution]);
   assert(!scenes.has(timeline),q.id);scenes.add(timeline);
   if(r<=56)continue;
   assert(!/undefined|�| {3}/.test(q.q+q.e),q.id);
   assert.equal(q.o.length,mode===1?2:4);
   const voice=JSON.stringify(cuePlan(q));
   assert(!timelines.has(voice),q.id+' duplicated audio order '+voice);timelines.add(voice);
   forms[q.kind]=(forms[q.kind]||0)+1;
   const ox=q.o.length===2;
   let answer;
   if(q.kind==='worked'){
     calc++;
     assert(q.q.startsWith(q.prompt),q.id);
     const truth=solve[q.model](...from(q.prompt));
     const valid=s=>Math.abs(from(s)[0]-truth)<.00001;
     assert(valid(q.solution),q.id+' '+q.e+' '+truth+' '+q.q);
     assert(q.e.endsWith(' = '+q.solution+'.'));
     if(ox)answer=valid(q.q.slice(q.prompt.length))?'O':'X';
     else {answer=q.solution;assert.deepEqual(q.o.filter(valid),[answer]);}
   }else{
     const facts=q.story.map(id=>stories[id]);
     const [a,b]=facts;
     assert.equal(+q.story[0].slice(0,2),q.film+1);
     const flags=[];
     for(const [j,f] of facts.entries()){
       const id=q.story[j],n=Number(id.slice(0,2));
       assert.equal(q.s,n<=7?0:n<=12?1:2);
       assert(!topic.has(id));topic.add(id);
       assert(q.q.includes(f.prompt),q.id);
       assert(q.e.includes(f.good)&&q.e.includes(f.why),q.id);
       if(q.marks.length){
         const line=q.kind==='judge'?q.q.split('\n').at(-1):q.q.split('\n')[j+1];
         const observed=line.match(/〈(.+)〉/)[1];
         assert([f.good,f.bad].includes(observed),q.id);
         const t=observed===f.good;flags.push(t);
         assert.equal(t,q.marks[j]);assert(q.e.includes((t?'○':'×')+' '+f.good));
       }
     }
     const [x,y]=flags,count=flags.filter(Boolean).length;
     switch(q.kind){
       case 'solo':answer=a.good;break;
       case 'book':answer=a.good+' / '+b.good;break;
       case 'judge':answer=x?'O':'X';break;
       case 'check':answer='가 '+(x?'○':'×')+' · 나 '+(y?'○':'×');break;
       case 'count':answer=count+'개';break;
       case 'which':answer=titles.filter((_,i)=>flags[i]).join(' · ');break;
       case 'cross':{
         const claim=q.q.split('〉 ').at(-1);
         const tests={'적절한 답변은 하나뿐이다.':count===1,'두 답변 모두 적절하다.':count===2,'가의 답변만 고쳐야 한다.':!x&&y,
          '나의 답변만 고쳐야 한다.':x&&!y,'두 답변 모두 수정해야 한다.':count===0};
         assert.equal(typeof tests[claim],'boolean');answer=tests[claim]?'O':'X';break;
       }
       default:throw Error(q.kind);
     }
   }
   assert.equal(q.key,answer,q.id);
  }
  if(r>56){assert.deepEqual(byArea,mode===0?[14,13,13]:[7,7,6]);assert(dist.every(n=>n===10));}
 }
}
assert.equal(unique.size,5000);assert.equal(calc,426);assert.equal(timelines.size,2840);
console.log('PASS',JSON.stringify({ids:ids.size,stems:unique.size,boards:scenes.size,newTimelines:timelines.size,calc,area,forms}));
