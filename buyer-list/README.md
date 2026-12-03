# buyer-list

Scores a buyer universe against a sell-side target and spits out a tiered buyer list in Excel, with a one-line reason for every score and a status dropdown for tracking outreach.

Scoring is sector fit, size (can they pay for it), recent deals in the space, region, and a penalty if they own a competitor. Weights sit at the top of `score.py`.

```
python3 make_universe.py   # made-up buyers
python3 score.py           # out/buyer_list.xlsx
```

All buyers and the target are fictional.

## How it works
Each buyer gets points for sector fit (35), ability to pay (30), packaging deals in the last 5 years (20) and region (10), minus 15 if it owns a competitor. Strategics are sized off revenue, sponsors off their usual deal range and dry powder. 60+ is tier 1, 45+ tier 2.
