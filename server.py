#!/usr/bin/env python3
r"""
Local static server for NEKO·Live2D Studio.
Serves files from the current project directory with proper MIME types and /api/layers discovery.
Zero third-party dependencies required (Python 3 standard library only).
"""

import http.server
import json
import mimetypes
import socket
import sys
import urllib.parse
import webbrowser
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
DEFAULT_PORT = 8765

# Ensure modern web MIME types are registered on Windows
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("image/jpeg", ".jpg")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("text/css", ".css")


class WorkbenchHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/layers":
            self._handle_layers_api()
            return
        super().do_GET()

    def _handle_layers_api(self):
        layers_dir = ROOT_DIR / "layers"
        files = []
        if layers_dir.is_dir():
            for p in sorted(layers_dir.iterdir()):
                if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
                    files.append({
                        "filename": p.name,
                        "url": f"./layers/{urllib.parse.quote(p.name)}",
                        "size": p.stat().st_size,
                    })

        payload = json.dumps({"source": "layers", "files": files}, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format, *args):
        sys.stdout.write(f"[Live2D Server] {self.address_string()} - {format % args}\n")
        sys.stdout.flush()


def find_available_port(start_port: int) -> int:
    for port in range(start_port, start_port + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return start_port


def main():
    port = DEFAULT_PORT
    open_browser = False
    for arg in sys.argv[1:]:
        if arg == "--open":
            open_browser = True
        elif arg.isdigit():
            port = int(arg)

    port = find_available_port(port)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), WorkbenchHandler)
    url = f"http://127.0.0.1:{port}/"
    print("=" * 60)
    print("  NEKO·Live2D Studio — 本地服务已启动")
    print(f"  访问地址: {url}")
    print(f"  工作目录: {ROOT_DIR}")
    print("  按 Ctrl+C 停止服务")
    print("=" * 60, flush=True)

    if open_browser:
        webbrowser.open(url)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[Live2D Server] 正在关闭服务...")
        server.server_close()


if __name__ == "__main__":
    main()
