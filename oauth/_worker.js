/* 보험설계사 쪽집게 (sonhae-exam.pages.dev) — Cloudflare Pages Functions (advanced mode _worker.js)
 *
 * 소셜 로그인(카카오 · Google · 네이버)을 실제 OAuth 2.0 으로 처리하는 서버 코드.
 *  - /api/auth/*  → 아래에서 처리
 *  - 그 밖의 경로 → 기존 정적 파일을 env.ASSETS 로 그대로 넘김
 *
 * Pages 프로젝트 환경변수(설정 > 변수 및 보안 비밀):
 *   AUTH_SECRET            (필수, 세션·상태 쿠키 서명용 랜덤 키)
 *   KAKAO_REST_API_KEY / KAKAO_CLIENT_SECRET      (카카오 REST API 키 · 클라이언트 시크릿)
 *   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET       (Google OAuth 웹 클라이언트)
 *   NAVER_CLIENT_ID / NAVER_CLIENT_SECRET         (네이버 로그인 앱 — 준비되면 넣으면 바로 동작)
 *
 * 제공자 콘솔에 등록해야 하는 리다이렉트 URI:
 *   https://sonhae-exam.pages.dev/api/auth/kakao/callback
 *   https://sonhae-exam.pages.dev/api/auth/google/callback
 *   https://sonhae-exam.pages.dev/api/auth/naver/callback
 */

const APP_ORIGIN = "https://sonhae-exam.pages.dev";
const OAUTH_COOKIE = "sonhae_oauth";
const SESSION_COOKIE = "sonhae_sid";
const OAUTH_TTL_MS = 10 * 60 * 1000;
const SESSION_SECONDS = 30 * 24 * 60 * 60;

const PROVIDERS = {
  kakao: {
    id: "KAKAO_REST_API_KEY", secret: "KAKAO_CLIENT_SECRET", pkce: true, scope: "",
    authorize: "https://kauth.kakao.com/oauth/authorize",
    token: "https://kauth.kakao.com/oauth/token",
    user: "https://kapi.kakao.com/v2/user/me",
  },
  naver: {
    id: "NAVER_CLIENT_ID", secret: "NAVER_CLIENT_SECRET", pkce: false, scope: "",
    authorize: "https://nid.naver.com/oauth2.0/authorize",
    token: "https://nid.naver.com/oauth2.0/token",
    user: "https://openapi.naver.com/v1/nid/me",
  },
  google: {
    id: "GOOGLE_CLIENT_ID", secret: "GOOGLE_CLIENT_SECRET", pkce: true, scope: "openid",
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    user: "https://openidconnect.googleapis.com/v1/userinfo",
  },
};
const DEFAULT_NICK = { kakao: "카카오 수험생", naver: "네이버 수험생", google: "구글 수험생" };

const enc = new TextEncoder();
const dec = new TextDecoder();

/* ---------- base64url / hex ---------- */
function b64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(str) {
  const norm = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm + "===".slice((norm.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function hex(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}
function randomToken(n) {
  const b = new Uint8Array(n || 32);
  crypto.getRandomValues(b);
  return hex(b);
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/* ---------- crypto ---------- */
async function sha256(str) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(str)));
}
function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function sign(payload, secret) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return body + "." + b64url(sig);
}
async function unsign(token, secret) {
  if (!secret || !token || token.length > 4096) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot), sig = token.slice(dot + 1);
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    return JSON.parse(dec.decode(fromB64url(body)));
  } catch (e) {
    return null;
  }
}

/* ---------- cookies ---------- */
function readCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const s = part.trim();
    if (s.startsWith(name + "=")) return s.slice(name.length + 1);
  }
  return "";
}
function cookieHeader(name, value, path, maxAge) {
  return name + "=" + value + "; Path=" + path + "; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
}
function clearCookie(name, path) {
  return cookieHeader(name, "", path, 0);
}

/* ---------- responses ---------- */
const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};
function redirect(location, cookies) {
  const headers = new Headers(BASE_HEADERS);
  headers.set("Location", location);
  for (const c of cookies || []) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}
function json(obj, cookies) {
  const headers = new Headers(BASE_HEADERS);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const c of cookies || []) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(obj), { status: 200, headers });
}

/* ---------- provider config ---------- */
function providerConfig(provider, env) {
  const p = PROVIDERS[provider];
  if (!p) return null;
  const id = String((env && env[p.id]) || "").trim();
  const secret = String((env && env[p.secret]) || "").trim();
  if (!id || !secret) return null;
  return { id, secret, redirect: APP_ORIGIN + "/api/auth/" + provider + "/callback" };
}
function cleanNick(v) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
}
function parseProfile(provider, data) {
  if (!data || typeof data !== "object") return null;
  if (provider === "kakao") {
    const id = typeof data.id === "number" && Number.isSafeInteger(data.id) && data.id > 0 ? String(data.id) : "";
    const nick = (data.kakao_account && data.kakao_account.profile && data.kakao_account.profile.nickname) ||
      (data.properties && data.properties.nickname) || "";
    return { id, nick };
  }
  if (provider === "naver") {
    if (data.resultcode !== "00" || !data.response) return null;
    return { id: data.response.id ? String(data.response.id) : "", nick: data.response.nickname || data.response.name || "" };
  }
  if (provider === "google") {
    return { id: typeof data.sub === "string" ? data.sub : "", nick: data.name || "" };
  }
  return null;
}

/* ---------- handlers ---------- */
async function start(provider, url, env) {
  const p = PROVIDERS[provider];
  const clear = clearCookie(OAUTH_COOKIE, "/api/auth");
  const back = (reason) => redirect(APP_ORIGIN + "/?oauth_error=" + reason + "&provider=" + provider, [clear]);
  const c = providerConfig(provider, env);
  if (!c || !env.AUTH_SECRET) return back("setup");

  const state = randomToken(32);
  const verifier = p.pkce ? randomToken(32) : "";
  const agree = url.searchParams.get("agree") === "1" ? 1 : 0;

  const ap = new URLSearchParams({
    response_type: "code",
    client_id: c.id,
    redirect_uri: c.redirect,
    state: state,
  });
  if (p.scope) ap.set("scope", p.scope);
  if (p.pkce) {
    ap.set("code_challenge", b64url(await sha256(verifier)));
    ap.set("code_challenge_method", "S256");
  }
  const flow = await sign({ s: state, v: verifier, p: provider, a: agree, e: Date.now() + OAUTH_TTL_MS }, env.AUTH_SECRET);
  return redirect(p.authorize + "?" + ap.toString(), [cookieHeader(OAUTH_COOKIE, flow, "/api/auth", OAUTH_TTL_MS / 1000)]);
}

async function callback(provider, url, request, env) {
  const p = PROVIDERS[provider];
  const clear = clearCookie(OAUTH_COOKIE, "/api/auth");
  const fail = (reason) => redirect(APP_ORIGIN + "/?oauth_error=" + reason + "&provider=" + provider, [clear]);

  const c = providerConfig(provider, env);
  if (!c || !env.AUTH_SECRET) return fail("setup");

  const flow = await unsign(readCookie(request, OAUTH_COOKIE), env.AUTH_SECRET);
  const states = url.searchParams.getAll("state");
  if (!flow || flow.p !== provider || !flow.e || Date.now() > flow.e) return fail("state");
  if (states.length !== 1 || !safeEqual(states[0], flow.s)) return fail("state");
  if (url.searchParams.get("error")) return fail("cancel");
  const codes = url.searchParams.getAll("code");
  if (codes.length !== 1 || !codes[0] || codes[0].length > 4096) return fail("failed");

  let profile = null;
  try {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code: codes[0],
      redirect_uri: c.redirect,
      client_id: c.id,
      client_secret: c.secret,
    });
    if (p.pkce && flow.v) body.set("code_verifier", flow.v);
    if (provider === "naver") body.set("state", states[0]);

    const tr = await fetch(p.token, {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        "Accept": "application/json",
      },
      body: body.toString(),
    });
    if (!tr.ok) return fail("failed");
    const tj = await tr.json();
    if (!tj || typeof tj.access_token !== "string" || !tj.access_token) return fail("failed");

    const ur = await fetch(p.user, {
      method: "GET",
      redirect: "manual",
      headers: { "Authorization": "Bearer " + tj.access_token, "Accept": "application/json" },
    });
    if (!ur.ok) return fail("failed");
    profile = parseProfile(provider, await ur.json());
  } catch (e) {
    return fail("failed");
  }
  if (!profile || !profile.id) return fail("failed");

  /* 제공자 고유 ID 는 일방향 해시로만 보관한다 (이메일·이름·토큰은 저장하지 않음). */
  const uid = hex(await sha256(JSON.stringify([provider, c.id, profile.id])));
  const nick = cleanNick(profile.nick) || DEFAULT_NICK[provider] || "수험생";
  const sid = await sign(
    { p: provider, u: uid, n: nick, a: flow.a === 1 ? 1 : 0, e: Date.now() + SESSION_SECONDS * 1000 },
    env.AUTH_SECRET
  );
  const q = new URLSearchParams({ oauth: "ok", provider: provider });
  return redirect(APP_ORIGIN + "/?" + q.toString(), [clear, cookieHeader(SESSION_COOKIE, sid, "/", SESSION_SECONDS)]);
}

async function me(request, env) {
  if (!env.AUTH_SECRET) return json({ ok: false });
  const s = await unsign(readCookie(request, SESSION_COOKIE), env.AUTH_SECRET);
  if (!s || !s.p || !s.e || Date.now() > s.e) return json({ ok: false });
  return json({
    ok: true,
    provider: s.p,
    nick: s.n || DEFAULT_NICK[s.p] || "수험생",
    uid: s.u || "",
    agreed: s.a === 1,
  });
}

function logout() {
  return json({ ok: true }, [clearCookie(SESSION_COOKIE, "/")]);
}

function providersStatus(env) {
  const out = {};
  for (const k of Object.keys(PROVIDERS)) out[k] = !!(providerConfig(k, env) && env.AUTH_SECRET);
  return json(out);
}

async function handleAuth(request, env, url) {
  const parts = url.pathname.split("/").filter(Boolean); /* api, auth, ... */
  const route = parts.slice(2).join("/");

  if (request.method === "GET" && route === "providers") return providersStatus(env);
  if (request.method === "GET" && route === "me") return me(request, env);
  if (request.method === "POST" && route === "logout") return logout();

  const m = /^(kakao|naver|google)\/(start|callback)$/.exec(route);
  if (request.method === "GET" && m) {
    const provider = m[1], action = m[2];
    try {
      if (action === "start") return await start(provider, url, env);
      return await callback(provider, url, request, env);
    } catch (e) {
      return redirect(APP_ORIGIN + "/?oauth_error=failed&provider=" + provider, [clearCookie(OAUTH_COOKIE, "/api/auth")]);
    }
  }
  return json({ ok: false, error: "not_found" });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/auth" || url.pathname.startsWith("/api/auth/")) {
      return handleAuth(request, env, url);
    }
    return env.ASSETS.fetch(request);
  },
};
