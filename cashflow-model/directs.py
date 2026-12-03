"""Directs. No curve here, each company just gets one multiple (0x, 1x, 2x...) and all
the cash shows up in its exit year. Every round counts since it all rides on one exit."""
import csv
from collections import defaultdict

SCENARIOS = ("bear", "base", "bull")


def load(path="data/directs.csv"):
    with open(path) as f:
        return list(csv.DictReader(f))


def by_company(rows):
    cos = defaultdict(lambda: {"invested": 0.0, "rounds": 0, "exit_year": None})
    for r in rows:
        c = cos[r["company"]]
        c["invested"] += float(r["invested"])
        c["rounds"] += 1
        c["exit_year"] = int(r["exit_year"]) if r["exit_year"] else None
        for s in SCENARIOS:
            c[s] = float(r[s])  # all rounds of a company share one multiple, so the last row's value is used
    return dict(cos)


def exits(rows, years):
    cos = by_company(rows)
    cash = {s: {y: 0.0 for y in years} for s in SCENARIOS}
    for name, c in cos.items():
        if c["exit_year"] in cash["base"]:
            for s in SCENARIOS:
                cash[s][c["exit_year"]] += c["invested"] * c[s]
    return cash, cos


def check_basis(rows, cos):
    total = sum(float(r["invested"]) for r in rows)
    diff = total - sum(c["invested"] for c in cos.values())
    assert abs(diff) < 0.01, f"basis doesn't reconcile, off by {diff}"
    return total


if __name__ == "__main__":
    rows = load()
    cash, cos = exits(rows, range(2026, 2036))
    print(f"{len(cos)} companies, ${check_basis(rows, cos):,.0f} invested")
    for y, v in cash["base"].items():
        print(y, f"{v:>12,.0f}")
