import json
import random
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import stats
from quizengine import Engine, client_question, grade_code, grade_mcq, grade_short
from store import AppError, Store

SECRET_KEYS = {"answer", "accept", "solution", "tests", "model_answer", "rubric", "explain", "setup", "tol", "match"}
NOW = datetime(2026, 3, 2, 10, 0, 0)


def make_bank(track="python", order=1, title="Basics", draw=6, prefix="t"):
    questions = []
    for i in range(6):
        questions.append({"id": f"{prefix}-mcq-{i}", "type": "mcq", "difficulty": 1 + i % 3,
                          "prompt": f"Pick option {i}", "options": [f"right-{i}", f"wrong-a-{i}", f"wrong-b-{i}",
                                                                    f"wrong-c-{i}"],
                          "answer": 0, "explain": "SECRET-EXPLAIN"})
    questions += [
        {"id": f"{prefix}-exact", "type": "short", "difficulty": 1, "prompt": "Complexity?", "match": "exact",
         "accept": ["O(n log n)"], "explain": "SECRET-EXPLAIN"},
        {"id": f"{prefix}-regex", "type": "short", "difficulty": 2, "prompt": "Keyword?", "match": "regex",
         "accept": ["def(ine)?"], "explain": "SECRET-EXPLAIN"},
        {"id": f"{prefix}-number", "type": "short", "difficulty": 2, "prompt": "Pi?", "match": "number",
         "accept": [3.14], "tol": 0.01, "explain": "SECRET-EXPLAIN"},
        {"id": f"{prefix}-code", "type": "code", "difficulty": 3, "prompt": "Write double(x)",
         "starter": "def double(x):\n    pass\n", "solution": "def double(x):\n    return x * 2  # SECRET-SOLUTION\n",
         "setup": "", "tests": [{"expr": "double(2)", "expected": 4}, {"expr": "double(0)", "expected": 0},
                                {"expr": "double(-1)", "expected": -2}, {"expr": "double([1])", "expected": [1, 1]}],
         "time_limit_s": 5, "explain": "SECRET-EXPLAIN"},
        {"id": f"{prefix}-explain", "type": "explain", "difficulty": 3, "prompt": "Explain it",
         "model_answer": "SECRET-MODEL", "rubric": ["SECRET-P1", "SECRET-P2", "SECRET-P3", "SECRET-P4"],
         "explain": "SECRET-EXPLAIN"},
        {"id": f"{prefix}-mcq-x", "type": "mcq", "difficulty": 2, "prompt": "Pick x",
         "options": ["right-x", "wrong-a-x", "wrong-b-x"], "answer": 0, "explain": "SECRET-EXPLAIN"},
    ]
    return {"track": track, "phase": "Phase 1", "order": order, "title": title, "est_hours": 4,
            "plan_ref": f"{track}/PLAN.md", "pass_mark": 80, "time_limit_min": 10, "draw": draw,
            "questions": questions}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.banks_dir = self.root / "quiz" / "banks"
        self.store = Store(root=self.root, data_dir=self.root / "data", banks_dir=self.banks_dir, demo=False)
        self.engine = Engine(self.store, rng=random.Random(7))

    def write_bank(self, name="python/01-basics.json", **kw):
        path = self.banks_dir / name
        path.parent.mkdir(parents=True, exist_ok=True)
        bank = make_bank(**kw)
        path.write_text(json.dumps(bank), encoding="utf-8")
        return name, bank

    def correct_answers(self, payload, bank):
        by_id = {q["id"]: q for q in bank["questions"]}
        answers = {}
        for q in payload["questions"]:
            src = by_id[q["id"]]
            if q["type"] == "mcq":
                answers[q["id"]] = q["options"].index(src["options"][src["answer"]])
            elif q["type"] == "short":
                answers[q["id"]] = {"exact": "o(n  log n)", "regex": "DEF", "number": "3.141"}[src["match"]]
            elif q["type"] == "code":
                answers[q["id"]] = src["solution"]
            else:
                answers[q["id"]] = "my explanation"
        return answers

    def finish(self, payload, bank, now, correct=True, ticks_all=True):
        answers = self.correct_answers(payload, bank) if correct else {}
        out = self.engine.submit(payload["attempt_id"], payload["token"], answers, {}, now=now)
        if out["phase"] == "review":
            ticks = {i["id"]: list(range(len(i["rubric"]))) if ticks_all else [] for i in out["items"]}
            out = self.engine.rubric(payload["attempt_id"], payload["token"], ticks, now=now)
        return out["attempt"]


class DrawAndPayload(Base):
    def test_draw_count_and_no_duplicates(self):
        topic, bank = self.write_bank(draw=7)
        payload = self.engine.start(topic, now=NOW)
        ids = [q["id"] for q in payload["questions"]]
        self.assertEqual(len(ids), 7)
        self.assertEqual(len(set(ids)), 7)
        self.assertEqual(payload["seconds_left"], 600)

    def test_shuffle_keeps_answer_mapping(self):
        topic, bank = self.write_bank(draw=12)
        by_id = {q["id"]: q for q in bank["questions"]}
        shuffled = 0
        for seed in range(6):
            store = Store(root=self.root, data_dir=self.root / f"data{seed}", banks_dir=self.banks_dir, demo=False)
            engine = Engine(store, rng=random.Random(seed))
            payload = engine.start(topic, now=NOW)
            answers = {}
            for q in payload["questions"]:
                if q["type"] != "mcq":
                    continue
                src = by_id[q["id"]]
                self.assertEqual(sorted(q["options"]), sorted(src["options"]))
                shuffled += q["options"] != src["options"]
                answers[q["id"]] = q["options"].index(src["options"][src["answer"]])
            out = engine.submit(payload["attempt_id"], payload["token"], answers, {}, now=NOW)
            self.assertEqual(out["phase"], "review")
            rec = engine.rubric(payload["attempt_id"], payload["token"], {}, now=NOW)["attempt"]
            for p in rec["per_question"]:
                if p["type"] == "mcq":
                    self.assertEqual(p["correct"], 1.0, p["id"])
        self.assertGreater(shuffled, 0)

    def test_wrong_option_scores_zero(self):
        topic, bank = self.write_bank(draw=12)
        by_id = {q["id"]: q for q in bank["questions"]}
        payload = self.engine.start(topic, now=NOW)
        answers = {}
        for q in payload["questions"]:
            if q["type"] == "mcq":
                right = q["options"].index(by_id[q["id"]]["options"][0])
                answers[q["id"]] = (right + 1) % len(q["options"])
        self.engine.submit(payload["attempt_id"], payload["token"], answers, {}, now=NOW)
        rec = self.engine.rubric(payload["attempt_id"], payload["token"], {}, now=NOW)["attempt"]
        self.assertTrue(all(p["correct"] == 0 for p in rec["per_question"]))
        self.assertEqual(rec["status"], "failed")

    def test_payload_never_contains_answers(self):
        topic, bank = self.write_bank(draw=12)
        payload = self.engine.start(topic, now=NOW)
        text = json.dumps(payload)
        self.assertNotIn("SECRET", text)
        for q in payload["questions"]:
            self.assertFalse(SECRET_KEYS & set(q), q)
            self.assertLessEqual(set(q), {"id", "type", "difficulty", "prompt", "options", "answer_kind", "starter"})
        self.assertNotIn("SECRET", json.dumps(self.engine.info(topic, now=NOW)))

    def test_client_question_whitelist(self):
        bank = make_bank()
        for q in bank["questions"]:
            perm = list(range(len(q.get("options", []))))
            self.assertFalse(SECRET_KEYS & set(client_question(q, perm)))


class Grading(unittest.TestCase):
    def test_mcq(self):
        q = {"options": ["a", "b", "c"], "answer": 2}
        perm = [2, 0, 1]
        self.assertEqual(grade_mcq(q, perm, 0), 1.0)
        self.assertEqual(grade_mcq(q, perm, 2), 0.0)
        for bad in (None, "0", 7, -1, True, 1.0):
            self.assertEqual(grade_mcq(q, perm, bad), 0.0)

    def test_short_exact(self):
        q = {"match": "exact", "accept": ["O(n log n)", "linearithmic"]}
        self.assertEqual(grade_short(q, "  o(N   log n) "), 1.0)
        self.assertEqual(grade_short(q, "Linearithmic"), 1.0)
        self.assertEqual(grade_short(q, "O(n)"), 0.0)
        self.assertEqual(grade_short(q, ""), 0.0)
        self.assertEqual(grade_short(q, None), 0.0)

    def test_short_regex_is_full_match(self):
        q = {"match": "regex", "accept": ["git (switch|checkout) main"]}
        self.assertEqual(grade_short(q, "GIT switch main"), 1.0)
        self.assertEqual(grade_short(q, " git checkout main "), 1.0)
        self.assertEqual(grade_short(q, "git switch main now"), 0.0)
        self.assertEqual(grade_short(q, "run git switch main"), 0.0)

    def test_short_number(self):
        q = {"match": "number", "accept": [42]}
        self.assertEqual(grade_short(q, "42"), 1.0)
        self.assertEqual(grade_short(q, " 42.0 "), 1.0)
        self.assertEqual(grade_short(q, "42.01"), 0.0)
        self.assertEqual(grade_short(q, "forty-two"), 0.0)
        q = {"match": "number", "accept": [3.14], "tol": 0.01}
        self.assertEqual(grade_short(q, "3.149"), 1.0)
        self.assertEqual(grade_short(q, "3.2"), 0.0)

    def test_code_runs_through_runner(self):
        q = make_bank()["questions"][9]
        runner = Engine(Store(root=tempfile.gettempdir(), data_dir=tempfile.gettempdir(), demo=False)).runner
        score, results = grade_code(q, q["solution"], runner)
        self.assertEqual(score, 1.0)
        self.assertTrue(all(r["passed"] for r in results))
        score, results = grade_code(q, "def double(x):\n    return x + 2\n", runner)
        self.assertEqual(score, 0.0)
        self.assertTrue(results[0]["passed"])
        self.assertFalse(results[1]["passed"])
        self.assertEqual(grade_code(q, "def double(x:\n", runner)[0], 0.0)
        self.assertEqual(grade_code(q, "   ", runner)[0], 0.0)
        self.assertEqual(grade_code(q, None, runner)[0], 0.0)


class Lifecycle(Base):
    def test_full_pass_and_stored_record(self):
        topic, bank = self.write_bank(draw=12)
        payload = self.engine.start(topic, now=NOW)
        rec = self.finish(payload, bank, NOW + timedelta(minutes=5))
        self.assertEqual(rec["status"], "passed")
        self.assertEqual(rec["score"], 100.0)
        self.assertTrue(rec["passed"])
        self.assertEqual(rec["duration_s"], 300)
        self.assertEqual(set(rec), {"id", "topic", "track", "started", "finished", "score", "passed", "status",
                                    "violation", "per_question", "duration_s"})
        self.assertEqual(set(rec["per_question"][0]), {"id", "type", "difficulty", "correct", "seconds"})
        stored = self.store.attempts()
        self.assertEqual(len(stored), 1)
        self.assertEqual(stored[0], rec)
        review = self.engine.result(rec["id"])
        self.assertEqual(len(review["questions"]), 12)
        self.assertIn("SECRET-EXPLAIN", json.dumps(review))

    def test_explain_score_is_fraction_ticked(self):
        topic, bank = self.write_bank(draw=12)
        payload = self.engine.start(topic, now=NOW)
        out = self.engine.submit(payload["attempt_id"], payload["token"],
                                 self.correct_answers(payload, bank), {}, now=NOW)
        self.assertEqual(out["phase"], "review")
        item = out["items"][0]
        self.assertEqual(item["model_answer"], "SECRET-MODEL")
        rec = self.engine.rubric(payload["attempt_id"], payload["token"], {item["id"]: [0, 2, 2, 99]},
                                 now=NOW)["attempt"]
        explain = next(p for p in rec["per_question"] if p["type"] == "explain")
        self.assertEqual(explain["correct"], 0.5)
        self.assertAlmostEqual(rec["score"], round(100 * 11.5 / 12, 1))

    def test_empty_explain_answer_cannot_be_ticked(self):
        topic, bank = self.write_bank(draw=12)
        payload = self.engine.start(topic, now=NOW)
        answers = self.correct_answers(payload, bank)
        answers[next(q["id"] for q in payload["questions"] if q["type"] == "explain")] = "  "
        out = self.engine.submit(payload["attempt_id"], payload["token"], answers, {}, now=NOW)
        rec = self.engine.rubric(payload["attempt_id"], payload["token"],
                                 {out["items"][0]["id"]: [0, 1, 2, 3]}, now=NOW)["attempt"]
        self.assertEqual(next(p for p in rec["per_question"] if p["type"] == "explain")["correct"], 0)

    def test_wrong_token_rejected(self):
        topic, _ = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        with self.assertRaises(AppError) as ctx:
            self.engine.submit(payload["attempt_id"], "nope", {}, {}, now=NOW)
        self.assertEqual(ctx.exception.status, 403)

    def test_violation_status_and_cooldown(self):
        topic, _ = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        out = self.engine.violation(payload["attempt_id"], payload["token"], "window lost focus",
                                    now=NOW + timedelta(minutes=1))
        self.assertTrue(out["recorded"])
        rec = self.store.attempts()[0]
        self.assertEqual(rec["status"], "violation")
        self.assertEqual(rec["violation"], "window lost focus")
        self.assertFalse(rec["passed"])
        self.assertEqual(rec["score"], 0)
        with self.assertRaises(AppError) as ctx:
            self.engine.submit(payload["attempt_id"], payload["token"], {}, {}, now=NOW + timedelta(minutes=2))
        self.assertEqual(ctx.exception.code, "not_open")
        with self.assertRaises(AppError) as ctx:
            self.engine.start(topic, now=NOW + timedelta(hours=23))
        self.assertEqual(ctx.exception.code, "cooldown")
        self.assertEqual(ctx.exception.status, 423)
        self.assertEqual(ctx.exception.extra["locked_until"], "2026-03-03T10:01:00")
        self.assertEqual(self.engine.topic_states(NOW + timedelta(hours=1))[topic]["status"], "failed")
        again = self.engine.start(topic, now=NOW + timedelta(hours=24, minutes=2))
        self.assertTrue(again["attempt_id"])
        self.assertFalse(self.engine.violation(payload["attempt_id"], payload["token"], "late")["recorded"])

    def test_failed_attempt_cooldown_follows_settings(self):
        topic, bank = self.write_bank()
        self.store.save_settings({"cooldown_hours": 2})
        payload = self.engine.start(topic, now=NOW)
        rec = self.finish(payload, bank, NOW, correct=False, ticks_all=False)
        self.assertEqual(rec["status"], "failed")
        with self.assertRaises(AppError):
            self.engine.start(topic, now=NOW + timedelta(hours=1))
        self.engine.start(topic, now=NOW + timedelta(hours=2, seconds=1))

    def test_second_open_of_same_attempt_is_violation(self):
        topic, _ = self.write_bank()
        self.engine.start(topic, now=NOW)
        with self.assertRaises(AppError) as ctx:
            self.engine.start(topic, now=NOW + timedelta(minutes=1))
        self.assertEqual(ctx.exception.code, "violation")
        rec = self.store.attempts()[0]
        self.assertEqual(rec["status"], "violation")
        self.assertIn("second tab", rec["violation"])

    def test_server_side_deadline(self):
        topic, bank = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        late = NOW + timedelta(minutes=10, seconds=20)
        out = self.engine.submit(payload["attempt_id"], payload["token"],
                                 self.correct_answers(payload, bank), {}, now=late)
        self.assertEqual(out["phase"], "done")
        self.assertEqual(out["attempt"]["status"], "timeout")
        self.assertFalse(out["attempt"]["passed"])
        self.assertEqual(out["attempt"]["score"], 0)
        self.assertEqual(self.engine.topic_states(late)[topic]["status"], "failed")

    def test_submit_inside_grace_is_graded(self):
        topic, bank = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        rec = self.finish(payload, bank, NOW + timedelta(minutes=10, seconds=3))
        self.assertEqual(rec["status"], "passed")

    def test_abandoned_after_deadline(self):
        topic, _ = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        self.assertEqual(self.engine.sweep(NOW + timedelta(minutes=9)), [])
        closed = self.engine.sweep(NOW + timedelta(minutes=12))
        self.assertEqual([c["status"] for c in closed], ["abandoned"])
        self.assertEqual(closed[0]["finished"], payload["deadline"])
        self.assertFalse(closed[0]["passed"])
        with self.assertRaises(AppError) as ctx:
            self.engine.start(topic, now=NOW + timedelta(minutes=13))
        self.assertEqual(ctx.exception.code, "cooldown")

    def test_recheck_scheduling(self):
        topic, bank = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        self.finish(payload, bank, NOW)
        state = self.engine.topic_states(NOW + timedelta(days=29))[topic]
        self.assertEqual(state["status"], "passed")
        self.assertEqual(state["recheck_on"], "2026-04-01T10:00:00")
        second = NOW + timedelta(days=31)
        state = self.engine.topic_states(second)[topic]
        self.assertEqual(state["status"], "recheck_due")
        self.assertTrue(state["passed"])
        payload = self.engine.start(topic, now=second)
        self.finish(payload, bank, second)
        self.assertEqual(self.engine.topic_states(second + timedelta(days=89))[topic]["status"], "passed")
        self.assertEqual(self.engine.topic_states(second + timedelta(days=90))[topic]["status"], "recheck_due")
        third = second + timedelta(days=91)
        payload = self.engine.start(topic, now=third)
        self.finish(payload, bank, third, correct=False, ticks_all=False)
        state = self.engine.topic_states(third)[topic]
        self.assertEqual(state["status"], "failed")
        self.assertFalse(state["passed"])
        self.assertEqual(state["best"], 100.0)


class Banks(Base):
    def test_invalid_banks_become_warnings(self):
        self.write_bank()
        (self.banks_dir / "python" / "02-broken.json").write_text("{not json", encoding="utf-8")
        (self.banks_dir / "dsa").mkdir()
        (self.banks_dir / "dsa" / "01-empty.json").write_text('{"title": "x", "questions": [{"id": 1}]}',
                                                             encoding="utf-8")
        (self.banks_dir / "cooking").mkdir()
        self.write_bank("_sample/00-demo.json", prefix="demo")
        banks, warnings = self.store.banks()
        self.assertEqual(list(banks), ["python/01-basics.json"])
        files = {w["file"] for w in warnings}
        self.assertLessEqual({"python/02-broken.json", "dsa/01-empty.json", "cooking/"}, files)
        self.assertEqual(stats.health(self.store)["tracks"][0]["questions"], 12)

    def test_demo_folder_needs_flag(self):
        self.write_bank("_sample/00-demo.json")
        self.assertEqual(self.store.banks()[0], {})
        demo = Store(root=self.root, data_dir=self.root / "data", banks_dir=self.banks_dir, demo=True)
        self.assertEqual(list(demo.banks()[0]), ["_sample/00-demo.json"])


class Tracking(Base):
    def add(self, day, minutes, track="python", topic=None):
        return self.store.add_session({"track": track, "topic": topic, "start": f"{day}T09:00:00",
                                       "minutes": minutes})

    def test_streak(self):
        for day in ("2026-02-26", "2026-02-27", "2026-02-28", "2026-03-01"):
            self.add(day, 30)
        self.add("2026-02-24", 30)
        sessions = self.store.sessions()
        self.assertEqual(stats.streak(sessions, [], date(2026, 3, 1)), 4)
        self.assertEqual(stats.streak(sessions, [], date(2026, 3, 2)), 4)
        self.assertEqual(stats.streak(sessions, [], date(2026, 3, 3)), 0)
        self.add("2026-03-02", 0.5)
        self.assertEqual(stats.streak(self.store.sessions(), [], date(2026, 3, 3)), 0)
        attempt = [{"finished": "2026-03-02T20:00:00"}]
        self.assertEqual(stats.streak(self.store.sessions(), attempt, date(2026, 3, 3)), 5)
        self.assertEqual(stats.longest_streak(self.store.sessions(), attempt), 5)

    def test_due_reviews_from_csv(self):
        (self.root / "dsa").mkdir()
        (self.root / "system-design").mkdir()
        (self.root / "ai").mkdir()
        (self.root / "dsa" / "review.csv").write_text(
            "id,name,pattern,difficulty,first_solved,last_review,next_review,step,assisted\n"
            "p1,Two sum,hashing,easy,2026-02-01,2026-02-20,2026-03-01,2,no\n"
            "p2,LRU cache,design,medium,2026-02-01,2026-02-25,2026-03-09,2,no\n"
            "p3,Bad row,x,easy,2026-02-01,,not-a-date,1,no\n", encoding="utf-8")
        (self.root / "system-design" / "review.csv").write_text(
            "id,case,phase,first_done,last_review,next_review,step,score\n", encoding="utf-8")
        (self.root / "ai" / "rebuild.csv").write_text(
            "id,name,phase,first_built,last_rebuild,next_rebuild,step,minutes\n"
            "a1,Attention from scratch,2,2026-02-10,2026-02-20,2026-03-02,1,50\n", encoding="utf-8")
        due = self.store.due_reviews(date(2026, 3, 2))
        self.assertEqual([(d["id"], d["overdue_days"]) for d in due], [("p1", 1), ("a1", 0)])
        self.assertEqual(due[1]["kind"], "AI rebuild")
        self.assertEqual(len(self.store.due_reviews(date(2026, 3, 9))), 3)
        self.assertEqual(self.store.due_reviews(date(2026, 2, 1)), [])

    def test_missing_review_files_are_fine(self):
        self.assertEqual(self.store.due_reviews(date(2026, 3, 2)), [])
        self.assertEqual(self.store.practice_log(date(2026, 3, 2))["items"], [])

    def test_practice_log_lists_every_solved_row(self):
        (self.root / "dsa").mkdir()
        (self.root / "bash").mkdir()
        (self.root / "dsa" / "review.csv").write_text(
            "id,name,pattern,difficulty,first_solved,last_review,next_review,step,assisted\n"
            "1,two-sum,arrays-hashing,easy,2026-02-01,2026-02-20,2026-03-01,2,yes\n"
            "217,contains-duplicate,arrays-hashing,easy,2026-02-03,2026-02-03,2026-03-09,1,no\n"
            "9,not started,x,easy,,,,,\n", encoding="utf-8")
        (self.root / "bash" / "review.csv").write_text(
            "id,file,first_done,last_review,next_review,step,score\n"
            "b1,backup.sh,2026-02-02,2026-02-02,2026-02-09,1,80\n", encoding="utf-8")
        items = self.store.practice_log(date(2026, 3, 2))["items"]
        self.assertEqual([i["id"] for i in items], ["217", "b1", "1"])
        two = items[2]
        self.assertEqual((two["track"], two["group"], two["difficulty"], two["step"], two["assisted"], two["due"]),
                         ("dsa", "arrays-hashing", "easy", 2, True, True))
        self.assertFalse(items[0]["due"])
        self.assertIsNone(items[1]["assisted"])
        self.assertEqual(items[1]["name"], "backup.sh")

    def test_timer_survives_and_records_session(self):
        t0 = NOW
        self.store.timer_start("dsa", "dsa/01-x.json", "arrays", now=t0)
        other = Store(root=self.root, data_dir=self.root / "data", banks_dir=self.banks_dir, demo=False)
        self.assertEqual(other.timer(t0 + timedelta(minutes=10))["elapsed"], 600)
        other.timer_pause(now=t0 + timedelta(minutes=10))
        self.assertEqual(other.timer(t0 + timedelta(minutes=30))["elapsed"], 600)
        other.timer_resume(now=t0 + timedelta(minutes=30))
        with self.assertRaises(AppError):
            other.timer_start("dsa", now=t0)
        out = other.timer_stop(now=t0 + timedelta(minutes=35))
        self.assertEqual(out["session"]["seconds"], 900)
        self.assertEqual(out["session"]["source"], "timer")
        self.assertEqual(set(out["session"]), {"id", "track", "topic", "start", "end", "seconds", "note", "source"})
        self.assertFalse(self.store.timer()["active"])
        self.assertEqual(len(self.store.sessions()), 1)

    def test_session_edit_delete(self):
        row = self.add("2026-03-01", 45)
        self.assertEqual(row["source"], "manual")
        self.assertEqual(row["end"], "2026-03-01T09:45:00")
        self.store.update_session(row["id"], {"minutes": 60, "track": "git", "note": "rebase"})
        got = self.store.sessions()[0]
        self.assertEqual((got["seconds"], got["track"], got["note"]), (3600, "git", "rebase"))
        with self.assertRaises(AppError):
            self.store.add_session({"track": "cooking", "start": "2026-03-01T09:00:00", "minutes": 5})
        self.store.delete_session(row["id"])
        self.assertEqual(self.store.sessions(), [])

    def test_overview_and_analytics(self):
        topic, bank = self.write_bank()
        self.write_bank("python/02-next.json", order=2, title="Next", prefix="n")
        self.add("2026-03-02", 30, topic=topic)
        self.add("2026-02-25", 120)
        payload = self.engine.start(topic, now=NOW)
        self.finish(payload, bank, NOW + timedelta(minutes=4))
        view = stats.overview(self.store, self.engine, now=NOW + timedelta(hours=1))
        self.assertEqual(view["today"]["minutes"], 30)
        self.assertEqual(view["today"]["target"], 60)
        python = view["tracks"][0]
        self.assertEqual((python["total"], python["passed"], python["mastery"]), (2, 1, 50.0))
        self.assertEqual(python["next"]["title"], "Next")
        self.assertEqual(python["hours"], 2.5)
        self.assertEqual(stats.target_for(date(2026, 3, 7), self.store.settings()), 120)
        data = stats.analytics(self.store, self.engine, now=NOW + timedelta(hours=1))
        self.assertEqual(len(data["heatmap"]), 25 * 7 + 1)
        self.assertEqual(data["heatmap"][-1], {"date": "2026-03-02", "minutes": 30})
        self.assertEqual(len(data["weeks"]), 12)
        self.assertEqual(data["weeks"][-1]["hours"]["python"], 0.5)
        self.assertEqual(data["trend"][0]["score"], 100.0)
        self.assertEqual(sum(r["n"] for r in data["by_type"]), 6)
        pace = data["pace"][0]
        self.assertEqual(pace["remaining_hours"], 4)
        self.assertEqual(pace["weekly_hours"], 0.62)
        self.assertEqual(pace["finish"], (date(2026, 3, 2) + timedelta(days=round(6.4 * 7))).isoformat())
        self.assertEqual(data["violations"]["total"], 0)
        detail = stats.track_detail(self.store, self.engine, "python", now=NOW + timedelta(hours=1))
        first = detail["phases"][0]["topics"][0]
        self.assertEqual((first["status"], first["best"], first["attempts"], first["seconds"]),
                         ("passed", 100.0, 1, 1800))


if __name__ == "__main__":
    unittest.main()
