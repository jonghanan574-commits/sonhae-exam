package com.ilhajob.sonhae;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardItem;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * WebView bridge exposed as {@code window.AndroidAd} (contract: sonhae-exam/ads-config.json).
 *
 * <ul>
 *   <li>{@code showInterstitial(reason)} — shows the preloaded interstitial when ready and calls
 *       {@code window.__sonhaeAdClosed(reason)} when it closes. When no ad is ready (or showing fails)
 *       the callback is fired immediately so the web result screen never stalls; the next ad is preloaded.</li>
 *   <li>{@code showRewarded(reason)} — opt-in rewarded ad (unit 채점_보상형, 1.0.2+). Called only when the
 *       user taps the reward button. Returns {@code true} when a loaded rewarded ad is being shown; the
 *       native side then calls {@code window.__sonhaeRewardedResult(reason, earned, shown)} once the ad
 *       is dismissed ({@code earned}=reward earned, {@code shown}=true) or fails to show ({@code shown}=false).
 *       Returns {@code false} when no rewarded ad is ready right now (not loaded, another full-screen ad
 *       showing, released) so the web falls back to the interstitial gate or opens the result directly.
 *       The next rewarded ad is preloaded after every show.</li>
 *   <li>{@code showBanner(unitId)} — banner ads are disabled (2026-12-22 decision); always returns
 *       {@code false} and never loads or shows a banner. Only the interstitial is used.</li>
 *   <li>{@code hideBanner()} — hides the banner host (GONE → height 0) if a host exists. Kept for the
 *       web bridge contract.</li>
 *   <li>{@code requestReview()} — Google Play In-App Review flow.</li>
 * </ul>
 */
public final class AndroidAdBridge {
    public static final String INTERSTITIAL_UNIT = "ca-app-pub-8027085294061970/8455100583";
    /** 보상형 광고 단위(채점_보상형, 2026-12-23 생성, 1.0.2+). 사용자가 버튼을 눌렀을 때만 호출한다. */
    public static final String REWARDED_UNIT = "ca-app-pub-8027085294061970/8111625272";
    /** 배너 광고 비활성화(2026-12-22 결정) — 단위 ID는 기록용으로만 남긴다. 사용하지 않는다. */
    public static final String BANNER_UNIT = "ca-app-pub-8027085294061970/6031108065";
    private static final String TAG = "SonhaeAd";
    private static final long INTERSTITIAL_WATCHDOG_MS = 45000L;
    /** 보상형은 30~60초 영상 + 닫기 화면이 있어 넉넉히 잡는다(콜백 유실 방지용 상한). */
    private static final long REWARDED_WATCHDOG_MS = 180000L;
    /** 2026-12-26: 로드 실패(미로드) 뒤 자동 재로드 백오프 — 3초 → 6초 → 12초, 최대 3회(과도한 루프 방지). */
    private static final long[] LOAD_RETRY_DELAYS_MS = { 3000L, 6000L, 12000L };

    private final Activity activity;
    private final WebView web;
    private final FrameLayout bannerHost;
    private final Handler main = new Handler(Looper.getMainLooper());

    private InterstitialAd interstitial;
    private volatile boolean interstitialReady;
    private boolean interstitialLoading;
    private volatile boolean interstitialShowing;
    private Runnable interstitialWatchdog;
    private int interstitialRetry;
    private Runnable interstitialRetryTask;

    private RewardedAd rewarded;
    private volatile boolean rewardedReady;
    private boolean rewardedLoading;
    private volatile boolean rewardedShowing;
    private boolean rewardedEarned;
    private Runnable rewardedWatchdog;
    private int rewardedRetry;
    private Runnable rewardedRetryTask;
    private volatile boolean released;

    AndroidAdBridge(Activity activity, WebView web, FrameLayout bannerHost) {
        this.activity = activity;
        this.web = web;
        this.bannerHost = bannerHost;
        // 배너 광고 비활성화(2026-12-22): 배너 자리는 항상 GONE — 높이 0으로 접혀 WebView가 전체 높이를 쓴다.
        this.bannerHost.setVisibility(View.GONE);
    }

    // ---- window.AndroidAd -------------------------------------------------

    @JavascriptInterface
    public boolean showInterstitial(String reason) {
        final String safeReason = safeReason(reason);
        main.post(() -> showInterstitialOnUi(safeReason));
        // true: the web waits for window.__sonhaeAdClosed(reason); we always call it back.
        return true;
    }

    /** 배너 광고 비활성화: 호출되어도 절대 배너를 띄우지 않는다(웹은 false를 받으면 배너를 표시하지 않는다). */
    @JavascriptInterface
    public boolean showBanner(String unitId) {
        if (bannerHost != null) main.post(() -> bannerHost.setVisibility(View.GONE));
        return false;
    }

    @JavascriptInterface
    public void hideBanner() {
        if (bannerHost != null) main.post(() -> bannerHost.setVisibility(View.GONE));
    }

    /**
     * 보상형 광고 표시(사용자가 보상 버튼을 직접 눌렀을 때만 호출).
     *
     * @return true → 광고를 띄우고, 닫히거나 실패하면 window.__sonhaeRewardedResult(reason, earned, shown) 를 호출한다.
     *         false → 지금은 띄울 수 없다(미로드·다른 전면광고 표시 중·릴리스됨·구버전). 웹은 전면광고 또는 결과 바로 열기로 폴백한다.
     */
    @JavascriptInterface
    public boolean showRewarded(String reason) {
        final String safeReason = safeReason(reason);
        if (released || !rewardedReady || rewardedShowing || interstitialShowing) return false;
        // JS 브릿지 스레드에서 먼저 예약해 두 번 눌러도 한 번만 뜨게 한다(UI 작업은 main 핸들러로).
        rewardedReady = false;
        main.post(() -> showRewardedOnUi(safeReason));
        return true;
    }

    @JavascriptInterface
    public void requestReview() {
        main.post(this::requestReviewOnUi);
    }

    // ---- Interstitial -----------------------------------------------------

    void preloadInterstitial() {
        if (released || interstitialShowing) return;
        if (interstitial != null && interstitialReady) return;
        if (interstitialLoading) return;
        cancelInterstitialRetry();
        interstitialLoading = true;
        InterstitialAd.load(activity.getApplicationContext(), INTERSTITIAL_UNIT,
                new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
                    @Override public void onAdLoaded(InterstitialAd ad) {
                        interstitialLoading = false;
                        interstitial = ad;
                        interstitialReady = ad != null;
                        if (ad != null) interstitialRetry = 0;   /* 성공하면 재시도 횟수 초기화 */
                    }

                    @Override public void onAdFailedToLoad(LoadAdError error) {
                        interstitialLoading = false;
                        interstitial = null;
                        interstitialReady = false;
                        Log.w(TAG, "interstitial load failed: " + error.getCode() + " " + error.getMessage());
                        scheduleInterstitialRetry();   /* 2026-12-26: 3→6→12초 뒤 자동 재로드(최대 3회) */
                    }
                });
    }

    private void cancelInterstitialRetry() {
        if (interstitialRetryTask != null) {
            main.removeCallbacks(interstitialRetryTask);
            interstitialRetryTask = null;
        }
    }

    /** 로드 실패(미로드) 뒤 3→6→12초 간격으로 최대 3회 자동 재로드한다. 성공하면 onAdLoaded 에서 초기화된다. */
    private void scheduleInterstitialRetry() {
        if (released || interstitialShowing) return;
        cancelInterstitialRetry();
        if (interstitialRetry >= LOAD_RETRY_DELAYS_MS.length) {
            interstitialRetry = 0;   /* 이번 실패 주기는 끝 — 다음 preload(앱 복귀 등)에서 다시 시도 */
            return;
        }
        long delay = LOAD_RETRY_DELAYS_MS[interstitialRetry++];
        interstitialRetryTask = () -> {
            interstitialRetryTask = null;
            if (!released && !interstitialShowing) preloadInterstitial();
        };
        main.postDelayed(interstitialRetryTask, delay);
    }

    private void showInterstitialOnUi(final String reason) {
        if (released || rewardedShowing) {
            notifyClosed(reason);
            return;
        }
        if (interstitialShowing) return; // web has its own 20s safety timeout
        if (interstitial != null && interstitialReady) {
            interstitialShowing = true;
            interstitialReady = false;
            final Runnable watchdog = () -> {
                if (interstitialShowing) {
                    Log.w(TAG, "interstitial watchdog fired: " + reason);
                    finishInterstitial(reason);
                }
            };
            interstitialWatchdog = watchdog;
            main.postDelayed(watchdog, INTERSTITIAL_WATCHDOG_MS);
            interstitial.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override public void onAdShowedFullScreenContent() {
                    Log.d(TAG, "interstitial shown: " + reason);
                }

                @Override public void onAdDismissedFullScreenContent() {
                    finishInterstitial(reason);
                }

                @Override public void onAdFailedToShowFullScreenContent(AdError error) {
                    Log.w(TAG, "interstitial show failed: " + error.getCode() + " " + error.getMessage());
                    finishInterstitial(reason);
                }
            });
            interstitial.show(activity);
        } else {
            notifyClosed(reason);
            interstitial = null;
            interstitialReady = false;
            interstitialLoading = false;
            preloadInterstitial();
        }
    }

    private void finishInterstitial(String reason) {
        if (!interstitialShowing) return;
        interstitialShowing = false;
        if (interstitialWatchdog != null) {
            main.removeCallbacks(interstitialWatchdog);
            interstitialWatchdog = null;
        }
        interstitial = null;
        interstitialReady = false;
        notifyClosed(reason);
        preloadInterstitial();
    }

    private void notifyClosed(final String reason) {
        if (web == null) return;
        String js = "(function(){try{if(typeof window.__sonhaeAdClosed==='function')window.__sonhaeAdClosed("
                + jsString(reason) + ");}catch(e){}})();";
        web.evaluateJavascript(js, null);
    }

    // ---- Rewarded (보상형, 1.0.2+) -----------------------------------------

    /** 다음 보상형 광고를 미리 로드해 둔다. 미로드 상태에서 showRewarded 가 불리면 false 를 반환한다. */
    void preloadRewarded() {
        if (released || rewardedShowing || rewardedLoading) return;
        if (rewarded != null) return; // 이미 로드됨 또는 표시 대기 중
        cancelRewardedRetry();
        rewardedLoading = true;
        RewardedAd.load(activity.getApplicationContext(), REWARDED_UNIT,
                new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
                    @Override public void onAdLoaded(RewardedAd ad) {
                        rewardedLoading = false;
                        if (released || rewardedShowing) {
                            rewarded = null;
                            rewardedReady = false;
                            return;
                        }
                        rewarded = ad;
                        rewardedReady = ad != null;
                        if (ad != null) rewardedRetry = 0;   /* 성공하면 재시도 횟수 초기화 */
                    }

                    @Override public void onAdFailedToLoad(LoadAdError error) {
                        rewardedLoading = false;
                        rewarded = null;
                        rewardedReady = false;
                        Log.w(TAG, "rewarded load failed: " + error.getCode() + " " + error.getMessage());
                        scheduleRewardedRetry();   /* 2026-12-26: 3→6→12초 뒤 자동 재로드(최대 3회) */
                    }
                });
    }

    private void cancelRewardedRetry() {
        if (rewardedRetryTask != null) {
            main.removeCallbacks(rewardedRetryTask);
            rewardedRetryTask = null;
        }
    }

    /** 보상형 로드 실패 뒤 3→6→12초 간격으로 최대 3회 자동 재로드한다. */
    private void scheduleRewardedRetry() {
        if (released || rewardedShowing) return;
        cancelRewardedRetry();
        if (rewardedRetry >= LOAD_RETRY_DELAYS_MS.length) {
            rewardedRetry = 0;
            return;
        }
        long delay = LOAD_RETRY_DELAYS_MS[rewardedRetry++];
        rewardedRetryTask = () -> {
            rewardedRetryTask = null;
            if (!released && !rewardedShowing) preloadRewarded();
        };
        main.postDelayed(rewardedRetryTask, delay);
    }

    private void showRewardedOnUi(final String reason) {
        if (released || rewarded == null) {
            // 표시 직전에 광고가 사라졌거나 액티비티가 종료됨 → 표시 실패로 알려 웹이 폴백하게 한다.
            rewardedReady = false;
            rewarded = null;
            notifyRewarded(reason, false, false);
            preloadRewarded();
            return;
        }
        if (rewardedShowing || interstitialShowing) {
            notifyRewarded(reason, false, false);
            return;
        }
        rewardedShowing = true;
        rewardedReady = false;
        rewardedEarned = false;
        final Runnable watchdog = () -> {
            if (rewardedShowing) {
                Log.w(TAG, "rewarded watchdog fired: " + reason);
                finishRewarded(reason, rewardedEarned, true);
            }
        };
        rewardedWatchdog = watchdog;
        main.postDelayed(watchdog, REWARDED_WATCHDOG_MS);
        final RewardedAd ad = rewarded;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdShowedFullScreenContent() {
                Log.d(TAG, "rewarded shown: " + reason);
            }

            @Override public void onAdDismissedFullScreenContent() {
                finishRewarded(reason, rewardedEarned, true);
            }

            @Override public void onAdFailedToShowFullScreenContent(AdError error) {
                Log.w(TAG, "rewarded show failed: " + error.getCode() + " " + error.getMessage());
                finishRewarded(reason, false, false);
            }
        });
        ad.show(activity, new com.google.android.gms.ads.OnUserEarnedRewardListener() {
            @Override public void onUserEarnedReward(RewardItem item) {
                rewardedEarned = true;
                Log.d(TAG, "rewarded earned: " + (item == null ? "" : item.getAmount() + " " + item.getType()));
            }
        });
    }

    private void finishRewarded(final String reason, final boolean earned, final boolean shown) {
        if (!rewardedShowing) return;
        rewardedShowing = false;
        if (rewardedWatchdog != null) {
            main.removeCallbacks(rewardedWatchdog);
            rewardedWatchdog = null;
        }
        rewarded = null;
        rewardedReady = false;
        rewardedLoading = false;
        notifyRewarded(reason, earned, shown);
        preloadRewarded();
    }

    private void notifyRewarded(final String reason, final boolean earned, final boolean shown) {
        if (web == null) return;
        String js = "(function(){try{if(typeof window.__sonhaeRewardedResult==='function')window.__sonhaeRewardedResult("
                + jsString(reason) + "," + (earned ? "true" : "false") + "," + (shown ? "true" : "false") + ");}catch(e){}})();";
        web.evaluateJavascript(js, null);
    }

    // ---- Banner (비활성화) -------------------------------------------------

    // 2026-12-22 결정: 상·하단 배너 광고를 완전히 끄고 전면 광고(채점·사주·타로)만 유지한다.
    // 배너 자리(bannerHost)는 항상 GONE이며 AdView를 생성하지 않는다.

    // ---- In-App Review ----------------------------------------------------

    private void requestReviewOnUi() {
        if (released) return;
        try {
            final ReviewManager manager = ReviewManagerFactory.create(activity);
            manager.requestReviewFlow().addOnCompleteListener(task -> {
                if (!task.isSuccessful()) {
                    Log.w(TAG, "review flow unavailable", task.getException());
                    return;
                }
                ReviewInfo info = task.getResult();
                manager.launchReviewFlow(activity, info)
                        .addOnCompleteListener(t -> Log.d(TAG, "review flow finished: " + t.isSuccessful()));
            });
        } catch (Throwable t) {
            Log.w(TAG, "requestReview failed", t);
        }
    }

    // ---- Lifecycle --------------------------------------------------------

    void release() {
        released = true;
        main.removeCallbacksAndMessages(null);
        interstitialWatchdog = null;
        interstitialRetryTask = null;
        rewardedRetryTask = null;
        if (bannerHost != null) {
            bannerHost.removeAllViews();
            bannerHost.setVisibility(View.GONE);
        }
        interstitial = null;
        interstitialReady = false;
        interstitialShowing = false;
        rewardedWatchdog = null;
        rewarded = null;
        rewardedReady = false;
        rewardedLoading = false;
        rewardedShowing = false;
        rewardedEarned = false;
    }

    // ---- Helpers ----------------------------------------------------------

    private static String safeReason(String reason) {
        if (reason == null) return "";
        String r = reason.trim();
        if (r.length() > 32) return "";
        for (int i = 0; i < r.length(); i++) {
            char c = r.charAt(i);
            if (!((c >= 'a' && c <= 'z') || c == '_')) return "";
        }
        return r;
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
