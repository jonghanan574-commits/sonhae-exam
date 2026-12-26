package com.ilhajob.sonhae;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import android.webkit.WebView;

import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

/**
 * 2026-12-27 FCM 학습 리마인드 푸시(1.1.3) — 토큰 보관 · 알림 채널 · WebView 전달 공통 도구.
 *
 * <ul>
 *   <li>서버(oauth/_worker.js)가 {@code push_tokens} 에 등록된 기기 토큰으로만 FCM HTTP v1을 보낸다.</li>
 *   <li>이 앱은 알림이 허용된 기기(Android 13+ POST_NOTIFICATIONS 허용)에만 토큰을 등록한다 —
 *       웹 훅 {@code window.__sonhaePushToken(token)} → {@code POST /api/push/register}(로그인 회원).</li>
 *   <li>문구·발송 규칙(과락·아슬아슬, 사이클당 최대 2회, 야간 21:00~08:00 KST 금지)은 모두 서버가 정한다.</li>
 * </ul>
 */
final class SonhaePush {
    static final String CHANNEL_ID = "sonhae_study";
    private static final String PREFS = "sonhae_push";
    private static final String KEY_TOKEN = "fcm_token";
    private static final String TAG = "SonhaePush";

    private static volatile WebView webRef;
    private static volatile boolean webReady;

    private SonhaePush() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** 캐시된 FCM 토큰(window.AndroidPush.getToken() 이 돌려주는 값). 아직 없으면 빈 문자열. */
    static String getToken(Context c) {
        return prefs(c).getString(KEY_TOKEN, "");
    }

    static void saveToken(Context c, String token) {
        if (token == null || token.isEmpty()) return;
        prefs(c).edit().putString(KEY_TOKEN, token).apply();
    }

    /** 기기에서 알림이 허용돼 있는지(Android 13+ 런타임 권한 포함). */
    static boolean notificationsAllowed(Context c) {
        NotificationManager nm = (NotificationManager) c.getApplicationContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        return Build.VERSION.SDK_INT < 24 || nm.areNotificationsEnabled();
    }

    /** FCM 서버 채널 id "sonhae_study" — 없으면 기본 채널로 떨어지므로 앱 시작 때 만들어 둔다. */
    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getApplicationContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "학습 리마인드", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("마지막 시험 결과와 다음 시험일정에 맞춘 학습 리마인드 알림");
        nm.createNotificationChannel(ch);
    }

    /** FCM 토큰 확보(없으면 발급) → 저장 → 웹이 준비돼 있고 알림이 허용된 기기면 웹 훅으로 전달. */
    static void fetchToken(Context c) {
        final Context app = c.getApplicationContext();
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
            saveToken(app, token);
            deliverToken(app, token);
        }).addOnFailureListener(e -> Log.w(TAG, "FCM token failed: " + e.getMessage()));
    }

    /**
     * WebView 가 살아 있고 알림이 허용된 기기일 때만 {@code window.__sonhaePushToken(token)} 을 호출한다.
     * 웹(index.html)은 그 토큰을 {@code POST /api/push/register} 로 보내 push_tokens 에 등록한다(로그인 세션 필요).
     */
    static void deliverToken(Context c, String token) {
        WebView w = webRef;
        if (w == null || !webReady || token == null || token.isEmpty()) return;
        if (!notificationsAllowed(c)) return;
        final String js = "(function(){try{if(typeof window.__sonhaePushToken==='function'){window.__sonhaePushToken("
                + JSONObject.quote(token) + ");}}catch(e){}})()";
        w.post(() -> {
            try {
                w.evaluateJavascript(js, null);
            } catch (Exception e) {
                Log.w(TAG, "deliver failed", e);
            }
        });
    }

    /** 페이지 이동 시 새 문서는 아직 훅을 모르므로 준비 상태를 내린다. */
    static void detachWeb() {
        webReady = false;
        webRef = null;
    }

    /** 홈(앱 페이지) 로드 완료 — 웹 훅 호출 가능 상태. 토큰이 있으면 전달, 없으면 발급을 시작한다. */
    static void onPageReady(Context c, WebView w) {
        webRef = w;
        webReady = true;
        String t = getToken(c);
        if (!t.isEmpty()) deliverToken(c, t);
        else fetchToken(c);
    }

    /** 포그라운드 알림 표시 — 서버 메시지의 title/body 를 그대로 띄운다. */
    static void showNotification(Context c, String title, String body) {
        try {
            if (!notificationsAllowed(c)) return;
            ensureChannel(c);
            NotificationManager nm = (NotificationManager) c.getApplicationContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Intent open = new Intent(c, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, 0, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(c, CHANNEL_ID);
            else b = new Notification.Builder(c);
            String t = title == null || title.isEmpty() ? "보험설계사 쪽집게" : title;
            String bodyText = body == null ? "" : body;
            b.setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(t)
                    .setContentText(bodyText)
                    .setStyle(new Notification.BigTextStyle().bigText(bodyText))
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
            nm.notify((int) (System.currentTimeMillis() % 1000000000), b.build());
        } catch (Exception e) {
            Log.w(TAG, "notify failed", e);
        }
    }
}
