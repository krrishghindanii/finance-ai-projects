"""Writes a made-up buyer universe to data/buyers.csv. Seeded so it's the same every run."""
import csv
import random

random.seed(7)

FIRST = ["Northgate", "Lindell", "Harrow", "Bexley", "Calder", "Ashby", "Redfern", "Marlow", "Kestrel", "Thorne",
         "Wexford", "Ellery", "Garland", "Halden", "Ivers", "Juno", "Kerrigan", "Larch", "Morrow", "Norland",
         "Oakhurst", "Pryor", "Quill", "Rowan", "Sable", "Tamsin", "Upton", "Vance", "Whitlow", "Yardley"]
STRAT_SUFFIX = ["Packaging", "Containers", "Films", "Materials", "Box Co", "Industries", "Plastics", "Paper Group"]
PE_SUFFIX = ["Capital", "Partners", "Equity", "Capital Partners", "Investments"]
SECTORS = ["Food packaging", "Industrial packaging", "Specialty films", "Paper & pulp", "Consumer products", "Chemicals", "Logistics"]
REGIONS = ["Midwest", "Northeast", "Southeast", "West", "Canada", "Europe"]


def strategic(i):
    sector = random.choices(SECTORS, weights=[5, 4, 3, 3, 2, 2, 1])[0]
    return {"name": f"{FIRST[i % 30]} {random.choice(STRAT_SUFFIX)}", "type": "Strategic", "sector": sector,
            "hq": random.choice(REGIONS), "revenue_m": round(random.lognormvariate(6.3, 1.0)),
            "dry_powder_m": "", "packaging_deals_5y": random.choice([0, 0, 1, 1, 2, 3, 4]),
            "typical_ev_min_m": "", "typical_ev_max_m": "", "owns_competitor": random.random() < 0.15}


def sponsor(i):
    lo = random.choice([25, 50, 75, 100, 150, 250])
    return {"name": f"{FIRST[(i * 7) % 30]} {random.choice(PE_SUFFIX)}", "type": "Sponsor",
            "sector": random.choice(["Industrials", "Packaging", "Generalist", "Consumer", "Business services"]),
            "hq": random.choice(REGIONS[:5]), "revenue_m": "", "dry_powder_m": round(random.lognormvariate(6.0, 0.9)),
            "packaging_deals_5y": random.choice([0, 0, 0, 1, 1, 2, 3]), "typical_ev_min_m": lo,
            "typical_ev_max_m": lo * random.choice([3, 4, 6]), "owns_competitor": random.random() < 0.2}


if __name__ == "__main__":
    rows = [strategic(i) for i in range(32)] + [sponsor(i) for i in range(38)]
    seen, out = set(), []
    for r in rows:
        while r["name"] in seen:
            r["name"] += " II"
        seen.add(r["name"])
        out.append(r)
    with open("data/buyers.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    print(len(out), "buyers")
