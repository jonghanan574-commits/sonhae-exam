// Isolated coverage for analytics and both web and app result gates.
const {chromium}=require('playwright');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const url=process.argv[2];
assert(['localhost','127.0.0.1'].includes(new URL(url).hostname));
const worker=fs.readFileSync(path.join(__dirname,'../oauth/_worker.js'),'utf8');
const query=worker.match(/SELECT mode, COUNT\(\*\) AS n,[\s\S]*?GROUP BY mode/)[0];
const db=new DatabaseSync(':memory:');
db.exec("CREATE TABLE events(id INTEGER PRIMARY KEY, uid TEXT DEFAULT 'test', kind TEXT, detail TEXT, created_at TEXT)");
const insert=db.prepare('INSERT INTO events(kind,detail,created_at) VALUES (?,?,?)');
for(const text of ['','not-json','{}','{"track":"life","mode":"exam"}','{"track":"damage","mode":"exam"}']){
  insert.run('exam_result',text,'2026-12-25');
}
const run=async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const bridge of [true,false]){
  const p=await b.newPage({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const events=await require('./session.cjs')(p,{bridge});
  p.setDefaultTimeout(8000);
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'webdriver',{value:false});
    Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (local test)'});
  });
  p.on('dialog',d=>d.accept());
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.lgSigned?.());
  await p.tap('#vParts');await p.waitForSelector('#scrExams.on');
  if(bridge){
   await p.tap('#subjChips [data-s="0"]');
   await p.tap('#roundGrid [data-r="1"]');await p.waitForSelector('.opt');
   const fill=async()=>p.evaluate(()=>{
     for(let i=0;i<40;i++){
       if(!document.querySelector('.qwrap.right,.qwrap.wrong'))document.querySelector('.opt').click();
       const next=document.querySelector('#btnQNext');
       if(next.disabled)break;
       next.click();
     }
   });
   await fill();await p.waitForSelector('#resultSheet.on');
   assert.match(await p.innerText('#resBody'),/연습 정답률/);
   await p.tap('button[data-close=res]');await p.waitForTimeout(260);await p.tap('#btnBack');await p.waitForSelector('#scrExams.on');
   await p.tap('#subjChips [data-s=all]');await p.tap('#roundGrid [data-r="2"]');await p.waitForSelector('.opt');
   await fill();await p.waitForSelector('#resultSheet.on');
   assert.deepEqual(await p.evaluate(()=>interstitials),['part_result','exam_result']);
   assert.equal(await p.locator('#resBody [data-exam-reward]').count(),0);
  }else{
   await p.tap('[data-vband="7"]');await p.tap('#roundGrid [data-r="7"]');await p.tap('.opt');
   await p.tap('#btnSubmit');await p.waitForSelector('#examWebGate');
   assert.equal(await p.locator('.res-score,#qaBox .vod-b').count(),0);
  }
  await p.waitForTimeout(200);
  assert.deepEqual(events.map(e=>e.kind),bridge?['part_result','exam_result']:['exam_result']);
  for(const e of events){
    assert.match(JSON.parse(e.detail).resultId,/^variable:/);
    for(let retry=0;retry<2;retry++)insert.run(e.kind,e.detail,'2026-12-26');
  }
  await p.close();
 }
 insert.run('drill_result',JSON.stringify({track:'variable',mode:'ox'}),'2026-12-25');
 assert.deepEqual(db.prepare(query).all('2026-12-26').map(r=>[r.mode,r.n,r.today]).sort(),
   [['exam',1,1],['learn',1,1],['ox',1,0],['part',1,1]]);
 console.log('PASS isolated analytics SQL, part, study, web result gate, app interstitial triggers');
 }finally{db.close();await b.close();}
};
run().catch(e=>{console.error(e);process.exitCode=1;});
