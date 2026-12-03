# finance-ai-projects

Stuff I've built around finance + AI. Everything uses made-up data.

Start with the [Occam case study](CASE_STUDY.md) ([PDF](Occam%20Case%20Study.pdf)) for what I built at Occam and why.

- `cashflow-model/` - consolidated cash flow model (funds, directs, fixed income), sample version of my Occam work
- `nda-redline/` - Claude skill that marks up an NDA against a client's playbook
- `version-diff/` - tells you what actually changed between v3 and v4 of a model or deck
- `markup-apply/` - takes review comments on a deck and makes the next version
- `buyer-list/` - scores and tiers a buyer universe, exports to Excel
- `deal-model/` - small LBO and accretion/dilution model

Python 3.11. `pip install openpyxl python-pptx` covers everything.

Krrish Ghindani, USF
