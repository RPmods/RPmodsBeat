#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME}"
platform="$sdk/platforms/android-35/android.jar"
export PATH="$sdk/build-tools/35.0.0:$PATH"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir "$out/classes"
mkdir "$out/assets"
node catalog.cjs "$out/assets"
aapt2 compile --dir res -o "$out/res.zip"
aapt2 link -A "$out/assets" -0 mp3 -o "$out/base.apk" -I "$platform" --manifest AndroidManifest.xml --java "$out" "$out/res.zip"
javac --release 8 -classpath "$platform" -d "$out/classes" BeatActivity.java Charts.java BeatEngine.java StageView.java Scoreboard.java Spark.java Updates.java ApkUpdate.java UpdateProvider.java "$out/io/github/rpmods/beat/player/R.java"
d8 --min-api 26 --lib "$platform" --output "$out" "$out/classes/io/github/rpmods/beat/player/"*.class
(cd "$out" && zip -q base.apk classes.dex)
zipalign -f 4 "$out/base.apk" "$out/aligned.apk"
if [[ -n "${RPB_KEYSTORE:-}" ]]; then
  apk=RPmodsBeat-Android-$(sed -n 's/.*versionCode="\([0-9]*\)".*/\1/p' AndroidManifest.xml).apk
  apksigner sign --ks "$RPB_KEYSTORE" --ks-pass env:RPB_STORE_PASSWORD --ks-key-alias "${RPB_KEY_ALIAS:?}" --key-pass env:RPB_KEY_PASSWORD --out "$apk" "$out/aligned.apk"
else
  keytool -genkeypair -keystore "$out/test.jks" -storepass android -keypass android -alias test -keyalg RSA -keysize 2048 -validity 365 -dname "CN=RPmods Beat Test"
  apk=RPmodsBeat-preview.apk
  apksigner sign --ks "$out/test.jks" --ks-pass pass:android --out "$apk" "$out/aligned.apk"
fi
apksigner verify --verbose "$apk"
aapt dump badging "$apk" | grep '^launchable-activity:'
sha256sum "$apk"
# No website or browser runtime in the Android package.
unzip -Z1 "$apk" > "$out/inventory"
if grep -E '^assets/.*\.(html|css|js|mjs)$' "$out/inventory"; then exit 1; fi
grep -qx 'assets/catalog.json' "$out/inventory"
test "$(grep -c '^assets/.*\.mp3$' "$out/inventory")" = 6
