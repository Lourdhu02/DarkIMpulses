import json
from datetime import date, timedelta

from store import TRACKS, AppError, iso, new_id, now_local

DIFFICULTY = {"easy": 1, "medium": 2, "hard": 3, "": 2}
TYPE_WEIGHT = {"problem": 1, "drill": 1, "topic": 1, "case": 2, "build": 2, "lab": 2}
REPAIR_WINDOW_DAYS = 2
REPAIR_COOLDOWN_DAYS = 14
COMBO_KINDS = ("item", "review", "quiz")


def monday(day):
    return day - timedelta(days=day.weekday())


def item_points(difficulty, kind, assisted, step, passed=True):
    base = 10 * DIFFICULTY.get(difficulty or "", 2) * TYPE_WEIGHT.get(kind, 1)
    if step <= 1:
        mult = 1.0
    elif passed:
        mult = 1 + 0.25 * (step - 1)
    else:
        mult = 0.5
    return int(round(base * mult * (1 if assisted else 2)))


def quiz_points(score):
    return 5 + int(float(score or 0)) // 10


class Motivation:
    def __init__(self, store):
        self.store = store
        self.db = store.db

    def award(self, track, item, kind, points, detail="", day=None):
        day = day or now_local().date()
        points = int(points)
        bonus = 0
        rewards = getattr(self.store, "rewards", None)
        if rewards and kind in COMBO_KINDS:
            bonus = int(round(points * (rewards.multiplier(day) - 1)))
        with self.db.tx() as db:
            db.run("INSERT INTO points (id, day, track, item, kind, points, bonus, detail, seq) VALUES (?,?,?,?,?,?,?,?,?)",
                   (new_id(), day.isoformat(), track, item, kind, points + bonus, bonus, detail, db.next_seq("points")))
        return points + bonus

    def points(self):
        return [dict(r) for r in
                self.db.all("SELECT day, track, item, kind, points, bonus, detail FROM points ORDER BY seq")]

    def repairs(self):
        raw = self.db.get_json("streak_repairs", [])
        return [d for d in raw if isinstance(d, str)] if isinstance(raw, list) else []

    def streak(self, active, today, week_days):
        active = set(active) | set(self.repairs())
        allowance = max(0, 7 - int(week_days))
        if not active:
            return {"days": 0, "longest": 0, "weeks": 0, "broken_on": None, "repair_available": False,
                    "repairs_left": 1, "allowance": allowance, "week": self._week(active, today, week_days)}
        first = min(date.fromisoformat(d) for d in active)
        run = best = 0
        misses = {}
        broken_on = None
        last = today if today.isoformat() in active else today - timedelta(days=1)
        cursor = first
        while cursor <= last:
            key = cursor.isoformat()
            if key in active:
                run += 1
            else:
                wk = monday(cursor)
                misses[wk] = misses.get(wk, 0) + 1
                if misses[wk] > allowance:
                    if run:
                        broken_on = cursor
                    run = 0
            best = max(best, run)
            cursor += timedelta(days=1)
        used = [d for d in self.repairs() if (today - date.fromisoformat(d)).days < REPAIR_COOLDOWN_DAYS]
        repair_available = (broken_on is not None and (today - broken_on).days <= REPAIR_WINDOW_DAYS
                            and today.isoformat() in active and not used)
        return {"days": run, "longest": best, "weeks": self._weeks(active, today, week_days),
                "broken_on": broken_on.isoformat() if broken_on else None,
                "repair_available": repair_available, "repairs_left": 0 if used else 1,
                "allowance": allowance, "week": self._week(active, today, week_days)}

    def _weeks(self, active, today, week_days):
        count = 0
        start = monday(today)
        this_week = sum(1 for i in range(7) if (start + timedelta(days=i)).isoformat() in active)
        if this_week >= week_days:
            count += 1
        start -= timedelta(weeks=1)
        while True:
            n = sum(1 for i in range(7) if (start + timedelta(days=i)).isoformat() in active)
            if n < week_days:
                break
            count += 1
            start -= timedelta(weeks=1)
        return count

    def _week(self, active, today, week_days):
        start = monday(today)
        days = []
        done = misses = 0
        for i in range(7):
            d = start + timedelta(days=i)
            key = d.isoformat()
            is_active = key in active
            future = d > today
            days.append({"date": key, "active": is_active, "today": d == today, "future": future})
            if is_active:
                done += 1
            elif d < today:
                misses += 1
        remaining = sum(1 for d in days if d["future"] or (d["today"] and not d["active"]))
        return {"start": start.isoformat(), "days": days, "done": done, "target": int(week_days),
                "rest_left": max(0, 7 - int(week_days) - misses), "on_track": done + remaining >= int(week_days)}

    def repair(self, active, today, week_days):
        state = self.streak(active, today, week_days)
        if not state["repair_available"]:
            raise AppError("no repair is available", 409, "no_repair")
        repairs = self.repairs() + [state["broken_on"]]
        self.db.set_json("streak_repairs", repairs)
        return self.streak(active, today, week_days)

    def score(self, today):
        rows = self.points()
        start = monday(today)
        last_start = start - timedelta(weeks=1)
        weeks = []
        for i in range(7, -1, -1):
            ws = start - timedelta(weeks=i)
            weeks.append({"week_start": ws.isoformat(), "points": 0})
        index = {w["week_start"]: w for w in weeks}
        by_track = {t: 0 for t in TRACKS}
        week = last_week = total = 0
        for r in rows:
            try:
                d = date.fromisoformat(r["day"])
            except ValueError:
                continue
            total += r["points"]
            ws = monday(d).isoformat()
            if ws in index:
                index[ws]["points"] += r["points"]
            if ws == start.isoformat():
                week += r["points"]
                if r["track"] in by_track:
                    by_track[r["track"]] += r["points"]
            elif ws == last_start.isoformat():
                last_week += r["points"]
        recent = [dict(r) for r in rows[-12:]][::-1]
        return {"week": week, "last_week": last_week, "total": total, "weeks": weeks,
                "by_track": [{"track": t, "points": p} for t, p in by_track.items() if p], "recent": recent}

    def assisted_ratio(self):
        out = []
        for r in self.db.all("SELECT track, COUNT(*) AS n, SUM(CASE WHEN assisted = 1 THEN 1 ELSE 0 END) AS a "
                             "FROM progress WHERE status = 'done' GROUP BY track"):
            n = int(r["n"] or 0)
            out.append({"track": r["track"], "done": n, "assisted": int(r["a"] or 0),
                        "unassisted_pct": round(100 * (n - int(r["a"] or 0)) / n) if n else 0})
        return out

    def plan(self, today):
        raw = self.db.get_json("plan_tomorrow", None)
        if not isinstance(raw, dict) or not raw.get("item"):
            return None
        try:
            when = date.fromisoformat(raw.get("date") or "")
        except ValueError:
            return None
        if when < today:
            return None
        return {"date": raw["date"], "item": raw["item"], "time": raw.get("time") or "", "is_today": when == today}

    def set_plan(self, item, time="", day=None, today=None):
        today = today or now_local().date()
        if not item:
            self.db.delete_key("plan_tomorrow")
            return None
        when = date.fromisoformat(day) if day else today + timedelta(days=1)
        if when < today:
            raise AppError("the plan date is in the past")
        time = str(time or "").strip()[:5]
        if time and not (len(time) == 5 and time[2] == ":" and time[:2].isdigit() and time[3:].isdigit()):
            raise AppError("time must look like 07:30")
        self.db.set_json("plan_tomorrow", {"date": when.isoformat(), "item": item, "time": time, "set_on": iso(now_local())})
        return self.plan(today)

    def week_plan(self, today):
        raw = self.db.get_json("week_plan", None)
        start = monday(today).isoformat()
        current = isinstance(raw, dict) and raw.get("week_start") == start
        return {"week_start": start, "set": bool(current), "minutes": int(raw.get("minutes") or 0) if current else 0,
                "note": (raw.get("note") or "") if current else "",
                "fresh_start": today.weekday() == 0 or today.day == 1, "prompt": not current}

    def set_week_plan(self, minutes, note="", today=None):
        today = today or now_local().date()
        try:
            minutes = int(minutes)
        except (TypeError, ValueError):
            raise AppError("minutes must be a number")
        if not 0 <= minutes <= 10080:
            raise AppError("minutes must be between 0 and 10080")
        self.db.set_json("week_plan", {"week_start": monday(today).isoformat(), "minutes": minutes,
                                       "note": str(note or "")[:300]})
        return self.week_plan(today)
