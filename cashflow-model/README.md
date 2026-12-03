# Consolidated cash flow model

Sample rebuild of the cash flow model I built during my internship at Occam. Same approach, made-up funds, companies and numbers. No client data in here.

Three books feed one yearly cash view:
- funds: Takahashi-Alexander model (calls, distributions, NAV per fund to 2035)
- directs: one exit per company, base / upside / downside multiple
- fixed income: coupons, principal, expected loss

```
python3 consolidate.py              # writes out/consolidated.xlsx and the dashboard data
open dashboard/index.html
python3 -m unittest discover tests
```

The Excel Summary sheet is live formulas, so you can change a fund row and it flows through.
