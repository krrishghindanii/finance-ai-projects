# deal-model

Small LBO and accretion/dilution model for a made-up packaging company. Python does the math, then it writes an Excel file with sources & uses, returns and the EPS bridge as live formulas (blue = inputs).

```
python3 model.py     # returns, EPS impact, IRR sensitivity
python3 export.py    # out/deal_model.xlsx
```

Change anything in `assumptions.json`. Numbers are illustrative, not a real company.
