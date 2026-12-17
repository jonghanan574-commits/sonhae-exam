/* 손해보험 설계사 CBT — Service Worker
   - 화면(index.html): network-first → 새 배포가 바로 반영, 오프라인이면 캐시로 실행
   - 문제 데이터(b1~b5.json): network-first → 항상 최신, 오프라인이면 캐시로 실행
   - 아이콘·매니페스트: stale-while-revalidate → 빠르게 뜨고 백그라운드에서 갱신
*/
const VERSION = "sonhae-cbt-v20261218d";
// The original exam recordings are versioned in the file names.
const SPEECH = "sonhae-cbt-speech-s8-m7";
const CORE = VERSION + "-core";
const DATA = "sonhae-cbt-data"; // 배포가 바뀌어도 문제 캐시는 유지
const FONTS = "sonhae-cbt-fonts"; // Pretendard(CDN) — 버전과 무관하게 유지

// 영상 버튼을 누른 뒤에만 내려받아 같은 버전의 오프라인 캐시에 보관한다.
const LAZY_ASSETS = ["/vod-1.js","/vod-art.js","/vod-bank.js","/vod-study.js","/vod-scenes.js"];
const VOD_AUDIO = /^\/vod-(?:m7-(?:\d{2}|unit-\d{2}|cues)|s8-\d{2,3})\.mp3$/;
const CORE_ASSETS = [
  "/",
  "/index.html",
  "/knight.webp",
  "/privacy.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
  "/icons/apple-touch-icon.png",
  "/assets/art_hero.webp",
  "/assets/art_study.webp",
  "/assets/art_pass.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CORE).then((cache) =>
      // 하나가 실패해도 설치 자체는 진행
      Promise.all(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CORE && k !== SPEECH && k !== DATA && k !== FONTS)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res && res.status === 200 && res.type === "basic") {
      cache.put(request, res.clone());
    }
    return res;
  } catch (err) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (fallbackUrl) {
      const shell = await cache.match(fallbackUrl);
      if (shell) return shell;
    }
    return new Response(
      "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
        "<div style='font-family:-apple-system,sans-serif;padding:40px 22px;text-align:center;color:#0F1A33'>" +
        "<h2 style='font-size:18px'>오프라인 상태예요</h2>" +
        "<p style='color:#6B7691;font-size:13px;line-height:1.7'>인터넷에 연결한 뒤 다시 열어 주세요.<br>한 번 연 회차는 저장되어 있어 오프라인에서도 풀 수 있어요.</p></div>",
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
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

  const audio = VOD_AUDIO.test(path) || /^\/part-(?:sfx|male-\d+)\.mp3$/.test(path);
  // 파트별 공략은 선택한 과목만 받아 현재 버전의 오프라인 캐시에 둔다.
  const partData = /^\/part-(?:[0-3]|proof)\.json$/.test(path);
  if (partData || path === "/part-study.js" || path === "/part-map.js" || path === "/part-battle.js" || path === "/part-lesson.js" || path === "/part-voice.js" || audio || LAZY_ASSETS.includes(path)) {
    if (req.headers && req.headers.has("range")) return;
    let written;
    const response=(async () => {
      const cache = await caches.open(VOD_AUDIO.test(path) ? SPEECH : CORE);
      const cached = await cache.match(req);
      if (cached) return cached;
      const res = await fetch(req, {cache: "reload"});
      const mime=res.headers.get("content-type") || "";
      if (res.status===200 && (partData ? /application\/json/i : audio ? /^audio\//i : /javascript|ecmascript/i).test(mime)) {
        written=cache.put(req, res.clone()).catch(() => null);
      }
      return res;
    })();
    event.respondWith(response);
    event.waitUntil(response.then(()=>written,()=>null));
    return;
  }

  if (req.mode === "navigate" || path === "/" || path.endsWith("/index.html")) {
    event.respondWith(networkFirst(req, CORE, "/index.html"));
    return;
  }

  if (/^\/b[1-6]\.json$/.test(path)) {
    event.respondWith(networkFirst(req, DATA));
    return;
  }

  // 암기 드릴 문제은행(d/ox0~3.json, d/bl0~3.json)은 용량이 커서 한 번 받으면 캐시에서 바로
  if (/^\/d\/(ox|bl)[0-3]\.json$/.test(path) || path === "/d/meta.json") {
    event.respondWith(staleWhileRevalidate(req, DATA));
    return;
  }

  event.respondWith(staleWhileRevalidate(req, CORE));
});
