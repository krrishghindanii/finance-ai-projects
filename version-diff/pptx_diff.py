"""Diff two decks. Slides are matched by title, so a reorder shows up as a move
instead of every slide looking changed."""
import difflib
import re

from pptx import Presentation

MONEY = re.compile(r"\$?\d[\d,]*\.?\d*\s?[MBK%]?")


def read(path):
    slides = []
    for i, s in enumerate(Presentation(path).slides, 1):
        title = s.shapes.title.text.strip() if s.shapes.title else f"Slide {i}"
        text, cells = [], []
        for sh in s.shapes:
            if sh == s.shapes.title:
                continue
            if sh.has_text_frame:
                text += [p.text for p in sh.text_frame.paragraphs if p.text.strip()]
            if sh.has_table:
                for r, row in enumerate(sh.table.rows):
                    for c, cell in enumerate(row.cells):
                        cells.append(((r, c), cell.text))
        slides.append({"n": i, "title": title, "text": text, "cells": dict(cells)})
    return slides


def word_diff(a, b):
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a.split(), b.split()).get_opcodes():
        if op != "equal":
            out.append((" ".join(a.split()[i1:i2]), " ".join(b.split()[j1:j2])))
    return out


def diff(old_path, new_path):
    old, new = read(old_path), read(new_path)
    by_title = {s["title"]: s for s in old}
    new_titles = [s["title"] for s in new]
    changes = []

    for s in old:
        if s["title"] not in new_titles:
            changes.append({"kind": "slide removed", "slide": s["title"], "rank": 1})

    # order of the slides both decks share, so an inserted slide doesn't look like a move
    shared_old = [s["title"] for s in old if s["title"] in new_titles]
    shared_new = [t for t in new_titles if t in by_title]
    # slides in the longest common run stayed put; anything outside it actually moved
    sm = difflib.SequenceMatcher(None, shared_old, shared_new, autojunk=False)
    stayed = {shared_old[b.a + k] for b in sm.get_matching_blocks() for k in range(b.size)}
    for s in new:
        o = by_title.get(s["title"])
        if not o:
            changes.append({"kind": "slide added", "slide": s["title"], "where": f"slide {s['n']}", "rank": 2})
            continue
        if s["title"] not in stayed:
            changes.append({"kind": "slide moved", "slide": s["title"], "old": o["n"], "new": s["n"], "rank": 2})
        for a, b in zip(o["text"], s["text"]):
            for x, y in word_diff(a, b):
                num = MONEY.fullmatch(x.strip("()")) and MONEY.fullmatch(y.strip("()"))
                changes.append({"kind": "number changed" if num else "text changed", "slide": s["title"],
                                "old": x, "new": y, "rank": 0 if num else 3})
        for extra in s["text"][len(o["text"]):]:
            changes.append({"kind": "bullet added", "slide": s["title"], "new": extra, "rank": 3})
        for pos, v in s["cells"].items():
            if o["cells"].get(pos) != v:
                row_label = s["cells"].get((pos[0], 0), "")
                col_label = s["cells"].get((0, pos[1]), "")
                changes.append({"kind": "table cell changed", "slide": s["title"], "cell": f"{row_label} / {col_label}",
                                "old": o["cells"].get(pos), "new": v, "rank": 0})
    return sorted(changes, key=lambda c: c["rank"])
