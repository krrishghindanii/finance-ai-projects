# buyer-list

Scores a buyer universe against a sell-side target and spits out a tiered buyer list in Excel, with a one-line reason for every score and a status dropdown for tracking outreach.

Scoring is sector fit, size (can they pay for it), recent deals in the space, region, and a penalty if they own a competitor. Weights sit at the top of `score.py`.

```
python3 make_universe.py   # made-up buyers
python3 score.py           # out/buyer_list.xlsx
```

All buyers and the target are fictional.
