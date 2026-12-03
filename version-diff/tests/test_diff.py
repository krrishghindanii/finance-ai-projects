import os
import unittest

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import make_samples
import pptx_diff
import xlsx_diff


class TestDiff(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        make_samples.model("samples/model_v1.xlsx")
        make_samples.model("samples/model_v2.xlsx", v2=True)
        make_samples.deck("samples/deck_v1.pptx")
        make_samples.deck("samples/deck_v2.pptx", v2=True)

    def test_excel(self):
        kinds = [c["kind"] for c in xlsx_diff.diff("samples/model_v1.xlsx", "samples/model_v2.xlsx")]
        self.assertEqual(kinds[0], "formula overwritten with a hardcode")
        self.assertIn("row inserted", kinds)
        self.assertIn("sheet added", kinds)
        self.assertNotIn("formula changed", kinds)  # shifted references aren't changes

    def test_deck(self):
        ch = pptx_diff.diff("samples/deck_v1.pptx", "samples/deck_v2.pptx")
        self.assertIn("Process", [c["slide"] for c in ch if c["kind"] == "slide moved"])
        self.assertIn("Customer overview", [c["slide"] for c in ch if c["kind"] == "slide added"])
        self.assertTrue(any(c["kind"] == "number changed" and c["new"] == "$124.3M" for c in ch))


if __name__ == "__main__":
    unittest.main()
