"""Builds the made-up v1/v2 files in samples/ so there's something to diff."""
from openpyxl import Workbook
from pptx import Presentation
from pptx.util import Inches, Pt


def model(path, v2=False):
    wb = Workbook()
    ws = wb.active
    ws.title = "Assumptions"
    ws.append(["Pinecrest Packaging", "", ""])
    ws.append(["Revenue growth", 0.09 if v2 else 0.07])
    ws.append(["EBITDA margin", 0.18])
    ws.append(["Tax rate", 0.25])
    ws.append(["WACC", 0.105 if v2 else 0.10])
    ws.append(["Exit multiple", 9.0])

    ws = wb.create_sheet("Model")
    ws.append(["", 2025, 2026, 2027, 2028, 2029])
    ws.append(["Revenue", 120.0, "=B2*(1+Assumptions!$B$2)", "=C2*(1+Assumptions!$B$2)", "=D2*(1+Assumptions!$B$2)", "=E2*(1+Assumptions!$B$2)"])
    if v2:
        # the analyst added a pricing line, which pushes everything below down a row
        ws.append(["Price increase", 0, 1.5, 1.5, 1.5, 1.5])
    r = ws.max_row
    ws.append(["EBITDA"] + [f"={c}2*Assumptions!$B$3" for c in "BCDEF"])
    e = ws.max_row
    ws.append(["Capex"] + [f"=-{c}2*0.04" for c in "BCDEF"])
    ws.append(["Free cash flow"] + [f"={c}{e}*(1-Assumptions!$B$4)+{c}{e+1}" for c in "BCDEF"])
    if v2:
        ws[f"D{e}"] = 24.1  # someone typed over the formula. this is the thing we want to catch

    ws = wb.create_sheet("DCF")
    ws.append(["Terminal value", f"=Model!F{e}*Assumptions!$B$6"])
    ws.append(["PV of FCF", f"=NPV(Assumptions!$B$5,Model!C{e+2}:F{e+2})"])
    ws.append(["PV of TV", "=B1/(1+Assumptions!$B$5)^4"])
    ws.append(["Enterprise value", "=B2+B3"])
    if v2:
        wb.create_sheet("Comps").append(["Peer", "EV/EBITDA"])
        wb["Comps"].append(["Northgate Box Co", 8.7])
        wb["Comps"].append(["Lindell Films", 10.2])
    wb.save(path)


def slide(prs, title, lines=None, table=None):
    s = prs.slides.add_slide(prs.slide_layouts[5])
    s.shapes.title.text = title
    if lines:
        tb = s.shapes.add_textbox(Inches(0.7), Inches(1.6), Inches(8.5), Inches(4)).text_frame
        tb.text = lines[0]
        for l in lines[1:]:
            tb.add_paragraph().text = l
        for p in tb.paragraphs:
            p.font.size = Pt(18)
    if table:
        t = s.shapes.add_table(len(table), len(table[0]), Inches(0.7), Inches(1.7), Inches(8.5), Inches(2.5)).table
        for i, row in enumerate(table):
            for j, v in enumerate(row):
                t.cell(i, j).text = str(v)


def deck(path, v2=False):
    prs = Presentation()
    slide(prs, "Project Cedar", ["Confidential teaser", "December 2026"])
    highlights = ["Leading regional maker of food-grade packaging",
                  f"Revenue of {'$124.3M' if v2 else '$120.0M'} in 2025",
                  "18% EBITDA margin, 92% customer retention",
                  "Three plants across the Midwest"]
    fin = [["$M", "2023", "2024", "2025"], ["Revenue", "101.2", "110.8", "124.3" if v2 else "120.0"],
           ["EBITDA", "17.0", "19.5", "22.4" if v2 else "21.6"], ["Margin", "16.8%", "17.6%", "18.0%"]]
    slides = [("Investment highlights", highlights, None), ("Financial summary", None, fin),
              ("Growth opportunities", ["New compostable line", "West coast expansion"], None),
              ("Process", ["IOIs due January 30", "Management meetings in February"], None)]
    if v2:
        slides[2], slides[3] = slides[3], slides[2]
        slides.insert(3, ("Customer overview", ["Top 10 customers are 41% of revenue", "Average tenure 11 years"], None))
    for t, l, tb in slides:
        slide(prs, t, l, tb)
    prs.save(path)


if __name__ == "__main__":
    model("samples/model_v1.xlsx")
    model("samples/model_v2.xlsx", v2=True)
    deck("samples/deck_v1.pptx")
    deck("samples/deck_v2.pptx", v2=True)
    print("samples written")
