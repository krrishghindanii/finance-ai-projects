"""Fixed income: SOFR-linked private credit. Coupon = max(floor, SOFR + spread),
less an expected loss that depends on the scenario. Principal back at maturity."""
import csv


def load(path="data/fixed_income.csv"):
    with open(path) as f:
        return list(csv.DictReader(f))


def cashflows(notes, years, sofr_path, loss_bps):
    out = {y: {"coupon": 0.0, "principal": 0.0, "loss": 0.0} for y in years}
    for n in notes:
        p, mat = float(n["principal"]), int(n["maturity"])
        for i, y in enumerate(years):
            if y > mat:
                break
            rate = max(float(n["floor"]), sofr_path[i] + int(n["spread_bps"]) / 10000)
            out[y]["coupon"] += p * rate
            out[y]["loss"] += p * loss_bps / 10000  # expected loss charged every year it's outstanding
            if y == mat:
                out[y]["principal"] += p
    return out
