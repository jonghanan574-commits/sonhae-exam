// CHROMIUM_PATH=... node tests/exams-browser.cjs http://127.0.0.1:8070
// Always use a fresh context. The fixtures only touch browser-local storage.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.argv[2];
const live=origin.startsWith('https:');
const mainKey='sonhae_exam50.v20261202';
const lifeKey=mainKey+'.life.v1';
(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    args:['--no-sandbox'],
    ...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})
  });
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
    ignoreHTTPSErrors:process.env.QA_TRUST_PROXY==="1"});
  const p=await context.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',dialog=>dialog.accept());
  p.setDefaultTimeout(live?40000:6000);
  const tap=async selector=>{await p.locator(selector).first().tap();};
  const txt=sel=>p.locator(sel).innerText();
  const count=sel=>p.locator(sel).count();
  const visible=sel=>p.waitForSelector(sel,{state:'visible'});
  await require('./session.cjs')(p,{bridge:true});
  const go=async()=>{await p.goto(origin,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.lgSigned?.());await visible('[data-exam=life]');};
  const get=key=>p.evaluate(key=>localStorage.getItem(key),key);
  try{
    await go();
    await p.evaluate(async key=>{
      const data=await (await fetch('/b1.json')).json();
      const answers=Array(50).fill(null);
      answers[0]=(data[0].questions[0].a+1)%4;
      localStorage.setItem(key,JSON.stringify({rounds:{1:{answers}},last:1,lastQ:0}));
      localStorage.setItem('sonhae_bm.v1','{"1":{"0":true}}');
      localStorage.setItem('sonhae_user.v1','{"nick":"카카오"}');
      localStorage.removeItem('sonhae_reset_epoch_v1');
    },mainKey);
    const original=await get(mainKey);
    await go();
    assert.equal(await get(mainKey),original);
    assert.equal(await p.isVisible('#adminBadge'),false);
    assert.equal((await txt('#lgEntry')).trim(),'');
    await tap('[data-exam=life]');
    assert.equal(await count('#roundGrid .rc'),20);
    await tap('[data-band="21"]');
    await visible('#roundGrid [data-r="40"]');
    await tap('[data-g="exam"]');
    assert.equal(await count('#roundGrid .rc'),11);
    await tap('[data-g="learn"]');
    await visible('#roundGrid [data-r="21"]');
    await tap('[data-band="1"]');
    await tap('#roundGrid [data-r="1"]');
    await visible('.opt');
    assert.match(await txt('#btnQOmr'),/40/);
    const a=await p.evaluate(()=>window.vodQuestion(1,0).a);
    await tap('[data-bm]');
    await tap('.opt[data-k="'+((a+1)%4)+'"]');
    await tap('.vod-b');
    await p.waitForFunction(()=>+document.querySelector('#lifeVod input[type=range]')?.value>.12);
    await p.goBack();
    await p.waitForSelector('#lifeVod.on',{state:'hidden'});
    await visible('#qaBox .exp');
    await tap('#btnQOmr');
    assert.equal(await count('#omrGrid button'),40);
    await tap('#omrGrid [data-qi="30"]');
    await p.waitForFunction(()=>document.querySelector('#qPos').textContent==='31');
    assert.equal(await p.evaluate(()=>vodQuestion(1,30).ref),937);
    assert.match(await txt('.qsj'),/제3/);
    await tap('#btnBack');
    await visible('#leaveSolve[open]');
    await tap('#keepSolving');
    assert.equal(await txt('#qPos'),'31');
    await p.goBack();
    await visible('#leaveSolve[open]');
    await tap('#exitSolve');
    await visible('#scrExams.on');
    await tap('[data-tab=notes]');
    await visible('#noteList .note');
    const lifeWrong=await txt('#noteList .nt');
    await tap('#scrNotes [data-track=damage]');
    await visible('#noteList .note');
    assert.notEqual(lifeWrong,await txt('#noteList .nt'));
    await tap('#scrNotes [data-track=life]');
    assert.equal(lifeWrong,await txt('#noteList .nt'));
    await tap('[data-tab=home]');
    await tap('[data-exam=life]');
    await tap('#examVod');
    await visible('#vodList button');
    assert.equal(await count('#vodList button'),40);
    await p.selectOption('#vodRound','51');
    await tap('#vodList [data-r="51"][data-vod="39"]');
    await p.waitForFunction(()=>+document.querySelector('#lifeVod input[type=range]')?.value>.12);
    await tap('#lifeVod .pe-head button');
    await visible('#modal.on');
    await tap('#modal .mh [data-mclose]');
    await tap('[data-band="41"]');
    await tap('#roundGrid [data-r="41"]');
    await visible('.opt');
    await tap('.opt');
    assert.equal(await count('#qaBox .vod-b'),0);
    // Life Insurance Association worked example: 10/20 common, 8/10 life, 5/10 third.
    await p.evaluate(()=>{
      for(let i=0;i<40;i++){
        document.querySelector('#btnQOmr').click();
        document.querySelector('#omrGrid [data-qi="'+i+'"]').click();
        const correct=i<10||(i>=20&&i<28)||(i>=30&&i<35);
        const k=(vodQuestion(41,i).a+(correct?0:1))%4;
        document.querySelector('.opt[data-k="'+k+'"]').click();
      }
    });
    await tap('#btnSubmit');
    await visible('#resultSheet.on');
    assert.match(await txt('#resBody'),/62\s*\/100\s*· 합격/);
    assert.match(await txt('#resBody'),/50\s*\/100\s*· 불합격/);
    assert.equal((JSON.parse(await get(lifeKey))).rounds[41].correct,23);
    assert.equal(await get(mainKey),original);
    await go();
    await tap('[data-tab=stats]');
    await visible('#statsBody .hrow');
    assert.match(await txt('#statsBody'),/62 · 50/);
    await tap('#scrStats [data-track=damage]');
    assert.equal(await count('#statsBody .hrow'),0);
    await tap('[data-tab=home]');
    await tap('[data-exam=damage]');
    await tap('#roundGrid [data-r="1"]');
    await visible(".opt");
    assert.equal(await txt("#qPos"),"2");
    await tap("#btnQPrev");
    await visible('.opt.mine-wrong');
    assert.match(await txt('#btnQOmr'),/50/);
    assert.equal(await count('.bmb.on'),1);
    assert.deepEqual(errors,[]);
    console.log('PASS profiles, storage upgrade, bookmarks, wrong answers, videos, navigation, 62/50, statistics and resume');
  }catch(error){
    console.error('Browser errors',errors);
    console.error((await txt('body')).slice(0,500));
    throw error;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
