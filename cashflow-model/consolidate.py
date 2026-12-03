"""Pull funds, directs, catalytic and fixed income into one yearly cash picture.

Writes:
  out/consolidated.xlsx   Summary sheet is live formulas
  site/data.js            inputs + fund projections for the dashboard
"""
import csv
import json
import os

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

import directs
import fixed_income
import ta_model

BOLD = Font(bold=True)
HEAD = PatternFill("solid", fgColor="E8ECF1")
MONEY = '#,##0;(#,##0);"-"'


def rows(path):
    with open(path) as f:
        return list(csv.DictReader(f))


def build(scenario="base"):
    s = ta_model.load_settings()
    years = list(range(s["start_year"], s["end_year"] + 1))
    fund_rows, funds = ta_model.run(s)
    d_rows = directs.load()
    d_cash, cos = directs.exits(d_rows, years)
    directs.check_basis(d_rows, cos)
    fi = fixed_income.cashflows(fixed_income.load(), years, s["sofr_path"], s["loss_bps"][scenario])
    cat = {y: 0.0 for y in years}
    for c in rows("data/catalytic.csv"):
        if int(c["exit_year"]) in cat:
            cat[int(c["exit_year"])] += float(c["invested"]) * float(c[scenario])

    table, cash = [], s["starting_cash"]
    for i, y in enumerate(years):
        calls = sum(r[i]["calls"] for r in fund_rows.values())
        dist = sum(r[i]["dist"] for r in fund_rows.values())
        fi_in = fi[y]["coupon"] + fi[y]["principal"] - fi[y]["loss"]
        net = dist + d_cash[scenario][y] + cat[y] + fi_in - calls
        cash += net
        table.append({"year": y, "fund_calls": calls, "fund_dist": dist, "directs": d_cash[scenario][y],
                      "catalytic": cat[y], "fixed_income": fi_in, "net": net, "cash_end": cash})
    return dict(s=s, years=years, fund_rows=fund_rows, funds=funds, d_cash=d_cash, cos=cos, fi=fi, table=table)


def header(ws, cols):
    ws.append(cols)
    for c in ws[ws.max_row]:
        c.font, c.fill = BOLD, HEAD


def write_xlsx(path, b):
    s, years = b["s"], b["years"]
    wb = Workbook()
    ws = wb.active
    ws.title = "Summary"
    header(ws, ["Year", "Fund calls", "Fund distributions", "Directs exits", "Catalytic", "Fixed income", "Net cash", "Ending cash"])
    for i, y in enumerate(years):
        r = i + 2
        prev = "Assumptions!B2" if i == 0 else f"H{r-1}"
        ws.append([y,
                   f"=-SUMIF(Funds!$B:$B,A{r},Funds!$D:$D)",
                   f"=SUMIF(Funds!$B:$B,A{r},Funds!$F:$F)",
                   f"=SUMIF(Directs!$E:$E,A{r},Directs!$F:$F)",
                   b["table"][i]["catalytic"],
                   f"=SUMIF('Fixed Income'!$A:$A,A{r},'Fixed Income'!$E:$E)",
                   f"=SUM(B{r}:F{r})",
                   f"={prev}+G{r}"])
    n = len(years)
    ws.append(["Total"] + [f"=SUM({get_column_letter(c)}2:{get_column_letter(c)}{n+1})" for c in range(2, 8)])
    ws[f"A{n+2}"].font = BOLD

    ws = wb.create_sheet("Funds")
    header(ws, ["Fund", "Year", "Begin NAV", "Calls", "Growth", "Distributions", "End NAV", "DPI", "TVPI"])
    for name, rs in b["fund_rows"].items():
        for r in rs:
            ws.append([name, r["year"], r["begin_nav"], r["calls"], r["growth"], r["dist"], r["end_nav"], r["dpi"], r["tvpi"]])
    for row in ws.iter_rows(min_row=2, min_col=8, max_col=9):
        for c in row:
            c.number_format = '0.00"x"'

    ws = wb.create_sheet("Directs")
    header(ws, ["Company", "Rounds", "Invested", "Base multiple", "Exit year", "Base cash", "Bull cash", "Bear cash"])
    for name, c in sorted(b["cos"].items(), key=lambda kv: (kv[1]["exit_year"] or 9999, kv[0])):
        r = ws.max_row + 1
        ws.append([name, c["rounds"], c["invested"], c["base"], c["exit_year"] or "None",
                   f"=C{r}*D{r}", c["invested"] * c["bull"], c["invested"] * c["bear"]])

    ws = wb.create_sheet("Fixed Income")
    header(ws, ["Year", "Coupon", "Principal", "Expected loss", "Net"])
    for y in years:
        r = ws.max_row + 1
        f = b["fi"][y]
        ws.append([y, f["coupon"], f["principal"], -f["loss"], f"=SUM(B{r}:D{r})"])

    ws = wb.create_sheet("Assumptions")
    header(ws, ["Item", "Value", "Note"])
    ws.append(["Starting cash", s["starting_cash"], "made-up number"])
    ws.append(["SOFR today", s["sofr"], "path in settings.json"])
    ws.append(["Expected loss, base (bps/yr)", s["loss_bps"]["base"], "bear 250 / base 125 / bull 75"])
    ws.append(["Harvest age", s["harvest_age"], "funds this old stop calling capital"])
    for cur, rate in s["fx_to_usd"].items():
        ws.append([f"FX {cur} to USD", rate, "one table for every fund"])

    for sheet in wb.worksheets:
        for col in sheet.columns:
            sheet.column_dimensions[col[0].column_letter].width = 18
        for row in sheet.iter_rows(min_row=2):
            for c in row:
                if c.number_format == "General" and (isinstance(c.value, float) or str(c.value).startswith("=")):
                    c.number_format = MONEY
    wb["Assumptions"]["B3"].number_format = "0.00%"
    wb.save(path)


def site_data(b):
    s = b["s"]
    funds = []
    for f in b["funds"]:
        rs = b["fund_rows"][f["fund"]]
        funds.append({**f, "proj": [{k: round(r[k], 2) for k in ("year", "calls", "dist", "end_nav", "dpi", "tvpi")} for r in rs]})
    return {
        "asOf": "2025-12-31",
        "built": "sample data, every name and number is made up",
        "settings": s,
        "funds": funds,
        "directs": directs.load(),
        "catalytic": rows("data/catalytic.csv"),
        "notes": rows("data/notes.csv"),
        "fi": fixed_income.load(),
    }


def main():
    os.makedirs("out", exist_ok=True)
    b = build("base")
    write_xlsx("out/consolidated.xlsx", b)
    with open("site/data.js", "w") as f:
        f.write("window.DATA = " + json.dumps(site_data(b)) + ";\n")

    print(f"{'year':6}{'calls':>12}{'fund dist':>12}{'directs':>12}{'fixed inc':>12}{'net':>12}{'cash':>13}")
    for r in b["table"]:
        print(f"{r['year']:<6}{(-r['fund_calls'] or 0):>12,.0f}{r['fund_dist']:>12,.0f}{r['directs']:>12,.0f}"
              f"{r['fixed_income']:>12,.0f}{r['net']:>12,.0f}{r['cash_end']:>13,.0f}")
    print("wrote out/consolidated.xlsx and site/data.js")


if __name__ == "__main__":
    main()
