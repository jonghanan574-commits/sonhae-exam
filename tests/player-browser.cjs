// Requires Playwright and a completed scripts/stage-pages.mjs staging directory.
// node tests/player-browser.cjs /path/to/staging
'use strict';
const {chromium}=require('playwright');
const {readFile}=require('node:fs/promises');
const {resolve,extname,sep}=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const root=resolve(process.argv[2]);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mp3':'audio/mpeg','.webp':'image/webp',
  '.mp4':'video/mp4','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+sep)){res.writeHead(400).end();return;}
  try{
    const data=await readFile(file);
    res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','content-length':data.length}).end(data);
  }catch{res.writeHead(404).end();}
});
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
    const origin='http://127.0.0.1:'+server.address().port;
    async function check(mode,width,height){
      const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:mode==='cache'?'allow':'block'});
      const page=await ctx.newPage();
      await require('./session.cjs')(page);
      const errors=[];
      let bad=true,release,signalExtension;
      const extensionRequested=new Promise(resolve=>{signalExtension=resolve;});
      const slow=new Promise(ok=>release=ok);
      page.setDefaultTimeout(9500);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('https://cdn.jsdelivr.net/**',async r=>{
        if(mode==='fonts')await slow;
        return r.abort().catch(()=>{});
      });
      await page.addInitScript(()=>{
        const AudioImpl=Audio,draw=CanvasRenderingContext2D.prototype.drawImage;
        window.tracks=[];window.hits=0;
        window.Audio=function(...args){const el=new AudioImpl(...args);tracks.push(el);return el;};
        CanvasRenderingContext2D.prototype.drawImage=function(el,...args){
          if(el instanceof HTMLVideoElement && el.currentTime>.1)hits++;
          return draw.call(this,el,...args);
        };
      });
      if(mode==='rapid'||mode==='back')await page.route('**/vod-1.js*',async r=>{
        signalExtension();
        await slow;await r.continue().catch(()=>{});
      });
      if(mode==='scripts')await page.route('**/vod-study.js*',r=>bad?r.abort():r.continue());
      if(mode==='audio')await page.route('**/*.mp3',r=>bad?r.abort():r.continue());
      if(mode==='delay')await page.route('**/*.mp3',async r=>{await slow;return r.continue().catch(()=>{});});
      if(mode==='missing'||mode==='legacy')await page.route('**/speech-v2/**',r=>r.fulfill({status:200,body:'<html>not an MP3</html>'}));
      if(mode==='missing')await page.route('**/speech-v1/**',r=>r.fulfill({status:200,body:'<html>not an MP3</html>'}));
      if(mode==='images')await page.route('**/cases/**',r=>r.abort());
      const tap=sel=>page.locator(sel).first().tap();
      const open=async(r,i)=>{
        await page.selectOption('#vodRound',String(r));
        await tap('#vodList [data-r="'+r+'"][data-vod="'+(i-1)+'"]');
        await page.waitForSelector('#vod.on');
      };
      const start=async()=>page.waitForFunction(()=>tracks.at(-1)?.currentTime>.32 && tracks.at(-1).duration>=60 && !tracks.at(-1).paused);
      const close=async()=>{
        await tap('#vodClose');
        await page.waitForSelector('#vod.on',{state:'detached'});
        await page.waitForTimeout(200);
        assert(await page.evaluate(()=>tracks.every(a=>a.paused)));
      };
      try{
        await page.goto(origin,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.lgSigned?.());
        await tap('#qVod');
        if(mode==='cache')await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
        if(mode==='rapid'||mode==='back'){
          // Only 1–3 are inline. Hold the file for 4 while Close's history.go
          // completes. An actual Back must still cancel a pending video.
          // Picker can already have preloaded the extension on pointerdown.
          await open(1,3);await start();
          const firstExtension=extensionRequested;
          await page.evaluate(async()=>{
            window.addEventListener('popstate',()=>{window.closedStep=true;},{once:true});
            document.querySelector('#vodClose').click();
            // Let the history observer see Close before the next tap. The new
            // player opens synchronously, even while its module is blocked.
            await Promise.resolve();
            await Promise.resolve();
            document.querySelector('#vodList [data-r="1"][data-vod="3"]').click();
          });
          await Promise.all([firstExtension,page.waitForFunction(()=>window.closedStep)]);
          assert(await page.isVisible('#vod.on'));
          assert.equal(await page.textContent('#vodTitle'),'1회 4번 · 손해보험');
          assert.equal(await page.locator('#vodCap, .vodCap').count(),0);  // 2026-12-24: 상단 중복 자막 바 제거
          assert(!await page.isVisible('#vodHint'));
          if(mode==='back'){
            await page.goBack();
            await page.waitForSelector('#vod.on',{state:'detached'});
            assert(await page.isVisible('#vodList'));
          }
          release();
          if(mode==='rapid'){
            await page.waitForSelector('#vod.on');await start();
            assert.equal(await page.textContent('#vodTitle'),'1회 4번 · 손해보험');
            await page.goBack();await page.waitForSelector('#vod.on',{state:'detached'});
            assert(await page.isVisible('#vodList'));
          }else{
            await page.waitForFunction(()=>!!window.VOD_SCENES['1-4']);
            assert(!await page.isVisible('#vod'));
          }
          assert(await page.evaluate(()=>tracks.every(a=>a.paused)));
          assert.deepEqual(errors,[]);
          console.log('PASS',mode,width,height);return;
        }
        await open(2,1);
        assert(!await page.isVisible('#vodHint'));
        assert.doesNotMatch(await page.innerText('#vod'),/준비 중|강의를 준비|음성 연결 중/);
        if(mode==='delay'){
          // The first shot must already move while every MP3 response is held.
          await page.waitForFunction(()=>hits>1);
          assert.equal(await page.evaluate(()=>tracks.length),0);
        }
        if(['audio','delay','scripts'].includes(mode)){
          await page.waitForFunction(()=>Number(document.querySelector('#vodProg').ariaValueNow)>0);
          assert.equal(await page.evaluate(()=>tracks.length),0);
          bad=false;release();
          if(mode!=='delay')await tap('#vodStatus');
        }
        await start();
        const bitrate=await page.evaluate(async()=>{
          const el=tracks.at(-1);
          const data=await (await fetch(el.src)).arrayBuffer();
          return Math.round(data.byteLength*8/el.duration/1000);
        });
        assert.equal(bitrate,['legacy','missing'].includes(mode)?48:96);
        if(mode==='cache'){
          await close();
          await ctx.setOffline(true);
          await open(2,1);await start();
          await ctx.setOffline(false);
        }
        if(mode!=='images')await page.waitForFunction(()=>hits>1);
        if(mode==='fonts')assert.equal(await page.evaluate(()=>document.readyState),'interactive');
        if(mode==='normal'){
          assert.equal(await page.getAttribute('#vodSfx','aria-pressed'),'false');
          await tap('#vodSfx');
          assert.equal(await page.evaluate(()=>localStorage.getItem('sonhae.vod.effects.v2')),'on');
          await tap('#vodSfx');
          assert.equal(await page.getAttribute('#vodSfx','aria-pressed'),'false');
          await tap('#vodBoardWrap');
          const at=await page.evaluate(()=>tracks.at(-1).currentTime);
          await page.waitForTimeout(240);
          assert.equal(await page.evaluate(()=>tracks.at(-1).currentTime),at);
          await tap('#vodSpeed');
          await tap('#vodRotate');
          await page.waitForFunction(()=>document.querySelector('#vod').classList.contains('vodWide'));
          await page.locator('#vodProg').press('ArrowRight');
          assert(Math.abs(await page.evaluate(()=>tracks.at(-1).currentTime)-at-10)<.3);
          await tap('#vodPlay');
          await page.waitForFunction(()=>tracks.at(-1).playbackRate===1.2 && !tracks.at(-1).paused);
          await page.evaluate(()=>{const a=tracks.at(-1);a.currentTime=a.duration-.27;});
          await page.waitForSelector('#vodPlay[aria-label="다시 재생"]');
          await tap('#vodPlay');await start();
        }
        await close();release();
        if(mode==='normal'){
          for(const [r,i] of [[1,1],[1,14],[1,50],[26,37],[51,50]]){
            await open(r,i);await start();
            assert.equal(await page.textContent('#vodTitle'),r+'회 '+i+'번 · '+await page.evaluate(([r,i])=>['손해보험','공통·법규','제3보험'][vodQuestion(r,i-1).s],[r,i]));
            await close();
          }
        }
        assert.deepEqual(await page.evaluate(()=>window.__vodErr||[]),[]);
        assert.deepEqual(errors,[]);
        console.log('PASS',mode,width,height);
      }finally{release();await ctx.close();}
    }
    for(const modes of [['fonts','audio','scripts'],['missing','images','delay'],['normal','cache','legacy'],['rapid','back']]){
      const results=await Promise.allSettled(modes.map((mode,i)=>check(mode,[360,786,320][i],[780,900,590][i])));
      for(const result of results)if(result.status==='rejected')throw result.reason;
    }
  }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
