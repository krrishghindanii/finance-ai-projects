"""python3 changelog.py old.xlsx new.xlsx   (or two .pptx files)

Prints what changed (biggest stuff first) and saves out/changes.md + out/changes.html.
--summary gets a 3 sentence version from Claude if you have ANTHROPIC_API_KEY set.
"""
import html
import json
import os
import sys
import urllib.request

import pptx_diff
import xlsx_diff


def fmt(v):
    if isinstance(v, float):
        return f"{v:.1%}" if abs(v) < 1 else f"{v:,.1f}"
    return str(v)


def line(c):
    where = f"{c.get('sheet') or c.get('slide')}"
    if c.get("cell"):
        where += f" {c['cell']}"
    if c.get("label"):
        where += f" ({c['label']})"
    k = c["kind"]
    if k in ("sheet added", "sheet removed", "slide removed"):
        return f"{k.capitalize()}: {where}"
    if k == "slide added":
        return f"Slide added: {c['slide']} at {c['where']}"
    if k == "slide moved":
        return f"Moved: {c['slide']} from slide {c['old']} to {c['new']}"
    if k == "row inserted":
        return f"Row inserted: {where} \"{c['new']}\" (everything below shifts down, formulas checked)"
    if k == "bullet added":
        return f"Bullet added on {where}: \"{c['new']}\""
    extra = f" ({c['pct']:+.0%})" if c.get("pct") is not None else ""
    flag = "**CHECK** " if k == "formula overwritten with a hardcode" else ""
    return f"{flag}{k.capitalize()}: {where}: {fmt(c['old'])} -> {fmt(c['new'])}{extra}"


GROUPS = [(0, "Numbers and hardcodes"), (1, "Inputs and removals"), (2, "Structure"), (3, "Formulas and text"), (4, "Other")]


def to_md(old, new, changes):
    out = [f"# What changed: {os.path.basename(old)} -> {os.path.basename(new)}", "", f"{len(changes)} changes.", ""]
    for rank, title in GROUPS:
        items = [c for c in changes if c["rank"] == rank]
        if items:
            out += [f"## {title}", ""] + [f"- {line(c)}" for c in items] + [""]
    return "\n".join(out)


def to_html(md):
    body = []
    for l in md.splitlines():
        e = html.escape(l).replace("**CHECK**", "<b style='color:#b42318'>CHECK</b>")
        if l.startswith("# "):
            body.append(f"<h1>{e[2:]}</h1>")
        elif l.startswith("## "):
            body.append(f"<h2>{e[3:]}</h2>")
        elif l.startswith("- "):
            body.append(f"<li>{e[2:]}</li>")
        elif l:
            body.append(f"<p>{e}</p>")
    return ("<!doctype html><meta charset=utf-8><style>body{font:15px/1.5 -apple-system,Helvetica,sans-serif;"
            "max-width:820px;margin:40px auto;color:#1d232b}h2{font-size:16px;margin-top:26px}li{margin:4px 0}</style>" + "".join(body))


def summary(changes):
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        return None
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", method="POST",
        headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
        data=json.dumps({"model": "claude-sonnet-5-5", "max_tokens": 300, "messages": [{"role": "user", "content":
            "You're an analyst writing to your VP. In three sentences, what changed between these two versions "
            "and what should they double check?\n\n" + json.dumps(changes, default=str)}]}).encode())
    with urllib.request.urlopen(req) as r:
        return json.load(r)["content"][0]["text"]


def main(old, new, want_summary=False):
    differ = xlsx_diff if old.endswith((".xlsx", ".xlsm")) else pptx_diff
    changes = differ.diff(old, new)
    md = to_md(old, new, changes)
    if want_summary:
        s = summary(changes)
        md = md.replace(f"{len(changes)} changes.", f"{len(changes)} changes.\n\n{s}" if s else f"{len(changes)} changes. (no API key, skipped summary)")
    os.makedirs("out", exist_ok=True)
    open("out/changes.md", "w").write(md)
    open("out/changes.html", "w").write(to_html(md))
    print(md)
    return changes


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    main(*args, want_summary="--summary" in sys.argv)
