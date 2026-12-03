"""Scores every buyer in data/buyers.csv against the target and writes a tiered list.

python3 score.py            -> out/buyer_list.xlsx
Weights are at the top so the deal team can argue about them.
"""
import csv
import json
import os

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

W = {"sector": 35, "size": 30, "deals": 20, "geo": 10, "conflict": -15}
TIERS = [(60, "Tier 1"), (45, "Tier 2"), (0, "Tier 3")]


def num(v):
    return float(v) if v not in ("", None) else None


def score(b, t):
    ev_lo, ev_hi = t["ebitda_m"] * t["ev_multiple_low"], t["ebitda_m"] * t["ev_multiple_high"]
    why, pts = [], 0

    if b["sector"] == t["sector"] or b["sector"] == "Packaging":
        pts += W["sector"]; why.append("same sector")
    elif b["sector"] in t["adjacent_sectors"]:
        pts += W["sector"] * 0.6; why.append("adjacent sector")
    elif b["sector"] == "Generalist":
        pts += W["sector"] * 0.4

    if b["type"] == "Strategic":
        rev = num(b["revenue_m"])
        # a strategic can usually stretch to a deal about a third of its own revenue
        cap = rev / 3
        if cap >= ev_hi:
            pts += W["size"]; why.append(f"can afford it (${rev:,.0f}M revenue)")
        elif cap >= ev_lo:
            pts += W["size"] * 0.5; why.append("stretch on size")
        else:
            why.append("probably too small")
    else:
        lo, hi, powder = num(b["typical_ev_min_m"]), num(b["typical_ev_max_m"]), num(b["dry_powder_m"])
        if lo <= ev_lo and hi >= ev_hi and powder >= ev_hi * 0.5:
            pts += W["size"]; why.append(f"in their range (${lo:.0f}-{hi:.0f}M)")
        elif lo <= ev_hi and hi >= ev_lo:
            pts += W["size"] * 0.5; why.append("edge of their range")
        else:
            why.append("outside their range")

    d = int(b["packaging_deals_5y"])
    pts += min(d, 3) / 3 * W["deals"]
    if d:
        why.append(f"{d} packaging deal{'s' if d > 1 else ''} in 5 yrs")

    if b["hq"] == t["hq"]:
        pts += W["geo"]; why.append("same region")
    elif b["hq"] in ("Europe", "Canada"):
        pts += W["geo"] * 0.3

    if b["owns_competitor"] == "True":
        pts += W["conflict"]; why.append("owns a competitor, careful what we share")
    return round(max(0, pts)), "; ".join(why)


def tier(s):
    return next(name for cut, name in TIERS if s >= cut)


def build(target_path="data/target.json", buyers_path="data/buyers.csv"):
    t = json.load(open(target_path))
    rows = []
    for b in csv.DictReader(open(buyers_path)):
        s, why = score(b, t)
        rows.append({**b, "score": s, "tier": tier(s), "why": why})
    rows.sort(key=lambda r: -r["score"])
    return t, rows


def write(t, rows, path="out/buyer_list.xlsx"):
    wb = Workbook()
    ws = wb.active
    ws.title = "Buyer list"
    ws.append([f"{t['codename']} buyer list", "", f"EV range ${t['ebitda_m'] * t['ev_multiple_low']:.0f}-{t['ebitda_m'] * t['ev_multiple_high']:.0f}M"])
    ws["A1"].font = Font(bold=True, size=13)
    head = ["Rank", "Buyer", "Type", "Sector", "HQ", "Score", "Tier", "Why", "Owner", "Status", "Notes"]
    ws.append(head)
    for c in ws[2]:
        c.font, c.fill = Font(bold=True), PatternFill("solid", fgColor="E8ECF1")
    fills = {"Tier 1": "DDEBDD", "Tier 2": "FFF4D6", "Tier 3": "FFFFFF"}
    for i, r in enumerate(rows, 1):
        ws.append([i, r["name"], r["type"], r["sector"], r["hq"], r["score"], r["tier"], r["why"], "", "Not contacted", ""])
        ws.cell(ws.max_row, 7).fill = PatternFill("solid", fgColor=fills[r["tier"]])
    dv = DataValidation(type="list", formula1='"Not contacted,Teaser sent,NDA signed,CIM sent,IOI,Passed"')
    ws.add_data_validation(dv)
    dv.add(f"J3:J{ws.max_row}")
    for col, w in zip("ABCDEFGHIJK", [6, 28, 10, 20, 11, 7, 8, 60, 12, 15, 30]):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "C3"

    s = wb.create_sheet("Summary")
    s.append(["Tier", "Strategic", "Sponsor", "Total"])
    for name in ("Tier 1", "Tier 2", "Tier 3"):
        r = s.max_row + 1
        s.append([name, f'=COUNTIFS(\'Buyer list\'!G:G,A{r},\'Buyer list\'!C:C,"Strategic")',
                  f'=COUNTIFS(\'Buyer list\'!G:G,A{r},\'Buyer list\'!C:C,"Sponsor")', f"=B{r}+C{r}"])
    s.append(["Weights", json.dumps(W)])
    os.makedirs("out", exist_ok=True)
    wb.save(path)


if __name__ == "__main__":
    t, rows = build()
    write(t, rows)
    for r in rows[:12]:
        print(f"{r['score']:>3} {r['tier']}  {r['name']:28} {r['type']:9}  {r['why']}")
    print(f"... {len(rows)} buyers, {sum(r['tier'] == 'Tier 1' for r in rows)} in tier 1. wrote out/buyer_list.xlsx")
