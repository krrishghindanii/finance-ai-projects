import os
import unittest

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import redline

NDA = open("samples/buyer_markup_nda.md").read()


def calls(client):
    return {r["clause"]: r["call"] for r in redline.review(NDA, redline.load_playbook(client))}


class TestRedline(unittest.TestCase):
    def test_clients_differ(self):
        h, b = calls("halvorsen"), calls("brightwater-foods")
        self.assertEqual(h["governing law"], "Reject")
        self.assertEqual(b["governing law"], "Accept")
        self.assertEqual(h["non-solicitation"], "Reject")
        self.assertEqual(b["non-solicitation"], "Push back")

    def test_strategic_only_standstill_caught(self):
        self.assertEqual(calls("halvorsen")["standstill"], "Reject")


if __name__ == "__main__":
    unittest.main()
