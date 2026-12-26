// CHROMIUM_PATH=... node tests/tarot-browser.cjs http://127.0.0.1:8070/
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2];
async function run(browser,width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,ignoreHTTPSErrors:process.env.QA_TRUST_PROXY==='1',reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  const local=['localhost','127.0.0.1'].includes(new URL(url).hostname);
  if(local)await require('./session.cjs')(page,{bridge:true});
  page.on('pageerror',e=>errors.push(e.message));
  const cdp=await context.newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
  const state=()=>page.evaluate(()=>{
    const deck=document.querySelector('#tfStage'),body=document.querySelector('#lkFull .lf-body');
    return {x:deck.scrollLeft,y:body.scrollTop,top:deck.getBoundingClientRect().top,
      count:+document.querySelector('#tfDone').textContent,limit:deck.scrollWidth-deck.clientWidth};
  });
  async function drag(x,y,dx,dy,cancel=false){
    await touch('touchStart',x,y);
    for(let i=1;i<=10;i++){
      await touch('touchMove',x+dx*i/10,y+dy*i/10);
      await page.waitForTimeout(17);
    }
    await touch(cancel?'touchCancel':'touchEnd');
  }
  async function pick(){
    const point=await page.evaluate(()=>{
      const y=document.querySelector('#tfStage').getBoundingClientRect().top+80;
      for(let x=40;x<innerWidth-20;x+=18){
        if(document.elementFromPoint(x,y)?.closest('.tf-card:not(.flip)'))return {x,y};
      }
    });
    assert(point,'No reachable face-down card');
    await page.touchscreen.tap(point.x,point.y);
  }
  async function swipe(dx,count,dy,cancel=false){
    const a=await state();
    await drag(dx<0?width-46:46,a.top+80,dx,dy,cancel);
    // Includes the old 420 ms auto-scroll and the third-card result delay.
    await page.waitForTimeout(890);
    const b=await state();
    assert.equal(b.count,count,'Dragging picked a card');
    assert.equal(b.y,a.y,'Reading scrolled while dragging');
    assert(Math.abs(b.top-a.top)<1,'Fan moved vertically');
    const expected=Math.max(0,Math.min(a.limit,a.x-dx));
    assert(Math.abs(b.x-expected)<3,'Fan did not follow finger '+JSON.stringify({a,b,expected}));
  }
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    if(local)await page.waitForFunction(()=>window.lgSigned?.());else await page.tap('#lgGuest');
    await page.tap('#tarotCard');
    await page.waitForTimeout(410);
    await swipe(-120,0,39);
    await pick();
    await swipe(130,1,-28);
    await pick();
    await swipe(-150,2,34);
    await swipe(46,2,0,true);
    await swipe(0,2,80);
    await drag(width/2,(await state()).top+246,4,-135);
    await page.waitForTimeout(380);
    assert((await state()).y>30,'Outside vertical scroll is blocked');
    await page.evaluate(()=>{document.querySelector('#lkFull .lf-body').scrollTop=0;});
    await page.waitForTimeout(180);
    await pick();
    await swipe(120,3,-18);
    assert.equal(await page.locator('#tfOut .tf-read').count(),3);
    assert.equal(await page.locator('#tfOut .rw-gate').count(),1);
    assert.equal(await page.locator('#tfOut .tf-read p.fortune-extra').count(),6);
    await page.tap('#rw_tarot');
    await page.waitForSelector('#tfOut .tf-ovr');
    await page.waitForTimeout(480);
    assert.equal(await page.locator('#tfOut .tf-ovr p.fortune-extra').count(),3);
    const checkWidth=async selector=>assert(await page.locator(selector).evaluate(el=>
      [...el.querySelectorAll('p.fortune-extra')].every(p=>p.clientWidth>0 && p.scrollWidth<=p.clientWidth+1 &&
        p.scrollHeight<=p.clientHeight+1 && p.getBoundingClientRect().right<=innerWidth+1)));
    await checkWidth('#tfOut');
    await page.tap('#tfShuffle');
    assert.equal((await state()).count,0);
    await swipe(118,0,5);
    await page.tap('#lfClose');
    await page.tap('#sajuCard');
    await page.tap('#sjGo');
    await page.waitForSelector('#sjBack');
    assert.equal(await page.locator('#sjOut .sj-sec p.fortune-extra, #sjOut .sj-hero p.fortune-extra').count(),38);
    assert((await page.locator('#sjOut').innerText()).includes('십신(十神)'), 'saju includes 십신 reading');
    await checkWidth('#sjOut');
    await page.tap('#sjBack');
    assert(await page.locator('#sjGo').isVisible());
    await page.tap('#lfClose');
    // 사주 결과를 한 번 본 뒤 다시 들어가면 입력 폼을 건너뛰고 결과를 바로 보여 준다.
    await page.tap('#sajuCard');
    await page.waitForSelector('#sjBack');
    assert(!(await page.locator('#sjGo').isVisible()), 'saju re-entry skips the form');
    await page.tap('#sjBack');
    assert(await page.locator('#sjGo').isVisible());
    await page.tap('#lfClose');
    await page.tap('#tarotCard');
    await page.waitForSelector('#tfToday:visible');
    assert.equal(await page.locator('#tfOut p.fortune-extra').count(),9);
    assert.equal(await page.locator('#tfOut .rw-gate').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,'swipe, picks, cancel, vertical reading, spread, shuffle, saju, return, saved cards');
  }finally{await context.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox'],
    ...(url.startsWith('https:') && process.env.HTTPS_PROXY ? {proxy:{server:process.env.HTTPS_PROXY}} : {})});
  try{await Promise.all([[360,862],[320,640],[768,912]].map(size=>run(browser,...size)));}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
