import base64
import getpass
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import traceback
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

import stats
from auth import COOKIE, SESSION_DAYS, Auth
from profile import Profile
from quizengine import Engine
from motivation import Motivation
from rewards import Rewards
from store import AppError, Store, now_local
from work import Work

PUBLIC = {"/api/auth", "/api/login", "/api/logout", "/api/setup"}

HOST = "127.0.0.1"
DEFAULT_PORT = 8765
HERE = Path(__file__).resolve().parent
MAX_BODY = 16 * 1024 * 1024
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


def build_routes(store, engine, auth):
    work = store.work
    motivation = store.motivation
    rewards = store.rewards
    profile = Profile(store)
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

    def decode_file(data):
        try:
            return base64.b64decode(data or "", validate=True)
        except (ValueError, TypeError):
            raise AppError("data must be base64")

    def change_password(b):
        try:
            auth.login(body_str(b, "current"))
        except AppError:
            raise AppError("current password is wrong", 403, "forbidden")
        return auth.set_password(body_str(b, "password"))

    def repair_streak():
        return motivation.repair(stats.active_set(store), now_local().date(), store.settings()["week_days"])

    def rewards_state(*_):
        return rewards.state(stats.active_set(store))

    def set_plan(b):
        item = b.get("item")
        if item:
            work.item(item)
        plan = motivation.set_plan(item, b.get("time") or "", b.get("date"))
        if plan:
            plan["item"] = work._slim(work.item(plan["item"]))
        return plan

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
        ("GET", r"/api/work", lambda m, q, b: {"tracks": work.summary()}),
        ("GET", r"/api/work/next", lambda m, q, b: work.up_next()),
        ("GET", r"/api/work/item", lambda m, q, b: work.item((q.get("id") or [""])[0])),
        ("GET", r"/api/work/([a-z-]+)", lambda m, q, b: {"track": m.group(1), **work.meta(m.group(1)),
                                                        "items": work.track_items(m.group(1))}),
        ("POST", r"/api/work/start", lambda m, q, b: work.start(body_str(b, "id"))),
        ("POST", r"/api/work/done",
         lambda m, q, b: {"item": work.done(body_str(b, "id"), b.get("assisted"), b.get("passed", True) is not False,
                                            b.get("note"), b.get("minutes"))}),
        ("POST", r"/api/work/status", lambda m, q, b: {"item": work.set_status(body_str(b, "id"), body_str(b, "status"))}),
        ("GET", r"/api/profile", lambda m, q, b: profile.get()),
        ("PUT", r"/api/profile", lambda m, q, b: profile.update(b)),
        ("POST", r"/api/profile/links", lambda m, q, b: profile.add_link(b)),
        ("DELETE", r"/api/profile/links/([0-9a-f]+)", lambda m, q, b: profile.delete_link(m.group(1))),
        ("POST", r"/api/profile/companies", lambda m, q, b: profile.save_company(b)),
        ("PUT", r"/api/profile/companies/([0-9a-f]+)", lambda m, q, b: profile.save_company(b, m.group(1))),
        ("DELETE", r"/api/profile/companies/([0-9a-f]+)", lambda m, q, b: profile.delete_company(m.group(1))),
        ("POST", r"/api/profile/resumes",
         lambda m, q, b: profile.add_resume(body_str(b, "filename"), decode_file(b.get("data")), b.get("label") or "")),
        ("DELETE", r"/api/profile/resumes/([0-9a-f]+)", lambda m, q, b: profile.delete_resume(m.group(1))),
        ("PUT", r"/api/account", lambda m, q, b: {"user": auth.rename(body_str(b, "name"))}),
        ("POST", r"/api/account/password",
         lambda m, q, b: {"user": change_password(b)}),
        ("POST", r"/api/work/flags", lambda m, q, b: {"item": work.set_flags(body_str(b, "id"), b.get("leetcode"), b.get("note"))}),
        ("GET", r"/api/settings", lambda m, q, b: store.settings()),
        ("PUT", r"/api/settings", lambda m, q, b: store.save_settings(b)),
        ("GET", r"/api/timer", lambda m, q, b: store.timer()),
        ("POST", r"/api/timer/start",
         lambda m, q, b: store.timer_start(b.get("track"), b.get("topic"), b.get("note", ""), b.get("item"),
                                           b.get("minutes"))),
        ("POST", r"/api/timer/pause", lambda m, q, b: store.timer_pause()),
        ("POST", r"/api/timer/resume", lambda m, q, b: store.timer_resume()),
        ("POST", r"/api/timer/break", lambda m, q, b: store.timer_break()),
        ("POST", r"/api/timer/stop",
         lambda m, q, b: store.timer_stop(b.get("note"), bool(b.get("discard")), b.get("reflection") or "")),
        ("POST", r"/api/streak/repair", lambda m, q, b: {"streak": repair_streak()}),
        ("POST", r"/api/plan", lambda m, q, b: {"plan": set_plan(b)}),
        ("POST", r"/api/plan/week",
         lambda m, q, b: {"week_plan": motivation.set_week_plan(b.get("minutes", 0), b.get("note") or "")}),
        ("GET", r"/api/rewards", rewards_state),
        ("POST", r"/api/rewards/ack", lambda m, q, b: rewards.ack(b.get("badges"), b.get("level"))),
        ("POST", r"/api/rewards/shop", lambda m, q, b: rewards.save_reward(b)),
        ("PUT", r"/api/rewards/shop/([0-9a-f]+)", lambda m, q, b: rewards.save_reward(b, m.group(1))),
        ("DELETE", r"/api/rewards/shop/([0-9a-f]+)", lambda m, q, b: rewards.delete_reward(m.group(1))),
        ("POST", r"/api/rewards/shop/([0-9a-f]+)/redeem", lambda m, q, b: rewards.redeem(m.group(1))),
        ("DELETE", r"/api/rewards/redemptions/([0-9a-f]+)", lambda m, q, b: rewards.refund(m.group(1))),
        ("POST", r"/api/profile/avatar",
         lambda m, q, b: profile.set_avatar(body_str(b, "filename"), decode_file(b.get("data")))),
        ("DELETE", r"/api/profile/avatar", lambda m, q, b: profile.delete_avatar()),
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


def make_handler(store, engine, auth=None):
    auth = auth or Auth(store.db)
    routes = [(method, re.compile(pattern + r"/?"), fn) for method, pattern, fn in build_routes(store, engine, auth)]

    class Handler(BaseHTTPRequestHandler):
        server_version = "LearningDashboard/1.0"
        protocol_version = "HTTP/1.1"
        port = 0

        def log_message(self, format, *args):
            if os.environ.get("DASH_VERBOSE") == "1":
                super().log_message(format, *args)

        def _send(self, status, payload, content_type="application/json; charset=utf-8", cookie=None):
            data = payload if isinstance(payload, bytes) else json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            if cookie is not None:
                self.send_header("Set-Cookie", cookie)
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

        def _token(self):
            jar = SimpleCookie()
            try:
                jar.load(self.headers.get("Cookie", ""))
            except Exception:
                return None
            morsel = jar.get(COOKIE)
            return morsel.value if morsel else None

        def _cookie(self, token, clear=False):
            age = 0 if clear else SESSION_DAYS * 86400
            return f"{COOKIE}={token or ''}; Path=/; Max-Age={age}; HttpOnly; SameSite=Strict"

        def _auth_api(self, path, body):
            user = auth.user()
            if path == "/api/auth" and self.command == "GET":
                me = auth.check(self._token())
                return self._send(200, {"setup": user is None, "user": me})
            if path == "/api/setup" and self.command == "POST":
                if user is not None:
                    raise AppError("a password is already set", 409, "conflict")
                auth.set_password(body.get("password"), body.get("name"))
                token = auth.login(body.get("password"), self.headers.get("User-Agent", ""))
                return self._send(200, {"user": auth.check(token)}, cookie=self._cookie(token))
            if path == "/api/login" and self.command == "POST":
                if user is None:
                    raise AppError("no password set yet", 409, "setup_required")
                token = auth.login(body.get("password"), self.headers.get("User-Agent", ""))
                return self._send(200, {"user": auth.check(token)}, cookie=self._cookie(token))
            if path == "/api/logout" and self.command == "POST":
                auth.logout(self._token())
                return self._send(200, {"ok": True}, cookie=self._cookie("", clear=True))
            self._error(405, "method_not_allowed", "method not allowed")

        def _resume(self, rid):
            try:
                name, ctype, data = Profile(store).avatar() if rid is None else Profile(store).resume(rid)
            except AppError as exc:
                return self._error(exc.status, exc.code, exc.message)
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Content-Disposition", f'inline; filename="{name}"')
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'self'")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def _api(self, path, query):
            clean = path.rstrip("/") or path
            if clean in PUBLIC:
                try:
                    body = self._body() if self.command == "POST" else {}
                    return self._auth_api(clean, body)
                except AppError as exc:
                    return self._error(exc.status, exc.code, exc.message, **exc.extra)
            if auth.check(self._token()) is None:
                return self._error(401, "unauthorized", "sign in first", setup=auth.user() is None)
            m = re.fullmatch(r"/api/profile/resumes/([0-9a-f]+)/?", path)
            if m and self.command in ("GET", "HEAD"):
                return self._resume(m.group(1))
            if path.rstrip("/") == "/api/profile/avatar" and self.command in ("GET", "HEAD"):
                return self._resume(None)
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
    store.work = Work(store)
    store.motivation = Motivation(store)
    store.work.motivation = store.motivation
    store.rewards = Rewards(store)
    engine = engine or Engine(store)
    handler = make_handler(store, engine, Auth(store.db))
    server = ThreadingHTTPServer((HOST, port), handler)
    server.daemon_threads = True
    handler.port = server.server_port
    return server, store, engine


def set_password(argv):
    store = Store()
    name = argv[argv.index("--name") + 1] if "--name" in argv else None
    first = getpass.getpass("New password: ")
    if first != getpass.getpass("Again: "):
        print("The two entries differ. Nothing changed.")
        return 1
    try:
        user = Auth(store.db).set_password(first, name)
    except AppError as exc:
        print(exc.message)
        return 1
    finally:
        store.close()
    print(f"Password set for {user['name']}. Every signed-in browser must sign in again.")
    return 0


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if argv[:1] == ["set-password"]:
        return set_password(argv[1:])
    port = int(os.environ.get("DASH_PORT") or DEFAULT_PORT)
    if "--port" in argv:
        port = int(argv[argv.index("--port") + 1])
    dev = "--dev" in argv
    ui = None
    if dev:
        ui_port = int(argv[argv.index("--ui-port") + 1]) if "--ui-port" in argv else 3000
        os.environ["DASH_DEV_ORIGIN"] = f"http://localhost:{ui_port}"
        env = {**os.environ, "DASH_API": f"http://{HOST}:{port}"}
        npm = shutil.which("npm")
        if not npm or not (HERE / "web" / "node_modules").is_dir():
            print("The UI needs npm and an install first: cd dashboard/web && npm install")
            return 1
        ui = subprocess.Popen([npm, "run", "dev", "--", "-p", str(ui_port)], cwd=str(HERE / "web"), env=env)
    server, store, engine = create_server(port)
    stop = threading.Event()
    engine.sweep()
    start_sweeper(engine, stop)
    banks, warnings = store.banks()
    items, work_warnings = store.work.items()
    if dev:
        print(f"UI (live reload): http://localhost:{ui_port}    API: http://{HOST}:{port}")
    else:
        print(f"darkIMpulses: http://{HOST}:{port}")
    print(f"{len(banks)} quiz topics, {len(items)} work items, {len(warnings) + len(work_warnings)} warnings"
          + (" (demo banks on)" if store.demo else ""))
    if Auth(store.db).user() is None:
        print("No password yet: the first visit asks you to set one.")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        server.server_close()
        store.close()
        if ui and ui.poll() is None:
            ui.terminate()
            try:
                ui.wait(10)
            except subprocess.TimeoutExpired:
                ui.kill()


if __name__ == "__main__":
    sys.exit(main() or 0)
