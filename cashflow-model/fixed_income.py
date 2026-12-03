"""Fixed income notes: coupon every year, principal back at maturity, less an expected loss."""
import csv


def load(path="data/fixed_income.csv"):
    with open(path) as f:
        return list(csv.DictReader(f))


def cashflows(notes, years):
    out = {y: {"coupon": 0.0, "principal": 0.0, "loss": 0.0} for y in years}
    for n in notes:
        p, mat = float(n["principal"]), int(n["maturity"])
        for y in years:
            if y <= mat:
                out[y]["coupon"] += p * float(n["coupon"])
            if y == mat:
                # expected loss is taken on the principal, once, at maturity
                out[y]["loss"] += p * float(n["loss_rate"]) * (mat - int(n["start"]))
                out[y]["principal"] += p
    return out
