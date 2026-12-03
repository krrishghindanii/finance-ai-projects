import os
import unittest

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pptx import Presentation

import apply


class TestApply(unittest.TestCase):
    def test_parse(self):
        self.assertEqual(apply.parse('slide "Process": change "January 30" to "February 6"'),
                         ("change", ["Process", "January 30", "February 6"]))
        self.assertEqual(apply.parse("make it pop"), (None, None))

    def test_full_run(self):
        out, done, todo = apply.main("samples/deck_v2.pptx", "samples/vp_comments.txt", "out/test_v3.pptx")
        self.assertEqual(todo, [])
        titles = [apply.title(s) for s in Presentation(out).slides]
        self.assertEqual(titles.index("Customer overview"), titles.index("Investment highlights") + 1)
        self.assertIn("Growth levers", titles)
        text = " ".join(r.text for s in Presentation(out).slides for r in apply.runs(s))
        self.assertIn("$126.0M", text)
        self.assertNotIn("West coast expansion", text)


if __name__ == "__main__":
    unittest.main()
