// node tests/variable-audio.cjs [staging-directory] [--decode] (ffmpeg)
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const dir=path.resolve(process.argv.slice(2).find(x=>x!=='--decode')||path.join(__dirname,'../dist'));
const decode=process.argv.includes('--decode');
const {cuePlan}=require(path.join(dir,'variable-film.js'));
const {clips:old}=require(path.join(dir,'variable-narration-v2.js'));
const {extra}=require(path.join(dir,'variable-narration-v3.js'));
const clips={...old,...extra};
assert.equal(Object.keys(extra).length,829);
assert.equal(Object.keys(old).length,1184);
const seconds=(a,b)=>(Math.round(b/.024)-Math.round(a/.024))*.024;
const byFile=new Map(),used=new Set();
const total=Object.keys(clips).length;
assert.equal(total,2013);
for(const [k,[file,a,b]] of Object.entries(clips)){
 assert.match(file,/^[a-f0-9]{16}$/);
 assert(a>=0&&b>a&&seconds(a,b)>0.5,k);
 if(!byFile.has(file))byFile.set(file,[]);
 byFile.get(file).push([k,a,b]);
}
let pages=0;
for(const version of [1,2,3]){
 const sets=JSON.parse(fs.readFileSync(path.join(dir,'variable-v'+version+'.json')));
 for(const {questions} of sets)for(const q of questions){
  const plan=cuePlan(q);
  if(version===3){
   const key=q.o.length===2?['ko','kx'][q.a]:'k'+(q.a+1);
   const ids=q.story?.map(id=>'p'+id);
   const expected=q.kind==='worked'?[['h'+q.model],['f'+q.model],[key],[q.cues[1]]]:
    [ids.length>1?[q.kind,ids[0]]:[ids[0]],ids.length===1?[q.kind]:ids.slice(1),[key],q.story.map(id=>'w'+id)];
   assert.deepEqual(plan,expected,q.id);
   assert(plan.flat().every(id=>extra[id]&&!old[id]),q.id+' asset reused');
  }else{
  const first=!q.kind?'s'+q.id:['case','claim'].includes(q.kind)?'s'+q.cues[0]:'i'+q.film;
  assert.deepEqual(plan,[[first],['l'+q.film],[q.o.length===2?['ao','ax'][q.a]:'a'+(q.a+1)],q.cues||[q.id]],q.id);
  }
  for(const cue of plan.flat()){assert(clips[cue],cue);used.add(cue);}
  pages++;
 }
}
assert.equal(pages,5000);assert.equal(used.size,total);
const folder=new Map();
for(const sub of ['variable-voice-v2','variable-voice-v3']){
 for(const file of fs.readdirSync(path.join(dir,sub))){
  assert(!folder.has(file));folder.set(file,path.join(dir,sub,file));
 }
}
assert.equal(folder.size,byFile.size);
let min=0,max=-Infinity,cut=-Infinity;
const level=x=>10*Math.log10(1e-12+x.reduce((s,v)=>s+v*v,0)/x.length/32768**2);
for(const [id,spans] of byFile){
 const mp=folder.get(id+'.mp3'),bytes=fs.readFileSync(mp);
 assert.equal(bytes.length%144,0);
 for(let j=0;j<bytes.length;j+=144)assert.equal(bytes.readUIntBE(j,3),0xfff364,id);
 const pcm=decode?execFileSync('ffmpeg',['-loglevel','error','-i',mp,'-ar','24000','-ac','1','-f','s16le','-'],{maxBuffer:16*1024**2}):null;
 let last=0;
 for(const [k,start,end] of spans.sort((a,b)=>a[1]-b[1])){
  const a=Math.round(start/.024),b=Math.round(end/.024);
  assert(a>=last&&b>a&&b*144<=bytes.length,k);last=b;
  if(!pcm)continue;
  const samples=new Int16Array(pcm.buffer,pcm.byteOffset+1152*a,(b-a)*576);
  const rms=level(samples),edge=Math.max(level(samples.subarray(0,480)),level(samples.subarray(-480)));
  assert(rms>-42&&edge<-37,k+' volume or cut '+rms+' '+edge);
  min=Math.min(rms,min);max=Math.max(rms,max);cut=Math.max(edge,cut);
 }
}
console.log('PASS',pages,'questions',total,'audio clips',byFile.size,'packs',decode?{min,max,cut}:'');
