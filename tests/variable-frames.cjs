// Render actual pixels, including the cue after a topic change, not question IDs.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const url=process.argv[2];assert(['127.0.0.1','localhost'].includes(new URL(url).hostname));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 const p=await browser.newPage({serviceWorkers:'block'});
 await p.goto(url+'robots.txt');
 const result=await p.evaluate(async()=>{
   const {createScene}=await import('/variable-scenes-v3.js');
   const sets=(await Promise.all([1,2,3].map(v=>fetch('/variable-v'+v+'.json').then(r=>r.json())))).flat();
   const surface=document.createElement('canvas'),sample=document.createElement('canvas');
   sample.width=94;sample.height=54;const c=sample.getContext('2d',{willReadFrequently:true});
   const seen=new Map(),dups=[],still=[],kinds=new Set();
   let frames=0,total=0;
   const read=()=>{
    c.drawImage(surface,0,0,94,54);
    const words=new Uint32Array(c.getImageData(0,0,94,54).data.buffer);
    let a=7,b=3;
    for(const n of words){a=Math.imul(a^n,16777619);b=Math.imul(b+n,31);}
    return a+'/'+b;
   };
   for(const r of sets){
     for(const q of r.questions){
      const view=createScene(surface,q),key=[];
      for(const [s,t,i] of [[0,1,0],[0,2.1,0],[1,9,0],[2,19,0],[3,27,0]]){
       view.render(s,t,i,1,.35);
       kinds.add(surface.dataset.art);key.push(read());frames++;
      }
      if(key[0]===key[1])still.push(q.id);
      const sig=key.join('-');
      if(seen.has(sig))dups.push([seen.get(sig),q.id]);
      seen.set(sig,q.id);total++;
     }
   }
   return {total,frames,distinct:seen.size,dups:dups.slice(0,10),still:still.slice(0,10),art:[...kinds]};
 });
 console.log(JSON.stringify(result));
 assert.equal(result.total,5000);assert.equal(result.distinct,result.total);assert.deepEqual(result.still,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
