// CHROMIUM_PATH=... node tests/variable-50.cjs http://127.0.0.1:8090/
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const site=process.argv[2];
assert(['127.0.0.1','localhost'].includes(new URL(site).hostname));
const last=require('../dist/variable-v2.json').at(-1);
async function run(browser,fallback){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',
  userAgent:'Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 Mobile Safari/537.36 SonhaeAndroid/fixture'});
 p.setDefaultTimeout(16000);
 const errors=[],files=new Set();
 p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 p.on('response',r=>{if(r.url().includes('variable-voice-v2/')&&r.ok())files.add(r.url());});
 const events=await require('./session.cjs')(p,{bridge:true});
 await p.addInitScript(block=>{
  Object.defineProperty(navigator,'webdriver',{value:false});
  Object.defineProperty(window,'speechSynthesis',{value:undefined});
  const NativeAudio=window.Audio,original=AudioBufferSourceNode.prototype.start;
  window.Audio=function(...args){
   const a=window.observed=new NativeAudio(...args);
   if(block)a.play=()=>Promise.reject(new DOMException('gesture required','NotAllowedError'));
   return a;
  };
  AudioBufferSourceNode.prototype.start=function(...args){
   window.lastSource=this;
   return original.apply(this,args);
  };
 },fallback);
 const tap=s=>p.locator(s).first().tap(),vis=s=>p.waitForSelector(s);
 const shot=async name=>{
  if(!process.env.SHOTS||fallback)return;
  await p.waitForTimeout(320);
  await p.screenshot({path:path.join(process.env.SHOTS,'round50-'+name+'.png')});
 };
 async function hear(stage){
  await p.waitForFunction(({stage,fallback})=>{
   if(!document.querySelectorAll('.vf-tabs span')[stage]?.classList.contains('now'))return false;
   const a=window.observed;
   return fallback?window.lastSource?.context.state==='running':
    a&&!a.paused&&!a.muted&&a.volume>.5&&a.currentTime>.15&&a.src.startsWith('blob:');
  },{stage,fallback});
  const rms=await p.evaluate(async f=>{
    const buf=f?lastSource.buffer:await VariableExam.audioContext().decodeAudioData(await (await fetch(observed.src)).arrayBuffer());
    const samples=buf.getChannelData(0);
    return Math.sqrt(samples.reduce((v,x)=>v+x*x,0)/samples.length);
  },fallback);
  assert(rms>.005,'silent audio at stage '+stage);
  return +rms.toFixed(3);
 }
 try{
  await p.goto(site,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.lgSigned?.());
  await p.waitForSelector('#splash',{state:'hidden'});
  await tap('[data-exam=variable]');await vis('#scrExams.on');
  if(fallback){
   await tap('#roundGrid [data-r="1"]');await tap('.opt');await tap('.vod-b');
   await vis('#variableVod.on');const rms=await hear(0);
   await tap('[aria-label="영상 닫기"]');
   assert.deepEqual(errors,[]);console.log('PASS Web Audio fallback, Web Speech disabled, RMS',rms);return;
  }
  await tap('[data-vband="7"]');await vis('#roundGrid [data-r="56"]');
  assert.equal(await p.locator('#roundGrid [data-r]').count(),50);
  assert.match(await p.innerText('#gridTitle'),/50회/);
  await shot('grid');await p.locator('#roundGrid [data-r="56"]').scrollIntoViewIfNeeded();await shot('last');
  await tap('#roundGrid [data-r="56"]');await vis('#vClock');await vis('.opt');
  await shot('start');
  await p.evaluate(data=>{
   for(const [idx,q] of data.questions.entries()){
    const text=[...document.querySelectorAll('.qstem,.qpass')].map(e=>e.textContent).join('\n');
    if(text!==q.q||window.vodQuestion(56,idx).id!==q.id)throw Error('wrong question '+q.id);
    document.querySelectorAll('.opt')[q.a].click();
    if(idx<39)document.querySelector('#btnQNext').click();
   }
  },last);
  assert.equal(await p.locator('.vod-b').count(),0);
  await tap('#btnSubmit');await vis('#resultSheet.on');
  assert.match(await p.innerText('#resTitle'),/실전 50회/);assert.match(await p.innerText('#resBody'),/40 \/ 40/);
  await shot('result');
  await tap('#resBody [data-exam-reward]');await p.evaluate(()=>window.__sonhaeRewardedResult('exam_result',true,true));
  await tap('button[data-close=res]');await tap('.vod-b');await vis('#variableVod.on');
  const rms=[await hear(0)];
  await tap('.vf-play');assert(await p.evaluate(()=>observed.paused));await tap('.vf-play');await hear(0);
  await tap('.vf-voice');assert(await p.evaluate(()=>observed.paused));await tap('.vf-voice');await hear(0);
  await tap('.vf-rate');assert.equal(await p.evaluate(()=>observed.playbackRate),1.25);
  for(const stage of [1,2,3]){
   await tap('[aria-label="다음 장면"]');rms.push(await hear(stage));
  }
  const shown=await p.textContent('.vf h2'),q=last.questions.find(q=>q.q===shown);
  assert.equal(await p.textContent('.vf-caption'),q.e);
  await shot('explanation');
  await tap('[aria-label="영상 닫기"]');assert(await p.evaluate(()=>observed.paused));
  await p.evaluate(()=>window.sonhaeBack());await vis('#scrExams.on');
  await tap('[data-tab=stats]');await vis('#statsBody .hrow');
  assert.match(await p.innerText('#statsBody'),/실전 50회/);
  const event=events.map(e=>JSON.parse(e.detail)).find(e=>e.track==='variable'&&e.mode==='exam');
  assert.equal(event.round,50);assert.equal(event.sScore,100);
  await p.reload({waitUntil:'domcontentloaded'});await vis('#scrHome.on');
  assert(await p.evaluate(()=>JSON.parse(localStorage['sonhae_exam50.v20261202.variable.v1']).rounds[56].submitted));
  assert(files.size>=3);assert.deepEqual(errors,[]);
  console.log('PASS 50 rounds, 40/40, ads, stats, persistence, playback controls, four audio stages RMS',rms);
 }catch(e){
  console.log(errors,files.size,(await p.innerText('body')).slice(-255));
  await shot('failure');throw e;
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{await run(browser,false);await run(browser,true);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
