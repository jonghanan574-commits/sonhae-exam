/* 손해보험 설계사 CBT — Service Worker
   - 화면(index.html): network-first → 온라인이면 항상 네트워크 최신본, 오프라인이면 캐시로 실행
   - 문제 데이터(b1~b6.json): network-first → 항상 최신, 오프라인이면 캐시로 실행
   - 아이콘·매니페스트: stale-while-revalidate → 빠르게 뜨고 백그라운드에서 갱신
*/
const VERSION = "sonhae-cbt-v20261226v6";
// The original exam recordings are versioned in the file names.
const SPEECH = "sonhae-cbt-speech-s8-m7";
const CORE = VERSION + "-core";
// A newly opened lesson can finish downloading through the previous worker
// while this one is installing. Only reuse exact lesson asset URLs from it.
const PREVIOUS_LESSONS = "sonhae-cbt-v20261226v5-core";
const DATA = "sonhae-cbt-data"; // 배포가 바뀌어도 문제 캐시는 유지
const FONTS = "sonhae-cbt-fonts"; // Pretendard(CDN) — 버전과 무관하게 유지

/* 2026-12-26 사고 대응 — 앱 WebView 안에서 도는 서비스 워커의 요청에는 앱 표식이 빠진다.
   WebSettings.setUserAgentString("… SonhaeAndroid/1.1.2") 은 WebView 자신이 보내는 탐색·서브리소스에만 적용되고,
   서비스 워커가 fetch 로 보내는 요청은 WebView 기본 UA('; wv) … Version/4.0 …') 로 나간다.
   → 서버(oauth/_worker.js isAppWebView)가 앱임을 알아볼 수 있게, WebView 컨텍스트(=SW 자신의 UA 에 wv)일 때만
     X-Sonhae-App: 1 표식을 붙인다. 일반 브라우저의 서비스 워커 UA 에는 wv 가 없으므로 절대 붙지 않는다. */
const SW_UA = (self.navigator && self.navigator.userAgent) || "";
const APP_WEBVIEW = /SonhaeAndroid\/\d|;\s*wv\)|\bwv\b|Version\/4\.0/i.test(SW_UA);
function appAwareFetch(input, init) {
  if (!APP_WEBVIEW) return fetch(input, init);
  try {
    const headers = new Headers((init && init.headers) || (input && input.headers) || undefined);
    headers.set("X-Sonhae-App", "1");
    return fetch(input, Object.assign({}, init || {}, { headers }));
  } catch (e) {
    return fetch(input, init);
  }
}
/* 서버가 일반 웹 차단 화면(webBlockedPage)을 돌려줄 때 붙이는 표식. 이 응답은 앱 화면으로 쓰지도, 캐시에 넣지도 않는다. */
function isBlockedResponse(res) {
  try { return !!(res && res.headers && res.headers.get("X-Sonhae-Blocked") === "1"); } catch (e) { return false; }
}
/* 2026-12-26 이전 서비스 워커가 CORE 캐시에 이미 섞어 넣은 차단 화면(표식 헤더 없음)을 본문으로 판별한다.
   앱 본문(index.html, 약 0.8MB)은 content-length 가 커서 본문을 읽지 않는다. */
async function looksBlocked(res) {
  if (!res) return false;
  if (isBlockedResponse(res)) return true;
  try {
    if (!/text\/html/i.test(res.headers.get("content-type") || "")) return false;
    const len = Number(res.headers.get("content-length") || 0);
    if (len > 60000) return false;
    const text = await res.clone().text();
    return text.indexOf("Google Play에서 무료 설치") >= 0 && text.indexOf("기출문제 풀이·오답노트·AI 사진 해설") >= 0;
  } catch (e) { return false; }
}
/* 앱 WebView 안에서 서버가 차단 화면을 돌려줬을 때(방어선이 모두 뚫렸을 때)의 마지막 복구 응답.
   캐시·서비스 워커 등록을 비우고 다시 연다 → 다음 탐색은 WebView 자신의 UA(SonhaeAndroid/…)로 직접 나간다. */
function appRecoverResponse() {
  return new Response(
    "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
    "<script>(function(){try{" +
    "if(window.caches)caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));}).catch(function(){});" +
    "if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations)navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister();}));}).catch(function(){});" +
    "}catch(e){}setTimeout(function(){location.replace('/');},80);})();</scr" + "ipt>" +
    "<p style='font-family:-apple-system,sans-serif;padding:40px 22px;text-align:center;color:#0F1A33'>앱 화면을 다시 여는 중이에요…</p>",
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

// 목록이나 해설에서 공통 스크립트를 먼저 받으며 선택한 영상의 음성만 요청한다.
const LAZY_ASSETS = ["/variable-narration-v3.js","/variable-stories-v3.js","/variable-scenes-v3.js","/variable-narration-v2.js","/variable-film.js","/variable.js","/case-media.js","/vod-1.js","/vod-art.js","/vod-bank.js","/vod-study.js","/vod-scenes.js","/vod-data1.js"];
const VOD_AUDIO = /^\/vod-(?:m7-(?:\d{2}|unit-\d{2}|cues)|s8-\d{2,3})\.mp3$/;
const CLIP_AUDIO = /^\/speech-e\/\d+-\d+-\d+\.mp3$/;
const EXAM_CLIP = /^\/speech-v1\/vod-(?:m7-unit|s8)-\d+-\d+-\d+\.mp3$/;
// Keep the previous narration cache for offline fallback. New mastered
// excerpts use a distinct URL and cannot collide with 48 kbps originals.
const CLEAN_EXAM = /^\/speech-v2\/vod-(?:m7-\d{2}|(?:m7-unit|s8)-\d+-\d+-\d+)\.mp3$/;
const CLEAN_PART = /^\/speech-p2\/\d+-\d+-\d+\.mp3$/;
const VAR_CLIP = /^\/variable-v1\/(?:0[1-9]|1[0-6])\.mp4$/;
const CASE_ASSET = /^\/cases\/[a-z]+\.(?:mp4|webp)$/;
const CORE_ASSETS = [
  "/",
  "/variable.js?v=20261226v4",
  "/fortune-readings.js",
  "/vod-openings.js?v=20261221e",
  "/vod-posters.webp?v=20261221e",
  "/case-media.js?v=20261221e",
  "/privacy.html",
  "/account-delete.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
  "/icons/apple-touch-icon.png",
  "/assets/art_hero.webp",
  "/assets/art_study.webp",
  "/assets/art_pass.webp",
  "/assets/note_book.webp",
  "/study-char-ajumma-a.webp",
  "/study-char-ajumma-b.webp",
  "/result-char-wrong-a.webp",
  "/result-char-wrong-b.webp",
  "/result-char-right-a.webp",
  "/result-char-right-b.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CORE).then((cache) =>
      // 하나가 실패해도 설치 자체는 진행
      Promise.all(
        CORE_ASSETS.map((url) =>
          // 2026-12-23: cache:"reload" 는 방금 받아 둔 문서·이미지까지 통째로 다시 내려받았다.
          // 기본 캐시 모드(ETag 재검증 포함)로 시드해 설치 중복 다운로드를 없앤다.
          // 2026-12-26: cache.add 대신 seedCoreAsset — 앱 표식(X-Sonhae-App)을 붙이고, 차단 화면은 저장하지 않는다.
          seedCoreAsset(cache, url).catch(() => null)
        )
      )
    ).catch(() => null).then(() => { self.skipWaiting(); })   // 캐시 실패와 무관하게 새 워커를 즉시 대기 해제
    /* 2026-12-23 o: skipWaiting()의 프라미스를 install waitUntil 에서 기다리면
       '설치 완료 → 활성화' 순서가 서로를 기다리는 교착이 생겨 새 워커가 waiting 에 머문다.
       호출만 하고 반환하지 않아 설치가 끝나는 즉시 활성화(clients.claim → controllerchange)되게 한다. */
  );
});

/* install 시드. 서버(Cloudflare Pages)는 앱 WebView 에 '/' HTML 을 주고, 일반 웹·UA 없는 요청에는 차단 화면을 준다.
   - 앱 표식(X-Sonhae-App)을 붙여 가져오고, 차단 화면(X-Sonhae-Blocked)이나 200 이 아닌 응답은 절대 캐시에 넣지 않는다.
   - 홈 문서는 '/' 응답을 '/' 와 '/index.html' 두 키로 저장한다('index.html' 은 Pages 가 '/' 로 308 리다이렉트 하므로). */
async function seedCoreAsset(cache, url) {
  const res = await appAwareFetch(new Request(url, { cache: "default" }));
  if (!res || res.status !== 200 || res.type !== "basic" || isBlockedResponse(res)) return false;
  await cache.put(url, res.clone());
  if (url === "/") {
    try { await cache.put("/index.html", res.clone()); } catch (e) {}
  }
  return true;
}

/* activate 때 현재 CORE 캐시에 남은 (2026-12-26 이전의) 차단 화면을 찾아 지운다. */
async function purgeBlockedFromCore() {
  try {
    const cache = await caches.open(CORE);
    const keys = await cache.keys();
    for (const req of keys) {
      let path = "";
      try { path = new URL(req.url).pathname; } catch (e) {}
      if (path !== "/" && path !== "/index.html") continue;
      const hit = await cache.match(req);
      if (await looksBlocked(hit)) await cache.delete(req);
    }
  } catch (e) {}
}

// The previous release already contains the corrected indexes. Retire only
// obsolete ref 937 clips in case the device skipped that release.
async function retireOldNarration(keys) {
  const oldExam = ["vod-s8-31-1748-166", "vod-s8-31-1914-221", "vod-m7-unit-14-595-87"];
  const retired = [
    ...oldExam.flatMap(id => ["/speech-v1/"+id+".mp3", "/speech-v2/"+id+".mp3"]),
    "/speech-e/31-1748-387.mp3", "/speech-p2/31-1748-387.mp3"
  ];
  await Promise.all(keys.filter(k => k === SPEECH || k === PREVIOUS_LESSONS).map(async k => {
    const cache = await caches.open(k);
    await Promise.all(retired.map(path => cache.delete(path, {ignoreSearch:true})));
  }));
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all([
        retireOldNarration(keys).catch(() => null),
        /* 2026-12-23 o: 구버전 캐시를 남기지 않는다 — 현재 CORE·음성·문제·폰트만 유지하고 전량 삭제 */
        ...keys
          .filter((k) => k !== CORE && k !== SPEECH && k !== DATA && k !== FONTS)
          .map((k) => caches.delete(k))
      ])
    ).then(() => purgeBlockedFromCore().catch(() => null))
     .then(() => self.clients.claim())
  );
});

async function networkFirst(event, cacheName, fallbackUrl) {
  const request = event.request;
  const cache = caches.open(cacheName).catch(() => null);
  const valid = res => res && res.status === 200 && res.type === "basic" && !isBlockedResponse(res) &&
    (cacheName !== DATA || /application\/json/i.test(res.headers.get("content-type") || ""));
  // 첫 화면은 HTTP 캐시를 재검증한다. 느린 연결에서는 저장본을 먼저 열고
  // 네트워크 응답이 도착하면 다음 실행에 쓸 캐시까지 갱신한다.
  /* 2026-12-23: cache:"no-cache" 강제 재검증을 제거한다. 배포 헤더(max-age=0, must-revalidate)와
     ETag 조건부 요청이 그대로 최신성을 보장한다. */
  /* 2026-12-26: 문서 탐색(fallbackUrl 이 있는 요청)은 앱 WebView 서비스 워커에서 나가므로 앱 표식을 붙인다. */
  const network = (fallbackUrl ? appAwareFetch(request) : fetch(request)).catch(() => null);
  event.waitUntil(network.then(res => {
    // 차단 화면(isBlockedResponse)은 valid 가 false → 캐시에 저장하지 않는다.
    if (!valid(res)) return;
    const copy = res.clone();
    return cache.then(store => store && store.put(request, copy));
  }).catch(() => null));
  const saved = cache.then(async store => {
    if (!store) return null;
    const hit = await store.match(request, {ignoreSearch:true});
    if (valid(hit) && !(await looksBlocked(hit))) return hit;
    if (!fallbackUrl) return null;
    const fb = await store.match(fallbackUrl);
    return (valid(fb) && !(await looksBlocked(fb))) ? fb : null;
  }).catch(() => null);
  // 2026-12-23: HTML 문서(navigate·/·/index.html)는 온라인이면 항상 네트워크 최신본을 먼저 쓴다.
  // 예전에는 launch 에서 100ms 안에 응답이 없으면 캐시를 먼저 돌려줘 새 배포가 1~2번 늦게 반영됐다.
  // 문서는 네트워크 응답을 기다리되, 2초를 넘기면 저장본으로 먼저 열고 네트워크 응답으로 캐시를 갱신한다.
  // 문제 데이터(b*.json)는 기존처럼 1.2초 뒤 저장본을 먼저 쓸 수 있다(풀이 속도 유지).
  /* 2026-12-23 o: 느린 LTE 에서도 흰 화면·오래된 화면 대기가 없도록 문서 대기 상한을 1.2초로 낮춘다.
     캐시본을 먼저 열고(최대 1.2초) 네트워크 응답은 받는 대로 캐시를 갱신해 다음 실행에 쓴다. */
  const waitMs = 1200;
  let timer;
  try {
    const res = await Promise.race([
      network,
      new Promise(resolve => { timer = setTimeout(resolve, waitMs); })
    ]);
    if (valid(res)) return res;
    /* 2026-12-26: 차단 화면을 받았을 때
       - 앱 WebView: 절대 그 화면을 내보내지 않는다 — 저장된 앱 본문으로 열고, 없으면 복구 페이지.
       - 일반 웹 브라우저: 차단 화면 그대로(캐시본으로 우회시키지 않는다). 캐시에는 넣지 않는다. */
    if (isBlockedResponse(res)) {
      if (!(APP_WEBVIEW && fallbackUrl)) return res;
      const fbSaved = await saved;
      if (fbSaved) return fbSaved;
      return appRecoverResponse();
    }
    const fallback = await saved;
    if (fallback) return fallback;
    const response = res || await network;
    if (response) return response;
    if (!fallbackUrl) return new Response("", {status:504});
    return new Response(
      "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
        "<div style='font-family:-apple-system,sans-serif;padding:40px 22px;text-align:center;color:#0F1A33'>" +
        "<h2 style='font-size:18px'>오프라인 상태예요</h2>" +
        "<p style='color:#6B7691;font-size:13px;line-height:1.7'>인터넷에 연결한 뒤 다시 열어 주세요.<br>한 번 연 회차는 저장되어 있어 오프라인에서도 풀 수 있어요.</p></div>",
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  } finally { clearTimeout(timer); }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request)
    .then((res) => {
      if (res && res.status === 200 && res.type === "basic") {
        cache.put(request, res.clone());
      }
      return res;
    })
    .catch(() => null);
  return hit || network || new Response("", { status: 504 });
}

async function staleWhileRevalidateAny(request, cacheName) {
  // 교차 출처(opaque/cors) 응답까지 캐시 — Pretendard 웹폰트 오프라인 대비
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res && res.status === 200) {
        cache.put(request, res.clone()).catch(() => null);
      }
      return res;
    })
    .catch(() => null);
  return hit || network || new Response("", { status: 504 });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.hostname === "cdn.jsdelivr.net" && /\.(css|woff2)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidateAny(req, FONTS));
    return;
  }

  if (url.origin !== self.location.origin) return;

  const path = url.pathname;

  // 소셜 로그인 API(/api/auth/*)는 서비스 워커가 가로채거나 캐시하지 않는다.
  if (path.startsWith("/api/")) return;
  // 관리자 페이지(/admin)는 서버가 인증 상태에 따라 매번 그리는 화면 — 서비스 워커가 캐시하지 않는다 (2026-12-25)
  if (path === "/admin" || path === "/admin/" || path === "/admin.html") return;

  const audio = /^\/variable-voice-v[23]\/[a-f0-9]+\.mp3$/.test(path) || CLEAN_EXAM.test(path) || CLEAN_PART.test(path) || VOD_AUDIO.test(path) || EXAM_CLIP.test(path) || CLIP_AUDIO.test(path) || /^\/part-(?:sfx|male-\d+)\.mp3$/.test(path);
  // 파트별 공략은 선택한 과목만 받아 현재 버전의 오프라인 캐시에 둔다.
  const partData = path === "/variable-v1.json" || path === "/variable-v2.json" || path === "/variable-v3.json" || path === "/life-v1.json" || /^\/part-(?:[0-3]|proof)\.json$/.test(path);
  if (partData || /^\/part-(study|map|battle|lesson|voice|audio)\.js$/.test(path) ||
      audio || VAR_CLIP.test(path) || CASE_ASSET.test(path) || LAZY_ASSETS.includes(path)) {
    if (req.headers.has("range")) return;
    const type = partData ? /application\/json/i : audio ? /^audio\//i :
      path.endsWith(".mp4") ? /^video\/mp4/i : path.endsWith(".webp") ? /^image\/webp/i : /javascript|ecmascript/i;
    const valid = res => res && res.status === 200 && type.test(res.headers.get("content-type") || "");
    let written;
    const response=(async () => {
      // A disabled CacheStorage or full quota must never disable the online player.
      const cache=await caches.open(VOD_AUDIO.test(path) || EXAM_CLIP.test(path) || CLEAN_EXAM.test(path) || CLEAN_PART.test(path) ? SPEECH : CORE).catch(()=>null);
      async function lookup(){
        const hit=await cache.match(req).catch(()=>null);
        if(valid(hit))return hit;
        if(partData || audio || VAR_CLIP.test(path) || CASE_ASSET.test(path) || (path.endsWith(".js") && url.searchParams.has("v"))){
          return caches.match(req,{cacheName:PREVIOUS_LESSONS}).catch(()=>null);
        }
        return null;
      }
      const fresh=req.cache==="reload" || url.searchParams.has("retry");
      if(cache && !fresh){
        const hit=await lookup();
        if(valid(hit))return hit;
      }
      let res;
      try{res=await fetch(req,{cache:"reload"});}
      catch(err){
        // Reload requests can be made by a browser with its HTTP cache
        // disabled. Retain the offline copy if new bytes are unavailable.
        if(cache && fresh){
          const saved=await lookup();
          if(valid(saved))return saved;
        }
        throw err;
      }
      if(cache && valid(res)){
        written=cache.put(req,res.clone()).catch(()=>null);
      }
      return res;
    })();
    event.respondWith(response);
    event.waitUntil(response.then(()=>written,()=>null));
    return;
  }

  if (req.mode === "navigate" || path === "/" || path.endsWith("/index.html")) {
    event.respondWith(networkFirst(event, CORE, "/index.html"));
    return;
  }

  if (/^\/b[1-6]\.json$/.test(path) || path === "/ocr-bank.json") {
    event.respondWith(networkFirst(event, DATA));
    return;
  }

  // 암기 드릴 문제은행(d/ox0~3.json, d/bl0~3.json): 온라인이면 최신본을 먼저 받고(최대 1.2초)
  // 오프라인이면 캐시로 푼다. 2026-12-25 해설이 바뀐 배포가 첫 방문에도 바로 보이도록 network-first로 바꿈.
  if (/^\/d\/(ox|bl)[0-3]\.json$/.test(path) || path === "/d/meta.json") {
    event.respondWith(networkFirst(event, DATA));
    return;
  }

  event.respondWith(staleWhileRevalidate(req, CORE));
});
