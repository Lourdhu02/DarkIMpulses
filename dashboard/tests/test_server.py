import json
import os
import sys
import tempfile
import threading
import unittest
from datetime import date, timedelta
from pathlib import Path
from typing import Any
from unittest import mock
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app
from store import AppError, Store
from test_engine import NOW, SECRET_KEYS, Base, make_bank


class EnvStore(unittest.TestCase):
    def test_paths_come_from_env(self):
        with tempfile.TemporaryDirectory() as tmp, mock.patch.dict(os.environ, {
                "ADOPTXP_ROOT": tmp, "DASH_DATA_DIR": str(Path(tmp) / "d"), "QUIZ_DEMO": "1"}):
            os.environ.pop("QUIZ_RESULTS_DIR", None)
            os.environ.pop("QUIZ_BANKS_DIR", None)
            store = Store()
            self.assertEqual(store.data_dir, Path(tmp) / "d")
            self.assertEqual(store.attempts_path, Path(tmp) / "d" / "results" / "attempts.jsonl")
            self.assertEqual(store.db_path, Path(tmp) / "d" / "adoptxp.db")
            store.close()
            self.assertEqual(store.banks_dir, Path(tmp) / "quiz" / "banks")
            self.assertTrue(store.demo)


class MoreStore(Base):
    def test_bank_read_as_utf8(self):
        path = self.banks_dir / "python" / "01-u.json"
        path.parent.mkdir(parents=True)
        bank = make_bank(title="Café · naïve – “quotes”")
        path.write_bytes(json.dumps(bank, ensure_ascii=False).encode("utf-8"))
        banks, warnings = self.store.banks()
        self.assertEqual(banks["python/01-u.json"]["title"], "Café · naïve – “quotes”")
        self.assertEqual(warnings, [])

    def test_bad_bank_fields_fall_back(self):
        bank = make_bank()
        bank["draw"] = 99
        bank["est_hours"] = "lots"
        bank["questions"].append({"id": "t-bad", "type": "mcq", "prompt": "x", "options": ["a"], "answer": 3})
        path = self.banks_dir / "python" / "01-x.json"
        path.parent.mkdir(parents=True)
        path.write_text(json.dumps(bank), encoding="utf-8")
        banks, warnings = self.store.banks()
        loaded = banks["python/01-x.json"]
        self.assertEqual((loaded["draw"], loaded["est_hours"], len(loaded["questions"])), (10, 0, 12))
        self.assertEqual(len(warnings), 3)

    def test_settings_validation(self):
        out = self.store.save_settings({"target_weekday_min": 45, "target_weekend_min": 150})
        self.assertEqual((out["target_weekday_min"], out["target_weekend_min"]), (45, 150))
        self.assertEqual(self.store.settings()["target_weekday_min"], 45)
        for bad in ({"target_weekday_min": 0}, {"target_weekend_min": "60"}, {"recheck_days": []},
                    {"cooldown_hours": -1}, {"target_weekday_min": True}):
            with self.assertRaises(AppError):
                self.store.save_settings(bad)

    def test_new_start_blocked_while_rubric_pending(self):
        topic, bank = self.write_bank(draw=12)
        payload = self.engine.start(topic, now=NOW)
        out = self.engine.submit(payload["attempt_id"], payload["token"],
                                 self.correct_answers(payload, bank), {}, now=NOW)
        self.assertEqual(out["phase"], "review")
        with self.assertRaises(AppError) as ctx:
            self.engine.start(topic, now=NOW + timedelta(minutes=1))
        self.assertEqual(ctx.exception.code, "in_review")

    def test_unmarked_review_closes_with_zero_for_written(self):
        topic, bank = self.write_bank(draw=12)
        payload = self.engine.start(topic, now=NOW)
        out = self.engine.submit(payload["attempt_id"], payload["token"],
                                 self.correct_answers(payload, bank), {}, now=NOW)
        self.assertEqual(out["phase"], "review")
        self.assertEqual(self.engine.sweep(NOW + timedelta(minutes=29)), [])
        closed = self.engine.sweep(NOW + timedelta(minutes=31))
        self.assertEqual(len(closed), 1)
        explain = next(p for p in closed[0]["per_question"] if p["type"] == "explain")
        self.assertEqual(explain["correct"], 0)
        self.assertEqual(closed[0]["score"], round(100 * 11 / 12, 1))

    def test_violations_counted_in_analytics(self):
        import stats
        topic, _ = self.write_bank()
        payload = self.engine.start(topic, now=NOW)
        self.engine.violation(payload["attempt_id"], payload["token"], "Clipboard use (paste)", now=NOW)
        data = stats.analytics(self.store, self.engine, now=NOW + timedelta(hours=1))
        self.assertEqual(data["violations"]["total"], 1)
        self.assertEqual(data["violations"]["recent"][0]["reason"], "Clipboard use (paste)")
        self.assertEqual(len(data["radar"]), 8)
        self.assertEqual({r["key"] for r in data["by_difficulty"]}, {"1", "2", "3"})


class Http(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        root = Path(cls.tmp.name)
        banks = root / "quiz" / "banks"
        (banks / "python").mkdir(parents=True)
        cls.bank = make_bank(draw=12)
        (banks / "python" / "01-basics.json").write_text(json.dumps(cls.bank), encoding="utf-8")
        (banks / "python" / "02-broken.json").write_text("{nope", encoding="utf-8")
        (banks / "_sample").mkdir()
        (banks / "_sample" / "00-demo.json").write_text(
            json.dumps(make_bank(track="git", prefix="demo")), encoding="utf-8")
        cls.env = mock.patch.dict(os.environ, {
            "ADOPTXP_ROOT": str(root), "DASH_DATA_DIR": str(root / "data"), "QUIZ_DEMO": "1",
            "QUIZ_BANKS_DIR": str(banks)})
        cls.env.start()
        os.environ.pop("QUIZ_RESULTS_DIR", None)
        ui = root / "ui"
        (ui / "_next" / "static").mkdir(parents=True)
        (ui / "index.html").write_text("<title>Learning tracker</title>", encoding="utf-8")
        (ui / "tracks").mkdir()
        (ui / "tracks" / "index.html").write_text("<title>Tracks</title>", encoding="utf-8")
        (ui / "_next" / "static" / "app.js").write_text("1", encoding="utf-8")
        (ui / "404.html").write_text("missing", encoding="utf-8")
        (ui / "tracks" / "__next.tracks").mkdir()
        (ui / "tracks" / "__next.tracks" / "__PAGE__.txt").write_text("payload", encoding="utf-8")
        os.environ["DASH_UI_DIR"] = str(ui)
        cls.server, cls.store, cls.engine = app.create_server(0)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.cookie = None
        status, body = cls.call(cls, "POST", "/api/setup", {"password": "test-pass", "name": "tester"})
        assert status == 200, body

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.store.close()
        cls.env.stop()
        os.environ.pop("DASH_UI_DIR", None)
        cls.tmp.cleanup()

    def call(self, method, path, body=None, headers=None) -> tuple[int, Any]:
        data = None if body is None else json.dumps(body).encode("utf-8")
        req = Request(f"http://127.0.0.1:{self.port}{path}", data=data, method=method)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        for k, v in (headers or {}).items():
            req.add_header(k, v)
        if self.cookie and "Cookie" not in (headers or {}):
            req.add_header("Cookie", self.cookie)
        try:
            with urlopen(req, timeout=30) as res:
                raw = res.read()
                status = res.status
                ctype = res.headers.get("Content-Type", "")
                set_cookie = res.headers.get("Set-Cookie")
        except HTTPError as err:
            with err:
                raw, status, ctype = err.read(), err.code, err.headers.get("Content-Type", "")
                set_cookie = None
        if set_cookie:
            Http.cookie = set_cookie.split(";")[0]
        payload = json.loads(raw) if "json" in ctype else raw
        return status, payload

    def test_login_is_required(self):
        status, body = self.call("GET", "/api/overview", headers={"Cookie": ""})
        self.assertEqual((status, body["error"], body["setup"]), (401, "unauthorized", False))
        self.assertEqual(self.call("GET", "/api/auth", headers={"Cookie": ""})[1], {"setup": False, "user": None})
        self.assertEqual(self.call("POST", "/api/setup", {"password": "x"})[0], 409)
        saved = self.cookie
        for _ in range(4):
            self.assertEqual(self.call("POST", "/api/login", {"password": "nope"}, headers={"Cookie": ""})[0], 401)
        self.assertEqual(self.call("POST", "/api/login", {"password": "nope"}, headers={"Cookie": ""})[0], 401)
        status, body = self.call("POST", "/api/login", {"password": "test-pass"}, headers={"Cookie": ""})
        self.assertEqual((status, body["error"]), (429, "locked"))
        self.store.db.delete_key("login_failures")
        status, body = self.call("POST", "/api/login", {"password": "test-pass"}, headers={"Cookie": ""})
        self.assertEqual((status, body["user"]["name"]), (200, "tester"))
        self.assertNotEqual(self.cookie, saved)
        self.assertEqual(self.call("GET", "/api/auth")[1]["user"]["name"], "tester")
        self.assertEqual(self.call("POST", "/api/logout")[0], 200)
        self.assertEqual(self.call("GET", "/api/overview")[0], 401)
        Http.cookie = saved
        self.assertEqual(self.call("GET", "/api/overview")[0], 200)

    def test_profile_round_trip(self):
        status, body = self.call("PUT", "/api/profile", {"name": "Raju", "emails": ["a@b.c", ""], "github": "https://github.com/x",
                                                         "summary": "hi", "website": "nope"})
        self.assertEqual((status, body["error"]), (400, "bad_request"))
        status, body = self.call("PUT", "/api/profile", {"name": "Raju", "emails": ["a@b.c", ""], "github": "https://github.com/x"})
        self.assertEqual((status, body["name"], body["emails"], body["github"]), (200, "Raju", ["a@b.c"], "https://github.com/x"))
        body = self.call("POST", "/api/profile/links", {"label": "Blog", "url": "https://blog.example"})[1]
        lid = body["links"][0]["id"]
        self.assertEqual(self.call("POST", "/api/profile/companies", {"name": "Acme", "status": "applied"})[1]["companies"][0]["status"], "applied")
        cid = self.call("GET", "/api/profile")[1]["companies"][0]["id"]
        self.assertEqual(self.call("PUT", f"/api/profile/companies/{cid}", {"name": "Acme", "status": "offer"})[1]["companies"][0]["status"], "offer")
        self.assertEqual(self.call("POST", "/api/profile/companies", {"name": "Acme", "status": "hired"})[0], 400)
        import base64
        pdf = base64.b64encode(b"%PDF-1.4 test").decode()
        body = self.call("POST", "/api/profile/resumes", {"filename": "My CV.pdf", "data": pdf, "label": "2026"})[1]
        rid = body["resumes"][0]["id"]
        self.assertEqual((body["resumes"][0]["filename"], body["resumes"][0]["size"]), ("My-CV.pdf", 13))
        status, raw = self.call("GET", f"/api/profile/resumes/{rid}")
        self.assertEqual((status, raw), (200, b"%PDF-1.4 test"))
        self.assertEqual(self.call("POST", "/api/profile/resumes", {"filename": "x.exe", "data": pdf})[0], 400)
        self.assertEqual(self.call("GET", f"/api/profile/resumes/{rid}", headers={"Cookie": ""})[0], 401)
        self.assertEqual(self.call("DELETE", f"/api/profile/resumes/{rid}")[1]["resumes"], [])
        self.assertEqual(self.call("DELETE", f"/api/profile/links/{lid}")[1]["links"], [])
        self.assertEqual(self.call("DELETE", f"/api/profile/companies/{cid}")[1]["companies"], [])
        self.assertEqual(self.call("DELETE", f"/api/profile/companies/{cid}")[0], 404)
        self.assertEqual(self.call("PUT", "/api/account", {"name": "tester"})[1]["user"]["name"], "tester")
        self.assertEqual(self.call("POST", "/api/account/password", {"current": "wrong", "password": "newpass1"})[0], 403)

    def test_motivation_api(self):
        import base64
        png = base64.b64encode(b"\x89PNG\r\n\x1a\n0000").decode()
        body = self.call("POST", "/api/profile/avatar", {"filename": "me.PNG", "data": png})[1]
        self.assertTrue(body["avatar"].startswith("/api/profile/avatar?v="))
        status, raw = self.call("GET", "/api/profile/avatar")
        self.assertEqual((status, raw[:4]), (200, b"\x89PNG"))
        self.assertEqual(self.call("POST", "/api/profile/avatar", {"filename": "me.gif", "data": png})[0], 400)
        self.assertIsNone(self.call("DELETE", "/api/profile/avatar")[1]["avatar"])
        self.assertEqual(self.call("GET", "/api/profile/avatar")[0], 404)
        ov = self.call("GET", "/api/overview")[1]
        self.assertEqual((ov["streak"]["days"], ov["score"]["week"], ov["plan"], ov["week_plan"]["set"]), (0, 5, None, False))
        rw = self.call("GET", "/api/rewards")[1]
        self.assertEqual((rw["xp"], rw["login"]["streak"], rw["login"]["bonus_today"], rw["level"]["level"]), (5, 1, 5, 1))
        self.assertEqual(self.call("POST", "/api/rewards/shop", {"title": "Film night", "cost": 0})[0], 400)
        shop = self.call("POST", "/api/rewards/shop", {"title": "Film night", "cost": 4})[1]["shop"]
        self.assertEqual(self.call("POST", f"/api/rewards/shop/{shop[0]['id']}/redeem")[1]["balance"], 1)
        self.assertEqual(self.call("POST", f"/api/rewards/shop/{shop[0]['id']}/redeem")[0], 409)
        rw = self.call("GET", "/api/rewards")[1]
        self.assertEqual((rw["balance"], rw["spent"], rw["xp"], len(rw["redemptions"])), (1, 4, 5, 1))
        self.assertEqual(self.call("DELETE", f"/api/rewards/redemptions/{rw['redemptions'][0]['id']}")[1]["balance"], 5)
        self.assertEqual(self.call("DELETE", f"/api/rewards/shop/{shop[0]['id']}")[1]["shop"], [])
        self.assertEqual(self.call("POST", "/api/rewards/ack", {"badges": ["first-item"], "level": 1})[1], {"ok": True})
        self.assertEqual(self.call("POST", "/api/streak/repair")[0], 409)
        wp = self.call("POST", "/api/plan/week", {"minutes": 240, "note": "two builds"})[1]["week_plan"]
        self.assertEqual((wp["set"], wp["minutes"]), (True, 240))
        self.assertEqual(self.call("POST", "/api/plan", {"item": "nope"})[0], 404)
        self.assertEqual(self.call("PUT", "/api/settings", {"focus_min": 50, "auto_break": True})[1]["focus_min"], 50)
        self.assertEqual(self.call("PUT", "/api/settings", {"focus_min": 2})[0], 400)
        self.call("PUT", "/api/settings", {"focus_min": 25, "auto_break": False})

    def test_work_api(self):
        work_dir = Path(self.tmp.name) / "work" / "dsa"
        work_dir.mkdir(parents=True, exist_ok=True)
        (work_dir / "items.json").write_text(json.dumps({"track": "dsa", "title": "DSA", "phases": [{"key": "01", "title": "A"}],
            "items": [{"id": "dsa-0001", "order": 1, "phase": "01", "type": "problem", "title": "Two Sum",
                       "file": "dsa/problems/0001-two-sum.py", "template": "class Solution:\n    pass\n"}]}), encoding="utf-8")
        self.assertEqual(self.call("GET", "/api/work")[1]["tracks"][0]["counts"]["not_started"], 1)
        self.assertEqual(self.call("GET", "/api/work/next")[1]["items"][0]["id"], "dsa-0001")
        self.assertEqual(self.call("GET", "/api/work/dsa")[1]["items"][0]["status"], "not_started")
        self.assertEqual(self.call("GET", "/api/work/item?id=dsa-0001")[1]["title"], "Two Sum")
        self.assertEqual(self.call("GET", "/api/work/item?id=nope")[0], 404)
        body = self.call("POST", "/api/work/start", {"id": "dsa-0001"})[1]
        self.assertTrue(body["created"])
        self.assertTrue((Path(self.tmp.name) / "dsa" / "problems" / "0001-two-sum.py").is_file())
        self.assertEqual(self.call("POST", "/api/work/flags", {"id": "dsa-0001", "leetcode": True})[1]["item"]["leetcode"], True)
        body = self.call("POST", "/api/work/done", {"id": "dsa-0001", "assisted": False})[1]["item"]
        self.assertEqual((body["status"], body["step"], body["assisted"]), ("done", 1, 0))
        self.assertFalse(self.call("GET", "/api/timer")[1]["active"])
        ov = self.call("GET", "/api/overview")[1]
        self.assertEqual(ov["due_reviews"], [])
        self.assertEqual((ov["score"]["recent"][0]["points"], ov["streak"]["days"], ov["assisted"][0]["unassisted_pct"]), (40, 1, 100))
        plan = self.call("POST", "/api/plan", {"item": "dsa-0001", "time": "07:00"})[1]["plan"]
        self.assertEqual((plan["item"]["title"], plan["time"]), ("Two Sum", "07:00"))
        self.assertEqual(self.call("GET", "/api/work/next")[1]["floor"], None)
        self.assertEqual(self.call("POST", "/api/work/status", {"id": "dsa-0001", "status": "not_started"})[1]["item"]["status"], "not_started")

    def test_static_and_guards(self):
        status, body = self.call("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn(b"Learning tracker", body)
        self.assertEqual(self.call("GET", "/_next/static/app.js")[0], 200)
        self.assertEqual(self.call("GET", "/tracks/")[1], b"<title>Tracks</title>")
        self.assertEqual(self.call("GET", "/tracks")[0], 200)
        self.assertEqual(self.call("GET", "/nope/")[0], 404)
        self.assertEqual(self.call("GET", "/tracks/__next.tracks.__PAGE__.txt?_rsc=x")[1], b"payload")
        self.assertEqual(self.call("GET", "/tracks/__next.tracks..%2F..%2F..%2Fapp.txt")[0], 404)
        self.assertEqual(self.call("GET", "/../app.py")[0], 404)
        self.assertEqual(self.call("GET", "/%2e%2e/app.py")[0], 404)
        self.assertEqual(self.call("GET", "/api/nothing")[1]["error"], "not_found")
        self.assertEqual(self.call("DELETE", "/api/overview")[0], 405)
        self.assertEqual(self.call("GET", "/api/overview", headers={"Host": "evil.example"})[0], 403)
        self.assertEqual(self.call("POST", "/api/timer/pause", {}, headers={"Origin": "http://evil.example"})[0], 403)
        req = Request(f"http://127.0.0.1:{self.port}/api/sessions", data=b"{bad", method="POST")
        req.add_header("Content-Type", "application/json")
        req.add_header("Cookie", self.cookie)
        with self.assertRaises(HTTPError) as ctx:
            urlopen(req, timeout=10)
        with ctx.exception:
            self.assertEqual(ctx.exception.code, 400)

    def test_read_endpoints(self):
        for path in ("/api/overview", "/api/topics", "/api/track/python", "/api/analytics", "/api/health",
                     "/api/settings", "/api/timer", "/api/sessions", "/api/attempts"):
            status, body = self.call("GET", path)
            self.assertEqual(status, 200, path)
            self.assertIsInstance(body, dict, path)
        self.assertEqual(self.call("GET", "/api/track/cooking")[0], 404)
        health = self.call("GET", "/api/health")[1]
        self.assertTrue(health["demo"])
        self.assertIn("python/02-broken.json", {w["file"] for w in health["warnings"]})
        topics = self.call("GET", "/api/topics")[1]["tracks"]
        self.assertEqual([t["topic"] for t in topics["git"]], ["_sample/00-demo.json"])
        self.assertEqual(len(self.call("GET", "/api/overview")[1]["tracks"]), 8)

    def test_settings_endpoint(self):
        status, body = self.call("PUT", "/api/settings", {"target_weekend_min": 150})
        self.assertEqual((status, body["target_weekend_min"]), (200, 150))
        self.assertEqual(self.call("PUT", "/api/settings", {"target_weekday_min": -5})[0], 400)
        self.call("PUT", "/api/settings", {"target_weekend_min": 120})

    def test_timer_and_sessions(self):
        status, t = self.call("POST", "/api/timer/start", {"track": "dsa", "note": "arrays"})
        self.assertEqual((status, t["active"], t["running"]), (200, True, True))
        self.assertEqual(self.call("POST", "/api/timer/start", {"track": "dsa"})[1]["error"], "timer_running")
        self.assertFalse(self.call("POST", "/api/timer/pause")[1]["running"])
        self.assertTrue(self.call("GET", "/api/timer")[1]["active"])
        self.assertTrue(self.call("POST", "/api/timer/resume")[1]["running"])
        out = self.call("POST", "/api/timer/stop", {"discard": True})[1]
        self.assertIsNone(out["session"])
        self.assertEqual(self.call("POST", "/api/timer/stop")[0], 409)

        status, row = self.call("POST", "/api/sessions", {"track": "bash", "start": "2026-03-01T09:00:00",
                                                          "minutes": 30, "note": "loops"})
        self.assertEqual(status, 200)
        status, row = self.call("PUT", f"/api/sessions/{row['id']}", {"minutes": 50})
        self.assertEqual(row["seconds"], 3000)
        ids = [s["id"] for s in self.call("GET", "/api/sessions")[1]["sessions"]]
        self.assertIn(row["id"], ids)
        self.assertEqual(self.call("DELETE", f"/api/sessions/{row['id']}")[1], {"deleted": True})
        self.assertEqual(self.call("DELETE", f"/api/sessions/{row['id']}")[0], 404)
        self.assertEqual(self.call("POST", "/api/sessions", {"track": "x", "start": "2026-03-01T09:00:00",
                                                             "minutes": 5})[0], 400)

    def test_quiz_over_http(self):
        topic = "_sample/00-demo.json"
        info = self.call("GET", "/api/quiz/info?topic=" + topic)[1]
        self.assertEqual((info["draw"], info["track"]), (6, "git"))
        self.assertEqual(self.call("GET", "/api/quiz/info?topic=git/none.json")[0], 404)
        status, payload = self.call("POST", "/api/quiz/start", {"topic": topic})
        self.assertEqual(status, 200)
        self.assertNotIn("SECRET", json.dumps(payload))
        for q in payload["questions"]:
            self.assertFalse(SECRET_KEYS & set(q))
        token, aid = payload["token"], payload["attempt_id"]
        self.assertEqual(self.call("POST", "/api/quiz/submit",
                                   {"attempt_id": aid, "token": "wrong", "answers": {}})[0], 403)
        out = self.call("POST", "/api/quiz/violation", {"attempt_id": aid, "token": token,
                                                        "reason": "Left fullscreen"})[1]
        self.assertTrue(out["recorded"])
        self.assertEqual(out["attempt"]["status"], "violation")
        status, body = self.call("POST", "/api/quiz/start", {"topic": topic})
        self.assertEqual((status, body["error"]), (423, "cooldown"))
        self.assertIn("locked_until", body)
        result = self.call("GET", f"/api/attempts/{aid}")[1]
        self.assertEqual(result["attempt"]["violation"], "Left fullscreen")
        self.assertTrue(result["state"]["locked_until"])

        status, payload = self.call("POST", "/api/quiz/start", {"topic": "python/01-basics.json"})
        self.assertEqual(status, 200)
        by_id = {q["id"]: q for q in self.bank["questions"]}
        answers = {}
        for q in payload["questions"]:
            src = by_id[q["id"]]
            if q["type"] == "mcq":
                answers[q["id"]] = q["options"].index(src["options"][src["answer"]])
            elif q["type"] == "short":
                answers[q["id"]] = {"exact": "O(n log n)", "regex": "define", "number": "3.14"}[src["match"]]
            elif q["type"] == "code":
                answers[q["id"]] = src["solution"]
            else:
                answers[q["id"]] = "words"
        out = self.call("POST", "/api/quiz/submit", {"attempt_id": payload["attempt_id"], "token": payload["token"],
                                                     "answers": answers, "times": {}})[1]
        self.assertEqual(out["phase"], "review")
        self.assertEqual(out["items"][0]["model_answer"], "SECRET-MODEL")
        out = self.call("POST", "/api/quiz/rubric", {"attempt_id": payload["attempt_id"], "token": payload["token"],
                                                     "ticks": {out["items"][0]["id"]: [0, 1, 2, 3]}})[1]
        self.assertEqual((out["attempt"]["status"], out["attempt"]["score"]), ("passed", 100.0))
        result = self.call("GET", f"/api/attempts/{payload['attempt_id']}")[1]
        code = next(q for q in result["questions"] if q["type"] == "code")
        self.assertTrue(all(t["passed"] for t in code["tests"]))
        listed = self.call("GET", "/api/attempts")[1]["attempts"]
        self.assertEqual({a["status"] for a in listed}, {"violation", "passed"})
        track = self.call("GET", "/api/track/python")[1]
        self.assertEqual(track["phases"][0]["topics"][0]["status"], "passed")


if __name__ == "__main__":
    unittest.main()
