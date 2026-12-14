import random
import re
import sys
import uuid
from datetime import timedelta
from pathlib import Path

from motivation import quiz_points
from store import AppError, iso, new_id, now_local, parse_dt

GRADED = ("passed", "failed")


def _default_runner():
    quiz_dir = str(Path(__file__).resolve().parent.parent / "quiz")
    if quiz_dir not in sys.path:
        sys.path.insert(0, quiz_dir)
    from runner import run_code
    return run_code


def normalise(text):
    return " ".join(str(text).split()).lower()


def grade_mcq(question, perm, choice):
    if isinstance(choice, bool) or not isinstance(choice, int) or not 0 <= choice < len(perm):
        return 0.0
    return 1.0 if perm[choice] == question["answer"] else 0.0


def grade_short(question, answer):
    if answer is None or not str(answer).strip():
        return 0.0
    text = str(answer)
    match = question["match"]
    if match == "exact":
        return 1.0 if normalise(text) in {normalise(a) for a in question["accept"]} else 0.0
    if match == "regex":
        for pattern in question["accept"]:
            try:
                if re.fullmatch(str(pattern), text.strip(), re.IGNORECASE):
                    return 1.0
            except re.error:
                continue
        return 0.0
    try:
        value = float(text.strip().replace(",", ""))
    except ValueError:
        return 0.0
    tol = question.get("tol") or 0
    return 1.0 if any(abs(value - a) <= tol for a in question["accept"]) else 0.0


def grade_code(question, source, runner):
    tests = question["tests"]
    if not isinstance(source, str) or not source.strip():
        return 0.0, [{"passed": False, "error": "no answer"} for _ in tests]
    try:
        results = runner(question, source)
    except Exception as exc:
        results = [{"passed": False, "error": f"runner failed: {exc}"} for _ in tests]
    ok = len(results) == len(tests) and all(r.get("passed") for r in results)
    return (1.0 if ok else 0.0), results


def client_question(question, perm=None):
    out = {"id": question["id"], "type": question["type"],
           "difficulty": question["difficulty"], "prompt": question["prompt"]}
    if question["type"] == "mcq":
        options = question.get("options") or []
        order = list(perm) if perm else list(range(len(options)))
        out["options"] = [options[i] for i in order]
    elif question["type"] == "short":
        out["answer_kind"] = "number" if question["match"] == "number" else "text"
    elif question["type"] == "code":
        out["starter"] = question.get("starter") or ""
    return out


class Engine:
    GRACE_S = 5
    ABANDON_AFTER_S = 60
    REVIEW_WINDOW_S = 1800

    def __init__(self, store, runner=None, rng=None):
        self.store = store
        self.runner = runner or _default_runner()
        self.rng = rng or random.Random()

    def topic_states(self, now=None):
        now = now or now_local()
        settings = self.store.settings()
        banks, _ = self.store.banks()
        seconds = {}
        for s in self.store.sessions():
            if s.get("topic"):
                seconds[s["topic"]] = seconds.get(s["topic"], 0) + int(s.get("seconds") or 0)
        by_topic = {}
        for a in self.store.attempts():
            by_topic.setdefault(a.get("topic"), []).append(a)
        states = {}
        for topic in banks:
            states[topic] = self._state(by_topic.get(topic, []), seconds.get(topic, 0), settings, now)
        return states

    def _state(self, attempts, seconds, settings, now):
        attempts = sorted(attempts, key=lambda a: a.get("finished") or "")
        scores = [a.get("score") or 0 for a in attempts if a.get("status") in GRADED]
        state = {"status": "not_started", "passed": False, "attempts": len(attempts),
                 "best": max(scores) if scores else None, "last_score": None, "last_status": None,
                 "last_finished": None, "locked_until": None, "recheck_on": None, "seconds": seconds}
        if not attempts:
            if seconds > 0:
                state["status"] = "in_progress"
            return state
        last = attempts[-1]
        finished = parse_dt(last["finished"])
        state.update(last_score=last.get("score"), last_status=last.get("status"), last_finished=last["finished"])
        if last.get("passed"):
            run = 0
            for a in reversed(attempts):
                if not a.get("passed"):
                    break
                run += 1
            days = settings["recheck_days"]
            due = finished + timedelta(days=days[min(run, len(days)) - 1])
            state["passed"] = True
            state["recheck_on"] = iso(due)
            state["status"] = "recheck_due" if now >= due else "passed"
        else:
            state["status"] = "failed"
            until = finished + timedelta(hours=settings["cooldown_hours"])
            if now < until:
                state["locked_until"] = iso(until)
        return state

    def info(self, topic, now=None):
        now = now or now_local()
        self.sweep(now)
        bank = self._bank(topic)
        state = self.topic_states(now)[topic]
        kinds = {}
        for q in bank["questions"]:
            kinds[q["type"]] = kinds.get(q["type"], 0) + 1
        with self.store.lock:
            active = any(a["topic"] == topic and a["phase"] == "active"
                         for a in self.store.active_attempts().values())
        return {"topic": topic, "track": bank["track"], "title": bank["title"], "phase": bank["phase"],
                "draw": bank["draw"], "pool": len(bank["questions"]), "types": kinds,
                "time_limit_min": bank["time_limit_min"], "pass_mark": bank["pass_mark"],
                "cooldown_hours": self.store.settings()["cooldown_hours"],
                "state": state, "attempt_open": active}

    def _bank(self, topic):
        banks, _ = self.store.banks()
        if topic not in banks:
            raise AppError("no quiz bank for this topic", 404, "not_found")
        return banks[topic]

    def start(self, topic, now=None):
        now = now or now_local()
        bank = self._bank(topic)
        self.sweep(now)
        with self.store.lock:
            active = self.store.active_attempts()
            for act in list(active.values()):
                if act["topic"] == topic and act["phase"] == "active":
                    self._finalize(active, act, now, status="violation",
                                   violation="attempt reopened in a second tab or after a reload")
                    raise AppError("An attempt for this topic was already open. It has been ended as a violation.",
                                   409, "violation")
                if act["topic"] == topic:
                    raise AppError("The last attempt on this topic is still being marked. Finish ticking its "
                                   "rubric, or wait until the marking window closes.", 409, "in_review",
                                   review_deadline=act.get("review_deadline") or act["deadline"])
            state = self.topic_states(now)[topic]
            if state["locked_until"]:
                raise AppError("This topic is locked after a failed attempt.", 423, "cooldown",
                               locked_until=state["locked_until"])
            drawn = self.rng.sample(bank["questions"], bank["draw"])
            perms = {}
            for q in drawn:
                if q["type"] == "mcq":
                    perm = list(range(len(q["options"])))
                    self.rng.shuffle(perm)
                    perms[q["id"]] = perm
            limit = int(bank["time_limit_min"] * 60)
            act = {
                "id": new_id(), "token": uuid.uuid4().hex, "topic": topic, "track": bank["track"],
                "title": bank["title"], "pass_mark": bank["pass_mark"], "phase": "active",
                "started": iso(now), "deadline": iso(now + timedelta(seconds=limit)),
                "questions": drawn, "perms": perms,
            }
            active[act["id"]] = act
            self.store.save_active_attempts(active)
        return {
            "attempt_id": act["id"], "token": act["token"], "topic": topic, "track": bank["track"],
            "title": bank["title"], "pass_mark": bank["pass_mark"], "started": act["started"],
            "deadline": act["deadline"], "seconds_left": limit,
            "questions": [client_question(q, perms.get(q["id"])) for q in drawn],
        }

    def _active(self, active, attempt_id, token):
        act = active.get(attempt_id)
        if not act:
            raise AppError("this attempt is not open", 404, "not_open")
        if act["token"] != token:
            raise AppError("wrong attempt token", 403, "forbidden")
        return act

    def violation(self, attempt_id, token, reason, now=None):
        now = now or now_local()
        with self.store.lock:
            active = self.store.active_attempts()
            act = active.get(attempt_id)
            if not act:
                return {"recorded": False}
            if act["token"] != token:
                raise AppError("wrong attempt token", 403, "forbidden")
            if act["phase"] != "active":
                return {"recorded": False}
            record = self._finalize(active, act, now, status="violation",
                                    violation=str(reason or "unspecified")[:200])
        return {"recorded": True, "attempt": record}

    def submit(self, attempt_id, token, answers, times=None, now=None):
        now = now or now_local()
        answers = answers if isinstance(answers, dict) else {}
        times = times if isinstance(times, dict) else {}
        with self.store.lock:
            active = self.store.active_attempts()
            act = self._active(active, attempt_id, token)
            if act["phase"] != "active":
                raise AppError("this attempt was already submitted", 409, "already_submitted")
            if now > parse_dt(act["deadline"]) + timedelta(seconds=self.GRACE_S):
                record = self._finalize(active, act, now, status="timeout")
                return {"phase": "done", "attempt": record}
            limit = (parse_dt(act["deadline"]) - parse_dt(act["started"])).total_seconds()
            act["phase"] = "grading"
            act["submitted"] = iso(now)
            act["answers"] = {q["id"]: answers.get(q["id"]) for q in act["questions"]}
            act["times"] = {q["id"]: _seconds(times.get(q["id"]), limit) for q in act["questions"]}
            self.store.save_active_attempts(active)
            questions, perms, given = act["questions"], act["perms"], dict(act["answers"])
        grades, code_results = {}, {}
        for q in questions:
            answer = given[q["id"]]
            if q["type"] == "mcq":
                grades[q["id"]] = grade_mcq(q, perms[q["id"]], answer)
            elif q["type"] == "short":
                grades[q["id"]] = grade_short(q, answer)
            elif q["type"] == "code":
                grades[q["id"]], code_results[q["id"]] = grade_code(q, answer, self.runner)
        with self.store.lock:
            active = self.store.active_attempts()
            act = active.get(attempt_id)
            if not act or act["phase"] != "grading":
                raise AppError("this attempt is not open", 404, "not_open")
            act["grades"] = grades
            act["code_results"] = code_results
            explains = [q for q in act["questions"] if q["type"] == "explain"]
            if not explains:
                return {"phase": "done", "attempt": self._finalize(active, act, now)}
            act["phase"] = "review"
            act["review_deadline"] = iso(now + timedelta(seconds=self.REVIEW_WINDOW_S))
            self.store.save_active_attempts(active)
            return {"phase": "review", "attempt_id": attempt_id, "review_deadline": act["review_deadline"],
                    "items": [{"id": q["id"], "prompt": q["prompt"], "your_answer": act["answers"][q["id"]] or "",
                               "model_answer": q["model_answer"], "rubric": q["rubric"]} for q in explains]}

    def rubric(self, attempt_id, token, ticks, now=None):
        now = now or now_local()
        ticks = ticks if isinstance(ticks, dict) else {}
        with self.store.lock:
            active = self.store.active_attempts()
            act = self._active(active, attempt_id, token)
            if act["phase"] != "review":
                raise AppError("this attempt is not waiting for a rubric", 409, "not_in_review")
            act["ticks"] = {}
            for q in act["questions"]:
                if q["type"] != "explain":
                    continue
                picked = ticks.get(q["id"])
                picked = picked if isinstance(picked, list) else []
                valid = sorted({i for i in picked
                                if isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(q["rubric"])})
                if not str(act["answers"].get(q["id"]) or "").strip():
                    valid = []
                act["ticks"][q["id"]] = valid
                act["grades"][q["id"]] = len(valid) / len(q["rubric"])
            return {"phase": "done", "attempt": self._finalize(active, act, now)}

    def sweep(self, now=None):
        now = now or now_local()
        closed = []
        with self.store.lock:
            active = self.store.active_attempts()
            for act in list(active.values()):
                deadline = parse_dt(act["deadline"])
                if act["phase"] == "active" and now > deadline + timedelta(seconds=self.ABANDON_AFTER_S):
                    closed.append(self._finalize(active, act, deadline, status="abandoned"))
                elif act["phase"] == "review" and now > parse_dt(act["review_deadline"]):
                    for q in act["questions"]:
                        act["grades"].setdefault(q["id"], 0.0)
                    closed.append(self._finalize(active, act, parse_dt(act["review_deadline"])))
                elif act["phase"] == "grading" and now > deadline + timedelta(seconds=600):
                    closed.append(self._finalize(active, act, deadline, status="abandoned"))
        return closed

    def _finalize(self, active, act, now, status=None, violation=None):
        graded = status is None
        grades = act.get("grades", {}) if graded else {}
        times = act.get("times", {})
        per_question = []
        if graded:
            for q in act["questions"]:
                per_question.append({"id": q["id"], "type": q["type"], "difficulty": q["difficulty"],
                                     "correct": round(float(grades.get(q["id"], 0.0)), 4),
                                     "seconds": times.get(q["id"], 0)})
        score = 0.0
        if per_question:
            score = round(100 * sum(p["correct"] for p in per_question) / len(per_question), 1)
        passed = graded and score >= act["pass_mark"]
        if graded:
            status = "passed" if passed else "failed"
        started = parse_dt(act["started"])
        end = parse_dt(act["submitted"]) if graded and act.get("submitted") else now
        record = {
            "id": act["id"], "topic": act["topic"], "track": act["track"], "started": act["started"],
            "finished": iso(now), "score": score, "passed": passed, "status": status,
            "violation": violation, "per_question": per_question,
            "duration_s": max(0, int((end - started).total_seconds())),
        }
        detail = {"id": act["id"], "title": act["title"], "pass_mark": act["pass_mark"], "questions": []}
        if graded:
            for q in act["questions"]:
                detail["questions"].append(self._review_item(q, act))
        self.store.append_attempt(record)
        self.store.save_review(act["id"], detail)
        if passed and getattr(self.store, "motivation", None):
            self.store.motivation.award(act["track"], act["topic"], "quiz", quiz_points(score), act["title"], now.date())
        active.pop(act["id"], None)
        self.store.save_active_attempts(active)
        return record

    def _review_item(self, q, act):
        answer = act.get("answers", {}).get(q["id"])
        item = {"id": q["id"], "type": q["type"], "prompt": q["prompt"], "explain": q.get("explain", "")}
        if q["type"] == "mcq":
            perm = act["perms"][q["id"]]
            options = [q["options"][i] for i in perm]
            valid = isinstance(answer, int) and not isinstance(answer, bool) and 0 <= answer < len(perm)
            item.update(options=options, chosen=answer if valid else None, answer=perm.index(q["answer"]))
        elif q["type"] == "short":
            item.update(your_answer="" if answer is None else str(answer), match=q["match"], accept=q["accept"])
        elif q["type"] == "code":
            item.update(your_answer=answer or "", solution=q.get("solution", ""),
                        tests=[{"expr": t["expr"], "expected": t["expected"], **r}
                               for t, r in zip(q["tests"], act.get("code_results", {}).get(q["id"], []))])
        else:
            item.update(your_answer=answer or "", model_answer=q["model_answer"], rubric=q["rubric"],
                        ticked=act.get("ticks", {}).get(q["id"], []))
        return item

    def result(self, attempt_id):
        record = next((a for a in self.store.attempts() if a.get("id") == attempt_id), None)
        if not record:
            raise AppError("attempt not found", 404, "not_found")
        detail = self.store.load_review(attempt_id) or {}
        banks, _ = self.store.banks()
        bank = banks.get(record.get("topic"))
        title = detail.get("title") or (bank["title"] if bank else record.get("topic"))
        state = self.topic_states().get(record.get("topic"))
        return {"attempt": record, "title": title, "pass_mark": detail.get("pass_mark"),
                "questions": detail.get("questions", []), "state": state}


def _seconds(value, limit):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value:
        return 0
    return int(max(0, min(value, limit)))
