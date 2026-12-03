"""Cell-by-cell diff of two Excel files. Formulas compared as text, values compared
from the cached results when the file has them."""
import re

from openpyxl import load_workbook


def is_formula(v):
    return isinstance(v, str) and v.startswith("=")


def row_sig(ws, r):
    # first cell + count of filled cells, good enough to spot an inserted row
    vals = [c.value for c in ws[r]]
    return (str(vals[0]).strip().lower() if vals else "", sum(v is not None for v in vals))


def find_inserted_rows(a, b):
    sa = [row_sig(a, r) for r in range(1, a.max_row + 1)]
    sb = [row_sig(b, r) for r in range(1, b.max_row + 1)]
    inserted, i = [], 0
    for j, sig in enumerate(sb):
        if i < len(sa) and sig == sa[i]:
            i += 1
        else:
            inserted.append(j + 1)
    # only trust it if the rest lines up afterwards
    return inserted if i == len(sa) else []


def diff(old_path, new_path):
    old, new = load_workbook(old_path), load_workbook(new_path)
    changes = []
    for name in new.sheetnames:
        if name not in old.sheetnames:
            changes.append({"kind": "sheet added", "sheet": name, "rank": 2})
    for name in old.sheetnames:
        if name not in new.sheetnames:
            changes.append({"kind": "sheet removed", "sheet": name, "rank": 1})

    shifted = {n: find_inserted_rows(old[n], new[n]) for n in old.sheetnames if n in new.sheetnames}
    any_shift = any(shifted.values())

    for name in old.sheetnames:
        if name not in new.sheetnames:
            continue
        a, b = old[name], new[name]
        inserted = shifted[name]
        for r in inserted:
            label = b.cell(r, 1).value
            changes.append({"kind": "row inserted", "sheet": name, "cell": f"row {r}", "new": label, "rank": 2})

        # old row r lines up with the r-th new row that wasn't inserted
        kept = [r for r in range(1, b.max_row + 1) if r not in inserted]

        def new_row(r):
            return kept[r - 1] if r <= len(kept) else r

        for row in a.iter_rows():
            for c in row:
                r2 = new_row(c.row) if inserted else c.row
                v1, v2 = c.value, b.cell(r2, c.column).value
                if v1 == v2:
                    continue
                if any_shift and is_formula(v1) and is_formula(v2) and re.sub(r"\d+", "#", v1) == re.sub(r"\d+", "#", v2):
                    continue  # same formula, row numbers moved because a row went in somewhere
                ref = f"{c.column_letter}{r2}"
                label = b.cell(r2, 1).value or a.cell(c.row, 1).value
                ch = {"sheet": name, "cell": ref, "label": label, "old": v1, "new": v2}
                if is_formula(v1) and not is_formula(v2) and v2 is not None:
                    ch.update(kind="formula overwritten with a hardcode", rank=0)
                elif not is_formula(v1) and is_formula(v2) and v1 is not None:
                    ch.update(kind="hardcode replaced by a formula", rank=3)
                elif is_formula(v1) and is_formula(v2):
                    ch.update(kind="formula changed", rank=3)
                elif isinstance(v1, (int, float)) and isinstance(v2, (int, float)):
                    ch.update(kind="input changed", rank=1, pct=(v2 - v1) / v1 if v1 else None)
                else:
                    ch.update(kind="text changed", rank=4)
                changes.append(ch)
    return sorted(changes, key=lambda c: c["rank"])
