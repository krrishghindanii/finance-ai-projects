"""First pass on an NDA against a client's playbook. Works without an API key.

python3 redline.py samples/buyer_markup_nda.md halvorsen [--claude]
"""
import html
import json
import os
import re
import sys
import urllib.request

WORDS = {"six": 6, "twelve": 12, "eighteen": 18, "twenty-four": 24, "thirty-six": 36}


def load_playbook(client):
    pb = {}
    for name in ("_standard", client):
        text = open(f"playbooks/{name}.md").read()
        head = text.split("## ")[0]  # playbook settings are the key: value lines above the first ## section
        for line in head.splitlines():
            m = re.match(r"^([a-z_]+):\s*(.+)$", line)
            if m:
                pb[m.group(1)] = m.group(2).strip()
        lang = re.findall(r"^([a-z_]+): (\".+\"|.+)$", text.split("## Language")[-1], re.M) if "## Language" in text else []
        pb["lang"] = {**pb.get("lang", {}), **dict(lang)}
    return pb


def clauses(text):
    parts = re.split(r"^## \d+\.\s*(.+)$", text, flags=re.M)
    return {parts[i].strip().lower(): parts[i + 1].strip() for i in range(1, len(parts), 2)}


def months(text):
    m = re.search(r"\((\d+)\)\s*months", text)
    if m:
        return int(m.group(1))
    m = re.search(r"(" + "|".join(WORDS) + r")\s*months", text, re.I)
    return WORDS[m.group(1).lower()] if m else None


def call_on_months(found, preferred, minimum):
    if found is None:
        return "Push back", "no period stated"
    if found >= preferred:
        return "Accept", f"{found} months"
    if found >= minimum:
        return "Push back", f"{found} months, we want {preferred}"
    return "Reject", f"{found} months, floor is {minimum}"


def review(nda, pb):
    c = clauses(nda)
    out = []

    def add(clause, call, why, fix=""):
        out.append({"clause": clause, "buyer": c.get(clause, "(missing)")[:220], "call": call, "why": why,
                    "fix": fix or pb["lang"].get(clause.replace("-", ""), "")})

    term = months(c.get("term", ""))
    add("term", *call_on_months(term, int(pb["term_months"]), int(pb["term_min_months"])))

    ns = c.get("non-solicitation", "")
    call, why = call_on_months(months(ns), int(pb["nonsolicit_months"]), int(pb["nonsolicit_min_months"]))
    if "officer" in ns and "employee" not in ns:
        why += "; only covers officers"
        call = "Reject" if call == "Reject" else "Push back"
    out.append({"clause": "non-solicitation", "buyer": ns[:220], "call": call, "why": why, "fix": pb["lang"].get("nonsolicit", "")})

    law = re.search(r"State of (\w+(?: \w+)?)", c.get("governing law", ""))
    law = law.group(1) if law else None
    ok = [s.strip() for s in pb["governing_law"].split(",")]
    add("governing law", "Accept" if law in ok else "Reject", f"{law} law; client takes {pb['governing_law']}",
        pb["lang"].get("governing_law", ""))

    if "residuals" in c:
        rule = pb["residuals"]
        add("residuals", "Reject" if rule == "reject" else "Push back", f"client: {rule}", pb["lang"].get("residuals", ""))

    st = c.get("standstill", "")
    st_m = months(st)
    if pb["standstill"] == "required" and "only if" in st.lower():
        add("standstill", "Reject", "buyer limits it to strategics; client needs it for all buyers")
    else:
        add("standstill", *call_on_months(st_m, int(pb["standstill_months"]), int(pb["standstill_months"])))

    defn = c.get("confidential information", "")
    if "portfolio compan" in defn.lower():
        add("confidential information", "Push back", "independent-development carve-out extends to portfolio companies",
            "Delete \"or any of its portfolio companies\".")
    use = c.get("use and disclosure", "")
    if "portfolio compan" in use.lower():
        add("use and disclosure", "Push back", "portfolio companies listed as Representatives",
            "Remove portfolio companies; financing sources only with Company consent.")
    if "retention polic" in c.get("return or destruction", "").lower():
        add("return or destruction", "Push back", "open-ended retention carve-out",
            "Limit to one archival copy held by legal/compliance, still subject to this Agreement.")
    if "bond" in c.get("remedies", "").lower():
        add("remedies", "Push back", "bond requirement added", "Injunctive relief without the necessity of posting bond.")
    order = {"Reject": 0, "Push back": 1, "Accept": 2}
    return sorted(out, key=lambda r: order[r["call"]])


def to_html(client, rows):
    color = {"Reject": "#b42318", "Push back": "#b54708", "Accept": "#067647"}
    trs = "".join(
        f"<tr><td>{r['clause'].title()}</td><td><del>{html.escape(r['buyer'])}</del></td>"
        f"<td style='color:{color[r['call']]};font-weight:600'>{r['call']}</td><td>{html.escape(r['why'])}</td>"
        f"<td><ins>{html.escape(r['fix'])}</ins></td></tr>" for r in rows)
    return f"""<!doctype html><meta charset=utf-8><title>NDA redline - {client}</title>
<style>body{{font:14px/1.45 -apple-system,Helvetica,sans-serif;max-width:1100px;margin:30px auto;color:#1d232b}}
table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #e5e7eb;padding:8px;vertical-align:top;text-align:left}}
del{{color:#9a3412}}ins{{color:#065f46;text-decoration:none;border-bottom:1px solid #6ee7b7}}</style>
<h2>NDA first pass: {client}</h2><p>Machine first pass. Counsel reviews before anything goes back.</p>
<table><tr><th>Clause</th><th>Buyer's text</th><th>Call</th><th>Why</th><th>Proposed</th></tr>{trs}</table>"""


def ask_claude(nda, client, rows):
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        print("no ANTHROPIC_API_KEY, skipping the cover note")
        return None
    prompt = (open("SKILL.md").read() + "\n\nPlaybook:\n" + open(f"playbooks/{client}.md").read() +
              "\n\nFirst-pass issues:\n" + json.dumps(rows, indent=1) + "\n\nNDA:\n" + nda +
              "\n\nWrite only the cover note to counsel.")
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", method="POST",
        headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
        data=json.dumps({"model": "claude-sonnet-5-5", "max_tokens": 800,
                         "messages": [{"role": "user", "content": prompt}]}).encode())
    with urllib.request.urlopen(req) as r:
        return json.load(r)["content"][0]["text"]


def main(path, client, use_claude=False):
    nda = open(path).read()
    rows = review(nda, load_playbook(client))
    os.makedirs("out", exist_ok=True)
    open(f"out/{client}_redline.html", "w").write(to_html(client, rows))
    json.dump(rows, open(f"out/{client}_issues.json", "w"), indent=1)
    for r in rows:
        print(f"{r['call']:10} {r['clause']:26} {r['why']}")
    if use_claude:
        note = ask_claude(nda, client, rows)
        if note:
            open(f"out/{client}_cover_note.md", "w").write(note)
            print("\n" + note)
    return rows


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], "--claude" in sys.argv)
