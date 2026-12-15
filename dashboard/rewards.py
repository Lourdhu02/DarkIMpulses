import shutil
import subprocess
import threading
import time
from datetime import date, datetime, timedelta

from store import AppError, iso, new_id, now_local

LOGIN_BASE = 5
LOGIN_STEP = 1
LOGIN_CAP = 15
COMBO_STEP = 0.05
COMBO_CAP = 1.5
COMMIT_POINTS = 3
COMMIT_DAILY_CAP = 5
COMMIT_WINDOW_DAYS = 365
COMMIT_SCAN_SECONDS = 120
LEVEL_BASE = 100
LEVEL_STEP = 50
LEVEL_TITLES = [(1, "Spark"), (5, "Pulse"), (10, "Current"), (15, "Surge"), (20, "Storm"), (30, "Tempest")]

BADGES = [
    ("first-item", "First item", "Finish one work item", "work", "items_done", 1),
    ("items-10", "Ten down", "Finish 10 work items", "work", "items_done", 10),
    ("items-50", "Fifty down", "Finish 50 work items", "work", "items_done", 50),
    ("items-100", "Century", "Finish 100 work items", "work", "items_done", 100),
    ("items-250", "Quarter thousand", "Finish 250 work items", "work", "items_done", 250),
    ("unassisted-10", "No hints", "Finish 10 items unassisted", "work", "unassisted", 10),
    ("unassisted-50", "Own two hands", "Finish 50 items unassisted", "work", "unassisted", 50),
    ("hard-1", "First hard one", "Finish a hard item", "work", "hard_done", 1),
    ("hard-10", "Hard ten", "Finish 10 hard items", "work", "hard_done", 10),
    ("tracks-all", "All tracks", "Finish an item in every track", "work", "tracks_touched", 7),
    ("reviews-25", "It sticks", "Complete 25 spaced reviews", "review", "reviews", 25),
    ("reviews-100", "Long memory", "Complete 100 spaced reviews", "review", "reviews", 100),
    ("quiz-1", "First pass", "Pass a quiz", "quiz", "quizzes_passed", 1),
    ("quiz-10", "Ten passes", "Pass 10 quizzes", "quiz", "quizzes_passed", 10),
    ("quiz-perfect", "Clean sheet", "Score 100 on a quiz", "quiz", "perfect_quizzes", 1),
    ("streak-7", "Week of work", "Reach a 7 day study streak", "streak", "streak_longest", 7),
    ("streak-30", "Month of work", "Reach a 30 day study streak", "streak", "streak_longest", 30),
    ("streak-100", "Hundred days", "Reach a 100 day study streak", "streak", "streak_longest", 100),
    ("login-7", "Seven check-ins", "Check in 7 days in a row", "streak", "login_longest", 7),
    ("login-30", "Thirty check-ins", "Check in 30 days in a row", "streak", "login_longest", 30),
    ("blocks-10", "Ten blocks", "Complete 10 focus blocks", "focus", "blocks", 10),
    ("blocks-50", "Fifty blocks", "Complete 50 focus blocks", "focus", "blocks", 50),
    ("hours-10", "Ten hours", "Log 10 hours of study", "focus", "hours", 10),
    ("hours-50", "Fifty hours", "Log 50 hours of study", "focus", "hours", 50),
    ("hours-100", "Hundred hours", "Log 100 hours of study", "focus", "hours", 100),
    ("commits-10", "Ten commits", "Make 10 commits", "code", "commits", 10),
    ("commits-50", "Fifty commits", "Make 50 commits", "code", "commits", 50),
    ("commits-100", "Hundred commits", "Make 100 commits", "code", "commits", 100),
    ("level-5", "Pulse", "Reach level 5", "level", "level", 5),
    ("level-10", "Current", "Reach level 10", "level", "level", 10),
    ("level-20", "Storm", "Reach level 20", "level", "level", 20),
    ("redeem-1", "Earned it", "Redeem a reward from the shop", "level", "redeemed", 1),
]


def level_for(xp):
    level, rest, need = 1, max(0, int(xp)), LEVEL_BASE
    while rest >= need:
        rest -= need
        level += 1
        need = LEVEL_BASE + LEVEL_STEP * (level - 1)
    return level, rest, need


def level_title(level):
    title = LEVEL_TITLES[0][1]
    for at, name in LEVEL_TITLES:
        if level >= at:
            title = name
    return title


def login_bonus(streak):
    return min(LOGIN_CAP, LOGIN_BASE + LOGIN_STEP * (max(1, streak) - 1))


def combo(streak):
    if streak < 1:
        return 1.0
    return round(min(COMBO_CAP, 1 + COMBO_STEP * (streak - 1)), 2)


def git_commits(root, days=COMMIT_WINDOW_DAYS):
    git = shutil.which("git")
    if not git or not (root / ".git").exists():
        return None

    def run(*args):
        try:
            out = subprocess.run([git, "-C", str(root), *args], capture_output=True, text=True, encoding="utf-8",
                                 errors="replace", timeout=8)
        except (OSError, subprocess.TimeoutExpired):
            return None
        return out.stdout if out.returncode == 0 else None

    log = run("log", "--no-merges", f"--since={int(days)}.days", "--pretty=format:%H%x1f%aI%x1f%ae%x1f%an%x1f%s")
    if log is None:
        return None
    email = (run("config", "user.email") or "").strip().lower()
    name = (run("config", "user.name") or "").strip().lower()
    out = []
    for line in log.splitlines():
        parts = line.split("\x1f")
        if len(parts) != 5:
            continue
        sha, when, mail, who, subject = parts
        if (email or name) and mail.strip().lower() != email and who.strip().lower() != name:
            continue
        try:
            stamp = datetime.fromisoformat(when)
        except ValueError:
            continue
        out.append({"hash": sha, "day": stamp.astimezone().date().isoformat(), "subject": subject[:160]})
    return out


class Rewards:
    def __init__(self, store, commits=None):
        self.store = store
        self.db = store.db
        self.lock = threading.Lock()
        self._commits = commits or (lambda: git_commits(store.root))
        self._scanned = 0.0
        self.git_available = False

    def _checkin_row(self, day):
        row = self.db.one("SELECT day, at, bonus, streak FROM checkins WHERE day = ?", (day.isoformat(),))
        return dict(row) if row else None

    def login_streak(self, day):
        row = self._checkin_row(day)
        return int(row["streak"]) if row else 0

    def multiplier(self, day):
        return combo(self.login_streak(day))

    def checkin(self, now=None):
        now = now or now_local()
        today = now.date()
        row = self._checkin_row(today)
        if row:
            return row, False
        prev = self._checkin_row(today - timedelta(days=1))
        streak = int(prev["streak"]) + 1 if prev else 1
        bonus = login_bonus(streak)
        self.db.run("INSERT OR IGNORE INTO checkins (day, at, bonus, streak) VALUES (?,?,?,?)",
                    (today.isoformat(), iso(now), bonus, streak))
        self.store.motivation.award("", "", "login", bonus, f"Day {streak} check-in", today)
        return self._checkin_row(today), True

    def sync_commits(self, now=None, force=False):
        now = now or now_local()
        if not force and time.monotonic() - self._scanned < COMMIT_SCAN_SECONDS:
            return 0
        self._scanned = time.monotonic()
        found = self._commits()
        self.git_available = found is not None
        if not found:
            return 0
        have = {r["hash"] for r in self.db.all("SELECT hash FROM commits")}
        paid = {r["day"]: int(r["n"]) for r in
                self.db.all("SELECT day, COUNT(*) AS n FROM commits WHERE points > 0 GROUP BY day")}
        added = 0
        for c in sorted(found, key=lambda c: c["day"]):
            if c["hash"] in have:
                continue
            have.add(c["hash"])
            pts = COMMIT_POINTS if paid.get(c["day"], 0) < COMMIT_DAILY_CAP else 0
            self.db.run("INSERT OR IGNORE INTO commits (hash, day, subject, points) VALUES (?,?,?,?)",
                        (c["hash"], c["day"], c["subject"], pts))
            if pts:
                paid[c["day"]] = paid.get(c["day"], 0) + 1
                self.store.motivation.award("", c["hash"][:7], "commit", pts, c["subject"], date.fromisoformat(c["day"]))
            added += 1
        return added

    def touch(self, now=None):
        now = now or now_local()
        with self.lock:
            self.checkin(now)
            self.sync_commits(now)

    def xp(self):
        row = self.db.one("SELECT COALESCE(SUM(points), 0) AS n FROM points")
        return int(row["n"])

    def spent(self):
        row = self.db.one("SELECT COALESCE(SUM(cost), 0) AS n FROM redemptions")
        return int(row["n"])

    def level(self, xp=None):
        xp = self.xp() if xp is None else xp
        level, into, need = level_for(xp)
        return {"level": level, "title": level_title(level), "into": into, "need": need,
                "pct": round(100 * into / need, 1) if need else 0, "to_next": need - into,
                "next_title": level_title(level + 1)}

    def _login_state(self, today):
        rows = {r["day"]: dict(r) for r in self.db.all("SELECT day, bonus, streak FROM checkins")}
        row = rows.get(today.isoformat())
        streak = int(row["streak"]) if row else 0
        days = []
        for i in range(13, -1, -1):
            d = today - timedelta(days=i)
            days.append({"date": d.isoformat(), "checked": d.isoformat() in rows, "today": d == today})
        return {"streak": streak, "longest": max((int(r["streak"]) for r in rows.values()), default=0),
                "total_days": len(rows), "checked_today": row is not None,
                "bonus_today": int(row["bonus"]) if row else 0, "next_bonus": login_bonus(streak + 1),
                "multiplier": combo(streak), "next_multiplier": combo(streak + 1),
                "max_multiplier": COMBO_CAP, "days": days}

    def _commit_state(self, today):
        week = today - timedelta(days=today.weekday())
        rows = [dict(r) for r in self.db.all("SELECT hash, day, subject, points FROM commits ORDER BY day DESC, rowid DESC")]
        today_n = sum(1 for r in rows if r["day"] == today.isoformat())
        return {"available": self.git_available, "today": today_n,
                "week": sum(1 for r in rows if r["day"] >= week.isoformat()), "total": len(rows),
                "points_each": COMMIT_POINTS, "daily_cap": COMMIT_DAILY_CAP,
                "capped_today": today_n >= COMMIT_DAILY_CAP,
                "recent": [{"hash": r["hash"][:7], "day": r["day"], "subject": r["subject"], "points": r["points"]}
                           for r in rows[:8]]}

    def stats(self, active=None, today=None):
        today = today or now_local().date()
        db = self.db
        items, _ = self.store.work.items()
        done = [dict(r) for r in db.all("SELECT item_id, track, assisted FROM progress WHERE first_done IS NOT NULL")]
        attempts = self.store.attempts()
        sessions = self.store.sessions()
        streak = self.store.motivation.streak(active or set(), today, self.store.settings()["week_days"])
        return {
            "items_done": len(done),
            "unassisted": sum(1 for r in done if r["assisted"] == 0),
            "hard_done": sum(1 for r in done if (items.get(r["item_id"]) or {}).get("difficulty") == "hard"),
            "tracks_touched": len({r["track"] for r in done}),
            "reviews": int(db.one("SELECT COUNT(*) AS n FROM points WHERE kind = 'review'")["n"]),
            "quizzes_passed": sum(1 for a in attempts if a.get("passed")),
            "perfect_quizzes": sum(1 for a in attempts if a.get("passed") and float(a.get("score") or 0) >= 100),
            "blocks": sum(1 for s in sessions if s.get("kind") == "focus" and s.get("outcome") in ("completed", "overtime")),
            "hours": round(sum(int(s.get("seconds") or 0) for s in sessions) / 3600, 1),
            "sessions": len(sessions),
            "commits": int(db.one("SELECT COUNT(*) AS n FROM commits")["n"]),
            "streak": streak["days"],
            "streak_longest": streak["longest"],
            "login_longest": int(db.one("SELECT COALESCE(MAX(streak), 0) AS n FROM checkins")["n"]),
            "level": level_for(self.xp())[0],
            "redeemed": int(db.one("SELECT COUNT(*) AS n FROM redemptions")["n"]),
        }

    def badges(self, stats, today):
        unlocked = self.db.get_json("badges", {})
        unlocked = unlocked if isinstance(unlocked, dict) else {}
        seen = self.db.get_json("badges_seen", [])
        seen = set(seen) if isinstance(seen, list) else set()
        changed = False
        out = []
        for bid, title, desc, group, key, target in BADGES:
            value = stats.get(key, 0)
            if value >= target and bid not in unlocked:
                unlocked[bid] = today.isoformat()
                changed = True
            got = bid in unlocked
            out.append({"id": bid, "title": title, "description": desc, "group": group,
                        "value": min(value, target) if not got else target, "target": target,
                        "unlocked": got, "unlocked_on": unlocked.get(bid), "fresh": got and bid not in seen})
        if changed:
            self.db.set_json("badges", unlocked)
        return out

    def ack(self, badges=None, level=None):
        if badges:
            seen = self.db.get_json("badges_seen", [])
            seen = set(seen) if isinstance(seen, list) else set()
            known = {b[0] for b in BADGES}
            seen.update(b for b in badges if isinstance(b, str) and b in known)
            self.db.set_json("badges_seen", sorted(seen))
        if level is not None:
            try:
                level = int(level)
            except (TypeError, ValueError):
                raise AppError("level must be a number")
            self.db.set_json("level_seen", max(level, int(self.db.get_json("level_seen", 1) or 1)))
        return {"ok": True}

    def shop(self):
        return [dict(r) for r in self.db.all("SELECT id, title, cost, note, created FROM shop ORDER BY cost, seq")]

    def redemptions(self, limit=20):
        return [dict(r) for r in
                self.db.all("SELECT id, reward, title, cost, at FROM redemptions ORDER BY seq DESC LIMIT ?", (limit,))]

    def _clean_reward(self, data):
        title = str(data.get("title") or "").strip()[:80]
        if not title:
            raise AppError("'title' is required")
        cost = data.get("cost")
        if isinstance(cost, bool) or not isinstance(cost, int) or not 1 <= cost <= 100000:
            raise AppError("cost must be a whole number between 1 and 100000")
        return title, cost, str(data.get("note") or "").strip()[:200]

    def save_reward(self, data, rid=None):
        title, cost, note = self._clean_reward(data)
        with self.db.tx() as db:
            if rid:
                if not db.one("SELECT id FROM shop WHERE id = ?", (rid,)):
                    raise AppError("no such reward", 404, "not_found")
                db.run("UPDATE shop SET title = ?, cost = ?, note = ? WHERE id = ?", (title, cost, note, rid))
            else:
                db.run("INSERT INTO shop (id, title, cost, note, created, seq) VALUES (?,?,?,?,?,?)",
                       (new_id(), title, cost, note, iso(now_local()), db.next_seq("shop")))
        return {"shop": self.shop()}

    def delete_reward(self, rid):
        if not self.db.one("SELECT id FROM shop WHERE id = ?", (rid,)):
            raise AppError("no such reward", 404, "not_found")
        self.db.run("DELETE FROM shop WHERE id = ?", (rid,))
        return {"shop": self.shop()}

    def redeem(self, rid, now=None):
        now = now or now_local()
        with self.db.tx() as db:
            row = db.one("SELECT id, title, cost FROM shop WHERE id = ?", (rid,))
            if not row:
                raise AppError("no such reward", 404, "not_found")
            balance = self.xp() - self.spent()
            if balance < row["cost"]:
                raise AppError(f"{row['cost'] - balance} more points needed", 409, "not_enough")
            db.run("INSERT INTO redemptions (id, reward, title, cost, at, seq) VALUES (?,?,?,?,?,?)",
                   (new_id(), row["id"], row["title"], row["cost"], iso(now), db.next_seq("redemptions")))
        return {"balance": self.xp() - self.spent(), "redemptions": self.redemptions()}

    def refund(self, rid):
        if not self.db.one("SELECT id FROM redemptions WHERE id = ?", (rid,)):
            raise AppError("no such redemption", 404, "not_found")
        self.db.run("DELETE FROM redemptions WHERE id = ?", (rid,))
        return {"balance": self.xp() - self.spent(), "redemptions": self.redemptions()}

    def ledger(self, limit=40):
        return [dict(r) for r in self.db.all(
            "SELECT day, track, item, kind, points, bonus, detail FROM points ORDER BY seq DESC LIMIT ?", (limit,))]

    def state(self, active=None, now=None):
        now = now or now_local()
        today = now.date()
        self.touch(now)
        xp = self.xp()
        spent = self.spent()
        level = self.level(xp)
        stats = self.stats(active, today)
        stats["level"] = level["level"]
        badges = self.badges(stats, today)
        seen_level = int(self.db.get_json("level_seen", 1) or 1)
        sources = {k: 0 for k in ("item", "review", "quiz", "login", "commit")}
        for r in self.db.all("SELECT kind, SUM(points) AS n FROM points GROUP BY kind"):
            sources[r["kind"]] = int(r["n"] or 0)
        day = {k: 0 for k in ("item", "review", "quiz", "login", "commit")}
        day_points = 0
        for r in self.db.all("SELECT kind, COUNT(*) AS n, SUM(points) AS p FROM points WHERE day = ? GROUP BY kind",
                             (today.isoformat(),)):
            day[r["kind"]] = int(r["n"] or 0)
            day_points += int(r["p"] or 0)
        return {
            "xp": xp, "spent": spent, "balance": xp - spent, "level": level,
            "today": {"points": day_points, "counts": day},
            "login": self._login_state(today),
            "commits": self._commit_state(today),
            "badges": badges,
            "fresh": {"badges": [b["id"] for b in badges if b["fresh"]],
                      "level": level["level"] if level["level"] > seen_level else None},
            "sources": sources,
            "ledger": self.ledger(),
            "shop": self.shop(),
            "redemptions": self.redemptions(),
            "stats": stats,
        }
