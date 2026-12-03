# finance-ai-projects

Stuff I've built around finance + AI. Everything uses made-up data.

- [Case study](CASE_STUDY.md) ([PDF](Case%20Study.pdf)) - what I built at Occam, the software and the AI side
- [Write up](WRITE_UP.md) ([PDF](Write%20Up.pdf)) - how I see an internship at Hyde Park working, and why I think I'd be a good fit

## Occam work (sample version)

- `cashflow-model/` - consolidated cash flow model (funds, directs, fixed income) and the full website, same design and features as the real one, made-up data

## Built around what we talked about

- `version-diff/` - tells you what actually changed between v3 and v4 of a model or deck
- `markup-apply/` - takes review comments on a deck and makes the next version
- `nda-redline/` - Claude skill that marks up an NDA against a client's playbook
- `buyer-list/` - scores and tiers a buyer universe, exports to Excel

## Other

- `deal-model/` - small LBO and accretion/dilution model

Python 3.11. `pip install openpyxl python-pptx` covers everything.

Krrish Ghindani, USF
