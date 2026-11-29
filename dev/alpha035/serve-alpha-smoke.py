"""Exercise the exact preview server shipped with the test build."""
import importlib.util
from pathlib import Path
import threading
import urllib.request
import urllib.error
spec=importlib.util.spec_from_file_location("preview",Path(__file__).with_name("serve-alpha.py"))
preview=importlib.util.module_from_spec(spec);spec.loader.exec_module(preview)
with preview.http.server.ThreadingHTTPServer(("127.0.0.1",0),preview.Handler) as server:
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    base=f"http://127.0.0.1:{server.server_port}"
    def fetch(path,headers=None,method="GET"):
        return urllib.request.urlopen(urllib.request.Request(base+path,headers=headers or {},method=method),timeout=10)
    with fetch("/alpha035.html") as r:
        assert r.status==200 and b"RPmods" in r.read()
    with fetch("/alpha035-game.js",{"Range":"bytes=0-63"}) as r:
        assert r.status==206 and len(r.read())==64 and r.headers["Content-Range"].startswith("bytes 0-63/")
    with fetch("/alpha035-game.js",{"Range":"bytes=-8"}) as r:
        assert r.status==206 and len(r.read())==8
    with fetch("/alpha035-game.js",method="HEAD") as r:
        assert int(r.headers["Content-Length"])>64 and r.read()==b""
    for path in ["/.git/config","/dev/alpha035/backend/database.emulator.rules.json","/firebase-config.js","/../.git/config"]:
        try:
            fetch(path)
            raise AssertionError("Unexpected access: "+path)
        except urllib.error.HTTPError as e:assert e.code==403,(path,e.code)
    with fetch("/dev/alpha035/spark-lab.html") as r:assert r.status==200
    server.shutdown()
print("PASS release preview server, media byte ranges, HEAD and private path isolation")
