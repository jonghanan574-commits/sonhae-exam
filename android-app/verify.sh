#!/bin/bash
# Validate the signed artifacts without touching the network.
set -euo pipefail
cd "$(dirname "$0")"
TC="${SONHAE_TOOLCHAIN:-/workspace/tmp/sonhae-toolchain}"
JDK="${SONHAE_JAVA_HOME:-/workspace/tmp/mmsfix/jdk-21.0.13.1+2}"
export JAVA_HOME="${SONHAE_JAVA_HOME:-/workspace/tmp/mmsfix/jdk-21.0.13.1+2}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$TC/android-sdk/build-tools/36.0.0"
BUNDLETOOL="$TC/dl/bundletool-all-1.18.3.jar"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
OUT="${SONHAE_OUT_DIR:-/workspace/downloads/sonhae_play_store}"
VERSION="${SONHAE_VERSION:-1.1.2}"
AAB="$OUT/sonhae-exam-$VERSION.aab"
APK="$OUT/sonhae-exam-$VERSION.apk"

echo "== files =="
ls -l "$AAB" "$APK"
sha256sum "$AAB" "$APK"

echo "== jarsigner verify (AAB) =="
"$JDK/bin/jarsigner" -verify -verbose -certs "$AAB" > "$TMP/verify.txt"; grep -m1 -E 'jar verified|jar is unsigned' "$TMP/verify.txt"; grep -m2 -E 'CN=' "$TMP/verify.txt"; N=$(grep -c 'unsigned' "$TMP/verify.txt" || true); echo "unsigned entries: $N"

echo "== apksigner verify (APK) =="
"$BT/apksigner" verify --verbose --print-certs "$APK" > "$TMP/apksigner.txt"; awk 'NR<=16' "$TMP/apksigner.txt"

echo "== bundletool validate =="
"$JDK/bin/java" -jar "$BUNDLETOOL" validate --bundle="$AAB"

echo "== aapt2 badging (APK) =="
"$BT/aapt2" dump badging "$APK" > "$TMP/badging.txt"; grep -E "^(package|sdkVersion|targetSdkVersion|application-label|application-icon|launchable-activity|uses-permission|feature)" "$TMP/badging.txt" | awk 'NR<=40'

echo "== manifest APPLICATION_ID (APK) =="
"$BT/aapt2" dump xmltree "$APK" --file AndroidManifest.xml > "$TMP/manifest.txt"; grep -m1 -A2 -E 'ads.APPLICATION_ID' "$TMP/manifest.txt"

echo "== DEX bridge check =="
python3 - "$APK" "$AAB" <<'PY'
import sys, zipfile
apk, aab = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk) as z:
    dex_names = sorted(n for n in z.namelist() if n.startswith('classes') and n.endswith('.dex'))
    dex_bytes = {n: z.read(n) for n in dex_names}
with zipfile.ZipFile(aab) as z:
    aab_names = sorted(n for n in z.namelist() if n.startswith('base/dex/') and n.endswith('.dex'))
    aab_bytes = [z.read(n) for n in aab_names]
print('APK dex files:', dex_names, '| AAB dex files:', aab_names)
print('DEX identical in APK/AAB:', sorted(dex_bytes.values()) == sorted(aab_bytes))
blob = b'\n'.join(dex_bytes.values())
for needle in [b'Lcom/ilhajob/sonhae/AndroidAdBridge;', b'Lcom/ilhajob/sonhae/MainActivity;',
               b'showInterstitial', b'showRewarded', b'showBanner', b'hideBanner', b'requestReview', b'__sonhaeAdClosed',
               b'__sonhaeRewardedResult', b'sonhaeBack', b'SonhaeAndroid/1.1.2', b'sonhae-exam.pages.dev', b'Lcom/ilhajob/sonhae/OcrBridge;', b'AndroidOcr', b'__sonhaeOcrResult', b'KoreanTextRecognizerOptions', b'TextRecognition', b'Lcom/google/mlkit/vision/text/TextRecognizer;',
               b'onShowFileChooser', b'Landroidx/core/content/FileProvider;',
               b'android.media.action.IMAGE_CAPTURE', b'photo_explain',
               b'ca-app-pub-8027085294061970/8111625272',
               b'Lcom/google/android/gms/ads/rewarded/RewardedAd;',
               b'Lcom/google/android/gms/ads/MobileAds;',
               b'Lcom/google/android/gms/ads/interstitial/InterstitialAd;',
               b'Lcom/google/android/gms/ads/AdView;',
               b'Lcom/google/android/play/core/review/ReviewManagerFactory;']:
    print(('FOUND   ' if needle in blob else 'MISSING ') + needle.decode())
PY

echo "== merged manifest components (APK) =="
grep -E 'E: (activity|activity-alias|provider|service|receiver|meta-data)|APPLICATION_ID|AdActivity|MobileAdsInitProvider|ads.APPLICATION_ID|android:exported|MAIN|LAUNCHER' "$TMP/manifest.txt" | awk 'NR<=60'
