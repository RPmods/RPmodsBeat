"""Stage the mobile runtime only. Never copy the whole repository into an APK."""
from pathlib import Path
from shutil import copyfile
from sys import argv
import re

root = Path(__file__).resolve().parents[1]
dest = Path(argv[1]).resolve() / "game"
runtime = root / "dev/alpha035"
entry = root / "index.html"
deps = {s.split("?")[0] for s in re.findall(r'(?:href|src)="([^"]+)"', entry.read_text())
        if not s.startswith(("#", "http", "data:"))}
files = {entry, root / "alpha035.html", root / "firebase-config.js", runtime / "spark-lab.html"}
files.update(root / name for name in deps if "/" not in name)
files.update(p for p in runtime.iterdir() if p.suffix in {".js", ".mjs", ".css", ".svg"}
             and ".test." not in p.name)
for directory in [root / "assets", runtime / "assets", runtime / "vendor"]:
    files.update(p for p in directory.rglob("*") if p.is_file()
                 and p.suffix in {".js", ".json", ".jpg", ".png", ".webp", ".svg", ".mp3", ".txt"}
                 and (p.name == "base-hd.webp" or not p.name.endswith("-hd.webp")))
for src in sorted(files):
    path = dest / src.relative_to(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    copyfile(src, path)
for name in deps | {"alpha035-game.js", "dev/alpha035/mobile-stage.css", "dev/alpha035/spark-lab.js",
                    "assets/ui/live/surge-mobile.svg", "assets/tutorial/song.mp3"}:
    if not (dest / name).is_file():
        raise SystemExit(f"Missing Android runtime resource: {name}")
print(f"Android runtime: {len(files)} resources, {sum(p.stat().st_size for p in files)/1e6:.1f} MB")
