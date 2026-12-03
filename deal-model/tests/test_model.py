import json
import os
import unittest

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import model

A = json.load(open("assumptions.json"))


class TestModel(unittest.TestCase):
    def test_sources_equal_uses(self):
        r = model.lbo(A)
        self.assertAlmostEqual(r["equity"] + r["senior"] + r["sub"], r["ev"] + r["fees"] + A["min_cash"])

    def test_irr_matches_moic_for_single_exit(self):
        r = model.lbo(A)
        self.assertAlmostEqual(r["irr"], r["moic"] ** (1 / 5) - 1, places=6)

    def test_debt_only_goes_down(self):
        bal = [y["senior"] for y in model.lbo(A)["years"]]
        self.assertEqual(bal, sorted(bal, reverse=True))

    def test_paying_more_lowers_irr(self):
        self.assertGreater(model.lbo(A, entry=8.0)["irr"], model.lbo(A, entry=10.0)["irr"])

    def test_stock_vs_debt_follows_earnings_yield(self):
        # stock is the cheaper currency when earnings yield < after-tax cost of debt
        q = A["acquirer"]
        earnings_yield = q["net_income"] / q["shares"] / q["share_price"]
        after_tax_debt = q["cost_of_debt"] * (1 - A["tax_rate"])
        a = json.loads(json.dumps(A))
        a["acquirer"]["pct_stock"] = 1.0
        all_stock_better = model.accretion(a)["accretion"] > model.accretion(A)["accretion"]
        self.assertEqual(all_stock_better, earnings_yield < after_tax_debt)


if __name__ == "__main__":
    unittest.main()
