package com.ilhajob.sonhae;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.google.android.gms.ads.MobileAds;

import java.io.File;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Android host for 보험설계사 쪽집게 (https://sonhae-exam.pages.dev).
 * Sign-in, records and ads config are owned by the HTTPS site; this activity wraps it in a WebView
 * and exposes the {@code window.AndroidAd} bridge (AdMob interstitial + rewarded (1.0.2+) + Play in-app review; banner ads are disabled).
 * 1.1.0(versionCode 5): WebChromeClient.onShowFileChooser 로 사진 촬영(ACTION_IMAGE_CAPTURE + FileProvider)과
 * 앨범 선택(ACTION_GET_CONTENT)을 지원한다 — '사진 찍어 AI 해설'의 <input type=file accept=image/* capture> 입력용.
 * 1.1.1(versionCode 6): window.AndroidOcr 브리지(OcrBridge — ML Kit Korean 온디바이스 OCR)를 추가해
 * 사진 글자를 기기 안에서 읽고 51회 기출 DB와 0원 매칭한다(일치 시 서버 호출 없음).
 * 1.1.2(versionCode 7): 화면 위를 가리던 상단 파란 진행 바(ProgressBar)를 제거했다.
 * 1.1.3(versionCode 8): FCM 학습 리마인드 푸시 — window.AndroidPush 브리지(getToken), 알림 채널 sonhae_study,
 *   Android 13+ POST_NOTIFICATIONS 런타임 요청, 알림이 허용된 기기만 window.__sonhaePushToken(token) 으로 토큰 등록.
 * 카메라·저장소 권한은 선언하지 않는다(시스템 카메라 Intent + Photo Picker/GET_CONTENT).
 */
public final class MainActivity extends Activity {
    private static final String TAG = "SonhaeMain";
    private static final String SITE = "https://sonhae-exam.pages.dev/";
    private static final String HOME_HOST = "sonhae-exam.pages.dev";

    /** HTTPS hosts that stay inside the WebView so OAuth redirects and their cookies complete in-app. */
    private static final Set<String> AUTH_HOSTS = new HashSet<>(Arrays.asList(
            "accounts.google.com",
            "accounts.youtube.com",
            "myaccount.google.com",
            "apis.google.com",
            "kauth.kakao.com",
            "accounts.kakao.com",
            "logins.daum.net",
            "accounts.naver.com",
            "nid.naver.com",
            "nidlogin.naver.com",
            "m.login.naver.com",
            "auth.login.naver.com"));

    /** Non-HTTP schemes handed to the matching installed app. */
    private static final Set<String> EXTERNAL_SCHEMES = new HashSet<>(Arrays.asList(
            "kakaotalk", "kakaolink", "kakaonavi", "tel", "mailto", "sms", "smsto", "market"));

    private FrameLayout root;
    private LinearLayout column;
    private FrameLayout webFrame;
    private WebView web;
    private FrameLayout bannerHost;
    private View errorView;
    private AndroidAdBridge bridge;
    private OcrBridge ocrBridge;
    private PushBridge pushBridge;
    private String lastUrl = SITE;
    private boolean errorShowing;
    private boolean mobileAdsReady;

    /** 1.1.0: <input type=file> chooser (사진 촬영 + 앨범 선택) */
    private static final int REQ_FILE_CHOOSER = 1011;
    /** 1.1.3: Android 13+ 알림 권한 요청(학습 리마인드 푸시) */
    private static final int REQ_POST_NOTIFICATIONS = 1012;
    private ValueCallback<Uri[]> filePathCallback;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets padding = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return insets;
            });
        }
        setContentView(root);
        lightBars();

        // 배너 광고는 2026-12-22 결정으로 사용하지 않는다(전면 광고만 유지). bannerHost 는 항상 GONE 이라
        // 높이 0으로 접혀 WebView 가 상태바 아래~내비게이션바 위 전체를 쓴다. 나중에 배너를 다시 켤 때를 위해
        // 자리만 남겨 두며, 웹의 showBanner() 호출에도 뜨지 않도록 AndroidAdBridge 가 항상 false 를 반환한다.
        column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setBackgroundColor(Color.WHITE);
        root.addView(column, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        bannerHost = new FrameLayout(this);
        bannerHost.setBackgroundColor(Color.WHITE);
        bannerHost.setVisibility(View.GONE);
        column.addView(bannerHost, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        webFrame = new FrameLayout(this);
        webFrame.setBackgroundColor(Color.WHITE);
        column.addView(webFrame, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        configureWeb(web);
        webFrame.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        bridge = new AndroidAdBridge(this, web, bannerHost);
        web.addJavascriptInterface(bridge, "AndroidAd");
        ocrBridge = new OcrBridge(this, web);
        web.addJavascriptInterface(ocrBridge, "AndroidOcr");   /* 1.1.1 온디바이스 OCR (기기 안 처리) */
        SonhaePush.ensureChannel(this);
        pushBridge = new PushBridge(this);
        web.addJavascriptInterface(pushBridge, "AndroidPush");   /* 1.1.3 FCM 학습 리마인드 푸시 토큰 */
        SonhaePush.detachWeb();
        requestPushPermissionAndToken();

        MobileAds.initialize(getApplicationContext(), status -> {
            Log.d(TAG, "MobileAds initialized: " + status);
            mobileAdsReady = true;
            if (bridge != null && !isFinishing()) {
                bridge.preloadInterstitial();
                bridge.preloadRewarded();
                // 배너 광고는 사용하지 않는다(showBanner 비활성화) — 전면·보상형 광고만 미리 로드한다.
            }
        });

        if (state != null) {
            web.restoreState(state);
        } else {
            web.loadUrl(lastUrl);
        }
    }

    private void configureWeb(WebView view) {
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setUserAgentString(cleanUserAgent(s.getUserAgentString()));
        s.setAllowFileAccess(false);
        /* 1.1.0: onShowFileChooser 가 돌려주는 content:// (FileProvider 촬영본 · 갤러리 선택본)을
           WebView 가 페이지에 전달(FileReader·canvas 리사이즈)할 수 있도록 허용한다.
           file:// 접근과 file URL 교차 접근은 계속 막힌다. */
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(view, true);

        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                if (!req.isForMainFrame()) return false;
                return route(req.getUrl());
            }

            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                if (url != null && isHome(Uri.parse(url))) lastUrl = url;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                CookieManager.getInstance().flush();
                if (url != null && isHome(Uri.parse(url))) SonhaePush.onPageReady(MainActivity.this, v);
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError reason) {
                if (req.isForMainFrame() && req.getUrl() != null && isHome(req.getUrl())) showError();
            }
        });

        view.setWebChromeClient(new WebChromeClient() {
            /** 1.1.0: 기본 WebChromeClient 는 모든 파일 요청을 취소하므로 직접 구현한다.
             *  capture="environment" 를 단 입력(params.isCaptureEnabled())이면 시스템 카메라 Intent 를
             *  chooser 의 첫 항목(EXTRA_INITIAL_INTENTS)으로 붙이고, 아니면 갤러리(GET_CONTENT)만 연다. */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                    filePathCallback = null;
                }
                filePathCallback = callback;
                cameraUri = null;
                try {
                    Intent gallery = new Intent(Intent.ACTION_GET_CONTENT);
                    gallery.addCategory(Intent.CATEGORY_OPENABLE);
                    gallery.setType("image/*");
                    Intent chooser;
                    if (params != null && params.isCaptureEnabled()) {
                        File dir = new File(getCacheDir(), "photo_explain");
                        if (!dir.exists()) dir.mkdirs();
                        File out = new File(dir, "capture.jpg");
                        if (out.exists()) out.delete();
                        cameraUri = FileProvider.getUriForFile(MainActivity.this,
                                getPackageName() + ".fileprovider", out);
                        Intent capture = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        capture.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                        capture.setClipData(ClipData.newRawUri("photo_explain", cameraUri));
                        capture.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        chooser = Intent.createChooser(gallery, "문제 사진 선택");
                        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{capture});
                        chooser.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    } else {
                        chooser = Intent.createChooser(gallery, "문제 사진 선택");
                    }
                    startActivityForResult(chooser, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    Log.w(TAG, "file chooser failed", e);
                    filePathCallback = null;
                    cameraUri = null;
                    return false;
                }
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_FILE_CHOOSER) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        Uri[] result = null;
        if (resultCode == RESULT_OK) {
            if (data != null && data.getData() != null) {
                result = new Uri[]{data.getData()};          /* 갤러리에서 선택 */
            } else if (data != null && data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                int n = Math.min(data.getClipData().getItemCount(), 4);
                result = new Uri[n];
                for (int i = 0; i < n; i++) result[i] = data.getClipData().getItemAt(i).getUri();
            } else if (cameraUri != null) {
                result = new Uri[]{cameraUri};                 /* 카메라 촬영(EXTRA_OUTPUT) — data 는 null */
            }
        }
        ValueCallback<Uri[]> cb = filePathCallback;
        filePathCallback = null;
        cameraUri = null;
        if (cb != null) cb.onReceiveValue(result);
    }

    /** Decide where a URL goes: first party + auth hosts in WebView, everything else out to the system. */
    private boolean route(Uri uri) {
        if (uri == null) return true;
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if ("intent".equals(scheme)) {
            handleIntentUri(uri);
            return true;
        }
        if ("http".equals(scheme) || "https".equals(scheme)) {
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            if (isHome(uri) || AUTH_HOSTS.contains(host)) return false;
            openExternal(uri);
            return true;
        }
        if (EXTERNAL_SCHEMES.contains(scheme)) {
            openExternal(uri);
            return true;
        }
        return true;
    }

    private void handleIntentUri(Uri uri) {
        try {
            Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.setComponent(null);
            intent.setSelector(null);
            if (intent.resolveActivity(getPackageManager()) != null) {
                startActivity(intent);
                return;
            }
            String fallback = intent.getStringExtra("browser_fallback_url");
            if (fallback != null) openExternal(Uri.parse(fallback));
            else Toast.makeText(this, "앱을 열 수 없어요.", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Log.w(TAG, "intent uri failed", e);
            Toast.makeText(this, "앱을 열 수 없어요.", Toast.LENGTH_SHORT).show();
        }
    }

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "앱을 열 수 없어요.", Toast.LENGTH_SHORT).show();
        } catch (RuntimeException e) {
            Log.w(TAG, "external open failed", e);
            Toast.makeText(this, "앱을 열 수 없어요.", Toast.LENGTH_SHORT).show();
        }
    }

    private static boolean isHome(Uri uri) {
        return "https".equalsIgnoreCase(uri.getScheme())
                && HOME_HOST.equalsIgnoreCase(uri.getHost())
                && uri.getUserInfo() == null
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    /** Strip the "; wv" / "Version/4.0" tokens so Google OAuth does not reject the WebView (disallowed_useragent). */
    private static String cleanUserAgent(String original) {
        String ua = original == null ? "" : original;
        ua = ua.replace("; wv", "");
        ua = ua.replaceAll("Version/\\d+(\\.\\d+)*\\s*", "");
        ua = ua.replaceAll("\\s{2,}", " ").trim();
        if (ua.isEmpty()) {
            ua = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
        }
        return ua + " SonhaeAndroid/1.1.3";
    }

    private void showError() {
        if (errorShowing) return;
        errorShowing = true;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE);
        box.setClickable(true);
        TextView title = new TextView(this);
        title.setText(R.string.offline_title);
        title.setTextColor(0xff1b2a52);
        title.setTextSize(20);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        box.addView(title);
        TextView body = new TextView(this);
        body.setText(R.string.offline_body);
        body.setTextColor(0xff5b6478);
        body.setTextSize(14);
        body.setGravity(Gravity.CENTER);
        body.setPadding(dp(24), dp(10), dp(24), dp(22));
        box.addView(body);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setTextColor(Color.WHITE);
        retry.setTextSize(16);
        GradientDrawable shape = new GradientDrawable();
        shape.setCornerRadius(dp(14));
        shape.setColor(0xff2c47d8);
        retry.setBackground(shape);
        retry.setOnClickListener(v -> {
            hideError();
            web.loadUrl(lastUrl);
        });
        box.addView(retry, dp(204), dp(50));
        errorView = box;
        (webFrame != null ? webFrame : root).addView(errorView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private void hideError() {
        errorShowing = false;
        if (errorView != null) {
            (webFrame != null ? webFrame : root).removeView(errorView);
            errorView = null;
        }
    }

    private void lightBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsAppearance(
                        WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                        WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                    | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
            getWindow().setStatusBarColor(Color.WHITE);
            if (Build.VERSION.SDK_INT >= 26) getWindow().setNavigationBarColor(Color.WHITE);
        }
    }

    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }

    @Override
    public void onBackPressed() {
        if (errorShowing) {
            hideError();
            web.loadUrl(lastUrl);
            return;
        }
        final WebView target = web;
        if (target == null) {
            super.onBackPressed();
            return;
        }
        // 웹이 제공하는 단일 뒤로가기 경로(window.sonhaeBack)를 먼저 쓴다. 웹은 이 안에서
        // history.back()/popstate 로 화면을 되돌리고, 풀이 중이면 "정말 나가시겠습니까?" 확인창을 띄운다.
        // true=웹이 처리함, false=웹의 첫 화면(앱 종료), null=sonhaeBack 이 없는 구버전 캐시 → WebView 히스토리 폴백.
        target.evaluateJavascript(
                "(function(){try{if(typeof window.sonhaeBack==='function'){return window.sonhaeBack()===true;}" +
                "return null;}catch(e){return null;}})()",
                value -> {
                    if (target != web) return;
                    if ("true".equals(value)) return;
                    if ("false".equals(value)) {
                        finish();
                        return;
                    }
                    if (target.canGoBack()) target.goBack();
                    else finish();
                });
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    /** 1.1.3: Android 13+ 알림 권한 요청 후 FCM 토큰을 확보해 둔다(실제 등록은 알림이 허용된 기기만). */
    private void requestPushPermissionAndToken() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_POST_NOTIFICATIONS);
        }
        SonhaePush.fetchToken(this);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_POST_NOTIFICATIONS) {
            /* 허용 직후에만 토큰이 웹으로 전달되어 서버 push_tokens 에 등록된다. */
            String t = SonhaePush.getToken(this);
            if (!t.isEmpty()) SonhaePush.deliverToken(this, t); else SonhaePush.fetchToken(this);
        }
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.onPause();
            CookieManager.getInstance().flush();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        // 광고를 보고 돌아오거나 로드가 한 번 실패한 뒤에도 다음 광고가 준비되도록 보장한다(이미 있으면 no-op).
        if (mobileAdsReady && bridge != null) {
            bridge.preloadInterstitial();
            bridge.preloadRewarded();
        }
        /* 1.1.3: 설정에서 알림 권한을 켜고 돌아온 경우에도 토큰을 다시 등록 시도한다. */
        String pushToken = SonhaePush.getToken(this);
        if (!pushToken.isEmpty()) SonhaePush.deliverToken(this, pushToken);
    }

    @Override
    protected void onDestroy() {
        SonhaePush.detachWeb();
        if (ocrBridge != null) ocrBridge.release();
        if (bridge != null) bridge.release();
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
