"""Pull funds, directs and fixed income into one yearly cash picture.

Writes out/consolidated.xlsx (live formulas on the Summary sheet) and
out/data.json for the dashboard.
"""
import json
import os
import sys

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

import directs
import fixed_income
import ta_model

BOLD = Font(bold=True)
HEAD = PatternFill("solid", fgColor="E8ECF1")
MONEY = '#,##0;(#,##0);"-"'


def build(scenario="base"):
    s = ta_model.load_settings()
    years = list(range(s["start_year"], s["end_year"] + 1))

    fund_rows, funds = ta_model.run(s)
    d_rows = directs.load()
    d_cash, cos = directs.exits(d_rows, years)
    directs.check_basis(d_rows, cos)
    fi = fixed_income.cashflows(fixed_income.load(), years)

    table = []
    cash = s["starting_cash"]
    for i, y in enumerate(years):
        calls = sum(r[i]["calls"] for r in fund_rows.values())
        fund_dist = sum(r[i]["dist"] for r in fund_rows.values())
        fi_in = fi[y]["coupon"] + fi[y]["principal"] - fi[y]["loss"]
        interest = cash * s["cash_yield"]
        net = fund_dist + d_cash[scenario][y] + fi_in + interest - calls
        cash += net
        table.append({
            "year": y, "fund_calls": calls, "fund_dist": fund_dist,
            "directs": d_cash[scenario][y], "fixed_income": fi_in,
            "interest": interest, "net": net, "cash_end": cash,
        })
    return s, years, fund_rows, funds, d_cash, cos, fi, table


def header(ws, cols):
    ws.append(cols)
    for c in ws[ws.max_row]:
        c.font, c.fill = BOLD, HEAD


def write_xlsx(path, s, years, fund_rows, funds, d_cash, cos, fi):
    wb = Workbook()

    ws = wb.active
    ws.title = "Summary"
    header(ws, ["Year", "Fund calls", "Fund distributions", "Directs exits", "Fixed income", "Cash interest", "Net cash", "Ending cash"])
    n = len(years)
    for i, y in enumerate(years):
        r = i + 2
        prev_cash = "Assumptions!B2" if i == 0 else f"H{r-1}"
        ws.append([
            y,
            f"=-SUMIF(Funds!$B:$B,A{r},Funds!$D:$D)",
            f"=SUMIF(Funds!$B:$B,A{r},Funds!$F:$F)",
            f"=SUMIF(Directs!$E:$E,A{r},Directs!$F:$F)",
            f"=SUMIF('Fixed Income'!$A:$A,A{r},'Fixed Income'!$E:$E)",
            f"={prev_cash}*Assumptions!B3",
            f"=SUM(B{r}:F{r})",
            f"={prev_cash}+G{r}",
        ])
    ws.append(["Total"] + [f"=SUM({get_column_letter(c)}2:{get_column_letter(c)}{n+1})" for c in range(2, 8)])
    ws[f"A{n+2}"].font = BOLD

    ws = wb.create_sheet("Funds")
    header(ws, ["Fund", "Year", "Begin NAV", "Calls", "Growth", "Distributions", "End NAV", "DPI", "TVPI"])
    for name, rows in fund_rows.items():
        for r in rows:
            ws.append([name, r["year"], r["begin_nav"], r["calls"], r["growth"], r["dist"], r["end_nav"], r["dpi"], r["tvpi"]])

    ws = wb.create_sheet("Directs")
    header(ws, ["Company", "Rounds", "Invested", "Base multiple", "Exit year", "Base cash", "Upside cash", "Downside cash"])
    for name, c in sorted(cos.items(), key=lambda kv: (kv[1]["exit_year"] or 9999, kv[0])):
        r = ws.max_row + 1
        ws.append([name, c["rounds"], c["invested"], c["base"], c["exit_year"] or "None",
                   f"=C{r}*D{r}", c["invested"] * c["upside"], c["invested"] * c["downside"]])

    ws = wb.create_sheet("Fixed Income")
    header(ws, ["Year", "Coupon", "Principal", "Expected loss", "Net"])
    for y in years:
        r = ws.max_row + 1
        ws.append([y, fi[y]["coupon"], fi[y]["principal"], -fi[y]["loss"], f"=SUM(B{r}:D{r})"])

    ws = wb.create_sheet("Assumptions")
    ws.append(["Item", "Value", "Note"])
    ws.append(["Starting cash", s["starting_cash"], "made-up number"])
    ws.append(["Cash yield", s["cash_yield"], "earned on prior year-end cash"])
    ws.append(["Harvest age", s["harvest_age"], "funds this old stop calling capital"])
    for cur, rate in s["fx_to_usd"].items():
        ws.append([f"FX {cur} to USD", rate, "one table for every fund"])
    for f in funds:
        ws.append([f"{f['fund']} life / bow / growth", f"{f['life']:.0f} / {f['bow']} / {f['growth']:.0%}", f"vintage {f['vintage']}"])

    for sheet in wb.worksheets:
        for col in sheet.columns:
            sheet.column_dimensions[col[0].column_letter].width = 18
        for row in sheet.iter_rows(min_row=2):
            for c in row:
                if isinstance(c.value, float) or (isinstance(c.value, str) and c.value.startswith("=")):
                    c.number_format = MONEY
    for sheet in ("Funds",):
        for row in wb[sheet].iter_rows(min_row=2, min_col=8, max_col=9):
            for c in row:
                c.number_format = "0.00x"
    wb["Summary"].column_dimensions["A"].width = 10
    wb.save(path)


def main():
    os.makedirs("out", exist_ok=True)
    s, years, fund_rows, funds, d_cash, cos, fi, base = build("base")
    scen = {sc: build(sc)[-1] for sc in directs.SCENARIOS}
    write_xlsx("out/consolidated.xlsx", s, years, fund_rows, funds, d_cash, cos, fi)

    data = {
        "as_of": "2025-12-31 (sample data)",
        "starting_cash": s["starting_cash"],
        "scenarios": scen,
        "funds": {k: [{"year": r["year"], "calls": r["calls"], "dist": r["dist"], "nav": r["end_nav"]} for r in v]
                  for k, v in fund_rows.items()},
    }
    with open("out/data.json", "w") as f:
        json.dump(data, f, indent=1)
    with open("dashboard/data.js", "w") as f:
        f.write("window.DATA = " + json.dumps(data) + ";\n")  # so the page opens straight from disk

    print(f"{'year':6}{'calls':>13}{'dists':>13}{'directs':>13}{'fixed inc':>13}{'net':>13}{'cash':>14}")
    for r in base:
        print(f"{r['year']:<6}{(-r['fund_calls'] or 0):>13,.0f}{r['fund_dist']:>13,.0f}{r['directs']:>13,.0f}"
              f"{r['fixed_income']:>13,.0f}{r['net']:>13,.0f}{r['cash_end']:>14,.0f}")
    print("wrote out/consolidated.xlsx, out/data.json")


if __name__ == "__main__":
    sys.exit(main())
