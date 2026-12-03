"""Takahashi-Alexander (Yale) cash flow model for the fund book.

Anchor is the 2025 year-end position; projection runs from settings start_year.
"""
import csv
import json

ANCHOR = 2025


def load_settings(path="data/settings.json"):
    with open(path) as f:
        return json.load(f)


def load_funds(path, fx):
    funds = []
    with open(path) as f:
        for row in csv.DictReader(f):
            rate = fx[row["currency"]]
            fund = {"fund": row["fund"], "currency": row["currency"], "vintage": int(row["vintage"])}
            # one rule for FX: everything converted at the same table, no per-fund overrides
            for k in ("commitment", "paid_in", "distributed", "nav"):
                fund[k] = float(row[k]) * rate
            for k in ("life", "bow", "growth"):
                fund[k] = float(row[k])
            fund["invest_period"] = int(row["invest_period"])
            funds.append(fund)
    return funds


def call_schedule(fund, years, harvest_age=8):
    uncalled = max(0.0, fund["commitment"] - fund["paid_in"])
    age = ANCHOR - fund["vintage"]
    calls = {y: 0.0 for y in years}
    if uncalled == 0 or age >= harvest_age:
        return calls
    # window is vintage+1 .. vintage+invest_period. vintage+invest_period-1 is the
    # easy mistake here, it comes out a year short on every fund
    remaining = fund["invest_period"] - max(0, ANCHOR - fund["vintage"])
    if remaining <= 0:
        # window already closed but money still uncalled, assume it all lands next year
        calls[years[0]] = uncalled
        return calls
    for y in years[:remaining]:
        calls[y] = uncalled / remaining
    return calls


def project_fund(fund, years, harvest_age=8):
    calls = call_schedule(fund, years, harvest_age)
    nav = fund["nav"]
    cum_paid = fund["paid_in"]
    cum_dist = fund["distributed"]
    rows = []
    for y in years:
        age = (ANCHOR - fund["vintage"]) + (y - years[0]) + 1
        rate = min(1.0, (age / fund["life"]) ** fund["bow"])
        growth = nav * fund["growth"]
        dist = rate * (nav + growth)  # calls aren't in the distribution base
        end_nav = nav + growth + calls[y] - dist
        cum_paid += calls[y]
        cum_dist += dist
        rows.append({
            "year": y,
            "begin_nav": nav,
            "calls": calls[y],
            "growth": growth,
            "dist": dist,
            "end_nav": end_nav,
            "net": dist - calls[y],
            "dpi": cum_dist / cum_paid if cum_paid else 0,
            "tvpi": (cum_dist + end_nav) / cum_paid if cum_paid else 0,
        })
        nav = end_nav
    return rows


def run(settings=None):
    settings = settings or load_settings()
    years = list(range(settings["start_year"], settings["end_year"] + 1))
    funds = load_funds("data/funds.csv", settings["fx_to_usd"])
    return {f["fund"]: project_fund(f, years, settings["harvest_age"]) for f in funds}, funds


if __name__ == "__main__":
    out, _ = run()
    for name, rows in out.items():
        first, last = rows[0], rows[-1]
        print(f"{name:26s} calls 2026 {first['calls']:>11,.0f}  dist 2026 {first['dist']:>11,.0f}  TVPI 2035 {last['tvpi']:.2f}x")
