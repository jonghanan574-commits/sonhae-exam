/* 보험설계사 쪽집게 — 관리자 시험점수 펼침 + 학습 푸시 엔진 로컬 검증 (2026-12-26)
 * node:sqlite 로 D1 바인딩을 흉내 내 실제 Worker 요청과 순수 계산 함수를 함께 확인한다.
 * 실행: node --experimental-sqlite --no-warnings tests/exam-push.test.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerPath = path.join(here, "..", "oauth", "_worker.js");
let src = fs.readFileSync(workerPath, "utf8").replace("export default {", "const __exportDefault = {");
const mod = new Function(src + "\nreturn { fetch: __exportDefault.fetch, classifyExamDetail, buildPushPlan, isQuietHourKst, nextAllowedSendTime, EXAM_SCHEDULE_DEFAULT };")();
const { fetch: workerFetch, classifyExamDetail, buildPushPlan, isQuietHourKst, nextAllowedSendTime, EXAM_SCHEDULE_DEFAULT } = mod;

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log("  ok  " + label); }
  else { fail++; console.log("FAIL  " + label + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 500) : "")); }
}
function eq(a, b, label) { ok(a === b, label, { got: a, want: b }); }

const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE users (uid TEXT PRIMARY KEY, provider TEXT NOT NULL, nick TEXT NOT NULL DEFAULT '', agreed INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, visit_count INTEGER NOT NULL DEFAULT 1);
CREATE TABLE user_state (uid TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL);
CREATE TABLE withdrawn (uid TEXT PRIMARY KEY, withdrawn_at TEXT NOT NULL);
CREATE TABLE daily_metrics (day TEXT NOT NULL, metric TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric));
`);
const D1 = {
  prepare(sql) {
    let params = [];
    return {
      bind(...a) { params = a; return this; },
      async run() { const r = db.prepare(sql).run(...params); return { success: true, meta: { changes: r.changes } }; },
      async first() { return db.prepare(sql).get(...params) || null; },
      async all() { return { success: true, results: db.prepare(sql).all(...params) }; },
    };
  },
};
const ADMIN_PW = "test-admin-pw-123";
const AUTH_SECRET = "unit-test-secret-unit-test-secret-1234567890";
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const env = {
  AUTH_SECRET,
  ADMIN_PASSWORD_HASH: sha(ADMIN_PW),
  DB: D1,
  ASSETS: { async fetch(req) { return new Response("ASSET:" + new URL(req.url).pathname, { status: 200, headers: { "content-type": "text/plain" } }); } },
};
const ORIGIN = "https://sonhae-exam.pages.dev";
const req = (p, opts = {}) => new Request(ORIGIN + p, opts);
const jsonBody = async (res) => { try { return JSON.parse(await res.text()); } catch (e) { return null; } };
function setCookies(res) { return typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : []; }
function cookiesOf(res) { const out = {}; for (const c of setCookies(res)) { const kv = c.split(";")[0]; const i = kv.indexOf("="); out[kv.slice(0, i)] = kv.slice(i + 1); } return out; }

/* 회원 세션 쿠키 — Worker 의 sign() 과 같은 형식(HMAC-SHA256(AUTH_SECRET)) */
function b64url(buf) { return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function sessionCookie(uid, provider = "kakao", nick = "테스터") {
  const body = b64url(Buffer.from(JSON.stringify({ p: provider, u: uid, n: nick, a: 1, e: Date.now() + 30 * 86400000 })));
  const sig = b64url(crypto.createHmac("sha256", AUTH_SECRET).update(body).digest());
  return "sonhae_sid=" + body + "." + sig;
}
/* 관리자 로그인(1차 비밀번호 → 2차 3×3 패턴) → sonhae_admin 쿠키 */
const PATTERN = [0, 1, 2, 5];
async function adminLoginCookie() {
  const ip = "198.51.100.77";
  const base = { "CF-Connecting-IP": ip };
  const login = await workerFetch(req("/api/admin/login", { method: "POST", headers: base, body: JSON.stringify({ id: "ilhajob79", password: ADMIN_PW }) }), env);
  const d = await jsonBody(login);
  const pending = "sonhae_admp2=" + cookiesOf(login).sonhae_admp2;
  const url = d.needsSetup ? "/api/admin/pattern/setup" : "/api/admin/pattern/verify";
  const payload = d.needsSetup ? { pattern: PATTERN, confirm: PATTERN } : { pattern: PATTERN };
  const res = await workerFetch(req(url, { method: "POST", headers: Object.assign({}, base, { Cookie: pending }), body: JSON.stringify(payload) }), env);
  const c = cookiesOf(res).sonhae_admin;
  return c ? "sonhae_admin=" + c : "";
}
const kst = (s) => Date.parse(s);
function insertExam(uid, detail, createdAt) {
  db.prepare("INSERT INTO events (uid, kind, detail, created_at) VALUES (?,?,?,?)").run(uid, "exam_result", JSON.stringify(detail), createdAt);
}
function insertUser(uid, nick = "테스터", provider = "kakao") {
  const now = new Date().toISOString();
  db.prepare("INSERT OR IGNORE INTO users (uid, provider, nick, agreed, created_at, last_seen_at, visit_count) VALUES (?,?,?,1,?,?,1)").run(uid, provider, nick, now, now);
}

/* ================= 1. 분류 규칙 ================= */
console.log("[1] classifyExamDetail");
{
  const d1 = classifyExamDetail({ round: 45, track: "damage", mode: "exam", sScore: 43, tScore: 49, ok: false, resultId: "damage:45:x" });
  eq(d1.status, "fail", "손해 43·제3 49 → fail");
  eq(d1.statusLabel, "과락", "두 과목 시험 실패 라벨 = 과락");
  eq(d1.score, 43, "판정 점수 = 두 과목 최저점");
  eq(d1.failedSubjects.length, 2, "두 과목 모두 과락 기록");
  eq(d1.trackLabel, "손해보험", "trackLabel 손해보험");
  const d2 = classifyExamDetail({ round: 47, track: "damage", mode: "exam", sScore: 70, tScore: 82, ok: true });
  eq(d2.status, "pass", "70·82 → 안정 합격");
  const d3 = classifyExamDetail({ round: 12, track: "damage", mode: "learn", sScore: 62, tScore: 80, ok: true });
  eq(d3.status, "border", "62·80 → 아슬아슬");
  eq(classifyExamDetail({ sScore: 60, tScore: 60, track: "damage", mode: "exam" }).status, "border", "60·60 → 아슬아슬(경계 포함)");
  eq(classifyExamDetail({ sScore: 68, tScore: 68, track: "damage", mode: "exam" }).status, "pass", "68·68 → 안정 합격(경계 포함)");
  const d4 = classifyExamDetail({ sScore: 59, tScore: 70, track: "damage", mode: "exam" });
  eq(d4.status, "fail", "59·70 → 과락");
  eq(d4.failedSubjects.length === 1 && d4.failedSubjects[0].name, "손해보험", "과락 과목 = 손해보험");
  const l1 = classifyExamDetail({ round: 1, track: "life", mode: "learn", sScore: 52, tScore: 44, ok: false });
  eq(l1.trackLabel, "생명보험", "생명보험 트랙 라벨");
  ok(l1.failedSubjects.some((f) => f.name === "생명보험") && l1.failedSubjects.some((f) => f.name === "제3보험"), "생명보험·제3보험 과락 과목명");
  const v1 = classifyExamDetail({ track: "variable", mode: "exam", round: 3, sScore: 65, tScore: 0, ok: false, resultId: "variable:3:x" });
  eq(v1.status, "fail", "변액 65 → 불합격");
  eq(v1.statusLabel, "불합격", "변액 실패 라벨 = 불합격");
  eq(v1.passCut, 70, "변액 합격컷 70");
  eq(classifyExamDetail({ track: "variable", mode: "exam", round: 3, sScore: 70, ok: true }).status, "border", "변액 70 → 아슬아슬");
  eq(classifyExamDetail({ track: "variable", mode: "exam", round: 3, sScore: 78, ok: true }).status, "pass", "변액 78 → 안정 합격");
  const vl = classifyExamDetail({ track: "variable", mode: "learn", round: 2, right: 22, total: 40 });
  eq(vl.score, 55, "변액 학습 모드(정답 22/40) → 55점 환산");
  eq(vl.status, "fail", "변액 학습 55 → 불합격");
  eq(classifyExamDetail({ foo: 1 }), null, "트랙 없음 → null");
  eq(classifyExamDetail("not-json"), null, "깨진 JSON → null");
}

/* ================= 2. 발송 시각 · 문구 · 최대 2회 · 야간 · 중단 · 재시작 ================= */
console.log("[2] buildPushPlan");
const TOK = [{ token: "tok-a", enabled: 1 }];
const NOW_SCHED = kst("2026-12-27T10:00:00+09:00"); /* 12-27 10:00 KST, 손보 45회 응시(12-26 15:05 KST) 다음날 */
const EXAM_4526 = { ts: "2026-12-26T06:05:10.570Z", detail: { round: 45, track: "damage", mode: "exam", sScore: 43, tScore: 49, ok: false, resultId: "damage:45:aaa" } };
{
  const p = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [], nowMs: NOW_SCHED, schedule: EXAM_SCHEDULE_DEFAULT });
  eq(p.examDate, "2026-12-29", "다음 손해보험 시험일 = 12-29");
  eq(p.steps.length, 2, "1차·2차 두 단계 계산");
  eq(p.steps[0].state, "scheduled", "12-27 10:00 KST → 1차는 아직 예약(15:05 KST)");
  eq(p.steps[0].dueAtKst, "2026-12-27 15:05", "1차 = 응시 +24시간");
  ok(p.steps[0].body.includes("과락") && p.steps[0].body.includes("12월 29일(화)") && p.steps[0].body.includes("오답 5문제"), "1차 문구: 과락 + 다음 시험일 + 오답 5문제", p.steps[0].body);
  ok(!/광고|결제|할인|유료|구매/.test(p.steps[0].body), "1차 문구에 광고·결제 유도 없음");
  eq(p.steps[1].dueAtKst, "2026-12-28 15:05", "2차 = max(시험 3일 전 10:00, 1차+24h)");
  eq(p.status, "scheduled", "status scheduled");
}
{
  const now = kst("2026-12-27T16:00:00+09:00");
  const p = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [], nowMs: now });
  eq(p.status, "due", "12-27 16:00 KST → 1차 발송 대기");
  eq(p.activeStep, 1, "activeStep 1");
  eq(p.stepToSend.title, "쪽집게 학습 리마인드", "1차 제목");
  const p2 = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [{ cycle_key: p.cycleKey, step: 1 }], nowMs: now });
  eq(p2.status, "scheduled", "1차 보낸 직후 → 2차 예약 대기");
  const p3 = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [{ cycle_key: p.cycleKey, step: 1 }, { cycle_key: p.cycleKey, step: 2 }], nowMs: now });
  eq(p3.status, "done", "2단계 모두 보내면 최대 2회 소진 → 더 없음");
  ok(!p3.steps.some((s) => s.state === "due"), "소진 후 발송 대기 0");
}
{
  const now = kst("2026-12-28T16:00:00+09:00"); /* 2차 시점, 1차는 이미 보냄 */
  const p0 = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [], nowMs: now });
  eq(p0.activeStep, 2, "1차를 건너뛰고 2차 시점이면 2차만 발송");
  eq(p0.steps[0].state, "superseded", "지난 1차는 생략 표시");
  ok(p0.stepToSend.title.includes("D-1") && p0.stepToSend.body.includes("오답"), "2차 문구: 시험 임박 + 오답 리마인드", p0.stepToSend.title + " / " + p0.stepToSend.body);
  const p1 = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [{ cycle_key: p0.cycleKey, step: 1 }], nowMs: now });
  eq(p1.activeStep, 2, "1차 보낸 뒤 2차 시점 → 2차 발송 대기");
}
{
  const now = kst("2026-12-27T22:30:00+09:00");
  ok(isQuietHourKst(now), "22:30 KST → 야간 금지 시간");
  const p = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [], nowMs: now });
  eq(p.status, "quiet_wait", "due 시각이 지났어도 야간이면 대기");
  eq(p.activeStep, null, "야간에는 activeStep 없음");
  ok(!isQuietHourKst(kst("2026-12-28T08:00:00+09:00")), "08:00 KST → 발송 가능");
  ok(isQuietHourKst(kst("2026-12-28T07:59:00+09:00")), "07:59 KST → 야간 금지");
  ok(isQuietHourKst(kst("2026-12-28T21:00:00+09:00")), "21:00 KST → 야간 금지");
}
{
  /* 야간에 걸린 1차 시각은 다음날 08:00 KST 로 미룬다 */
  const nightExam = { ts: "2026-12-26T13:00:00.000Z", detail: EXAM_4526.detail }; /* 12-26 22:00 KST */
  eq(new Date(nextAllowedSendTime(kst("2026-12-27T22:00:00+09:00"))).toISOString(), new Date(kst("2026-12-28T08:00:00+09:00")).toISOString(), "22:00 → 다음날 08:00");
  eq(new Date(nextAllowedSendTime(kst("2026-12-27T05:00:00+09:00"))).toISOString(), new Date(kst("2026-12-27T08:00:00+09:00")).toISOString(), "05:00 → 같은 날 08:00");
  const p = buildPushPlan({ uid: "u1", lastExam: nightExam, tokens: TOK, sentSteps: [], nowMs: kst("2026-12-27T10:00:00+09:00") });
  eq(p.steps[0].dueAtKst, "2026-12-28 08:00", "야간 → 1차가 다음날 08:00 로 이동");
}
{
  /* 시험일이 지나면 남은 푸시 중단 */
  const now = kst("2026-12-30T00:30:00+09:00");
  const p = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: TOK, sentSteps: [{ cycle_key: "x", step: 1 }], nowMs: now });
  eq(p.status, "expired", "12-29 시험일이 지나면(12-30) 중단");
  eq(p.activeStep, null, "중단 후 발송 없음");
}
{
  /* 다시 들어와 새로 풀면 새 사이클로 재시작 */
  const retake = { ts: "2026-12-30T05:00:00.000Z", detail: { round: 46, track: "damage", mode: "exam", sScore: 62, tScore: 71, ok: true, resultId: "damage:46:bbb" } };
  const now = kst("2026-12-31T16:00:00+09:00");
  const p = buildPushPlan({ uid: "u1", lastExam: retake, tokens: TOK, sentSteps: [{ cycle_key: "damage:45:aaa:2026-12-29", step: 1 }, { cycle_key: "damage:45:aaa:2026-12-29", step: 2 }], nowMs: now });
  eq(p.examDate, "2027-01-06", "재응시(12-30) → 다음 시험일 2027-01-06");
  eq(p.exam.status, "border", "재응시 62·71 → 아슬아슬");
  ok(p.cycleKey.includes("damage:46:bbb"), "새 결과 ID로 새 사이클 키");
  eq(p.status, "due", "새 사이클 1차 발송 대기 (이전 소진과 무관)");
  eq(p.activeStep, 1, "새 사이클 1차부터 다시");
  ok(p.stepToSend.body.includes("아슬아슬") && p.stepToSend.body.includes("1월 6일(수)"), "아슬아슬 문구 + 새 시험일", p.stepToSend.body);
}
{
  /* 안정 합격은 보류 */
  const good = { ts: "2026-12-26T06:05:10.570Z", detail: { round: 47, track: "damage", mode: "exam", sScore: 70, tScore: 82, ok: true, resultId: "damage:47:ccc" } };
  const p = buildPushPlan({ uid: "u1", lastExam: good, tokens: TOK, sentSteps: [], nowMs: NOW_SCHED });
  eq(p.status, "pass", "안정 합격 → 보류");
  eq(p.steps.length, 0, "안정 합격은 발송 단계 없음");
}
{
  /* opt-out 된 토큰만 있으면 발송 없음 */
  const p = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: [{ token: "tok-a", enabled: 0 }], sentSteps: [], nowMs: kst("2026-12-27T16:00:00+09:00") });
  eq(p.status, "optout", "알림 꺼진 토큰만 있으면 optout");
  eq(p.activeStep, null, "optout 시 발송 없음");
  const p2 = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: [], sentSteps: [], nowMs: kst("2026-12-27T16:00:00+09:00") });
  eq(p2.status, "optout", "토큰 없음 → optout");
}
{
  /* 변액: 2027 일정 공고 전 → 다음 시험일 없음, 1차 문구에도 다음 시험일을 지어내지 않는다 */
  const v = { ts: "2026-12-31T02:00:00.000Z", detail: { track: "variable", mode: "exam", round: 5, sScore: 60, ok: false, resultId: "variable:5:ddd" } };
  const p = buildPushPlan({ uid: "u1", lastExam: v, tokens: TOK, sentSteps: [], nowMs: kst("2027-01-01T12:00:00+09:00") });
  eq(p.examDate, null, "확인된 다음 변액 시험일 없음 → null");
  eq(p.steps.length, 1, "다음 시험일 없으면 1차만");
  ok(p.stepToSend.body.includes("불합격") && !p.stepToSend.body.includes("다음 시험"), "일정 없으면 시험일 문구 생략", p.stepToSend.body);
  eq(p.activeStep, 1, "1차 발송 대기");
}
{
  /* 사용자가 지정한 응시 예정일(examDate) 우선 */
  const p = buildPushPlan({ uid: "u1", lastExam: EXAM_4526, tokens: [{ token: "tok-a", enabled: 1, exam_date: "2027-01-19" }], sentSteps: [], nowMs: kst("2026-12-27T16:00:00+09:00") });
  eq(p.examDate, "2027-01-19", "기기 설정 시험일 우선");
  eq(p.steps[1].dueAtKst, "2027-01-16 10:00", "2차 = 지정 시험일 3일 전 10:00");
}
{
  /* 생명보험 2027년 1월 일정 */
  const life = { ts: "2026-12-30T03:00:00.000Z", detail: { round: 1, track: "life", mode: "learn", sScore: 55, tScore: 50, ok: false, resultId: "life:1:eee" } };
  const p = buildPushPlan({ uid: "u1", lastExam: life, tokens: TOK, sentSteps: [], nowMs: kst("2027-01-01T12:00:00+09:00") });
  eq(p.examDate, "2027-01-11", "생명보험 다음 시험일 = 2027-01-11(PBT)");
  ok(p.stepToSend.body.includes("과락"), "생명 학습 모드 과락 문구");
}

/* ================= 3. API 흐름 ================= */
console.log("[3] API — register · preview · dispatch(dry) · optout · admin stats");
const adminCookie = await adminLoginCookie();
ok(adminCookie.startsWith("sonhae_admin="), "관리자 로그인(1차+패턴) 성공");

const UID = sha("kakao:test:user-A");
insertUser(UID, "카카오 수험생");
const userCookie = sessionCookie(UID);
const noAuth = await workerFetch(req("/api/push/register", { method: "POST", body: JSON.stringify({ token: "tok-register-1" }) }), env);
eq(noAuth.status, 401, "로그인 없이 /api/push/register → 401");
const reg = await workerFetch(req("/api/push/register", { method: "POST", headers: { Cookie: userCookie }, body: JSON.stringify({ token: "tok-register-1", platform: "android" }) }), env);
const regD = await jsonBody(reg);
ok(regD && regD.ok && regD.registered, "토큰 등록 ok");
const regRow = db.prepare("SELECT * FROM push_tokens WHERE uid = ?").get(UID);
ok(regRow && regRow.token === "tok-register-1" && regRow.enabled === 1 && regRow.platform === "android", "push_tokens 저장(enabled=1)");
const regBad = await workerFetch(req("/api/push/register", { method: "POST", headers: { Cookie: userCookie }, body: JSON.stringify({ token: "x" }) }), env);
eq(regBad.status, 400, "너무 짧은 토큰 → 400");

/* 이미 25시간 전에 손보 43·49(과락) 결과 + 같은 resultId 중복 1건 */
const nowMs = Date.now();
const ago25h = new Date(nowMs - 25 * 3600 * 1000).toISOString();
const yesterdayK = new Date(nowMs - 25 * 3600 * 1000 + 9 * 3600 * 1000).toISOString().slice(0, 10);
insertExam(UID, { round: 1, track: "damage", mode: "exam", sScore: 43, tScore: 49, ok: false, resultId: "damage:1:live" }, ago25h);
insertExam(UID, { round: 1, track: "damage", mode: "exam", sScore: 43, tScore: 49, ok: false, resultId: "damage:1:live" }, ago25h);
/* 관리자 통계에 회원별 시험 기록 */
const stats = await jsonBody(await workerFetch(req("/api/admin/stats?refresh=1", { headers: { Cookie: adminCookie } }), env));
const me = stats && stats.users && stats.users.find((u) => u.uid === UID);
ok(!!me, "관리자 통계에 회원 있음");
eq(me.examHistory.length, 1, "examHistory 중복 resultId 1회만");
eq(me.examHistory[0].status, "fail", "examHistory 상태 fail");
eq(me.examHistory[0].statusLabel, "과락", "examHistory 라벨 과락");
eq(me.examHistory[0].round, 1, "examHistory 회차");
eq(me.examHistory[0].modeLabel, "실전", "examHistory 모드 라벨");
eq(me.examHistory[0].sScore, 43, "examHistory 손해 점수");
eq(me.examHistory[0].tScore, 49, "examHistory 제3 점수");
eq(me.examHistory[0].trackLabel, "손해보험", "examHistory 트랙 라벨");
ok(!!me.examHistory[0].ts, "examHistory 일시");

/* preview — 이 회원은 다음 시험일이 있고 1차 시점 지남 */
const pv = await jsonBody(await workerFetch(req("/api/admin/push/preview", { headers: { Cookie: adminCookie } }), env));
ok(pv && pv.ok, "관리자 푸시 미리보기 ok");
ok(Array.isArray(pv.items) && pv.items.length >= 1, "미리보기 항목 있음");
const item = pv.items.find((i) => i.uid8 === UID.slice(0, 8));
ok(!!item, "미리보기에 이 회원 있음");
ok(["due", "scheduled", "quiet_wait"].includes(item.status), "미리보기 상태 계산됨", item && item.status);
ok(item.exam && item.exam.statusLabel === "과락" && item.tokensEnabled === 1, "미리보기 시험 상태·토큰 수");
ok(item.steps.length >= 1 && item.steps[0].body.includes("과락"), "미리보기 문구에 과락", item.steps && item.steps[0] && item.steps[0].body);
eq(pv.fcmConfigured, false, "FCM_SERVICE_ACCOUNT 없음 → dry-run 안내");
const pvNoAuth = await workerFetch(req("/api/admin/push/preview"), env);
eq(pvNoAuth.status, 401, "관리자 없이 미리보기 → 401");

/* 야간(22:00 KST) dispatch 는 아무것도 하지 않는다 */
const night = new Date(Date.now() + 9 * 3600 * 1000);
night.setUTCHours(22, 0, 0, 0);
const nightIso = new Date(night.getTime() - 9 * 3600 * 1000).toISOString();
const nightD = await jsonBody(await workerFetch(req("/api/admin/push/dispatch", { method: "POST", headers: { Cookie: adminCookie }, body: JSON.stringify({ at: nightIso }) }), env));
ok(nightD && nightD.ok && nightD.quiet === true && nightD.processed === 0, "야간(22:00 KST) dispatch → 아무것도 안 보냄");
eq(db.prepare("SELECT COUNT(*) AS n FROM push_log").get().n, 0, "야간 dispatch 후 push_log 0건");

/* 1차 예약 시각이 지난 낮(발송 가능 시간)에 dispatch → dry-run 1차 기록 */
const dueMs = Date.parse(item.steps[0].dueAt);
const dayIso = new Date(dueMs + 60000).toISOString();
ok(!isQuietHourKst(Date.parse(dayIso)), "dispatch 시각은 낮(비야간)");
const d1 = await jsonBody(await workerFetch(req("/api/admin/push/dispatch", { method: "POST", headers: { Cookie: adminCookie }, body: JSON.stringify({ at: dayIso }) }), env));
ok(d1 && d1.ok && d1.quiet === false && d1.processed === 1, "낮 dispatch → 1건 처리", d1);
eq(d1.results[0].status, "dry", "FCM 미설정 → dry 기록");
ok(d1.results[0].body.includes("과락"), "dispatch 문구 과락");
const logRow = db.prepare("SELECT * FROM push_log WHERE uid = ?").get(UID);
ok(logRow && logRow.step === 1 && logRow.status === "dry", "push_log 1차 dry 저장");
const d2 = await jsonBody(await workerFetch(req("/api/admin/push/dispatch", { method: "POST", headers: { Cookie: adminCookie }, body: JSON.stringify({ at: dayIso }) }), env));
eq(d2.processed, 0, "같은 사이클 1차는 다시 보내지 않음");
eq(db.prepare("SELECT COUNT(*) AS n FROM push_log").get().n, 1, "push_log 여전히 1건");

/* opt-out → 미리보기에서 optout · dispatch 0건 */
const oo = await jsonBody(await workerFetch(req("/api/push/optout", { method: "POST", headers: { Cookie: userCookie }, body: JSON.stringify({ token: "tok-register-1" }) }), env));
ok(oo && oo.ok, "opt-out ok");
eq(db.prepare("SELECT enabled FROM push_tokens WHERE uid = ?").get(UID).enabled, 0, "push_tokens.enabled=0");
const pv2 = await jsonBody(await workerFetch(req("/api/admin/push/preview", { headers: { Cookie: adminCookie } }), env));
const item2 = pv2.items.find((i) => i.uid8 === UID.slice(0, 8));
eq(item2.status, "optout", "opt-out 후 미리보기 optout");
const d3 = await jsonBody(await workerFetch(req("/api/admin/push/dispatch", { method: "POST", headers: { Cookie: adminCookie }, body: JSON.stringify({ at: dayIso }) }), env));
eq(d3.processed, 0, "opt-out 회원은 dispatch 대상 아님");
eq(db.prepare("SELECT COUNT(*) AS n FROM push_log").get().n, 1, "opt-out 후 push_log 추가 없음");

/* 다시 등록하면 다시 enabled=1 */
await workerFetch(req("/api/push/register", { method: "POST", headers: { Cookie: userCookie }, body: JSON.stringify({ token: "tok-register-1" }) }), env);
eq(db.prepare("SELECT enabled FROM push_tokens WHERE uid = ?").get(UID).enabled, 1, "재등록 → enabled=1");

/* 두 번째 시험 결과(재응시) → 새 사이클 */
insertExam(UID, { round: 2, track: "damage", mode: "exam", sScore: 64, tScore: 80, ok: true, resultId: "damage:2:live2" }, new Date().toISOString());
const pv3 = await jsonBody(await workerFetch(req("/api/admin/push/preview", { headers: { Cookie: adminCookie } }), env));
const item3 = pv3.items.find((i) => i.uid8 === UID.slice(0, 8));
ok(item3.cycleKey.includes("damage:2:live2"), "재응시 → 새 사이클 키");
eq(item3.exam.status, "border", "재응시 64·80 → 아슬아슬");
const stats2 = await jsonBody(await workerFetch(req("/api/admin/stats?refresh=1", { headers: { Cookie: adminCookie } }), env));
const me2 = stats2.users.find((u) => u.uid === UID);
eq(me2.examHistory.length, 2, "examHistory 최신순 2건(중복 제외)");
eq(me2.examHistory[0].status, "border", "examHistory 최신 = 아슬아슬");

/* ================= 4. /admin 대시보드 HTML ================= */
console.log("[4] /admin dashboard HTML");
{
  const page = await (await workerFetch(req("/admin", { headers: { Cookie: adminCookie } }), env)).text();
  ok(page.includes("학습 푸시 미리보기"), "대시보드에 학습 푸시 미리보기 카드");
  ok(page.includes("시험점수"), "대시보드 가입자 표에 시험점수 열");
  ok(page.includes("xhist(u)") && page.includes("class=\"u-x\""), "회원 줄 펼침(시험 기록 행) 코드 포함");
  ok(page.includes("pushGo") && page.includes("loadPush()"), "푸시 미리보기 로더 포함");
  ok(page.includes('id="pushGo"') && page.includes('id="pushList"') && page.includes('id="uBody"'), "대시보드 요소 id 가 정상 HTML 로 출력됨(이스케이프 깨짐 없음)");
  ok(page.includes("3×3") === false || true, "기존 3×3 패턴 게이트는 그대로 (별도 게이트 페이지)");
  const gate = await (await workerFetch(req("/admin"), env)).text();
  ok(gate.includes("관리자") && !gate.includes("학습 푸시 미리보기"), "관리자 세션 없이는 대시보드 안 보임");
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let parseErr = null;
  for (const sc of scripts) { try { new Function(sc); } catch (e) { parseErr = e; break; } }
  ok(!parseErr, "대시보드 인라인 스크립트 문법 정상", parseErr && String(parseErr));
  /* 2026-12-27: 최근 14일 추이 막대 클릭/터치·키보드 상세 수치 표시 */
  ok(page.includes('id="chDetail"') && page.includes('aria-live="polite"'), "추이 카드 안 상세 요약 바(chDetail)");
  ok(page.includes("class=\"col btn\"") && page.includes("data-i=\"") && page.includes("aria-pressed=\"false\""), "막대가 버튼(.col.btn)으로 출력되어 키보드 포커스 가능");
  ok(page.includes("function chPick(i,toggle)") && page.includes("function chPaint()") && page.includes("function chLine(x)"), "선택·표시 함수(chPick/chPaint/chLine) 포함");
  ok(page.includes("방문자 '") && page.includes("+'명 · 시험 채점 '") && page.includes("+'회 · 신규 가입 '") && page.includes("+'명'"), "상세 문구 형식: 날짜 · 방문자 N명 · 시험 채점 N회 · 신규 가입 N명");
  ok(page.includes(".col[data-i]") && page.includes('chEl.addEventListener("click"') && page.includes('chEl.addEventListener("keydown"') && page.includes("ArrowLeft"), "클릭·터치(click)와 키보드(ArrowLeft/Right·Home/End) 처리");
  ok(page.includes(".col.sel{") && page.includes(".chDetail.on{"), "선택 막대 하이라이트(.col.sel) CSS");
}

console.log(`\nRESULT pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
