package com.ilhajob.sonhae;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;

import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 1.1.1: 온디바이스 OCR 브리지 — {@code window.AndroidOcr}.
 *
 * <p>Google ML Kit Text Recognition (Korean, bundled model) 로 WebView 가 넘긴 문제 사진(data URL)의
 * 글자를 <b>기기 안에서만</b> 읽어 {@code window.__sonhaeOcrResult(requestId, ok, text, error)} 로 돌려준다.
 * 사진·판독문은 서버로 보내지 않으며 로그에도 남기지 않는다(길이·소요 시간만 Log.d).
 * 판독 성공 시 상위 웹 앱이 51회 기출 DB(ocr-bank.json)와 기기 안에서 대조하고,
 * 일치하지 않을 때만 기존 {@code /api/photo-explain}(OpenAI)으로 사진을 보낸다.</p>
 *
 * <p>카메라·저장소 권한은 필요 없다. 한 번에 한 건만 처리하고(중복 호출 false), 결과는 모두 JS 콜백으로 알린다.</p>
 */
public final class OcrBridge {
    private static final String TAG = "SonhaeOcr";
    private static final int MAX_DATA_URL_CHARS = 2400000;   /* 웹은 1280px JPEG(≤1MB → base64 ≤1.4MB)만 보낸다 */
    private static final int MAX_SIDE = 2400;                /* ML Kit 권장 상한 — 원본이 커도 메모리 보호 */

    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final TextRecognizer recognizer;
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private volatile boolean released;

    OcrBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.recognizer = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
    }

    /**
     * JS: {@code AndroidOcr.recognize(dataUrl, requestId)}.
     *
     * @return true → 처리를 시작했고 곧 {@code window.__sonhaeOcrResult(requestId, ok, text, error)} 가 온다.
     *         false → 지금 처리할 수 없다(이미 다른 사진 처리 중·잘못된 요청·종료됨). 웹은 AI 폴백으로 간다.
     */
    @JavascriptInterface
    public boolean recognize(String dataUrl, String requestId) {
        if (released || web == null || dataUrl == null || requestId == null) return false;
        final String rid = requestId.trim();
        if (rid.isEmpty() || rid.length() > 16) return false;
        for (int i = 0; i < rid.length(); i++) {
            if (!Character.isDigit(rid.charAt(i))) return false;
        }
        if (dataUrl.length() > MAX_DATA_URL_CHARS) {
            notifyResult(rid, false, "", "too_large");
            return true;
        }
        if (!busy.compareAndSet(false, true)) return false;

        final long t0 = SystemClock.elapsedRealtime();
        final Bitmap bitmap;
        try {
            bitmap = decodeDataUrl(dataUrl);
        } catch (Throwable t) {
            busy.set(false);
            Log.w(TAG, "decode failed");
            notifyResult(rid, false, "", "decode");
            return true;
        }
        if (bitmap == null) {
            busy.set(false);
            Log.w(TAG, "decode null");
            notifyResult(rid, false, "", "decode");
            return true;
        }

        try {
            InputImage image = InputImage.fromBitmap(bitmap, 0);
            recognizer.process(image)
                    .addOnSuccessListener((Text visionText) -> {
                        String text = visionText == null ? "" : visionText.getText();
                        /* 판독문 내용은 로그에 남기지 않는다 — 길이와 시간만 */
                        Log.d(TAG, "ocr ok chars=" + text.length() + " ms=" + (SystemClock.elapsedRealtime() - t0));
                        recycle(bitmap);
                        busy.set(false);
                        if (text == null || text.trim().isEmpty()) notifyResult(rid, false, "", "empty");
                        else notifyResult(rid, true, text, "");
                    })
                    .addOnFailureListener((Exception e) -> {
                        Log.w(TAG, "ocr failed ms=" + (SystemClock.elapsedRealtime() - t0));
                        recycle(bitmap);
                        busy.set(false);
                        notifyResult(rid, false, "", "mlkit");
                    });
        } catch (Throwable t) {
            recycle(bitmap);
            busy.set(false);
            Log.w(TAG, "ocr start failed");
            notifyResult(rid, false, "", "mlkit");
            return true;
        }
        return true;
    }

    /** data URL("data:image/jpeg;base64,…") 또는 순수 base64 를 Bitmap 으로. 너무 크면 2의 배수로 줄여 디코딩한다. */
    private static Bitmap decodeDataUrl(String dataUrl) {
        String b64 = dataUrl;
        if (dataUrl.startsWith("data:image/")) {
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return null;
            String head = dataUrl.substring(0, comma);
            if (!head.contains(";base64")) return null;
            b64 = dataUrl.substring(comma + 1);
        }
        byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
        int w = bounds.outWidth, h = bounds.outHeight;
        if (w <= 0 || h <= 0) return null;
        int sample = 1;
        int maxSide = Math.max(w, h);
        while (maxSide / sample > MAX_SIDE) sample *= 2;
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
    }

    private static void recycle(Bitmap bitmap) {
        try { if (bitmap != null && !bitmap.isRecycled()) bitmap.recycle(); } catch (Throwable ignored) {}
    }

    private void notifyResult(final String rid, final boolean ok, final String text, final String error) {
        if (released || web == null) return;
        final String js = "(function(){try{if(typeof window.__sonhaeOcrResult==='function')window.__sonhaeOcrResult("
                + jsString(rid) + "," + (ok ? "true" : "false") + ","
                + jsString(text == null ? "" : text) + "," + jsString(error == null ? "" : error) + ");}catch(e){}})();";
        main.post(() -> {
            if (released || web == null) return;
            try { web.evaluateJavascript(js, null); } catch (Throwable t) { Log.w(TAG, "callback failed"); }
        });
    }

    void release() {
        released = true;
        main.removeCallbacksAndMessages(null);
        try { recognizer.close(); } catch (Throwable ignored) {}
    }

    private static String jsString(String s) {
        StringBuilder b = new StringBuilder(s.length() + 8);
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\\' || c == '"' || c == '<' || c == '>' || c == '&' || c == '\'' || c < 0x20 || c > 0x7e) {
                b.append(String.format("\\u%04x", (int) c));
            } else {
                b.append(c);
            }
        }
        return b.append('"').toString();
    }
}
