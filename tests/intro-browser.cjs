// CHROMIUM_PATH=... node tests/intro-browser.cjs
// Hold the response before any of the app's layout arrives, then exercise
// the real service worker with a slow repeat navigation and an offline launch.
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { resolve, sep, extname } = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = resolve(__dirname, '../dist');
const types = {'.js':'text/javascript','.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json',
  '.png':'image/png','.webp':'image/webp','.json':'application/json'};
let gate;
const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    const data = await readFile(file);
    const mime = types[extname(file)] || 'application/octet-stream';
    if (path === '/' && gate) return gate(res, mime, data);
    res.writeHead(200, {'Content-Type': mime}).end(data);
  } catch { res.writeHead(404).end(); }
});

(async () => {
  const manifest = JSON.parse(await readFile(resolve(root, 'manifest.webmanifest')));
  assert.equal(manifest.background_color, '#3833B2');
  assert.equal(manifest.theme_color, manifest.background_color);
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  let resume;
  try {
    await new Promise(ok => server.listen(0, '127.0.0.1', ok));
    const home = 'http://127.0.0.1:' + server.address().port + '/';
    const p = await browser.newPage({viewport:{width:360,height:798},isMobile:true,hasTouch:true});
    await p.route('https://cdn.jsdelivr.net/**', route => route.abort());
    p.setDefaultTimeout(8000);
    const theme = () => p.locator('meta[name=theme-color]').getAttribute('content');
    const checkIntro = async () => {
      await p.waitForSelector('#splash');
      assert.equal(await theme(), manifest.theme_color);
      assert.deepEqual(await p.evaluate(() =>
        [document.documentElement,document.getElementById('splash')].map(el=>getComputedStyle(el).backgroundColor)
      ), ['rgb(56, 51, 178)','rgb(56, 51, 178)']);
    };
    const checkLogin = async () => {
      await p.waitForSelector('#splash',{state:'detached'});
      assert.equal(await theme(), '#F6F6FF');
      /* 2026-12-26: 첫 진입은 로그인 화면으로 덮지 않고 홈이 바로 보인다 (게이트는 누를 때만) */
      assert.equal(await p.locator('#login.on').count(),0);
      assert(await p.isVisible('#scrHome.on [data-exam=damage]'));
      assert.deepEqual(await p.evaluate(()=>window.__errs), []);
    };
    gate = (response, mime, data) => {
      const split = data.indexOf('<style>\n  :root{');
      assert(split > 0 && split < 8192, 'Send the intro in the first 8 KiB');
      response.writeHead(200, {'Content-Type':mime});
      response.write(data.subarray(0,split));
      resume = () => response.end(data.subarray(split));
    };
    await p.goto(home, {waitUntil:'commit'});
    await checkIntro();
    await p.waitForFunction(() => performance.getEntriesByName('first-paint').length > 0);
    assert.equal(await p.locator('#login').count(),0);
    await p.touchscreen.tap(100,200);
    await checkIntro();
    gate = null;
    resume();
    await checkLogin();
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.state === 'activated');
    let held = false;
    gate = (res, mime, data) => {
      held = true;
      resume = () => res.writeHead(200, {'Content-Type':mime}).end(data);
    };
    const start = Date.now();
    // The production worker waits 1200 ms for fresh HTML before its cached fallback.
    const response = await p.reload({waitUntil:'commit', timeout:1800});
    assert(Date.now() - start >= 1100, 'Wait for the fresh document before falling back');
    const elapsed = Date.now()-start;
    assert(response.fromServiceWorker() && held);
    gate = null;
    resume();
    await checkIntro();
    await p.waitForFunction(()=>+getComputedStyle(document.querySelector('.sp-ck')).opacity > .8);
    await p.waitForFunction(()=>+getComputedStyle(document.querySelector('.sp-bn')).opacity > .8);
    await checkLogin();
    await p.context().setOffline(true);
    await p.reload({waitUntil:'commit'});
    await checkIntro();
    await p.touchscreen.tap(50,100);
    await checkLogin();
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.reload({waitUntil:'domcontentloaded'});
    await checkLogin();
    console.log('PASS first paint before layout, early tap, cached launch ('+elapsed+' ms), check, logo, offline, reduced motion');
  } finally {
    if(gate && resume) resume();
    await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
