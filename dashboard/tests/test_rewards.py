import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path

from motivation import Motivation
from rewards import Rewards, combo, level_for, level_title, login_bonus
from store import AppError, Store
from work import Work

NOW = datetime(2026, 12, 14, 9, 0, 0)


class RewardsCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        (root / "quiz" / "banks").mkdir(parents=True)
        self.store = Store(root=root, data_dir=root / "data", banks_dir=root / "quiz" / "banks")
        self.store.work = Work(self.store)
        self.store.motivation = Motivation(self.store)
        self.store.work.motivation = self.store.motivation
        self.found = []
        self.rewards = Rewards(self.store, commits=lambda: self.found)
        self.store.rewards = self.rewards
        self.addCleanup(self.store.close)

    def test_level_curve(self):
        self.assertEqual(level_for(0), (1, 0, 100))
        self.assertEqual(level_for(99), (1, 99, 100))
        self.assertEqual(level_for(100), (2, 0, 150))
        self.assertEqual(level_for(250), (3, 0, 200))
        self.assertEqual((level_title(1), level_title(5), level_title(12), level_title(40)),
                         ("Spark", "Pulse", "Current", "Tempest"))
        self.assertEqual((login_bonus(1), login_bonus(4), login_bonus(40)), (5, 8, 15))
        self.assertEqual((combo(0), combo(1), combo(3), combo(30)), (1.0, 1.0, 1.1, 1.5))

    def test_checkin_streak_and_combo(self):
        row, fresh = self.rewards.checkin(NOW)
        self.assertEqual((row["streak"], row["bonus"], fresh), (1, 5, True))
        self.assertFalse(self.rewards.checkin(NOW + timedelta(hours=3))[1])
        row, _ = self.rewards.checkin(NOW + timedelta(days=1))
        self.assertEqual((row["streak"], row["bonus"]), (2, 6))
        day3 = NOW + timedelta(days=2)
        self.rewards.checkin(day3)
        self.assertEqual(self.rewards.multiplier(day3.date()), 1.1)
        got = self.store.motivation.award("dsa", "dsa-0001", "item", 40, "Two Sum", day3.date())
        self.assertEqual(got, 44)
        self.assertEqual(self.store.motivation.award("", "", "login", 40, "", day3.date()), 40)
        row, _ = self.rewards.checkin(NOW + timedelta(days=4))
        self.assertEqual((row["streak"], row["bonus"]), (1, 5))
        state = self.rewards.state(now=NOW + timedelta(days=4))
        self.assertEqual((state["login"]["streak"], state["login"]["longest"], state["login"]["total_days"]), (1, 3, 4))
        self.assertEqual(state["ledger"][1]["bonus"], 0)
        self.assertEqual([r["bonus"] for r in state["ledger"] if r["kind"] == "item"], [4])

    def test_commits_are_capped_and_counted_once(self):
        day = NOW.date().isoformat()
        self.found = [{"hash": f"{i:040x}", "day": day, "subject": f"commit {i}"} for i in range(7)]
        self.assertEqual(self.rewards.sync_commits(NOW, force=True), 7)
        self.assertEqual(self.rewards.sync_commits(NOW, force=True), 0)
        state = self.rewards.state(now=NOW)
        self.assertEqual((state["commits"]["today"], state["commits"]["total"], state["commits"]["capped_today"]),
                         (7, 7, True))
        self.assertEqual(state["sources"]["commit"], 15)
        self.assertEqual(state["xp"], 20)
        self.found = None
        self.assertEqual(self.rewards.sync_commits(NOW, force=True), 0)
        self.assertFalse(self.rewards.git_available)

    def test_badges_unlock_and_ack(self):
        day = NOW.date().isoformat()
        self.found = [{"hash": f"{i:040x}", "day": (NOW.date() - timedelta(days=i)).isoformat(), "subject": "x"}
                      for i in range(10)]
        state = self.rewards.state(now=NOW)
        badge = next(b for b in state["badges"] if b["id"] == "commits-10")
        self.assertEqual((badge["unlocked"], badge["unlocked_on"], badge["fresh"]), (True, day, True))
        self.assertEqual(state["fresh"]["badges"], ["commits-10"])
        locked = next(b for b in state["badges"] if b["id"] == "commits-50")
        self.assertEqual((locked["unlocked"], locked["value"], locked["target"]), (False, 10, 50))
        self.rewards.ack(["commits-10", "nope"], 1)
        self.assertEqual(self.rewards.state(now=NOW)["fresh"], {"badges": [], "level": None})

    def test_level_up_is_fresh_until_acked(self):
        self.store.motivation.award("dsa", "x", "item", 260, "big", NOW.date())
        state = self.rewards.state(now=NOW)
        self.assertEqual((state["level"]["level"], state["fresh"]["level"]), (3, 3))
        self.rewards.ack(level=3)
        self.assertIsNone(self.rewards.state(now=NOW)["fresh"]["level"])

    def test_shop_spends_balance_not_xp(self):
        self.store.motivation.award("dsa", "x", "item", 60, "work", NOW.date())
        with self.assertRaises(AppError):
            self.rewards.save_reward({"title": "", "cost": 10})
        with self.assertRaises(AppError):
            self.rewards.save_reward({"title": "Coffee", "cost": True})
        rid = self.rewards.save_reward({"title": "Coffee", "cost": 50, "note": "the good one"})["shop"][0]["id"]
        self.assertEqual(self.rewards.save_reward({"title": "Coffee out", "cost": 50}, rid)["shop"][0]["title"], "Coffee out")
        self.assertEqual(self.rewards.redeem(rid, NOW)["balance"], 10)
        with self.assertRaises(AppError) as ctx:
            self.rewards.redeem(rid, NOW)
        self.assertEqual(ctx.exception.code, "not_enough")
        state = self.rewards.state(now=NOW)
        self.assertEqual((state["xp"], state["spent"], state["balance"]), (65, 50, 15))
        self.assertEqual(state["stats"]["redeemed"], 1)
        self.assertEqual(self.rewards.refund(state["redemptions"][0]["id"])["balance"], 65)
        self.assertEqual(self.rewards.delete_reward(rid)["shop"], [])


if __name__ == "__main__":
    unittest.main()
