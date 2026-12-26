// Use local test data and an isolated Android login/ad fixture only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=process.argv[2];assert(['127.0.0.1','localhost'].includes(new URL(url).hostname));
const bank=[1,2,3].flatMap(v=>require('../dist/variable-v'+v+'.json'));
const key='sonhae_exam50.v20261202.variable.v1';
const domains=['구조·상품','투자·계산','판매·윤리'];
async function run(browser,mobile){
 const viewport=mobile?{width:390,height:844}:{width:1440,height:900};
 const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
 const problems=[],hits=[];
 p.on('pageerror',e=>problems.push(e.message));p.on('request',r=>hits.push(r.url()));p.on('dialog',d=>d.accept());
 const events=await require('./session.cjs')(p,{bridge:true});
 await p.addInitScript(()=>{
   Object.defineProperty(navigator,'webdriver',{value:false});
   Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 SonhaeAndroid/fixture'});
   Object.defineProperty(window,'speechSynthesis',{value:undefined});
   const Native=window.Audio;window.Audio=function(...args){return window.voice=new Native(...args);};
 });
 const wait=s=>p.waitForSelector(s),tap=s=>p.locator(s).first()[mobile?'tap':'click']();
 const shot=async name=>{
   await p.waitForTimeout(320);
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1));
   if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,(mobile?'m':'d')+'-'+name+'.png')});
 };
 p.setDefaultTimeout(14500);
 try{
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.lgSigned?.());
  await p.waitForSelector('#splash',{state:'hidden'});await tap('[data-exam=variable]');
  for(const [band,lo,hi] of [[1,57,104],[3,105,150]]){
   await tap('[data-vband="'+band+'"]');await wait('#roundGrid [data-r="'+hi+'"]');
   assert.equal(await p.locator('#roundGrid [data-r]').count(),50);
   for(const s of [0,1,2]){
    await tap('#subjChips [data-s="'+s+'"]');
    await p.waitForFunction(()=>document.querySelector('#gridSub').innerText.includes('문항'));
    const cells=await p.locator('#roundGrid [data-r]').evaluateAll(es=>es.map(b=>[+b.dataset.r,b.querySelector('.st').textContent,b.querySelector('.n').textContent]));
    let num=0;
    for(const [i,[r,progress,label]] of cells.entries()){
     const size=bank[r-1].questions.filter(q=>q.s===s).length;
     assert(size>0);assert.equal(label,(i+1)+'회');assert.equal(progress,'0/'+size);num+=size;
    }
    assert((await p.innerText('#gridSub')).includes(num+'문항'));
    if(s===2)await shot('band'+band);
   }
   await tap('#subjChips [data-s="all"]');await tap('#examVod');await wait('#vodList button');
   assert.equal(await p.locator('#vodRound option').count(),150);
   const slots=band===1?[57,58,59,104]:[105,150];
   const types=band===1?['solo','worked','which','book']:['judge','cross'];
   for(const [i,r] of slots.entries()){
    await p.selectOption('#vodRound',String(r));
    const qs=bank[r-1].questions;
    const item=qs.find(q=>q.kind===types[i]&&(i!==0||q.s===2))||qs.find(q=>q.kind===types[i]);
    assert(item);
    await p.fill('#vodSearch',item.n+'번');await wait('#vodList button');assert.equal(await p.locator('#vodList button').count(),1);
    await tap('#vodList button');await wait('#variableVod.on');
    await p.waitForFunction(()=>window.voice&&!voice.paused&&voice.currentTime>.22&&document.querySelector('.vf canvas')?.dataset.art);
    assert.equal(await p.textContent('.vf h2'),item.q);
    assert.equal(await p.locator('.vf video').count(),0);
    await shot('scene'+r);
    if(mobile&&r===59){await p.setViewportSize({width:844,height:390});await shot('rotate');await p.setViewportSize(viewport);}
    await tap('[aria-label="다음 장면"]');
    await p.waitForFunction(()=>document.querySelector('.vf canvas')?.dataset.scene==='1'&&!voice.paused&&voice.currentTime>.2);
    await shot('second'+r);
    await tap('[aria-label="다음 장면"]');await tap('[aria-label="다음 장면"]');
    await p.waitForFunction(()=>document.querySelector('.vf canvas')?.dataset.scene==='3'&&!voice.paused&&voice.currentTime>.2);
    await shot('reason'+r);await tap('[aria-label="영상 닫기"]');
    await p.fill('#vodSearch','');
   }
   await tap('#modal .mh [data-mclose]');
   await tap('#subjChips [data-s="2"]');await tap('#roundGrid [data-r="'+hi+'"]');await wait('.opt');
   assert.match(await p.innerText('#sbTitle'),/50회/);
   assert.equal(await p.innerText('.qsj'),domains[2]);assert.equal(await p.locator('.opt').count(),band===1?4:2);
   await tap('[data-bm]');await tap('.opt');await wait('.exp');
   const record=await p.evaluate(({key,r})=>JSON.parse(localStorage[key]).rounds[r],{key,r:hi});
   assert.equal(record.answers.filter(v=>v!==null).length,1);assert(!record.deadline);
   await tap('#btnBack');if(await p.isVisible('#leaveSolve'))await tap('#exitSolve');
   await wait('#scrExams.on');
  }
  assert(!hits.filter(url=>!new URL(url).pathname.endsWith('/vod-openings.js')).some(url=>/\/(variable-v1\/|vod-|speech-|cases\/|variable-voice-v2\/)/.test(new URL(url).pathname)));
  assert(hits.some(u=>u.includes('/variable-voice-v3/')));
  assert.deepEqual(problems,[]);
  console.log('PASS',mobile?'390 mobile':'desktop','300 filtered counts, 50th learning & OX, search, bookmarks, 6 narrated examples, no reused media');
 }catch(e){
  console.log('context',problems.slice(-3),hits.slice(-6),(await p.innerText('body')).slice(-330));
  await shot('error');throw e;
 }finally{await p.close();}
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{await run(browser,true);await run(browser,false);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
