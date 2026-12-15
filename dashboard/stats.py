from datetime import date, timedelta

from store import TRACKS, AppError, now_local, parse_dt

GRADED = ("passed", "failed")


def _day(stamp):
    return str(stamp or "")[:10]


def minutes_by_day(sessions):
    out = {}
    for s in sessions:
        day = _day(s.get("start"))
        if day:
            out[day] = out.get(day, 0) + int(s.get("seconds") or 0) / 60
    return out


def target_for(day, settings):
    return settings["target_weekend_min"] if day.weekday() >= 5 else settings["target_weekday_min"]


def active_days(sessions, attempts):
    seconds = {}
    for s in sessions:
        day = _day(s.get("start"))
        seconds[day] = seconds.get(day, 0) + int(s.get("seconds") or 0)
    days = {d for d, sec in seconds.items() if d and sec >= 60}
    days.update(_day(a.get("finished")) for a in attempts if a.get("finished"))
    return days


def streak(sessions, attempts, today):
    days = active_days(sessions, attempts)
    cursor = today if today.isoformat() in days else today - timedelta(days=1)
    count = 0
    while cursor.isoformat() in days:
        count += 1
        cursor -= timedelta(days=1)
    return count


def longest_streak(sessions, attempts):
    best = run = 0
    prev = None
    for raw in sorted(active_days(sessions, attempts)):
        try:
            day = date.fromisoformat(raw)
        except ValueError:
            continue
        run = run + 1 if prev and day - prev == timedelta(days=1) else 1
        best = max(best, run)
        prev = day
    return best


def active_set(store):
    return active_days(store.sessions(), store.attempts()) | store.work.done_days()


def _topic_view(bank, state):
    return {"topic": bank["topic"], "track": bank["track"], "title": bank["title"], "phase": bank["phase"],
            "order": bank["order"], "est_hours": bank["est_hours"], "plan_ref": bank["plan_ref"],
            "draw": bank["draw"], "time_limit_min": bank["time_limit_min"], "pass_mark": bank["pass_mark"],
            "questions": len(bank["questions"]), **state}


def track_summaries(store, engine, now):
    banks, _ = store.banks()
    states = engine.topic_states(now)
    seconds = {t: 0 for t in TRACKS}
    for s in store.sessions():
        if s.get("track") in seconds:
            seconds[s["track"]] += int(s.get("seconds") or 0)
    out = []
    for track in TRACKS:
        topics = sorted((b for b in banks.values() if b["track"] == track),
                        key=lambda b: (b["order"], b["topic"]))
        phases = []
        for bank in topics:
            if not phases or phases[-1]["name"] != bank["phase"]:
                phases.append({"name": bank["phase"], "total": 0, "passed": 0, "topics": []})
            phases[-1]["total"] += 1
            phases[-1]["passed"] += 1 if states[bank["topic"]]["passed"] else 0
            phases[-1]["topics"].append(_topic_view(bank, states[bank["topic"]]))
        passed = sum(p["passed"] for p in phases)
        nxt = next((b for b in topics if not states[b["topic"]]["passed"]), None)
        out.append({
            "track": track, "total": len(topics), "passed": passed,
            "mastery": round(100 * passed / len(topics), 1) if topics else 0,
            "hours": round(seconds[track] / 3600, 2),
            "est_hours": round(sum(b["est_hours"] for b in topics), 1),
            "questions": sum(len(b["questions"]) for b in topics),
            "phases": phases,
            "next": _topic_view(nxt, states[nxt["topic"]]) if nxt else None,
        })
    return out


def overview(store, engine, now=None):
    now = now or now_local()
    today = now.date()
    settings = store.settings()
    sessions = store.sessions()
    attempts = store.attempts()
    by_day = minutes_by_day(sessions)
    week_start = today - timedelta(days=today.weekday())
    week_minutes = sum(m for d, m in by_day.items() if week_start.isoformat() <= d <= today.isoformat())
    tracks = track_summaries(store, engine, now)
    recheck = []
    for t in tracks:
        for phase in t["phases"]:
            recheck += [x for x in phase["topics"] if x["status"] == "recheck_due"]
        t.pop("questions")
        for phase in t["phases"]:
            phase.pop("topics")
    recheck.sort(key=lambda x: x["recheck_on"])
    _, warnings = store.banks()
    warnings = warnings + store.work.items()[1]
    moti = store.motivation
    active = active_days(sessions, attempts) | store.work.done_days()
    if store.rewards:
        store.rewards.touch(now)
    streak_state = moti.streak(active, today, settings["week_days"])
    plan = moti.plan(today)
    if plan:
        try:
            plan["item"] = store.work._slim(store.work.item(plan["item"], today))
        except AppError:
            plan = None
    return {
        "today": {"date": today.isoformat(), "minutes": round(by_day.get(today.isoformat(), 0), 1),
                  "target": target_for(today, settings), "streak": streak_state["days"],
                  "longest_streak": streak_state["longest"],
                  "week_minutes": round(week_minutes, 1), "blocks": store.blocks_today(now)},
        "streak": streak_state,
        "score": moti.score(today),
        "assisted": moti.assisted_ratio(),
        "plan": plan,
        "week_plan": moti.week_plan(today),
        "timer": store.timer(now),
        "due_reviews": store.work.due_reviews(today),
        "recheck": recheck,
        "tracks": tracks,
        "warnings": len(warnings),
    }


def track_detail(store, engine, track, now=None):
    if track not in TRACKS:
        raise AppError("unknown track", 404, "not_found")
    return next(t for t in track_summaries(store, engine, now or now_local()) if t["track"] == track)


def topic_index(store):
    banks, _ = store.banks()
    out = {t: [] for t in TRACKS}
    for bank in sorted(banks.values(), key=lambda b: (b["order"], b["topic"])):
        out[bank["track"]].append({"topic": bank["topic"], "title": bank["title"], "order": bank["order"]})
    return out


def health(store):
    banks, warnings = store.banks()
    tracks = []
    for track in TRACKS:
        mine = [b for b in banks.values() if b["track"] == track]
        kinds = {"mcq": 0, "short": 0, "code": 0, "explain": 0}
        for b in mine:
            for q in b["questions"]:
                kinds[q["type"]] += 1
        tracks.append({"track": track, "topics": len(mine), "questions": sum(kinds.values()),
                       "types": kinds, "est_hours": round(sum(b["est_hours"] for b in mine), 1)})
    _, work_warnings = store.work.items()
    return {"tracks": tracks, "warnings": warnings + work_warnings, "demo": store.demo,
            "paths": {"banks": str(store.banks_dir), "database": str(store.db_path)}}


def analytics(store, engine, now=None):
    now = now or now_local()
    today = now.date()
    sessions = store.sessions()
    attempts = sorted(store.attempts(), key=lambda a: a.get("finished") or "")
    banks, _ = store.banks()
    by_day = minutes_by_day(sessions)
    monday = today - timedelta(days=today.weekday())

    heat_start = monday - timedelta(weeks=25)
    heatmap = []
    cursor = heat_start
    while cursor <= today:
        heatmap.append({"date": cursor.isoformat(), "minutes": round(by_day.get(cursor.isoformat(), 0))})
        cursor += timedelta(days=1)

    weeks = []
    for i in range(11, -1, -1):
        start = monday - timedelta(weeks=i)
        weeks.append({"week_start": start.isoformat(), "hours": {t: 0.0 for t in TRACKS}})
    index = {w["week_start"]: w for w in weeks}
    recent_cut = (today - timedelta(days=27)).isoformat()
    recent_hours = {t: 0.0 for t in TRACKS}
    for s in sessions:
        track, day = s.get("track"), _day(s.get("start"))
        if track not in recent_hours or not day:
            continue
        hours = int(s.get("seconds") or 0) / 3600
        try:
            d = date.fromisoformat(day)
        except ValueError:
            continue
        wk = (d - timedelta(days=d.weekday())).isoformat()
        if wk in index:
            index[wk]["hours"][track] += hours
        if recent_cut <= day <= today.isoformat():
            recent_hours[track] += hours
    for w in weeks:
        w["hours"] = {t: round(h, 2) for t, h in w["hours"].items()}

    def title(topic):
        return banks[topic]["title"] if topic in banks else str(topic)

    graded = [a for a in attempts if a.get("status") in GRADED]
    trend = [{"finished": a["finished"], "score": a.get("score") or 0, "passed": bool(a.get("passed")),
              "topic": a.get("topic"), "title": title(a.get("topic")), "track": a.get("track")}
             for a in graded[-40:]]

    by_diff = {str(d): {"n": 0, "correct": 0.0} for d in (1, 2, 3)}
    by_type = {t: {"n": 0, "correct": 0.0} for t in ("mcq", "short", "code", "explain")}
    for a in graded:
        for p in a.get("per_question") or []:
            for table, key in ((by_diff, str(p.get("difficulty"))), (by_type, p.get("type"))):
                if key in table:
                    table[key]["n"] += 1
                    table[key]["correct"] += float(p.get("correct") or 0)

    def accuracy(table):
        return [{"key": k, "n": v["n"], "accuracy": round(100 * v["correct"] / v["n"], 1) if v["n"] else None}
                for k, v in table.items()]

    latest = {}
    counts = {}
    for a in graded:
        latest[a.get("topic")] = a
        counts[a.get("topic")] = counts.get(a.get("topic"), 0) + 1
    weakest = sorted(latest.values(), key=lambda a: (a.get("score") or 0, a.get("finished") or ""))[:8]
    weakest = [{"topic": a.get("topic"), "title": title(a.get("topic")), "track": a.get("track"),
                "score": a.get("score") or 0, "finished": a.get("finished"), "attempts": counts[a.get("topic")],
                "available": a.get("topic") in banks} for a in weakest]

    summaries = track_summaries(store, engine, now)
    pace = []
    for t in summaries:
        remaining = sum(x["est_hours"] for p in t["phases"] for x in p["topics"] if not x["passed"])
        weekly = recent_hours[t["track"]] / 4
        finish = None
        weeks_left = None
        if t["total"] and remaining == 0:
            finish = today.isoformat()
            weeks_left = 0
        elif weekly > 0:
            weeks_left = round(remaining / weekly, 1)
            if weeks_left <= 520:
                finish = (today + timedelta(days=round(weeks_left * 7))).isoformat()
        pace.append({"track": t["track"], "remaining_hours": round(remaining, 1), "weekly_hours": round(weekly, 2),
                     "weeks_left": weeks_left, "finish": finish, "total": t["total"]})

    cut30 = now - timedelta(days=30)
    violations = [a for a in attempts if a.get("status") == "violation"]
    counts_by_status = {}
    for a in attempts:
        counts_by_status[a.get("status")] = counts_by_status.get(a.get("status"), 0) + 1
    return {
        "heatmap": heatmap,
        "weeks": weeks,
        "trend": trend,
        "radar": [{"track": t["track"], "mastery": t["mastery"], "passed": t["passed"], "total": t["total"]}
                  for t in summaries],
        "by_difficulty": accuracy(by_diff),
        "by_type": accuracy(by_type),
        "weakest": weakest,
        "pace": pace,
        "violations": {"total": len(violations),
                       "last_30_days": sum(1 for a in violations if parse_dt(a["finished"]) >= cut30),
                       "recent": [{"finished": a["finished"], "reason": a.get("violation"),
                                   "title": title(a.get("topic"))} for a in violations[-5:][::-1]]},
        "attempts": {"total": len(attempts), "by_status": counts_by_status},
        "totals": {"hours": round(sum(int(s.get("seconds") or 0) for s in sessions) / 3600, 1),
                   "sessions": len(sessions)},
    }
