import json
import os
import re
import threading
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path

from db import Database

SESSION_COLS = "id, track, topic, start, end, seconds, note, source, item, kind, plan_s, paused_s, outcome, reflection"
TRACKS = ["python", "postgresql", "bash", "git", "dsa", "networking", "system-design", "ai"]

DEFAULT_SETTINGS = {
    "target_weekday_min": 60,
    "target_weekend_min": 120,
    "focus_min": 25,
    "break_min": 5,
    "long_break_min": 15,
    "long_break_every": 4,
    "pause_cap_min": 5,
    "auto_break": False,
    "sound": True,
    "week_days": 5,
    "cooldown_hours": 24,
    "recheck_days": [30, 90],
}

BANK_DEFAULTS = {"phase": "Unsorted", "order": 999, "est_hours": 0, "pass_mark": 80, "time_limit_min": 20}


class AppError(Exception):
    def __init__(self, message, status=400, code="bad_request", **extra):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code
        self.extra = extra


def now_local():
    return datetime.now().replace(microsecond=0)


def iso(dt):
    return dt.isoformat(timespec="seconds")


def parse_dt(value):
    if isinstance(value, datetime):
        return value
    try:
        dt = datetime.fromisoformat(str(value))
    except ValueError:
        raise AppError(f"not a valid date-time: {value!r}")
    return dt.replace(tzinfo=None, microsecond=0)


def new_id():
    return uuid.uuid4().hex[:12]


def question_problem(q):
    if not isinstance(q, dict):
        return "not an object"
    for key in ("id", "type", "prompt"):
        if not isinstance(q.get(key), str) or not q[key]:
            return f"missing '{key}'"
    kind = q["type"]
    if kind == "mcq":
        opts, ans = q.get("options"), q.get("answer")
        if not isinstance(opts, list) or len(opts) < 2 or not all(isinstance(o, str) for o in opts):
            return "'options' must be a list of strings"
        if isinstance(ans, bool) or not isinstance(ans, int) or not 0 <= ans < len(opts):
            return "'answer' is not a valid option index"
    elif kind == "short":
        accept = q.get("accept")
        if q.get("match") not in ("exact", "regex", "number"):
            return "'match' must be exact, regex or number"
        if not isinstance(accept, list) or not accept:
            return "'accept' is empty"
        if q["match"] == "regex":
            for pat in accept:
                try:
                    re.compile(str(pat))
                except re.error:
                    return f"bad regex {pat!r}"
        if q["match"] == "number":
            if any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in accept):
                return "number answers must be numeric"
    elif kind == "code":
        tests = q.get("tests")
        if not isinstance(tests, list) or not tests:
            return "'tests' is empty"
        if any(not isinstance(t, dict) or "expr" not in t or "expected" not in t for t in tests):
            return "every test needs 'expr' and 'expected'"
    elif kind == "explain":
        rubric = q.get("rubric")
        if not isinstance(q.get("model_answer"), str):
            return "missing 'model_answer'"
        if not isinstance(rubric, list) or not rubric:
            return "'rubric' is empty"
    else:
        return f"unknown type '{kind}'"
    return None


class Store:
    def __init__(self, root=None, data_dir=None, results_dir=None, banks_dir=None, demo=None):
        env = os.environ
        self.root = Path(root or env.get("ADOPTXP_ROOT") or Path(__file__).resolve().parent.parent)
        env_data = env.get("DASH_DATA_DIR")
        self.data_dir = Path(data_dir or env_data or self.root / "dashboard" / "data")
        if results_dir or env.get("QUIZ_RESULTS_DIR"):
            self.results_dir = Path(results_dir or env["QUIZ_RESULTS_DIR"])
        elif data_dir or env_data:
            self.results_dir = self.data_dir / "results"
        else:
            self.results_dir = self.root / "quiz" / "results"
        self.banks_dir = Path(banks_dir or env.get("QUIZ_BANKS_DIR") or self.root / "quiz" / "banks")
        self.demo = (env.get("QUIZ_DEMO") == "1") if demo is None else bool(demo)
        self.lock = threading.RLock()
        self._bank_sig = None
        self._bank_cache = ({}, [])
        self.db = Database(self.db_path)
        self.work = None
        self.motivation = None
        self.rewards = None
        self._import_legacy()

    @property
    def db_path(self):
        return self.data_dir / "adoptxp.db"

    @property
    def sessions_path(self):
        return self.data_dir / "sessions.jsonl"

    @property
    def attempts_path(self):
        return self.results_dir / "attempts.jsonl"

    def close(self):
        self.db.close()

    def _import_legacy(self):
        with self.db.tx() as db:
            if not db.one("SELECT 1 FROM sessions LIMIT 1"):
                for row in self._read_jsonl(self.sessions_path):
                    try:
                        self._insert_session(self._clean_session(row, {"id": row.get("id"), "source": row.get("source")}))
                    except AppError:
                        continue
            if not db.one("SELECT 1 FROM attempts LIMIT 1"):
                for row in self._read_jsonl(self.attempts_path):
                    if row.get("id"):
                        self._insert_attempt(row)
            for key, name in (("settings", "settings.json"), ("timer", "timer.json"),
                              ("active_attempts", "active_attempts.json")):
                if db.get_json(key) is None:
                    value = self._read_json(self.data_dir / name, None)
                    if isinstance(value, dict):
                        db.set_json(key, value)
            if not db.one("SELECT 1 FROM reviews LIMIT 1"):
                folder = self.data_dir / "reviews"
                if folder.is_dir():
                    for f in folder.glob("*.json"):
                        detail = self._read_json(f, None)
                        if detail is not None:
                            db.run("INSERT OR IGNORE INTO reviews (attempt_id, data) VALUES (?, ?)",
                                   (f.stem, json.dumps(detail, ensure_ascii=False)))

    def _read_json(self, path, default):
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return default

    def _write_text(self, path, text):
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(text, encoding="utf-8", newline="\n")
        os.replace(tmp, path)

    def _write_json(self, path, value):
        self._write_text(path, json.dumps(value, ensure_ascii=False, indent=1) + "\n")

    def _read_jsonl(self, path):
        rows = []
        try:
            text = path.read_text(encoding="utf-8")
        except OSError:
            return rows
        for line in text.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if isinstance(row, dict):
                rows.append(row)
        return rows

    def _write_jsonl(self, path, rows):
        self._write_text(path, "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))

    def _append_jsonl(self, path, row):
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("a", encoding="utf-8", newline="\n") as fh:
            fh.write(json.dumps(row, ensure_ascii=False) + "\n")

    def settings(self):
        saved = self.db.get_json("settings", {})
        out = dict(DEFAULT_SETTINGS)
        if isinstance(saved, dict):
            out.update({k: v for k, v in saved.items() if k in DEFAULT_SETTINGS})
        return out

    def save_settings(self, patch):
        if not isinstance(patch, dict):
            raise AppError("settings must be an object")
        out = self.settings()
        for key in ("target_weekday_min", "target_weekend_min"):
            if key in patch:
                out[key] = _int_in(patch[key], 1, 1440, key)
        for key, lo, hi in (("focus_min", 5, 180), ("break_min", 1, 60), ("long_break_min", 1, 90),
                            ("long_break_every", 1, 12), ("pause_cap_min", 0, 60), ("week_days", 1, 7)):
            if key in patch:
                out[key] = _int_in(patch[key], lo, hi, key)
        for key in ("auto_break", "sound"):
            if key in patch:
                out[key] = bool(patch[key])
        if "cooldown_hours" in patch:
            out["cooldown_hours"] = _num_in(patch["cooldown_hours"], 0, 720, "cooldown_hours")
        if "recheck_days" in patch:
            days = patch["recheck_days"]
            if not isinstance(days, list) or not days:
                raise AppError("recheck_days must be a non-empty list")
            out["recheck_days"] = [_int_in(d, 1, 3650, "recheck_days") for d in days]
        self.db.set_json("settings", out)
        return out

    def sessions(self):
        rows = self.db.all(f"SELECT {SESSION_COLS} FROM sessions ORDER BY seq")
        return [dict(r) for r in rows]

    def _insert_session(self, row):
        self.db.run(
            f"INSERT INTO sessions ({SESSION_COLS}, seq) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (row["id"], row["track"], row["topic"], row["start"], row["end"], row["seconds"], row["note"],
             row["source"], row.get("item"), row.get("kind") or "focus", int(row.get("plan_s") or 0),
             int(row.get("paused_s") or 0), row.get("outcome") or "", row.get("reflection") or "",
             self.db.next_seq("sessions")))

    def _clean_session(self, data, base=None):
        row = dict(base or {})
        track = data.get("track", row.get("track"))
        if track not in TRACKS:
            raise AppError("track must be one of: " + ", ".join(TRACKS))
        topic = data.get("topic", row.get("topic")) or None
        if topic is not None and not isinstance(topic, str):
            raise AppError("topic must be a bank path or null")
        start = parse_dt(data.get("start", row.get("start")) or "")
        if "minutes" in data:
            seconds = round(_num_in(data["minutes"], 0.01, 1440, "minutes") * 60)
        else:
            seconds = _int_in(data.get("seconds", row.get("seconds")), 1, 86400, "seconds")
        note = str(data.get("note", row.get("note", "")) or "")[:500]
        row.update({
            "id": row.get("id") or new_id(),
            "track": track,
            "topic": topic,
            "start": iso(start),
            "end": iso(start + timedelta(seconds=seconds)),
            "seconds": seconds,
            "note": note,
            "source": row.get("source") or "manual",
            "kind": row.get("kind") or "manual",
            "reflection": str(data.get("reflection", row.get("reflection", "")) or "")[:500],
        })
        return row

    def add_session(self, data):
        row = self._clean_session(data)
        with self.db.tx():
            self._insert_session(row)
        return row

    def update_session(self, sid, data):
        with self.db.tx() as db:
            base = db.one(f"SELECT {SESSION_COLS} FROM sessions WHERE id = ?", (sid,))
            if not base:
                raise AppError("session not found", 404, "not_found")
            row = self._clean_session(data, dict(base))
            db.run("UPDATE sessions SET track=?, topic=?, start=?, end=?, seconds=?, note=?, source=?, reflection=? WHERE id=?",
                   (row["track"], row["topic"], row["start"], row["end"], row["seconds"], row["note"], row["source"],
                    row["reflection"], sid))
            return row

    def delete_session(self, sid):
        with self.db.tx() as db:
            if db.run("DELETE FROM sessions WHERE id = ?", (sid,)).rowcount == 0:
                raise AppError("session not found", 404, "not_found")

    def _timer_raw(self):
        state = self.db.get_json("timer", None)
        return state if isinstance(state, dict) and state.get("track") else None

    def _elapsed(self, state, now):
        elapsed = int(state.get("accumulated_s", 0))
        if state.get("running_since"):
            elapsed += max(0, int((now - parse_dt(state["running_since"])).total_seconds()))
        return elapsed

    def _timer_view(self, state, now):
        if not state:
            return {"active": False}
        settings = self.settings()
        elapsed = self._elapsed(state, now)
        running = bool(state.get("running_since"))
        plan = int(state.get("plan_s") or 0)
        paused_for = 0
        if not running and state.get("paused_at"):
            paused_for = max(0, int((now - parse_dt(state["paused_at"])).total_seconds()))
        cap = int(settings["pause_cap_min"]) * 60
        return {"active": True, "running": running, "phase": state.get("phase", "focus"), "elapsed": elapsed,
                "plan": plan, "remaining": plan - elapsed, "overtime": plan > 0 and elapsed > plan,
                "track": state["track"], "topic": state.get("topic"), "item": state.get("item"),
                "note": state.get("note", ""), "started": state["started"],
                "paused_for": paused_for, "paused_total": int(state.get("paused_s", 0)) + paused_for,
                "pause_cap": cap, "pause_over": bool(cap) and paused_for > cap, "long": bool(state.get("long")),
                "blocks_today": self.blocks_today(now), "long_break_every": int(settings["long_break_every"])}

    def blocks_today(self, now):
        day = now.date().isoformat()
        row = self.db.one("SELECT COUNT(*) AS n FROM sessions WHERE kind = 'focus' AND outcome IN ('completed', 'overtime') "
                          "AND substr(start, 1, 10) = ?", (day,))
        return int(row["n"]) if row else 0

    def timer(self, now=None):
        with self.lock:
            return self._timer_view(self._timer_raw(), now or now_local())

    def timer_start(self, track, topic=None, note="", item=None, minutes=None, now=None):
        now = now or now_local()
        if track not in TRACKS:
            raise AppError("pick a track before starting the timer")
        settings = self.settings()
        plan_min = _int_in(minutes, 1, 240, "minutes") if minutes is not None else int(settings["focus_min"])
        with self.lock:
            current = self._timer_raw()
            if current and current.get("phase") == "break":
                self.db.delete_key("timer")
            elif current:
                raise AppError("a block is already running; stop it first", 409, "timer_running")
            state = {"track": track, "topic": topic or None, "note": str(note or "")[:500], "item": item or None,
                     "phase": "focus", "plan_s": plan_min * 60, "started": iso(now), "running_since": iso(now),
                     "accumulated_s": 0, "paused_s": 0, "paused_at": None}
            self.db.set_json("timer", state)
            if item:
                self.db.set_json("timer_item", item)
            return self._timer_view(state, now)

    def timer_break(self, now=None):
        now = now or now_local()
        settings = self.settings()
        with self.lock:
            if self._timer_raw():
                raise AppError("stop the running block first", 409, "timer_running")
            blocks = self.blocks_today(now)
            every = int(settings["long_break_every"])
            long = blocks > 0 and blocks % every == 0
            minutes = int(settings["long_break_min"] if long else settings["break_min"])
            state = {"track": "break", "phase": "break", "plan_s": minutes * 60, "long": long, "started": iso(now),
                     "running_since": iso(now), "accumulated_s": 0, "paused_s": 0, "paused_at": None}
            self.db.set_json("timer", state)
            return self._timer_view(state, now)

    def timer_pause(self, now=None):
        now = now or now_local()
        with self.lock:
            state = self._require_timer()
            if state.get("phase") == "break":
                raise AppError("breaks cannot be paused")
            if state.get("running_since"):
                state["accumulated_s"] = self._elapsed(state, now)
                state["running_since"] = None
                state["paused_at"] = iso(now)
                self.db.set_json("timer", state)
            return self._timer_view(state, now)

    def timer_resume(self, now=None):
        now = now or now_local()
        with self.lock:
            state = self._require_timer()
            if not state.get("running_since"):
                if state.get("paused_at"):
                    state["paused_s"] = int(state.get("paused_s", 0)) + max(
                        0, int((now - parse_dt(state["paused_at"])).total_seconds()))
                state["paused_at"] = None
                state["running_since"] = iso(now)
                self.db.set_json("timer", state)
            return self._timer_view(state, now)

    def timer_stop(self, note=None, discard=False, reflection="", now=None):
        now = now or now_local()
        with self.lock:
            state = self._require_timer()
            view = self._timer_view(state, now)
            seconds = view["elapsed"]
            session = None
            if state.get("phase") == "break":
                self.db.delete_key("timer")
                return {"timer": {"active": False}, "session": None, "next": None}
            if seconds >= 1 and not discard:
                plan = int(state.get("plan_s") or 0)
                if view["pause_over"]:
                    outcome = "abandoned"
                elif plan and seconds >= plan:
                    outcome = "overtime" if seconds > plan + 60 else "completed"
                else:
                    outcome = "abandoned"
                session = {
                    "id": new_id(), "track": state["track"], "topic": state.get("topic"),
                    "start": state["started"], "end": iso(now), "seconds": min(seconds, 86400),
                    "note": str(note if note is not None else state.get("note", ""))[:500],
                    "source": "timer", "item": state.get("item"), "kind": "focus", "plan_s": plan,
                    "paused_s": view["paused_total"], "outcome": outcome, "reflection": str(reflection or "")[:500],
                }
                with self.db.tx():
                    self._insert_session(session)
            self.db.delete_key("timer")
            self.db.delete_key("timer_item")
            blocks = self.blocks_today(now)
            every = int(self.settings()["long_break_every"])
            nxt = None
            if session and session["outcome"] != "abandoned":
                long = blocks > 0 and blocks % every == 0
                nxt = {"phase": "break", "long": long,
                       "minutes": int(self.settings()["long_break_min" if long else "break_min"])}
            return {"timer": {"active": False}, "session": session, "next": nxt}

    def _require_timer(self):
        state = self._timer_raw()
        if not state:
            raise AppError("no session is running", 409, "no_timer")
        return state

    def attempts(self):
        return [json.loads(r["data"]) for r in self.db.all("SELECT data FROM attempts ORDER BY seq")]

    def _insert_attempt(self, record):
        self.db.run("INSERT OR REPLACE INTO attempts (id, topic, status, finished, data, seq) VALUES (?,?,?,?,?,?)",
                    (record["id"], record.get("topic"), record.get("status"), record.get("finished"),
                     json.dumps(record, ensure_ascii=False), self.db.next_seq("attempts")))

    def append_attempt(self, record):
        with self.db.tx():
            self._insert_attempt(record)

    def active_attempts(self):
        data = self.db.get_json("active_attempts", {})
        return data if isinstance(data, dict) else {}

    def save_active_attempts(self, data):
        self.db.set_json("active_attempts", data)

    def save_review(self, attempt_id, detail):
        self.db.run("INSERT OR REPLACE INTO reviews (attempt_id, data) VALUES (?, ?)",
                    (attempt_id, json.dumps(detail, ensure_ascii=False)))

    def load_review(self, attempt_id):
        if not re.fullmatch(r"[0-9a-f]{6,32}", attempt_id or ""):
            return None
        row = self.db.one("SELECT data FROM reviews WHERE attempt_id = ?", (attempt_id,))
        return json.loads(row["data"]) if row else None

    def banks(self):
        files = []
        warnings = []
        if self.banks_dir.is_dir():
            for folder in sorted(self.banks_dir.iterdir()):
                if not folder.is_dir():
                    continue
                if folder.name.startswith("_"):
                    if not self.demo:
                        continue
                elif folder.name not in TRACKS:
                    warnings.append({"file": folder.name + "/", "message": "folder is not a known track; ignored"})
                    continue
                for f in sorted(folder.glob("*.json")):
                    try:
                        st = f.stat()
                    except OSError:
                        continue
                    files.append((f, st.st_mtime_ns, st.st_size))
        else:
            warnings.append({"file": str(self.banks_dir), "message": "bank folder does not exist yet"})
        sig = (self.demo, tuple((str(f), m, s) for f, m, s in files))
        with self.lock:
            if sig == self._bank_sig:
                return self._bank_cache
        banks = {}
        seen_ids = {}
        for f, _, _ in files:
            topic = f"{f.parent.name}/{f.name}"
            bank = self._load_bank(f, topic, warnings, seen_ids)
            if bank:
                banks[topic] = bank
        with self.lock:
            self._bank_sig = sig
            self._bank_cache = (banks, warnings)
        return banks, warnings

    def _load_bank(self, path, topic, warnings, seen_ids):
        def warn(message):
            warnings.append({"file": topic, "message": message})

        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            warn(f"cannot read: {exc}")
            return None
        if not isinstance(raw, dict):
            warn("top level is not an object")
            return None
        if not isinstance(raw.get("title"), str) or not raw["title"].strip():
            warn("missing 'title'; bank skipped")
            return None
        folder = path.parent.name
        track = folder
        if folder.startswith("_"):
            track = raw.get("track")
            if track not in TRACKS:
                warn("demo bank has no known 'track'; bank skipped")
                return None
        elif raw.get("track") != folder:
            warn(f"'track' is {raw.get('track')!r} but the folder is '{folder}'; using the folder")
        bank = {"topic": topic, "track": track, "title": raw["title"].strip(),
                "plan_ref": raw.get("plan_ref") if isinstance(raw.get("plan_ref"), str) else None}
        for key, default in BANK_DEFAULTS.items():
            value = raw.get(key)
            ok = isinstance(value, str) if key == "phase" else (
                isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0)
            if not ok:
                warn(f"missing or invalid '{key}'; using {default!r}")
                value = default
            bank[key] = value
        questions = []
        raw_qs = raw.get("questions")
        if not isinstance(raw_qs, list):
            warn("'questions' is not a list; bank skipped")
            return None
        for i, q in enumerate(raw_qs):
            problem = question_problem(q)
            label = q.get("id") if isinstance(q, dict) and isinstance(q.get("id"), str) else f"q[{i}]"
            if problem:
                warn(f"{label}: {problem}; question skipped")
                continue
            if q["id"] in seen_ids:
                warn(f"{label}: id already used in {seen_ids[q['id']]}; question skipped")
                continue
            seen_ids[q["id"]] = topic
            q = dict(q)
            if q.get("difficulty") not in (1, 2, 3):
                warn(f"{label}: 'difficulty' must be 1, 2 or 3; using 2")
                q["difficulty"] = 2
            questions.append(q)
        if not questions:
            warn("no usable questions; bank skipped")
            return None
        if len(questions) < 12:
            warn(f"only {len(questions)} usable questions; the schema asks for 12")
        draw = raw.get("draw")
        if isinstance(draw, bool) or not isinstance(draw, int) or not 1 <= draw <= len(questions):
            warn(f"'draw' is invalid for {len(questions)} usable questions; drawing {min(10, len(questions))}")
            draw = min(10, len(questions))
        bank["draw"] = draw
        bank["pass_mark"] = min(100, max(1, bank["pass_mark"]))
        bank["time_limit_min"] = max(1, bank["time_limit_min"])
        bank["questions"] = questions
        return bank

def _num_in(value, low, high, name):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        raise AppError(f"{name} must be a number between {low} and {high}")
    return value


def _int_in(value, low, high, name):
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise AppError(f"{name} must be a whole number between {low} and {high}")
    return value
