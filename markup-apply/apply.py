"""Applies a VP's markup to a deck and saves the next version.

python3 apply.py samples/deck_v2.pptx samples/vp_comments.txt
-> out/deck_v3.pptx plus a list of what was done and what it couldn't do.

Only does the common kinds of comments. Anything else gets listed for you to do
(or --claude tries to rewrite it first). I'd rather it skip than guess.
"""
import copy
import json
import os
import re
import sys
import urllib.request

from pptx import Presentation

Q = r'"([^"]+)"'
RULES = [
    ("replace_all", re.compile(rf"^replace {Q} with {Q} everywhere$", re.I)),
    ("change", re.compile(rf"^slide {Q}: change (\S+|{Q}) to (\S+|{Q})$", re.I)),
    ("move_after", re.compile(rf"^move slide {Q} after {Q}$", re.I)),
    ("delete_bullet", re.compile(rf"^delete bullet {Q}$", re.I)),
    ("add_bullet", re.compile(rf"^slide {Q}: add bullet {Q}$", re.I)),
    ("rename", re.compile(rf"^rename slide {Q} to {Q}$", re.I)),
]


def parse(line):
    for name, rx in RULES:
        m = rx.match(line.strip())
        if m:
            g = [x for x in m.groups() if x is not None]
            # each quoted value matches twice (with and without quotes), so drop the repeat
            out = []
            for x in g:
                x = x.strip('"')
                if not out or out[-1] != x:
                    out.append(x)
            return name, out
    return None, None


def title(slide):
    return slide.shapes.title.text.strip() if slide.shapes.title else ""


def find(prs, t):
    for s in prs.slides:
        if title(s).lower() == t.lower():
            return s
    raise LookupError(f'no slide called "{t}"')


def runs(slide):
    for sh in slide.shapes:
        if sh.has_text_frame:
            for p in sh.text_frame.paragraphs:
                for r in p.runs:
                    yield r
        if sh.has_table:
            for row in sh.table.rows:
                for cell in row.cells:
                    for p in cell.text_frame.paragraphs:
                        for r in p.runs:
                            yield r


def replace_in(slide, old, new):
    n = 0
    for r in runs(slide):
        if old in r.text:
            r.text = r.text.replace(old, new)
            n += 1
    return n


def apply(prs, op, args):
    if op == "replace_all":
        n = sum(replace_in(s, *args) for s in prs.slides)
        return f"replaced {n} time(s)" if n else None
    if op == "change":
        n = replace_in(find(prs, args[0]), args[1], args[2])
        return f"changed on {args[0]}" if n else None
    if op == "rename":
        find(prs, args[0]).shapes.title.text = args[1]
        return "renamed"
    if op == "move_after":
        ids = prs.slides._sldIdLst
        moving, anchor = find(prs, args[0]), find(prs, args[1])
        el = next(e for e in ids if prs.slides.get(int(e.get("id"))) == moving)
        ids.remove(el)
        pos = [prs.slides.get(int(e.get("id"))) for e in ids].index(anchor)
        ids.insert(pos + 1, el)
        return "moved"
    if op == "delete_bullet":
        for s in prs.slides:
            for sh in s.shapes:
                if sh.has_text_frame and sh != s.shapes.title:
                    for p in sh.text_frame.paragraphs:
                        if p.text.strip() == args[0]:
                            p._p.getparent().remove(p._p)
                            return f"deleted from {title(s)}"
        return None
    if op == "add_bullet":
        s = find(prs, args[0])
        box = next(sh for sh in s.shapes if sh.has_text_frame and sh != s.shapes.title)
        last = box.text_frame.paragraphs[-1]
        new = copy.deepcopy(last._p)  # copy the last bullet so the new one keeps the same formatting
        last._p.addnext(new)
        para = box.text_frame.paragraphs[-1]
        for r in para.runs[1:]:
            r._r.getparent().remove(r._r)
        para.runs[0].text = args[1]
        return "added"


def ask_claude(lines, prs):
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key or not lines:
        return []
    slides = [{"title": title(s), "text": [r.text for r in runs(s)]} for s in prs.slides]
    prompt = ("Rewrite each comment below into one of these exact forms, or reply SKIP:\n"
              + "\n".join(f"- {rx.pattern}" for _, rx in RULES)
              + "\n\nSlides:\n" + json.dumps(slides) + "\n\nComments:\n" + "\n".join(lines)
              + "\n\nOne rewritten line per comment, nothing else.")
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", method="POST",
        headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
        data=json.dumps({"model": "claude-sonnet-5-5", "max_tokens": 600, "messages": [{"role": "user", "content": prompt}]}).encode())
    with urllib.request.urlopen(req) as r:
        return [l for l in json.load(r)["content"][0]["text"].splitlines() if l.strip() and l.strip() != "SKIP"]


def main(deck, comments, out=None, use_claude=False):
    prs = Presentation(deck)
    lines = [l.strip() for l in open(comments) if l.strip() and not l.startswith("#")]
    done, todo = [], []
    for line in lines:
        op, args = parse(line)
        if not op:
            todo.append(line)
            continue
        try:
            res = apply(prs, op, args)
        except LookupError as e:
            res, line = None, f"{line}  ({e})"
        (done if res else todo).append(f"{line}  -> {res}" if res else line)
    if use_claude:
        for line in ask_claude(todo, prs):
            op, args = parse(line)
            if op and apply(prs, op, args):
                done.append(f"{line}  -> via Claude")
    v = re.search(r"_v(\d+)", deck)
    out = out or f"out/{os.path.basename(deck).replace(v.group(0), '_v' + str(int(v.group(1)) + 1)) if v else 'deck_next.pptx'}"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    prs.save(out)
    print(f"Done ({len(done)}):")
    print("\n".join("  " + d for d in done))
    if todo:
        print(f"Left for you ({len(todo)}):")
        print("\n".join("  " + t for t in todo))
    print("saved", out)
    return out, done, todo


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        sys.exit(__doc__)
    main(args[0], args[1], use_claude="--claude" in sys.argv)
