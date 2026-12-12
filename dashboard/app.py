import json
import os
import re
import sys
import threading
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

import stats
from quizengine import Engine
from store import AppError, Store

HOST = "127.0.0.1"
DEFAULT_PORT = 8765
HERE = Path(__file__).resolve().parent
MAX_BODY = 2 * 1024 * 1024
TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".txt": "text/plain; charset=utf-8",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".webmanifest": "application/manifest+json",
}
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'")


def ui_root():
    return Path(os.environ.get("DASH_UI_DIR") or HERE / "web" / "out").resolve()


def build_routes(store, engine):
    def body_str(body, key, required=True):
        value = body.get(key)
        if value is None and not required:
            return None
        if not isinstance(value, str) or not value:
            raise AppError(f"'{key}' is required")
        return value

    def sessions_list(m, q, body):
        rows = sorted(store.sessions(), key=lambda s: s.get("start") or "", reverse=True)
        return {"sessions": rows}

    def attempts_list(m, q, body):
        banks, _ = store.banks()
        rows = sorted(store.attempts(), key=lambda a: a.get("finished") or "", reverse=True)
        out = []
        for a in rows:
            row = {k: v for k, v in a.items() if k != "per_question"}
            row["title"] = banks[a["topic"]]["title"] if a.get("topic") in banks else a.get("topic")
            row["questions"] = len(a.get("per_question") or [])
            out.append(row)
        return {"attempts": out}

    def topic_param(q):
        topic = (q.get("topic") or [""])[0]
        if not topic:
            raise AppError("'topic' is required")
        return topic

    return [
        ("GET", r"/api/overview", lambda m, q, b: stats.overview(store, engine)),
        ("GET", r"/api/topics", lambda m, q, b: {"tracks": stats.topic_index(store)}),
        ("GET", r"/api/track/([a-z-]+)", lambda m, q, b: stats.track_detail(store, engine, m.group(1))),
        ("GET", r"/api/analytics", lambda m, q, b: stats.analytics(store, engine)),
        ("GET", r"/api/health", lambda m, q, b: stats.health(store)),
        ("GET", r"/api/practice", lambda m, q, b: store.practice_log()),
        ("GET", r"/api/settings", lambda m, q, b: store.settings()),
        ("PUT", r"/api/settings", lambda m, q, b: store.save_settings(b)),
        ("GET", r"/api/timer", lambda m, q, b: store.timer()),
        ("POST", r"/api/timer/start",
         lambda m, q, b: store.timer_start(b.get("track"), b.get("topic"), b.get("note", ""))),
        ("POST", r"/api/timer/pause", lambda m, q, b: store.timer_pause()),
        ("POST", r"/api/timer/resume", lambda m, q, b: store.timer_resume()),
        ("POST", r"/api/timer/stop",
         lambda m, q, b: store.timer_stop(b.get("note"), bool(b.get("discard")))),
        ("GET", r"/api/sessions", sessions_list),
        ("POST", r"/api/sessions", lambda m, q, b: store.add_session(b)),
        ("PUT", r"/api/sessions/([0-9a-f]+)", lambda m, q, b: store.update_session(m.group(1), b)),
        ("DELETE", r"/api/sessions/([0-9a-f]+)",
         lambda m, q, b: store.delete_session(m.group(1)) or {"deleted": True}),
        ("GET", r"/api/attempts", attempts_list),
        ("GET", r"/api/attempts/([0-9a-f]+)", lambda m, q, b: engine.result(m.group(1))),
        ("GET", r"/api/quiz/info", lambda m, q, b: engine.info(topic_param(q))),
        ("POST", r"/api/quiz/start", lambda m, q, b: engine.start(body_str(b, "topic"))),
        ("POST", r"/api/quiz/submit",
         lambda m, q, b: engine.submit(body_str(b, "attempt_id"), body_str(b, "token"),
                                       b.get("answers"), b.get("times"))),
        ("POST", r"/api/quiz/rubric",
         lambda m, q, b: engine.rubric(body_str(b, "attempt_id"), body_str(b, "token"), b.get("ticks"))),
        ("POST", r"/api/quiz/violation",
         lambda m, q, b: engine.violation(body_str(b, "attempt_id"), body_str(b, "token"), b.get("reason"))),
    ]


def make_handler(store, engine):
    routes = [(method, re.compile(pattern + r"/?"), fn) for method, pattern, fn in build_routes(store, engine)]

    class Handler(BaseHTTPRequestHandler):
        server_version = "LearningDashboard/1.0"
        protocol_version = "HTTP/1.1"
        port = 0

        def log_message(self, format, *args):
            if os.environ.get("DASH_VERBOSE") == "1":
                super().log_message(format, *args)

        def _send(self, status, payload, content_type="application/json; charset=utf-8"):
            data = payload if isinstance(payload, bytes) else json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Security-Policy", CSP)
            if status >= 400:
                self.send_header("Connection", "close")
                self.close_connection = True
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def _error(self, status, code, message, **extra):
            self._send(status, {"error": code, "message": message, **extra})

        def _guard(self):
            allowed_hosts = {f"127.0.0.1:{self.port}", f"localhost:{self.port}"}
            allowed_origins = {"http://" + h for h in allowed_hosts}
            dev_origin = os.environ.get("DASH_DEV_ORIGIN")
            if dev_origin:
                allowed_origins.add(dev_origin.rstrip("/"))
            if self.headers.get("Host", "") not in allowed_hosts:
                self._error(403, "forbidden", "unexpected Host header")
                return False
            origin = self.headers.get("Origin")
            if self.command not in ("GET", "HEAD") and origin and origin not in allowed_origins:
                self._error(403, "forbidden", "cross-origin requests are not accepted")
                return False
            return True

        def _body(self):
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                raise AppError("bad Content-Length")
            if length > MAX_BODY:
                raise AppError("request body too large", 413, "too_large")
            if not length:
                return {}
            try:
                body = json.loads(self.rfile.read(length).decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                raise AppError("request body is not valid JSON")
            if not isinstance(body, dict):
                raise AppError("request body must be a JSON object")
            return body

        def _api(self, path, query):
            known_path = False
            for method, pattern, fn in routes:
                match = pattern.fullmatch(path)
                if not match:
                    continue
                known_path = True
                if method != self.command:
                    continue
                try:
                    body = self._body() if self.command in ("POST", "PUT") else {}
                    self._send(200, fn(match, query, body))
                except AppError as exc:
                    self._error(exc.status, exc.code, exc.message, **exc.extra)
                except Exception as exc:
                    traceback.print_exc()
                    self._error(500, "server_error", f"{type(exc).__name__}: {exc}")
                return
            if known_path:
                self._error(405, "method_not_allowed", "method not allowed")
            else:
                self._error(404, "not_found", "no such endpoint")

        def _static(self, path):
            root = ui_root()
            if not (root / "index.html").is_file():
                return self._send(503, b"The dashboard UI is not built. Run: cd dashboard/web && npm run build",
                                  "text/plain; charset=utf-8")
            target = (root / path.lstrip("/")).resolve()
            if not target.is_relative_to(root):
                return self._error(404, "not_found", "not found")
            if not target.exists() and target.name.startswith("__next.") and target.suffix == ".txt":
                parts = target.stem.removeprefix("__next.").split(".")
                if len(parts) > 1:
                    segment = target.parent / ("__next." + parts[0]) / "/".join(parts[1:])
                    target = segment.with_name(segment.name + ".txt").resolve()
                    if not target.is_relative_to(root):
                        return self._error(404, "not_found", "not found")
            if target.is_dir():
                target = target / "index.html"
            elif not target.is_file() and not target.suffix:
                html = target.with_suffix(".html")
                target = html if html.is_file() else target / "index.html"
            if not target.is_file():
                page = root / "404.html"
                if page.is_file():
                    return self._send(404, page.read_bytes(), TYPES[".html"])
                return self._error(404, "not_found", "not found")
            self._send(200, target.read_bytes(), TYPES.get(target.suffix.lower(), "application/octet-stream"))

        def _dispatch(self):
            if not self._guard():
                return
            parts = urlsplit(self.path)
            path = unquote(parts.path)
            if path.startswith("/api/"):
                return self._api(path, parse_qs(parts.query))
            if self.command in ("GET", "HEAD"):
                return self._static(path)
            self._error(405, "method_not_allowed", "method not allowed")

        do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = _dispatch

    return Handler


def start_sweeper(engine, stop, interval=20):
    def loop():
        while not stop.wait(interval):
            try:
                engine.sweep()
            except Exception:
                traceback.print_exc()

    thread = threading.Thread(target=loop, daemon=True)
    thread.start()
    return thread


def create_server(port=DEFAULT_PORT, store=None, engine=None):
    store = store or Store()
    engine = engine or Engine(store)
    handler = make_handler(store, engine)
    server = ThreadingHTTPServer((HOST, port), handler)
    server.daemon_threads = True
    handler.port = server.server_port
    return server, store, engine


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    port = int(os.environ.get("DASH_PORT") or DEFAULT_PORT)
    if "--port" in argv:
        port = int(argv[argv.index("--port") + 1])
    server, store, engine = create_server(port)
    stop = threading.Event()
    engine.sweep()
    start_sweeper(engine, stop)
    banks, warnings = store.banks()
    print(f"Learning dashboard: http://{HOST}:{port}")
    print(f"{len(banks)} topics loaded, {len(warnings)} bank warnings"
          + (" (demo banks on)" if store.demo else ""))
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        server.server_close()


if __name__ == "__main__":
    main()
