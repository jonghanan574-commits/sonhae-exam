// CHROMIUM_PATH=... node tests/lecture-start.cjs http://127.0.0.1:8070/
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2], live=url.startsWith('https:');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox'],
    ...(live&&process.env.HTTPS_PROXY ? {proxy:{server:process.env.HTTPS_PROXY}}:{})});
  try{
    const ctx=await browser.newContext({viewport:{width:360,height:846},hasTouch:true,isMobile:true,
      ignoreHTTPSErrors:process.env.QA_TRUST_PROXY==='1'});
    const page=await ctx.newPage(), errors=[];
    if(!live)await require('./session.cjs')(page);
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(live?45000:10000);
    const tap=s=>page.locator(s).first().tap();
    await page.addInitScript(()=>{
      window.interruptions=[];
      window.starts=[];
      const banned=/해설을 (불러오|준비)|강의를 준비|로딩 중|준비 중|음성 연결 중/;
      function start(e){
        if(e.target.closest('[data-action=movie],[data-vod]')){
          const begin=performance.now();
          requestAnimationFrame(()=>{
            const player=document.querySelector('#vod.on,#lifeVod.on,#scrParts.on .pe-movie');
            starts.push({ms:Math.round(performance.now()-begin),first:!!player?.querySelector('canvas,.pe-stage')});
          });
        }
      }
      document.addEventListener('click',start,true);
      document.addEventListener('DOMContentLoaded',()=>{
        for(const el of document.querySelectorAll('#vod,#lifeVod,#scrParts,#vodList,#qaBox')){
          const observer=new MutationObserver(events=>{
            for(const e of events)for(const node of e.addedNodes){
              if(banned.test(node.textContent||''))interruptions.push(node.textContent.slice(0,120));
            }
          });
          observer.observe(el,{childList:true,subtree:true});
        }
      });
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    if(live)await tap('#lgGuest');else await page.waitForFunction(()=>window.lgSigned?.());
    await tap('#qVod');
    await tap('#vodList [data-vod="0"]');
    await page.waitForFunction(()=>document.querySelector('#vodTalk.on') && document.querySelector('#vodTime').textContent.startsWith('0:01'));
    await tap('#vodClose');
    await page.waitForTimeout(300);
    await page.goBack();
    await page.waitForSelector('#modal.on',{state:'detached'});
    const checkSlide=async selector=>{
      await page.waitForFunction(s=>+document.querySelector(s+' input[type=range]')?.value>.15,selector);
      assert(await page.locator(selector+' .pl-question').isVisible());
      assert.doesNotMatch(await page.innerText(selector),/준비 중|해설을 준비|연결 중/);
    };
    for(let s=0;s<4;s++){
      await tap('[data-part="'+s+'"]');
      await tap('#scrParts [data-action=set]');
      await tap('#scrParts [data-action=answer]');
      await tap('#scrParts [data-action=movie]');
      await checkSlide('#scrParts');
      await tap('#scrParts [data-action=back]');
      await page.waitForSelector('#scrParts [data-action=movie]');
      await tap('#scrParts [data-action=sets]');
      await tap('#scrParts [data-action=home]');
    }
    await tap('[data-exam=life]');
    await tap('#examVod');
    await tap('#vodList [data-vod="0"]');
    await checkSlide('#lifeVod');
    await tap('#lifeVod .pe-head button');
    const report=await page.evaluate(()=>({starts,interruptions}));
    console.log(JSON.stringify(report));
    assert.deepEqual(report.interruptions,[]);
    assert.equal(report.starts.length,6);
    assert(report.starts[0].first,'Non-life exam first frame was empty');
    assert.deepEqual(errors,[]);
    console.log('PASS both exams and all four subject videos');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
