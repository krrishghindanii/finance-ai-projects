# deal-model

Small LBO and accretion/dilution model for a made-up packaging company. Python does the math, then it writes an Excel file with sources & uses, returns and the EPS bridge as live formulas (blue = inputs).

```
python3 model.py     # returns, EPS impact, IRR sensitivity
python3 export.py    # out/deal_model.xlsx
```

Change anything in `assumptions.json`. Numbers are illustrative, not a real company.

## How it works
Five-year LBO: senior debt amortizes 5% a year and any extra free cash sweeps it down; sub debt stays until exit. Returns use exit equity over sponsor equity. Accretion/dilution compares the acquirer's EPS before and after, with the deal paid partly in stock and partly in new debt.
