import json
import sqlite3
import threading
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, track TEXT NOT NULL, topic TEXT, start TEXT NOT NULL, end TEXT NOT NULL,
  seconds INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual',
  seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY, topic TEXT, status TEXT, finished TEXT, data TEXT NOT NULL, seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reviews (attempt_id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS progress (
  item_id TEXT PRIMARY KEY, track TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'not_started',
  first_done TEXT, last_review TEXT, next_review TEXT, step INTEGER NOT NULL DEFAULT 0,
  assisted INTEGER, leetcode INTEGER NOT NULL DEFAULT 0, minutes INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '', started TEXT, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, password_hash TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created TEXT NOT NULL, expires TEXT NOT NULL,
  agent TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS profile (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS links (
  id TEXT PRIMARY KEY, label TEXT NOT NULL, url TEXT NOT NULL, seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'interested',
  url TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', updated TEXT NOT NULL, seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resumes (
  id TEXT PRIMARY KEY, label TEXT NOT NULL, filename TEXT NOT NULL, stored TEXT NOT NULL,
  size INTEGER NOT NULL, uploaded TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS points (
  id TEXT PRIMARY KEY, day TEXT NOT NULL, track TEXT NOT NULL, item TEXT NOT NULL, kind TEXT NOT NULL,
  points INTEGER NOT NULL, detail TEXT NOT NULL DEFAULT '', seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS checkins (
  day TEXT PRIMARY KEY, at TEXT NOT NULL, bonus INTEGER NOT NULL, streak INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS commits (
  hash TEXT PRIMARY KEY, day TEXT NOT NULL, subject TEXT NOT NULL DEFAULT '', points INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS shop (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, cost INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL, seq INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS redemptions (
  id TEXT PRIMARY KEY, reward TEXT NOT NULL, title TEXT NOT NULL, cost INTEGER NOT NULL, at TEXT NOT NULL,
  seq INTEGER NOT NULL);
"""

SESSION_COLUMNS = {
    "item": "TEXT",
    "kind": "TEXT NOT NULL DEFAULT 'focus'",
    "plan_s": "INTEGER NOT NULL DEFAULT 0",
    "paused_s": "INTEGER NOT NULL DEFAULT 0",
    "outcome": "TEXT NOT NULL DEFAULT ''",
    "reflection": "TEXT NOT NULL DEFAULT ''",
}

POINT_COLUMNS = {"bonus": "INTEGER NOT NULL DEFAULT 0"}


class Database:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        self.conn = sqlite3.connect(str(self.path), check_same_thread=False, isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA foreign_keys=ON")
        self.conn.executescript(SCHEMA)
        for table, columns in (("sessions", SESSION_COLUMNS), ("points", POINT_COLUMNS)):
            have = {r["name"] for r in self.conn.execute(f"PRAGMA table_info({table})")}
            for name, decl in columns.items():
                if name not in have:
                    self.conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {decl}")

    def close(self):
        with self.lock:
            self.conn.close()

    def run(self, sql, params=()):
        with self.lock:
            return self.conn.execute(sql, params)

    def one(self, sql, params=()):
        with self.lock:
            return self.conn.execute(sql, params).fetchone()

    def all(self, sql, params=()):
        with self.lock:
            return self.conn.execute(sql, params).fetchall()

    def tx(self):
        return _Tx(self)

    def next_seq(self, table):
        row = self.one(f"SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM {table}")
        return row["n"]

    def get_json(self, key, default=None):
        row = self.one("SELECT value FROM kv WHERE key = ?", (key,))
        if not row:
            return default
        try:
            return json.loads(row["value"])
        except ValueError:
            return default

    def set_json(self, key, value):
        self.run("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                 (key, json.dumps(value, ensure_ascii=False)))

    def delete_key(self, key):
        self.run("DELETE FROM kv WHERE key = ?", (key,))


class _Tx:
    def __init__(self, db):
        self.db = db

    def __enter__(self):
        self.db.lock.acquire()
        self.db.conn.execute("BEGIN IMMEDIATE")
        return self.db

    def __exit__(self, exc_type, exc, tb):
        try:
            if exc_type is None:
                self.db.conn.execute("COMMIT")
            else:
                self.db.conn.execute("ROLLBACK")
        finally:
            self.db.lock.release()
        return False
