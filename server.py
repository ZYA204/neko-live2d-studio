#!/usr/bin/env python3
r"""
Local static server for NEKO Live2D Parameter & Face-Tracking Workbench.
Serves files from the current project directory with proper MIME types and /api/layers discovery.
Zero third-party dependencies required (Python 3 standard library only).
"""

import http.server
import json
import mimetypes
import os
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
        # Allow clean local Canvas pixel access and prevent stale dev caching
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/layers":
            self._handle_layers_api()
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/save-demo":
            self._handle_save_demo(parsed.query)
            return
        self.send_error(404)

    def _handle_save_demo(self, query: str):
        qs = urllib.parse.parse_qs(query)
        raw_name = (qs.get("filename") or ["neko_live2d_demo_20s.mp4"])[0]
        safe_name = Path(raw_name).name
        if safe_name not in ("neko_live2d_demo_20s.mp4", "neko_live2d_demo_20s.webm"):
            safe_name = "neko_live2d_demo_20s.mp4"

        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > 200 * 1024 * 1024:
            self.send_error(400, "Invalid video payload size")
            return

        data = self.rfile.read(length)
        desktop_dir = get_desktop_dir()
        out_path = desktop_dir / safe_name
        out_path.write_bytes(data)
        print(f"[Live2D Server] 演示视频已直接保存到桌面: {out_path} ({len(data) / (1024 * 1024):.2f} MB)", flush=True)

        payload = json.dumps({"ok": True, "path": str(out_path), "size": len(data)}, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def _handle_layers_api(self):
        layers_dir = ROOT_DIR / "layers"
        photo_dir = ROOT_DIR / "photo"

        files = []
        source = "layers"
        if layers_dir.is_dir():
            for p in sorted(layers_dir.iterdir()):
                if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
                    files.append({
                        "filename": p.name,
                        "url": f"./layers/{urllib.parse.quote(p.name)}",
                        "size": p.stat().st_size,
                    })

        if not files and photo_dir.is_dir():
            source = "photo"
            for p in sorted(photo_dir.iterdir()):
                if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
                    files.append({
                        "filename": p.name,
                        "url": f"./photo/{urllib.parse.quote(p.name)}",
                        "size": p.stat().st_size,
                    })

        payload = json.dumps({"source": source, "files": files}, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format, *args):
        sys.stdout.write(f"[Live2D Server] {self.address_string()} - {format % args}\n")
        sys.stdout.flush()


def get_desktop_dir() -> Path:
    if os.name == "nt":
        try:
            import winreg
            with winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders",
            ) as key:
                raw, _ = winreg.QueryValueEx(key, "Desktop")
                expanded = Path(os.path.expandvars(raw))
                if expanded.is_dir():
                    return expanded
        except Exception:
            pass
    for candidate in (Path.home() / "Desktop", Path.home() / "OneDrive" / "Desktop"):
        if candidate.is_dir():
            return candidate
    return ROOT_DIR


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
    # Auto-build 14 pre-transparent RGBA layers on first launch if builder script is present
    builder_script = ROOT_DIR / "build_transparent_layers.py"
    if builder_script.exists() and not (ROOT_DIR / "layers" / "13_accessories.png").exists():
        try:
            sys.path.insert(0, str(ROOT_DIR))
            import build_transparent_layers
            build_transparent_layers.build_all()
        except Exception as exc:
            print(f"[Live2D Server] 自动转换 14 层透明图跳过 ({exc})")

    port = DEFAULT_PORT
    open_browser = False
    record_demo = False
    for arg in sys.argv[1:]:
        if arg == "--open":
            open_browser = True
        elif arg == "--record-demo":
            record_demo = True
            open_browser = True
        elif arg.isdigit():
            port = int(arg)

    port = find_available_port(port)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), WorkbenchHandler)
    url = f"http://127.0.0.1:{port}/?recordDemo=1" if record_demo else f"http://127.0.0.1:{port}/"
    print("=" * 60)
    print("  NEKO Live2D 调参台与面捕口播工作台 — 本地服务已启动")
    print(f"  访问地址: {url}")
    print(f"  工作目录: {ROOT_DIR}")
    if record_demo:
        print(f"  视频保存: {get_desktop_dir()}")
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
