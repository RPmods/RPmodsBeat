"""Serve the experimental web game locally, with optional trusted-LAN solo testing."""
import argparse
import http.server
import os
from pathlib import Path
import re
import shutil
import socket
import threading
import webbrowser

ROOT=Path(__file__).resolve().parents[2]
ALLOWED={".html",".htm",".css",".js",".mjs",".json",".png",".jpg",".jpeg",".webp",".gif",".svg",".ico",".mp3",".mp4",".webm",".ogg",".wav",".aac",".m4a",".flac",".woff",".woff2",".ttf",".wasm",".txt",".vtt",".bin",".avif"}
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        self.remaining=None
        super().__init__(*args,directory=str(ROOT),**kwargs)
    def list_directory(self,path):
        self.send_error(403,"Directory listing disabled")
        return None
    def send_head(self):
        self.remaining=None
        target=Path(self.translate_path(self.path)).resolve()
        if target.is_dir():target=target/"index.html"
        try:parts=target.relative_to(ROOT).parts
        except ValueError:
            self.send_error(403);return None
        if any(p.startswith(".") or p in ("backend","node_modules","firebase-config.js") for p in parts) or target.suffix.lower() not in ALLOWED:
            self.send_error(403);return None
        try:f=target.open("rb")
        except OSError:
            self.send_error(404);return None
        total=target.stat().st_size
        first,last=0,total-1
        header=self.headers.get("Range")
        if header:
            m=re.fullmatch(r"bytes=(\d*)-(\d*)",header)
            if not m or not any(m.groups()) or total==0:
                f.close();self.send_error(416);return None
            if not m[1]:
                first=max(0,total-int(m[2]))
            else:
                first=int(m[1]);last=min(last,int(m[2])) if m[2] else last
            if first>last or first>=total:
                f.close();self.send_response(416);self.send_header("Content-Range",f"bytes */{total}");self.end_headers();return None
            self.send_response(206)
            self.send_header("Content-Range",f"bytes {first}-{last}/{total}")
        else:self.send_response(200)
        self.send_header("Content-Type",self.guess_type(str(target)))
        self.send_header("Accept-Ranges","bytes")
        self.send_header("Content-Length",str(last-first+1))
        self.send_header("Cache-Control","no-cache" if target.suffix in {".html",".js",".css",".json"} else "private, max-age=3600")
        self.send_header("X-Content-Type-Options","nosniff")
        self.end_headers()
        f.seek(first);self.remaining=last-first+1
        return f
    def copyfile(self,source,outputfile):
        remaining=self.remaining
        if remaining is None:return shutil.copyfileobj(source,outputfile)
        while remaining>0:
            chunk=source.read(min(65536,remaining))
            if not chunk:break
            try:outputfile.write(chunk)
            except (BrokenPipeError,ConnectionResetError):break
            remaining-=len(chunk)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--lan",action="store_true",help="Solo game on trusted local Wi-Fi")
    ap.add_argument("--spark",action="store_true",help="Local Auth/RTDB emulators must already be running")
    ap.add_argument("--port",type=int,default=8000)
    ap.add_argument("--no-browser",action="store_true")
    a=ap.parse_args()
    if a.lan and a.spark:ap.error("Spark emulator is restricted to loopback")
    host="0.0.0.0" if a.lan else "127.0.0.1"
    with http.server.ThreadingHTTPServer((host,a.port),Handler) as server:
        port=server.server_port
        url=f"http://127.0.0.1:{port}/"+("dev/alpha035/spark-lab.html?rpb-emulator=1" if a.spark else "alpha035.html")
        print("RPmods Beat Alpha 0.35 - prueba local",flush=True)
        print("PC:",url,flush=True)
        if a.lan:
            print("Telefono: misma red Wi-Fi privada; solo gameplay local. Usa la IPv4 de tu PC.",flush=True)
            for addr in sorted(set(socket.gethostbyname_ex(socket.gethostname())[2])):
                if not addr.startswith("127."):print(f"http://{addr}:{port}/alpha035.html",flush=True)
            print("No abras el puerto al Internet. Cierra el servidor al terminar.",flush=True)
        if not a.no_browser:threading.Thread(target=webbrowser.open,args=(url,),daemon=True).start()
        print("Ctrl+C para detener.",flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
if __name__=="__main__":main()
