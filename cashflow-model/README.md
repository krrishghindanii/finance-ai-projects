# Consolidated cash flow model

Sample version of the cash flow model and site I built during my internship at Occam. Same structure and pages, but every fund, company, person and number is made up. No client data.

Four books feed one yearly cash view: funds (Takahashi-Alexander), directs (one exit per company), catalytic, and SOFR-linked fixed income. Bear / base / bull on top.

```
python3 consolidate.py                 # out/consolidated.xlsx
python3 make_sample_site_data.py       # regenerates the made-up data behind the site
cd site && python3 -m http.server 8840 # then open localhost:8840
python3 -m unittest discover tests
```

The site is the same app I built at Occam, page for page, running on invented data: consolidated view, scenarios, funds, directs, fixed income, file updates, comments, versions and the built-in assistant. Without the server, saves and comments stay in your browser and the Claude-powered parts are switched off.

## How it works
Funds use the Takahashi-Alexander model: distributions follow (age / life) ^ bow on NAV plus growth, and calls are spread over vintage+1 to vintage+investment period. Directs get one multiple per company, paid in the exit year. Fixed income pays max(floor, SOFR + spread) less expected loss. Cash that isn't invested earns the fixed income return.
