#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME}"
platform="$sdk/platforms/android-35/android.jar"
export PATH="$sdk/build-tools/35.0.0:$PATH"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir "$out/classes"
aapt2 compile --dir res -o "$out/res.zip"
aapt2 link -o "$out/base.apk" -I "$platform" --manifest AndroidManifest.xml --java "$out" "$out/res.zip"
javac -source 8 -target 8 -bootclasspath "$platform" -d "$out/classes" BeatActivity.java "$out/io/github/rpmods/beat/R.java"
d8 --min-api 26 --lib "$platform" --output "$out" "$out/classes/io/github/rpmods/beat/"*.class
(cd "$out" && zip -q base.apk classes.dex)
zipalign -f 4 "$out/base.apk" "$out/aligned.apk"
keytool -genkeypair -keystore "$out/test.jks" -storepass android -keypass android -alias test -keyalg RSA -keysize 2048 -validity 365 -dname "CN=RPmods Beat Test"
apk=RPmodsBeat-preview.apk
apksigner sign --ks "$out/test.jks" --ks-pass pass:android --out "$apk" "$out/aligned.apk"
apksigner verify --verbose "$apk"
aapt dump badging "$apk" | grep '^launchable-activity:'
sha256sum "$apk"
