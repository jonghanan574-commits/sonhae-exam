// CHROMIUM_PATH=... SHOTS=/tmp/screens node tests/variable-browser.cjs http://127.0.0.1:8090/
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const base=process.argv[2],bank=require('../dist/variable-v1.json');
const key='sonhae_exam50.v20261202',vk=key+'.variable.v1';
const launch=async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const mobile of [true,false]){
  const sz=mobile?'mobile':'desktop',viewport=mobile?{width:390,height:844}:{width:1440,height:900};
  const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport,serviceWorkers:'block',ignoreHTTPSErrors:!!process.env.QA_TRUST_PROXY});
  const errors=[], requests=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.on('request',r=>requests.push(r.url()));
  p.setDefaultTimeout(10000);
  const events=await require('./session.cjs')(p,{bridge:true});
  // Offline fixture only. Emulate the WebView metrics branch, with every API intercepted.
  assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'webdriver',{value:false});
    Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 SonhaeAndroid/fixture'});
  });
  const click=async s=>p.locator(s).first()[mobile?'tap':'click'](), visible=s=>p.waitForSelector(s);
  const text=s=>p.innerText(s),get=k=>p.evaluate(k=>localStorage.getItem(k),k);
  const load=async()=>{
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.lgSigned?.());await p.waitForSelector('#splash',{state:'hidden'});
    await visible('#scrHome.on');
  };
  const shot=async n=>{
    if(process.env.SHOTS)await p.waitForSelector('#toast.show',{state:'detached'});
    await p.waitForTimeout(280);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1));
    if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,sz+'-'+n+'.png')});
  };
  const solve=async (r,n)=>{
    await visible('.opt');
    await p.evaluate(({r,n})=>{
      for(let i=0;i<40 && vodQuestion(r,i);i++){
        const q=vodQuestion(r,i);
        const opt=document.querySelectorAll('.opt')[(q.a+(i<n?0:1))%q.o.length];
        if(!opt || !document.querySelector('.qstem').textContent.includes(q.q))throw Error(q.id);
        opt.click();
        if(vodQuestion(r,i+1))document.querySelector('#btnQNext').click();
      }
    },{r,n});
  };
  const back=async()=>{await p.evaluate(()=>window.sonhaeBack());await p.waitForTimeout(230);};
  const leave=async()=>{await click('#btnBack');if(await p.isVisible('#leaveSolve'))await click('#exitSolve');};
  try{
    await load();await shot('home');
    for(const name of ['damage','life']){
      await click('[data-exam='+name+']');await click('#roundGrid [data-r="1"]');await visible('.opt');
      assert.match(await text('#btnQOmr'),name==='damage'?/50/:/40/);
      await click('[data-bm]');await click('.opt');await visible('.exp');
      await leave();await visible('#scrExams.on');await click('#examHome');
    }
    const prevKeys=[key,key+'.life.v1','sonhae_bm.v1','sonhae_bm.v1.life.v1'];
    const prev=await Promise.all(prevKeys.map(get));assert(prev.every(Boolean));
    await click('[data-exam=variable]');await shot('list');
    await click('#vGuide');assert.match(await text('#mBody'),/GMWB/);await shot('guide');await back();await visible('#scrExams.on');
    await click('#subjChips [data-s="2"]');await click('#roundGrid [data-r="1"]');
    await visible('.opt');assert.equal(await text('.qsj'),'판매·윤리');assert.equal(await p.locator('.opt').count(),4);
    await click('[data-bm]');await click('.opt');await visible('.exp');await click('.vod-b');
    await visible('#variableVod.on');
    await p.waitForFunction(()=>document.querySelector('#variableVod video').currentTime>.25);
    await click('.vf-play');const paused=await p.evaluate(()=>document.querySelector('.vf video').currentTime);await p.waitForTimeout(150);
    assert.equal(await p.evaluate(()=>document.querySelector('.vf video').currentTime),paused);
    await click('.vf-play');await back();await p.waitForSelector('#variableVod.on',{state:'hidden'});
    await leave();await visible('#scrExams.on');
    await click('#subjChips [data-s="all"]');await click('#examVod');await visible('#vodList button');
    await p.selectOption('#vodRound','1');await p.fill('#vodSearch','1번');assert.equal(await p.locator('#vodList button').count(),1);
    await p.fill('#vodSearch','');await p.selectOption('#vodRound','7');await click('#vodList button');assert.equal(await p.isVisible('#variableVod'),false);
    const offset=requests.length;
    for(let n=0;n<16;n++){
      const r=bank.find(x=>x.round<=6 && x.questions.some(q=>q.film===n));
      const q=r.questions.find(q=>q.film===n);
      await p.selectOption('#vodRound',String(r.round));await click('#vodList [data-vod="'+(q.n-1)+'"]');
      await visible('#variableVod.on');
      await p.waitForFunction(()=>document.querySelector('.vf video')?.readyState>=2);
      assert.ok((await p.getAttribute('.vf video','src')).endsWith('/'+String(n+1).padStart(2,'0')+'.mp4'));
      assert.equal(await text('.vf h2'),q.q);
      if(n===1||n===8){
        await click('[aria-label="다음 장면"]');await p.waitForFunction(()=>document.querySelector('.vf video').currentTime>5.1);
        await shot(n===1?'protection':'returns');
        if(mobile && n===1){await p.setViewportSize({width:844,height:390});await shot('landscape');await p.setViewportSize(viewport);}
      }
      await p.locator('.vf input').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input'));});
      assert.equal(await text('.vf-caption'),q.e);assert((await text('.vf-ans')).includes(q.key));
      await click('[aria-label="영상 닫기"]');await p.waitForSelector('#variableVod.on',{state:'hidden'});
    }
    assert(!requests.slice(offset).some(url=>/\/(speech-|vod-|cases\/|part-lesson)/.test(new URL(url).pathname)));
    await click('#modal .mh [data-mclose]');await click('#examHome');await click('#oxCard');await click('[data-variable-ox]');
    await click('#roundGrid [data-r="3"]');await visible('.v-ox');await shot('ox');await solve(3,14);
    await visible('#resultSheet.on');assert.match(await text('#resBody'),/14 \/ 20/);
    await click('button[data-close=res]');await back();await visible('#scrExams.on');
    await click('[data-vband="7"]');await click('#roundGrid [data-r="7"]');await visible('#vClock');await shot('exam');
    const first=JSON.parse(await get(vk)).rounds[7];assert(first.deadline && first.format==='IBT');
    await click('.opt');await leave();await visible('#scrExams.on');await p.selectOption('#vFormat','PBT');
    await click('#roundGrid [data-r="7"]');await visible('#vClock');assert.equal(JSON.parse(await get(vk)).rounds[7].deadline,first.deadline);
    await click('#btnQPrev');await solve(7,27);assert.equal(await p.locator('#qaBox .exp').count(),0);
    await click('#btnSubmit');await visible('#resultSheet.on');assert.match(await text('#resBody'),/67\.5/);assert.match(await text('#resBody'),/불합격/);
    await shot('fail');await click('button[data-close=res]');assert.equal(await p.locator('.vod-b').count(),0);
    await click('#btnShowRes');await visible('#resultSheet.on');
    await click('#resBody [data-exam-reward]');await p.evaluate(()=>window.__sonhaeRewardedResult('exam_result',false,true));
    assert.equal(await p.locator('.vod-b').count(),0);
    await click('#resBody [data-exam-reward]');await p.evaluate(()=>window.__sonhaeRewardedResult('exam_result',true,true));
    await click('button[data-close=res]');await visible('.vod-b');await back();await visible('#scrExams.on');
    await p.selectOption('#vFormat','PBT');await click('#roundGrid [data-r="8"]');await visible('#vClock');
    assert.equal(JSON.parse(await get(vk)).rounds[8].format,'PBT');
    await solve(8,28);await click('#btnSubmit');await visible('#resultSheet.on');
    assert.match(await text('#resBody'),/70/);assert.equal(await text('.res-verdict'),'합격');assert.match(await text('#resMode'),/PBT/);
    await shot('pass');await click('button[data-close=res]');await back();await visible('#scrExams.on');
    assert.deepEqual(await p.evaluate(()=>interstitials),['drill_result','exam_result','exam_result']);
    assert.deepEqual(await p.evaluate(()=>rewards),['exam_result','exam_result']);
    const vs=events.map(e=>JSON.parse(e.detail)).filter(d=>d.track==='variable');
    assert.deepEqual(vs.map(d=>d.mode),['ox','exam','exam']);assert.equal(vs[1].sScore,67.5);
    await click('[data-tab=notes]');await visible('#noteList .note');assert.equal(await p.locator('#noteList .note').count()>=31,true);
    await click('#noteFilterBtn');await visible('[data-nfk=variable2]');assert.equal(await p.locator('[data-nfk=life]').count(),0);
    await click('[data-nfk=all]');await click('#noteSeg [data-t=bm]');assert.equal(await p.locator('#noteList .note').count(),1);
    await click('[data-tab=stats]');await visible('#statsBody .hrow');assert.match(await text('#statsBody'),/67\.5점/);
    assert.doesNotMatch(await text('#statsBody'),/제3보험/);await shot('stats');
    assert.deepEqual(await Promise.all(prevKeys.map(get)),prev);
    await load();assert.match(await text('#heroRounds'),/2,?160/);
    await click('[data-exam=variable]');await click('#roundGrid [data-r="9"]');await visible('#vClock');
    await p.evaluate(()=>{const now=Date.now;Date.now=()=>now()+72*60000;});
    await visible('#resultSheet.on');assert.match(await text('#resBody'),/시간 종료/);
    assert.equal(JSON.parse(await get(vk)).rounds[9].submitted,true);
    assert.deepEqual(errors,[]);
    console.log('PASS',sz,'legacy x2, learn, 16 movies, OX, ads, 67.5/70, timer, notes, stats, isolation');
  }catch(error){
    console.log(sz,errors,events.slice(-3), (await text('body')).slice(-460));
    if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'failed.png')});throw error;
  }finally{await p.close();}
 }
 }finally{await browser.close();}
};
launch().catch(e=>{console.error(e);process.exitCode=1});
