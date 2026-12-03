import os
import unittest

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import score

T = {"sector": "Food packaging", "adjacent_sectors": ["Specialty films"], "hq": "Midwest",
     "ebitda_m": 20, "ev_multiple_low": 8, "ev_multiple_high": 10}


def buyer(**kw):
    b = {"type": "Strategic", "sector": "Food packaging", "hq": "Midwest", "revenue_m": "900", "dry_powder_m": "",
         "packaging_deals_5y": "3", "typical_ev_min_m": "", "typical_ev_max_m": "", "owns_competitor": "False"}
    b.update(kw)
    return b


class TestScore(unittest.TestCase):
    def test_perfect_strategic(self):
        self.assertEqual(score.score(buyer(), T)[0], 95)

    def test_competitor_penalty(self):
        self.assertEqual(score.score(buyer(owns_competitor="True"), T)[0], 80)

    def test_sponsor_out_of_range(self):
        s, why = score.score(buyer(type="Sponsor", revenue_m="", dry_powder_m="500", typical_ev_min_m="500", typical_ev_max_m="1500"), T)
        self.assertIn("outside their range", why)


if __name__ == "__main__":
    unittest.main()
