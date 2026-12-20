#!/usr/bin/env bash
# Test the actual packaged client with no access to a player's account.
set -euo pipefail
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
export ANDROID_USER_HOME="$HOME/.android" ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "emulator" "platform-tools" "$image" >/dev/null
avdmanager create avd --name beat --package "$image" --path "$ANDROID_AVD_HOME/beat.avd" --device pixel_5 --force <<< no
test -f "$ANDROID_AVD_HOME/beat.avd/config.ini"
printf "avd.ini.encoding=UTF-8\npath=%s/beat.avd\ntarget=android-35\n" "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/beat.ini"
emulator -list-avds
sudo chown "$(whoami)" /dev/kvm
emulator -avd beat -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader -camera-back none > /tmp/beat-avd.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..120}; do
  kill -0 "$pid" || { tail /tmp/beat-avd.log; exit 1; }
  if [[ $(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true) == 1 ]]; then break; fi
  sleep 2
done
adb shell wm dismiss-keyguard
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell wm size 1080x2400
adb shell wm density 480
adb install android/RPmodsBeat-preview.apk
pkg=io.github.rpmods.beat.player
adb shell am start -W -n "$pkg/.BeatActivity"
mkdir -p /tmp/beat-check
sleep 7
adb exec-out screencap -p > /tmp/beat-check/home.png
for i in {1..4}; do
  adb shell uiautomator dump /sdcard/home.xml || true
  if adb shell grep -q "player:id/play" /sdcard/home.xml; then break; fi
  sleep 2
done
adb pull /sdcard/home.xml /tmp/home.xml
python3 - <<'PY'
from xml.etree import ElementTree as ET
import re, subprocess
tree=ET.parse('/tmp/home.xml')
nodes={el.get('resource-id').split('/')[-1]: el for el in tree.iter('node')}
assert 'update' in nodes and 'play' in nodes, list(nodes)
x,y,r,b=map(int,re.findall(r'\d+',nodes['play'].get('bounds')))
subprocess.run(['adb','shell','input','tap',str((x+r)//2),str((y+b)//2)],check=True)
PY
python3 android/controls.py
adb shell pidof "$pkg" || { adb logcat -b crash -d; exit 1; }
adb shell dumpsys meminfo "$pkg" | grep -E "WebViews: +0"

# Execute the release parser on Android's own org.json, outside the game package.
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
classes=$(mktemp -d)
javac --release 8 -classpath "$sdk" -d "$classes" android/Updates.java android/ApkUpdate.java android/UpdateCheckTest.java android/BeatEngine.java android/Charts.java android/EventRewardTest.java
"$ANDROID_HOME/build-tools/35.0.0/d8" --lib "$sdk" --min-api 26 --output "$classes/test.jar" "$classes"/io/github/rpmods/beat/player/*.class
adb push "$classes/test.jar" /data/local/tmp/beat-test.jar
adb shell chmod 444 /data/local/tmp/beat-test.jar
adb shell 'CLASSPATH=/data/local/tmp/beat-test.jar app_process /system/bin io.github.rpmods.beat.player.UpdateCheckTest'

# Validate both event maps and economy using the exact catalog from the built APK.
unzip -p android/RPmodsBeat-preview.apk assets/catalog.json > "$classes/catalog.json"
adb push "$classes/catalog.json" /data/local/tmp/beat-catalog.json
adb shell 'CLASSPATH=/data/local/tmp/beat-test.jar app_process /system/bin io.github.rpmods.beat.player.EventRewardTest /data/local/tmp/beat-catalog.json'
