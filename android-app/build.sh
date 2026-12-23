#!/bin/bash
# Build the signed Play App Bundle (.aab) and install-test APK (.apk) for 보험설계사 쪽집게.
# Keystore + password live outside the git repo (/workspace/sonhae-exam-signing by default).
set -euo pipefail
cd "$(dirname "$0")"

TC="${SONHAE_TOOLCHAIN:-/workspace/tmp/sonhae-toolchain}"
export JAVA_HOME="${SONHAE_JAVA_HOME:-/workspace/tmp/mmsfix/jdk-21.0.13.1+2}"
export ANDROID_HOME="${ANDROID_HOME:-$TC/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-/workspace/tmp/sonhae-gradle-home}"
export PATH="$JAVA_HOME/bin:$PATH"

SIGN_DIR="${SONHAE_SIGNING_DIR:-/workspace/sonhae-exam-signing}"
export SONHAE_KEYSTORE="${SONHAE_KEYSTORE:-$SIGN_DIR/sonhae-release.jks}"
export SONHAE_KEY_ALIAS="${SONHAE_KEY_ALIAS:-sonhae}"
PW_FILE="${SONHAE_STORE_PASSWORD_FILE:-$SIGN_DIR/store-password.txt}"
if [ ! -f "$PW_FILE" ]; then echo "missing signing password file: $PW_FILE" >&2; exit 1; fi
export SONHAE_STORE_PASSWORD="$(cat "$PW_FILE")"
export SONHAE_KEY_PASSWORD="$SONHAE_STORE_PASSWORD"

GRADLE="$TC/gradle-8.11.1/bin/gradle"
if [ ! -x "$GRADLE" ]; then echo "missing gradle: $GRADLE" >&2; exit 1; fi

"$GRADLE" --no-daemon --console=plain :app:bundleRelease :app:assembleRelease "$@"

VERSION="${SONHAE_VERSION:-1.1.1}"
OUT="${SONHAE_OUT_DIR:-/workspace/downloads/sonhae_play_store}"
mkdir -p "$OUT"
cp -f app/build/outputs/bundle/release/app-release.aab "$OUT/sonhae-exam-$VERSION.aab"
cp -f app/build/outputs/apk/release/app-release.apk "$OUT/sonhae-exam-$VERSION.apk"
echo "Bundle: $OUT/sonhae-exam-$VERSION.aab"
echo "APK:    $OUT/sonhae-exam-$VERSION.apk"
