import csv
import json
import os
import subprocess
from datetime import date, timedelta
from pathlib import Path

from motivation import item_points
from store import TRACKS, AppError, iso, now_local

TYPES = ("problem", "drill", "build", "case", "topic", "lab")
STATUSES = ("not_started", "in_progress", "done", "skipped")
REVIEW_DAYS = [1, 3, 7, 14, 30, 60]
PROGRESS_FIELDS = ("status", "first_done", "last_review", "next_review", "step", "assisted", "leetcode",
                   "minutes", "note", "started", "updated")


class Work:
    def __init__(self, store):
        self.store = store
        self.db = store.db
        self.motivation = None
        self.root = Path(store.root)
        self.work_dir = Path(os.environ.get("DASH_WORK_DIR") or self.root / "work")
        self._sig = None
        self._cache = ({}, [])
        self._imported = set()

    def tracks(self):
        items, _ = self.items()
        return [t for t in TRACKS if any(i["track"] == t for i in items.values())]

    def items(self):
        files = sorted(self.work_dir.glob("*/items.json")) if self.work_dir.is_dir() else []
        sig = tuple((str(f), f.stat().st_mtime_ns, f.stat().st_size) for f in files)
        if sig == self._sig:
            return self._cache
        items, warnings = {}, []
        for f in files:
            track = f.parent.name
            if track not in TRACKS:
                warnings.append({"file": str(f), "message": f"'{track}' is not a track"})
                continue
            try:
                raw = json.loads(f.read_text(encoding="utf-8"))
            except (OSError, ValueError) as exc:
                warnings.append({"file": str(f), "message": f"cannot read: {exc}"})
                continue
            phases = {p.get("key"): p for p in raw.get("phases") or [] if isinstance(p, dict) and p.get("key")}
            for n, it in enumerate(raw.get("items") or []):
                if not isinstance(it, dict) or not it.get("id") or not it.get("title"):
                    warnings.append({"file": str(f), "message": f"item {n} has no id or title; skipped"})
                    continue
                if it["id"] in items:
                    warnings.append({"file": str(f), "message": f"duplicate id {it['id']}; skipped"})
                    continue
                item = {
                    "id": str(it["id"]), "track": track, "order": int(it.get("order") or n),
                    "phase": str(it.get("phase") or ""), "phase_title": phases.get(it.get("phase"), {}).get("title", ""),
                    "type": it.get("type") if it.get("type") in TYPES else "topic",
                    "title": str(it["title"]), "difficulty": str(it.get("difficulty") or ""),
                    "minutes": int(it.get("minutes") or 0), "links": [l for l in it.get("links") or [] if isinstance(l, dict)],
                    "body": str(it.get("body") or ""), "hint": str(it.get("hint") or ""), "check": str(it.get("check") or ""),
                    "file": str(it.get("file") or ""), "template": str(it.get("template") or ""),
                    "quiz": str(it.get("quiz") or ""), "tags": [str(t) for t in it.get("tags") or []],
                }
                items[item["id"]] = item
            self._track_meta = getattr(self, "_track_meta", {})
            self._track_meta[track] = {"title": raw.get("title") or track, "phases": [phases[k] for k in phases]}
        self._sig, self._cache = sig, (items, warnings)
        return self._cache

    def meta(self, track):
        self.items()
        return getattr(self, "_track_meta", {}).get(track, {"title": track, "phases": []})

    def progress_rows(self, track=None):
        sql = "SELECT * FROM progress" + (" WHERE track = ?" if track else "")
        rows = self.db.all(sql, (track,) if track else ())
        return {r["item_id"]: dict(r) for r in rows}

    def ensure_imported(self, track):
        if track in self._imported:
            return
        self._imported.add(track)
        if self.db.one("SELECT 1 FROM progress WHERE track = ? LIMIT 1", (track,)):
            return
        path = self.work_dir / track / "progress.json"
        try:
            saved = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            saved = None
        rows = (saved or {}).get("items") if isinstance(saved, dict) else None
        if isinstance(rows, dict) and rows:
            with self.db.tx() as db:
                for item_id, p in rows.items():
                    if isinstance(p, dict):
                        self._upsert(db, item_id, track, p)
            return
        self._import_review_csv(track)

    def _import_review_csv(self, track):
        files = {"dsa": ("review.csv", "next_review", lambda r: f"dsa-{int(r['id']):04d}"),
                 "postgresql": ("review.csv", "next_review", lambda r: f"postgresql-{r['id']}"),
                 "system-design": ("review.csv", "next_review", lambda r: f"system-design-{int(r['id']):02d}"),
                 "python": ("rebuild.csv", "next_rebuild", lambda r: f"python-{r['id']}"),
                 "ai": ("rebuild.csv", "next_rebuild", lambda r: f"ai-{r['id']}")}
        if track not in files:
            return
        name, next_col, key = files[track]
        try:
            with (self.root / track / name).open(encoding="utf-8-sig", newline="") as fh:
                rows = list(csv.DictReader(fh))
        except (OSError, csv.Error, UnicodeDecodeError):
            return
        items, _ = self.items()
        with self.db.tx() as db:
            for r in rows:
                r = {k.strip(): (v or "").strip() for k, v in r.items() if k}
                first = next((r[k] for k in r if k.startswith("first_") and r[k]), "")
                if not first:
                    continue
                try:
                    item_id = key(r)
                except (ValueError, KeyError):
                    continue
                if item_id not in items:
                    continue
                last = next((r[k] for k in r if k.startswith("last_") and r[k]), "") or first
                step = int(r["step"]) if r.get("step", "").isdigit() else 1
                assisted = {"yes": 1, "no": 0}.get(r.get("assisted", "").lower())
                self._upsert(db, item_id, track, {
                    "status": "done", "first_done": first[:10], "last_review": last[:10],
                    "next_review": (r.get(next_col) or "")[:10] or None, "step": max(1, step),
                    "assisted": assisted, "minutes": int(r["minutes"]) if r.get("minutes", "").isdigit() else 0})

    def _upsert(self, db, item_id, track, p):
        now = iso(now_local())
        db.run("""INSERT INTO progress (item_id, track, status, first_done, last_review, next_review, step, assisted,
                  leetcode, minutes, note, started, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                  ON CONFLICT(item_id) DO UPDATE SET status=excluded.status, first_done=excluded.first_done,
                  last_review=excluded.last_review, next_review=excluded.next_review, step=excluded.step,
                  assisted=excluded.assisted, leetcode=excluded.leetcode, minutes=excluded.minutes, note=excluded.note,
                  started=excluded.started, updated=excluded.updated""",
               (item_id, track, p.get("status") if p.get("status") in STATUSES else "not_started",
                p.get("first_done"), p.get("last_review"), p.get("next_review"), int(p.get("step") or 0),
                p.get("assisted"), 1 if p.get("leetcode") else 0, int(p.get("minutes") or 0),
                str(p.get("note") or "")[:2000], p.get("started"), p.get("updated") or now))

    def export(self, track):
        rows = self.progress_rows(track)
        out = {"track": track, "items": {}}
        for item_id in sorted(rows):
            r = rows[item_id]
            out["items"][item_id] = {k: r[k] for k in PROGRESS_FIELDS if r.get(k) not in (None, "", 0)}
            out["items"][item_id]["status"] = r["status"]
        path = self.work_dir / track / "progress.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        os.replace(tmp, path)

    def view(self, item, p, today):
        p = p or {}
        status = p.get("status") or "not_started"
        nxt = p.get("next_review")
        if status == "done" and nxt and nxt <= today.isoformat():
            status = "review_due"
        return {**item, "status": status, "first_done": p.get("first_done"), "last_review": p.get("last_review"),
                "next_review": nxt, "step": p.get("step") or 0, "assisted": p.get("assisted"),
                "leetcode": bool(p.get("leetcode")), "minutes_spent": int(p.get("minutes") or 0), "note": p.get("note") or "",
                "started": p.get("started"), "retired": status == "done" and p.get("step", 0) >= len(REVIEW_DAYS) and not nxt,
                "file_exists": bool(item["file"]) and (self.root / item["file"]).is_file()}

    def track_items(self, track, today=None):
        if track not in TRACKS:
            raise AppError("unknown track", 404, "not_found")
        today = today or date.today()
        self.ensure_imported(track)
        items, _ = self.items()
        rows = self.progress_rows(track)
        mine = sorted((i for i in items.values() if i["track"] == track), key=lambda i: i["order"])
        return [self.view(i, rows.get(i["id"]), today) for i in mine]

    def summary(self, today=None):
        today = today or date.today()
        out = []
        for track in self.tracks():
            views = self.track_items(track, today)
            counts = {s: 0 for s in ("not_started", "in_progress", "done", "review_due", "skipped")}
            for v in views:
                counts[v["status"]] = counts.get(v["status"], 0) + 1
            meta = self.meta(track)
            phases = []
            for ph in meta["phases"]:
                inside = [v for v in views if v["phase"] == ph["key"]]
                phases.append({**ph, "total": len(inside), "done": sum(1 for v in inside if v["status"] in ("done", "review_due"))})
            out.append({"track": track, "title": meta["title"], "total": len(views), "counts": counts, "phases": phases,
                        "next": self.pick_next(views)})
        return out

    def pick_next(self, views):
        due = [v for v in views if v["status"] == "review_due"]
        if due:
            v = min(due, key=lambda v: (v["next_review"], v["order"]))
            return {**v, "reason": "review"}
        going = [v for v in views if v["status"] == "in_progress"]
        if going:
            return {**min(going, key=lambda v: v["order"]), "reason": "in_progress"}
        fresh = [v for v in views if v["status"] == "not_started"]
        if fresh:
            return {**min(fresh, key=lambda v: v["order"]), "reason": "next"}
        return None

    def up_next(self, today=None):
        today = today or date.today()
        out = []
        for track in self.tracks():
            pick = self.pick_next(self.track_items(track, today))
            if pick:
                out.append(self._slim(pick))
        floor = None
        for track in self.tracks():
            for v in self.track_items(track, today):
                if v["status"] == "not_started" and (floor is None or (v["minutes"], v["order"]) < (floor["minutes"], floor["order"])):
                    floor = v
        return {"today": today.isoformat(), "items": out, "floor": self._slim(floor) if floor else None}

    def _slim(self, v):
        keep = ("id", "track", "order", "phase", "phase_title", "type", "title", "difficulty", "minutes", "file", "quiz",
                "status", "next_review", "step", "leetcode", "reason", "file_exists", "started")
        return {k: v.get(k) for k in keep}

    def item(self, item_id, today=None):
        items, _ = self.items()
        it = items.get(item_id or "")
        if not it:
            raise AppError("no such item", 404, "not_found")
        self.ensure_imported(it["track"])
        row = self.db.one("SELECT * FROM progress WHERE item_id = ?", (item_id,))
        today = today or date.today()
        views = self.track_items(it["track"], today)
        idx = next(i for i, v in enumerate(views) if v["id"] == item_id)
        return {**self.view(it, dict(row) if row else None, today),
                "prev": self._slim(views[idx - 1]) if idx > 0 else None,
                "next": self._slim(views[idx + 1]) if idx + 1 < len(views) else None}

    def _progress(self, item_id):
        row = self.db.one("SELECT * FROM progress WHERE item_id = ?", (item_id,))
        return dict(row) if row else {}

    def start(self, item_id, now=None):
        now = now or now_local()
        it = self.item(item_id, now.date())
        created = False
        if it["file"]:
            path = self.root / it["file"]
            if not path.resolve().is_relative_to(self.root.resolve()):
                raise AppError("item file path escapes the repo")
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(it["template"], encoding="utf-8", newline="\n")
                created = True
            editor = os.environ.get("DASH_EDITOR")
            if editor:
                try:
                    subprocess.Popen([editor, str(path)], cwd=str(self.root))
                except OSError:
                    pass
        p = self._progress(item_id)
        if p.get("status") in (None, "not_started", "skipped"):
            p["status"] = "in_progress"
        p.setdefault("step", 0)
        p["started"] = iso(now)
        with self.db.tx() as db:
            self._upsert(db, item_id, it["track"], p)
        self.export(it["track"])
        timer = self.store.timer(now)
        if not timer.get("active"):
            timer = self.store.timer_start(it["track"], it["quiz"] or None, it["title"], now=now)
            self.db.set_json("timer_item", item_id)
        return {"item": self.item(item_id, now.date()), "created": created, "timer": timer}

    def done(self, item_id, assisted=None, passed=True, note=None, minutes=None, now=None):
        now = now or now_local()
        it = self.item(item_id, now.date())
        today = now.date()
        p = self._progress(item_id)
        add = 0
        timer = self.store.timer(now)
        if timer.get("active") and self.db.get_json("timer_item") == item_id:
            stopped = self.store.timer_stop(now=now)
            self.db.delete_key("timer_item")
            add = round((stopped["session"] or {}).get("seconds", 0) / 60)
        if minutes is not None:
            add += int(minutes)
        step = int(p.get("step") or 0)
        if p.get("status") == "done" and p.get("first_done"):
            step = step + 1 if passed else 1
        else:
            step = 1
            p["first_done"] = today.isoformat()
        p["status"] = "done"
        p["last_review"] = today.isoformat()
        p["next_review"] = (today + timedelta(days=REVIEW_DAYS[step - 1])).isoformat() if step <= len(REVIEW_DAYS) else None
        p["step"] = step
        if assisted is not None:
            p["assisted"] = 1 if assisted else 0
        if note is not None:
            p["note"] = str(note)[:2000]
        p["minutes"] = int(p.get("minutes") or 0) + add
        p["started"] = None
        with self.db.tx() as db:
            self._upsert(db, item_id, it["track"], p)
        self.export(it["track"])
        if self.motivation:
            pts = item_points(it["difficulty"], it["type"], bool(p.get("assisted")), step, passed)
            self.motivation.award(it["track"], item_id, "review" if step > 1 else "item", pts, it["title"], today)
        return self.item(item_id, today)

    def set_status(self, item_id, status, now=None):
        now = now or now_local()
        if status not in ("not_started", "skipped"):
            raise AppError("status must be not_started or skipped")
        it = self.item(item_id, now.date())
        p = {"status": status} if status == "not_started" else {**self._progress(item_id), "status": "skipped"}
        with self.db.tx() as db:
            self._upsert(db, item_id, it["track"], p)
        if self.db.get_json("timer_item") == item_id:
            self.db.delete_key("timer_item")
        self.export(it["track"])
        return self.item(item_id, now.date())

    def set_flags(self, item_id, leetcode=None, note=None, now=None):
        now = now or now_local()
        it = self.item(item_id, now.date())
        p = self._progress(item_id) or {"status": "not_started"}
        if leetcode is not None:
            p["leetcode"] = 1 if leetcode else 0
        if note is not None:
            p["note"] = str(note)[:2000]
        with self.db.tx() as db:
            self._upsert(db, item_id, it["track"], p)
        self.export(it["track"])
        return self.item(item_id, now.date())

    def done_days(self):
        days = set()
        for r in self.db.all("SELECT first_done, last_review FROM progress WHERE status = 'done'"):
            for v in (r["first_done"], r["last_review"]):
                if v:
                    days.add(v[:10])
        return days

    def due_reviews(self, today=None):
        today = today or date.today()
        out = []
        for track in self.tracks():
            for v in self.track_items(track, today):
                if v["status"] == "review_due":
                    out.append({"source": f"work/{track}", "kind": v["type"], "id": v["id"], "name": v["title"],
                                "track": track, "due": v["next_review"],
                                "overdue_days": (today - date.fromisoformat(v["next_review"])).days})
        out.sort(key=lambda r: (r["due"], r["track"], r["name"]))
        return out
