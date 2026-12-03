"""LBO and accretion/dilution for a made-up company. Everything in $M.
run it to print returns + the IRR table, export.py makes the Excel."""
import json


def irr(flows, lo=-0.99, hi=2.0):
    # bisection search for the rate where NPV = 0
    for _ in range(200):
        mid = (lo + hi) / 2
        npv = sum(f / (1 + mid) ** i for i, f in enumerate(flows))
        lo, hi = (mid, hi) if npv > 0 else (lo, mid)
    return mid


def lbo(a, entry=None, exit_=None):
    entry = entry or a["entry_multiple"]
    exit_ = exit_ or a["exit_multiple"]
    ev = a["ltm_ebitda"] * entry
    senior, sub = a["ltm_ebitda"] * a["senior_x"], a["ltm_ebitda"] * a["sub_x"]
    fees = ev * a["fees_pct"]
    equity = ev + fees + a["min_cash"] - senior - sub

    rev, years = a["ltm_revenue"], []
    sen_bal, sub_bal, cash = senior, sub, a["min_cash"]
    for g, m in zip(a["revenue_growth"], a["ebitda_margin"]):
        prev = rev
        rev *= 1 + g
        ebitda = rev * m
        da = rev * a["da_pct"]
        interest = sen_bal * a["senior_rate"] + sub_bal * a["sub_rate"]
        tax = max(0, (ebitda - da - interest) * a["tax_rate"])
        fcf = ebitda - tax - rev * a["capex_pct"] - (rev - prev) * a["nwc_pct_of_change"] - interest
        mand = min(sen_bal, senior * a["senior_amort"])
        sweep = max(0, min(sen_bal - mand, fcf - mand))  # cash sweep: free cash left after mandatory amortization repays senior debt
        sen_bal -= mand + sweep
        cash += fcf - mand - sweep
        years.append(dict(revenue=rev, ebitda=ebitda, interest=interest, fcf=fcf, senior=sen_bal, sub=sub_bal, cash=cash))

    exit_ev = years[-1]["ebitda"] * exit_
    exit_equity = exit_ev - sen_bal - sub_bal + cash
    return dict(ev=ev, equity=equity, senior=senior, sub=sub, fees=fees, years=years, exit_ev=exit_ev,
                exit_equity=exit_equity, moic=exit_equity / equity, irr=irr([-equity, 0, 0, 0, 0, exit_equity]))


def accretion(a, price_multiple=None):
    q = a["acquirer"]
    ev = a["ltm_ebitda"] * (price_multiple or a["entry_multiple"])
    stock = ev * q["pct_stock"]
    debt = ev - stock
    new_shares = stock / q["share_price"]
    y1 = lbo(a)["years"][0]
    target_ni = (y1["ebitda"] - y1["revenue"] * a["da_pct"]) * (1 - a["tax_rate"])
    pro_forma_ni = q["net_income"] + target_ni + q["synergies"] * (1 - a["tax_rate"]) - debt * q["cost_of_debt"] * (1 - a["tax_rate"])
    eps0 = q["net_income"] / q["shares"]
    eps1 = pro_forma_ni / (q["shares"] + new_shares)
    return dict(ev=ev, stock=stock, debt=debt, new_shares=new_shares, eps0=eps0, eps1=eps1, accretion=eps1 / eps0 - 1)


def sensitivity(a):
    entries = [8.0, 8.5, 9.0, 9.5, 10.0]
    exits = [8.0, 8.5, 9.0, 9.5, 10.0]
    return entries, exits, [[lbo(a, e, x)["irr"] for x in exits] for e in entries]


if __name__ == "__main__":
    a = json.load(open("assumptions.json"))
    r = lbo(a)
    print(f"EV ${r['ev']:.1f}M, equity in ${r['equity']:.1f}M, out ${r['exit_equity']:.1f}M -> {r['moic']:.2f}x, IRR {r['irr']:.1%}")
    acc = accretion(a)
    print(f"{a['acquirer']['name']}: EPS ${acc['eps0']:.2f} -> ${acc['eps1']:.2f} ({acc['accretion']:+.1%})")
    entries, exits, grid = sensitivity(a)
    print("IRR, entry (rows) x exit (cols)")
    for e, row in zip(entries, grid):
        print(f"{e:>5.1f}x " + " ".join(f"{v:7.1%}" for v in row))
