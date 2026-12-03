# Consolidated cash flow model

Sample version of the cash flow model and site I built during my internship at Occam. Same structure and pages, but every fund, company, person and number is made up. No client data.

Four books feed one yearly cash view: funds (Takahashi-Alexander), directs (one exit per company), catalytic, and SOFR-linked fixed income. Bear / base / bull on top.

```
python3 consolidate.py                 # rebuilds out/consolidated.xlsx and site/data.js
python3 -m http.server 8840            # then open localhost:8840/site/
python3 -m unittest discover tests
```

On the site you can edit exits and multiples, plan new commitments, drop in an update CSV, comment on any number, and save versions. Saved in your browser.
