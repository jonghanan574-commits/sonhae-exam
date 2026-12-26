package com.ilhajob.sonhae;

import android.content.Context;
import android.webkit.JavascriptInterface;

/**
 * WebView 브리지 {@code window.AndroidPush} (1.1.3+).
 *  - {@code getToken()} — 캐시된 FCM 토큰 문자열. 웹은 이 값을 {@code window.__sonhaePushToken(token)} 으로 넘겨
 *    {@code POST /api/push/register} 에 등록한다. 토큰이 생기거나 갱신되면 네이티브가 같은 훅을 직접 호출한다.
 *  - {@code isEnabled()} — 기기 알림 허용 여부(Android 13+ 권한 포함).
 */
public final class PushBridge {
    private final Context context;

    PushBridge(Context context) {
        this.context = context.getApplicationContext();
    }

    @JavascriptInterface
    public String getToken() {
        return SonhaePush.getToken(context);
    }

    @JavascriptInterface
    public boolean isEnabled() {
        return SonhaePush.notificationsAllowed(context);
    }
}
