// CHROMIUM_PATH=... node tests/solve-back.cjs http://127.0.0.1:8136/
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const url = process.argv[2];
const live = url.startsWith('https:');
(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox'],
    ...(live && process.env.HTTPS_PROXY ? {proxy:{server:process.env.HTTPS_PROXY}} : {})
  });
  const ctx = await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:360,height:680},
    reducedMotion:'reduce',ignoreHTTPSErrors:process.env.QA_TRUST_PROXY==='1'});
  const p = await ctx.newPage(), errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
  p.setDefaultTimeout(live?30000:6000);
  await p.addInitScript(()=>{
    window.adEvents=[];
    window.AndroidAd={
      showBanner(id){adEvents.push(id);},
      hideBanner(){adEvents.push('hide');}
    };
  });
  const visible=s=>p.locator(s).first().waitFor({state:'visible'});
  const hidden=s=>p.locator(s).first().waitFor({state:'hidden'});
  const tap=s=>p.locator(s).first().tap();
  const boot=async()=>{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await tap('#lgGuest');
    await visible('#scrHome.on');
    assert.equal(await p.locator('#adBanner,#adBannerTx').count(),0);
    assert.equal(await p.locator('#tabbar').evaluate(t=>getComputedStyle(t).bottom),'0px');
  };
  const ad=async show=>assert.equal(await p.evaluate(()=>adEvents.at(-1)),
    show?'ca-app-pub-8027085294061970/6031108065':'hide');
  const modal=async()=>{
    await visible('#leaveSolve[open]');
    assert.equal(await p.innerText('#leaveTitle'),'풀이를 중단할까요?');
    assert.equal(await p.textContent('#leaveText'),'진행 중인 풀이는 자동 저장돼요. 지금 나가시겠어요?');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'keepSolving');
    await ad(false);
  };
  const keep=async()=>{await modal();await tap('#keepSolving');await hidden('#leaveSolve');};
  const leave=async selector=>{await modal();await tap('#exitSolve');await visible(selector);await hidden('#leaveSolve');};
  const nativeBack=async()=>assert.equal(await p.evaluate(()=>window.sonhaeBack()),true);
  try{
    await boot();await ad(true);
    for(const tab of ['notes','stats','home']){
      await tap('[data-tab='+tab+']');await ad(true);await hidden('#leaveSolve');
    }
    await tap('[data-exam=damage]');await tap('#roundGrid [data-r="1"]');await tap('.opt');
    await visible('#qaBox .exp');
    await p.waitForTimeout(420);
    const position=await p.evaluate(()=>{
      const el=document.querySelector('#qscroll');
      el.scrollTop=128;
      return [el.scrollTop,history.state.step,document.querySelector('#qPos').textContent];
    });
    assert(position[0]>0);
    await p.goBack();await keep();
    assert.deepEqual(await p.evaluate(()=>[document.querySelector('#qscroll').scrollTop,history.state.step,
      document.querySelector('#qPos').textContent]),position);
    await tap('#btnQNext');await tap('#btnBack');await keep();
    assert.equal(await p.innerText('#qPos'),'2');
    await nativeBack();await leave('#scrExams.on');await ad(true);
    await p.goBack();await visible('#scrHome.on');await hidden('#leaveSolve');
    console.log('PASS learning, scroll, history, header, Android back and tabs');
    await tap('[data-exam=life]');await tap('[data-g=exam]');await tap('#roundGrid [data-r="41"]');
    await tap('.opt');await tap('#btnQOmr');await visible('#omrSheet.on');
    await p.goBack();await hidden('#omrSheet');await hidden('#leaveSolve');
    await p.goBack();await keep();await p.goBack();await leave('#scrExams.on');await ad(true);
    await tap('#roundGrid [data-r="41"]');await visible('.opt');
    assert.equal(await p.innerText('#qPos'),'2');
    console.log('PASS exam, answer sheet, repeated Back and resume');
    for(const card of ['ox','blank']){
      await boot();await tap('#'+card+'Card');await tap('#drPick [data-si="0"]');
      await visible('#drCard [data-pick]');
      await p.evaluate(()=>{
        document.querySelector('#drCard [data-pick]').click();
        document.querySelector('#drNext').click();
        document.querySelector('#drCard [data-pick]').click();
        document.querySelector('#drBack').click();
      });
      await keep();await p.waitForTimeout(400);
      const text=await p.innerText('#drCard');
      assert.match(await p.innerText('#drCount'),/^2 /);
      await p.goBack();await leave('#drPick [data-si]');
      await boot();await tap('#'+card+'Card');await tap('#drPick [data-si="0"]');
      await visible('#drCard [data-pick]');
      assert.equal(await p.innerText('#drCard'),text);
      assert.equal(await p.isEnabled('#drNext'),true);
      await nativeBack();await leave('#drPick [data-si]');
      await tap('#drBack');await visible('#scrHome.on');await ad(true);
      console.log('PASS',card,'auto-advance paused, saved random set and answers restored');
    }
    await tap('[data-part="0"]');await tap('[data-action=set]');await tap('.pe-opt');
    await tap('[data-action=next]');await visible('.pe-opt:enabled');
    const question=await p.innerText('.pe-question');
    await tap('#scrParts [data-action=back]');await keep();
    assert.equal(await p.innerText('.pe-question'),question);
    await p.goBack();await leave('[data-action=set]');await tap('[data-action=set]');
    await visible('.pe-opt:enabled');assert.equal(await p.innerText('.pe-question'),question);
    assert.deepEqual(errors,[]);
    console.log('PASS parts, set list and saved answers');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
