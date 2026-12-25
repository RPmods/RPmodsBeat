"""Open a real local song and its pause menu on a clean Android 15 emulator."""
import re
import subprocess
import time
from xml.etree import ElementTree

def shell(*args):
    return subprocess.check_output(["adb", "shell", *args], timeout=25)

def select(text, click=True):
    for _ in range(6):
        time.sleep(1)
        shell("uiautomator", "dump", "/sdcard/window.xml")
        tree = ElementTree.fromstring(shell("cat", "/sdcard/window.xml"))
        for node in tree.iter("node"):
            label = node.get("text", "") + node.get("content-desc", "")
            if text.lower() not in label.lower():
                continue
            if click:
                x,y,r,b = map(int,re.findall(r"\d+",node.get("bounds")))
                shell("input", "tap", str((x+r)//2), str((y+b)//2))
            return
    raise AssertionError("Android screen did not show " + text)

def screenshot(name):
    with open("/tmp/beat-check/"+name+".png","wb") as f:
        subprocess.run(["adb","exec-out","screencap","-p"],stdout=f,check=True)

time.sleep(1)
screenshot("library")
shell("input", "keyevent", "4")
select("Trayectoria")
select("Últimas actuaciones",False)
screenshot("history")
shell("input", "keyevent", "4")
select("Mis premios")
select("Cofre Resonance",False)
screenshot("vault")
shell("input", "keyevent", "4")
select("Artistas y escenario")
select("Movimiento y auras",False)
screenshot("artists")
select("Elegir canción")
select("scream")
select("Fácil")
select("sostenidas",False)
select("Experto")
screenshot("track")
select("Empezar")
time.sleep(17)
screenshot("stage")
shell("input", "keyevent", "4")
select("Continuar", False)
screenshot("pause")
select("Continuar")
