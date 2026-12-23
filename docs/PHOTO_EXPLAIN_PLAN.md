# 📸 AI 사진 문제 풀이·해설 — 백엔드·법적 점검·UI 시안 설계서

- 작성: 2026-12-23(수) · 상태: **구현·배포 완료 (1.1.0, 2026-12-23)** — 맨 아래 “구현 반영” 참고
- 범위: 이 문서 작업에서는 `sonhae-exam/dist/index.html`·`dist/sw.js`·`oauth/_worker.js`·`android-app/`을 **수정하지 않았다**(병렬 작업 `📐-보험-쪽집게-하단-빈-여백-제거-배포`와 충돌 방지).
- 사용자 지시: `"만들어 앱에 사진기 이쁘게 넣고 ai정답 뭐 여튼 만들어"` + `"헤석 상세히 해야해 그리고 밑에 사진 정답 보는 동안 광고 나오기 전까지"` → ① 상세 해설 JSON 스키마(보기별 오답 이유 포함) ② **보상형 광고 재생과 AI 분석을 병렬 실행**(광고 끝나면 기다림 0초) ③ 광고 중도 닫기 시 결과 폐기.

---

## 0. 한 줄 요약 (TL;DR)

| 항목 | 결론 |
|---|---|
| 지금 AI 엔진 | **없음.** Worker(`oauth/_worker.js`)에 AI 바인딩·`GEMINI_API_KEY`·`OPENAI_API_KEY` 전부 없음. 단, **vault `OPENAI_API_KEY`("OpenAI API key (ilhajob-cf)")가 유효**해 즉시 사용 가능(모델 95개 조회·실호출 확인). |
| 추천 엔진 | **OpenAI `gpt-5.4-mini` · `reasoning_effort:"low"` · `max_completion_tokens:1500`** — 실측 5문항 5/5 정답, 평균 5.2초, 사진 1장당 **₩6.4** (프롬프트 캐시 적중 시 ₩5.2). |
| 보상형 광고 대비 | 한국 보상형 1회 시청 수익 ≈ **₩7.5~20.4 (중앙 ₩15)**. mini-low 마진 ₩8.6/건(약 57%). 광고 중도 이탈 20% 반영 시에도 중앙 eCPM에서 흑자. **eCPM < ₩10 이거나 이탈 > 20%면 `gpt-5.4-nano`(₩2.3/건, 실측 4/5)로 env 한 줄 전환.** |
| 병렬 광고 UX | `[광고 보고 상세 해설 보기]` → `AndroidAd.showRewarded("photo_explain")`가 `true` 반환 → **곧바로 `POST /api/photo-explain` 시작** → 광고 완료(`earned=true`) 시 이미 도착한 결과 즉시 표시. `earned=false`면 `AbortController.abort()`로 요청 취소·결과 폐기. `shown=false`(미로드)면 API 호출 전 중단하고 전면광고 폴백. |
| 앱 호환 | 1.0.2 앱은 **`onShowFileChooser` 미구현 → `<input type=file>` 동작 안 함.** 앱에서는 1.1.0에서 `onShowFileChooser`(FileProvider+카메라 Intent) + 버전 게이트 필요. **보상형 브릿지(`showRewarded`/`__sonhaeRewardedResult`)는 1.0.2에 이미 있어 네이티브 광고 변경 불필요.** |
| 법적 | 서버에 사진·문제 원문 **비저장**(메모리 즉시 폐기), OpenAI API 전송 고지(미국 국외이전·최대 30일 남용로그 보관·학습 미사용), AI 참고용 면책, 개인정보처리방침·이용약관·Play 데이터 보안 갱신 필요. |
| 시안 | `downloads/photo_explain_mock_1_fab.png`(우하단 플로팅) · `photo_explain_mock_2_card.png`(홈 카드형) · `photo_explain_mock_3_flow.png`(5단계 플로우) · `photo_explain_mock_4_result.png`(상세 해설 결과) |

---

## 1. 현재 상태 확인 (2026-12-23 18:00 KST)

### 1.1 Cloudflare Pages `sonhae-exam` (API 조회 결과)
- account `3aa1808ce48fe353550932178ebaf9b4` / project `sonhae-exam` / `https://sonhae-exam.pages.dev`
- production·preview `env_vars`: `AUTH_SECRET`(secret), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`(secret), `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`(secret), `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`(secret)
- 바인딩: D1 `DB` → `sonhae-exam-db` (`2387a0d7-edc2-4710-a044-fa0b6a833436`) 뿐. **KV·R2·AI 바인딩 없음.**
- 최신 deployment `3d31eaf2-d12e-4a20-91cf-e96eef5397c0` (병렬 작업이 배포 중일 수 있음).

### 1.2 사용 가능한 키 (값 비노출)
| 키 | 상태 | 비고 |
|---|---|---|
| vault `OPENAI_API_KEY` (label: OpenAI API key (ilhajob-cf)) | **유효** — `GET /v1/models` 95개, `gpt-5.4-mini`·`gpt-5.4-nano`·`gpt-5.2`·`gpt-4.1-mini`·`gpt-4o-mini` 등 실호출 성공 | `sonhae-exam` Pages secret에 아직 없음 → 추가 필요 |
| `CLOUDFLARE_API_TOKEN` | Workers AI REST(`/ai/run/...`) 호출 시 **401 Authentication error(code 10000)** | 토큰에 Workers AI 권한 없음(또는 미활성). Workers AI를 쓰려면 AI Edit 권한 토큰/대시보드 바인딩이 별도로 필요 |
| Gemini API 키 | **없음** (vault 35개 시크릿에 없음) | 쓰려면 Google AI Studio에서 발급 + 결제 연결 필요 |

### 1.3 앱·광고 브릿지
- `android-app` 현재 `versionCode 4` / `1.0.2` (보상형 `채점_보상형` `ca-app-pub-8027085294061970/8111625272` AAB 빌드 완료).
- `AndroidAdBridge.java`에 **`showRewarded(reason)` + `window.__sonhaeRewardedResult(reason, earned, shown)` 이미 구현** (1.0.2+). `safeReason()`은 영문 소문자·`_`만 허용 → **`"photo_explain"` 그대로 통과**.
- `ads-config.json`의 `rewarded.reasons` 배열에는 아직 `photo_explain`이 없음 → 추가 필요.
- `MainActivity.java`의 `WebChromeClient`는 `onProgressChanged`만 오버라이드 → **`onShowFileChooser` 없음**. `AndroidManifest.xml` 권한은 `INTERNET`·`ACCESS_NETWORK_STATE`·`AD_ID`뿐(카메라 권한 없음, FileProvider 없음).
- `WebSettings.setAllowFileAccess(false)`·`setAllowContentAccess(false)` 설정 상태.

---

## 2. AI 엔진 비교 (2026-12-23 가격 기준, 실측 포함)

### 2.1 후보·가격 (단가: USD / 1M 토큰)
| 엔진 | 모델 ID | 입력 | 출력 | 상태 |
|---|---|---|---|---|
| **OpenAI (추천)** | `gpt-5.4-mini` | $0.75 | $4.50 | 사용 가능(키 확인). 캐시 입력 $0.075 |
| OpenAI (저가) | `gpt-5.4-nano` | $0.20 | $1.25 | 사용 가능. 캐시 입력 $0.02 |
| OpenAI (고가) | `gpt-5.2` | $1.75 | $14.00 | 사용 가능하나 1건 ₩24로 적자 |
| OpenAI (구모델) | `gpt-4.1-mini` | $0.40 | $1.60 | API 목록엔 있으나 **deprecated** / `gpt-4o-mini`는 비전 토큰이 base 2,833+타일 5,667(≈33배)로 **부적합** |
| Gemini | `gemini-3.1-flash-lite` | $0.25 | $1.50 | 키 없음. 무료 티어는 입력이 모델 개선에 사용됨 → 사용자 사진 부적합. 유료 연결 시 이미지 기본 1,120토큰 |
| Gemini | `gemini-3-flash-preview` | $0.50 | $3.00 | 키 없음 |
| Gemini (구모델) | `gemini-2.5-flash` | $0.30 | $2.50 | 2026-12-01 deprecated |
| Cloudflare Workers AI | `@cf/meta/llama-4-scout-17b-16e-instruct` | $0.27 | $0.85 | 무료 10,000 뉴런/일(≈99건/일). 현재 토큰 권한 401 → 별도 권한 필요. 한국어 보험 품질 미검증 |
| Cloudflare Workers AI | `@cf/meta/llama-3.2-11b-vision-instruct` | $0.049 | $0.676 | 무료 ≈177건/일. 구형·한국어 품질 위험 |

### 2.2 실측 (vault OpenAI 키로 직접 호출, 2026-12-23 18:10~18:16 KST)
테스트 자료: 문제은행(`dist/part-*.json`) 자체 문항을 실제 문제집처럼 렌더링한 사진 1280×960(JPEG, 살짝 기울임·블러), `downloads/photo_explain_research_20261223/`에 보존.

**상세 JSON 스키마 + `reasoning_effort`별 결과 (단건 q1: "장기손해보험 계약 후 알릴 의무" 정답 ③)**
| 설정 | 정답 | confidence | 지연 | 출력 토큰(추론 포함) |
|---|---|---|---|---|
| nano · reasoning 없음 | ① ✗ | medium | 7.3s | 1,000 (0) |
| mini · reasoning 없음 | ② ✗ | high | 5.5s | 616 (0) |
| nano · medium | ③ ✓ | high | 9.3s | 1,378 (597) |
| mini · medium | ③ ✓ | high | 7.3s | 1,007 (476) |
| mini · high | ③ ✓ | high | 13.4s | 1,576 (1,024) |
| gpt-5.2 · low | ③ ✓ | high | 18.5s | 1,048 (209) |

**5문항 벤치마크 (각 1문항씩, `reasoning_effort`별)** — 정답은 쪽집게 문제은행 `a`값 기준
| 문항(정답) | nano · low | mini · low |
|---|---|---|
| q1 장기손해보험 알릴 의무 (③) | ③ ✓ 7.0s / 1,009 tok | ③ ✓ 5.6s / 826 tok |
| q2 제3보험 입원 자기부담 계산 (④) | ④ ✓ 5.9s / 718 tok | ④ ✓ 4.2s / 568 tok |
| q3 자기계약 금지·모집 범위 (④) | ④ ✓ 10.6s / 1,313 tok | ④ ✓ 6.3s / 945 tok |
| q4 기준가격 용어 (①) | ① ✓ 5.1s / 706 tok | ① ✓ 3.2s / 435 tok |
| q5 다중이용업소 화재배상책임보험 (①) | ④ ✗ (medium) 9.4s / 1,530 tok | ① ✓ 6.6s / 1,019 tok |
| **정답률 · 평균 지연 · 평균 출력** | **4/5 · 7.6s · 1,055 tok** | **5/5 · 5.2s · 759 tok** |

- `reasoning_effort:"medium"` + `max_completion_tokens:2500`에서 **두 모델 모두 5문항 중 2문항(q3·q5)이 추론만 2,500토큰을 소진하고 빈 응답**(15초↑) → 비용·UX 불안정. **`low` + 상한 1,400~1,600이 안전.**
- 이유: `low`에서도 문항별 추론 26~553토큰으로 충분히 정답을 맞힘(평균 200토큰).
- **입력 토큰 실측**: 시스템 프롬프트+JSON 스키마+이미지 = **1,845토큰** (이미지 1장 ≈ 1,440토큰: 1280×960 = 40×30 패치 ×1.2). 같은 접두사 재호출 시 `cached_tokens=1,408` 관찰(자동 프롬프트 캐시, 비결정적).
- **다문항 사진 주의**: 두 문제가 한 장에 있으면 nano는 글자를 잘못 읽고(예: "이륀자동차") 두 문제를 섞어 답했고, mini는 1번만 답했다 → **프롬프트에 "여러 문제가 보이면 가장 위 문제 하나만"** + UI 안내 "한 문제씩, 글자가 또렷하게" 필수.

### 2.3 사진 1장 원가 계산 (환율 ₩1,338.9/USD, 2026-12-23)
| 엔진·설정 | 입력 | 출력 | 1건 USD | **1건 ₩** |
|---|---|---|---|---|
| **gpt-5.4-mini · low (평균)** | 1,845 tok × $0.75/M = $0.00138 | 759 tok × $4.5/M = $0.00342 | $0.00480 | **₩6.43** (캐시 적중 ₩5.15) |
| gpt-5.4-mini · low (상한 1,500 tok) | $0.00138 | $0.00675 | $0.00813 | ₩10.88 (최악 상한) |
| gpt-5.4-mini · medium (실측 평균) | $0.00138 | ~1,000 tok = $0.0045 | $0.0059 | ₩7.9 (일부 2,500tok → ₩16.7, 빈 응답 위험) |
| gpt-5.4-nano · low (평균) | 1,845 × $0.20/M = $0.00037 | 1,055 × $1.25/M = $0.00132 | $0.00169 | **₩2.26** |
| gpt-5.2 · low | $0.00323 | 1,048 × $14/M = $0.01467 | $0.0179 | ₩23.9 ❌ |
| Gemini 3.1 Flash-Lite (미연동 추정) | (1,120 img+350) × $0.25/M = $0.00037 | 800 × $1.5/M = $0.0012 | $0.00157 | ₩2.10 |
| Workers AI Llama 4 Scout (추정) | ~1,600 × $0.27/M = $0.00043 | 800 × $0.85/M = $0.00068 | $0.00111 | ₩1.49 (무료 ≈99건/일) |
| Workers AI Llama 3.2 11B Vision (추정) | ~1,600 × $0.049/M = $0.00008 | 800 × $0.676/M = $0.00054 | $0.00062 | ₩0.83 (무료 ≈177건/일) |

### 2.4 보상형 광고 수익(한국) vs 원가
한국 보상형 동영상 eCPM 공개 벤치마크:

| 출처(시점) | 한국 eCPM | **1회(1노출) 수익** |
|---|---|---|
| Revenue By AdApp 추정(2026-10, AdMob Korea) | $5.62 | **₩7.5** (보수 하한) |
| SpinX 2025 (iOS) | $10.04 | ₩13.4 |
| SpinX 2025 (Android) | $11.23 | ₩15.0 |
| Appodeal 2025(2024 Q4, Korea 평균) | $12.00 | ₩16.1 |
| AppAdRevenue 계산기(2026-12, Korea) | $15.20 | ₩20.4 |

> 보상형 광고는 **끝까지 시청(earned=true)한 노출만** 수익으로 잡히고, 광고가 노출됐어도 시청 완료 전 닫으면 수익이 거의 없다. 반면 **API 원가는 광고 시작과 동시에 발생**한다.

**마진 시뮬레이션 (완료 1건당)**
| 시나리오 | eCPM ₩15 (중앙, $11.2) | eCPM ₩7.5 (보수, $5.6) |
|---|---|---|
| mini-low, 이탈 0% | ₩15.0 − ₩6.43 = **+₩8.6 (57%)** | ₩7.5 − ₩6.43 = **+₩1.1 (14%)** |
| mini-low, 광고 중도이탈 20% (원가/0.8 = ₩8.04) | **+₩7.0 (46%)** | −₩0.5 (적자) |
| nano-low, 이탈 0% | **+₩12.7 (85%)** | **+₩5.2 (70%)** |
| nano-low, 이탈 20% (원가 ₩2.83) | **+₩12.2 (81%)** | **+₩4.7 (62%)** |

**권장 단가 구조**
1. **출시 기본값: `gpt-5.4-mini` · `reasoning_effort:"low"` · `max_completion_tokens:1500` · 로그인 필수 · 1인 일 3회 · 일 전체 상한 300회 · 웹/앱 공통 `[광고 보고 상세 해설 보기]` 보상형 게이트.**
   - 실측 5/5 정답 · 3~7초로 광고(15~30초) 안에 충분히 도착 · 중앙 eCPM에서 마진 46~57%.
2. **방어 장치**: ① 이미지 1280px·1MB 제한 ② `max_completion_tokens` 1,500(여유 있게; 실측 평균 759, 최대 1,019) ③ 요청당 25초 AbortController ④ 일일 상한(개인 3회 / 전체 300회, env로 조정) ⑤ 관리자 본인 기기 테스트 시 `X-Sonhae-Ignore-Metrics`·`ignore_metrics`와 별개로 dev 쿠키/flag 사용(비용 발생이므로 운영자 테스트도 상한에 포함) ⑥ kill switch `PHOTO_EXPLAIN_ENABLED=0`.
3. **전환 기준(운영 데이터 보고)**: AdMob 보상형 실제 eCPM이 **$7(₩9.4) 미만**이거나 광고 중도이탈이 **20% 초과**면 env `PHOTO_EXPLAIN_MODEL=gpt-5.4-nano`로 전환(원가 ₩2.3, 실측 4/5 → confidence `medium/low`일 때 "한 번 더 확인" 안내 강화). 장기적으로 Gemini 3.1 Flash-Lite 키·유료 결제를 붙이면 ₩2.1/건 + 한국어 품질 상향 여지.
4. Workers AI는 "무료 10,000 뉴런/일"이라 매력적이지만 현재 토큰 401·한국어 품질 미검증·바인딩 배포 변경이 필요 → **1차 출시 후 여유 생기면 무료 overflow/테스트 용도**로 검토.
5. (참고) AdMob **SSV(서버 사이드 보상 검증)** 콜백을 붙이면 "광고 완료한 사람에게만 서버 크레딧 1회"를 정확히 줄 수 있다. 1차는 로그인+일일 상한으로 비용을 방어하고, 2차에 SSV 도입 검토.

---

## 3. 백엔드 설계 — `POST /api/photo-explain`

### 3.1 엔드포인트 계약
- **경로**: `POST /api/photo-explain` (`oauth/_worker.js`의 `handleApi()`에 추가)
- **인증**: `sonhae_sid` 세션 쿠키 → `currentUser(request, env)` **로그인 필수**(없으면 `401 login_required`). 게스트(비로그인)는 클라이언트에서 로그인 유도 시트 표시.
- **요청 헤더**: `Content-Type: application/json`
- **요청 본문**:
```json
{
  "image": "data:image/jpeg;base64,/9j/4AAQ...",
  "mime": "image/jpeg",
  "clientRequestId": "optional-uuid"
}
```
  - `image`는 **data URL 1개만** 허용. 허용 MIME `jpeg|png|webp`. 디코딩 후 **≤ 1,048,576 bytes(1MB)**, 본문 JSON 문자열 **≤ 1,600,000자**. 그 이상은 `413`.
  - 클라이언트가 긴 변 **1280px 이하**, JPEG 품질 0.82로 리사이즈(일반 150~450KB).
- **성공 응답 200** (`Cache-Control: no-store` — 기존 `BASE_HEADERS`):
```json
{
  "ok": true,
  "question_summary": "장기손해보험에서 계약 후 알릴 의무(통지의무)에 해당하는 것을 고르는 문제",
  "predicted_answer": "③",
  "confidence": "high",
  "core_explanation": "① 장기손해보험은 보험기간이 3년 이상인 손해보험으로 … ③ 따라서 '피보험자의 이륜자동차 지속적 사용'이 알릴 의무에 해당합니다.",
  "wrong_choices": [
    {"choice": "①", "reason": "보험수익자 변경은 주로 생명보험의 수익자 지정·변경 절차이며, 위험 변경 통지와는 다릅니다."},
    {"choice": "②", "reason": "보험료 납입 방법 변경은 계약 관리 사항으로, 피보험자의 위험이 높아진 경우와 구분됩니다."},
    {"choice": "④", "reason": "계약자의 주소 변경은 통지·연락처 변경 사항이지, 위험 증가에 따른 알릴 의무는 아닙니다."}
  ],
  "key_points": [
    "장기손해보험 = 보험기간 3년 이상 · 일반손해보험 = 1년 이하",
    "계약 후 알릴 의무 = 직업·직무 변경, 이륜자동차·원동기장치자전거 지속적 사용"
  ],
  "disclaimer": "AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다."
}
```
  - `confidence`는 `"high" | "medium" | "low"`만. 서버가 배열 길이·문자열 길이를 sanity clamp(`wrong_choices` ≤ 4, `key_points` ≤ 5, 각 이유 ≤ 300자, `core_explanation` ≤ 1,600자, `disclaimer`은 비어 있으면 기본 문구로 채움).
  - (선택 확장) `recognized_question`(판독한 문제 원문, 최대 300자) 필드를 스키마에 **required string**으로 추가해 클라이언트가 보유 문제은행과 문자열 유사도 대조 → 일치 시 "쪽집게 문제은행 정답과 일치" 배지·저장 해설 표시 가능. **서버 DB에는 저장하지 않는다.**
- **오류 응답** (`{ok:false,error, ...}`):
| HTTP | error | 의미 |
|---|---|---|
| 401 | `login_required` | 세션 없음 |
| 405 | `method_not_allowed` | POST 아님 |
| 413 | `image_too_large` | 본문/이미지 크기 초과 |
| 400 | `invalid_image` | data URL·MIME 불량, base64 디코딩 실패 |
| 429 | `limit_reached` | 개인 일일 한도(`limit`, `resetAt` 포함) |
| 429 | `daily_cap` | 서비스 전체 일일 상한 |
| 503 | `disabled` / `not_configured` | kill switch / `OPENAI_API_KEY` 없음 |
| 502 | `ai_error` / `ai_bad_output` | 업스트림 오류/JSON 파싱 실패 |
| 504 | `ai_timeout` | 25초 타임아웃 |

### 3.2 서버 처리 순서 (의사코드)
```js
const PHOTO_MAX_B64 = 1600000;            // ≈ 1.1MB 이미지
const PHOTO_DAILY_DEFAULT = 3;
const PHOTO_CAP_DEFAULT = 300;

async function photoExplain(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ ok:false, error:"login_required" }, null, 401);
  if (String(env.PHOTO_EXPLAIN_ENABLED || "0") !== "1") return json({ ok:false, error:"disabled" }, null, 503);
  const key = env.OPENAI_API_KEY;
  if (!key) return json({ ok:false, error:"not_configured" }, null, 503);

  const len = Number(request.headers.get("content-length") || 0);
  if (len > PHOTO_MAX_B64) return json({ ok:false, error:"image_too_large" }, null, 413);
  const raw = await request.text();
  if (raw.length > PHOTO_MAX_B64) return json({ ok:false, error:"image_too_large" }, null, 413);
  let body; try { body = JSON.parse(raw); } catch(e) { body = null; }
  const img = body && typeof body.image === "string" ? body.image : "";
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(img);
  if (!m) return json({ ok:false, error:"invalid_image" }, null, 400);
  const bytes = Math.floor(m[2].length * 3 / 4) - (m[2].endsWith("==") ? 2 : m[2].endsWith("=") ? 1 : 0);
  if (bytes > 1048576) return json({ ok:false, error:"image_too_large" }, null, 413);

  /* D1 일일 한도 — 사진·문제 원문은 절대 저장하지 않는다 (uid·날짜·횟수만) */
  if (!dbReady(env)) return json({ ok:false, error:"not_configured" }, null, 503);
  await ensurePhotoUsageTable(env);
  const day = kstDay(Date.now());
  const cap = Number(env.PHOTO_DAILY_CAP || PHOTO_CAP_DEFAULT);
  const limit = Number(env.PHOTO_DAILY_USER_LIMIT || PHOTO_DAILY_DEFAULT);
  const total = await dbFirst(env, "SELECT COALESCE(SUM(count),0) AS n FROM photo_explain_usage WHERE day = ?", [day]);
  if (Number(total && total.n) >= cap) return json({ ok:false, error:"daily_cap" }, null, 429);
  if (!ignoreMetricsRequested(request, body)) {
    const mine = await dbFirst(env, "SELECT count FROM photo_explain_usage WHERE uid = ? AND day = ?", [u.uid, day]);
    if (Number(mine && mine.count) >= limit)
      return json({ ok:false, error:"limit_reached", limit, resetAt: new Date(kstDayStart(0) + 86400000).toISOString() }, null, 429);
    await dbRun(env, "INSERT INTO photo_explain_usage (uid, day, count, updated_at) VALUES (?,?,1,?) " +
      "ON CONFLICT(uid, day) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at", [u.uid, day, isoNow()]);
  }

  /* OpenAI 호출 — 이미지·결과를 로그/DB/캐시에 남기지 않는다 */
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  let res, data;
  try {
    res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: ctl.signal,
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.PHOTO_EXPLAIN_MODEL || "gpt-5.4-mini",
        reasoning_effort: env.PHOTO_EXPLAIN_REASONING || "low",
        max_completion_tokens: Number(env.PHOTO_EXPLAIN_MAX_TOKENS || 1500),
        store: false,
        response_format: { type: "json_schema", json_schema: PHOTO_SCHEMA },
        messages: [
          { role: "system", content: PHOTO_SYSTEM_PROMPT },
          { role: "user", content: [
            { type: "text", text: PHOTO_USER_PROMPT },
            { type: "image_url", image_url: { url: img, detail: "auto" } }
          ] }
        ]
      })
    });
    data = await res.json();
  } catch (e) {
    return json({ ok:false, error: ctl.signal.aborted ? "ai_timeout" : "ai_error" }, null, ctl.signal.aborted ? 504 : 502);
  } finally { clearTimeout(timer); }

  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  let out; try { out = JSON.parse(content); } catch (e) { out = null; }
  if (!out || typeof out !== "object") return json({ ok:false, error:"ai_bad_output" }, null, 502);
  /* …필드 검증·clamp 후… */
  return json({ ok:true, ...sanitizePhotoResult(out) });
}
```
- `readJson()`(최대 22만자)은 이미지에 쓸 수 없으므로 위처럼 **전용 본문 읽기**를 둔다.
- **로깅 금지**: `console.log`·`events.detail`·`daily_metrics` 어디에도 사진·`question_summary`·`core_explanation`·`recognized_question`을 넣지 않는다(원하면 `{ok, confidence, latency_ms}`만). 관리자 통계에 사진 기능 횟수를 넣고 싶으면 `events.kind="photo_explain"`에 `{"confidence":"high","ms":5200}`만 기록(또는 `daily_metrics` 키 추가 — 관리자 페이지 수정 필요).
- **메모리**: 이미지 data URL·응답 JSON은 요청 스코프 지역변수로만 두고 전역 캐시·Cache API·R2·D1에 저장하지 않는다. 요청 종료 시 GC.

### 3.3 D1 마이그레이션 (사진·문제 텍스트 없음)
```sql
CREATE TABLE IF NOT EXISTS photo_explain_usage (
  uid TEXT NOT NULL,
  day TEXT NOT NULL,              -- KST YYYY-MM-DD (kstDay)
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (uid, day)
);
```
- `ensurePhotoUsageTable(env)`(기존 `ensureMetricsTable` 패턴)로 최초 1회 `CREATE TABLE IF NOT EXISTS` 실행.
- 회원 탈퇴(`withdraw`) 시 `DELETE FROM photo_explain_usage WHERE uid = ?` 추가(기존 삭제 목록에 한 줄).

### 3.4 Pages 환경변수 (production·preview 모두)
| 이름 | 종류 | 값 |
|---|---|---|
| `OPENAI_API_KEY` | secret | vault `OPENAI_API_KEY` 값 (운영자가 대시보드/API로 입력, 코드·로그 비노출) |
| `PHOTO_EXPLAIN_ENABLED` | plain | `0`으로 먼저 배포 → 클라이언트·키 검증 후 `1` |
| `PHOTO_EXPLAIN_MODEL` | plain | `gpt-5.4-mini` |
| `PHOTO_EXPLAIN_REASONING` | plain | `low` |
| `PHOTO_EXPLAIN_MAX_TOKENS` | plain | `1500` |
| `PHOTO_DAILY_USER_LIMIT` | plain | `3` |
| `PHOTO_DAILY_CAP` | plain | `300` |

---

## 4. AI 프롬프트·JSON 스키마 (그대로 구현 가능)

### 4.1 시스템 프롬프트 (`PHOTO_SYSTEM_PROMPT`, 고정 문자열 → 프롬프트 캐시 대상)
```text
너는 대한민국 손해보험·생명보험 설계사 자격시험(손해보험설계사) 문제를 풀이하는 AI 해설가다.
아래 규칙을 반드시 지킨다.

1. 사진에 보이는 글자만 근거로 문제와 보기를 판독한다. 사진에 여러 문제가 보이면 가장 위에 있는 문제 하나만 다룬다.
2. 글자가 흐리거나 가려져 확실하지 않으면 confidence를 "low"로 두고, 추측을 사실처럼 쓰지 않는다. 문제·보기를 판독할 수 없으면 predicted_answer를 "판독불가"로 한다.
3. predicted_answer에는 보기 번호 하나만 적는다(예: "③").
4. core_explanation은 왜 그 답인지 단계별로 설명한다. ① 문제의 쟁점 → ② 적용되는 약관·법조문·수치 → ③ 보기 대입 → ④ 결론 순서로, 수험생이 이해할 수 있는 쉬운 말로 350~700자. 시험 기준과 일반 상식이 다르면 시험 기준을 우선한다.
5. wrong_choices에는 정답이 아닌 보기 각각을 choice("①" 등)와 reason(왜 틀렸는지 1~2문장)으로 적는다. 사진에서 확인할 수 없는 보기는 넣지 않는다.
6. key_points에는 꼭 외워야 할 핵심 조문·수치·암기 포인트를 2~5개 적는다.
7. 교재 원문을 길게 옮기지 않고, 해설은 네가 새로 쓴다. 문제 원문·교재 내용을 재배포하는 용도로 쓰지 않는다.
8. disclaimer에는 "AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다." 문장을 포함한다.
9. 모든 출력은 한국어. 지정한 JSON 스키마만 출력한다.
```
**사용자 메시지**: `"첨부한 사진의 문제를 풀고 상세 해설을 JSON으로 출력해 주세요. predicted_answer에는 보기 번호 하나만 적어 주세요."`

### 4.2 응답 JSON 스키마 (OpenAI `response_format: json_schema`, `strict: true`)
```json
{
  "name": "photo_explain",
  "strict": true,
  "schema": {
    "type": "object",
    "additionalProperties": false,
    "required": ["question_summary", "predicted_answer", "confidence", "core_explanation", "wrong_choices", "key_points", "disclaimer"],
    "properties": {
      "question_summary": { "type": "string", "description": "핵심 질문 한 줄 요약(80자 이내)" },
      "predicted_answer": { "type": "string", "description": "보기 번호 하나(예: ③). 판독 불가면 판독불가" },
      "confidence": { "type": "string", "enum": ["high", "medium", "low"] },
      "core_explanation": { "type": "string", "description": "단계별 상세 설명(350~700자)" },
      "wrong_choices": {
        "type": "array",
        "items": {
          "type": "object", "additionalProperties": false,
          "required": ["choice", "reason"],
          "properties": { "choice": { "type": "string" }, "reason": { "type": "string" } }
        }
      },
      "key_points": { "type": "array", "items": { "type": "string" } },
      "disclaimer": { "type": "string" }
    }
  }
}
```
- `strict:true`는 `required`에 모든 속성이 있어야 하고 `additionalProperties:false`여야 한다.
- (선택 확장) `recognized_question`(string)을 required에 추가 — 문제은행 대조용. 서버 저장 금지.

---

## 5. 클라이언트 플로우 (광고 병렬 분석 · 기다림 0초)

### 5.1 상태 전이
```
[홈: 사진 버튼(FAB 또는 카드) 또는 시험 화면의 카메라]
  → ① 사진 선택 시트: [카메라로 촬영] / [앨범에서 선택]  (input file, accept="image/*", 촬영 input에 capture="environment")
  → ② 확인 시트: 썸네일 + "이 사진으로 해설 볼까요?" + [광고 보고 상세 해설 보기]
        · 고지: "보상형 광고 1회(15~30초)를 끝까지 보면 열려요 · AI 분석은 참고용"
        · 비로그인이면 먼저 로그인 유도(서버 401) → 로그인 후 자동으로 이 시트 복귀(사진은 메모리에만 보관)
  → ③ 버튼 클릭:
        const started = br.showRewarded("photo_explain");     // 동기 boolean(1.0.2+)
        if (started === false) {                               // 미로드·다른 광고 표시 중
             // 전면광고 폴백: 전면광고 호출과 동시에 API 요청 시작 → 닫히면 결과 표시
             // (전면광고조차 표시할 수 없으면 API를 호출하지 않고 "지금은 광고를 불러올 수 없어요" 안내만)
             apiPromise = photoExplainFetch();
             adGate("photo_explain", async () => { const r = await apiPromise; r.ok ? showResult(r) : showError(r); });
        } else {
             apiPromise = fetch("/api/photo-explain", {method:"POST", credentials:"same-origin", cache:"no-store",
                           headers:{"Content-Type":"application/json"}, signal: abortCtl.signal, body: JSON.stringify({image:dataUrl})});
             // ↑ 광고가 뜨는 그 순간 바로 병렬 호출 시작
        }
  → ④ window.__sonhaeRewardedResult = async (reason, earned, shown) => {
          if (reason !== "photo_explain") return;
          if (shown === false) {            // ① showRewarded는 true였는데 표시 실패 → 전면광고 폴백
                adGate("photo_explain", async () => {                    // __sonhaeAdClosed 오면
                    const r = await apiPromise; r.ok ? showResult(r) : showError(r);
                });
                return;                          // (전면광고도 없으면 안내 후 종료)
          }
          if (!earned) { abortCtl.abort(); discard = true;           // ② 중도 닫기
                toast("광고를 끝까지 봐야 해설이 열려요"); return; } // 서버 응답 폐기·저장 안 함
          showLoadingOnlyIfNeeded();                                  // 이미 도착했으면 로딩 0ms
          const r = await apiPromise;                                 // 광고 15~30초 동안 도착해 있음
          if (!discard) r.ok ? showResult(r) : showError(r);          // 기다림 0초 표시
     };
  → ⑤ 결과 카드(아래 5.3) 표시. [다른 문제 찍기] / [오답노트 저장] / [다시 찍기]
```
- **광고 중도 닫기(`earned=false`, `shown=true`)**: `AbortController.abort()` + `discard=true`. 이미 서버가 OpenAI 호출을 시작했으면 원가는 이미 발생한다(어떤 방법으로도 환불 불가) → **로그인 + 일일 3회 상한 + 전체 상한으로 방어**. 클라이언트는 결과를 절대 캐시·로컬저장·표시하지 않는다.
- **광고 표시 실패(`shown=false`)**: 보상형이 `true`를 반환했는데 표시 단계에서 실패한 경우 → 요청은 살려 두고 **전면광고(`showInterstitial("photo_explain")`)로 폴백**해 닫히면 결과를 연다. 전면광고까지 없으면 "지금은 광고를 불러올 수 없어요. 잠시 후 다시 시도해 주세요." 안내(결과 미노출).
- **보상형 미로드로 `showRewarded`가 동기 `false` 반환**: 위 ③처럼 전면광고와 동시에 API 요청을 시작해 닫히면 결과를 연다. 전면광고조차 표시할 수 없는 상태면 API를 호출하지 않고(비용 0) 안내만 표시.
- **API가 늦을 때(평균 5초, 최대 25초)**: 광고가 끝난 뒤 아직 응답이 없으면 결과 시트 자리에서 얇은 진행 바 + "해설을 정리하고 있어요" 표시 후 도착 즉시 교체. 25초 초과 시 `ai_timeout` 안내 + "다시 시도"(같은 사진으로 재요청 시 광고를 다시 보지 않고 1회 재시도 허용 — 클라이언트 메모리 내 `retryCredit` 1개).
- **광고 브릿지가 없는 웹**: 보상형 광고가 없으므로 로그인·일일 한도만으로 열람(개발·웹 테스트용). 웹에서는 `metricsHit("ad_fallback")` 대신 `photo_explain` 이벤트만 남긴다.
- **구버전 앱 게이트**: 앱 UA `SonhaeAndroid/x.y.z` 파싱.
  - `1.0.2` 이하: `showRewarded`는 있지만 **파일 선택(`onShowFileChooser`)이 없어 사진 입력 불가** → 사진 버튼 숨김 또는 "앱 업데이트 후 사진 기능을 쓸 수 있어요" 안내.
  - `1.1.0` 이상: 정상 노출.
  - 일반 모바일 웹(Chrome/Safari): `<input type="file" accept="image/*" capture="environment">`로 카메라·앨범 사용.
- **이미지 처리(클라이언트)**: `createImageBitmap(blob, {imageOrientation:"from-image"})` 또는 `<img>` → canvas 긴 변 1280px, `toDataURL("image/jpeg", 0.82)`. 1MB 넘으면 품질 0.7로 한 번 더. EXIF 회전 자동 처리.

### 5.2 브릿지 계약 변경점
- `ads-config.json` → `admob.rewarded.reasons`에 `"photo_explain"` 추가(문서화).
- 네이티브 `AndroidAdBridge.safeReason()`은 소문자·`_`만 통과시키므로 **앱 코드 변경 불필요**(1.0.2 그대로 동작).
- 이벤트 이름: `window.__sonhaeRewardedResult("photo_explain", earned, shown)` (이미 구현됨).

### 5.3 상세 해설 결과 카드 (시안 `photo_explain_mock_4_result.png`)
1. 헤더: `AI 사진 해설` + 닫기(✕)
2. 사진 요약 바: 썸네일 + "문제 사진 1장 · AI 판독 완료" + `다시 찍기`
3. **정답 카드(보라 그라데이션)**: `AI 정답 ③` + `신뢰도 높음/보통/낮음` + `question_summary`
   - `confidence=low` 또는 `predicted_answer="판독불가"`면 카드 색을 앰버로 바꾸고 "사진이 흐리거나 확실하지 않아요. 더 밝게 다시 찍어 주세요" 안내.
4. `① 왜 이게 정답일까요?` — `core_explanation` (단계별 문단, 줄바꿈·①②③ 강조)
5. `② 다른 보기는 왜 틀렸을까요?` — `wrong_choices[]` 각 행: 빨간 보기번호 + 이유
6. `③ 꼭 외울 포인트` — `key_points[]` (연보라 칩 목록)
7. 면책: `disclaimer` + "AI 생성 해설 신고/오류 제보" 메일 링크(선택)
8. 하단 버튼: `[다른 문제 찍기]`(주) · `[오답노트 저장]`(보조, 결과를 기존 오답노트에 저장 — 사진은 저장하지 않음)

### 5.4 홈 진입 버튼 — 시안 2종 (+플로우)
| 파일 | 내용 | 특징 |
|---|---|---|
| `downloads/photo_explain_mock_1_fab.png` | **우하단 플로팅 원형 카메라 버튼** (56px, 남보라 그라데이션 + 금색 `AI` 배지, 탭바 12px 위) | 기존 홈 구조·문구를 하나도 안 바꾸고 언제든 접근. 첫 방문 1회만 좌측 말풍선 "사진 찍어 AI 해설" 표시 후 사라짐(시안은 버튼 단독) |
| `downloads/photo_explain_mock_2_card.png` | **홈 카드형**: 실전시험 빠른카드(바로 풀기·실전 모드·영상 해설) 아래, '오늘의 학습' 위에 전폭 카드 | 카메라 아이콘 + `사진 찍어 AI 해설 NEW` + "문제집 한 장 찍으면 **정답·상세 해설**이 바로" + `>` |
| `downloads/photo_explain_mock_3_flow.png` | 5단계 플로우(촬영·선택 → 확인 → 광고 재생⊕병렬 분석 → 상세 해설 → 중도 닫기 폐기) | UX/약관 안내 문구 검토용 |
| `downloads/photo_explain_mock_4_result.png` | 상세 해설 결과 시트 390×844(@2x) | 위 5.3 레이아웃 실물 크기 |

**추천**: 처음에는 **카드형(2)** 으로 기능을 알리고(발견성·전환율이 높음), 사용이 붙으면 카드 대신 **플로팅(1)** 으로 줄여 홈을 깔끔하게. 카드는 시험 탭 상단·'바로 풀기' 옆 등 후보 위치가 더 있으나 기존 3버튼 그리드를 깨지 않는 "빠른카드 아래 전폭 1장"이 가장 덜 어지럽다.

---

## 6. 안드로이드 1.1.0 요구사항 (카메라·파일 선택)

### 6.1 현황(1.0.2) — `onShowFileChooser` 없음
- `MainActivity.java` `WebChromeClient`는 `onProgressChanged`만 구현. Android WebView의 기본 `onShowFileChooser`는 **모든 파일 요청을 취소**하므로 `<input type=file>`을 눌러도 아무 일도 일어나지 않는다.
- 따라서 **1.0.2 앱에서는 사진 버튼을 숨기고(UA 게이트), 1.1.0(versionCode 5)에 아래를 추가**해야 한다.

### 6.2 1.1.0 구현안 (권한 추가 없이)
```java
// MainActivity: 필드 + onActivityResult
private static final int REQ_FILE_CHOOSER = 1011;
private android.webkit.ValueCallback<Uri[]> filePathCallback;
private Uri cameraUri;

// WebChromeClient 안
@Override
public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<Uri[]> cb,
                                 FileChooserParams params) {
    if (filePathCallback != null) filePathCallback.onReceiveValue(null);
    filePathCallback = cb;
    try {
        Intent gallery = new Intent(Intent.ACTION_GET_CONTENT);
        gallery.addCategory(Intent.CATEGORY_OPENABLE);
        gallery.setType("image/*");
        Intent chooser;
        if (params.isCaptureEnabled()) {
            Intent capture = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
            // FileProvider URI: com.ilhajob.sonhae.fileprovider / cache-path
            cameraUri = androidx.core.content.FileProvider.getUriForFile(this,
                    getPackageName() + ".fileprovider", new java.io.File(getCacheDir(), "photo_explain.jpg"));
            capture.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, cameraUri);
            capture.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            chooser = Intent.createChooser(gallery, "문제 사진 선택").putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{capture});
        } else {
            chooser = Intent.createChooser(gallery, "문제 사진 선택");
        }
        startActivityForResult(chooser, REQ_FILE_CHOOSER);
        return true;
    } catch (Exception e) {
        filePathCallback = null; cameraUri = null;
        return false;   // 취소 처리
    }
}

@Override
protected void onActivityResult(int req, int res, Intent data) {
    if (req != REQ_FILE_CHOOSER) { super.onActivityResult(req, res, data); return; }
    Uri[] out = null;
    if (res == RESULT_OK) {
        if (data != null && data.getData() != null) out = new Uri[]{ data.getData() };
        else if (cameraUri != null) out = new Uri[]{ cameraUri };
    }
    if (filePathCallback != null) { filePathCallback.onReceiveValue(out); filePathCallback = null; }
    cameraUri = null;
}
```
- **`AndroidManifest.xml`에 `CAMERA` 권한 추가 금지**(시스템 카메라 앱을 Intent로 부르므로 불필요. 권한을 선언하면 런타임 허용 요청과 Play 데이터 보안 '카메라' 항목이 따라온다). `READ_MEDIA_IMAGES`도 불필요(ACTION_GET_CONTENT/Photo Picker 사용).
- `FileProvider` 추가: `<provider android:name="androidx.core.content.FileProvider" android:authorities="com.ilhajob.sonhae.fileprovider" android:exported="false" android:grantUriPermissions="true">` + `res/xml/file_paths.xml` (`<cache-path name="photo_explain" path="."/>`). `androidx.core`는 play-services-ads에 전이 포함되나 빌드로 확인.
- **기기 확인 항목(추정 금지)**: `setAllowFileAccess(false)`·`setAllowContentAccess(false)` 상태에서 `onShowFileChooser` → FileProvider `content://` 업로드가 WebView에서 읽히는지 실제 기기 테스트. 업로드가 안 되면 `setAllowContentAccess(true)`로 바꾸고 `allowFileAccess(false)`·`allowFileAccessFromFileURLs(false)`·`allowUniversalAccessFromFileURLs(false)`는 유지(보안 문서 권고는 "file:// 안 쓸 때 false"지만 content:// 업로드 호환 확인 후 결정).
- WebView에서 `capture="environment"`는 `fileChooserParams.isCaptureEnabled()`로 전달되므로 위 코드처럼 **촬영 Intent를 직접 붙여야** 카메라가 바로 열린다.
- 업로드 파일 검증: 콜백의 URI는 `image/*`만 허용, 클라이언트 canvas 리사이즈로 1280px·<1MB로 줄여 업로드(카메라 원본 3~8MB를 그대로 보내지 않음).
- 버전: `versionCode 5` / `versionName 1.1.0`, UA는 기존처럼 ` SonhaeAndroid/1.1.0`.

---

## 7. 법적 · 약관 · Google Play 정책 체크 (2026-12-20 원칙: 착수 전 확인)

### 7.1 핵심 원칙(구현 시 강제할 것)
1. **사진 서버 미저장**: Worker는 수신 이미지를 메모리에서만 OpenAI로 전달, 응답 후 폐기. D1·R2·KV·Cache API·로그 어디에도 이미지·문제 원문·판독 텍스트·해설을 저장하지 않는다. 저장하는 것은 `photo_explain_usage(uid, day, count, updated_at)` 뿐.
2. **교재 원문 재배포/DB 축적 금지**: 응답은 정답·해설만. `recognized_question`(확장)도 클라이언트 표시·문제은행 대조에만 쓰고 서버에 남기지 않는다. 해설은 모델이 새로 쓰도록 프롬프트에 명시.
3. **AI 오답 면책**: 결과 카드에 `disclaimer` 항상 표시 + 결과 첫 화면 고지 "AI 분석은 참고용이며 공식 협회 정답·최신 약관과 다를 수 있습니다."
4. **동의·고지**: 사진 선택 시트에 "사진은 서버에 저장하지 않아요 · AI 분석은 참고용"과 광고 시청 안내를 표시. 국외 이전(OpenAI·미국) 고지는 개인정보처리방침에 반영하고, 첫 사용 시 기능 안내 시트에서 확인.
5. **광고 정책(AdMob)**: 보상형은 **이용자가 [광고 보고 상세 해설 보기] 버튼을 직접 눌렀을 때만** 호출(opt-in). 보상 내용(상세 해설 열람)·광고 길이를 버튼 옆에 명시. 끝까지 보지 않으면 보상하지 않는다. 광고를 UI로 위장하거나 강제하지 않는다.
6. **AI 투명성**: 결과에 "AI 사진 해설/AI 정답" 배지로 AI 생성임을 표시(대한민국 AI 기본법 투명성 고지 취지 + Google Play AI-Generated Content 정책 대응). 결과 화면에 "이 해설이 이상해요" 오류 신고(메일) 링크 추가 권장.

### 7.2 법적 쟁점별 판단
| 쟁점 | 판단·조치 |
|---|---|
| **개인정보 보호법(PIPA)** | 문제 사진에 이름·필기 등 개인정보가 우연히 포함될 수 있음 → 처리목적: AI 문제 해설(이용자 요청 시), 처리항목: 문제 사진 이미지, 보유·이용기간: 분석 응답 후 즉시 폐기(서버 미저장), 제3자 제공/처리위탁: OpenAI(미국)에 일시 전송, 국외 이전 고지(목적·항목·국가·기간·거부방법)를 개인정보처리방침에 기재. 법적 근거: 이용자의 기능 이용(계약 이행·동의). 아동(만 14세 미만) 대상 아님. |
| **OpenAI API 데이터** | OpenAI API 입력·출력은 **기본적으로 모델 학습에 사용하지 않음**. 남용 모니터링 로그로 **최대 30일 보관 후 삭제**(기본값; 승인 받으면 Zero Data Retention 가능). `store:false`로 애플리케이션 저장 끔. → 방침에 "당사 서버 미저장, OpenAI 정책상 최대 30일 보관 후 삭제, 학습 미사용"을 정확히 병기("당사 서버에 저장하지 않음"과 "제공사 보관 정책"을 구분해 적는다). |
| **교재·문제집 저작권** | 이용자가 산 교재 문제를 사진으로 찍어 개인 학습용으로 AI에 보내는 것은 사적 이용(저작권법 제30조) 범위에서 다툼 여지가 적으나, **외부 AI 제공사로 전송·서버 처리**는 회색지대. → ① 저장·재배포·DB축적 금지 ② 결과는 정답·해설(사실·아이디어)만 ③ 약관에 "개인 학습 목적 외 사용·배포 금지, 위반 시 이용자 책임" ④ 권리자 요청 시 게시·기능 차단(앱 내 저장이 없으므로 실질 리스크 낮음) ⑤ 자사 문제은행 문항(자체 제작)이 가장 안전함을 안내. **사용자 사진을 모아 문제 DB를 만드는 기능은 금지.** |
| **AI 오답 책임** | 면책 문구 + `confidence` 표시 + "공식 협회 정답·최신 약관과 다를 수 있음" + 이용약관 책임 한계 조항. 정답을 단정하는 표현("정답입니다")보다 "AI 예상 정답"으로 표기. |
| **표시광고/소비자** | 광고 문구에서 "AI가 정답을 맞힌다" 보장 금지, "사진으로 해설"로 표현. 유료 기능 아님(광고 시청만). |
| **플랫폼(AdMob) 정책** | 보상형: opt-in·보상 고지·미완료 미보상·광고 클릭 유도 문구 금지 — 위 5.1 플로우가 충족. |
| **Play AI-Generated Content 정책** | AI가 생성한 해설은 오류·유해 내용이 없도록 JSON 스키마(보험 학습 설명)로 범위 제한, 결과 화면에 오류 신고 링크, 필요 시 OpenAI moderation(선택). |
| **Play 사진·동영상 권한 정책** | 시스템 카메라 Intent(ACTION_IMAGE_CAPTURE)+ACTION_GET_CONTENT(또는 Photo Picker)만 사용 → `READ_MEDIA_IMAGES`·`CAMERA` 권한 미선언. 권한 선언이 없으면 Photo and Video permissions 정책 심사 대상 아님. |

### 7.3 개인정보처리방침 수정 초안 (`dist/privacy.html`, 시행일 갱신 필요)
- **1. 수집하는 정보** 추가 항목:
  > **사진 문제 해설(선택)**: 이용자가 ‘AI 사진 해설’에서 직접 촬영하거나 선택한 문제 사진 이미지. 분석을 위해 일시적으로만 전송·처리하며 **앱 서버에는 저장하지 않습니다**(분석 응답 후 즉시 폐기).
- 기존 문장 `"위치(GPS)·연락처·사진·통화 기록은 수집하지 않습니다."` → 
  > 위치(GPS)·연락처·통화 기록은 수집하지 않습니다. 사진은 ‘AI 사진 해설’ 기능을 이용할 때에만 일시 처리되며 서버에 저장되지 않습니다.
- **3. 보관 기간과 파기** 추가:
  > AI 사진 해설에 사용된 사진과 판독·해설 결과는 분석 응답 후 즉시 메모리에서 폐기하며 서버·DB·로그에 저장하지 않습니다. 이 기능의 일일 이용 횟수(회원 식별 해시·날짜·횟수)만 저장하며 회원 탈퇴 시 함께 삭제합니다.
- **5. 제3자 제공 및 처리위탁** 추가:
  > **OpenAI, L.L.C.(미국)**: AI 사진 문제 분석. 이용자가 선택한 문제 사진 이미지가 분석을 위해서만 전송됩니다. OpenAI API는 해당 데이터를 모델 학습에 사용하지 않으며, 남용 모니터링 목적으로 최대 30일 보관 후 삭제합니다. **국외 이전**: 이전 국가 미국, 이전 일시·방법 기능 이용 시점에 암호화 전송(HTTPS), 이전 항목 문제 사진 이미지, 이전 목적 AI 문제 분석, 보유 기간 응답 후 즉시 처리·최대 30일(제공사 정책), 거부 방법 해당 기능을 이용하지 않음.
- **6. 광고(Google AdMob) 안내** 추가:
  > ‘AI 사진 해설’을 열기 전 이용자가 [광고 보고 상세 해설 보기]를 눌렀을 때만 보상형 광고 **채점_보상형**(ca-app-pub-8027085294061970/8111625272)이 재생됩니다. 끝까지 시청한 경우에만 해설이 열립니다.
- **AI 안내** 추가:
  > AI 사진 해설은 인공지능이 생성한 참고용 풀이이며, 공식 협회 정답·최신 약관과 다를 수 있습니다.

### 7.4 이용약관 추가 초안 (`dist/privacy.html` 약관 섹션)
- **제3조 (이용자의 의무)** 추가:
  > ‘AI 사진 해설’ 기능으로 타인의 저작물(교재·문제집·유료 자료 등)을 촬영·전송하는 경우 **개인 학습 목적 외로 사용하거나 저장·복제·배포·재판매할 수 없습니다.** 앱은 전송된 사진을 저장하지 않으며 제3자에게 제공하지 않습니다. 사진에 타인의 개인정보가 담기지 않도록 주의해야 합니다.
- **제5조 (책임의 한계)** 추가:
  > AI가 생성한 사진 풀이·해설은 참고용 도구이며 정확성·완전성을 보장하지 않습니다. 공식 협회 정답·최신 약관·법령과 다를 수 있으므로 시험 전 최신 자료로 확인해야 합니다. AI 해설로 인한 판단과 결과에 대해 앱은 책임을 지지 않습니다. 오류 신고는 언제든 받아 수정합니다.
- **제8조 (광고)** 추가: 보상형 광고(채점_보상형)는 이용자가 버튼을 눌렀을 때만 재생되며, 완료 시 상세 해설이 열립니다.

### 7.5 Google Play Console ‘데이터 보안’ 변경 표 (1.1.0 제출 전)
| 항목 | 현재(1.0.2) | 1.1.0 |
|---|---|---|
| 사진 및 동영상 → 사진 | 수집 안 함 | **수집: 예** · 목적: 앱 기능 · 선택(사용자가 기능 이용 시) · **서버 저장 안 함(일시 처리)** · 전송 중 암호화: 예 |
| 공유(제3자) | 없음 | **공유 안 함**(OpenAI는 처리수탁자·DPA 근거) — Play 양식의 '공유' 정의에 맞게 최종 확인. 처리수탁 사실은 방침에 고지 |
| 삭제 요청 | 해당 없음 | 서버에 보관하지 않음(일일 이용 횟수는 회원 탈퇴 시 삭제) |
| 카메라 권한 | 없음 | **없음 유지**(시스템 카메라 Intent) |
| 앱 액세스/사진 권한 | 없음 | 없음 유지(Photo Picker/GET_CONTENT) |
- 앱 설명 문구에도 "사진으로 AI 문제 해설" 기능 소개 추가(1.1.0 릴리스 노트).
- 실제 Play Console 양식 문구·필수 항목은 콘솔에서 최종 확인(위 표는 작성 가이드).

---

## 8. 구현 순서 체크리스트 (다음 작업용)

1. [ ] Cloudflare Pages `sonhae-exam` production·preview에 `OPENAI_API_KEY`(vault 값) + `PHOTO_EXPLAIN_*` env 추가(처음 `PHOTO_EXPLAIN_ENABLED=0`).
2. [ ] `oauth/schema.sql` + `_worker.js`: `photo_explain_usage` 테이블, `photoExplain()` 핸들러, `handleApi()` 라우트 `/api/photo-explain`, `withdraw`에 usage 삭제 추가. (단, 병렬 배포 작업 완료 후에!)
3. [ ] `dist/index.html`: FAB/카드 버튼(시안 반영) + 사진 시트 3단계(선택→확인→병렬 광고·분석→결과) + `AndroidAd.showRewarded("photo_explain")` 연동 + UA 버전 게이트. `sw.js` 캐시 버전 업.
4. [ ] `ads-config.json` `rewarded.reasons`에 `"photo_explain"` 추가.
5. [ ] `dist/privacy.html` 방침·약관 초안 반영 + 시행일 갱신. `dist/account-delete.html` 확인.
6. [ ] `android-app` 1.1.0: `onShowFileChooser` + FileProvider + Manifest provider, `versionCode 5`·`versionName 1.1.0` → AAB 빌드·서명·기기 테스트(카메라·앨범·content:// 업로드).
7. [ ] Play Console: 데이터 보안 갱신, 1.1.0 AAB 업로드·심사 제출(1.0.2 심사 상태 확인 후).
8. [ ] 실서비스 검증: 로그인 1회 사진 해설 → 광고 완료 후 결과 표시·중도 닫기 폐기·일일 한도 초과 429·관리자 `photo_explain` 지표.
9. [ ] (2차) AdMob SSV 보상 검증, 문제은행 자동 대조(`recognized_question`), Gemini 3.1 Flash-Lite 전환 검토, Workers AI 무료 여유분 검토.

**남은 결정(메인 에이전트/사용자 확인용)**: ① 진입 버튼 형태(카드형 먼저 vs 플로팅) ② 일일 무료 횟수(기본 3회) ③ `gpt-5.4-mini` 기본으로 갈지(권장) vs `nano`(최저가).

---

## 9. 참고 출처·실측 파일
- 실측 자료: `downloads/photo_explain_research_20261223/` (`bench_results.json`=medium·상한2,500, `bench_results_low.json`=low·상한3,500, `bench_meta.json`, 문항 사진 `q1~q5.jpg`·`photo_single.jpg`, `flow.html`, `make_mocks.py`)
- 시안: `downloads/photo_explain_mock_1_fab.png` · `photo_explain_mock_2_card.png` · `photo_explain_mock_3_flow.png` · `photo_explain_mock_4_result.png` (기준 홈 캡처 `photo_explain_mock_0_base.png` = 라이브 홈 390×844@2x)
- 가격: Cloudflare Workers AI Pricing(developers.cloudflare.com/workers-ai/platform/pricing), Gemini API Pricing(aistudio.google.com/docs/pricing, 2026-12-22 확인), OpenAI Pricing(developers.openai.com/api/docs/pricing, gpt-5.4-mini/nano $0.75/$4.50·$0.20/$1.25)
- eCPM: SpinX 2025(한국 보상형 Android $11.23·iOS $10.04), Appodeal 2025/Mistplay(한국 $12.00), Revenue By AdApp 2026-10(AdMob 한국 $5.62), AppAdRevenue 2026-12 계산기(한국 $15.20)
- 환율: 2026-12-23 서울 외환시장 1,338.9원/USD (연합뉴스)
- OpenAI 데이터: developers.openai.com/api/docs/guides/your-data(API 학습 미사용, 남용 로그 최대 30일, ZDR 승인제), developer.android.com WebChromeClient.onShowFileChooser(기본 모든 파일 요청 취소)

---

## 10. 구현 반영 (2026-12-23 · 1.1.0)

설계대로 구현·배포 완료. 설계와 달라진/결정된 부분만 기록한다.

- **진입 UI**: 홈 `h-quick`(바로 풀기·실전 모드·영상 해설) 바로 아래 전폭 **쿨그레이 카드**(`#photoCard`, `#ECF0F6`/`#D1DAE6`/`#334155`) — 사용자 선택 색상.
- **일일 한도**: 사용자 지시대로 **1인 하루 20회**(`PHOTO_DAILY_USER_LIMIT=20`) · 전체 300회(`PHOTO_DAILY_CAP=300`). 서버 D1 `photo_explain_usage` 강제.
- **모델**: `gpt-5.4-mini` · `reasoning_effort: low` · `max_completion_tokens: 1500` · `detail: auto` · `store:false`. (`medium`은 5문항 중 2문항 빈 응답(2,000토큰 소진) 재확인 → low 유지.)
- **프롬프트**: 설계 프롬프트 + 규칙 10 추가 — "보험 시험 기준에서 계약 후 알릴 의무(위험변경·증가 통지의무)는 위험이 커지는 변경(직업·직무 변경, 이륜자동차·원동기장치자전거 지속 사용 등)으로 판단하고 주소·납입방법·수익자 변경과 구별". (추가 후 5문항 5/5, 평균 5.1초)
- **프론트**: `#photoSheet`(선택→확인→광고⊕병렬 요청→결과) · `peFetch`/`peWaitResult`/`peOnRewarded` · 중도 닫기 시 `AbortController.abort()`·결과 폐기 · `shown=false`/`showRewarded()=false`는 전면광고 폴백 · 브릿지 없는 웹은 광고 없이 열람 · 1.0.x 앱은 카드 탭 시 "최신 앱에서 카메라 촬영이 지원됩니다" 안내 · 사진은 localStorage에 저장하지 않음(닫으면 `photoBody` 비움).
- **응답 표시**: `core_explanation`은 줄바꿈으로 나누고, 문장이 끝난 뒤 이어지는 ①②③④ 단계마다 새 문단으로 표시(내용은 그대로). 보기 번호 참조(예: "보면, ③ …")는 자르지 않는다.
- **관리자**: `events.kind='photo_explain'`(detail `{confidence, ms}` only) · `/admin`에 "AI 사진 해설" 카드·최근 기록 요약.
- **1.1.0 앱**: `MainActivity.onShowFileChooser` + FileProvider(`com.ilhajob.sonhae.fileprovider`, `res/xml/file_paths.xml`, `cache/photo_explain/capture.jpg`) + `setAllowContentAccess(true)`(content:// 업로드용, file:// 차단 유지). 카메라·저장소 권한 미선언.
- **스플래시**: `v`·`+` SVG를 같은 108px로 두고 안내 문구는 절대 배치(`top:calc(50% + 68px/104px)`) → 두 아이콘 중심 좌표 완전 일치(390×844에서 195,422 · dx/dy 0px).
- **설치 카드**: `html.sonhae-inset-app #installCard{display:none!important}` + `standaloneNow()`가 `SonhaeAndroid/` UA를 true로 → 안드로이드 앱 안에서는 미노출.
- **배포**: Cloudflare Pages `sonhae-exam` production (`sw.js` `sonhae-cbt-v20261223f`, HTML network-first 유지). env: `PHOTO_EXPLAIN_*` + `OPENAI_API_KEY`(secret).
- **실측(E2E, 로컬 하네스에서 실제 `oauth/_worker.js` + 실제 OpenAI 호출)**: 200 · 3.7초 · 정답 ③ · 신뢰도 high · core_explanation 341자 · wrong_choices 3 · key_points 4 · disclaimer 포함 · earned=true 후 결과 표시까지 25ms · 중도 닫기 abort 확인 · 429 `limit_reached`.


---

## 11. 구현 반영 (2026-12-23 · 1.1.1, versionCode 6)

사용자 결정 「1.1.1로 0원 OCR + 기출 매칭 먼저 만들고 DB 매칭은 완전 무제한으로 풀기」 반영.

- **온디바이스 OCR (`OcrBridge.java` → `window.AndroidOcr`)**: Google Play 서비스 ML Kit `play-services-mlkit-text-recognition-korean:16.0.2`(한국어 모델, 첫 사용 때 Play 서비스가 내려받음 — 번들드 모델은 AAB 24.9MB/APK 49MB, 이 방식은 AAB 6.19MB/APK 6.24MB). `recognize(dataUrl, requestId)` → 기기 안에서만 글자 추출 → `window.__sonhaeOcrResult(requestId, ok, text, error)`. 판독문·사진은 로그·서버로 보내지 않는다(길이·시간만 Log.d). 카메라·저장소 권한 추가 없음. 1.1.0의 `onShowFileChooser`·FileProvider·`AndroidAd` 브리지는 그대로.
- **51회 기출 DB 로컬 매칭 (`dist/ocr-bank.json` · `dist/ocr-match.js`)**: `scripts/build_ocr_bank.mjs`가 손해 b1~b6(51회×50=2,550)과 생명 life-v1+part-1/2/3(51회×40=2,040)을 같은 문제·보기·정답 기준으로 합쳐 **3,815문항**으로 만든다. OCR 텍스트에서 머리말·답안지 안내만 제거하고 한글·영문·숫자·`%`·`.`로 정규화한 뒤, IDF 가중 트라이그램 커버리지(문제·전체·보기별) + 숫자 토큰 일치 + 2위와의 마진으로 판정한다. 높은 신뢰도로 일치할 때만 `ok:true` → **서버 호출 0회 · OpenAI 비용 0원 · 일일 횟수 제한 없음(완전 무제한)**. 애매하거나 근접 후보의 정답이 다르면 보류 → 기존 `/api/photo-explain` AI 폴백(1인 20회/전체 300회 한도 유지). 보상형 광고 흐름은 그대로 유지하고, OCR+매칭은 사진 준비 직후부터 병렬 실행.
- **결과 화면**: 같은 `peShowResult` UI에 `source:"local_db"`로 표시 — 배지 `✓ 기출 DB 일치 · 정확도 높음`, `기출 정답`, ① `e`·`x` 해설 ② 다른 보기(오답) ③ `c`·주제 포인트, 기출 DB 면책. 서버 이벤트는 새 kind `photo_explain_db`(detail `{source:"local_db", confidence:"high", ms}`만 — 문제·사진·해설 원문 미저장).
- **검증**: `tests/ocr-match.test.mjs` — 손해 10+생명 10 잡음 OCR(오타·줄바꿈·머리말) **20/20(100%)**, 51회 전체 정확 일치 **3,815/3,815(100%)**, 기출 외 텍스트(무관 문장·51회 미수록 문제·보기 바꿔치기) **0/46 오매칭**, 숫자 변형 26건 전부 보류. 추가 스트레스: 잡음 0.02~0.07에서 1,500건 중 오매칭 0, 51회 미수록 500문항 정확 텍스트 0/500, 매칭 ~13ms/건.
- **로컬 UI 검증(Playwright, `AndroidOcr`/`AndroidAd` 스텁)**: 기출 일치 → 광고 완료 후 DB 해설·API 0회·이벤트 `photo_explain_db` / 미일치 → AI 폴백 / 중도 닫기 폐기 / 광고 종료가 OCR보다 먼저여도 DB 해설 / 1.1.0 앱·웹 기존 흐름 유지 / OCR 오류 시 AI 폴백 — 7개 케이스 PASS.
- **`/admin` 이달 예상 수익 (추정)**: 최종 확정 — **원가 차감 없음**. `EST_KRW = { interstitial: 6, rewarded: 15, photoReward: 15 }`. 전면광고 완료 6원, 보상형(모의고사 채점 15원), 사진 해설(`photo_explain` + `photo_explain_db`) 모두 15원 전액으로 계산한다. 카드 제목 `이달 예상 수익 (추정)`, 보조 문구 `오늘 약 {금액}원 · 공식은 AdMob`, 하단 설명 `전면광고 완료 6원 · 보상형 15원 · 사진 해설 15원 기준 추정치이며, 실제 수익은 Google AdMob 콘솔 기준입니다.` 카드 분리(`기출 DB 해설` / `AI 사진 해설`).
- **`/admin` 로딩 개선·모바일 안정화**: D1 읽기 20여 회 직렬 왕복을 `Promise.all` 병렬(15개 쿼리, 일부 집계 병합) + 15초 인메모리 캐시(`?refresh=1` 새로고침 우회)로 축소(실측 라이브 821~942ms → 48~157ms). 클라이언트는 `localStorage` 마지막 값으로 즉시 그리고 스켈레톤 후 최신 값 교체. `html,body{overflow-x:hidden;overscroll-behavior-x:none}`·요소 `min-width:0/max-width:100%`로 320/360/390px 가로 넘침 0. 관리자 모드 시트 초록 박스 중앙 정렬.
- **`sonhae_ignore_metrics` 동기화 제외**: 클라이언트 `SonhaeSync.EXCLUDE`와 Worker `postState` 제외 목록에 추가(관리자 기기 집계 제외 플래그가 다른 기기로 동기화되지 않음).
- **AdMob 보상형 정책 분리(모의고사 `exam_result`)**: 앱에서는 기본 점수·합격 여부·과목별 점수·정답 개수를 광고 없이 즉시 표시하고, `문항별 상세 해설·오답 이유 전체 열기`만 선택형 보상형 버튼(`🎬 광고 보고 문항별 상세 해설·오답 이유 보기`)으로 연다. 보지 않거나 중도 닫기·로드 실패해도 기본 결과·다른 회차·앱 이용은 막히지 않으며 전면광고 폴백도 없다. 해설 열림은 기기 `sonhae_exam_explain.v1`에 기억. 일반 웹의 Google Play 앱 유도 카드는 그대로.
- **배포·버전**: `sw.js` `sonhae-cbt-v20261223i`(+ `/ocr-bank.json` DATA 캐시), privacy.html에 기기 내 OCR·기출 DB 처리 안내 추가, `versionCode 6` / `versionName 1.1.1`(1.1.0이 이미 versionCode 5를 사용 중), UA `SonhaeAndroid/1.1.1`.
