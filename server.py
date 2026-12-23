#!/usr/bin/env python3
"""Serve the story, and let the editor save to disk.

    python3 server.py              http://localhost:8000
    python3 server.py --port 9000
    python3 server.py --lan        also reachable from a phone on your Wi-Fi

Only this computer can save. Other devices can read and play.
Needs Python 3.8 or newer, and nothing else.
"""

import argparse
import json
import os
import re
import socket
import tempfile
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
STORY = ROOT / "data" / "story.json"
IMAGES = ROOT / "images"
MAX_STORY = 20 * 1024 * 1024
MAX_IMAGE = 15 * 1024 * 1024


def image_type(data):
    """The file extension an image's first bytes call for, or None."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return ".gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[4:12] in (b"ftypavif", b"ftypavis"):
        return ".avif"
    return None


def write_atomically(path, data):
    """Write beside the file, then swap, so a crash can't leave half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        with os.fdopen(handle, "wb") as file:
            file.write(data)
        os.chmod(temporary, 0o644)
        os.replace(temporary, path)
    except BaseException:
        os.unlink(temporary)
        raise


def save_image(name, data):
    extension = image_type(data)
    if not extension:
        raise ValueError("That isn't a PNG, JPEG, GIF, WebP or AVIF image.")
    stem = re.sub(r"[^a-z0-9_-]+", "-", Path(name).stem.lower()).strip("-") or "image"
    path, count = IMAGES / f"{stem}{extension}", 2
    while path.exists():
        path, count = IMAGES / f"{stem}-{count}{extension}", count + 1
    write_atomically(path, data)
    return f"images/{path.name}"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        if not str(args[1] if len(args) > 1 else "").startswith(("2", "3")):
            super().log_message(format, *args)

    # -- the editor's requests ------------------------------------------------

    def may_edit(self):
        """This computer only, and only from our own page.

        A page on another site can't send the custom header without asking
        first, and we never say yes. Checking Host stops DNS rebinding.
        """
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        return (
            self.client_address[0] in ("127.0.0.1", "::1")
            and host in ("localhost", "127.0.0.1", "[::1]")
            and self.headers.get("X-Story-Editor") == "1"
        )

    def body(self, limit):
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= limit:
            raise ValueError(f"That's too big. The most is {limit // 1024 // 1024} MB." if length else "Nothing was sent.")
        return self.rfile.read(length)

    def reply(self, status, payload):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if urlparse(self.path).path == "/api/status":
            return self.reply(200, {"canSave": self.may_edit()})
        return super().do_GET()

    def do_POST(self):
        url = urlparse(self.path)
        if not self.may_edit():
            self.close_connection = True
            return self.reply(403, {"error": "Only the editor on this computer can save."})
        try:
            if url.path == "/api/story":
                story = json.loads(self.body(MAX_STORY))
                if not isinstance(story, dict) or not isinstance(story.get("scenes"), dict) or not story["scenes"]:
                    raise ValueError("That isn't a story.")
                write_atomically(STORY, (json.dumps(story, ensure_ascii=False, indent=2) + "\n").encode())
                return self.reply(200, {"saved": True})
            if url.path == "/api/images":
                name = parse_qs(url.query).get("name", ["image"])[0]
                return self.reply(200, {"path": save_image(name, self.body(MAX_IMAGE))})
            if url.path == "/api/images/fetch":
                return self.reply(200, {"path": self.fetch_image(json.loads(self.body(65536)))})
        except (ValueError, OSError) as error:
            self.close_connection = True
            return self.reply(400, {"error": str(error)})
        return self.reply(404, {"error": "Not found."})

    @staticmethod
    def fetch_image(request):
        address = str(request.get("url", ""))
        if urlparse(address).scheme not in ("http", "https"):
            raise ValueError("The address has to start with http:// or https://.")
        with urllib.request.urlopen(urllib.request.Request(address, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as response:
            data = response.read(MAX_IMAGE + 1)
        if len(data) > MAX_IMAGE:
            raise ValueError("That image is too big. The most is 15 MB.")
        return save_image(request.get("name") or urlparse(address).path or "image", data)


Handler.extensions_map = {
    **SimpleHTTPRequestHandler.extensions_map,
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
    ".avif": "image/avif",
    ".webp": "image/webp",
}


def lan_address():
    """This computer's address on the local network. Nothing is sent."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
        try:
            probe.connect(("10.255.255.255", 1))
            return probe.getsockname()[0]
        except OSError:
            return None


def main():
    parser = argparse.ArgumentParser(description="Serve the story and its editor.")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--lan", action="store_true", help="let other devices on your network play")
    options = parser.parse_args()

    with ThreadingHTTPServer(("0.0.0.0" if options.lan else "127.0.0.1", options.port), Handler) as server:
        print(f"Play    http://localhost:{options.port}")
        print(f"Edit    http://localhost:{options.port}/editor.html")
        if options.lan and lan_address():
            print(f"Phone   http://{lan_address()}:{options.port}")
        print("Ctrl+C to stop.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print()


if __name__ == "__main__":
    main()
