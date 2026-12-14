import tempfile
import unittest
from datetime import date
from pathlib import Path

from motivation import Motivation, item_points, quiz_points
from store import AppError, Store
from work import Work


class Streaks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        (root / "quiz" / "banks").mkdir(parents=True)
        self.store = Store(root=root, data_dir=root / "data", banks_dir=root / "quiz" / "banks")
        self.store.work = Work(self.store)
        self.moti = Motivation(self.store)
        self.store.motivation = self.moti
        self.store.work.motivation = self.moti
        self.addCleanup(self.store.close)

    def days(self, *specs):
        return {date(2026, 12, d).isoformat() for d in specs}

    def test_weekly_grace_and_longest(self):
        today = date(2026, 12, 14)
        active = self.days(1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 14)
        s = self.moti.streak(active, today, 5)
        self.assertEqual((s["days"], s["longest"], s["broken_on"], s["weeks"]), (11, 11, None, 2))
        self.assertEqual((s["week"]["done"], s["week"]["rest_left"], s["week"]["on_track"]), (1, 2, True))
        active = self.days(1, 2, 3, 4, 5, 8, 14)
        s = self.moti.streak(active, today, 5)
        self.assertEqual((s["days"], s["longest"], s["broken_on"]), (1, 6, "2026-12-10"))
        self.assertFalse(s["repair_available"])
        s = self.moti.streak(active, date(2026, 12, 13), 5)
        self.assertEqual(s["days"], 0)

    def test_repair_window(self):
        today = date(2026, 12, 13)
        active = self.days(1, 2, 3, 4, 5, 7, 8, 9, 13)
        s = self.moti.streak(active, today, 5)
        self.assertEqual((s["days"], s["broken_on"]), (1, "2026-12-12"))
        self.assertTrue(s["repair_available"])
        s = self.moti.repair(active, today, 5)
        self.assertEqual((s["days"], s["longest"], s["broken_on"], s["repairs_left"]), (10, 10, None, 0))
        with self.assertRaises(AppError):
            self.moti.repair(active, today, 5)
        self.assertFalse(self.moti.streak(active, date(2026, 12, 14), 5)["repair_available"])

    def test_points_and_score(self):
        self.assertEqual(item_points("easy", "problem", False, 1), 20)
        self.assertEqual(item_points("hard", "build", True, 1), 60)
        self.assertEqual(item_points("medium", "drill", False, 3), 60)
        self.assertEqual(item_points("medium", "drill", False, 3, passed=False), 20)
        self.assertEqual(quiz_points(85), 13)
        today = date(2026, 12, 14)
        self.moti.award("dsa", "dsa-0001", "item", 20, "Two Sum", today)
        self.moti.award("python", "python-01", "item", 40, "mean", date(2026, 12, 7))
        score = self.moti.score(today)
        self.assertEqual((score["week"], score["last_week"], score["total"]), (20, 40, 60))
        self.assertEqual(score["by_track"], [{"track": "dsa", "points": 20}])
        self.assertEqual(len(score["weeks"]), 8)
        self.assertEqual(score["weeks"][-1], {"week_start": "2026-12-14", "points": 20})
        self.assertEqual(score["recent"][0]["item"], "python-01")

    def test_plans(self):
        today = date(2026, 12, 14)
        self.assertIsNone(self.moti.plan(today))
        plan = self.moti.set_plan("dsa-0242", "07:30", today=today)
        self.assertEqual((plan["date"], plan["time"], plan["is_today"]), ("2026-12-15", "07:30", False))
        self.assertTrue(self.moti.plan(date(2026, 12, 15))["is_today"])
        self.assertIsNone(self.moti.plan(date(2026, 12, 16)))
        with self.assertRaises(AppError):
            self.moti.set_plan("dsa-0242", "7am", today=today)
        self.assertIsNone(self.moti.set_plan(None, today=today))
        wp = self.moti.week_plan(today)
        self.assertEqual((wp["set"], wp["prompt"], wp["fresh_start"]), (False, True, True))
        wp = self.moti.set_week_plan(300, "four problems", today=today)
        self.assertEqual((wp["set"], wp["minutes"], wp["prompt"]), (True, 300, False))
        self.assertFalse(self.moti.week_plan(date(2026, 12, 21))["set"])


if __name__ == "__main__":
    unittest.main()
