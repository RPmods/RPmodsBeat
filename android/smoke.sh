#!/usr/bin/env bash
# Test the actual packaged client with no access to a player's account.
set -euo pipefail
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "emulator" "platform-tools" "$image" >/dev/null
echo no | avdmanager create avd -n beat -k "$image" --force
sudo chown "$(whoami)" /dev/kvm
emulator -avd beat -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none > /tmp/beat-avd.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..120}; do
  kill -0 "$pid" || { tail /tmp/beat-avd.log; exit 1; }
  if [[ $(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true) == 1 ]]; then break; fi
  sleep 2
done
adb shell input keyevent 82
adb shell wm size 1080x2400
adb shell wm density 480
adb install android/RPmodsBeat-preview.apk
pkg=io.github.rpmods.beat.mobile
adb shell am start -W -n "$pkg/.BeatActivity"
mkdir -p /tmp/beat-check
sleep 4
adb exec-out screencap -p > /tmp/beat-check/home.png
adb shell uiautomator dump /sdcard/home.xml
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
sleep 14
adb exec-out screencap -p > /tmp/beat-check/game.png
adb shell pidof "$pkg" || { adb logcat -b crash -d; exit 1; }
adb shell dumpsys meminfo "$pkg" | grep -E 'WebViews: +[1-9]'
