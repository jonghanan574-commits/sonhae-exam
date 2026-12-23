# 보험설계사 쪽집게 Android 앱 (Google Play 출시용)

`https://sonhae-exam.pages.dev` 를 WebView로 감싼 네이티브 래퍼 앱입니다.

| 항목 | 값 |
|---|---|
| 패키지명 | `com.ilhajob.sonhae` |
| 앱 이름 | 보험설계사 쪽집게 |
| versionCode / versionName | `7` / `1.1.2` |
| minSdk / targetSdk / compileSdk | `24` / `36` / `36` |
| 앱 아이콘 | `downloads/sonhae_play_store/app_icon_512x512.png` → `res/mipmap-*` (레거시·원형·adaptive icon) |
| AdMob 앱 ID | `ca-app-pub-8027085294061970~5869813195` |
| 전면 광고 | `ca-app-pub-8027085294061970/8455100583` (채점_사주타로_전면) |
| 보상형 광고 | `ca-app-pub-8027085294061970/8111625272` (채점_보상형, 2026-12-23 생성, 1.0.2+) |
| 배너 광고 | 사용 안 함(2026-12-22 비활성화 — 전면·보상형만 사용) |

## 구조

- `app/src/main/java/com/ilhajob/sonhae/MainActivity.java` — WebView 호스트
  - JS, DOM Storage, CookieManager(서드파티 쿠키 포함, `setAcceptThirdPartyCookies(true)`) 활성화.
  - User-Agent에서 `; wv` 와 `Version/4.0` 토큰을 제거해 Google OAuth `disallowed_useragent` 차단을 피하고 ` SonhaeAndroid/1.1.2` 을 붙임.
  - **1.1.2: 상단 파란 진행 바(ProgressBar) 제거** — 페이지 로딩 중 화면 위를 가리던 3dp 가로 ProgressBar 를 없앴다.
  - **1.1.0: `WebChromeClient.onShowFileChooser` 구현** — 웹의 `<input type=file accept="image/*">`(‘사진 찍어 AI 해설’)이 동작한다. `capture="environment"`(`FileChooserParams.isCaptureEnabled()`)면 시스템 카메라 Intent(`ACTION_IMAGE_CAPTURE` · FileProvider `com.ilhajob.sonhae.fileprovider` · `cache/photo_explain/capture.jpg` · URI 임시 쓰기 권한)를 chooser 첫 항목으로 붙이고, 아니면 `ACTION_GET_CONTENT`("image/*")로 앨범을 연다. `onActivityResult`에서 촬영/선택 URI를 돌려준다. **CAMERA·READ_MEDIA_IMAGES 권한은 선언하지 않는다.** WebView `setAllowContentAccess(true)`(content:// 업로드용, `setAllowFileAccess(false)`는 유지). `AndroidManifest.xml`에 `androidx.core.content.FileProvider` 프로바이더와 `res/xml/file_paths.xml` 추가.
  - `shouldOverrideUrlLoading`: `https://sonhae-exam.pages.dev` 와 OAuth 호스트(Google·카카오·네이버 계정 도메인)는 WebView 안에서, 그 밖의 `https` 링크(law.go.kr, fss.or.kr 등)는 외부 브라우저로, `intent://` 는 `Intent.parseUri` 로, `kakaotalk://`·`tel:`·`mailto:`·`sms:`·`market://` 는 해당 앱으로 넘김.
  - 뒤로가기 키: 웹의 단일 뒤로가기 경로 `window.sonhaeBack()` 을 먼저 호출(웹이 `history.back()`/`popstate` 로 화면 복원, 풀이 중이면 중단 확인창). `true`=웹 처리, `false`=웹 첫 화면 → 앱 종료, 함수가 없는 구버전 캐시 웹은 `WebView.canGoBack()`/`goBack()` 폴백. 메인 프레임 오류 시 "다시 시도" 화면.
  - Android 15+(API 35) edge-to-edge 강제에 맞춰 systemBars/ime inset을 루트 패딩으로 처리.
  - 화면 배치: 루트 padding(상태바·컷아웃·IME inset) 안쪽을 세로 `LinearLayout` 으로 두고 `bannerHost`(항상 `GONE` → 높이 0) → `webFrame`(WebView, weight 1) 순서. 배너 광고는 2026-12-22 결정으로 완전히 비활성화되어 항상 GONE 이며 WebView 가 상태바 아래~내비게이션바 위 전체를 쓴다.
- `app/src/main/java/com/ilhajob/sonhae/AndroidAdBridge.java` — `@JavascriptInterface` 브릿지 `window.AndroidAd` (`sonhae-exam/ads-config.json` 계약)
  - `showInterstitial(reason)` — 미리 로드한 전면 광고 표시(준비 안 됐거나 표시 실패 시 즉시 `window.__sonhaeAdClosed(reason)` 호출), 닫힘 시 `__sonhaeAdClosed(reason)` 호출 후 다음 광고 재로드. 45초 워치독으로 콜백 유실 방지.
  - `showRewarded(reason)` — 미리 로드한 보상형 광고 표시(1.0.2+). 사용자가 보상 버튼을 눌렀을 때만 호출한다. `true` 반환 시 광고를 띄우고, 닫히면 `window.__sonhaeRewardedResult(reason, earned, shown)` 호출(끝까지 봄 `earned=true`, 표시 실패 `shown=false`), 표시 후 다음 보상형 광고 재로드. 미로드·다른 광고 표시 중이면 `false` 를 반환해 웹이 전면광고 또는 결과 바로 열기로 폴백한다. 180초 워치독.
  - `showBanner(unitId)` — 배너 광고 비활성화(2026-12-22): 호출되어도 AdView 를 만들지 않고 항상 `false` 를 반환한다.
  - `hideBanner()` — `bannerHost` 를 항상 `GONE`(높이 0)으로 유지한다(브릿지 계약 유지용).
  - `requestReview()` — `com.google.android.play:review` `ReviewManagerFactory` 로 인앱 리뷰 플로우 실행.
- `app/src/main/AndroidManifest.xml` — `com.google.android.gms.ads.APPLICATION_ID` 메타데이터, FileProvider(`com.ilhajob.sonhae.fileprovider`), INTERNET·ACCESS_NETWORK_STATE·AD_ID 권한, `usesCleartextTraffic=false`, `enableOnBackInvokedCallback=false`.
- `tools/make_icons.py` — 아이콘 생성 스크립트(Pillow).
- `build.sh` / `verify.sh` — 빌드·검증 스크립트.

## 의존성

- `com.google.android.gms:play-services-ads:24.5.0` (AdMob)
- `com.google.android.play:review:2.0.2` (In-App Review)

## 빌드

Gradle 8.11.1 + Android Gradle Plugin 8.10.1 + JDK 21. 빌드 도구는 git 저장소 밖 `tmp/sonhae-toolchain` 에 둔다.

- `/workspace/tmp/sonhae-toolchain/gradle-8.11.1`
- `/workspace/tmp/sonhae-toolchain/android-sdk` (`platforms/android-36`, `build-tools/36.0.0`, `licenses/`)
- `/workspace/tmp/sonhae-toolchain/dl/bundletool-all-1.18.3.jar`
- JDK: `/workspace/tmp/mmsfix/jdk-21.0.13.1+2`

```bash
bash build.sh    # :app:bundleRelease + :app:assembleRelease → downloads/sonhae_play_store/
bash verify.sh   # jarsigner/apksigner/bundletool validate/aapt2 badging/DEX 검사
```

서명 키는 저장소 밖 `/workspace/sonhae-exam-signing/` 에 있다(`sonhae-release.jks`, `store-password.txt`). `build.sh` 가 비밀번호 파일을 환경변수(`SONHAE_STORE_PASSWORD`, `SONHAE_KEY_PASSWORD`)로 넘긴다. 키·비밀번호는 커밋하지 않는다.

## 출시 참고

- Play Console 업로드용 산출물: `downloads/sonhae_play_store/sonhae-exam-1.1.2.aab`
- 기기 설치 테스트용: `downloads/sonhae_play_store/sonhae-exam-1.1.2.apk`
- 업로드 키 인증서 SHA-256: `06:5A:A7:CE:1E:88:91:E1:54:F2:A5:0B:70:84:B5:CD:BE:AE:DD:81:69:A4:81:5D:64:E6:42:48:F5:10:73:99` (CN=Ilhajob, OU=Sonhae Exam, O=Ilhajob, L=Daegu, C=KR, RSA 4096)
