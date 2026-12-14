import base64
import hashlib
import hmac
import os
import secrets
from datetime import timedelta

from store import AppError, iso, now_local, parse_dt

ITERATIONS = 300_000
SESSION_DAYS = 30
MAX_FAILURES = 5
LOCK_SECONDS = 60
COOKIE = "dash_session"


def hash_password(password):
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return "pbkdf2$%d$%s$%s" % (ITERATIONS, _b64(salt), _b64(digest))


def verify_password(password, stored):
    try:
        _, iterations, salt, digest = stored.split("$")
        expected = base64.b64decode(digest)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), base64.b64decode(salt), int(iterations))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(expected, actual)


def _b64(raw):
    return base64.b64encode(raw).decode("ascii")


class Auth:
    def __init__(self, db):
        self.db = db

    def user(self):
        row = self.db.one("SELECT id, name, created FROM users ORDER BY id LIMIT 1")
        return dict(row) if row else None

    def set_password(self, password, name=None):
        if not isinstance(password, str) or len(password) < 4:
            raise AppError("password must be at least 4 characters")
        if len(password) > 200:
            raise AppError("password is too long")
        with self.db.tx() as db:
            user = self.user()
            if user:
                db.run("UPDATE users SET password_hash = ?, name = ? WHERE id = ?",
                       (hash_password(password), (name or user["name"])[:80], user["id"]))
            else:
                db.run("INSERT INTO users (name, password_hash, created) VALUES (?, ?, ?)",
                       ((name or "me")[:80], hash_password(password), iso(now_local())))
            db.run("DELETE FROM auth_sessions")
            db.delete_key("login_failures")
        return self.user()

    def login(self, password, agent="", now=None):
        now = now or now_local()
        with self.db.tx() as db:
            failures = db.get_json("login_failures", {}) or {}
            until = failures.get("until")
            if until and parse_dt(until) > now:
                wait = int((parse_dt(until) - now).total_seconds()) + 1
                raise AppError(f"too many failed logins; try again in {wait} s", 429, "locked", retry_after=wait)
            row = db.one("SELECT id, password_hash FROM users ORDER BY id LIMIT 1")
            ok = bool(row) and isinstance(password, str) and verify_password(password, row["password_hash"])
            if not ok:
                count = int(failures.get("count") or 0) + 1
                record = {"count": count}
                if count >= MAX_FAILURES:
                    record = {"count": 0, "until": iso(now + timedelta(seconds=LOCK_SECONDS))}
                db.set_json("login_failures", record)
        if not ok:
            raise AppError("wrong password", 401, "unauthorized")
        with self.db.tx() as db:
            db.delete_key("login_failures")
            token = secrets.token_urlsafe(32)
            db.run("INSERT INTO auth_sessions (token, user_id, created, expires, agent) VALUES (?, ?, ?, ?, ?)",
                   (token, row["id"], iso(now), iso(now + timedelta(days=SESSION_DAYS)), str(agent or "")[:200]))
            db.run("DELETE FROM auth_sessions WHERE expires < ?", (iso(now),))
            return token

    def check(self, token, now=None):
        if not token:
            return None
        now = now or now_local()
        row = self.db.one(
            "SELECT u.id, u.name, s.expires FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
            (token,))
        if not row or parse_dt(row["expires"]) < now:
            return None
        return {"id": row["id"], "name": row["name"]}

    def logout(self, token):
        if token:
            self.db.run("DELETE FROM auth_sessions WHERE token = ?", (token,))

    def rename(self, name):
        name = str(name or "").strip()[:80]
        if not name:
            raise AppError("name is required")
        self.db.run("UPDATE users SET name = ?", (name,))
        return self.user()
