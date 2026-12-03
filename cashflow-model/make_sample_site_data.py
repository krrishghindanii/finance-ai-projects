"""Writes the data files for site/ with invented numbers.

Same shapes as the files the real site reads (data.js, fund_sheets.js, backoffice_sync.js,
accrual.js, cash_sheet.js, source_sheet.js, decisions.js). Every name and number here is
made up from a fixed seed; nothing is read from or scaled off real data.

    python3 make_sample_site_data.py
"""
import json
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent / "site"
rng = random.Random(20261201)

ANCHOR = 2025
BUILT = "2026-10-01"
CASH_ASOF = "2026-04-30"
BOOK_ASOF = "2026-06-30"
POOL = 80_000_000.0
FX_NOW = {"BRL": 5.24, "GBP": 0.751}

# (code, name, geography, currency, vintage, status)
FUND_SPECS = [
    ("OMF1", "Old Mill Fund I", "US+Canada", "USD", 2009, "writeoff"),
    ("NFG1", "Northfield Growth I", "US+Canada", "USD", 2010, "active"),
    ("NFG2", "Northfield Growth II", "US+Canada", "USD", 2014, "active"),
    ("NFG3", "Northfield Growth III", "US+Canada", "USD", 2019, "active"),
    ("BWC1", "Bluewater Capital I", "US+Canada", "USD", 2012, "active"),
    ("BWC2", "Bluewater Capital II", "US+Canada", "USD", 2017, "active"),
    ("LKS2", "Larkspur Ventures II", "US+Canada", "USD", 2015, "active"),
    ("LKS3", "Larkspur Ventures III", "US+Canada", "USD", 2020, "active"),
    ("LKS4", "Larkspur Ventures IV", "US+Canada", "USD", 2023, "active"),
    ("IBP1", "Ironbridge Partners I", "US+Canada", "USD", 2016, "active"),
    ("IBP2", "Ironbridge Partners II", "US+Canada", "USD", 2021, "active"),
    ("CLF1", "Copperleaf Impact Fund I", "Emerging Markets (Global)", "USD", 2013, "active"),
    ("CLF2", "Copperleaf Impact Fund II", "Emerging Markets (Global)", "USD", 2018, "active"),
    ("TMF1", "Tamarind Frontier Fund I", "Emerging Markets (Global)", "USD", 2014, "active"),
    ("TMF2", "Tamarind Frontier Fund II", "Emerging Markets (Global)", "USD", 2019, "active"),
    ("TMF3", "Tamarind Frontier Fund III", "Emerging Markets (Global)", "USD", 2024, "active"),
    ("HSF1", "Halcyon Seed Fund I", "US+Canada", "USD", 2022, "active"),
    ("GPV1", "Granite Peak Ventures I", "US+Canada", "USD", 2018, "active"),
    ("GPV2", "Granite Peak Ventures II", "US+Canada", "USD", 2023, "active"),
    ("AAF1", "Aurora Access Fund I", "Emerging Markets (Global)", "USD", 2015, "active"),
    ("AAF2", "Aurora Access Fund II", "Emerging Markets (Global)", "USD", 2021, "active"),
    ("AAF3", "Aurora Access Fund III", "Emerging Markets (Global)", "USD", 2025, "active"),
    ("WEF1", "Wildflower Education Fund I", "US+Canada", "USD", 2022, "active"),
    ("PCO3", "Pinecrest Opportunity Fund III", "US+Canada", "USD", 2024, "active"),
    ("MGV1", "Marigold Ventures I", "US+Canada", "USD", 2021, "active"),
    ("MGV2", "Marigold Ventures II", "US+Canada", "USD", 2025, "active"),
    ("KGP1", "Kingfisher Growth Partners I", "Emerging Markets (Global)", "USD", 2016, "active"),
    ("KGP2", "Kingfisher Growth Partners II", "Emerging Markets (Global)", "USD", 2022, "active"),
    ("RLV1", "Redwood Lane Ventures I", "US+Canada", "USD", 2024, "active"),
    ("HVS2", "Harborview Seed II", "US+Canada", "USD", 2026, "pipeline"),
    ("AGF1", "Andes Growth Fund I", "LATAM (excl. Brazil)", "USD", 2013, "active"),
    ("AGF2", "Andes Growth Fund II", "LATAM (excl. Brazil)", "USD", 2018, "active"),
    ("PMV1", "Pampas Ventures I", "LATAM (excl. Brazil)", "USD", 2021, "active"),
    ("PMV2", "Pampas Ventures II", "LATAM (excl. Brazil)", "USD", 2025, "active"),
    ("IPC1", "Ipe Capital FIP I", "Brazil", "BRL & USD", 2012, "writeoff"),
    ("ASG1", "Atlantica Social Growth I", "Brazil", "BRL", 2016, "active"),
    ("ASG2", "Atlantica Social Growth II", "Brazil", "BRL", 2021, "active"),
    ("ASG3", "Atlantica Social Growth III", "Brazil", "BRL", 2025, "active"),
    ("TCF1", "Thames Catalyst Fund I", "Europe", "GBP", 2019, "active"),
    ("TCF2", "Thames Catalyst Fund II", "Europe", "GBP", 2023, "active"),
]
YOUNG_IP5 = {"AAF3"}          # one fund with a 5-year investment period
TBC_CODES = ["TMF3", "PCO3", "RLV1", "AAF3", "MGV2", "PMV2", "ASG3", "HVS2"]

HEADER = ["Calendar Year", "Fund Age", "Beginning NAV", "Beginning Uncalled", "Call Fraction",
          "Actual Paid-In (reported)", "Forecast Calls", "Cumulative (Actual + Forecast)", "NAV Growth",
          "Dist. Rate", "Annual Distributions", "Cumulative Distributions", "Ending NAV", "Net CF to LP",
          "Cumulative Net CF", "DPI", "TVPI"]


def r2(x):
    return round(x, 2)


def r4(x):
    return round(x, 4)


def money(lo, hi, step=1):
    return float(round(rng.uniform(lo, hi) / step) * step)


def make_fund(spec):
    code, name, geo, cur, vint, status = spec
    age = ANCHOR - vint
    commit = rng.choice([250_000, 300_000, 500_000, 500_000, 750_000, 1_000_000, 1_000_000, 1_500_000, 2_000_000])
    if cur != "USD":
        commit = money(commit * 0.8, commit * 1.2, 1)
    life = rng.randint(10, 14) if vint <= 2019 else 15
    bow = rng.randint(6, 11) if vint <= 2019 else 8
    ip = 5 if code in YOUNG_IP5 else 3
    if status == "pipeline":
        paid = 0.0
    elif age >= 3:
        paid = r2(commit * rng.uniform(0.86, 1.0))
    elif age >= 1:
        paid = float(round(commit * age / 3 * rng.uniform(0.55, 0.95)))
    else:
        paid = 0.0 if rng.random() < 0.5 else float(round(commit * rng.uniform(0.05, 0.15)))
    if status == "writeoff":
        dists = r2(paid * rng.uniform(0.1, 0.3))
        nav = 0.0
    elif age >= 5:
        dists = r2(paid * rng.choice([0, 0.05, 0.2, 0.45, 0.8, 1.3, 2.1]) * rng.uniform(0.8, 1.2))
        nav = r2(paid * rng.uniform(0.25, 1.6))
    elif age >= 3:
        dists = r2(paid * rng.uniform(0, 0.08))
        nav = r2(paid * rng.uniform(0.85, 1.25))
    else:
        dists, nav = 0.0, paid
    if age >= 3 and paid:
        g = ((nav + dists) / paid) ** (1 / age) - 1
        growth = round(min(0.16, max(0.012, g)), 4)
    else:
        growth = 0.045
    if status == "writeoff":
        life, bow, growth = 1e-06, 3, round(rng.uniform(0.03, 0.05), 3)
    facts = {"commitment": commit, "life": life, "bow": bow, "yield": 0, "invPeriod": ip, "harvest": 8, "young": 5,
             "paidIn": paid, "dists": dists, "navIn": nav, "uncalled": r2(max(0.0, commit - paid)), "vintage": vint,
             "growth": growth}
    anchor = 0.0 if status == "writeoff" else (paid if age < 5 else nav)
    return {"code": code, "name": name, "status": status, "geography": geo, "currency": cur,
            "facts": facts, "anchorNAV": anchor}


def call_fractions(fa, n, anchor_age, start=1):
    out = [0.0] * n
    if anchor_age >= fa["harvest"]:
        return out
    first, y0 = fa["vintage"] + start, ANCHOR + 1
    off = max(0, first - y0)
    rem = round(fa["invPeriod"] - max(0, y0 - first))
    if rem <= 0:
        return out
    for i in range(min(rem, n - off)):
        out[off + i] = 1 / rem
    return out


def project(f):
    """Takahashi-Alexander, the way the fund tabs do it (calls over vintage+1 .. vintage+IP)."""
    fa = f["facts"]
    young = ANCHOR - fa["vintage"] < fa["young"]
    years = list(range(ANCHOR + 1, (2041 if young else 2038) + 1))
    n, anchor_age = len(years), ANCHOR - fa["vintage"]
    frac = call_fractions(fa, n, anchor_age)
    unc0 = max(0.0, fa["uncalled"])
    nav, unc = f["anchorNAV"], unc0
    cum_paid, cum_d, cum_net = fa["paidIn"], fa["dists"], 0.0
    ratio = lambda a, b: (a / b) if b else None
    grid = [[ANCHOR, anchor_age, fa["paidIn"], None, None, fa["paidIn"], None, fa["paidIn"], fa["dists"], None, None,
             fa["dists"], f["anchorNAV"], 0, 0, ratio(fa["dists"], cum_paid), ratio(fa["dists"] + f["anchorNAV"], cum_paid)]]
    calls, dists, ends = [], [], []
    for i, t in enumerate(years):
        age = anchor_age + i + 1
        c = 0.0 if f["status"] == "pipeline" else min(unc, frac[i] * unc0)
        growth = nav * fa["growth"]
        rate = min(1.0, max(fa["yield"], (max(age, 0) / fa["life"]) ** fa["bow"]))
        d = rate * (nav + growth)
        begin, begin_unc = nav, unc
        nav = nav + growth + c - d
        unc -= c
        cum_paid += c
        cum_d += d
        cum_net += d - c
        calls.append(r4(c)); dists.append(r4(d)); ends.append(r4(nav))
        grid.append([t, age, r4(begin), r2(begin_unc), r4(frac[i] if f["status"] != "pipeline" else 0), fa["paidIn"], r4(c),
                     r4(cum_paid), r4(growth), r4(rate) if rate < 1 else 1, r4(d), r4(cum_d), r4(nav), r4(d - c), r4(cum_net),
                     None if not cum_paid else round(cum_d / cum_paid, 6),
                     None if not cum_paid else round((cum_d + nav) / cum_paid, 6)])
    return {"years": years, "calls": calls, "dists": dists, "endNAV": ends}, grid


def fx_block(f):
    cur = f["currency"]
    local_cur = "BRL" if cur.startswith("BRL") else cur
    vint = f["facts"]["vintage"]
    date = f"{vint}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}"
    then = round(rng.uniform(3.2, 5.7), 4) if local_cur == "BRL" else round(rng.uniform(0.70, 0.84), 5)
    local = round(f["facts"]["commitment"] * then, -3)
    usd_then = round(local / then)
    usd_now = round(local / FX_NOW[local_cur])
    note = (f"Commitment converted at the reference rate on the {date} investment date; "
            f"paid-in and distributions are the back office's booked USD.")
    return [["CURRENCY", "Rate", "USD at that rate", "See the FX Rates tab"],
            ["Reporting currency", local_cur, None, None],
            ["Commitment in local currency", local, None, None],
            ["Investment date", date, None, None],
            ["At the investment date", then, usd_then, None],
            ["At 2026-08-31", FX_NOW[local_cur], usd_now, None],
            ["Currency movement since", None, usd_now - usd_then, None],
            ["Commitment on this tab (USD)", None, round(f["facts"]["commitment"]), None],
            ["Commitment on Contents (USD)", None, round(f["facts"]["commitment"]), None],
            [note, None, None, None]], date


# ---------------------------------------------------------------- funds
funds, sheets, fund_dates = [], {}, {}
for spec in FUND_SPECS:
    f = make_fund(spec)
    wb, grid = project(f)
    f["wb"] = wb
    funds.append(f)
    fa = f["facts"]
    basis = "written off" if f["status"] == "writeoff" else ("cost (young)" if ANCHOR - fa["vintage"] < fa["young"] else "ownership-scaled estimate")
    fx, date = fx_block(f) if f["currency"] != "USD" else ([], f"{fa['vintage']}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}")
    fund_dates[f["code"]] = date
    sheets[f["code"]] = {"name": f["name"], "tab": f"{f['code']} {f['name']}"[:28], "gid": rng.randint(10_000_000, 2_000_000_000),
                         "currency": f["currency"], "navBasis": basis,
                         "facts": dict(fa, currency=None if f["currency"] == "USD" else f["currency"], navBasis=basis),
                         "fx": fx, "header": HEADER, "grid": grid}

# ---------------------------------------------------------------- directs
def eq(company, inv, date, status, deployed, exit=None, mult=None, nav=None, note=None, basis="Equity MOIC", up_k=1.5, returned=0):
    if status != "Active" or exit is None:
        return {"company": company, "investment": inv, "type": "Equity", "date": date, "status": status, "exit": exit,
                "deployed": deployed, "nav": nav if nav is not None else 0, "returned": returned, "baseMult": None,
                "base": 0, "up": 0, "basis": None, "note": note}
    base = round(deployed * mult, 2)
    return {"company": company, "investment": inv, "type": "Equity", "date": date, "status": status, "exit": exit,
            "deployed": deployed, "nav": nav if nav is not None else deployed, "returned": returned, "baseMult": mult,
            "base": base, "up": round(base * up_k, 2), "basis": basis, "note": note}


def note_row(company, inv, date, status, deployed, exit=None, rate=0.12, nav=None, note=None, returned=0):
    if status != "Active" or exit is None:
        return {"company": company, "investment": inv, "type": "Convertible / bridge", "date": date, "status": status,
                "exit": exit, "deployed": deployed, "nav": nav if nav is not None else 0, "returned": returned,
                "baseMult": None, "base": 0, "up": 0, "basis": None, "note": note}
    yrs = 2026.4 - (int(date[:4]) + (int(date[5:7]) - 1) / 12) if date else 1
    bal = nav if nav is not None else float(round(deployed * (1 + rate) ** yrs))
    return {"company": company, "investment": inv, "type": "Convertible / bridge", "date": date, "status": status,
            "exit": exit, "deployed": deployed, "nav": bal, "returned": returned, "baseMult": round(bal / deployed, 2),
            "base": bal, "up": bal, "basis": "1x principal + accrued interest", "note": note}


D = []
D += [eq("Arboreal Kids", "Series B", "2021-08", "Active", 612_480.55, 2030, 1.0)]
D += [eq("Bloomwell", "Series Seed", "2022-06", "Inactive", 250_000, nav=250_000)]
D += [note_row("Brightpath LLC", "Bridge", "2023-09", "Active", 800_000, 2026, nav=800_000,
               note="Wind-down. Part of the bridge was repaid; the remaining cash covers shutdown costs. Recovery capped at $40K."),
      note_row("Brightpath LLC", "SAFE", "2022-03", "Inactive", 300_000)]
D[-2].update(baseMult=0.05, base=40_000, up=40_000, basis="Wind-down recovery cap")
D += [note_row("Cinder Analytics", "Pre-Seed SAFE", "2023-04", "Active", 400_000, 2030, nav=400_000),
      note_row("Cinder Analytics", "Bridge", "2024-08", "Active", 200_000, 2030, nav=176_420, returned=50_000,
               note="$50,000 already returned on the bridge, not netted off here.")]
D[-2].update(baseMult=1, base=400_000, up=600_000, basis="Equity MOIC", type="Equity")
D += [eq("Clearloan Financing", "Series B-1", "2018-05", "Inactive", 400_000),
      eq("Clearloan Financing", "Growth Notes", "2021-07", "Active", 1_650_000, 2028, 0.6, nav=990_000,
         basis="Equity MOIC (markdown holds)", up_k=1.0, note="Markdown assumed to hold through exit.")]
D += [eq("Coralline Health", "Series B", "2022-04", "Active", 342_150, 2027, 1.0)]
D += [eq("Fernway Learning", "Pre-seed", "2023-06", "Active", 400_000, 2029, 1.0),
      eq("Fernway Learning", "Seed", "2025-02", "Active", 150_000, 2029, 1.0)]
D += [eq("Gridline Robotics", "Seed-2", "2021-02", "Active", 380_000, 2026, 0.7, nav=266_000, up_k=1.0,
         note="Still holds shares after the acquisition; marked down to 0.7x.")]
D += [eq("Junction One", "Seed", "2022-10", "Active", 600_000, 2028, 1.0),
      eq("Junction One", "Seed extension", "2023-09", "Active", 200_000, 2028, 1.0)]
D += [eq("Kestrel Education", "Series A", "2017-09", "Active", 540_000, 2028, 1.8, note="Equity and bridges modelled separately."),
      note_row("Kestrel Education", "Bridge Financing 1 (2020-04)", "2020-04", "Active", 450_000, 2028, 0.1191),
      note_row("Kestrel Education", "Bridge Financing 2 (2021-06)", "2021-06", "Active", 220_000, 2028, 0.1191),
      note_row("Kestrel Education", "Bridge Financing 3 (2023-01)", "2023-01", "Active", 240_000, 2028, 0.12),
      note_row("Kestrel Education", "Bridge Financing (2019-03)", "2019-03", "Inactive", 200_000, nav=200_000)]
D += [eq("Kestrel Labs", "Series A", "2019-07", "Active", 760_000, 2031, 1.0),
      note_row("Kestrel Labs", "Convertible Note (2022-03)", "2022-03", "Active", 450_000, 2031, 0.1191),
      note_row("Kestrel Labs", "Convertible Note 2 (2023-11)", "2023-11", "Active", 420_000, 2031, 0.1191)]
D += [note_row("Ledgerly", "Bridge", "2025-08", "Active", 450_000, 2026, nav=225_000)]
D[-1].update(baseMult=0.5, base=225_000, up=225_000)
D += [eq("Ledgerly", "Pre Seed", "2023-11", "Active", 220_000, 2026, 0.5, nav=110_000, up_k=1.0,
         note="Exit expected soon. Binary: 0.5x or nothing.")]
D += [eq("Lumen Literacy", "Series A-1", "2019-11", "Active", 900_000, 2029, 1.0, nav=1_026_000),
      eq("Lumen Literacy", "Series A-2", "2021-02", "Active", 640_250, 2029, 1.0, nav=729_885),
      eq("Lumen Literacy", "Seed-1", "2018-03", "Inactive", 150_000, nav=171_000),
      eq("Lumen Literacy", "Seed-2", "2018-11", "Inactive", 180_000, nav=205_200)]
D[-4]["note"] = "Seed rounds rolled into the Series A; only Series A-1/A-2 project."
D += [eq("Mapleleaf Learning", "Seed", "2025-02", "Active", 255_310, 2034, 1.0, nav=276_100)]
D += [note_row("Nimbus Skills", "Pre-Seed Extension SAFE", "2026-03", "Active", 300_000, 2036, nav=300_000,
               note="75% go to zero, 25% exit at 2x. Nets to an aggregate loss.")]
D[-1].update(baseMult=0.5, base=150_000, up=150_000, basis="75% to zero / 25% at 2x")
D += [note_row("Orbitask", "Seed SAFE", "2020-11", "Active", 120_000, 2030, nav=158_240),
      note_row("Orbitask", "Seed II SAFE", "2022-06", "Active", 400_000, 2030, nav=400_000)]
D[-1].update(baseMult=1)
D += [eq("Ostrava Ed", "Series A-1", "2019-03", "Active", 520_000, note="Written off. The CRM still flags it active."),
      eq("Ostrava Ed", "Series A-2", "2019-11", "Inactive", 610_000),
      note_row("Ostrava Ed", "Bridge", "2021-04", "Inactive", 450_000)]
D += [eq("Pathwise Careers", "Series A", "2021-06", "Active", 255_000, 2028, 1.0)]
D += [eq("Pebble Finance", "Series A", "2020-09", "Inactive", 600_000),
      note_row("Pebble Finance", "Bridge Loan", "2021-08", "Inactive", 120_000)]
D += [eq("Quillmark", "Seed", "2023-09", "Active", 400_000, 2033, 3.0, nav=1_250_000, note="Best mark in the book. 3x base.")]
D += [eq("Sprout Academy", "Pre-seed", "2023-11", "Active", 120_000, 2033, 1.0)]
D += [eq("Tidewater Finance", "Series C-1", "2021-07", "Active", 1_720_000, 2026, 1.4, nav=2_400_000)]
D[-1].update(base=2_400_000, up=3_600_000, baseMult=1.4)
D += [note_row("Harbor Works", "SAFE", "2024-06", "Active", 400_000, 2033, nav=400_000)]
D[-1].update(baseMult=1)
D += [note_row("Veranda Labs", "Convertible Note", "2018-10", "Active", 180_000, 2028, nav=211_900, returned=18_400,
               note="The CRM records no distribution; $18,400 was already returned.")]
D[-1].update(baseMult=1.18)
D += [note_row("Waypoint Mentors", "SAFE", "2023-02", "Inactive", 60_000, returned=41_250)]
D += [eq("Kitewing", "Seed", "2020-01", "Inactive", 450_000), eq("Kitewing", "Series A", "2021-05", "Inactive", 300_000)]
D.sort(key=lambda r: r["company"].lower())

# ---------------------------------------------------------------- fixed income
FI = [{"name": "Meridian Credit US", "principal": 6_000_000.0, "committed": 6_000_000.0, "statementYield": 8.25, "statementAsOf": "2026-Q1",
       "sofrAtStatement": 3.7, "floor": 0.0, "mgrAdjBps": 0, "inception": "2025-01-01", "entity": "Sample Holdings LP", "distToDate": 0.0},
      {"name": "Meridian Credit EM", "principal": 2_500_000.0, "committed": 2_500_000.0, "statementYield": 7.35, "statementAsOf": "2026-Q1",
       "sofrAtStatement": 3.7, "floor": 0.0, "mgrAdjBps": 0, "inception": "2025-01-01", "entity": "Sample Feeder Ltd", "distToDate": 0.0},
      {"name": "Baobab Opportunity Fund", "principal": 4_000_000.0, "committed": 4_000_000.0, "statementYield": 10.1, "statementAsOf": "2026-H1",
       "sofrAtStatement": 3.7, "floor": 0.0, "mgrAdjBps": 0, "inception": "2025-08-14", "entity": "Sample Feeder Ltd", "distToDate": 0.0}]
FI_INCOME = 975_000.0      # the FI dashboard's yearly income on the book (12.5M), drives the default return

baseline = {"built": BUILT,
            "sources": {"funds": "TA model workbook (sample), export 2026-10-01",
                        "directs": "Directs scenario model (sample).xlsx",
                        "fi": "Fixed income data model (sample), SOFR from FRED"},
            "funds": funds, "directs": D,
            "fi": {"funds": FI, "baseLossBps": 125, "bandBps": 75, "sofr": 3.9, "sofrAsOf": "2026-09-28"}}

# ---------------------------------------------------------------- catalytic (seeded in app.js)
CATALYTIC = [("Harbor Light Fund", "2026-01-15", 180_000), ("Riverbend Commons", "2026-01-20", 220_000)]

# ---------------------------------------------------------------- source of numbers + cash sheet
ENT = ["Sample Holdings LP", "Sample Feeder Ltd", "Sample Ventures LLC"]
rows = [["investment_name", "investment_date", "asset_type", "arm", "currency", "committed", "cash_out", "cash_in",
         "calculated_dpi", "status", "TVPI crm", "DPI crm", "geography"]]
book = []   # (bucket, year, committed, out, in)
for f in funds:
    fa = f["facts"]
    if f["status"] == "pipeline":
        continue
    d = fund_dates[f["code"]]
    dpi = fa["dists"] / fa["paidIn"] if fa["paidIn"] else 0
    tv = (fa["dists"] + fa["navIn"]) / fa["paidIn"] if fa["paidIn"] else 0
    rows.append([f["name"], [d, "date"], "fund", rng.choice(ENT), "BRL" if f["currency"].startswith("BRL") else f["currency"],
                 [fa["commitment"], "num"], [fa["paidIn"], "num"], [fa["dists"], "num"] if fa["dists"] else 0, round(dpi, 6),
                 f["status"], round(tv, 2), round(dpi, 2), f["geography"]])
    book.append(("funds", int(d[:4]), fa["commitment"], fa["paidIn"], fa["dists"]))
for r in D:
    d = (r["date"] or "2026-01") + "-15"
    rows.append([f"{r['company']} {r['investment']}", [d, "date"], "equity" if r["type"] == "Equity" else "convertible note",
                 rng.choice(ENT), "USD", [r["deployed"], "num"], [r["deployed"], "num"], [r["returned"], "num"] if r["returned"] else 0,
                 round(r["returned"] / r["deployed"], 6), r["status"].lower(), 0, 0, "US+Canada"])
    book.append(("directs", int(d[:4]), r["deployed"], r["deployed"], r["returned"]))
for x in FI:
    rows.append([x["name"], [x["inception"], "date"], "fixed income", x["entity"], "USD", [x["committed"], "num"],
                 [x["principal"], "num"], 0, 0, "active", 0, 0, "Emerging Markets (Global)"])
    book.append(("fi", int(x["inception"][:4]), x["committed"], x["principal"], 0.0))
for name, d, amt in CATALYTIC:
    rows.append([name, [d, "date"], "catalytic", ENT[2], "USD", [amt, "num"], [amt, "num"], 0, 0, "active", 0, 0, "US+Canada"])
    book.append(("catalytic", 2026, amt, amt, 0.0))
rows[1:] = sorted(rows[1:], key=lambda r: r[0].lower())

by_bucket, by_year = {}, {}
for b, y, c, o, i in book:
    x = by_bucket.setdefault(b, {"committed": 0.0, "out": 0.0, "in": 0.0, "n": 0})
    x["committed"] += c; x["out"] += o; x["in"] += i; x["n"] += 1
    by_year.setdefault(str(y), {}).setdefault(b, 0.0)
    by_year[str(y)][b] += o
for x in by_bucket.values():
    for k in ("committed", "out", "in"):
        x[k] = r2(x[k])
by_year = {y: {b: r2(v) for b, v in by_year[y].items()} for y in sorted(by_year)}
by_year.setdefault("2026", {}).setdefault("funds", 0.0)
out = r2(sum(x["out"] for x in by_bucket.values()))
inn = r2(sum(x["in"] for x in by_bucket.values()))
committed = r2(sum(x["committed"] for x in by_bucket.values()))
avail = r2(POOL - out + inn)
cash_sheet = {"source": "Cash flow project (sample).xlsx", "asOf": CASH_ASOF, "pool": POOL, "out": out, "in": inn,
              "committed": committed, "avail": avail,
              "byBucket": {k: by_bucket[k] for k in ("directs", "funds", "fi", "catalytic")}, "byYear": by_year}

detailed = [["Group", "Fund Name", "Investment Date", "Years Since Investment", "DPI (Calculated)", "DPI (CRM)"]]
groups = [("0-3 Years", 0, 3), ("3-8 Years", 3, 8), ("8+ Years", 8, 99)]
for g, lo, hi in groups:
    members = []
    for f in funds:
        fa = f["facts"]
        if f["status"] == "pipeline":
            continue
        d = fund_dates[f["code"]]
        ys = round(2026.3 - int(d[:4]) - (int(d[5:7]) - 1) / 12, 1)
        if lo <= ys < hi:
            dpi = round(fa["dists"] / fa["paidIn"], 2) if fa["paidIn"] else 0
            members.append([g, f["name"], [d, "date"], ys, dpi, dpi])
    members.sort(key=lambda r: r[2][0])
    detailed += members
    if members:
        avg = sum(m[4] for m in members) / len(members)
        detailed.append([g + " AVERAGE", None, None, None, round(avg, 6), round(avg, 6)])

source_sheet = {"file": "Cash flow project (sample), Apr 30 2026", "asOf": CASH_ASOF, "tabs": [
    {"name": "Cashflow Consolidated", "rows": rows},
    {"name": "Projection", "rows": [["Assumptions:"], ["group directs into write-offs, write-downs, money back and upside"],
                                    ["pick a basic assumption and run a projection (downside and base case)"]]},
    {"name": "Comments", "rows": [["Investment", "Comment"],
                                  ["Atlantica Social Growth II", "Check with the back office whether the commitment is in USD or BRL."],
                                  ["Lumen Literacy", "Back-office figure counts the converted seed notes at their conversion value."],
                                  ["Cinder Analytics", "Not registered in the back office yet; numbers from the CRM."],
                                  ["Brightpath LLC", "Wind-down. Part of the bridge repaid; recovery capped."],
                                  ["Harbor Light Fund", "Not in the back office yet; assumed date of 2026-01-15."],
                                  ["Riverbend Commons", "Not in the back office yet; assumed date of 2026-01-20."]]},
    {"name": "Calculation", "rows": [["Committed Capital", "Outflow", "Inflow", None, "Available to Invest"],
                                     [[committed, "num"], [out, "num"], [inn, "num"], None, [avail, "num"]]]},
    {"name": "Funds - Detailed", "rows": detailed}]}

# ---------------------------------------------------------------- back-office book (Jun 30)
extra_calls = {"TMF3": 112_500.0, "PCO3": 95_000.0, "RLV1": 60_000.0, "LKS4": 75_000.0, "GPV2": 50_000.0}
extra_in = {"NFG2": 64_310.0, "CLF2": 22_870.0, "AGF2": 18_400.0}
cay_funds, bridge = [], []
for f in funds:
    fa = f["facts"]
    if f["status"] == "pipeline" or f["code"] in ("MGV2", "PMV2"):
        continue
    paid = r2(fa["paidIn"] + extra_calls.get(f["code"], 0))
    got = r2(fa["dists"] + extra_in.get(f["code"], 0))
    s = {"paidIn": paid, "dists": got}
    note = None
    if f["currency"] == "USD":
        s["commitment"] = fa["commitment"]
    else:
        note = "Back office booked USD (2026-06-30); commitment kept at the investment-date rate."
    cay_funds.append({"code": f["code"], "set": s, "roll": f["status"] != "writeoff", "note": note})
    if fa["paidIn"] and (f["code"] in extra_calls or f["code"] in extra_in or rng.random() < 0.5):
        bridge.append({"name": f["name"], "code": f["code"], "sheetName": f["name"] + (" " if rng.random() < 0.3 else ""),
                       "sheetOut": fa["paidIn"], "sheetIn": fa["dists"], "out": round(paid), "in": round(got),
                       "dOut": round(paid) - round(fa["paidIn"]), "dIn": round(got) - round(fa["dists"]), "excluded": False})
asg = next(f for f in funds if f["code"] == "ASG1")
bridge.append({"name": asg["name"], "code": "ASG1", "sheetName": asg["name"], "sheetOut": asg["facts"]["paidIn"],
               "sheetIn": asg["facts"]["dists"], "out": round(asg["facts"]["paidIn"] * 4.4), "in": round(asg["facts"]["dists"] * 1.03),
               "dOut": round(asg["facts"]["paidIn"] * 3.4), "dIn": round(asg["facts"]["dists"] * 0.03), "excluded": True})
calls = float(sum(b["dOut"] for b in bridge if not b["excluded"]))
received = float(sum(b["dIn"] for b in bridge if not b["excluded"]))
cay_cash = {"from": avail, "fromAsOf": CASH_ASOF, "calls": calls, "received": received, "avail": r2(avail - calls + received),
            "out": r2(out + calls), "in": r2(inn + received)}

act = lambda c: [r for r in D if r["company"] == c and r["status"] == "Active"]
LUMEN_SEED = 362_480.0     # converted seed notes at their conversion value, in the back-office cost
LUMEN_A2_BOOKED = 671_905.0
LEDGERLY_BOOKED = 735_600.0
lines = {"Kestrel Education": ["Kestrel Education Ltd.", "Kestrel Education #2 (1st Convertible)", "Kestrel Education #3 (2nd Convertible)", "Kestrel Education #4 (3rd Convertible)"],
         "Kestrel Labs": ["Kestrel Labs Ltd.", "Kestrel Labs (1st convertible)", "Kestrel Labs (2nd convertible)"],
         "Orbitask": ["Orbitask SAFE (1st)", "Orbitask SAFE (2nd)"], "Fernway Learning": ["Fernway Learning SAFE 1", "Fernway Learning SAFE 2"],
         "Cinder Analytics": ["Cinder Analytics SAFE", "Cinder Analytics CPN"]}
ccy = {"Coralline Health": "INR", "Pathwise Careers": "INR", "Mapleleaf Learning": "BRL", "Arboreal Kids": "BRL", "Ledgerly": "BRL", "Lumen Literacy": "USD/BRL"}
cay_directs = []
for c in sorted({r["company"] for r in D if r["status"] == "Active"} - {"Cinder Analytics", "Brightpath LLC", "Ostrava Ed"}):
    rs = act(c)
    if c == "Lumen Literacy":
        cost = rs[0]["deployed"] + LUMEN_A2_BOOKED + LUMEN_SEED
    elif c == "Ledgerly":
        cost = LEDGERLY_BOOKED
    elif c == "Gridline Robotics":
        cost = 241_330.0
    elif any(r["type"] != "Equity" for r in rs):
        cost = sum(r["nav"] for r in rs)
    else:
        cost = sum(r["deployed"] for r in rs)
    notes_acc = sum(r["nav"] - r["deployed"] for r in rs if r["type"] != "Equity" and r["nav"] > r["deployed"])
    cay_directs.append({"company": c, "lines": lines.get(c, [c + (" SAFE" if rs[0]["type"] != "Equity" else "")]),
                        "cost": round(cost), "received": sum(r["returned"] for r in rs), "interestCash": 0,
                        "accrued": round(notes_acc * 0.06), "ccy": [ccy.get(c, "USD")]})
cay_directs.append({"company": "Riverbend Commons", "lines": ["Riverbend Commons"], "cost": 220_000, "received": 0,
                    "interestCash": 940, "accrued": 2_115, "ccy": ["USD"]})
cay_directs.append({"company": "Solano Credit Notes", "lines": ["Solano Credit Notes"], "cost": 214_560, "received": 0,
                    "interestCash": 131_200, "accrued": 12_840, "ccy": ["BRL"]})
backoffice = {"source": "Back office cashflow (sample).xlsx", "asOf": BOOK_ASOF, "built": "2026-10-16", "funds": cay_funds,
          "cash": cay_cash, "bridge": bridge, "directs": cay_directs}

# ---------------------------------------------------------------- accrued interest on notes
acc_rows = []
for r in D:
    if r["status"] != "Active" or r["type"] == "Equity" or not r["investment"].startswith(("Bridge Financing", "Convertible Note")):
        continue
    if r["company"] == "Veranda Labs":
        acc_rows.append({"company": r["company"], "investment": r["investment"], "exit": r["exit"], "balance": r["nav"], "sheetBase": r["nav"],
                         "accrued": None, "interest": 0, "rate": None, "years": round(r["exit"] - 2026.15, 2),
                         "contract": "Converted to equity (sample)", "flag": "No longer a note, so no interest.",
                         "doc": "Conversion election (sample).pdf", "url": "#", "memoCheck": None})
        continue
    rate = 0.12 if r["date"] >= "2023" else 0.1191
    yrs = round(r["exit"] - 2026.15, 2)
    accrued = round(r["nav"] * (1 + rate) ** yrs)
    acc_rows.append({"company": r["company"], "investment": r["investment"], "exit": r["exit"], "balance": r["nav"], "sheetBase": r["nav"],
                     "accrued": accrued, "interest": accrued - r["nav"], "rate": rate, "years": yrs,
                     "contract": "SOFR + 8%, added to principal yearly" if rate < 0.12 else "Fixed 12%, added to principal yearly",
                     "flag": "Rate taken from the note agreement (sample).", "doc": "Convertible note agreement (sample).pdf",
                     "url": "#", "memoCheck": None})
accrual = {"asOf": "2026-10-16", "source": "Directs dashboard (sample)", "sofr": {"rate": 3.91, "as_of": "2026-10-15"}, "rows": acc_rows}

# ---------------------------------------------------------------- meeting decisions (invented)
decisions = [
    {"id": "2026-09-29-clearloan-writeoff", "date": "2026-09-29", "source": "Dana Whitfield, Sep 29 portfolio check-in",
     "text": "Clearloan Financing written off: base 0x, nothing more expected. Stays Active (as in the CRM) until the founder call.",
     "directs": [{"company": "Clearloan Financing", "investment": "Growth Notes", "set": {"baseMult": 0, "base": 0, "up": 0},
                  "note": "Written off at the September 29 portfolio check-in. Still active in the CRM."}]},
    {"id": "2026-09-29-gridline-2029", "date": "2026-09-29", "source": "Dana Whitfield, Sep 29 check-in (Marcus Reyes confirmed)",
     "text": "Gridline Robotics exit moved from 2026 to 2029.",
     "directs": [{"company": "Gridline Robotics", "investment": "Seed-2", "set": {"exit": 2029}, "note": "Exit 2029, confirmed by Marcus Reyes."}]},
    {"id": "2026-10-09-funds-paidin", "date": "2026-10-09", "source": "Alex Moreno, after the Oct 8 check-in",
     "text": "Funds paid-in synced to the cash sheet where it shows more called than the model. Only raised, never lowered.",
     "funds": [{"code": c, "set": {"paidIn": r2(next(f for f in funds if f["code"] == c)["facts"]["paidIn"] + v)}} for c, v in list(extra_calls.items())[:3]]},
    {"id": "2026-10-09-asg2-nav-brl", "date": "2026-10-09", "source": "Alex Moreno, Oct 9",
     "text": "ASG2 (Atlantica Social Growth II) NAV read as BRL and converted at 5.24 BRL/USD. To confirm with the back office.",
     "funds": [{"code": "ASG2", "set": {"navIn": r2(next(f for f in funds if f["code"] == "ASG2")["facts"]["navIn"] * 0.96)},
                "note": "NAV treated as BRL and converted at 5.24. Pending back-office confirmation."}]},
    {"id": "2026-10-14-bloomwell-distribution", "date": "2026-10-14", "source": "Dana Whitfield, Oct 14 (founders' confirmation)",
     "text": "Bloomwell wind-down: distribution confirmed at $28,450.00 (11 cents on the $250,000 invested). Transfer pending, so counted as a 2026 inflow.",
     "directs": [{"company": "Bloomwell", "investment": "Series Seed",
                  "set": {"status": "Active", "exit": 2026, "nav": 28_450.0, "baseMult": 0.1138, "base": 28_450.0, "up": 28_450.0, "confirmed": True},
                  "note": "Wind-down distribution of $28,450.00 confirmed by the founders."}]},
    {"id": "2026-10-16-backoffice-jun30", "date": "2026-10-16", "source": "Alex Moreno, Oct 16: match the back-office book (June 30, 2026)",
     "text": "Actuals synced to the back-office book as at June 30, 2026 (the book of record): fund paid-in and received to date in booked USD; the Lumen Literacy and Ledgerly rounds set to their booked cost; Solano Credit Notes added.",
     "funds": "__BOOK_FUNDS__",
     "directs": [{"company": "Lumen Literacy", "investment": "Series A-2", "set": {"deployed": LUMEN_A2_BOOKED, "base": LUMEN_A2_BOOKED, "up": r2(LUMEN_A2_BOOKED * 1.5)},
                  "note": "Back office books the BRL tranche at its booked USD cost. Multiples kept (1x base, 1.5x up)."},
                 {"company": "Ledgerly", "investment": "Pre Seed", "set": {"deployed": r2(LEDGERLY_BOOKED / 3), "base": r2(LEDGERLY_BOOKED / 6), "up": r2(LEDGERLY_BOOKED / 6)},
                  "note": "Both rounds scaled to the back-office booked total. 0.5x kept."},
                 {"company": "Ledgerly", "investment": "Bridge", "set": {"deployed": r2(LEDGERLY_BOOKED * 2 / 3), "base": r2(LEDGERLY_BOOKED / 3), "up": r2(LEDGERLY_BOOKED / 3)},
                  "note": "Scaled to the back-office booked total with the Pre Seed (see that line). 0.5x kept."}],
     "directsAdd": [{"company": "Solano Credit Notes", "investment": "Convertible note (certificates)", "type": "Convertible / bridge", "date": "2023-05",
                     "status": "Active", "exit": None, "deployed": 214_560, "nav": 227_400, "returned": 131_200, "baseMult": None, "base": 0, "up": 0,
                     "basis": None, "note": "In the back-office book and the cash sheet, but missing from the CRM and the directs sheet. No exit year or multiple yet."}]},
    {"id": "2026-10-29-directs-feedback", "date": "2026-10-29", "source": "Dana Whitfield, Oct 29 feedback on the site",
     "text": "Tidewater Finance upside set equal to base. Brightpath's current NAV set to the $40K recovery. Ostrava Ed Series A-1 marked inactive.",
     "directs": [{"company": "Tidewater Finance", "investment": "Series C-1", "set": {"up": 2_400_000}, "note": "Upside set equal to base, since the exit amount is known."},
                 {"company": "Brightpath LLC", "investment": "Bridge", "set": {"nav": 40_000}, "note": "Wind-down. Recovery capped at $40K, so NAV is the $40K."},
                 {"company": "Ostrava Ed", "investment": "Series A-1", "set": {"status": "Inactive"}, "note": "Not active in the CRM. Written off."}]},
]

# ---------------------------------------------------------------- write
OUT.mkdir(parents=True, exist_ok=True)
dump = lambda o, indent=None: json.dumps(o, indent=indent, ensure_ascii=False)
(OUT / "data.js").write_text("window.BASELINE = " + dump(baseline) + ";\n")
(OUT / "fund_sheets.js").write_text("window.FUND_SHEETS = " + dump(sheets) + ";\n")
(OUT / "backoffice_sync.js").write_text("window.BACKOFFICE_SYNC = " + dump(backoffice, 1) + ";\n")
(OUT / "accrual.js").write_text("window.ACCRUAL = " + dump(accrual, 1) + ";\n")
(OUT / "cash_sheet.js").write_text("window.CASH_SHEET = " + dump(cash_sheet, 1) + ";\n")
(OUT / "source_sheet.js").write_text("window.SOURCE_SHEET = " + dump(source_sheet) + ";\n")
dec = dump(decisions, 1).replace('"__BOOK_FUNDS__"', "(window.BACKOFFICE_SYNC || { funds: [] }).funds")
(OUT / "decisions.js").write_text("window.DECISIONS = " + dec + ";\n")

# values app.js hard-codes, printed so they can be checked against it
tbc = {c: [next(f for f in funds if f["code"] == c)["facts"][k] for k in ("commitment", "paidIn")] for c in TBC_CODES}
print("funds", len(funds), "directs", len(D), "companies", len({r["company"] for r in D}))
print("TBC", {c: [v[0], v[1], next(f for f in funds if f["code"] == c)["anchorNAV"]] for c, v in tbc.items()})
print("TBC total commitment", sum(v[0] for v in tbc.values()))
print("2026 fund commitments", sum(f["facts"]["commitment"] for f in funds if f["facts"]["vintage"] == 2026))
print("cash avail", avail, "book avail", cay_cash["avail"], "calls", calls, "received", received)
print("fi rate", FI_INCOME / sum(x["principal"] for x in FI), "lumen seed", LUMEN_SEED)
print("2026 by year", by_year.get("2026"))
