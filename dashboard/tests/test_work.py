import json
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from store import AppError, Store
from work import REVIEW_DAYS, Work

NOW = datetime(2026, 3, 2, 9, 0, 0)


def items_file(track, items, phases=None):
    return {"track": track, "title": track.title(), "phases": phases or [{"key": "01", "title": "One"}],
            "items": items}


class WorkBase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.store = Store(root=self.root, data_dir=self.root / "data", banks_dir=self.root / "banks", demo=False)
        self.addCleanup(self.store.close)
        self.work = Work(self.store)
        self.store.work = self.work

    def write(self, track, items, phases=None):
        path = self.root / "work" / track / "items.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(items_file(track, items, phases)), encoding="utf-8")

    def dsa(self):
        self.write("dsa", [
            {"id": "dsa-0001", "order": 2, "phase": "01", "type": "problem", "title": "Two Sum", "difficulty": "easy",
             "minutes": 15, "file": "dsa/problems/01/0001-two-sum.py", "template": "class Solution:\n    pass\n",
             "quiz": "dsa/10-arrays.json"},
            {"id": "dsa-0217", "order": 1, "phase": "01", "type": "problem", "title": "Contains Duplicate"},
            {"id": "dsa-0242", "order": 3, "phase": "01", "type": "problem", "title": "Valid Anagram"},
        ])


class Loading(WorkBase):
    def test_items_and_warnings(self):
        self.dsa()
        self.write("python", [{"id": "python-01", "title": "Drill"}, {"title": "no id"}, {"id": "python-01", "title": "dup"}])
        (self.root / "work" / "bash").mkdir()
        (self.root / "work" / "bash" / "items.json").write_text("{bad", encoding="utf-8")
        items, warnings = self.work.items()
        self.assertEqual(sorted(items), ["dsa-0001", "dsa-0217", "dsa-0242", "python-01"])
        self.assertEqual([w["message"] for w in warnings],
                         ["cannot read: Expecting property name enclosed in double quotes: line 1 column 2 (char 1)",
                          "item 1 has no id or title; skipped", "duplicate id python-01; skipped"])
        self.assertEqual(self.work.tracks(), ["python", "dsa"])
        views = self.work.track_items("dsa", date(2026, 3, 2))
        self.assertEqual([v["id"] for v in views], ["dsa-0217", "dsa-0001", "dsa-0242"])
        self.assertTrue(all(v["status"] == "not_started" for v in views))
        self.assertEqual(self.work.track_items("bash"), [])
        with self.assertRaises(AppError):
            self.work.track_items("c++")
        with self.assertRaises(AppError):
            self.work.item("dsa-9999")

    def test_review_csv_is_imported_once(self):
        self.dsa()
        (self.root / "dsa").mkdir()
        (self.root / "dsa" / "review.csv").write_text(
            "id,name,pattern,difficulty,first_solved,last_review,next_review,step,assisted\n"
            "1,two-sum,arrays-hashing,easy,2026-02-20,2026-02-20,2026-02-21,1,yes\n"
            "217,contains-duplicate,arrays-hashing,easy,2026-03-01,2026-03-01,2026-03-04,1,no\n"
            "9,unknown,x,easy,2026-03-01,,,1,no\n", encoding="utf-8")
        views = {v["id"]: v for v in self.work.track_items("dsa", date(2026, 3, 2))}
        self.assertEqual((views["dsa-0001"]["status"], views["dsa-0001"]["assisted"], views["dsa-0001"]["step"]),
                         ("review_due", 1, 1))
        self.assertEqual((views["dsa-0217"]["status"], views["dsa-0217"]["next_review"]), ("done", "2026-03-04"))
        self.assertEqual(views["dsa-0242"]["status"], "not_started")
        self.assertTrue((self.root / "work" / "dsa" / "progress.json").is_file() is False)
        summary = self.work.summary(date(2026, 3, 2))[0]
        self.assertEqual(summary["counts"], {"not_started": 1, "in_progress": 0, "done": 1, "review_due": 1, "skipped": 0})
        self.assertEqual(summary["next"]["id"], "dsa-0001")
        self.assertEqual(summary["next"]["reason"], "review")


class Flow(WorkBase):
    def test_start_done_and_reviews(self):
        self.dsa()
        out = self.work.start("dsa-0001", now=NOW)
        self.assertTrue(out["created"])
        path = self.root / "dsa" / "problems" / "01" / "0001-two-sum.py"
        self.assertEqual(path.read_text(encoding="utf-8"), "class Solution:\n    pass\n")
        self.assertEqual(out["item"]["status"], "in_progress")
        self.assertEqual((out["timer"]["track"], out["timer"]["topic"], out["timer"]["note"]), ("dsa", "dsa/10-arrays.json", "Two Sum"))
        self.assertEqual(self.work.up_next(date(2026, 3, 2))["items"][0]["reason"], "in_progress")
        again = self.work.start("dsa-0001", now=NOW)
        self.assertFalse(again["created"])

        item = self.work.done("dsa-0001", assisted=False, now=NOW + timedelta(minutes=20))
        self.assertEqual((item["status"], item["step"], item["first_done"], item["next_review"], item["assisted"]),
                         ("done", 1, "2026-03-02", "2026-03-03", 0))
        self.assertEqual(item["minutes_spent"], 20)
        self.assertFalse(self.store.timer()["active"])
        self.assertEqual(self.store.sessions()[0]["seconds"], 1200)
        saved = json.loads((self.root / "work" / "dsa" / "progress.json").read_text(encoding="utf-8"))
        self.assertEqual(saved["items"]["dsa-0001"]["next_review"], "2026-03-03")

        day = date(2026, 3, 3)
        self.assertEqual(self.work.track_items("dsa", day)[1]["status"], "review_due")
        self.assertEqual(self.work.due_reviews(day)[0]["name"], "Two Sum")
        item = self.work.done("dsa-0001", passed=True, now=datetime(2026, 3, 3, 9))
        self.assertEqual((item["step"], item["next_review"]), (2, "2026-03-06"))
        item = self.work.done("dsa-0001", passed=False, now=datetime(2026, 3, 6, 9))
        self.assertEqual((item["step"], item["next_review"]), (1, "2026-03-07"))
        for n in range(len(REVIEW_DAYS)):
            item = self.work.done("dsa-0001", passed=True, now=datetime(2026, 4, 1 + n, 9))
        self.assertEqual((item["step"], item["next_review"], item["retired"]), (len(REVIEW_DAYS) + 1, None, True))

    def test_flags_status_and_next(self):
        self.dsa()
        item = self.work.set_flags("dsa-0242", leetcode=True, note="did it on the site")
        self.assertEqual((item["leetcode"], item["note"], item["status"]), (True, "did it on the site", "not_started"))
        item = self.work.set_status("dsa-0217", "skipped")
        self.assertEqual(item["status"], "skipped")
        self.assertEqual(self.work.up_next(date(2026, 3, 2))["items"][0]["id"], "dsa-0001")
        item = self.work.set_status("dsa-0217", "not_started")
        self.assertEqual(item["status"], "not_started")
        self.assertEqual(self.work.pick_next(self.work.track_items("dsa"))["id"], "dsa-0217")
        with self.assertRaises(AppError):
            self.work.set_status("dsa-0217", "done")
        view = self.work.item("dsa-0001")
        self.assertEqual((view["prev"]["id"], view["next"]["id"]), ("dsa-0217", "dsa-0242"))

    def test_progress_json_is_reloaded_into_an_empty_database(self):
        self.dsa()
        self.work.done("dsa-0217", assisted=True, now=NOW)
        self.store.close()
        self.store = Store(root=self.root, data_dir=self.root / "data2", banks_dir=self.root / "banks", demo=False)
        self.addCleanup(self.store.close)
        self.work = Work(self.store)
        views = {v["id"]: v for v in self.work.track_items("dsa", date(2026, 3, 2))}
        self.assertEqual((views["dsa-0217"]["status"], views["dsa-0217"]["assisted"]), ("done", 1))

    def test_file_path_cannot_escape_the_repo(self):
        self.write("git", [{"id": "git-01", "title": "x", "file": "../outside.txt", "template": "no"}])
        with self.assertRaises(AppError):
            self.work.start("git-01", now=NOW)
        self.assertFalse((self.root.parent / "outside.txt").exists())
