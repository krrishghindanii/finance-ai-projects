"""Writes out/deal_model.xlsx from model.py. Sources & uses, returns and the
accretion math are live formulas; the yearly projection is pasted as values."""
import json
import os

from openpyxl import Workbook
from openpyxl.formatting.rule import ColorScaleRule
from openpyxl.styles import Font, PatternFill

import model

B = Font(bold=True)
HEAD = PatternFill("solid", fgColor="E8ECF1")
INPUT = Font(color="1F4E99")  # blue = hardcoded input, the usual banking convention
M = '#,##0.0;(#,##0.0)'


def head(ws, row):
    ws.append(row)
    for c in ws[ws.max_row]:
        c.font, c.fill = B, HEAD


def main():
    a = json.load(open("assumptions.json"))
    r = model.lbo(a)
    wb = Workbook()

    ws = wb.active
    ws.title = "Sources & Uses"
    head(ws, ["Uses", "$M", "", "Sources", "$M", "x EBITDA"])
    rows = [
        ("LTM EBITDA", a["ltm_ebitda"], None, None, None),
        ("Entry multiple", a["entry_multiple"], None, None, None),
        ("Enterprise value", "=B2*B3", "Senior debt", "=B2*F4", a["senior_x"]),
        ("Fees", f"=B4*{a['fees_pct']}", "Sub debt", "=B2*F5", a["sub_x"]),
        ("Cash to balance sheet", a["min_cash"], "Sponsor equity", "=B7-E4-E5", None),
        ("Total uses", "=B4+B5+B6", "Total sources", "=SUM(E4:E6)", None),
    ]
    for u, uv, s, sv, x in rows:
        ws.append([u, uv, "", s, sv, x])
    for ref in ("B2", "B3", "B6", "F4", "F5"):
        ws[ref].font = INPUT
    ws["A9"], ws["B9"] = "Check (should be 0)", "=B7-E7"

    ws = wb.create_sheet("LBO")
    head(ws, ["$M", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5"])
    for label, k in [("Revenue", "revenue"), ("EBITDA", "ebitda"), ("Interest", "interest"), ("Free cash flow after interest", "fcf"),
                     ("Senior debt (end)", "senior"), ("Sub debt (end)", "sub"), ("Cash (end)", "cash")]:
        ws.append([label] + [round(y[k], 2) for y in r["years"]])
    ws.append([])
    ws.append(["Exit multiple", a["exit_multiple"]])
    ws["B10"].font = INPUT
    ws.append(["Exit EV", "=F3*B10"])
    ws.append(["Exit equity", "=B11-F6-F7+F8"])
    ws.append(["Equity in", "='Sources & Uses'!E6"])
    ws.append(["MOIC", "=B12/B13"])
    ws.append(["IRR", "=(B12/B13)^(1/5)-1"])
    ws.append(["(projection rows are values from model.py; returns are formulas)"])
    ws["A16"].font = Font(italic=True, color="888888")

    q = a["acquirer"]
    ws = wb.create_sheet("Accretion-Dilution")
    head(ws, [q["name"] + " buys " + a["target"], "Value", ""])
    y1 = r["years"][0]
    for label, v in [("Purchase EV", "='Sources & Uses'!B4"), ("% paid in stock", q["pct_stock"]), ("Share price", q["share_price"]),
                     ("New shares issued (M)", "=B2*B3/B4"), ("New debt", "=B2*(1-B3)"), ("Cost of debt", q["cost_of_debt"]),
                     ("Tax rate", a["tax_rate"]), ("Acquirer net income", q["net_income"]), ("Acquirer shares (M)", q["shares"]),
                     ("Target net income, year 1", round((y1["ebitda"] - y1["revenue"] * a["da_pct"]) * (1 - a["tax_rate"]), 2)),
                     ("Synergies, pre-tax", q["synergies"]),
                     ("Pro forma net income", "=B9+B11+B12*(1-B8)-B6*B7*(1-B8)"),
                     ("EPS standalone", "=B9/B10"), ("EPS pro forma", "=B13/(B10+B5)"), ("Accretion / (dilution)", "=B15/B14-1")]:
        ws.append([label, v])
    for ref in ("B3", "B4", "B7", "B8", "B9", "B10", "B12"):
        ws[ref].font = INPUT

    ws = wb.create_sheet("Sensitivity")
    entries, exits, grid = model.sensitivity(a)
    ws.append(["IRR: entry multiple (down) vs exit multiple (across)"])
    ws.append([""] + [f"{x:.1f}x" for x in exits])
    for e, row in zip(entries, grid):
        ws.append([f"{e:.1f}x"] + [round(v, 4) for v in row])
    ws.conditional_formatting.add("B3:F7", ColorScaleRule(start_type="min", start_color="F8D7DA", end_type="max", end_color="D4EDDA"))

    for sheet in wb.worksheets:
        sheet.column_dimensions["A"].width = 34
        for col in "BCDEF":
            sheet.column_dimensions[col].width = 13
        for row in sheet.iter_rows(min_row=2, min_col=2):
            for c in row:
                if c.value is not None and not isinstance(c.value, str) or str(c.value).startswith("="):
                    c.number_format = M
    for ref in ("LBO!B14", "LBO!B10", "Sources & Uses!B3"):
        s, cell = ref.rsplit("!", 1)
        wb[s][cell].number_format = '0.00"x"'
    wb["LBO"]["B15"].number_format = "0.0%"
    for ref in ("B3", "B7", "B8", "B16"):
        wb["Accretion-Dilution"][ref].number_format = "0.0%"
    for ref in ("B14", "B15"):
        wb["Accretion-Dilution"][ref].number_format = '$0.00'
    for row in wb["Sensitivity"].iter_rows(min_row=3, min_col=2):
        for c in row:
            c.number_format = "0.0%"
    os.makedirs("out", exist_ok=True)
    wb.save("out/deal_model.xlsx")
    print("wrote out/deal_model.xlsx")


if __name__ == "__main__":
    main()
