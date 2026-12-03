import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import directs
import ta_model

YEARS = list(range(2026, 2036))


def fund(**kw):
    f = dict(fund="Test", currency="USD", vintage=2020, commitment=1_000_000, paid_in=1_000_000,
             distributed=0, nav=1_000_000, life=12, bow=2.5, growth=0.10, invest_period=4)
    f.update(kw)
    return f


class TestTA(unittest.TestCase):
    def test_one_year_by_hand(self):
        # age 6 in 2026 -> rate (6/12)^2.5 = 0.17678; dist = 0.17678 * 1.1m
        r = ta_model.project_fund(fund(), YEARS)[0]
        self.assertAlmostEqual(r["dist"], 194454.5, delta=1)
        self.assertAlmostEqual(r["end_nav"], 1_100_000 - r["dist"], delta=0.01)

    def test_call_window(self):
        f = fund(vintage=2024, invest_period=3, commitment=1_500_000, paid_in=300_000)
        calls = ta_model.call_schedule(f, YEARS)
        self.assertEqual(calls[2026], 600_000)
        self.assertEqual(calls[2027], 600_000)
        self.assertEqual(calls[2028], 0)

    def test_harvest_age_never_calls(self):
        f = fund(vintage=2015, paid_in=800_000)
        self.assertEqual(sum(ta_model.call_schedule(f, YEARS).values()), 0)

    def test_nav_stays_positive(self):
        out, _ = ta_model.run()
        for rows in out.values():
            self.assertTrue(all(r["end_nav"] >= 0 for r in rows))


class TestDirects(unittest.TestCase):
    def test_basis_reconciles(self):
        rows = directs.load()
        _, cos = directs.exits(rows, YEARS)
        self.assertEqual(directs.check_basis(rows, cos), 8_150_000)


if __name__ == "__main__":
    unittest.main()
